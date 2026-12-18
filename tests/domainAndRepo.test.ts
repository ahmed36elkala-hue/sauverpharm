import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import {
  applyStockMovementToMedicine,
  deductFefoBatches,
  getPharmacistApprovedAlternatives,
  matchesMedicineSearch,
  summarizeBatchAvailability,
} from "../src/services/medicineDomain";
import { JsonDataRepository } from "../src/services/jsonFileRepository";
import { buildPredictiveAnalyticsSummary } from "../src/utils/predictiveAnalytics";
import { Medicine, Pharmacy } from "../src/types";

const fixedNow = new Date("2026-06-15T12:00:00.000Z").getTime();

function makeSampleMed(): Medicine {
  return {
    id: "med-test-1",
    name: "Doliprane 1000mg",
    activeIngredient: "Paracétamol",
    dosageForm: "Comprimé 1000mg",
    price: 180,
    quantity: 35,
    expiryDate: "2026-08-01",
    batchNumber: "LOT-A1",
    barcode: "3400935570535",
    manufacturer: "Sanofi",
    category: "general",
    isEmergency: false,
    timesSold: 10,
    pharmacyId: "ph1",
    pharmacyName: "صيدلية الشفاء",
    lastUpdatedAt: "2026-06-15T10:00:00.000Z",
    batches: [
      {
        id: "b-expired",
        batchNumber: "LOT-EXP-01",
        quantity: 5,
        expiryDate: "2026-05-01",
        receivedAt: "2025-11-01T00:00:00.000Z",
        status: "expired",
      },
      {
        id: "b-soon",
        batchNumber: "LOT-SOON-02",
        quantity: 10,
        expiryDate: "2026-07-10",
        receivedAt: "2026-02-01T00:00:00.000Z",
        status: "near_expiry",
      },
      {
        id: "b-valid",
        batchNumber: "LOT-VALID-03",
        quantity: 20,
        expiryDate: "2027-04-01",
        receivedAt: "2026-05-01T00:00:00.000Z",
        status: "active",
      },
    ],
    pharmacistApprovedAlternatives: [
      {
        name: "Paralgan 1000mg",
        activeIngredient: "Paracétamol",
        dosageForm: "Comprimé",
        approvedBy: "د. سمير أحمد",
        approvedAt: "2026-06-10T09:00:00.000Z",
      },
      {
        name: "   ",
        approvedBy: "",
        approvedAt: "2026-06-10T09:00:00.000Z",
      },
    ],
  };
}

test("1. summarizeBatchAvailability separates usable vs expired batches and finds nearest active expiry", () => {
  const med = makeSampleMed();
  const summary = summarizeBatchAvailability(med, fixedNow);
  assert.equal(summary.totalQuantity, 35);
  assert.equal(summary.usableQuantity, 30);
  assert.equal(summary.expiredQuantity, 5);
  assert.equal(summary.nearExpiryQuantity, 10);
  assert.equal(summary.nearestActiveExpiryDate, "2026-07-10");
  assert.equal(summary.activeBatchCount, 2);
});

test("2. deductFefoBatches deducts earliest-expiring active batch first (FEFO) and skips expired batches", () => {
  const med = makeSampleMed();
  const { updatedMedicine, deductedQuantity, batchNumbersTouched } = deductFefoBatches(
    med,
    12,
    fixedNow
  );
  assert.equal(deductedQuantity, 12);
  assert.deepEqual(batchNumbersTouched, ["LOT-SOON-02", "LOT-VALID-03"]);
  const bExp = updatedMedicine.batches?.find((b) => b.id === "b-expired");
  const bSoon = updatedMedicine.batches?.find((b) => b.id === "b-soon");
  const bValid = updatedMedicine.batches?.find((b) => b.id === "b-valid");
  assert.equal(bExp?.quantity, 5); // expired batch untouched by usable dispensing
  assert.equal(bSoon?.quantity, 0);
  assert.equal(bValid?.quantity, 18);
  assert.equal(updatedMedicine.expiryDate, "2027-04-01"); // updated to nearest active remaining batch
});

test("3. applyStockMovementToMedicine records 'in', 'out', and 'expired_quarantine' accurately", () => {
  const med = makeSampleMed();

  const { updatedMedicine: afterIn, movement: inMov } = applyStockMovementToMedicine({
    medicine: med,
    type: "in",
    quantity: 15,
    batchNumber: "LOT-NEW-04",
    expiryDate: "2027-10-01",
    supplierName: "Saidal",
    reason: "تزويد جديد",
    actorName: "د. سمير",
    actorRole: "pharmacist",
    nowMs: fixedNow,
  });
  assert.equal(inMov.quantityDelta, 15);
  assert.equal(afterIn.quantity, 50);

  const { updatedMedicine: afterQuarantine, movement: qMov } = applyStockMovementToMedicine({
    medicine: afterIn,
    type: "expired_quarantine",
    quantity: 5,
    reason: "عزل منتهي الصلاحية",
    actorName: "د. سمير",
    actorRole: "pharmacist",
    nowMs: fixedNow,
  });
  assert.equal(qMov.quantityDelta, -5);
  assert.equal(afterQuarantine.quantity, 45);
  assert.equal(
    afterQuarantine.batches?.find((b) => b.id === "b-expired")?.status,
    "quarantined"
  );
});

test("4. matchesMedicineSearch matches both trade name and active ingredient (DCI)", () => {
  const med = makeSampleMed();
  assert.equal(matchesMedicineSearch(med, "Doliprane"), true);
  assert.equal(matchesMedicineSearch(med, "paracetamol") || matchesMedicineSearch(med, "paracétamol"), true);
  assert.equal(matchesMedicineSearch(med, "3400935570535"), true);
  assert.equal(matchesMedicineSearch(med, "Amoxicilline"), false);
});

test("5. getPharmacistApprovedAlternatives filters unapproved entries and never fabricates alternatives", () => {
  const med = makeSampleMed();
  const alts = getPharmacistApprovedAlternatives(med);
  assert.equal(alts.length, 1);
  assert.equal(alts[0].name, "Paralgan 1000mg");

  const noAltsMed: Medicine = { ...med, pharmacistApprovedAlternatives: undefined };
  assert.deepEqual(getPharmacistApprovedAlternatives(noAltsMed), []);
});

test("6. buildPredictiveAnalyticsSummary respects periodDays and communeFilter and reports storageCapabilities", () => {
  const med = makeSampleMed();
  const pharmacies: Pharmacy[] = [
    {
      id: "ph1",
      name: "صيدلية الشفاء",
      address: "وسط المدينة",
      district: "الطارف",
      phone: "038000001",
      lat: 36.7686,
      lng: 8.3134,
      isOnDuty: true,
    },
    {
      id: "ph2",
      name: "صيدلية القالة",
      address: "القالة",
      district: "القالة",
      phone: "038000002",
      lat: 36.895,
      lng: 8.443,
      isOnDuty: false,
    },
  ];

  const summary = buildPredictiveAnalyticsSummary({
    medicines: [med],
    sales: [],
    reservations: [],
    pharmacies,
    periodDays: 30,
    communeFilter: "الطارف",
    dataMode: "real_only",
    consentedPharmacyIds: ["ph1", "ph2"],
    nowMs: fixedNow,
  });

  assert.equal(summary.appliedPeriodDays, 30);
  assert.equal(summary.appliedCommune, "الطارف");
  assert.equal(summary.storageCapabilities?.isProductionDatabase, false);
  assert.equal(summary.regionalIntelligence.communeIndicators.length, 1);
  assert.equal(summary.regionalIntelligence.communeIndicators[0].commune, "الطارف");
});

test("7. JsonDataRepository persists medicines and stockMovements atomically", () => {
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "sauverpharm-repo-"));
  try {
    const repo = new JsonDataRepository({
      medicinesFile: path.join(tmpDir, "medicines.json"),
      movementsFile: path.join(tmpDir, "movements.json"),
      salesFile: path.join(tmpDir, "sales.json"),
      reservationsFile: path.join(tmpDir, "reservations.json"),
      pharmaciesFile: path.join(tmpDir, "pharmacies.json"),
      demandSignalsFile: path.join(tmpDir, "signals.json"),
    });

    const med = makeSampleMed();
    const { updatedMedicine, movement } = applyStockMovementToMedicine({
      medicine: med,
      type: "out",
      quantity: 3,
      actorName: "اختبار",
      actorRole: "pharmacist",
      nowMs: fixedNow,
    });

    repo.saveMedicines([updatedMedicine]);
    repo.saveMovements([movement]);

    const loadedMeds = repo.loadMedicines();
    const loadedMovements = repo.loadMovements();

    assert.equal(loadedMeds.length, 1);
    assert.equal(loadedMeds[0].quantity, 32);
    assert.equal(loadedMovements.length, 1);
    assert.equal(loadedMovements[0].quantityDelta, -3);
    assert.equal(repo.getCapabilities().backendType, "json_file_store");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
});
