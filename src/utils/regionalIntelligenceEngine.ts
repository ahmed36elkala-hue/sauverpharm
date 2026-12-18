import {
  DemandSignal,
  Medicine,
  Pharmacy,
  RegionalDemandIndicator,
  RegionalIntelligenceReport,
  Reservation,
  StockForecastItem,
} from "../types";

import { summarizeBatchAvailability } from "../services/medicineDomain";

export interface RegionalEngineInput {
  medicines: Medicine[];
  reservations: Reservation[];
  pharmacies: Pharmacy[];
  demandSignals?: DemandSignal[];
  forecasts: StockForecastItem[];
  dataMode: "real_only" | "sandbox_simulation";
  containsSyntheticData: boolean;
  syntheticWatermark?: string | null;
  consentedPharmacyIds?: string[];
  periodDays?: number | null;
  communeFilter?: string | null;
  nowMs?: number;
}

function clamp(v: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, v));
}

export function runRegionalPharmaceuticalIntelligenceEngine(
  input: RegionalEngineInput
): RegionalIntelligenceReport {
  const {
    medicines,
    reservations,
    pharmacies,
    demandSignals: rawDemandSignals = [],
    forecasts,
    dataMode,
    containsSyntheticData,
    syntheticWatermark = null,
    consentedPharmacyIds,
    periodDays = null,
    communeFilter = null,
    nowMs = Date.now(),
  } = input;

  const periodCutoffMs =
    periodDays && Number.isFinite(Number(periodDays)) && Number(periodDays) > 0
      ? nowMs - Math.round(Number(periodDays)) * 86400000
      : null;

  const demandSignals = periodCutoffMs
    ? rawDemandSignals.filter((s) => {
        const ts = new Date(s.timestamp).getTime();
        return !Number.isFinite(ts) || ts >= periodCutoffMs;
      })
    : rawDemandSignals;

  const scopedReservations = periodCutoffMs
    ? reservations.filter((r) => {
        const ts = new Date(r.reservationDate).getTime();
        return !Number.isFinite(ts) || ts >= periodCutoffMs;
      })
    : reservations;

  const defaultCommunes = ["الطارف", "القالة", "الشط", "الذرعان", "بوحجار", "أم الطبول"];
  const discoveredCommunes = pharmacies
    .map((p) => (p.district || "الطارف").trim())
    .filter(Boolean);
  const signalCommunes = demandSignals
    .map((s) => (s.commune || "").trim())
    .filter(Boolean);

  const allCommunes = Array.from(new Set([...discoveredCommunes, ...signalCommunes, ...defaultCommunes]));

  const consentedSet =
    Array.isArray(consentedPharmacyIds) && consentedPharmacyIds.length > 0
      ? new Set(consentedPharmacyIds)
      : null;

  const realConsentedPharmaciesCount = consentedSet
    ? pharmacies.filter((p) => consentedSet.has(p.id)).length
    : pharmacies.length;

  const realForecasts = forecasts.filter((f) => !f.isSynthetic);
  const activeSupplyForecasts = realForecasts.length > 0 ? realForecasts : forecasts;

  const avgNetworkDoC =
    activeSupplyForecasts.length > 0
      ? Number(
          (
            activeSupplyForecasts.reduce((acc, f) => acc + Math.min(90, f.daysOfCoverage), 0) /
            activeSupplyForecasts.length
          ).toFixed(1)
        )
      : 0;

  // Build map of actual usable inventory status per medicine from verified stock
  const verifiedUsableByMedName = new Map<string, { usableQty: number; isRecent: boolean }>();
  for (const f of activeSupplyForecasts) {
    verifiedUsableByMedName.set(f.medicineName.toLowerCase().trim(), {
      usableQty: f.usableQuantity,
      isRecent: !f.isSynthetic,
    });
  }
  for (const m of medicines) {
    const key = (m.name || "").toLowerCase().trim();
    if (!verifiedUsableByMedName.has(key)) {
      const batchSummary = summarizeBatchAvailability(m, nowMs);
      verifiedUsableByMedName.set(key, {
        usableQty: batchSummary.usableQuantity,
        isRecent: !m.id.startsWith("syn_"),
      });
    }
  }

  const verifiedLowOrZeroRatio =
    activeSupplyForecasts.length > 0
      ? activeSupplyForecasts.filter((f) => f.usableQuantity <= 5 || f.riskTier === "high").length /
        activeSupplyForecasts.length
      : 0;

  const recent48hThreshold = nowMs - 48 * 3600000;
  const globalRepeatTracker = new Map<
    string,
    { communes: Set<string>; totalRepeats: number; confirmedByPharmacyData: boolean }
  >();

  const targetCommunes =
    communeFilter && communeFilter !== "all"
      ? allCommunes.filter((c) => c === communeFilter)
      : allCommunes;

  const rawRows = (targetCommunes.length > 0 ? targetCommunes : allCommunes).map((commune) => {
    const pharmsInCommune = pharmacies.filter(
      (p) => (p.district || "الطارف").trim() === commune
    );
    const pharmacyCount = pharmsInCommune.length;
    const realPharmacyCount = consentedSet
      ? pharmsInCommune.filter((p) => consentedSet.has(p.id)).length
      : pharmacyCount;

    // Aggregate anonymous reservation signals & search signals for this commune
    const resForCommune = scopedReservations.filter(
      (r) =>
        pharmsInCommune.some((p) => p.name === r.pharmacyName) ||
        (r.pharmacyName || "").includes(commune)
    );
    const signalsForCommune = demandSignals.filter(
      (s) => (s.commune || "").trim() === commune
    );

    const isSyntheticDataIncluded = signalsForCommune.some((s) => Boolean(s.isSynthetic)) || containsSyntheticData;

    const searchEventsCount = signalsForCommune.length;
    let unconfirmedSearchCount = 0;
    let verifiedAvailableCount = 0;
    let confirmedShortageCount = 0;
    let recent48hSignals = 0;
    let olderSignals = 0;
    let latestTimestampMs = 0;

    const medMap = new Map<
      string,
      {
        requests: number;
        shortageCount: number;
        unconfirmedSearches: number;
        confirmedAvailable: boolean;
      }
    >();

    for (const s of signalsForCommune) {
      const ts = new Date(s.timestamp).getTime();
      if (Number.isFinite(ts)) {
        if (ts > latestTimestampMs) latestTimestampMs = ts;
        if (ts >= recent48hThreshold) recent48hSignals += 1;
        else olderSignals += 1;
      }

      const medKey = (s.medicineName || "").toLowerCase().trim();
      const verifiedRecord = verifiedUsableByMedName.get(medKey);
      const hasFreshPharmacyVerification = realPharmacyCount > 0 && Boolean(verifiedRecord?.isRecent);
      const confirmedAvailable = hasFreshPharmacyVerification
        ? (verifiedRecord?.usableQty || 0) > 0
        : Boolean(s.available);

      if (confirmedAvailable) {
        verifiedAvailableCount += 1;
      } else if (hasFreshPharmacyVerification && (verifiedRecord?.usableQty || 0) === 0) {
        // Confirmed shortage ONLY when recent real pharmacy inventory verifies 0 usable stock
        confirmedShortageCount += 1;
      } else {
        // Epistemic safeguard: Search without confirmed pharmacy availability is UNCONFIRMED search pressure, NOT proof of shortage
        unconfirmedSearchCount += 1;
      }

      const prev = medMap.get(s.medicineName) || {
        requests: 0,
        shortageCount: 0,
        unconfirmedSearches: 0,
        confirmedAvailable,
      };
      const isShortConfirmed = hasFreshPharmacyVerification && (verifiedRecord?.usableQty || 0) === 0;
      medMap.set(s.medicineName, {
        requests: prev.requests + 1,
        shortageCount: prev.shortageCount + (isShortConfirmed ? 1 : 0),
        unconfirmedSearches: prev.unconfirmedSearches + (confirmedAvailable || isShortConfirmed ? 0 : 1),
        confirmedAvailable: prev.confirmedAvailable || confirmedAvailable,
      });

      if (!confirmedAvailable) {
        const g = globalRepeatTracker.get(s.medicineName) || {
          communes: new Set<string>(),
          totalRepeats: 0,
          confirmedByPharmacyData: false,
        };
        g.communes.add(commune);
        g.totalRepeats += 1;
        if (isShortConfirmed) g.confirmedByPharmacyData = true;
        globalRepeatTracker.set(s.medicineName, g);
      }
    }

    for (const r of resForCommune) {
      const ts = new Date(r.reservationDate).getTime();
      if (Number.isFinite(ts) && ts > latestTimestampMs) latestTimestampMs = ts;

      const med = medicines.find((m) => m.id === r.medicineId);
      const usableQty = med ? summarizeBatchAvailability(med, nowMs).usableQuantity : 0;
      const confirmedAvailable = usableQty > 0;
      const isConfirmedShort = realPharmacyCount > 0 && usableQty <= 3;

      if (isConfirmedShort) {
        confirmedShortageCount += 1;
      } else if (confirmedAvailable) {
        verifiedAvailableCount += 1;
      }

      const prev = medMap.get(r.medicineName) || {
        requests: 0,
        shortageCount: 0,
        unconfirmedSearches: 0,
        confirmedAvailable,
      };
      medMap.set(r.medicineName, {
        requests: prev.requests + Math.max(1, Number(r.quantity) || 1),
        shortageCount: prev.shortageCount + (isConfirmedShort ? 1 : 0),
        unconfirmedSearches: prev.unconfirmedSearches,
        confirmedAvailable: prev.confirmedAvailable || confirmedAvailable,
      });
    }

    const totalDemandEvents = searchEventsCount + resForCommune.length;
    const unconfirmedSearchRatio =
      searchEventsCount > 0
        ? Math.round((unconfirmedSearchCount / searchEventsCount) * 100)
        : 0;

    // Freshness in hours (real pharmacy connected -> fresh; 0 pharmacies -> null)
    const verifiedStockFreshnessHours =
      realPharmacyCount > 0
        ? latestTimestampMs > 0
          ? Number(Math.max(0.5, (nowMs - latestTimestampMs) / 3600000).toFixed(1))
          : 2
        : null;

    // Demand surge % compares recent 48h vs baseline prior activity
    const demandSurgePct =
      olderSignals > 0
        ? Math.round(((recent48hSignals - olderSignals) / Math.max(1, olderSignals)) * 100)
        : recent48hSignals >= 3
          ? Math.min(85, recent48hSignals * 12)
          : 0;

    // Real unavailability rate relies on CONFIRMED pharmacy stock deficits, NOT raw search volume alone
    const confirmedObservations = confirmedShortageCount + verifiedAvailableCount;
    const unavailabilityRate =
      realPharmacyCount > 0
        ? confirmedObservations > 0
          ? Math.round(clamp((confirmedShortageCount / confirmedObservations) * 100 + verifiedLowOrZeroRatio * 20, 0, 95))
          : Math.round(clamp(verifiedLowOrZeroRatio * 65, 5, 85))
        : 0; // Do not claim confirmed shortage rate when 0 pharmacies are connected in commune

    const localCoverageAdjustment = realPharmacyCount > 0 ? 1 : 0;
    const avgDaysOfCoverage =
      realPharmacyCount > 0
        ? Number((avgNetworkDoC * localCoverageAdjustment).toFixed(1))
        : 0;

    const repeatedUnavailableItems = Array.from(medMap.entries())
      .filter(([, stats]) => stats.shortageCount >= 1 || stats.unconfirmedSearches >= 2)
      .map(([name, stats]) => ({
        name,
        repeatCount: stats.shortageCount + stats.unconfirmedSearches,
        verifiedStatus: (stats.shortageCount > 0
          ? "confirmed_shortage"
          : stats.confirmedAvailable
            ? "available_elsewhere"
            : "unverified_search_only") as "confirmed_shortage" | "unverified_search_only" | "available_elsewhere",
      }))
      .sort((a, b) => b.repeatCount - a.repeatCount)
      .slice(0, 3);

    const topDemandedMedicines = Array.from(medMap.entries())
      .map(([name, stats]) => ({ name, ...stats }))
      .sort((a, b) => b.requests - a.requests)
      .slice(0, 4);

    const atRiskCategories = Array.from(
      new Set(
        activeSupplyForecasts
          .filter((f) => f.riskTier === "high" || f.riskTier === "medium")
          .slice(0, 3)
          .map((f) => f.category)
      )
    );

    // Epistemic classification: explicitly separates search pressure from confirmed stock shortages
    let epistemicStatus: RegionalDemandIndicator["epistemicStatus"] = "balanced_supply";
    let epistemicNote =
      "توازن مقبول بين إشارات الطلب والتوفر الفعلي المسجل لدى الصيدليات.";

    if (realPharmacyCount === 0 && searchEventsCount > 0) {
      epistemicStatus = "unconfirmed_search_pressure";
      epistemicNote =
        "ارتفاع في عمليات البحث دون صيدليات مربوطة حديثاً في هذه البلدية — يُصنف كمؤشر طلب غير مؤكد وليس نقصاً فعلياً.";
    } else if (confirmedShortageCount > 0 && unavailabilityRate >= 35) {
      epistemicStatus = "confirmed_supply_deficit";
      epistemicNote = `نقص مؤكد جزئياً: تم التحقق من ${confirmedShortageCount} حالة نفاد/شح في أرصدة الصيدليات الحديثة مع ${searchEventsCount} إشارة بحث.`;
    } else if (unconfirmedSearchCount >= 2 && unconfirmedSearchRatio >= 40) {
      epistemicStatus = "unconfirmed_search_pressure";
      epistemicNote = `رُصدت ${unconfirmedSearchCount} عملية بحث دون توفر مؤكد؛ لا تُحتسب وحدها كدليل نقص فعلي دون مطابقة حديثة من الصيدليات.`;
    }

    const pressureLevel: RegionalDemandIndicator["pressureLevel"] =
      epistemicStatus === "confirmed_supply_deficit" || demandSurgePct >= 40
        ? "high"
        : epistemicStatus === "unconfirmed_search_pressure" || unavailabilityRate >= 25 || totalDemandEvents >= 4
          ? "moderate"
          : "stable";

    const sampleSize = totalDemandEvents + (realPharmacyCount > 0 ? activeSupplyForecasts.length : 0);

    let reliabilityLevel: RegionalDemandIndicator["reliabilityLevel"] = "limited";
    let reliabilityReason = `العينة محدودة (${sampleSize} رصد، ${realPharmacyCount} صيدلية متصلة).`;
    if (realPharmacyCount >= 1 && sampleSize >= 12) {
      reliabilityLevel = realPharmacyCount >= 2 && totalDemandEvents >= 5 ? "high" : "medium";
      reliabilityReason =
        reliabilityLevel === "high"
          ? `عينة جيدة: ${realPharmacyCount} صيدليات موثقة و${sampleSize} رصد محلي حديث.`
          : `عينة متوسطة: تعتمد على ${realPharmacyCount} صيدلية متصلة و${sampleSize} إشارة مجمعة.`;
    } else if (realPharmacyCount === 0) {
      reliabilityLevel = "limited";
      reliabilityReason = "لا توجد صيدلية مربوطة في هذه البلدية حالياً — المؤشر يعتمد على إشارات البحث فقط.";
    }

    const lastUpdatedAt =
      latestTimestampMs > 0 ? new Date(latestTimestampMs).toISOString() : new Date(nowMs).toISOString();

    const decisionInsight =
      epistemicStatus === "confirmed_supply_deficit"
        ? `أولوية تدخل لوجستي في ${commune}: تأكيد شح فعلي (${unavailabilityRate}%) مع ${totalDemandEvents} إشارة طلب — يُوصى بتعزيز إعادة التموين.`
        : epistemicStatus === "unconfirmed_search_pressure"
          ? `مؤشر طلب متنامٍ في ${commune} (${unconfirmedSearchCount} بحث غير مؤكد) — يُوصى بطلب تحديث أرصدة الصيدليات المحلية للتحقق قبل إعلان نقص.`
          : realPharmacyCount === 0
            ? `تغطية صيدلانية رقمية غائبة في ${commune} — يُوصى بإشراك صيدليات البلدية بموافقتها لتغطية الرصد المحلي.`
            : `استقرار نسبي في ${commune} (كفاية مخزون ~${avgDaysOfCoverage} يوم، توافر مؤكد).`;

    return {
      commune,
      pharmacyCount,
      realPharmacyCount,
      demandEvents: totalDemandEvents,
      searchEventsCount,
      unconfirmedSearchCount,
      unconfirmedSearchRatio,
      confirmedShortageCount,
      verifiedAvailableCount,
      verifiedStockFreshnessHours,
      demandSurgePct,
      demandIndex: 0,
      unavailabilityRate,
      avgDaysOfCoverage,
      shortageSignalsCount: confirmedShortageCount,
      repeatedUnavailableItems,
      atRiskCategories,
      topDemandedMedicines,
      pressureLevel,
      epistemicStatus,
      epistemicNote,
      sampleSize,
      reliabilityLevel,
      reliabilityReason,
      lastUpdatedAt,
      isSyntheticDataIncluded,
      decisionInsight,
    };
  });

  const maxDemand = Math.max(1, ...rawRows.map((r) => r.demandEvents));
  const communeIndicators = rawRows
    .map((r) => ({
      ...r,
      demandIndex: r.demandEvents > 0 ? Math.round((r.demandEvents / maxDemand) * 100) : 0,
    }))
    .sort((a, b) => {
      const rank = { confirmed_supply_deficit: 0, unconfirmed_search_pressure: 1, balanced_supply: 2 };
      if (rank[a.epistemicStatus] !== rank[b.epistemicStatus]) {
        return rank[a.epistemicStatus] - rank[b.epistemicStatus];
      }
      return b.demandEvents - a.demandEvents;
    });

  // Inter-commune variance score (0..100) highlighting disparity across communes
  const rates = communeIndicators.map((c) => c.unavailabilityRate);
  const meanRate = rates.length > 0 ? rates.reduce((a, b) => a + b, 0) / rates.length : 0;
  const variance =
    rates.length > 0
      ? rates.reduce((acc, val) => acc + Math.pow(val - meanRate, 2), 0) / rates.length
      : 0;
  const interCommuneVarianceScore = Math.round(clamp(Math.sqrt(variance) * 2.2, 0, 100));

  const networkUnavailabilityRate =
    communeIndicators.filter((c) => c.realPharmacyCount > 0).length > 0
      ? Math.round(
          communeIndicators
            .filter((c) => c.realPharmacyCount > 0)
            .reduce((acc, r, _, arr) => acc + r.unavailabilityRate / arr.length, 0)
        )
      : 0;

  const demandSurgeCommunes = communeIndicators
    .filter((c) => c.demandSurgePct >= 25 || c.demandIndex >= 75)
    .map((c) => c.commune);

  const unconfirmedSearchWarningCommunes = communeIndicators
    .filter((c) => c.epistemicStatus === "unconfirmed_search_pressure")
    .map((c) => c.commune);

  const repeatedShortageItems = Array.from(globalRepeatTracker.entries())
    .filter(([, v]) => v.totalRepeats >= 2)
    .map(([medicineName, v]) => ({
      medicineName,
      communesAffected: v.communes.size,
      totalRepeats: v.totalRepeats,
      confirmedByPharmacyData: v.confirmedByPharmacyData,
    }))
    .sort((a, b) => b.totalRepeats - a.totalRepeats)
    .slice(0, 6);

  return {
    engineName: "Regional Pharmaceutical Intelligence Engine",
    engineVersion: "2.1",
    generatedAt: new Date(nowMs).toISOString(),
    dataMode,
    containsSyntheticData,
    syntheticWatermark,
    appliedPeriodDays: periodDays,
    appliedCommune: communeFilter,
    realConsentedPharmaciesCount,
    totalPharmaciesCount: pharmacies.length,
    networkAvgDaysOfCoverage: avgNetworkDoC,
    networkUnavailabilityRate,
    interCommuneVarianceScore,
    demandSurgeCommunes,
    unconfirmedSearchWarningCommunes,
    repeatedShortageItems,
    communeIndicators,
  };
}
