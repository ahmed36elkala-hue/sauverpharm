import fs from "fs";
import path from "path";
import { DataRepository, getStorageCapabilities } from "./dataRepository";
import {
  DemandSignal,
  Medicine,
  Pharmacy,
  Reservation,
  Sale,
  StockMovement,
  StorageCapabilities,
} from "../types";

export interface JsonRepositoryPaths {
  medicinesFile: string;
  movementsFile: string;
  salesFile: string;
  reservationsFile: string;
  pharmaciesFile: string;
  demandSignalsFile: string;
}

function readJsonArray<T>(filePath: string, fallback: T[]): T[] {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const raw = fs.readFileSync(filePath, "utf-8");
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as T[]) : fallback;
  } catch {
    return fallback;
  }
}

function writeJsonAtomic(filePath: string, data: unknown): void {
  const dir = path.dirname(filePath);
  if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  const tmpFile = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), "utf-8");
  fs.renameSync(tmpFile, filePath);
}

/**
 * Local atomic flat-file JSON implementation of DataRepository.
 * Swappable with PostgreSQL or Firestore repository implementations.
 */
export class JsonDataRepository implements DataRepository {
  private readonly paths: JsonRepositoryPaths;

  constructor(paths: JsonRepositoryPaths) {
    this.paths = paths;
  }

  getCapabilities(): StorageCapabilities {
    return getStorageCapabilities();
  }

  loadMedicines(): Medicine[] {
    return readJsonArray<Medicine>(this.paths.medicinesFile, []);
  }

  saveMedicines(items: Medicine[]): void {
    writeJsonAtomic(this.paths.medicinesFile, items);
  }

  loadMovements(): StockMovement[] {
    return readJsonArray<StockMovement>(this.paths.movementsFile, []);
  }

  saveMovements(items: StockMovement[]): void {
    // Keep most recent 5000 movement records to avoid unbounded file growth
    writeJsonAtomic(this.paths.movementsFile, items.slice(0, 5000));
  }

  loadSales(): Sale[] {
    return readJsonArray<Sale>(this.paths.salesFile, []);
  }

  saveSales(items: Sale[]): void {
    writeJsonAtomic(this.paths.salesFile, items);
  }

  loadReservations(): Reservation[] {
    return readJsonArray<Reservation>(this.paths.reservationsFile, []);
  }

  saveReservations(items: Reservation[]): void {
    writeJsonAtomic(this.paths.reservationsFile, items);
  }

  loadPharmacies(): Pharmacy[] {
    return readJsonArray<Pharmacy>(this.paths.pharmaciesFile, []);
  }

  savePharmacies(items: Pharmacy[]): void {
    writeJsonAtomic(this.paths.pharmaciesFile, items);
  }

  loadDemandSignals(): DemandSignal[] {
    return readJsonArray<DemandSignal>(this.paths.demandSignalsFile, []);
  }

  saveDemandSignals(items: DemandSignal[]): void {
    writeJsonAtomic(this.paths.demandSignalsFile, items);
  }
}
