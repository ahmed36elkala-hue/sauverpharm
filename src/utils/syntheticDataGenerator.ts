import { DemandSignal, Medicine, Pharmacy, Sale } from "../types";

export type SyntheticScenarioType =
  | "balanced"
  | "demand_surge"
  | "supply_disruption"
  | "expiry_stress";

export interface SyntheticDataset {
  isSynthetic: true;
  dataOrigin: "synthetic_simulation";
  disclaimerAr: string;
  scenario: SyntheticScenarioType;
  seed: number;
  daysHistory: number;
  generatedAt: string;
  medicines: Medicine[];
  sales: Sale[];
  demandSignals: DemandSignal[];
  dailySeriesByMedicine: Record<string, Array<{ date: string; quantity: number; isSynthetic: true }>>;
  scenarioMetadataByMedicine: Record<
    string,
    {
      scenarioLabelAr: string;
      suggestedLeadTimeDays: number;
      simulatedStockUpdatedHoursAgo: number;
      isSynthetic: true;
    }
  >;
}

/**
 * Deterministic PRNG (Mulberry32) so synthetic sandbox scenarios are reproducible and testable.
 */
function createSeededRng(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export const SYNTHETIC_DISCLAIMER_AR =
  "تنبيه علمي: هذه البيانات اصطناعية ومولّدة للمحاكاة والاختبار فقط، ولا تمثل مبيعات أو أرصدة أو نتائج سوقية حقيقية لصيدليات ولاية الطارف.";

export function generateSyntheticPharmacyDataset(options?: {
  scenario?: SyntheticScenarioType;
  daysHistory?: number;
  seed?: number;
  nowMs?: number;
  pharmacies?: Pharmacy[];
}): SyntheticDataset {
  const scenario: SyntheticScenarioType = options?.scenario || "balanced";
  const daysHistory = Math.max(14, Math.min(90, Math.round(options?.daysHistory || 42)));
  const seed = options?.seed ?? 202621;
  const nowMs = options?.nowMs ?? Date.now();
  const rng = createSeededRng(seed);

  const shiftIsoDate = (daysOffset: number): string =>
    new Date(nowMs + daysOffset * 86400000).toISOString().slice(0, 10);

  const scenarioMultiplier =
    scenario === "demand_surge"
      ? 1.55
      : scenario === "supply_disruption"
        ? 1.15
        : 1.0;

  const syntheticTemplates: Array<{
    id: string;
    name: string;
    price: number;
    category: Medicine["category"];
    isEmergency: boolean;
    manufacturer: string;
    barcode: string;
    baseDaily: number;
    trendSlope: number;
    volatility: number;
    stockDaysLeft: number;
    expiryOffsetDays: number;
    leadTimeDays: number;
    scenarioLabelAr: string;
  }> = [
    {
      id: "syn_m1",
      name: "[محاكاة] Ventoline 100mcg (بخاخ ربو)",
      price: 480,
      category: "emergency",
      isEmergency: true,
      manufacturer: "GSK (محاكاة)",
      barcode: "9900000000101",
      baseDaily: 4.5 * scenarioMultiplier,
      trendSlope: scenario === "demand_surge" ? 0.14 : 0.05,
      volatility: 0.25,
      stockDaysLeft: scenario === "supply_disruption" ? 1.5 : 3.2,
      expiryOffsetDays: 240,
      leadTimeDays: scenario === "supply_disruption" ? 7 : 3,
      scenarioLabelAr: "طلب استعجالي متصاعد مع ضغط على مهلة التوريد",
    },
    {
      id: "syn_m2",
      name: "[محاكاة] Insuline Lantus SoloStar",
      price: 3200,
      category: "chronic",
      isEmergency: false,
      manufacturer: "Sanofi (محاكاة)",
      barcode: "9900000000102",
      baseDaily: 3.2 * scenarioMultiplier,
      trendSlope: 0.02,
      volatility: 0.12,
      stockDaysLeft: 18,
      expiryOffsetDays: 300,
      leadTimeDays: 3,
      scenarioLabelAr: "استهلاك مزمن مستقر ومنتظم",
    },
    {
      id: "syn_m3",
      name: "[محاكاة] Amoxicilline / Acide Clavulanique 1g",
      price: 890,
      category: "antibiotic",
      isEmergency: false,
      manufacturer: "Saidal (محاكاة)",
      barcode: "9900000000103",
      baseDaily: 6.0 * scenarioMultiplier,
      trendSlope: 0.11,
      volatility: 0.35,
      stockDaysLeft: scenario === "demand_surge" ? 2.0 : 5.5,
      expiryOffsetDays: scenario === "expiry_stress" ? 18 : 160,
      leadTimeDays: 4,
      scenarioLabelAr: "موجة طلب موسمية متقلبة على المضادات الحيوية",
    },
    {
      id: "syn_m4",
      name: "[محاكاة] Adrenaline 1mg/ml Amp",
      price: 920,
      category: "emergency",
      isEmergency: true,
      manufacturer: "Saidal (محاكاة)",
      barcode: "9900000000104",
      baseDaily: 1.8 * scenarioMultiplier,
      trendSlope: 0.04,
      volatility: 0.3,
      stockDaysLeft: 0,
      expiryOffsetDays: 190,
      leadTimeDays: 5,
      scenarioLabelAr: "نفاد مخزون كامل في حالة استعجالية",
    },
    {
      id: "syn_m5",
      name: "[محاكاة] Clopidogrel 75mg (أمراض القلب)",
      price: 1450,
      category: "cardiac",
      isEmergency: false,
      manufacturer: "Biopharm (محاكاة)",
      barcode: "9900000000105",
      baseDaily: 2.1,
      trendSlope: -0.01,
      volatility: 0.18,
      stockDaysLeft: scenario === "expiry_stress" ? 45 : 14,
      expiryOffsetDays: scenario === "expiry_stress" ? -5 : 22,
      leadTimeDays: 3,
      scenarioLabelAr: "دفعة قريبة أو منتهية الصلاحية تختبر حساب الكمية القابلة للاستخدام",
    },
    {
      id: "syn_m6",
      name: "[محاكاة] Paracetamol 500mg (صنف نادر الحركة)",
      price: 180,
      category: "general",
      isEmergency: false,
      manufacturer: "Saidal (محاكاة)",
      barcode: "9900000000106",
      baseDaily: 0.4,
      trendSlope: 0,
      volatility: 0.4,
      stockDaysLeft: 65,
      expiryOffsetDays: 360,
      leadTimeDays: 2,
      scenarioLabelAr: "بيانات تاريخية متقطعة لاختبار حد الموثوقية",
    },
  ];

  const medicines: Medicine[] = [];
  const sales: Sale[] = [];
  const dailySeriesByMedicine: SyntheticDataset["dailySeriesByMedicine"] = {};
  const scenarioMetadataByMedicine: SyntheticDataset["scenarioMetadataByMedicine"] = {};

  syntheticTemplates.forEach((tpl, medIdx) => {
    const series: Array<{ date: string; quantity: number; isSynthetic: true }> = [];
    let totalSold = 0;

    // Last medicine intentionally has sparse history (only 6 days) to exercise insufficient_data handling
    const effectiveDays = tpl.id === "syn_m6" ? 6 : daysHistory;

    for (let d = effectiveDays - 1; d >= 0; d--) {
      const dateStr = shiftIsoDate(-d);
      const t = effectiveDays - 1 - d;
      const weekdayFactor = [1.05, 1.1, 1.0, 0.95, 1.05, 0.8, 0.9][(t + medIdx) % 7];
      const noise = 1 + (rng() * 2 - 1) * tpl.volatility;
      const expected = Math.max(0, (tpl.baseDaily + tpl.trendSlope * t) * weekdayFactor * noise);
      const qty = Math.max(0, Math.round(expected));
      totalSold += qty;
      series.push({ date: dateStr, quantity: qty, isSynthetic: true });

      if (qty > 0) {
        sales.push({
          id: `syn_sale_${tpl.id}_${d}`,
          medicineId: tpl.id,
          medicineName: tpl.name,
          quantity: qty,
          price: tpl.price,
          totalPrice: qty * tpl.price,
          date: `${dateStr}T12:00:00Z`,
          invoiceNo: `SYN-${medIdx + 1}-${d}`,
        });
      }
    }

    const simulatedQty =
      tpl.stockDaysLeft <= 0 ? 0 : Math.max(1, Math.round(tpl.baseDaily * tpl.stockDaysLeft));

    medicines.push({
      id: tpl.id,
      name: tpl.name,
      price: tpl.price,
      quantity: simulatedQty,
      expiryDate: shiftIsoDate(tpl.expiryOffsetDays),
      barcode: tpl.barcode,
      manufacturer: tpl.manufacturer,
      category: tpl.category,
      isEmergency: tpl.isEmergency,
      timesSold: totalSold,
      rackLocation: `SIM-${medIdx + 1}`,
    });

    dailySeriesByMedicine[tpl.id] = series;
    scenarioMetadataByMedicine[tpl.id] = {
      scenarioLabelAr: tpl.scenarioLabelAr,
      suggestedLeadTimeDays: tpl.leadTimeDays,
      simulatedStockUpdatedHoursAgo: scenario === "supply_disruption" ? 18 : 2,
      isSynthetic: true,
    };
  });

  const communes = Array.from(
    new Set([
      ...(options?.pharmacies || []).map((p) => (p.district || "الطارف").trim()),
      "الطارف",
      "القالة",
      "الشط",
      "الذرعان",
      "بوحجار",
      "أم الطبول",
    ])
  );

  const demandSignals: DemandSignal[] = [];
  for (let i = 0; i < 42; i++) {
    const med = medicines[i % medicines.length];
    const commune = communes[i % communes.length];
    const hoursAgo = Math.floor(rng() * 72);
    // Simulate higher unconfirmed search volume in outer communes (الذرعان / بوحجار)
    const isOuter = commune === "بوحجار" || commune === "الذرعان" || commune === "أم الطبول";
    const available = isOuter ? false : med.quantity > 0 && rng() > 0.35;

    demandSignals.push({
      id: `syn_sig_${seed}_${i}`,
      commune,
      medicineId: med.id,
      medicineName: med.name,
      category: med.category,
      available,
      timestamp: new Date(nowMs - hoursAgo * 3600000).toISOString(),
      isSynthetic: true,
    });
  }

  return {
    isSynthetic: true,
    dataOrigin: "synthetic_simulation",
    disclaimerAr: SYNTHETIC_DISCLAIMER_AR,
    scenario,
    seed,
    daysHistory,
    generatedAt: new Date(nowMs).toISOString(),
    medicines,
    sales,
    demandSignals,
    dailySeriesByMedicine,
    scenarioMetadataByMedicine,
  };
}
