import {
  DemandSignal,
  Medicine,
  Pharmacy,
  Reservation,
  Sale,
  StockMovement,
  StorageCapabilities,
} from "../types";

export interface DataRepository {
  getCapabilities(): StorageCapabilities;
  loadMedicines(): Medicine[];
  saveMedicines(items: Medicine[]): void;
  loadMovements(): StockMovement[];
  saveMovements(items: StockMovement[]): void;
  loadSales(): Sale[];
  saveSales(items: Sale[]): void;
  loadReservations(): Reservation[];
  saveReservations(items: Reservation[]): void;
  loadPharmacies(): Pharmacy[];
  savePharmacies(items: Pharmacy[]): void;
  loadDemandSignals(): DemandSignal[];
  saveDemandSignals(items: DemandSignal[]): void;
}

/**
 * Honestly reports current persistence tier so UI/Admin/Reports never claim
 * a production relational/cloud database when running on the local JSON adapter.
 */
export function getStorageCapabilities(): StorageCapabilities {
  return {
    backendType: "json_file_store",
    isProductionDatabase: false,
    supportsAcidTransactions: false,
    migrationTarget: "PostgreSQL (Cloud SQL / Drizzle) or Firebase Firestore",
    notesAr:
      "يعمل الخادم حالياً على محوّل ملفات JSON محلي مع كتابة ذرية (Atomic Write) وجاهز عبر واجهة DataRepository للترحيل الفوري نحو PostgreSQL أو Firestore دون تعديل واجهات المستخدم.",
  };
}
