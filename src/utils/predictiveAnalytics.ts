import {
  DemandSignal,
  ForecastModelName,
  Medicine,
  ModelEvaluationMetric,
  Pharmacy,
  PredictiveAnalyticsSummary,
  Reservation,
  Sale,
  StockForecastItem,
} from "../types";
import { runRegionalPharmaceuticalIntelligenceEngine } from "./regionalIntelligenceEngine";
import { SYNTHETIC_DISCLAIMER_AR } from "./syntheticDataGenerator";
import { summarizeBatchAvailability } from "../services/medicineDomain";
import { getStorageCapabilities } from "../services/dataRepository";

export interface ComputeForecastOptions {
  medicines: Medicine[];
  sales: Sale[];
  reservations: Reservation[];
  pharmacies: Pharmacy[];
  demandSignals?: DemandSignal[];
  dailySeriesByMedicine?: Record<string, Array<{ date: string; quantity: number; isSynthetic?: boolean }>>;
  leadTimeDays?: number;
  targetCoverageDays?: number;
  dataMode?: "real_only" | "sandbox_simulation";
  consentedPharmacyIds?: string[];
  periodDays?: number | null;
  communeFilter?: string | null;
  nowMs?: number;
}

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

/**
 * Builds a strict chronological daily demand vector [oldest ... newest] from real sales timestamps
 * (or pre-aggregated synthetic daily series) without injecting future values.
 */
export function buildChronologicalDailySeries(
  medicineId: string,
  sales: Sale[],
  nowMs: number,
  explicitDailySeries?: Array<{ date: string; quantity: number }>
): { values: number[]; nonZeroDays: number } {
  if (Array.isArray(explicitDailySeries) && explicitDailySeries.length > 0) {
    const sorted = [...explicitDailySeries].sort((a, b) => a.date.localeCompare(b.date));
    const values = sorted.map((p) => Math.max(0, Number(p.quantity) || 0));
    const nonZeroDays = values.filter((v) => v > 0).length;
    return { values, nonZeroDays };
  }

  const medSales = sales.filter((s) => s.medicineId === medicineId);
  if (medSales.length === 0) {
    return { values: [], nonZeroDays: 0 };
  }

  const dayTotals = new Map<string, number>();
  let minDayMs = Infinity;
  let maxDayMs = -Infinity;

  for (const s of medSales) {
    const ts = new Date(s.date).getTime();
    if (!Number.isFinite(ts) || ts > nowMs + 86400000) continue;
    const dayKey = new Date(ts).toISOString().slice(0, 10);
    const dayStartMs = new Date(`${dayKey}T00:00:00Z`).getTime();
    if (dayStartMs < minDayMs) minDayMs = dayStartMs;
    if (dayStartMs > maxDayMs) maxDayMs = dayStartMs;
    dayTotals.set(dayKey, (dayTotals.get(dayKey) || 0) + Math.max(0, Number(s.quantity) || 0));
  }

  if (!Number.isFinite(minDayMs) || dayTotals.size === 0) {
    return { values: [], nonZeroDays: 0 };
  }

  const endMs = Math.max(maxDayMs, new Date(new Date(nowMs).toISOString().slice(0, 10) + "T00:00:00Z").getTime());
  const spanDays = Math.min(90, Math.max(1, Math.round((endMs - minDayMs) / 86400000) + 1));
  const startMs = endMs - (spanDays - 1) * 86400000;

  const values: number[] = [];
  for (let i = 0; i < spanDays; i++) {
    const dayKey = new Date(startMs + i * 86400000).toISOString().slice(0, 10);
    values.push(dayTotals.get(dayKey) || 0);
  }
  const nonZeroDays = values.filter((v) => v > 0).length;
  return { values, nonZeroDays };
}

function computeErrors(actuals: number[], preds: number[]): { mae: number; wape: number } {
  if (actuals.length === 0) return { mae: 0, wape: 0 };
  let absSum = 0;
  let actualSum = 0;
  for (let i = 0; i < actuals.length; i++) {
    absSum += Math.abs(actuals[i] - preds[i]);
    actualSum += Math.abs(actuals[i]);
  }
  const mae = Number((absSum / actuals.length).toFixed(3));
  const wape =
    actualSum > 0
      ? Number(((absSum / actualSum) * 100).toFixed(1))
      : absSum === 0
        ? 0
        : 100;
  return { mae, wape };
}

/**
 * Solves 4x4 linear system (X^T X + lambda * I) * beta = X^T y via Gaussian elimination with partial pivoting.
 * Fitted strictly on training split only.
 */
function fitRidgeRegression(X: number[][], y: number[], lambda = 1.5): number[] | null {
  const p = X[0]?.length || 0;
  if (p === 0 || X.length < p + 2) return null;

  const A: number[][] = Array.from({ length: p }, (_, i) =>
    Array.from({ length: p }, (_, j) => (i === j && i > 0 ? lambda : i === 0 && j === 0 ? 1e-6 : 0))
  );
  const b: number[] = Array(p).fill(0);

  for (let row = 0; row < X.length; row++) {
    const xRow = X[row];
    const yVal = y[row];
    for (let i = 0; i < p; i++) {
      b[i] += xRow[i] * yVal;
      for (let j = 0; j < p; j++) {
        A[i][j] += xRow[i] * xRow[j];
      }
    }
  }

  // Gaussian elimination with partial pivoting
  const M = A.map((r, i) => [...r, b[i]]);
  for (let col = 0; col < p; col++) {
    let pivotRow = col;
    for (let r = col + 1; r < p; r++) {
      if (Math.abs(M[r][col]) > Math.abs(M[pivotRow][col])) pivotRow = r;
    }
    if (Math.abs(M[pivotRow][col]) < 1e-10) return null;
    if (pivotRow !== col) {
      const tmp = M[col];
      M[col] = M[pivotRow];
      M[pivotRow] = tmp;
    }
    const diag = M[col][col];
    for (let j = col; j <= p; j++) M[col][j] /= diag;
    for (let r = 0; r < p; r++) {
      if (r === col) continue;
      const factor = M[r][col];
      for (let j = col; j <= p; j++) M[r][j] -= factor * M[col][j];
    }
  }

  return M.map((r) => r[p]);
}

/**
 * Evaluates candidate forecasting models using strict temporal train/test split (no future leakage).
 * Only parameters learned from train[0 .. splitIdx-1] are used when forecasting test[splitIdx .. n-1].
 */
export function evaluateTemporalForecastModels(
  series: number[],
  nonZeroDays: number
): {
  canEvaluate: boolean;
  trainDays: number;
  testDays: number;
  winningModel: ForecastModelName;
  winningModelLabel: string;
  mae: number | null;
  wape: number | null;
  baselineMae: number | null;
  baselineWape: number | null;
  improvementVsBaselinePct: number | null;
  nextDayForecast: number | null;
  candidates: ModelEvaluationMetric[];
  forecastQuality: StockForecastItem["forecastQuality"];
  confidencePercent: number;
  qualityExplanation: string;
} {
  if (series.length < 10 || nonZeroDays < 4) {
    return {
      canEvaluate: false,
      trainDays: series.length,
      testDays: 0,
      winningModel: "naive_baseline",
      winningModelLabel: "خط الأساس الإحصائي (بيانات غير كافية للنماذج المتقدمة)",
      mae: null,
      wape: null,
      baselineMae: null,
      baselineWape: null,
      improvementVsBaselinePct: null,
      nextDayForecast: null,
      candidates: [],
      forecastQuality: "insufficient_data",
      confidencePercent: 32,
      qualityExplanation: `تتوفر ${series.length} أيام مبيعات (${nonZeroDays} يوم بحركة فعلية) — أقل من الحد الأدنى (10 أيام و4 أيام بيع) لبناء تقسيم زمني وتقييم دقة موثوق.`,
    };
  }

  // Strict chronological split: first 75% train, final 25% out-of-sample test (never peek ahead)
  const splitIdx = clamp(Math.floor(series.length * 0.75), 7, series.length - 3);
  const train = series.slice(0, splitIdx);
  const test = series.slice(splitIdx);

  // 1. Baseline: Training mean / last-observed value (1-step causal persistence)
  const baselinePreds: number[] = [];
  for (let i = 0; i < test.length; i++) {
    const idx = splitIdx + i;
    baselinePreds.push(series[idx - 1]);
  }
  const baselineErr = computeErrors(test, baselinePreds);
  const baselineNext = Math.max(0.1, series[series.length - 1]);

  // 2. Moving Average (window k selected strictly on train)
  const maWindow = Math.min(7, Math.max(3, Math.floor(train.length / 2)));
  const maPreds: number[] = [];
  for (let i = 0; i < test.length; i++) {
    const idx = splitIdx + i;
    const windowSlice = series.slice(Math.max(0, idx - maWindow), idx);
    const meanVal = windowSlice.reduce((a, b) => a + b, 0) / Math.max(1, windowSlice.length);
    maPreds.push(meanVal);
  }
  const maErr = computeErrors(test, maPreds);
  const maNextSlice = series.slice(Math.max(0, series.length - maWindow));
  const maNext = Math.max(0.1, maNextSlice.reduce((a, b) => a + b, 0) / Math.max(1, maNextSlice.length));

  // 3. Simple Exponential Smoothing (alpha tuned ONLY on train SSE!)
  const candidateAlphas = [0.15, 0.3, 0.5, 0.7];
  let bestAlpha = 0.3;
  let bestTrainSse = Infinity;
  for (const alpha of candidateAlphas) {
    let level = train[0];
    let sse = 0;
    for (let t = 1; t < train.length; t++) {
      sse += Math.pow(train[t] - level, 2);
      level = alpha * train[t] + (1 - alpha) * level;
    }
    if (sse < bestTrainSse) {
      bestTrainSse = sse;
      bestAlpha = alpha;
    }
  }
  let sesLevel = train[0];
  for (let t = 1; t < train.length; t++) {
    sesLevel = bestAlpha * train[t] + (1 - bestAlpha) * sesLevel;
  }
  const sesPreds: number[] = [];
  for (let i = 0; i < test.length; i++) {
    sesPreds.push(sesLevel);
    sesLevel = bestAlpha * test[i] + (1 - bestAlpha) * sesLevel;
  }
  const sesErr = computeErrors(test, sesPreds);
  const sesNext = Math.max(0.1, sesLevel);

  // 4. Ridge Linear Time-Series ML Model (lag1, rolling7, trend) — only eligible if >= 21 days & >= 8 non-zero days
  const mlEligible = series.length >= 21 && nonZeroDays >= 8;
  let mlCandidate: ModelEvaluationMetric = {
    model: "ridge_linear_ml",
    labelAr: "نموذج الانحدار الخطي المنظّم (Ridge ML)",
    mae: Infinity,
    wape: Infinity,
    isEligible: false,
    reasonIfIneligible: `يتطلب 21 يوماً و8 أيام بيع على الأقل (المتوفر: ${series.length} يوم / ${nonZeroDays} بيع).`,
    nextDayForecast: sesNext,
  };

  if (mlEligible) {
    const startFeatIdx = 7;
    const XTrain: number[][] = [];
    const yTrain: number[] = [];
    for (let t = startFeatIdx; t < train.length; t++) {
      const lag1 = train[t - 1];
      const roll7 = train.slice(t - 7, t).reduce((a, b) => a + b, 0) / 7;
      const tNorm = t / Math.max(1, train.length);
      XTrain.push([1, tNorm, lag1, roll7]);
      yTrain.push(train[t]);
    }

    const weights = fitRidgeRegression(XTrain, yTrain, 1.5);
    if (weights) {
      const mlPreds: number[] = [];
      for (let i = 0; i < test.length; i++) {
        const idx = splitIdx + i;
        const lag1 = series[idx - 1];
        const roll7 = series.slice(Math.max(0, idx - 7), idx).reduce((a, b) => a + b, 0) / Math.min(7, idx);
        const tNorm = idx / Math.max(1, train.length);
        const pred = Math.max(
          0,
          weights[0] + weights[1] * tNorm + weights[2] * lag1 + weights[3] * roll7
        );
        mlPreds.push(pred);
      }
      const mlErr = computeErrors(test, mlPreds);
      const nIdx = series.length;
      const nextLag1 = series[nIdx - 1];
      const nextRoll7 = series.slice(Math.max(0, nIdx - 7), nIdx).reduce((a, b) => a + b, 0) / 7;
      const nextTNorm = nIdx / Math.max(1, train.length);
      const mlNext = Math.max(
        0.1,
        weights[0] + weights[1] * nextTNorm + weights[2] * nextLag1 + weights[3] * nextRoll7
      );

      mlCandidate = {
        model: "ridge_linear_ml",
        labelAr: "نموذج الانحدار الخطي المنظّم (Ridge ML)",
        mae: mlErr.mae,
        wape: mlErr.wape,
        isEligible: true,
        nextDayForecast: Number(mlNext.toFixed(2)),
      };
    }
  }

  const candidates: ModelEvaluationMetric[] = [
    {
      model: "naive_baseline",
      labelAr: "خط الأساس البسيط (Naive Baseline)",
      mae: baselineErr.mae,
      wape: baselineErr.wape,
      isEligible: true,
      nextDayForecast: Number(baselineNext.toFixed(2)),
    },
    {
      model: "moving_average",
      labelAr: `المتوسط المتحرك (${maWindow} أيام)`,
      mae: maErr.mae,
      wape: maErr.wape,
      isEligible: true,
      nextDayForecast: Number(maNext.toFixed(2)),
    },
    {
      model: "exponential_smoothing",
      labelAr: `التنعيم الأسي (SES α=${bestAlpha})`,
      mae: sesErr.mae,
      wape: sesErr.wape,
      isEligible: true,
      nextDayForecast: Number(sesNext.toFixed(2)),
    },
    mlCandidate,
  ];

  // Pick winning eligible model by lowest WAPE (tie-break: lowest MAE)
  const eligibleModels = candidates.filter((c) => c.isEligible && Number.isFinite(c.wape));
  eligibleModels.sort((a, b) => (a.wape !== b.wape ? a.wape - b.wape : a.mae - b.mae));
  const winner = eligibleModels[0] || candidates[0];

  const improvementVsBaselinePct =
    baselineErr.wape > 0
      ? Number((((baselineErr.wape - winner.wape) / baselineErr.wape) * 100).toFixed(1))
      : 0;

  let forecastQuality: StockForecastItem["forecastQuality"] = "medium";
  let confidencePercent = 72;
  if (series.length >= 28 && winner.wape <= 25) {
    forecastQuality = "high";
    confidencePercent = Math.round(clamp(95 - winner.wape * 0.5, 78, 95));
  } else if (winner.wape > 48 || series.length < 15) {
    forecastQuality = "low";
    confidencePercent = Math.round(clamp(62 - Math.min(25, winner.wape * 0.3), 38, 62));
  } else {
    forecastQuality = "medium";
    confidencePercent = Math.round(clamp(82 - winner.wape * 0.35, 60, 82));
  }

  const qualityExplanation =
    forecastQuality === "high"
      ? `دقة عالية على مجموعة الاختبار الزمنية (${test.length} أيام): WAPE = ${winner.wape}% وتفوق بـ ${Math.max(0, improvementVsBaselinePct)}% مقارنة بخط الأساس.`
      : forecastQuality === "medium"
        ? `دقة متوسطة (${winner.wape}% WAPE عبر ${train.length}/${test.length} يوم تدريب/اختبار) — موثوقية جيدة لتخطيط إعادة التموين.`
        : `تذبذب مرتفع أو عينة زمنية قصيرة (${winner.wape}% WAPE) — يُوصى بمتابعة يومية مع هامش أمان إضافي.`;

  return {
    canEvaluate: true,
    trainDays: train.length,
    testDays: test.length,
    winningModel: winner.model,
    winningModelLabel: winner.labelAr,
    mae: winner.mae,
    wape: winner.wape,
    baselineMae: baselineErr.mae,
    baselineWape: baselineErr.wape,
    improvementVsBaselinePct,
    nextDayForecast: winner.nextDayForecast,
    candidates,
    forecastQuality,
    confidencePercent,
    qualityExplanation,
  };
}

export function computeMedicineForecasts({
  medicines,
  sales,
  reservations,
  dailySeriesByMedicine,
  leadTimeDays = 3,
  targetCoverageDays = 15,
  nowMs = Date.now(),
}: {
  medicines: Medicine[];
  sales: Sale[];
  reservations: Reservation[];
  dailySeriesByMedicine?: Record<string, Array<{ date: string; quantity: number; isSynthetic?: boolean }>>;
  leadTimeDays?: number;
  targetCoverageDays?: number;
  nowMs?: number;
}): StockForecastItem[] {
  const safeLeadTime = clamp(Math.round(Number(leadTimeDays) || 3), 1, 30);
  const safeTargetDays = clamp(Math.round(Number(targetCoverageDays) || 15), 5, 60);
  const window30Start = nowMs - 30 * 86400000;
  const window7Start = nowMs - 7 * 86400000;

  return medicines
    .map((med): StockForecastItem => {
      const isSynthetic = med.id.startsWith("syn_") || Boolean(dailySeriesByMedicine?.[med.id]);
      const dataOrigin: StockForecastItem["dataOrigin"] = isSynthetic
        ? "synthetic_simulation"
        : "real_pharmacy";

      // Batch-aware expiry & usability calculation (falls back cleanly to flat qty/expiry)
      const batchSummary = summarizeBatchAvailability(med, nowMs);
      const rawQty = batchSummary.totalQuantity;
      const daysUntilExpiry = batchSummary.daysUntilExpiry;
      const expiredQuantity = batchSummary.expiredQuantity;
      const nearExpiryQuantity = batchSummary.nearExpiryQuantity;
      const usableQuantity = batchSummary.usableQuantity;

      // Build strict chronological time series and run temporal train/test model comparison
      const { values: seriesValues, nonZeroDays } = buildChronologicalDailySeries(
        med.id,
        sales,
        nowMs,
        dailySeriesByMedicine?.[med.id]
      );
      const modelEval = evaluateTemporalForecastModels(seriesValues, nonZeroDays);

      const medSales = sales.filter((s) => s.medicineId === med.id);
      let salesQty30d = 0;
      let salesQty7d = 0;
      for (const s of medSales) {
        const sTs = new Date(s.date).getTime();
        const sQty = Math.max(0, Number(s.quantity) || 0);
        if (!Number.isFinite(sTs) || sTs >= window30Start) salesQty30d += sQty;
        if (!Number.isFinite(sTs) || sTs >= window7Start) salesQty7d += sQty;
      }

      const activeReservationsQty = reservations
        .filter((r) => r.medicineId === med.id && r.status !== "cancelled" && r.status !== "collected")
        .reduce((acc, r) => acc + Math.max(0, Number(r.quantity) || 0), 0);

      const historicalDaily = Math.max(0.15, (Number(med.timesSold) || 0) / 180);
      const recent30Daily = salesQty30d > 0 ? salesQty30d / 30 : historicalDaily;
      const recentVelocity7d = Number(
        (salesQty7d > 0 ? salesQty7d / 7 : recent30Daily + activeReservationsQty * 0.25).toFixed(2)
      );

      // Use winning temporal model forecast when data is sufficient, blended safely with live reservations
      const statisticalDaily =
        0.55 * recent30Daily + 0.25 * historicalDaily + 0.2 * Math.max(recentVelocity7d, activeReservationsQty * 0.35);

      const dailyConsumption = Number(
        Math.max(
          0.2,
          modelEval.canEvaluate && modelEval.nextDayForecast !== null
            ? 0.7 * modelEval.nextDayForecast + 0.3 * Math.max(recentVelocity7d, historicalDaily)
            : statisticalDaily
        ).toFixed(2)
      );

      // Daily demand standard deviation for safety stock buffer
      let demandStdDev = Number((dailyConsumption * 0.35).toFixed(2));
      if (seriesValues.length >= 5) {
        const mean = seriesValues.reduce((a, b) => a + b, 0) / seriesValues.length;
        const variance =
          seriesValues.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) / seriesValues.length;
        demandStdDev = Number(Math.max(0.1, Math.sqrt(variance)).toFixed(2));
      }

      const trendRatio = Number((recentVelocity7d / Math.max(0.2, historicalDaily)).toFixed(2));

      // Coverage strictly computed on USABLE (non-expired) quantity
      const daysOfCoverage =
        usableQuantity <= 0 ? 0 : Number(Math.min(999, usableQuantity / dailyConsumption).toFixed(1));

      const estimatedStockoutDate =
        usableQuantity <= 0
          ? new Date(nowMs).toISOString().slice(0, 10)
          : daysOfCoverage < 365
            ? new Date(nowMs + daysOfCoverage * 86400000).toISOString().slice(0, 10)
            : null;

      // Service-level safety stock incorporating demand volatility & lead time
      const zFactor = med.isEmergency ? 1.96 : 1.45;
      const emergencyBufferDays = med.isEmergency ? 2 : 1;
      const safetyStockUnits = Math.ceil(
        zFactor * demandStdDev * Math.sqrt(safeLeadTime) + dailyConsumption * emergencyBufferDays
      );
      const reorderPoint = Math.ceil(dailyConsumption * safeLeadTime) + safetyStockUnits;

      const expiryConflict =
        daysUntilExpiry !== null &&
        ((daysUntilExpiry <= 0 && rawQty > 0) ||
          (daysUntilExpiry > 0 && daysUntilExpiry < Math.min(daysOfCoverage, safeTargetDays + safeLeadTime)));

      const effectiveCoverageWindow =
        daysUntilExpiry !== null && daysUntilExpiry > 0 && daysUntilExpiry <= safeTargetDays + safeLeadTime
          ? Math.max(safeLeadTime + 2, Math.floor(daysUntilExpiry * 0.75))
          : safeTargetDays + safeLeadTime;

      const desiredStock = Math.ceil(dailyConsumption * effectiveCoverageWindow);
      const suggestedRestockQty =
        usableQuantity <= reorderPoint ? Math.max(0, desiredStock - usableQuantity) : 0;

      // Legacy 4-level riskLevel preserved + new explicit 3-tier riskTier (low / medium / high)
      let riskLevel: StockForecastItem["riskLevel"] = "optimal";
      if (usableQuantity === 0 || daysOfCoverage <= safeLeadTime) {
        riskLevel = "critical";
      } else if (usableQuantity <= reorderPoint || daysOfCoverage <= safeLeadTime + 4) {
        riskLevel = "warning";
      } else if (daysOfCoverage > 90 && daysUntilExpiry !== null && daysUntilExpiry > 0 && daysUntilExpiry <= 180) {
        riskLevel = "overstock";
      }

      let riskTier: StockForecastItem["riskTier"] = "low";
      if (
        usableQuantity === 0 ||
        daysOfCoverage <= safeLeadTime ||
        (med.isEmergency && usableQuantity <= reorderPoint)
      ) {
        riskTier = "high";
      } else if (
        usableQuantity <= reorderPoint ||
        daysOfCoverage <= safeLeadTime + 4 ||
        expiryConflict
      ) {
        riskTier = "medium";
      }

      // Explainable alert reasons
      const alertReasons: string[] = [];
      if (expiredQuantity > 0) {
        alertReasons.push(
          `الرصيد الدفتري (${rawQty} وحدة) منتهي الصلاحية بالكامل؛ الكمية القابلة للاستخدام الفعلية = 0 وحدة.`
        );
      }
      if (usableQuantity === 0 && expiredQuantity === 0) {
        alertReasons.push("نفاد كامل للرصيد المتاح (0 وحدة قابلة للاستخدام).");
      } else if (daysOfCoverage <= safeLeadTime) {
        alertReasons.push(
          `مدة كفاية المخزون القابل للاستخدام (${daysOfCoverage} يوم) أقل من أو تساوي مهلة التوريد (${safeLeadTime} أيام).`
        );
      } else if (usableQuantity <= reorderPoint) {
        alertReasons.push(
          `الكمية القابلة للاستخدام (${usableQuantity} وحدة) هبطت دون نقطة إعادة الطلب (${reorderPoint} وحدة = استهلاك المهلة + مخزون الأمان ${safetyStockUnits}).`
        );
      }
      if (daysUntilExpiry !== null && daysUntilExpiry > 0 && daysUntilExpiry <= 30) {
        alertReasons.push(
          `دفعة تقترب من انتهاء الصلاحية خلال ${daysUntilExpiry} يوماً — قد تُفقد قبل تصريفها بالكامل.`
        );
      }
      if (trendRatio >= 1.25) {
        alertReasons.push(
          `تسارع حديث في وتيرة الاستهلاك الأسبوعي (×${trendRatio} مقارنة بالمتوسط التاريخي).`
        );
      }
      if (med.isEmergency && riskTier !== "low") {
        alertReasons.push("صنف استعجالي منقذ للحياة يتطلب معامل أمان مرتفعاً (Z=1.96).");
      }
      if (alertReasons.length === 0) {
        alertReasons.push(
          `الرصيد القابل للاستخدام (${usableQuantity} وحدة) يغطي ${daysOfCoverage} يوماً ويتجاوز نقطة إعادة الطلب (${reorderPoint} وحدة).`
        );
      }

      const confidence: StockForecastItem["confidence"] =
        modelEval.forecastQuality === "high" || modelEval.forecastQuality === "medium"
          ? "high"
          : "medium";

      let recommendationText = `الرصيد القابل للاستخدام يكفي ${daysOfCoverage} يوماً (${dailyConsumption} وحدة/يوم).`;
      if (expiredQuantity > 0) {
        recommendationText = `يجب عزل ${expiredQuantity} وحدة منتهية الصلاحية فوراً واستبدالها بطلبية جديدة (${suggestedRestockQty} وحدة).`;
      } else if (riskTier === "high") {
        recommendationText = `مخاطر نفاد مرتفعة (${daysOfCoverage} يوم كفاية مقابل مهلة ${safeLeadTime} أيام) — اطلب +${suggestedRestockQty} وحدة فوراً.`;
      } else if (riskTier === "medium") {
        recommendationText = `مخاطر نفاد متوسطة — وصل لنقطة إعادة الطلب (${reorderPoint})؛ يُنصح بتموين +${suggestedRestockQty} وحدة.`;
      } else if (riskLevel === "overstock") {
        recommendationText = `تكدس مخزوني (${daysOfCoverage} يوم كفاية) مع صلاحية ${daysUntilExpiry} يوم — فعّل تصريفاً تدريجياً وأوقف الطلب.`;
      }

      return {
        medicineId: med.id,
        medicineName: med.name,
        category: med.category,
        isEmergency: Boolean(med.isEmergency),
        isSynthetic,
        dataOrigin,
        currentQuantity: rawQty,
        usableQuantity,
        expiredQuantity,
        nearExpiryQuantity,
        dailyConsumption,
        recentVelocity7d,
        demandStdDev,
        trendRatio,
        daysOfCoverage,
        estimatedStockoutDate,
        reorderPoint,
        safetyStockUnits,
        suggestedRestockQty,
        leadTimeDays: safeLeadTime,
        targetCoverageDays: safeTargetDays,
        daysUntilExpiry,
        expiryConflict,
        riskLevel,
        riskTier,
        alertReasons,
        confidence,
        forecastQuality: modelEval.forecastQuality,
        confidencePercent: modelEval.confidencePercent,
        qualityExplanation: modelEval.qualityExplanation,
        winningModel: modelEval.winningModel,
        winningModelLabel: modelEval.winningModelLabel,
        modelMetrics: {
          mae: modelEval.mae,
          wape: modelEval.wape,
          baselineMae: modelEval.baselineMae,
          baselineWape: modelEval.baselineWape,
          improvementVsBaselinePct: modelEval.improvementVsBaselinePct,
          trainDays: modelEval.trainDays,
          testDays: modelEval.testDays,
          temporalSplitLabel: modelEval.canEvaluate
            ? `تدريب ${modelEval.trainDays} يوم / اختبار ${modelEval.testDays} يوم (دون تسرب مستقبلي)`
            : "عينة غير كافية للتقسيم الزمني",
          candidates: modelEval.candidates,
        },
        recommendationText,
      };
    })
    .sort((a, b) => {
      const tierRank = { high: 0, medium: 1, low: 2 };
      if (tierRank[a.riskTier] !== tierRank[b.riskTier]) return tierRank[a.riskTier] - tierRank[b.riskTier];
      return a.daysOfCoverage - b.daysOfCoverage;
    });
}

export function buildPredictiveAnalyticsSummary(
  options: ComputeForecastOptions
): PredictiveAnalyticsSummary {
  const leadTimeDays = clamp(Math.round(Number(options.leadTimeDays) || 3), 1, 30);
  const targetCoverageDays = clamp(Math.round(Number(options.targetCoverageDays) || 15), 5, 60);
  const nowMs = options.nowMs ?? Date.now();
  const dataMode = options.dataMode || "real_only";

  const periodDays =
    options.periodDays && Number.isFinite(Number(options.periodDays)) && Number(options.periodDays) > 0
      ? Math.round(Number(options.periodDays))
      : null;
  const communeFilter =
    options.communeFilter && options.communeFilter !== "all"
      ? options.communeFilter.trim()
      : null;

  const periodCutoffMs = periodDays ? nowMs - periodDays * 86400000 : null;
  const scopedSales = periodCutoffMs
    ? options.sales.filter((s) => {
        const ts = new Date(s.date).getTime();
        return !Number.isFinite(ts) || ts >= periodCutoffMs;
      })
    : options.sales;

  const medicineForecasts = computeMedicineForecasts({
    medicines: options.medicines,
    sales: scopedSales,
    reservations: options.reservations,
    dailySeriesByMedicine: options.dailySeriesByMedicine,
    leadTimeDays,
    targetCoverageDays,
    nowMs,
  });

  const containsSyntheticData =
    dataMode === "sandbox_simulation" ||
    medicineForecasts.some((f) => f.isSynthetic) ||
    (options.demandSignals || []).some((s) => Boolean(s.isSynthetic));

  const syntheticDisclaimer = containsSyntheticData ? SYNTHETIC_DISCLAIMER_AR : null;

  const regionalIntelligence = runRegionalPharmaceuticalIntelligenceEngine({
    medicines: options.medicines,
    reservations: options.reservations,
    pharmacies: options.pharmacies,
    demandSignals: options.demandSignals || [],
    forecasts: medicineForecasts,
    dataMode,
    containsSyntheticData,
    syntheticWatermark: syntheticDisclaimer,
    consentedPharmacyIds: options.consentedPharmacyIds,
    periodDays,
    communeFilter,
    nowMs,
  });

  const criticalCount = medicineForecasts.filter((f) => f.riskLevel === "critical").length;
  const warningCount = medicineForecasts.filter((f) => f.riskLevel === "warning").length;
  const optimalCount = medicineForecasts.filter((f) => f.riskLevel === "optimal").length;
  const overstockCount = medicineForecasts.filter((f) => f.riskLevel === "overstock").length;

  const highRiskCount = medicineForecasts.filter((f) => f.riskTier === "high").length;
  const mediumRiskCount = medicineForecasts.filter((f) => f.riskTier === "medium").length;
  const lowRiskCount = medicineForecasts.filter((f) => f.riskTier === "low").length;

  const totalSuggestedRestockUnits = medicineForecasts.reduce(
    (acc, f) => acc + f.suggestedRestockQty,
    0
  );

  const estimatedRestockBudgetDzd = medicineForecasts.reduce((acc, f) => {
    const med = options.medicines.find((m) => m.id === f.medicineId);
    return acc + f.suggestedRestockQty * (Number(med?.price) || 0);
  }, 0);

  const evaluated = medicineForecasts.filter((f) => f.modelMetrics.wape !== null && f.modelMetrics.mae !== null);
  const insufficientDataCount = medicineForecasts.filter(
    (f) => f.forecastQuality === "insufficient_data"
  ).length;

  const avgWape =
    evaluated.length > 0
      ? Number(
          (
            evaluated.reduce((acc, f) => acc + (f.modelMetrics.wape || 0), 0) / evaluated.length
          ).toFixed(1)
        )
      : null;

  const avgMae =
    evaluated.length > 0
      ? Number(
          (
            evaluated.reduce((acc, f) => acc + (f.modelMetrics.mae || 0), 0) / evaluated.length
          ).toFixed(2)
        )
      : null;

  const avgBaselineWape =
    evaluated.length > 0
      ? Number(
          (
            evaluated.reduce((acc, f) => acc + (f.modelMetrics.baselineWape || 0), 0) / evaluated.length
          ).toFixed(1)
        )
      : null;

  return {
    engineVersion: "2.1",
    generatedAt: new Date(nowMs).toISOString(),
    dataMode,
    containsSyntheticData,
    syntheticDisclaimer,
    appliedPeriodDays: periodDays,
    appliedCommune: communeFilter,
    storageCapabilities: getStorageCapabilities(),
    leadTimeDays,
    targetCoverageDays,
    criticalCount,
    warningCount,
    optimalCount,
    overstockCount,
    highRiskCount,
    mediumRiskCount,
    lowRiskCount,
    totalSuggestedRestockUnits,
    estimatedRestockBudgetDzd,
    avgDaysOfCoverage: regionalIntelligence.networkAvgDaysOfCoverage,
    networkUnavailabilityRate: regionalIntelligence.networkUnavailabilityRate,
    modelSummary: {
      evaluatedCount: evaluated.length,
      insufficientDataCount: insufficientDataCount,
      avgWape,
      avgMae,
      avgBaselineWape,
    },
    medicineForecasts,
    regionalIndicators: regionalIntelligence.communeIndicators,
    regionalIntelligence,
  };
}
