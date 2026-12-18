import {
  Medicine,
  MedicineBatch,
  PharmacistApprovedAlternative,
  StockMovement,
  StockMovementType,
} from "../types";

export interface BatchAvailabilitySummary {
  totalQuantity: number;
  usableQuantity: number;
  expiredQuantity: number;
  nearExpiryQuantity: number;
  quarantinedQuantity: number;
  nearestActiveExpiryDate: string;
  daysUntilExpiry: number | null;
  activeBatchCount: number;
  expiredBatchCount: number;
}

export function normalizeSearchText(input: string | undefined): string {
  return (input || "")
    .toLowerCase()
    .replace(/[أإآ]/g, "ا")
    .replace(/ة/g, "ه")
    .replace(/ى/g, "ي")
    .trim();
}

export function matchesMedicineSearch(med: Medicine, query: string): boolean {
  const q = normalizeSearchText(query);
  if (!q) return true;
  const fields = [
    med.name,
    med.activeIngredient,
    med.dosageForm,
    med.manufacturer,
    med.barcode,
    med.batchNumber,
  ];
  return fields.some((f) => normalizeSearchText(f).includes(q));
}

export function computeBatchStatus(
  expiryDate: string,
  currentStatus?: MedicineBatch["status"],
  nowMs = Date.now()
): MedicineBatch["status"] {
  if (currentStatus === "quarantined") return "quarantined";
  const ts = new Date(expiryDate).getTime();
  if (!Number.isFinite(ts)) return "active";
  const diffDays = Math.ceil((ts - nowMs) / 86400000);
  if (diffDays <= 0) return "expired";
  if (diffDays <= 30) return "near_expiry";
  return "active";
}

export function summarizeBatchAvailability(
  med: Medicine,
  nowMs = Date.now()
): BatchAvailabilitySummary {
  const batches = Array.isArray(med.batches) ? med.batches : [];
  if (batches.length === 0) {
    const rawQty = Math.max(0, Number(med.quantity) || 0);
    const expTs = new Date(med.expiryDate).getTime();
    const daysUntilExpiry = Number.isFinite(expTs)
      ? Math.ceil((expTs - nowMs) / 86400000)
      : null;
    const isExpired = daysUntilExpiry !== null && daysUntilExpiry <= 0;
    const isNear = daysUntilExpiry !== null && daysUntilExpiry > 0 && daysUntilExpiry <= 30;
    return {
      totalQuantity: rawQty,
      usableQuantity: isExpired ? 0 : rawQty,
      expiredQuantity: isExpired ? rawQty : 0,
      nearExpiryQuantity: isNear ? rawQty : 0,
      quarantinedQuantity: 0,
      nearestActiveExpiryDate: med.expiryDate,
      daysUntilExpiry,
      activeBatchCount: rawQty > 0 && !isExpired ? 1 : 0,
      expiredBatchCount: rawQty > 0 && isExpired ? 1 : 0,
    };
  }

  let totalQuantity = 0;
  let usableQuantity = 0;
  let expiredQuantity = 0;
  let nearExpiryQuantity = 0;
  let quarantinedQuantity = 0;
  let nearestTs = Infinity;
  let nearestDate = med.expiryDate;
  let activeBatchCount = 0;
  let expiredBatchCount = 0;

  for (const batch of batches) {
    const qty = Math.max(0, Number(batch.quantity) || 0);
    const status = computeBatchStatus(batch.expiryDate, batch.status, nowMs);
    if (status === "quarantined") {
      quarantinedQuantity += qty;
      continue;
    }
    totalQuantity += qty;
    if (status === "expired") {
      expiredQuantity += qty;
      if (qty > 0) expiredBatchCount += 1;
    } else {
      usableQuantity += qty;
      if (qty > 0) activeBatchCount += 1;
      if (status === "near_expiry") {
        nearExpiryQuantity += qty;
      }
      const ts = new Date(batch.expiryDate).getTime();
      if (qty > 0 && Number.isFinite(ts) && ts < nearestTs) {
        nearestTs = ts;
        nearestDate = batch.expiryDate;
      }
    }
  }

  // Fallback nearest expiry if all batches are 0 or expired
  if (!Number.isFinite(nearestTs)) {
    const sorted = [...batches]
      .filter((b) => b.status !== "quarantined")
      .sort((a, b) => a.expiryDate.localeCompare(b.expiryDate));
    if (sorted[0]) {
      nearestDate = sorted[0].expiryDate;
      const ts = new Date(nearestDate).getTime();
      if (Number.isFinite(ts)) nearestTs = ts;
    }
  }

  const daysUntilExpiry = Number.isFinite(nearestTs)
    ? Math.ceil((nearestTs - nowMs) / 86400000)
    : Number.isFinite(new Date(med.expiryDate).getTime())
      ? Math.ceil((new Date(med.expiryDate).getTime() - nowMs) / 86400000)
      : null;

  return {
    totalQuantity,
    usableQuantity,
    expiredQuantity,
    nearExpiryQuantity,
    quarantinedQuantity,
    nearestActiveExpiryDate: nearestDate,
    daysUntilExpiry,
    activeBatchCount,
    expiredBatchCount,
  };
}

export function ensureInitialMedicineBatches(
  med: Medicine,
  nowIso = new Date().toISOString()
): Medicine {
  const nowMs = new Date(nowIso).getTime();
  if (Array.isArray(med.batches) && med.batches.length > 0) {
    const normalizedBatches = med.batches.map((b) => ({
      ...b,
      status: computeBatchStatus(b.expiryDate, b.status, nowMs),
    }));
    const summary = summarizeBatchAvailability(
      { ...med, batches: normalizedBatches },
      nowMs
    );
    return {
      ...med,
      batches: normalizedBatches,
      quantity: summary.totalQuantity,
      expiryDate: summary.nearestActiveExpiryDate || med.expiryDate,
      lastUpdatedAt: med.lastUpdatedAt || nowIso,
    };
  }

  const batchNo =
    med.batchNumber ||
    `LOT-${String(med.id || "MED").replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase()}-01`;
  const initialBatch: MedicineBatch = {
    id: `batch_${med.id}_01`,
    batchNumber: batchNo,
    quantity: Math.max(0, Number(med.quantity) || 0),
    expiryDate: med.expiryDate,
    receivedAt: med.lastUpdatedAt || nowIso,
    status: computeBatchStatus(med.expiryDate, undefined, nowMs),
  };

  return {
    ...med,
    batchNumber: batchNo,
    batches: [initialBatch],
    lastUpdatedAt: med.lastUpdatedAt || nowIso,
  };
}

/**
 * First-Expired, First-Out (FEFO) deduction across usable batches.
 */
export function deductFefoBatches(
  med: Medicine,
  requestedQty: number,
  nowMs = Date.now()
): { updatedMedicine: Medicine; deductedQuantity: number; batchNumbersTouched: string[] } {
  const nowIso = new Date(nowMs).toISOString();
  const base = ensureInitialMedicineBatches(med, nowIso);
  const batches = (base.batches || []).map((b) => ({ ...b }));
  let remainingToDeduct = Math.max(0, Math.round(requestedQty));
  const touched: string[] = [];

  // Sort non-quarantined, non-expired batches with qty > 0 by earliest expiryDate first (FEFO)
  const sortedIndices = batches
    .map((b, idx) => ({ b, idx, status: computeBatchStatus(b.expiryDate, b.status, nowMs) }))
    .filter((entry) => entry.status !== "quarantined" && entry.status !== "expired" && entry.b.quantity > 0)
    .sort((a, b) => a.b.expiryDate.localeCompare(b.b.expiryDate))
    .map((e) => e.idx);

  let deducted = 0;
  for (const idx of sortedIndices) {
    if (remainingToDeduct <= 0) break;
    const take = Math.min(batches[idx].quantity, remainingToDeduct);
    if (take > 0) {
      batches[idx].quantity -= take;
      remainingToDeduct -= take;
      deducted += take;
      touched.push(batches[idx].batchNumber);
    }
  }

  // Fallback if caller deducts when all batches are expired/empty but raw quantity was > 0
  if (remainingToDeduct > 0) {
    const anyIndices = batches
      .map((b, idx) => ({ b, idx }))
      .filter((e) => e.b.status !== "quarantined" && e.b.quantity > 0)
      .sort((a, b) => a.b.expiryDate.localeCompare(b.b.expiryDate))
      .map((e) => e.idx);
    for (const idx of anyIndices) {
      if (remainingToDeduct <= 0) break;
      const take = Math.min(batches[idx].quantity, remainingToDeduct);
      if (take > 0) {
        batches[idx].quantity -= take;
        remainingToDeduct -= take;
        deducted += take;
        touched.push(batches[idx].batchNumber);
      }
    }
  }

  const nextMedTemp: Medicine = {
    ...base,
    batches,
    lastUpdatedAt: nowIso,
  };
  const summary = summarizeBatchAvailability(nextMedTemp, nowMs);

  return {
    updatedMedicine: {
      ...nextMedTemp,
      quantity: summary.totalQuantity,
      expiryDate: summary.nearestActiveExpiryDate || base.expiryDate,
    },
    deductedQuantity: deducted,
    batchNumbersTouched: Array.from(new Set(touched)),
  };
}

export interface ApplyStockMovementInput {
  medicine: Medicine;
  type: StockMovementType;
  quantity: number;
  batchNumber?: string;
  expiryDate?: string;
  supplierName?: string;
  reason?: string;
  actorName: string;
  actorRole: StockMovement["actorRole"];
  pharmacyId?: string;
  nowMs?: number;
}

export function applyStockMovementToMedicine(
  input: ApplyStockMovementInput
): { updatedMedicine: Medicine; movement: StockMovement } {
  const nowMs = input.nowMs ?? Date.now();
  const nowIso = new Date(nowMs).toISOString();
  const base = ensureInitialMedicineBatches(input.medicine, nowIso);
  const previousQuantity = Math.max(0, Number(base.quantity) || 0);
  const qty = Math.max(0, Math.round(Number(input.quantity) || 0));

  let updatedMedicine: Medicine = { ...base };
  let quantityDelta = 0;
  let usedBatchNumber = input.batchNumber?.trim() || base.batchNumber;
  let usedExpiryDate = input.expiryDate?.trim() || base.expiryDate;

  if (input.type === "in") {
    const targetBatchNo =
      input.batchNumber?.trim() ||
      `LOT-${new Date(nowMs).toISOString().slice(2, 10).replace(/-/g, "")}-${Math.floor(100 + Math.random() * 900)}`;
    const targetExp = input.expiryDate?.trim() || base.expiryDate;
    const batches = (base.batches || []).map((b) => ({ ...b }));
    const existingIdx = batches.findIndex(
      (b) =>
        b.batchNumber === targetBatchNo &&
        b.expiryDate === targetExp &&
        b.status !== "quarantined"
    );
    if (existingIdx >= 0) {
      batches[existingIdx].quantity += qty;
      batches[existingIdx].status = computeBatchStatus(targetExp, batches[existingIdx].status, nowMs);
    } else {
      batches.push({
        id: `batch_${base.id}_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        batchNumber: targetBatchNo,
        quantity: qty,
        expiryDate: targetExp,
        receivedAt: nowIso,
        supplierName: input.supplierName,
        status: computeBatchStatus(targetExp, undefined, nowMs),
      });
    }
    const summary = summarizeBatchAvailability({ ...base, batches }, nowMs);
    updatedMedicine = {
      ...base,
      batches,
      batchNumber: targetBatchNo,
      quantity: summary.totalQuantity,
      expiryDate: summary.nearestActiveExpiryDate || targetExp,
      lastUpdatedAt: nowIso,
    };
    quantityDelta = updatedMedicine.quantity - previousQuantity;
    usedBatchNumber = targetBatchNo;
    usedExpiryDate = targetExp;
  } else if (input.type === "out" || input.type === "reservation_pickup") {
    const fefo = deductFefoBatches(base, qty, nowMs);
    updatedMedicine = {
      ...fefo.updatedMedicine,
      timesSold: (Number(base.timesSold) || 0) + fefo.deductedQuantity,
    };
    quantityDelta = -fefo.deductedQuantity;
    usedBatchNumber = fefo.batchNumbersTouched.join(", ") || usedBatchNumber;
  } else if (input.type === "expired_quarantine") {
    const batches = (base.batches || []).map((b) => {
      const status = computeBatchStatus(b.expiryDate, b.status, nowMs);
      const matchesTarget = input.batchNumber ? b.batchNumber === input.batchNumber : status === "expired";
      if (matchesTarget && b.status !== "quarantined" && b.quantity > 0) {
        return {
          ...b,
          status: "quarantined" as const,
          quarantinedAt: nowIso,
        };
      }
      return { ...b, status };
    });
    const summary = summarizeBatchAvailability({ ...base, batches }, nowMs);
    updatedMedicine = {
      ...base,
      batches,
      quantity: summary.totalQuantity,
      expiryDate: summary.nearestActiveExpiryDate || base.expiryDate,
      lastUpdatedAt: nowIso,
    };
    quantityDelta = updatedMedicine.quantity - previousQuantity;
  } else if (input.type === "adjustment") {
    // Sets exact new quantity via delta or targets primary batch
    const targetNewQty = qty;
    const batches = (base.batches || []).map((b) => ({ ...b }));
    if (batches.length > 0) {
      const activeIdx = batches.findIndex((b) => b.status !== "quarantined");
      if (activeIdx >= 0) {
        const otherQty = batches.reduce(
          (acc, b, idx) => (idx === activeIdx || b.status === "quarantined" ? acc : acc + b.quantity),
          0
        );
        batches[activeIdx].quantity = Math.max(0, targetNewQty - otherQty);
      }
    }
    const summary = summarizeBatchAvailability({ ...base, batches }, nowMs);
    updatedMedicine = {
      ...base,
      batches,
      quantity: batches.length > 0 ? summary.totalQuantity : targetNewQty,
      expiryDate: summary.nearestActiveExpiryDate || base.expiryDate,
      lastUpdatedAt: nowIso,
    };
    quantityDelta = updatedMedicine.quantity - previousQuantity;
  }

  const movement: StockMovement = {
    id: `mov_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
    medicineId: base.id,
    medicineName: base.name,
    type: input.type,
    quantityDelta,
    previousQuantity,
    newQuantity: updatedMedicine.quantity,
    batchNumber: usedBatchNumber,
    expiryDate: usedExpiryDate,
    reason: input.reason?.trim() || undefined,
    actorName: input.actorName,
    actorRole: input.actorRole,
    pharmacyId: input.pharmacyId || base.pharmacyId,
    createdAt: nowIso,
  };

  return { updatedMedicine, movement };
}

/**
 * Regulatory compliance guard:
 * Returns ONLY alternatives explicitly approved by a pharmacist on this SKU.
 * Never auto-generates or recommends therapeutic substitution automatically.
 */
export function getPharmacistApprovedAlternatives(
  med: Medicine
): PharmacistApprovedAlternative[] {
  if (!Array.isArray(med.pharmacistApprovedAlternatives)) return [];
  return med.pharmacistApprovedAlternatives.filter(
    (alt) => Boolean(alt?.name?.trim()) && Boolean(alt?.approvedBy?.trim())
  );
}

export function formatFreshnessLabel(
  isoDate: string | undefined,
  lang: "ar" | "fr" | "en" = "ar",
  nowMs = Date.now()
): string {
  if (!isoDate) {
    return lang === "ar"
      ? "تاريخ التحديث غير متوفر"
      : lang === "fr"
        ? "Date de mise à jour indisponible"
        : "Update timestamp unavailable";
  }
  const ts = new Date(isoDate).getTime();
  if (!Number.isFinite(ts)) return isoDate;
  const diffMins = Math.max(0, Math.round((nowMs - ts) / 60000));
  if (diffMins < 5) {
    return lang === "ar" ? "محدّث الآن" : lang === "fr" ? "Mis à jour à l'instant" : "Updated just now";
  }
  if (diffMins < 60) {
    return lang === "ar"
      ? `منذ ${diffMins} دقيقة`
      : lang === "fr"
        ? `Il y a ${diffMins} min`
        : `${diffMins}m ago`;
  }
  const diffHours = Math.round(diffMins / 60);
  if (diffHours < 24) {
    return lang === "ar"
      ? `منذ ${diffHours} ساعة`
      : lang === "fr"
        ? `Il y a ${diffHours} h`
        : `${diffHours}h ago`;
  }
  const locale = lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-DZ" : "en-US";
  return new Date(ts).toLocaleDateString(locale, {
    year: "numeric",
    month: "short",
    day: "numeric",
  });
}
