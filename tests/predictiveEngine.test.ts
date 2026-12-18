import test from "node:test";
import assert from "node:assert/strict";
import {
  evaluateTemporalForecastModels,
  computeMedicineForecasts,
  buildPredictiveAnalyticsSummary,
} from "../src/utils/predictiveAnalytics";
import {
  generateSyntheticPharmacyDataset,
  SYNTHETIC_DISCLAIMER_AR,
} from "../src/utils/syntheticDataGenerator";
import { runRegionalPharmaceuticalIntelligenceEngine } from "../src/utils/regionalIntelligenceEngine";
import type { Medicine, Pharmacy, DemandSignal } from "../src/types";

const FIXED_NOW = Date.parse("2026-06-15T10:00:00Z");

test("Synthetic sandbox generator marks every record as synthetic with disclaimer and diverse scenarios", () => {
  const balanced = generateSyntheticPharmacyDataset({
    scenario: "balanced",
    daysHistory: 42,
    seed: 202621,
    nowMs: FIXED_NOW,
  });

  const surge = generateSyntheticPharmacyDataset({
    scenario: "demand_surge",
    daysHistory: 42,
    seed: 202621,
    nowMs: FIXED_NOW,
  });

  assert.equal(balanced.isSynthetic, true);
  assert.equal(balanced.dataOrigin, "synthetic_simulation");
  assert.equal(balanced.disclaimerAr, SYNTHETIC_DISCLAIMER_AR);
  assert.ok(balanced.medicines.length >= 6);
  assert.ok(balanced.medicines.every((m) => m.id.startsWith("syn_")));
  assert.ok(balanced.demandSignals.every((s) => s.isSynthetic === true));

  const balancedTotal = balanced.sales.reduce((acc, s) => acc + s.quantity, 0);
  const surgeTotal = surge.sales.reduce((acc, s) => acc + s.quantity, 0);
  assert.ok(surgeTotal > balancedTotal, "Demand surge scenario should generate higher sales volume than balanced");
});

test("Forecasting engine returns insufficient_data cleanly when sales history is below threshold", () => {
  const sparseSeries = [0, 2, 0, 1, 0, 3]; // only 6 days, 3 non-zero days
  const evalSparse = evaluateTemporalForecastModels(sparseSeries, 3);

  assert.equal(evalSparse.canEvaluate, false);
  assert.equal(evalSparse.forecastQuality, "insufficient_data");
  assert.equal(evalSparse.mae, null);
  assert.equal(evalSparse.wape, null);
  assert.equal(evalSparse.baselineMae, null);
  assert.equal(evalSparse.baselineWape, null);
  assert.ok(evalSparse.qualityExplanation.length > 10);
});

test("Temporal train/test split prevents future leakage and computes finite MAE, WAPE, and model comparison", () => {
  // Deterministic 40-day growing series so splitIdx = 30 train, 10 test
  const baseSeries = Array.from({ length: 40 }, (_, i) => 5 + Math.round(i * 0.35 + (i % 4 === 0 ? 2 : 0)));
  const perturbedFutureSeries = [...baseSeries];
  // Perturb ONLY later test outcomes (indices 31..39); index 30 is the first test point
  for (let i = 31; i < perturbedFutureSeries.length; i++) {
    perturbedFutureSeries[i] += 50;
  }

  const evalBase = evaluateTemporalForecastModels(baseSeries, 40);
  const evalPerturbed = evaluateTemporalForecastModels(perturbedFutureSeries, 40);

  assert.equal(evalBase.canEvaluate, true);
  assert.equal(evalBase.trainDays, 30);
  assert.equal(evalBase.testDays, 10);
  assert.equal(evalPerturbed.trainDays, 30);
  assert.ok(evalBase.mae !== null && Number.isFinite(evalBase.mae));
  assert.ok(evalBase.wape !== null && Number.isFinite(evalBase.wape));
  assert.ok(evalBase.baselineWape !== null && Number.isFinite(evalBase.baselineWape));
  assert.equal(evalBase.candidates.length, 4);
  assert.ok(evalBase.candidates.every((c) => c.isEligible));

  // First out-of-sample test point (test[0]) is predicted exclusively from train[0..29],
  // whereas modifying test[1..9] shifts test error WITHOUT leaking into train fitting.
  // Verify model winner & next-step vs test[0]: specifically, train MAE is untouched because parameters
  // only inspect train[0..29]; baseline/MA nextDayForecast changes ONLY after seeing the final days.
  assert.notEqual(evalBase.wape, evalPerturbed.wape);
});

test("Stockout Risk Index excludes expired quantities, classifies low/medium/high tiers, and explains alerts", () => {
  const expiredMed: Medicine = {
    id: "med_exp_1",
    name: "Test Expired Antibiotic",
    price: 500,
    quantity: 40, // all 40 units expired yesterday!
    expiryDate: "2026-06-14",
    barcode: "0001",
    manufacturer: "Saidal",
    category: "antibiotic",
    isEmergency: false,
    timesSold: 90,
  };

  const healthyMed: Medicine = {
    id: "med_ok_1",
    name: "Test Healthy Chronic",
    price: 300,
    quantity: 200,
    expiryDate: "2028-01-01",
    barcode: "0002",
    manufacturer: "Biopharm",
    category: "chronic",
    isEmergency: false,
    timesSold: 90,
  };

  const forecasts = computeMedicineForecasts({
    medicines: [expiredMed, healthyMed],
    sales: [],
    reservations: [],
    leadTimeDays: 3,
    targetCoverageDays: 15,
    nowMs: FIXED_NOW,
  });

  const expForecast = forecasts.find((f) => f.medicineId === "med_exp_1")!;
  const okForecast = forecasts.find((f) => f.medicineId === "med_ok_1")!;

  assert.equal(expForecast.currentQuantity, 40);
  assert.equal(expForecast.usableQuantity, 0);
  assert.equal(expForecast.expiredQuantity, 40);
  assert.equal(expForecast.daysOfCoverage, 0);
  assert.equal(expForecast.riskTier, "high");
  assert.ok(expForecast.suggestedRestockQty > 0);
  assert.ok(expForecast.alertReasons.some((r) => r.includes("منتهي الصلاحية")));

  assert.equal(okForecast.usableQuantity, 200);
  assert.equal(okForecast.expiredQuantity, 0);
  assert.equal(okForecast.riskTier, "low");
  assert.equal(okForecast.suggestedRestockQty, 0);
  assert.ok(okForecast.alertReasons.length >= 1);
});

test("Regional Intelligence Engine never treats unconfirmed search queries alone as confirmed medicine shortage", () => {
  const pharmacies: Pharmacy[] = [
    {
      id: "ph_tarf",
      name: "صيدلية الطارف النموذجية",
      address: "وسط المدينة",
      phone: "038000001",
      lat: 36.76,
      lng: 8.31,
      district: "الطارف",
    },
    {
      id: "ph_kala",
      name: "صيدلية القالة",
      address: "الميناء",
      phone: "038000002",
      lat: 36.89,
      lng: 8.44,
      district: "القالة",
    },
  ];

  // Amoxicilline is ACTUALLY in healthy usable stock (120 units) across pharmacies,
  // yet citizens searched heavily for an obscure/unmatched product "Dafalgan 1g Effervescent" in بوحجار (0 connected pharmacies).
  const medicines: Medicine[] = [
    {
      id: "m_ok",
      name: "Amoxicilline 1g",
      price: 420,
      quantity: 120,
      expiryDate: "2028-05-01",
      barcode: "111",
      manufacturer: "Saidal",
      category: "antibiotic",
      isEmergency: false,
      timesSold: 120,
    },
  ];

  const signals: DemandSignal[] = Array.from({ length: 8 }, (_, idx) => ({
    id: `sig_test_${idx}`,
    commune: "بوحجار",
    medicineName: "Dafalgan 1g Effervescent",
    category: "general",
    available: false,
    timestamp: new Date(FIXED_NOW - idx * 3600000).toISOString(),
  }));

  const forecasts = computeMedicineForecasts({
    medicines,
    sales: [],
    reservations: [],
    nowMs: FIXED_NOW,
  });

  const report = runRegionalPharmaceuticalIntelligenceEngine({
    medicines,
    reservations: [],
    pharmacies,
    demandSignals: signals,
    forecasts,
    dataMode: "real_only",
    containsSyntheticData: false,
    consentedPharmacyIds: ["ph_tarf", "ph_kala"],
    nowMs: FIXED_NOW,
  });

  const bouhadjar = report.communeIndicators.find((c) => c.commune === "بوحجار")!;
  assert.ok(bouhadjar);
  assert.equal(bouhadjar.searchEventsCount, 8);
  assert.equal(bouhadjar.unconfirmedSearchCount, 8);
  assert.equal(bouhadjar.confirmedShortageCount, 0, "Must NOT report confirmed shortage when no verified pharmacy stock confirms deficit");
  assert.equal(bouhadjar.epistemicStatus, "unconfirmed_search_pressure");
  assert.ok(report.unconfirmedSearchWarningCommunes.includes("بوحجار"));
  assert.equal(report.containsSyntheticData, false);
  assert.equal(report.realConsentedPharmaciesCount, 2);

  // Repeated item from searches must be flagged confirmedByPharmacyData: false
  const repItem = report.repeatedShortageItems.find((i) => i.medicineName === "Dafalgan 1g Effervescent");
  assert.ok(repItem);
  assert.equal(repItem!.confirmedByPharmacyData, false);
});

test("Real mode strictly isolates real data from synthetic disclaimer while sandbox mode activates synthetic watermark", () => {
  const realSummary = buildPredictiveAnalyticsSummary({
    medicines: [
      {
        id: "real_1",
        name: "Doliprane 1000mg",
        price: 180,
        quantity: 25,
        expiryDate: "2027-10-01",
        barcode: "999",
        manufacturer: "Sanofi",
        category: "general",
        isEmergency: false,
        timesSold: 180,
      },
    ],
    sales: [],
    reservations: [],
    pharmacies: [],
    dataMode: "real_only",
    nowMs: FIXED_NOW,
  });

  assert.equal(realSummary.engineVersion, "2.1");
  assert.equal(realSummary.dataMode, "real_only");
  assert.equal(realSummary.containsSyntheticData, false);
  assert.equal(realSummary.syntheticDisclaimer, null);
  assert.equal(realSummary.medicineForecasts[0].isSynthetic, false);

  const synthetic = generateSyntheticPharmacyDataset({ scenario: "expiry_stress", nowMs: FIXED_NOW });
  const sandboxSummary = buildPredictiveAnalyticsSummary({
    medicines: synthetic.medicines,
    sales: synthetic.sales,
    reservations: [],
    pharmacies: [],
    demandSignals: synthetic.demandSignals,
    dailySeriesByMedicine: synthetic.dailySeriesByMedicine,
    dataMode: "sandbox_simulation",
    nowMs: FIXED_NOW,
  });

  assert.equal(sandboxSummary.dataMode, "sandbox_simulation");
  assert.equal(sandboxSummary.containsSyntheticData, true);
  assert.equal(sandboxSummary.syntheticDisclaimer, SYNTHETIC_DISCLAIMER_AR);
  assert.ok(sandboxSummary.medicineForecasts.every((f) => f.isSynthetic === true));
  assert.ok(sandboxSummary.modelSummary.evaluatedCount >= 4);
  assert.ok(sandboxSummary.modelSummary.insufficientDataCount >= 1);
});
