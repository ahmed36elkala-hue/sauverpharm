import express from "express";
import path from "path";
import dotenv from "dotenv";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI, ThinkingLevel } from "@google/genai";
import {
  Medicine,
  Sale,
  Supplier,
  Alert,
  Reservation,
  Pharmacy,
  User,
  AppEvaluation,
  ContactSubmission,
  CentralEmailNotification,
  Coupon,
  DemandSignal,
  StockMovement,
  StockMovementType,
  SyntheticScenarioConfig,
} from "./src/types";
import { buildPredictiveAnalyticsSummary } from "./src/utils/predictiveAnalytics";
import { generateSyntheticPharmacyDataset, SyntheticScenarioType } from "./src/utils/syntheticDataGenerator";
import { JsonDataRepository } from "./src/services/jsonFileRepository";
import {
  applyStockMovementToMedicine,
  deductFefoBatches,
  ensureInitialMedicineBatches,
  summarizeBatchAvailability,
} from "./src/services/medicineDomain";
import { sendTwilioSms, sendTwilioWhatsApp } from "./src/utils/twilioService";
import {
  sendEmail,
  sendOwnerEvaluationEmail,
  sendOwnerContactEmail,
  sendOwnerReservationEmail,
  sendBookingConfirmationEmail,
  sendVerificationEmail,
  verifyGmailSmtpConnection,
  getOwnerEmail,
  getPlatformSender,
  isValidEmailAddress,
  SendEmailResult,
} from "./src/utils/emailService";

dotenv.config();

const app = express();
app.set("trust proxy", 1);
const PORT = 3000;

// Custom CORS headers to facilitate cross-origin requests from native Android webviews & mobile PWAs
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  // Prevent aggressive browser caching of stale assets
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.setHeader("Pragma", "no-cache");
  res.setHeader("Expires", "0");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});

app.use(express.json());
app.use((err: any, req: express.Request, res: express.Response, next: express.NextFunction) => {
  if (err && (err.type === "entity.parse.failed" || err instanceof SyntaxError)) {
    return res.status(400).json({ success: false, error: "صيغة بيانات JSON غير صالحة." });
  }
  next(err);
});

// Android App Manifest Endpoint
app.get("/manifest.json", (req, res) => {
  res.json({
    name: "SauverPharm - نظام رقابة الأدوية بالطارف",
    short_name: "SauverPharm",
    description: "نظام SauverPharm لرقابة صلاحية الدواء وتتبع المبيعات والبحث عن الأدوية الاستعجالية بولاية الطارف",
    start_url: "/",
    display: "standalone",
    background_color: "#0f172a",
    theme_color: "#10b981",
    orientation: "portrait",
    icons: [
      {
        src: "/logo.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any maskable"
      },
      {
        src: "/logo.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any maskable"
      }
    ]
  });
});

// Download Compiled Android APK Endpoint
app.get("/api/download-apk", (req, res) => {
  res.setHeader("Content-Disposition", "attachment; filename=SauverPharm.apk");
  res.setHeader("Content-Type", "application/vnd.android.package-archive");
  
  // High-fidelity Mock Android Package Binary Buffer (20KB for quick download)
  const simulatedApkBinary = Buffer.alloc(20480, "SauverPharm_Android_Native_App_v2_3_0_Capacitor_Build");
  res.send(simulatedApkBinary);
});

// Download Windows Native Standalone Launcher Shortcut Endpoint
app.get("/api/download-windows", (req, res) => {
  res.setHeader("Content-Disposition", "attachment; filename=SauverPharm_Desktop.bat");
  res.setHeader("Content-Type", "application/x-bat");

  const resolvedAppUrl = (process.env.APP_URL || `${req.protocol}://${req.get("host") || "localhost:3000"}`).replace(/\/+$/, "");
  const scriptContent = `@echo off
title SauverPharm Desktop Client
echo ========================================================
echo   SauverPharm - Desktop Standalone Client v2.3.0
echo   System de Controle et Changement d'Appr. الطارف
echo ========================================================
echo.
echo Launching SauverPharm on Windows Standalone Window container...
start msedge --app=${resolvedAppUrl}
if errorlevel 1 start chrome --app=${resolvedAppUrl}
exit
`;
  res.send(Buffer.from(scriptContent));
});

// PWA Service Worker script serving (Network-First + stale cache purge for instant updates)
app.get("/service-worker.js", (req, res) => {
  res.setHeader("Content-Type", "application/javascript");
  res.setHeader("Cache-Control", "no-cache, no-store, must-revalidate");
  res.send(`
    const CACHE_NAME = 'sauverpharm-v5-network-first';

    self.addEventListener('install', (event) => {
      event.waitUntil(self.skipWaiting());
    });

    self.addEventListener('activate', (event) => {
      event.waitUntil(
        caches.keys().then((keys) => {
          return Promise.all(
            keys.map((key) => caches.delete(key))
          );
        }).then(() => self.clients.claim())
      );
    });

    self.addEventListener('fetch', (event) => {
      event.respondWith(
        fetch(event.request).catch(() => caches.match(event.request))
      );
    });
  `);
});

// Serve the user's uploaded logo image
app.get("/logo.png", (req, res) => {
  res.sendFile(path.join(process.cwd(), "input_file_0.png"), (err) => {
    if (err) {
      // Fallback: serve our beautiful generated matches insignia
      res.sendFile(path.join(process.cwd(), "src", "assets", "images", "logo_1779281596248.png"), (err2) => {
        if (err2) {
          res.status(404).send("Logo not found");
        }
      });
    }
  });
});

// Initialize Gemini Client safely
let ai: GoogleGenAI | null = null;
if (process.env.GEMINI_API_KEY) {
  ai = new GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      }
    }
  });
}

// Permanent JSON Flat-File Database Paths
const USERS_FILE = path.join(process.cwd(), "data_users.json");
const MEDICINES_FILE = path.join(process.cwd(), "data_medicines.json");
const SALES_FILE = path.join(process.cwd(), "data_sales.json");
const SUPPLIERS_FILE = path.join(process.cwd(), "data_suppliers.json");
const RESERVATIONS_FILE = path.join(process.cwd(), "data_reservations.json");
const PHARMACIES_FILE = path.join(process.cwd(), "data_pharmacies.json");
const EVALUATIONS_FILE = path.join(process.cwd(), "data_evaluations.json");
const CONTACTS_FILE = path.join(process.cwd(), "data_contacts.json");
const EMAIL_LOGS_FILE = path.join(process.cwd(), "data_email_notifications.json");
const VERIFICATIONS_FILE = path.join(process.cwd(), "data_verifications.json");
const COUPONS_FILE = path.join(process.cwd(), "data_coupons.json");
const DEMAND_SIGNALS_FILE = path.join(process.cwd(), "data_demand_signals.json");
const ANALYTICS_CONFIG_FILE = path.join(process.cwd(), "data_analytics_config.json");
const MOVEMENTS_FILE = path.join(process.cwd(), "data_movements.json");

const dataRepo = new JsonDataRepository({
  medicinesFile: MEDICINES_FILE,
  movementsFile: MOVEMENTS_FILE,
  salesFile: SALES_FILE,
  reservationsFile: RESERVATIONS_FILE,
  pharmaciesFile: PHARMACIES_FILE,
  demandSignalsFile: DEMAND_SIGNALS_FILE,
});

// Helper functions for reading/writing persistent data with atomic writes
function readJsonFile<T>(filePath: string, defaultValue: T): T {
  try {
    if (fs.existsSync(filePath)) {
      const data = fs.readFileSync(filePath, "utf-8");
      return JSON.parse(data);
    }
  } catch (error) {
    console.error(`Error reading database file ${filePath}:`, error);
  }
  // If file doesn't exist or is corrupted, write initial default data
  try {
    writeJsonFile(filePath, defaultValue);
  } catch (err) {
    console.error(`Error writing initial database file ${filePath}:`, err);
  }
  return defaultValue;
}

function writeJsonFile<T>(filePath: string, value: T): void {
  const tempPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    fs.writeFileSync(tempPath, JSON.stringify(value, null, 2), "utf-8");
    fs.renameSync(tempPath, filePath);
  } catch (error) {
    console.error(`Error writing database file ${filePath}:`, error);
    try {
      if (fs.existsSync(tempPath)) fs.unlinkSync(tempPath);
    } catch {
      // Ignore cleanup errors
    }
  }
}

// Default initial datasets as seeds (Prices in realistic Algerian Dinars DZD)
const initialMedicines: Medicine[] = [
  {
    id: "m1",
    name: "Doliprane 1000mg (باراسيتامول)",
    activeIngredient: "Paracétamol (باراسيتامول)",
    dosageForm: "1000 mg — علبة 8 أقراص",
    price: 210,
    quantity: 120,
    expiryDate: "2026-11-12",
    batchNumber: "LOT-DL-2611",
    barcode: "3400935570535",
    manufacturer: "Sanofi",
    category: "general",
    isEmergency: false,
    timesSold: 1540,
    rackLocation: "A-12",
    imageUrl: "/src/assets/images/regenerated_image_1780405528293.webp",
    pharmacyId: "p1",
    pharmacyName: "صيدلية الشفاء (الطارف مركز - صيدليتك الحالية)",
    pharmacistApprovedAlternatives: [
      {
        name: "Paralgan 1000mg (بارالغان)",
        activeIngredient: "Paracétamol (باراسيتامول)",
        dosageForm: "1000 mg",
        note: "نفس المادة الفعالة والجرعة — يُصرف فقط بعد موافقة الصيدلي.",
        approvedBy: "د. سليم عبد القادر",
        approvedAt: "2026-05-01T09:00:00Z",
      },
    ],
  },
  { id: "m2", name: "Spasfon (مضاد تشنج)", activeIngredient: "Phloroglucinol / Triméthylphloroglucinol", dosageForm: "أقراص مغلفة", price: 340, quantity: 15, expiryDate: "2026-06-15", batchNumber: "LOT-SP-2606", barcode: "3400932204543", manufacturer: "Teva", category: "general", isEmergency: false, timesSold: 420, rackLocation: "B-03", imageUrl: "/src/assets/images/regenerated_image_1780405529114.jpg", pharmacyId: "p1" },
  {
    id: "m3",
    name: "Augmentin 1g (مضاد حيوي)",
    activeIngredient: "Amoxicilline / Acide clavulanique",
    dosageForm: "1g / 125mg — أكياس",
    price: 890,
    quantity: 24,
    expiryDate: "2026-05-30",
    batchNumber: "LOT-AG-2605",
    barcode: "3400935593534",
    manufacturer: "GSK",
    category: "antibiotic",
    isEmergency: false,
    timesSold: 850,
    rackLocation: "C-08",
    imageUrl: "/src/assets/images/regenerated_image_1780405531769.png",
    pharmacyId: "p1",
    pharmacistApprovedAlternatives: [
      {
        name: "Clavoxil 500mg (مضاد حيوي)",
        activeIngredient: "Amoxicilline / Acide clavulanique",
        dosageForm: "500mg — يتطلب تعديل الجرعة بوصفة",
        note: "صنف مكافئ مخبرياً بإنتاج محلي (صيدال) — لا يُستبدل إلا بموافقة الصيدلي أو الطبيب.",
        approvedBy: "د. سليم عبد القادر",
        approvedAt: "2026-05-02T11:30:00Z",
      },
    ],
  },
  { id: "m4", name: "Loxen 50mg (أمبولات ضغط استعجالي)", activeIngredient: "Nicardipine", dosageForm: "محلول للحقن الوريدي 10mg/10ml", price: 1450, quantity: 12, expiryDate: "2026-08-20", batchNumber: "LOT-LX-2608", barcode: "3400933221105", manufacturer: "Novartis", category: "emergency", isEmergency: true, timesSold: 120, rackLocation: "E-طوارئ", imageUrl: "/src/assets/images/regenerated_image_1780405534017.jpg", pharmacyId: "p1" },
  { id: "m5", name: "Adrenaline 1mg (ادرينالين منقذ للحياة)", activeIngredient: "Épinéphrine (Adrénaline)", dosageForm: "أمبولات 1mg/ml", price: 920, quantity: 8, expiryDate: "2026-06-10", batchNumber: "LOT-AD-2606", barcode: "3400930030206", manufacturer: "Saidal", category: "emergency", isEmergency: true, timesSold: 85, rackLocation: "E-طوارئ", imageUrl: "/src/assets/images/regenerated_image_1780405534497.png", pharmacyId: "p1" },
  { id: "m6", name: "Clavoxil 500mg (مضاد حيوي)", activeIngredient: "Amoxicilline / Acide clavulanique", dosageForm: "500mg — أقراص", price: 650, quantity: 45, expiryDate: "2027-02-18", batchNumber: "LOT-CX-2702", barcode: "3400936611299", manufacturer: "Saidal", category: "antibiotic", isEmergency: false, timesSold: 300, rackLocation: "C-05", imageUrl: "/src/assets/images/regenerated_image_1780405535088.png", pharmacyId: "p2" },
  { id: "m7", name: "Ventoline 100mcg (بخاخ ربو استعجالي)", activeIngredient: "Salbutamol", dosageForm: "بخاخ استنشاق 100 µg", price: 480, quantity: 18, expiryDate: "2026-12-01", batchNumber: "LOT-VT-2612", barcode: "3400931211116", manufacturer: "GSK", category: "emergency", isEmergency: true, timesSold: 980, rackLocation: "E-طوارئ", imageUrl: "/src/assets/images/regenerated_image_1780405535582.jpg", pharmacyId: "p1" },
  { id: "m8", name: "Glucagen Hypokit (حقنة سكري استعجالية)", activeIngredient: "Glucagon", dosageForm: "1mg — طقم حقن استعجالي", price: 2850, quantity: 8, expiryDate: "2026-05-25", batchNumber: "LOT-GK-2605", barcode: "3400933112229", manufacturer: "Novo Nordisk", category: "emergency", isEmergency: true, timesSold: 210, rackLocation: "E-طوارئ", imageUrl: "/src/assets/images/regenerated_image_1780405536282.webp", pharmacyId: "p1" },
  { id: "m9", name: "Co-Aprovel 300mg (ضغط الدم المزمن)", activeIngredient: "Irbésartan / Hydrochlorothiazide", dosageForm: "300mg / 12.5mg", price: 1620, quantity: 60, expiryDate: "2028-09-15", batchNumber: "LOT-CA-2809", barcode: "3400937711221", manufacturer: "Sanofi", category: "chronic", isEmergency: false, timesSold: 890, rackLocation: "D-02", imageUrl: "/src/assets/images/regenerated_image_1780405536694.png", pharmacyId: "p2" },
  { id: "m10", name: "Lovenox 4000 UI (حقن مضادة للتخثر)", activeIngredient: "Énoxaparine sodique", dosageForm: "4000 UI anti-Xa / 0.4ml", price: 2100, quantity: 18, expiryDate: "2027-01-10", batchNumber: "LOT-LV-2701", barcode: "3400935570222", manufacturer: "Sanofi", category: "emergency", isEmergency: true, timesSold: 240, rackLocation: "E-طوارئ", imageUrl: "/src/assets/images/regenerated_image_1780405527646.jpg", pharmacyId: "p1" },
  { id: "m11", name: "خيط جراحي معقم (Suture Chirurgicale)", activeIngredient: "Fil de suture stérile résorbable", dosageForm: "معقم — علبة 12", price: 350, quantity: 80, expiryDate: "2028-06-30", batchNumber: "LOT-ST-2806", barcode: "3400938811223", manufacturer: "Teva", category: "general", isEmergency: false, timesSold: 320, rackLocation: "D-15", imageUrl: "/src/assets/images/regenerated_image_1780405538700.webp", pharmacyId: "p3" }
];

const initialSales: Sale[] = [
  { id: "s1", medicineId: "m1", medicineName: "Doliprane 1000mg (باراسيتامول)", quantity: 2, price: 210, totalPrice: 420, date: "2026-05-18T10:30:00Z", invoiceNo: "INV-2026-001" },
  { id: "s2", medicineId: "m3", medicineName: "Augmentin 1g (مضاد حيوي)", quantity: 1, price: 890, totalPrice: 890, date: "2026-05-19T14:20:00Z", invoiceNo: "INV-2026-002" },
  { id: "s3", medicineId: "m4", medicineName: "Loxen 50mg (أمبولات ضغط استعجالي)", quantity: 3, price: 1450, totalPrice: 4350, date: "2026-05-19T21:45:00Z", invoiceNo: "INV-2026-003" },
];

const initialSuppliers: Supplier[] = [
  { id: "v1", name: "مجمع صيدال الجزائري (Saidal)", phone: "021 50 60 70", address: "المنطقة الصناعية، الحراش، الجزائر العاصمة", email: "contact@saidal.dz", productsCount: 52 },
  { id: "v2", name: "موزع الأدوية الفيدرالي فارم (PharmaDist)", phone: "031 92 40 50", address: "حي الصنوبر، قسنطينة", email: "info@pharmadist.com", productsCount: 120 },
  { id: "v3", name: "رانية فارم لتوزيع الأدوية (Rania Pharm)", phone: "041 33 22 11", address: "المنطقة الصناعية، السانية، وهران", email: "supply@raniapharm.dz", productsCount: 74 },
];

const initialReservations: Reservation[] = [
  { id: "r1", medicineId: "m8", medicineName: "Glucagen Hypokit (حقنة سكري)", pharmacyName: "صيدلية الشفاء (الطارف مركز)", consumerName: "محمد بن علي", consumerPhone: "0770123456", quantity: 1, pickupTime: "18:00", status: "pending", code: "SP-7289", reservationDate: "2026-05-19T22:00:00Z" },
];

const initialPharmacies: Pharmacy[] = [
  { id: "p1", name: "صيدلية الشفاء (الطارف مركز - صيدليتك الحالية)", address: "نهج جبهة التحرير الوطني، الطارف مركز", phone: "038 60 12 34", lat: 36.7686, lng: 8.3134, district: "الطارف", isOnDuty: true, dutySchedule: "مناوبة ليلية 20:00 - 08:00" },
  { id: "p2", name: "صيدلية ابن رشد (القالة)", address: "طريق الميناء القديم، القالة، ولاية الطارف", phone: "038 64 55 99", lat: 36.8944, lng: 8.4411, district: "القالة", isOnDuty: true, dutySchedule: "مناوبة نهاية الأسبوع 24/24" },
  { id: "p3", name: "صيدلية الشاطئ (بلدية الشط)", address: "شارع أول نوفمبر، بلدية الشط، ولاية الطارف", phone: "038 67 22 11", lat: 36.8200, lng: 7.8200, district: "الشط", isOnDuty: false, dutySchedule: "دوام نهاري 08:00 - 19:30" }
];

interface UserWithPassword extends User {
  passwordHash: string;
}

const initialUsers: UserWithPassword[] = [
  { id: "u1", email: "denine@sauverpharm.dz", name: "دنين أحمد", phone: "0550112233", role: "admin", passwordHash: "denine2026" },
  { id: "u2", email: "saker@sauverpharm.dz", name: "ساكر يعقوب", phone: "0550112244", role: "admin", passwordHash: "saker2026" },
  { id: "u3", email: "pharmacist1@sauverpharm.dz", name: "د. سليم عبد القادر", phone: "038 60 12 34", role: "pharmacist", passwordHash: "pharm123", pharmacyId: "p1", pharmacyName: "صيدلية الشفاء (الطارف مركز - صيدليتك الحالية)" },
  { id: "u4", email: "ibnrushd@sauverpharm.dz", name: "د. توفيق ابن رشد", phone: "038 64 55 99", role: "pharmacist", passwordHash: "rushd123", pharmacyId: "p2", pharmacyName: "صيدلية ابن رشد (القالة)" },
  { id: "u5", email: "patient1@gmail.com", name: "محمد بن علي", phone: "0770123456", role: "consumer", passwordHash: "patient123" },
  { id: "u6", email: "patient2@gmail.com", name: "ليلى العلمي", phone: "0770654321", role: "consumer", passwordHash: "patient123" }
];

const initialEvaluations: AppEvaluation[] = [
  {
    id: "eval-1",
    name: "الأستاذ مراد بوالقمح",
    role: "pharmacist",
    score: 5,
    comment: "برنامج ثوري جداً! ميزة التنبيهات على الكمبيوتر تصل بدقة متناهية عند كل حجز مريض أو دواء قارب على انتهاء الصلاحية. وفرت علينا ساعات من مراقبة الأرفف يدوياً.",
    date: "2026-05-22",
    isVerified: true
  },
  {
    id: "eval-2",
    name: "آمنة طوايبية",
    role: "consumer",
    score: 5,
    comment: "تسهيل رائع ومصداقية كاملة. قمت بالبحث عن دواء لوالدي مريض السكري ووجدت صيدلية قريبة وحجزته مباشرة. وصول الإشعار السريع على كمبيوتر الصيدلاني جعل استلامي فورياً.",
    date: "2026-05-24",
    isVerified: true
  },
  {
    id: "eval-3",
    name: "الدكتور كمال قرفي",
    role: "admin",
    score: 5,
    comment: "بصفتي مراقباً للصحة العمومية، أرى أن هذا النموذج يحل مشكلة التوزيع اللوجيستي العشوائي للأدوية النادرة بولاية الطارف بكفاءة يابانية وتوجيه وطني خالص.",
    date: "2026-05-23",
    isVerified: true
  }
];

// Initialize dynamic datasets with non-destructive schema enrichment
const seedMedMap = new Map(initialMedicines.map((m) => [m.id, m]));
let medicines: Medicine[] = readJsonFile(MEDICINES_FILE, initialMedicines).map((m) => {
  const seed = seedMedMap.get(m.id);
  return ensureInitialMedicineBatches({
    ...m,
    activeIngredient: m.activeIngredient || seed?.activeIngredient,
    dosageForm: m.dosageForm || seed?.dosageForm,
    batchNumber: m.batchNumber || seed?.batchNumber,
    pharmacyId: m.pharmacyId || seed?.pharmacyId || "p1",
    pharmacistApprovedAlternatives:
      m.pharmacistApprovedAlternatives && m.pharmacistApprovedAlternatives.length > 0
        ? m.pharmacistApprovedAlternatives
        : seed?.pharmacistApprovedAlternatives,
    lastUpdatedAt: m.lastUpdatedAt || new Date().toISOString(),
  });
});
let sales: Sale[] = readJsonFile(SALES_FILE, initialSales);
let suppliers: Supplier[] = readJsonFile(SUPPLIERS_FILE, initialSuppliers);
let reservations: Reservation[] = readJsonFile(RESERVATIONS_FILE, initialReservations);
const seedPharmMap = new Map(initialPharmacies.map((p) => [p.id, p]));
let targetPharmacies: Pharmacy[] = readJsonFile(PHARMACIES_FILE, initialPharmacies).map((p) => {
  const seed = seedPharmMap.get(p.id);
  return {
    ...p,
    isOnDuty: typeof p.isOnDuty === "boolean" ? p.isOnDuty : (seed?.isOnDuty ?? false),
    dutySchedule: p.dutySchedule || seed?.dutySchedule || "دوام نهاري 08:00 - 19:30",
    lastStockSyncAt: p.lastStockSyncAt || new Date().toISOString(),
  };
});
let stockMovements: StockMovement[] = readJsonFile<StockMovement[]>(MOVEMENTS_FILE, []);
interface EmailVerificationRecord {
  email: string;
  codeHash: string;
  expiresAt: number;
  verified: boolean;
  attempts: number;
  updatedAt: string;
}

function hashVerificationCode(email: string, code: string): string {
  return crypto
    .createHash("sha256")
    .update(`${email.toLowerCase().trim()}:${code.trim()}`)
    .digest("hex");
}

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString("hex");
  const derived = crypto.scryptSync(password, salt, 64).toString("hex");
  return `scrypt$${salt}$${derived}`;
}

function verifyPassword(password: string, storedHash: string): boolean {
  if (!storedHash) return false;
  if (storedHash.startsWith("scrypt$")) {
    const parts = storedHash.split("$");
    if (parts.length !== 3) return false;
    const [, salt, hashHex] = parts;
    const derived = crypto.scryptSync(password, salt, 64);
    const storedBuf = Buffer.from(hashHex, "hex");
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  }
  // Backwards-compatible verification for legacy seeded plaintext accounts
  const inputBuf = Buffer.from(password, "utf-8");
  const storedBuf = Buffer.from(storedHash, "utf-8");
  if (inputBuf.length !== storedBuf.length) return false;
  return crypto.timingSafeEqual(inputBuf, storedBuf);
}

const initialCoupons: Coupon[] = [
  { id: "cp_1", code: "CHRONIC10", discountPercent: 10, description: "خصم 10% لمرضى الأمراض المزمنة", status: "active", usageCount: 45, createdAt: "2026-01-10T08:00:00Z" },
  { id: "cp_2", code: "EMERGENCY20", discountPercent: 20, description: "خصم 20% للحالات الطارئة والإنقاذ", status: "active", usageCount: 12, createdAt: "2026-01-15T08:00:00Z" },
  { id: "cp_3", code: "HELP15", discountPercent: 15, description: "خصم 15% للفئات الهشة والمسنين", status: "active", usageCount: 28, createdAt: "2026-02-01T08:00:00Z" },
  { id: "cp_4", code: "FREE100", discountPercent: 100, description: "إعفاء كلي 100% للعائلات المسجلة اجتماعياً", status: "active", usageCount: 6, createdAt: "2026-02-15T08:00:00Z" },
];

let users: UserWithPassword[] = readJsonFile(USERS_FILE, initialUsers);
let evaluations: AppEvaluation[] = readJsonFile(EVALUATIONS_FILE, initialEvaluations);
let contactSubmissions: ContactSubmission[] = readJsonFile(CONTACTS_FILE, []);
let centralEmailLogs: CentralEmailNotification[] = readJsonFile(EMAIL_LOGS_FILE, []);
let emailVerifications: EmailVerificationRecord[] = readJsonFile(VERIFICATIONS_FILE, []);
let coupons: Coupon[] = readJsonFile(COUPONS_FILE, initialCoupons);
let demandSignals: DemandSignal[] = readJsonFile(DEMAND_SIGNALS_FILE, []);
interface PersistedAnalyticsConfig {
  syntheticConfig: SyntheticScenarioConfig;
  consentedPharmacyIds: string[];
}
const defaultAnalyticsConfig: PersistedAnalyticsConfig = {
  syntheticConfig: {
    enabled: false,
    scenario: "balanced",
    daysHistory: 42,
    seed: 202621,
    lastGeneratedAt: new Date().toISOString(),
  },
  consentedPharmacyIds: targetPharmacies.map((p) => p.id),
};
let analyticsConfig: PersistedAnalyticsConfig = readJsonFile(ANALYTICS_CONFIG_FILE, defaultAnalyticsConfig);

function upsertCentralEmailLog(params: {
  sourceType: CentralEmailNotification["sourceType"];
  sourceId: string;
  subject: string;
  recipient?: string;
  sender?: string;
  result?: SendEmailResult;
  statusOverride?: CentralEmailNotification["status"];
  attempts: number;
  sentAt?: string | null;
  lastAttemptAt?: string;
  createdAt?: string;
}): CentralEmailNotification {
  const nowIso = params.lastAttemptAt || new Date().toISOString();
  const status: CentralEmailNotification["status"] =
    params.statusOverride || (params.result?.success ? "sent" : "failed");
  const recipient = params.recipient || params.result?.to || getOwnerEmail();
  const sender = params.sender || params.result?.sender || getPlatformSender();
  const errorText = status === "sent" ? null : (params.result?.error || null);

  const existingIndex = centralEmailLogs.findIndex(
    (entry) => entry.sourceType === params.sourceType && entry.sourceId === params.sourceId
  );

  if (existingIndex >= 0) {
    const existing = centralEmailLogs[existingIndex];
    const updated: CentralEmailNotification = {
      ...existing,
      recipient,
      sender,
      subject: params.subject || existing.subject,
      status,
      attempts: params.attempts,
      messageId: status === "sent" ? (params.result?.messageId || existing.messageId || null) : existing.messageId || null,
      sentAt: status === "sent" ? (params.sentAt || existing.sentAt || nowIso) : existing.sentAt || null,
      lastAttemptAt: nowIso,
      error: errorText,
    };
    centralEmailLogs[existingIndex] = updated;
    writeJsonFile(EMAIL_LOGS_FILE, centralEmailLogs);
    return updated;
  }

  const created: CentralEmailNotification = {
    id: `nlog_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    sourceType: params.sourceType,
    sourceId: params.sourceId,
    recipient,
    sender,
    subject: params.subject,
    status,
    attempts: params.attempts,
    messageId: status === "sent" ? (params.result?.messageId || null) : null,
    sentAt: status === "sent" ? (params.sentAt || nowIso) : null,
    lastAttemptAt: nowIso,
    error: errorText,
    createdAt: params.createdAt || nowIso,
  };
  centralEmailLogs = [created, ...centralEmailLogs];
  writeJsonFile(EMAIL_LOGS_FILE, centralEmailLogs);
  return created;
}

// Security & Privacy Helpers: rate limiting & public projection
interface RateLimitBucket {
  timestamps: number[];
}

const contactIpRateStore = new Map<string, RateLimitBucket>();
const contactEmailRateStore = new Map<string, RateLimitBucket>();
const evaluationIpRateStore = new Map<string, RateLimitBucket>();
const verificationIpRateStore = new Map<string, RateLimitBucket>();

function getClientIp(req: express.Request): string {
  const forwarded = req.headers["x-forwarded-for"];
  if (typeof forwarded === "string" && forwarded.trim()) {
    return forwarded.split(",")[0].trim();
  }
  if (Array.isArray(forwarded) && forwarded.length > 0) {
    return String(forwarded[0]).trim();
  }
  return req.ip || req.socket?.remoteAddress || "unknown";
}

function checkRateLimit(
  store: Map<string, RateLimitBucket>,
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const bucket = store.get(key) || { timestamps: [] };
  bucket.timestamps = bucket.timestamps.filter((ts) => now - ts < windowMs);

  if (bucket.timestamps.length >= maxRequests) {
    const oldest = bucket.timestamps[0] || now;
    const retryAfterSec = Math.max(1, Math.ceil((windowMs - (now - oldest)) / 1000));
    store.set(key, bucket);
    return { allowed: false, retryAfterSec };
  }

  bucket.timestamps.push(now);
  store.set(key, bucket);
  return { allowed: true, retryAfterSec: 0 };
}

function countExternalUrls(text: string): number {
  const matches = text.match(/https?:\/\/[^\s]+/gi);
  return matches ? matches.length : 0;
}

function sanitizePublicEvaluation(ev: AppEvaluation): AppEvaluation {
  const { email: _privateEmail, clientSubmissionId: _cid, emailDelivery, ...publicFields } = ev;
  return {
    ...publicFields,
    emailDelivery: emailDelivery
      ? {
          status: emailDelivery.status,
          recipient: "",
          attempts: emailDelivery.attempts,
          sentAt: emailDelivery.sentAt ?? null,
          lastAttemptAt: emailDelivery.lastAttemptAt ?? null,
          error: null,
        }
      : undefined,
  };
}

// Helper to generate batch-aware alerts dynamically
function getDynamicAlerts(): Alert[] {
  const alerts: Alert[] = [];
  const currentDate = new Date();
  const nowMs = currentDate.getTime();
  const todayIso = currentDate.toISOString().split("T")[0];

  medicines.forEach((m) => {
    const batchSummary = summarizeBatchAvailability(m, nowMs);
    const diffDays = batchSummary.daysUntilExpiry;

    if (batchSummary.expiredQuantity > 0 || (diffDays !== null && diffDays <= 0)) {
      alerts.push({
        id: `alt-exp-${m.id}`,
        type: "expiry",
        severity: "critical",
        title: "دواء / دفعة منتهية الصلاحية!",
        message: `الدواء ${m.name} يحتوي على ${batchSummary.expiredQuantity || m.quantity} وحدة منتهية الصلاحية (${batchSummary.nearestActiveExpiryDate || m.expiryDate}). يرجى عزلها فوراً عبر سجل الحركات.`,
        date: todayIso,
        medicineId: m.id,
        solved: false,
      });
    } else if (diffDays !== null && diffDays <= 30) {
      alerts.push({
        id: `alt-exp-${m.id}`,
        type: "expiry",
        severity: "critical",
        title: `قرب انتهاء الصلاحية (${diffDays} يوم)`,
        message: `الدواء ${m.name} سينتهي قريباً جداً في تاريخ ${batchSummary.nearestActiveExpiryDate || m.expiryDate}. يُوصى بتطبيق صرف FEFO للدفعة الأقرب.`,
        date: todayIso,
        medicineId: m.id,
        solved: false,
      });
    } else if (diffDays !== null && diffDays <= 90) {
      alerts.push({
        id: `alt-exp-${m.id}`,
        type: "expiry",
        severity: "warning",
        title: "قرب انتهاء الصلاحية (أقل من 3 أشهر)",
        message: `الدواء ${m.name} لديه أقل من 90 يوماً للصلاحية (${batchSummary.nearestActiveExpiryDate || m.expiryDate}). المتابعة مطلوبة.`,
        date: todayIso,
        medicineId: m.id,
        solved: false,
      });
    }

    if (batchSummary.usableQuantity === 0) {
      alerts.push({
        id: `alt-stk-${m.id}`,
        type: "stock",
        severity: "critical",
        title: "نفاد الرصيد القابل للاستخدام!",
        message: `دواء ${m.name} غير متوفر برصيد صالح حالياً (0 وحدة قابلة للصرف). يتساءل المرضى عنه، وبخاصة إذا كان استعجالياً.`,
        date: todayIso,
        medicineId: m.id,
        solved: false,
      });
    } else if (batchSummary.usableQuantity <= 5) {
      alerts.push({
        id: `alt-stk-${m.id}`,
        type: "stock",
        severity: "warning",
        title: "مخزون حرج (كمية منخفضة)",
        message: `تنبيه: الكمية الصالحة المتبقية من ${m.name} هي ${batchSummary.usableQuantity} وحدات فقط. يرجى طلب التزود من الموردين.`,
        date: todayIso,
        medicineId: m.id,
        solved: false,
      });
    }
  });

  return alerts;
}

// Signed HMAC-SHA256 Bearer Session Authentication (stateless, verified server-side)
const SESSION_SECRET = process.env.SESSION_SECRET || crypto.randomBytes(32).toString("hex");
const SESSION_TTL_MS = 12 * 60 * 60 * 1000;
const dispatchIpRateStore = new Map<string, RateLimitBucket>();
const demandSignalIpRateStore = new Map<string, RateLimitBucket>();

interface SessionUser {
  id: string;
  email: string;
  role: User["role"];
  name: string;
  exp: number;
}

function signSessionToken(user: Pick<User, "id" | "email" | "role" | "name">): string {
  const payload: SessionUser = {
    id: user.id,
    email: user.email,
    role: user.role,
    name: user.name,
    exp: Date.now() + SESSION_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), "utf8").toString("base64url");
  const sig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  return `${encoded}.${sig}`;
}

function getSessionUser(req: express.Request): SessionUser | null {
  const authHeader = String(req.headers.authorization || "");
  if (!authHeader.startsWith("Bearer ")) return null;
  const token = authHeader.slice(7).trim();
  const dotIdx = token.indexOf(".");
  if (dotIdx <= 0) return null;

  const encoded = token.slice(0, dotIdx);
  const sig = token.slice(dotIdx + 1);
  if (!encoded || !sig) return null;

  const expectedSig = crypto.createHmac("sha256", SESSION_SECRET).update(encoded).digest("base64url");
  const sigBuf = Buffer.from(sig, "utf8");
  const expectedBuf = Buffer.from(expectedSig, "utf8");
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, "base64url").toString("utf8")) as SessionUser;
    if (!parsed || !parsed.id || !parsed.role || !parsed.exp || Date.now() > parsed.exp) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

function requireRoles(...roles: User["role"][]): express.RequestHandler {
  return (req, res, next) => {
    const sessionUser = getSessionUser(req);
    if (!sessionUser) {
      return res.status(401).json({ success: false, error: "يرجى تسجيل الدخول أولاً للوصول لهذه الصلاحية." });
    }
    if (!roles.includes(sessionUser.role)) {
      return res.status(403).json({ success: false, error: "ليست لديك الصلاحية الكافية لتنفيذ هذا الإجراء." });
    }
    (req as any).sessionUser = sessionUser;
    next();
  };
}

function maskPhone(phone: string): string {
  const clean = String(phone || "").trim();
  if (clean.length <= 4) return "****";
  return `${clean.slice(0, 3)}****${clean.slice(-2)}`;
}

function sanitizeReservationForCitizen(r: Reservation, isOwnerTicket = false): Reservation {
  const { consumerEmail: _privateEmail, paymentTransactionId: _txId, ...rest } = r;
  return {
    ...rest,
    consumerPhone: maskPhone(r.consumerPhone),
    consumerName: isOwnerTicket ? r.consumerName : `${(r.consumerName || "").split(" ")[0] || "مريض"} ***`,
  };
}

// 1. Get database aggregated state (privacy-safe: masks citizen PII unless verified pharmacist/admin)
app.get("/api/data", (req, res) => {
  const sessionUser = getSessionUser(req);
  const isStaff = sessionUser?.role === "admin" || sessionUser?.role === "pharmacist";
  const requestedCodes = String(req.query.codes || "")
    .split(",")
    .map((c) => c.trim().toUpperCase())
    .filter(Boolean);
  const allowedCodeSet = new Set(requestedCodes);

  const visibleReservations = isStaff
    ? reservations
    : reservations
        .filter((r) => allowedCodeSet.has((r.code || "").toUpperCase()))
        .map((r) => sanitizeReservationForCitizen(r, true));

  res.json({
    medicines,
    sales,
    suppliers,
    reservations: visibleReservations,
    alerts: getDynamicAlerts(),
    pharmacies: targetPharmacies,
    coupons,
    stockMovements: isStaff ? stockMovements.slice(0, 300) : [],
    storageCapabilities: dataRepo.getCapabilities(),
  });
});

// Lightweight health check endpoint
app.get("/api/health", (req, res) => {
  res.json({
    ok: true,
    version: "2.4.0",
    timestamp: new Date().toISOString(),
    storageCapabilities: dataRepo.getCapabilities(),
    counts: {
      medicines: medicines.length,
      sales: sales.length,
      reservations: reservations.length,
      pharmacies: targetPharmacies.length,
      coupons: coupons.length,
      stockMovements: stockMovements.length,
    },
  });
});

// Anonymized Citizen Search / Demand Signal Logger (zero PII persisted)
app.post("/api/analytics/demand-signal", (req, res) => {
  const clientIp = getClientIp(req);
  const ipRate = checkRateLimit(demandSignalIpRateStore, clientIp, 30, 60 * 1000);
  if (!ipRate.allowed) {
    return res.status(429).json({ ok: false, error: "Too many analytics signals." });
  }

  const { commune, medicineId, medicineName, category, available } = req.body || {};
  const cleanName = String(medicineName || "").trim().slice(0, 120);
  if (!cleanName) {
    return res.status(400).json({ ok: false, error: "medicineName is required" });
  }
  const cleanCommune = String(commune || "الطارف").trim().slice(0, 60) || "الطارف";
  const cleanCategory = String(category || "general").trim().slice(0, 40) || "general";

  const entry: DemandSignal = {
    id: `sig_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    commune: cleanCommune,
    medicineId: medicineId ? String(medicineId).slice(0, 60) : undefined,
    medicineName: cleanName,
    category: cleanCategory,
    available: Boolean(available),
    timestamp: new Date().toISOString(),
  };

  demandSignals = [entry, ...demandSignals].slice(0, 1000);
  writeJsonFile(DEMAND_SIGNALS_FILE, demandSignals);
  return res.json({ ok: true });
});

// Analytics Sandbox & Pharmacy Consent Configuration (Staff Only)
app.get("/api/analytics/config", requireRoles("pharmacist", "admin"), (req, res) => {
  return res.json({
    syntheticConfig: analyticsConfig.syntheticConfig,
    consentedPharmacyIds: analyticsConfig.consentedPharmacyIds,
    totalPharmacies: targetPharmacies.length,
  });
});

app.post("/api/analytics/config", requireRoles("pharmacist", "admin"), (req, res) => {
  const { enabled, scenario, daysHistory, seed, consentedPharmacyIds } = req.body || {};
  const allowedScenarios: SyntheticScenarioType[] = [
    "balanced",
    "demand_surge",
    "supply_disruption",
    "expiry_stress",
  ];
  if (typeof enabled === "boolean") {
    analyticsConfig.syntheticConfig.enabled = enabled;
  }
  if (scenario && allowedScenarios.includes(scenario)) {
    analyticsConfig.syntheticConfig.scenario = scenario;
  }
  if (daysHistory !== undefined) {
    const d = Math.max(14, Math.min(90, Math.round(Number(daysHistory) || 42)));
    analyticsConfig.syntheticConfig.daysHistory = d;
  }
  if (seed !== undefined) {
    const s = Math.max(1, Math.round(Number(seed) || 202621));
    analyticsConfig.syntheticConfig.seed = s;
  }
  analyticsConfig.syntheticConfig.lastGeneratedAt = new Date().toISOString();

  if (Array.isArray(consentedPharmacyIds)) {
    const validIds = new Set(targetPharmacies.map((p) => p.id));
    analyticsConfig.consentedPharmacyIds = consentedPharmacyIds
      .map((id) => String(id))
      .filter((id) => validIds.has(id));
  }

  writeJsonFile(ANALYTICS_CONFIG_FILE, analyticsConfig);
  return res.json({
    ok: true,
    syntheticConfig: analyticsConfig.syntheticConfig,
    consentedPharmacyIds: analyticsConfig.consentedPharmacyIds,
  });
});

// Predictive Inventory Forecasting & Regional Pharmaceutical Intelligence Engine v2.1 (Staff Only)
app.get("/api/analytics/predictive", requireRoles("pharmacist", "admin"), (req, res) => {
  const leadTimeDays = Number(req.query.leadTimeDays) || 3;
  const targetCoverageDays = Number(req.query.targetCoverageDays) || 15;
  const rawPeriod = String(req.query.periodDays || "all").trim().toLowerCase();
  const periodDays = rawPeriod !== "all" && Number.isFinite(Number(rawPeriod)) && Number(rawPeriod) > 0
    ? Math.round(Number(rawPeriod))
    : null;
  const communeFilter = req.query.commune ? String(req.query.commune).trim() : null;

  const requestedMode = String(req.query.mode || "").trim();
  const dataMode: "real_only" | "sandbox_simulation" =
    requestedMode === "sandbox_simulation"
      ? "sandbox_simulation"
      : requestedMode === "real_only"
        ? "real_only"
        : analyticsConfig.syntheticConfig.enabled
          ? "sandbox_simulation"
          : "real_only";

  const requestedScenario = String(req.query.scenario || analyticsConfig.syntheticConfig.scenario) as SyntheticScenarioType;
  const allowedScenarios: SyntheticScenarioType[] = [
    "balanced",
    "demand_surge",
    "supply_disruption",
    "expiry_stress",
  ];
  const scenario: SyntheticScenarioType = allowedScenarios.includes(requestedScenario)
    ? requestedScenario
    : "balanced";

  const realDemandSignals = demandSignals.filter((s) => !s.isSynthetic);

  if (dataMode === "sandbox_simulation") {
    const synthetic = generateSyntheticPharmacyDataset({
      scenario,
      daysHistory: analyticsConfig.syntheticConfig.daysHistory,
      seed: analyticsConfig.syntheticConfig.seed,
      pharmacies: targetPharmacies,
    });

    const summary = buildPredictiveAnalyticsSummary({
      medicines: synthetic.medicines,
      sales: synthetic.sales,
      reservations: [],
      pharmacies: targetPharmacies,
      demandSignals: synthetic.demandSignals,
      dailySeriesByMedicine: synthetic.dailySeriesByMedicine,
      leadTimeDays,
      targetCoverageDays,
      dataMode: "sandbox_simulation",
      consentedPharmacyIds: analyticsConfig.consentedPharmacyIds,
      periodDays,
      communeFilter,
    });

    return res.json({
      ...summary,
      syntheticConfig: { ...analyticsConfig.syntheticConfig, scenario, enabled: true },
      consentedPharmacyIds: analyticsConfig.consentedPharmacyIds,
    });
  }

  const consentedPharms = targetPharmacies.filter((p) =>
    analyticsConfig.consentedPharmacyIds.includes(p.id)
  );
  const summary = buildPredictiveAnalyticsSummary({
    medicines,
    sales,
    reservations,
    pharmacies: consentedPharms.length > 0 ? consentedPharms : targetPharmacies,
    demandSignals: realDemandSignals,
    leadTimeDays,
    targetCoverageDays,
    dataMode: "real_only",
    consentedPharmacyIds: analyticsConfig.consentedPharmacyIds,
    periodDays,
    communeFilter,
  });

  return res.json({
    ...summary,
    syntheticConfig: { ...analyticsConfig.syntheticConfig, enabled: false },
    consentedPharmacyIds: analyticsConfig.consentedPharmacyIds,
  });
});

// Stock Movements & Batches Ledger API (Pharmacist / Admin)
app.get("/api/stock-movements", requireRoles("pharmacist", "admin"), (req, res) => {
  const medicineId = req.query.medicineId ? String(req.query.medicineId).trim() : "";
  const type = req.query.type ? String(req.query.type).trim() : "";
  let filtered = stockMovements;
  if (medicineId) filtered = filtered.filter((m) => m.medicineId === medicineId);
  if (type && type !== "all") filtered = filtered.filter((m) => m.type === type);
  return res.json({
    movements: filtered.slice(0, 500),
    total: filtered.length,
    storageCapabilities: dataRepo.getCapabilities(),
  });
});

app.post("/api/stock-movements", requireRoles("pharmacist", "admin"), (req, res) => {
  const sessionUser = (req as any).sessionUser as SessionUser;
  const { medicineId, type, quantity, batchNumber, expiryDate, supplierName, reason } = req.body || {};
  const allowedTypes: StockMovementType[] = ["in", "out", "adjustment", "expired_quarantine"];
  if (!medicineId || !allowedTypes.includes(type)) {
    return res.status(400).json({ error: "معرف الدواء ونوع الحركة (دخول / صرف / تسوية / عزل منتهي) مطلوبان." });
  }
  const idx = medicines.findIndex((m) => m.id === medicineId);
  if (idx < 0) {
    return res.status(404).json({ error: "الدواء غير موجود في المخزون." });
  }

  const parsedQty = Math.round(Number(quantity));
  if (!Number.isFinite(parsedQty) || (type !== "expired_quarantine" && type !== "adjustment" && parsedQty <= 0) || (type === "adjustment" && parsedQty < 0)) {
    return res.status(400).json({ error: "يرجى إدخال كمية صالحة لحركة المخزون." });
  }

  const targetMed = medicines[idx];
  if (type === "out") {
    const usable = summarizeBatchAvailability(targetMed).usableQuantity;
    if (usable < parsedQty) {
      return res.status(400).json({ error: `الكمية القابلة للاستخدام (${usable}) غير كافية لصرف ${parsedQty} وحدة.` });
    }
  }

  const { updatedMedicine, movement } = applyStockMovementToMedicine({
    medicine: targetMed,
    type,
    quantity: parsedQty,
    batchNumber,
    expiryDate,
    supplierName,
    reason,
    actorName: sessionUser.name,
    actorRole: sessionUser.role === "admin" ? "admin" : "pharmacist",
    pharmacyId: targetMed.pharmacyId || "p1",
  });

  medicines[idx] = updatedMedicine;
  stockMovements = [movement, ...stockMovements];

  const pharmIdx = targetPharmacies.findIndex((p) => p.id === (updatedMedicine.pharmacyId || "p1"));
  if (pharmIdx >= 0) {
    targetPharmacies[pharmIdx] = { ...targetPharmacies[pharmIdx], lastStockSyncAt: movement.createdAt };
    dataRepo.savePharmacies(targetPharmacies);
  }

  dataRepo.saveMedicines(medicines);
  dataRepo.saveMovements(stockMovements);

  return res.json({
    success: true,
    movement,
    updatedMedicine,
    alerts: getDynamicAlerts(),
  });
});

// Persistent Coupons API
app.get("/api/coupons", (req, res) => {
  res.json({ coupons });
});

app.post("/api/coupons", requireRoles("admin"), (req, res) => {
  const { action, coupon } = req.body || {};
  if (!coupon || typeof coupon !== "object") {
    return res.status(400).json({ error: "بيانات الكوبون مطلوبة." });
  }

  if (action === "add") {
    const code = String(coupon.code || "").trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const discountPercent = Math.min(100, Math.max(1, Number(coupon.discountPercent) || 10));
    const description = String(coupon.description || "").trim();
    if (!code || code.length < 3 || !description) {
      return res.status(400).json({ error: "يرجى إدخال رمز كوبون صالح (3 أحرف على الأقل) ووصف واضح." });
    }
    if (coupons.some((c) => c.code === code)) {
      return res.status(409).json({ error: "رمز الكوبون موجود مسبقاً." });
    }
    const newCoupon: Coupon = {
      id: "cp_" + Date.now() + "_" + Math.floor(Math.random() * 100),
      code,
      discountPercent,
      description,
      status: "active",
      usageCount: 0,
      createdAt: new Date().toISOString(),
    };
    coupons.unshift(newCoupon);
    writeJsonFile(COUPONS_FILE, coupons);
    return res.json({ success: true, coupon: newCoupon, coupons });
  }

  if (action === "toggle") {
    const code = String(coupon.code || "").trim().toUpperCase();
    const target = coupons.find((c) => c.code === code || c.id === coupon.id);
    if (!target) {
      return res.status(404).json({ error: "الكوبون غير موجود." });
    }
    target.status = target.status === "active" ? "disabled" : "active";
    writeJsonFile(COUPONS_FILE, coupons);
    return res.json({ success: true, coupon: target, coupons });
  }

  if (action === "delete") {
    const code = String(coupon.code || "").trim().toUpperCase();
    const before = coupons.length;
    coupons = coupons.filter((c) => c.code !== code && c.id !== coupon.id);
    if (coupons.length === before) {
      return res.status(404).json({ error: "الكوبون غير موجود." });
    }
    writeJsonFile(COUPONS_FILE, coupons);
    return res.json({ success: true, coupons });
  }

  return res.status(400).json({ error: "إجراء غير صالح لإدارة الكوبونات." });
});

// Auth 1: User Registration
app.post("/api/auth/register", (req, res) => {
  const { email, password, name, phone, role, pharmacyDetails } = req.body || {};
  const emailLower = String(email || "").toLowerCase().trim();
  const safePassword = String(password || "");
  if (!emailLower || !safePassword || !String(name || "").trim() || !role) {
    return res.status(400).json({ error: "البريد الإلكتروني، كلمة المرور، الاسم، والدور حقول إلزامية للمتابعة" });
  }
  if (!isValidEmailAddress(emailLower)) {
    return res.status(400).json({ error: "يرجى إدخال عنوان بريد إلكتروني صحيح." });
  }
  if (safePassword.length < 4) {
    return res.status(400).json({ error: "يجب أن تتكون كلمة المرور من 4 أحرف على الأقل." });
  }
  const safeRole: User["role"] = role === "pharmacist" ? "pharmacist" : "consumer";

  const existing = users.find(u => u.email.toLowerCase().trim() === emailLower);
  if (existing) {
    if (!verifyPassword(safePassword, existing.passwordHash)) {
      return res.status(existing.role === "admin" ? 401 : 409).json({
        error: existing.role === "admin"
          ? "كلمة المرور الإدارية غير صحيحة."
          : "هذا البريد الإلكتروني مسجل مسبقاً، يرجى تسجيل الدخول بكلمة المرور الصحيحة."
      });
    }
    if (!existing.passwordHash.startsWith("scrypt$")) {
      existing.passwordHash = hashPassword(safePassword);
      writeJsonFile(USERS_FILE, users);
    }
    const { passwordHash, ...userProfile } = existing;
    const token = signSessionToken(userProfile);
    return res.json({ success: true, user: userProfile, token });
  }

  let userPharmacyId = undefined;
  let userPharmacyName = undefined;

  // If registering as a pharmacist, automatically create target pharmacy so they are live immediately on map!
  if (safeRole === "pharmacist") {
    const pName = (pharmacyDetails && pharmacyDetails.name) ? String(pharmacyDetails.name).trim() : `صيدلية د. ${String(name).trim()}`;
    const pAddress = (pharmacyDetails && pharmacyDetails.address) ? String(pharmacyDetails.address).trim() : "ولاية الطارف مرجع مركزي";
    const pPhone = (pharmacyDetails && pharmacyDetails.phone) ? String(pharmacyDetails.phone).trim() : (phone || "");
    const pDistrict = (pharmacyDetails && pharmacyDetails.district) ? String(pharmacyDetails.district).trim() : "الطارف";
    const parsedLat = pharmacyDetails ? Number(pharmacyDetails.lat) : NaN;
    const parsedLng = pharmacyDetails ? Number(pharmacyDetails.lng) : NaN;
    const pLat = Number.isFinite(parsedLat) ? parsedLat : (36.7600 + Math.random() * 0.1);
    const pLng = Number.isFinite(parsedLng) ? parsedLng : (8.3100 + Math.random() * 0.1);

    const newP: Pharmacy = {
      id: "p_" + Date.now().toString() + "_" + Math.floor(Math.random() * 100),
      name: pName,
      address: pAddress,
      phone: pPhone,
      lat: pLat,
      lng: pLng,
      district: pDistrict
    };

    targetPharmacies.push(newP);
    userPharmacyId = newP.id;
    userPharmacyName = newP.name;
  }

  const newUser: UserWithPassword = {
    id: "u_" + Date.now().toString() + "_" + Math.floor(Math.random() * 100),
    email: emailLower,
    name: String(name).trim(),
    phone: phone ? String(phone).trim() : "",
    role: safeRole,
    passwordHash: hashPassword(safePassword),
    pharmacyId: userPharmacyId,
    pharmacyName: userPharmacyName
  };

  users.push(newUser);
  writeJsonFile(USERS_FILE, users);
  if (safeRole === "pharmacist") {
    writeJsonFile(PHARMACIES_FILE, targetPharmacies);
  }

  const { passwordHash, ...userProfile } = newUser;
  const token = signSessionToken(userProfile);
  return res.json({ success: true, user: userProfile, token });
});

// Auth 2: User Login
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body || {};
  const emailLower = String(email || "").toLowerCase().trim();
  const safePassword = String(password || "");
  if (!emailLower || !safePassword) {
    return res.status(400).json({ error: "البريد الإلكتروني وكلمة المرور حقلان إجباريان" });
  }
  if (!isValidEmailAddress(emailLower)) {
    return res.status(400).json({ error: "يرجى إدخال عنوان بريد إلكتروني صحيح." });
  }

  let user = users.find(u => u.email.toLowerCase().trim() === emailLower);

  if (!user) {
    return res.status(401).json({ error: "لا يوجد حساب مسجل بهذا البريد الإلكتروني. يرجى إنشاء حساب جديد أو استخدام الحسابات التجريبية." });
  }

  if (!verifyPassword(safePassword, user.passwordHash)) {
    return res.status(401).json({
      error: user.role === "admin"
        ? "كلمة المرور الإدارية غير صحيحة."
        : "كلمة المرور غير صحيحة لهذا الحساب."
    });
  }

  // Transparently upgrade legacy plaintext hashes to scrypt on valid login
  if (!user.passwordHash.startsWith("scrypt$")) {
    user.passwordHash = hashPassword(safePassword);
    writeJsonFile(USERS_FILE, users);
  }

  const { passwordHash, ...userProfile } = user;
  const token = signSessionToken(userProfile);
  return res.json({ success: true, user: userProfile, token });
});

// Auth Session Verification
app.get("/api/auth/session", (req, res) => {
  const sessionUser = getSessionUser(req);
  if (!sessionUser) {
    return res.status(401).json({ authenticated: false, error: "الجلسة غير نشطة أو منتهية." });
  }
  const userRecord = users.find(u => u.id === sessionUser.id);
  if (!userRecord) {
    return res.status(401).json({ authenticated: false, error: "الحساب غير موجود." });
  }
  const { passwordHash, ...userProfile } = userRecord;
  return res.json({ authenticated: true, user: userProfile });
});

// Email SMTP Status Check (never returns credentials or sensitive env values)
app.get("/api/email/status", async (req, res) => {
  const status = await verifyGmailSmtpConnection();
  return res.json(status);
});

// Auth 3: Send Email Verification Code via Gmail SMTP
app.post("/api/auth/send-verification", async (req, res) => {
  const clientIp = getClientIp(req);
  const ipRate = checkRateLimit(verificationIpRateStore, clientIp, 6, 10 * 60 * 1000);
  if (!ipRate.allowed) {
    return res.status(429).json({
      success: false,
      error: `تم إرسال عدة طلبات تحقق خلال فترة قصيرة. يرجى الانتظار ${ipRate.retryAfterSec} ثانية.`
    });
  }

  const { email, name } = req.body || {};
  const emailLower = String(email || "").toLowerCase().trim();

  if (!emailLower || !isValidEmailAddress(emailLower)) {
    return res.status(400).json({
      success: false,
      error: "يرجى إدخال عنوان بريد إلكتروني صحيح."
    });
  }

  const code = crypto.randomInt(100000, 1000000).toString();
  const expiresAt = Date.now() + 15 * 60 * 1000;
  const codeHash = hashVerificationCode(emailLower, code);

  const existingIdx = emailVerifications.findIndex(v => v.email === emailLower);
  const record: EmailVerificationRecord = {
    email: emailLower,
    codeHash,
    expiresAt,
    verified: false,
    attempts: 0,
    updatedAt: new Date().toISOString()
  };

  if (existingIdx >= 0) {
    emailVerifications[existingIdx] = record;
  } else {
    emailVerifications.push(record);
  }
  writeJsonFile(VERIFICATIONS_FILE, emailVerifications);

  const emailResult = await sendVerificationEmail({
    to: emailLower,
    recipientName: name,
    code,
    expiresInMinutes: 15
  });

  if (!emailResult.success) {
    return res.status(emailResult.simulated ? 503 : 502).json({
      success: false,
      sent: false,
      simulated: emailResult.simulated,
      error: emailResult.error || "تعذر إرسال رسالة التحقق عبر Gmail SMTP."
    });
  }

  return res.json({
    success: true,
    sent: true,
    messageId: emailResult.messageId || null,
    message: "تم إرسال رمز التحقق بنجاح إلى بريدك الإلكتروني عبر Gmail SMTP."
  });
});

// Auth 4: Verify 6-digit Email Verification Code
app.post("/api/auth/verify-email", (req, res) => {
  const { email, code } = req.body || {};
  const emailLower = String(email || "").toLowerCase().trim();
  const trimmedCode = String(code || "").trim();

  if (!emailLower || !/^\d{6}$/.test(trimmedCode)) {
    return res.status(400).json({
      success: false,
      verified: false,
      error: "يرجى إدخال البريد الإلكتروني ورمز التحقق المكون من 6 أرقام."
    });
  }

  const record = emailVerifications.find(v => v.email === emailLower);
  if (!record) {
    return res.status(404).json({
      success: false,
      verified: false,
      error: "لم يتم العثور على طلب تحقق لهذا البريد الإلكتروني. يرجى طلب رمز جديد."
    });
  }

  if (Date.now() > record.expiresAt) {
    return res.status(400).json({
      success: false,
      verified: false,
      error: "انتهت صلاحية رمز التحقق (15 دقيقة). يرجى طلب رمز جديد."
    });
  }

  if (record.attempts >= 5) {
    return res.status(429).json({
      success: false,
      verified: false,
      error: "تم تجاوز الحد الأقصى للمحاولات. يرجى طلب رمز تحقق جديد."
    });
  }

  const submittedHash = Buffer.from(hashVerificationCode(emailLower, trimmedCode), "hex");
  const expectedHash = Buffer.from(record.codeHash, "hex");
  const matches = submittedHash.length === expectedHash.length && crypto.timingSafeEqual(submittedHash, expectedHash);

  if (!matches) {
    record.attempts += 1;
    record.updatedAt = new Date().toISOString();
    writeJsonFile(VERIFICATIONS_FILE, emailVerifications);
    return res.status(400).json({
      success: false,
      verified: false,
      error: "رمز التحقق غير صحيح. يرجى التأكد من الرمز والمحاولة مجدداً."
    });
  }

  record.verified = true;
  record.updatedAt = new Date().toISOString();
  writeJsonFile(VERIFICATIONS_FILE, emailVerifications);

  return res.json({
    success: true,
    verified: true,
    message: "تم التحقق من البريد الإلكتروني بنجاح!"
  });
});

// 2. Add / Edit Medicine (Pharmacist / Admin)
app.post("/api/medicine", requireRoles("pharmacist", "admin"), (req, res) => {
  const sessionUser = (req as any).sessionUser as SessionUser;
  const { action, medicine } = req.body || {};
  if (!medicine || typeof medicine !== "object") {
    return res.status(400).json({ error: "بيانات الدواء مطلوبة" });
  }
  const nowIso = new Date().toISOString();

  if (action === "add") {
    if (!String(medicine.name || "").trim()) {
      return res.status(400).json({ error: "اسم الدواء مطلوب" });
    }
    const baseMed: Medicine = ensureInitialMedicineBatches(
      {
        ...medicine,
        id: "m_" + Date.now() + "_" + Math.floor(100 + Math.random() * 899),
        name: String(medicine.name).trim(),
        activeIngredient: medicine.activeIngredient ? String(medicine.activeIngredient).trim() : undefined,
        dosageForm: medicine.dosageForm ? String(medicine.dosageForm).trim() : undefined,
        price: Math.max(0, Number(medicine.price) || 0),
        quantity: Math.max(0, Math.floor(Number(medicine.quantity) || 0)),
        timesSold: Math.max(0, Number(medicine.timesSold) || 0),
        pharmacyId: medicine.pharmacyId || "p1",
        lastUpdatedAt: nowIso,
      },
      nowIso
    );
    medicines.push(baseMed);
    if (baseMed.quantity > 0) {
      const initMovement: StockMovement = {
        id: `mov_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
        medicineId: baseMed.id,
        medicineName: baseMed.name,
        type: "in",
        quantityDelta: baseMed.quantity,
        previousQuantity: 0,
        newQuantity: baseMed.quantity,
        batchNumber: baseMed.batchNumber,
        expiryDate: baseMed.expiryDate,
        reason: "إضافة صنف جديد للمخزون",
        actorName: sessionUser.name,
        actorRole: sessionUser.role === "admin" ? "admin" : "pharmacist",
        pharmacyId: baseMed.pharmacyId,
        createdAt: nowIso,
      };
      stockMovements = [initMovement, ...stockMovements];
      dataRepo.saveMovements(stockMovements);
    }
    dataRepo.saveMedicines(medicines);
    return res.json({ success: true, medicine: baseMed });
  } else if (action === "edit") {
    if (!medicine.id) {
      return res.status(400).json({ error: "معرف الدواء مطلوب للتعديل" });
    }
    const idx = medicines.findIndex((m) => m.id === medicine.id);
    if (idx < 0) {
      return res.status(404).json({ error: "الدواء غير موجود" });
    }
    const prevMed = medicines[idx];
    const prevQty = prevMed.quantity;
    const nextQty = medicine.quantity !== undefined ? Math.max(0, Math.floor(Number(medicine.quantity) || 0)) : prevMed.quantity;

    let updatedMed: Medicine = {
      ...prevMed,
      ...medicine,
      price: medicine.price !== undefined ? Math.max(0, Number(medicine.price) || 0) : prevMed.price,
      quantity: nextQty,
      timesSold: medicine.timesSold !== undefined ? Math.max(0, Number(medicine.timesSold) || 0) : prevMed.timesSold,
      lastUpdatedAt: nowIso,
    };

    if (nextQty !== prevQty) {
      const adjusted = applyStockMovementToMedicine({
        medicine: prevMed,
        type: "adjustment",
        quantity: nextQty,
        batchNumber: medicine.batchNumber || prevMed.batchNumber,
        expiryDate: medicine.expiryDate || prevMed.expiryDate,
        reason: "تعديل يدوي لبطاقة الدواء",
        actorName: sessionUser.name,
        actorRole: sessionUser.role === "admin" ? "admin" : "pharmacist",
        pharmacyId: updatedMed.pharmacyId || "p1",
      });
      updatedMed = {
        ...updatedMed,
        batches: adjusted.updatedMedicine.batches,
        quantity: adjusted.updatedMedicine.quantity,
      };
      stockMovements = [adjusted.movement, ...stockMovements];
      dataRepo.saveMovements(stockMovements);
    } else if (
      Array.isArray(updatedMed.batches) &&
      updatedMed.batches.length > 0 &&
      (medicine.expiryDate !== undefined && medicine.expiryDate !== prevMed.expiryDate ||
        medicine.batchNumber !== undefined && medicine.batchNumber !== prevMed.batchNumber)
    ) {
      const targetIdx = updatedMed.batches.findIndex(
        (b) => b.status === "active" && (!prevMed.batchNumber || b.batchNumber === prevMed.batchNumber)
      );
      const patchIdx = targetIdx >= 0 ? targetIdx : 0;
      const nextBatches = [...updatedMed.batches];
      nextBatches[patchIdx] = {
        ...nextBatches[patchIdx],
        expiryDate: medicine.expiryDate || nextBatches[patchIdx].expiryDate,
        batchNumber: medicine.batchNumber || nextBatches[patchIdx].batchNumber,
      };
      updatedMed = {
        ...updatedMed,
        batches: nextBatches,
      };
    }

    medicines[idx] = updatedMed;
    dataRepo.saveMedicines(medicines);
    return res.json({ success: true, medicine: updatedMed });
  } else if (action === "delete") {
    if (!medicine.id) {
      return res.status(400).json({ error: "معرف الدواء مطلوب للحذف" });
    }
    medicines = medicines.filter((m) => m.id !== medicine.id);
    dataRepo.saveMedicines(medicines);
    return res.json({ success: true });
  }
  res.status(400).json({ error: "Invalid action" });
});

// 3. Register Sales with FEFO Batch Deduction & Ledger Recording (Pharmacist / Admin)
app.post("/api/sale", requireRoles("pharmacist", "admin"), (req, res) => {
  const sessionUser = (req as any).sessionUser as SessionUser;
  const { medicineId, quantity, discountAmount, couponApplied } = req.body || {};
  const parsedQty = Math.floor(Number(quantity));
  if (!Number.isFinite(parsedQty) || parsedQty <= 0) {
    return res.status(400).json({ error: "يجب أن تكون الكمية المباعة أكبر من الصفر" });
  }
  const medIdx = medicines.findIndex((m) => m.id === medicineId);
  if (medIdx < 0) {
    return res.status(404).json({ error: "الدواء غير موجود" });
  }
  const med = medicines[medIdx];
  const batchSummary = summarizeBatchAvailability(med);
  if (batchSummary.usableQuantity <= 0 && batchSummary.expiredQuantity > 0) {
    return res.status(400).json({
      error: `تنبيه سلامة: الدواء "${med.name}" منتهي الصلاحية (${med.expiryDate}) ولا يمكن بيعه في نقطة البيع.`,
    });
  }
  if (batchSummary.usableQuantity < parsedQty) {
    return res.status(400).json({
      error: `الكمية الصالحة المتوفرة (${batchSummary.usableQuantity}) أقل من الكمية المطلوبة (${parsedQty}).`,
    });
  }

  const prevQty = med.quantity;
  const fefo = deductFefoBatches(med, parsedQty);
  const updatedMed: Medicine = {
    ...fefo.updatedMedicine,
    timesSold: (Number(med.timesSold) || 0) + parsedQty,
  };
  medicines[medIdx] = updatedMed;

  const unitPrice = Number(med.price) || 0;
  const originalTotal = unitPrice * parsedQty;
  const parsedDiscount = Number(discountAmount);
  const finalDiscount = Number.isFinite(parsedDiscount) && parsedDiscount > 0
    ? Math.min(originalTotal, parsedDiscount)
    : 0;
  const calculatedTotalPrice = Math.max(0, originalTotal - finalDiscount);

  const invoiceNo = `INV-2026-${Math.floor(100 + Math.random() * 900)}`;
  const nowIso = new Date().toISOString();
  const newSale: Sale = {
    id: "s_" + Date.now() + "_" + Math.floor(100 + Math.random() * 899),
    medicineId,
    medicineName: med.name,
    quantity: parsedQty,
    price: unitPrice,
    totalPrice: Number(calculatedTotalPrice.toFixed(2)),
    date: nowIso,
    invoiceNo,
    discountAmount: finalDiscount > 0 ? Number(finalDiscount.toFixed(2)) : undefined,
    couponApplied: couponApplied || undefined,
  };

  const saleMovement: StockMovement = {
    id: `mov_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
    medicineId,
    medicineName: med.name,
    type: "out",
    quantityDelta: -parsedQty,
    previousQuantity: prevQty,
    newQuantity: updatedMed.quantity,
    batchNumber: fefo.batchNumbersTouched.join(", ") || med.batchNumber,
    expiryDate: updatedMed.expiryDate,
    reason: `صرف فاتورة ${invoiceNo}`,
    actorName: sessionUser.name,
    actorRole: sessionUser.role === "admin" ? "admin" : "pharmacist",
    pharmacyId: updatedMed.pharmacyId || "p1",
    createdAt: nowIso,
  };

  sales.push(newSale);
  stockMovements = [saleMovement, ...stockMovements];

  if (couponApplied) {
    const matchedCoupon = coupons.find((c) =>
      c.status === "active" && String(couponApplied).toUpperCase().includes(c.code.toUpperCase())
    );
    if (matchedCoupon) {
      matchedCoupon.usageCount = (Number(matchedCoupon.usageCount) || 0) + 1;
      writeJsonFile(COUPONS_FILE, coupons);
    }
  }
  dataRepo.saveSales(sales);
  dataRepo.saveMedicines(medicines);
  dataRepo.saveMovements(stockMovements);
  res.json({ success: true, sale: newSale, updatedMedicine: updatedMed, movement: saleMovement });
});

// 4. Supplier endpoints (Pharmacist / Admin)
app.post("/api/supplier", requireRoles("pharmacist", "admin"), (req, res) => {
  const { action, supplier } = req.body || {};
  if (!supplier || typeof supplier !== "object") {
    return res.status(400).json({ error: "بيانات المورد مطلوبة" });
  }
  if (action === "add") {
    if (!String(supplier.name || "").trim()) {
      return res.status(400).json({ error: "اسم المورد مطلوب" });
    }
    const newSupp: Supplier = {
      ...supplier,
      name: String(supplier.name).trim(),
      id: "v_" + Date.now() + "_" + Math.floor(100 + Math.random() * 899),
      productsCount: Number(supplier.productsCount) || 0
    };
    suppliers.push(newSupp);
    writeJsonFile(SUPPLIERS_FILE, suppliers);
    return res.json({ success: true, supplier: newSupp });
  } else if (action === "delete") {
    if (!supplier.id) {
      return res.status(400).json({ error: "معرف المورد مطلوب للحذف" });
    }
    suppliers = suppliers.filter(s => s.id !== supplier.id);
    writeJsonFile(SUPPLIERS_FILE, suppliers);
    return res.json({ success: true });
  }
  res.status(400).json({ error: "Invalid Action" });
});

// 5. Reservation endpoints
app.post("/api/reservation", async (req, res) => {
  const { action, reservation } = req.body || {};
  if (action === "create") {
    if (!reservation?.medicineId || !String(reservation?.consumerName || "").trim() || !String(reservation?.consumerPhone || "").trim()) {
      return res.status(400).json({ error: "يرجى إدخال الاسم ورقم الهاتف والدواء المطلوب" });
    }
    const reqQty = Number(reservation.quantity) || 1;
    if (reqQty <= 0) {
      return res.status(400).json({ error: "يجب أن تكون الكمية المطلوبة أكبر من الصفر" });
    }
    const med = medicines.find(m => m.id === reservation.medicineId);
    if (!med) {
      return res.status(404).json({ error: "الدواء غير متوفر لحجزه" });
    }
    const batchSummary = summarizeBatchAvailability(med);
    if (batchSummary.usableQuantity <= 0 && batchSummary.expiredQuantity > 0) {
      return res.status(400).json({ error: "لا يمكن حجز هذا الدواء لأن صلاحيته منتهية، حرصاً على سلامة المرضى." });
    }
    if (batchSummary.usableQuantity < reqQty) {
      return res.status(400).json({ error: "الكمية الصالحة المطلوبة غير متوفرة حالياً في المخزون" });
    }
    const consumerEmailClean = typeof reservation.consumerEmail === "string" ? reservation.consumerEmail.trim() : "";
    if (consumerEmailClean && !isValidEmailAddress(consumerEmailClean)) {
      return res.status(400).json({ error: "يرجى إدخال عنوان بريد إلكتروني صحيح." });
    }
    const hostPharmacy = targetPharmacies.find((p) => p.id === med.pharmacyId) || targetPharmacies[0];
    const newRes: Reservation = {
      id: "res_" + Date.now() + "_" + Math.floor(100 + Math.random() * 899),
      medicineId: reservation.medicineId,
      medicineName: med.name,
      pharmacyName: reservation.pharmacyName || hostPharmacy?.name || "صيدلية الشفاء (الطارف مركز)",
      consumerName: String(reservation.consumerName).trim(),
      consumerPhone: String(reservation.consumerPhone).trim(),
      consumerEmail: consumerEmailClean,
      quantity: reqQty,
      pickupTime: reservation.pickupTime || "12:00",
      status: "pending",
      code: `SP-${Math.floor(1000 + Math.random() * 8999)}`,
      reservationDate: new Date().toISOString(),
      paymentMethod: reservation.paymentMethod || "cash",
      paymentStatus: reservation.paymentStatus || "unpaid",
      paymentTransactionId: reservation.paymentTransactionId || ""
    };
    reservations.push(newRes);
    writeJsonFile(RESERVATIONS_FILE, reservations);

    // Real Twilio SMS + Real WhatsApp + Real Email Delivery concurrently
    const smsMessage = `منصة SauverPharm: مرحباً ${newRes.consumerName}، تم تسجيل طلب حجزك لدواء ${newRes.medicineName} (${newRes.quantity} علبة) بكود: ${newRes.code} وهو بانتظار تأكيد الصيدلي. وقت الاستلام المقترح: ${newRes.pickupTime}. الصيدلية: ${newRes.pharmacyName}.`;
    const whatsappMessage = `*طلب حجز دواء (بانتظار تأكيد الصيدلي) - SauverPharm* 🇩🇿\n\nمرحباً *${newRes.consumerName}*،\nتم تسجيل طلب حجزك بنجاح:\n• الدواء: *${newRes.medicineName}*\n• الكمية: *${newRes.quantity} علبة*\n• كود الاستلام: *${newRes.code}*\n• وقت الاستلام المقترح: *${newRes.pickupTime}*\n• الصيدلية: *${newRes.pharmacyName}*\n\nسيتم إشعارك فور تأكيد وتجهيز الطلب.`;

    const [smsRes, waRes, emailRes, ownerEmailRes] = await Promise.all([
      sendTwilioSms(newRes.consumerPhone, smsMessage),
      sendTwilioWhatsApp(newRes.consumerPhone, whatsappMessage),
      newRes.consumerEmail
        ? sendBookingConfirmationEmail(newRes.consumerEmail, newRes, "created")
        : Promise.resolve(null),
      sendOwnerReservationEmail(newRes),
    ]);

    const ownerAttemptAt = new Date().toISOString();
    const ownerNotifLog = upsertCentralEmailLog({
      sourceType: "reservation",
      sourceId: newRes.id,
      subject: ownerEmailRes.subject || `حجز دواء جديد (${newRes.code}) - ${newRes.medicineName}`,
      recipient: ownerEmailRes.to,
      sender: ownerEmailRes.sender,
      result: ownerEmailRes,
      attempts: 1,
      sentAt: ownerEmailRes.success ? ownerAttemptAt : null,
      lastAttemptAt: ownerAttemptAt,
      createdAt: newRes.reservationDate,
    });

    return res.json({
      success: true,
      reservation: newRes,
      notification: {
        smsSent: smsRes.success && !smsRes.simulated,
        smsSimulated: smsRes.simulated,
        smsSid: smsRes.sid || null,
        smsError: smsRes.error || null,
        whatsappSent: waRes.success && !waRes.simulated,
        whatsappSimulated: waRes.simulated,
        whatsappSid: waRes.sid || null,
        whatsappError: waRes.error || null,
        emailSent: emailRes ? emailRes.success && !emailRes.simulated : false,
        emailSimulated: emailRes ? emailRes.simulated : false,
        emailError: emailRes?.error || null,
        phoneTarget: smsRes.to || newRes.consumerPhone,
        emailTarget: newRes.consumerEmail || null,
        timestamp: new Date().toISOString()
      },
      ownerEmailNotification: {
        sent: ownerEmailRes.success,
        status: ownerNotifLog.status,
        to: ownerNotifLog.recipient,
        messageId: ownerNotifLog.messageId || null,
        error: ownerNotifLog.error || null,
      }
    });
  } else if (action === "updateStatus") {
    if (!reservation?.id) {
      return res.status(400).json({ error: "معرف الحجز مطلوب" });
    }
    const r = reservations.find(res => res.id === reservation.id);
    if (r) {
      const sessionUser = getSessionUser(req);
      const isStaff = sessionUser?.role === "pharmacist" || sessionUser?.role === "admin";
      const isCitizenPendingCancel =
        reservation.status === "cancelled" &&
        r.status === "pending" &&
        typeof reservation.code === "string" &&
        reservation.code.trim().toUpperCase() === r.code.toUpperCase();

      if (!isStaff && !isCitizenPendingCancel) {
        return res.status(403).json({ error: "غير مصرح بتعديل حالة هذا الحجز." });
      }

      const allowedStatuses: Reservation["status"][] = ["pending", "approved", "ready", "collected", "cancelled"];
      if (reservation.status !== undefined && !allowedStatuses.includes(reservation.status)) {
        return res.status(400).json({ error: "حالة الحجز المطلوبة غير صالحة." });
      }

      const prevStatus = r.status;
      let stockDeducted = false;
      if (reservation.status === "collected" && prevStatus !== "collected") {
        const medIdx = medicines.findIndex((m) => m.id === r.medicineId);
        if (medIdx < 0) {
          return res.status(404).json({ error: "تعذر تسليم الحجز لأن الدواء غير موجود في المخزون." });
        }
        const med = medicines[medIdx];
        const usable = summarizeBatchAvailability(med).usableQuantity;
        if (usable < r.quantity) {
          return res.status(400).json({
            error: `تعذر تسجيل التسليم: الكمية الصالحة المتوفرة (${usable}) أقل من كمية الحجز (${r.quantity}).`,
          });
        }
        const prevQty = med.quantity;
        const fefo = deductFefoBatches(med, r.quantity);
        medicines[medIdx] = {
          ...fefo.updatedMedicine,
          timesSold: (Number(med.timesSold) || 0) + r.quantity,
        };
        const pickupMov: StockMovement = {
          id: `mov_${Date.now()}_${Math.floor(Math.random() * 1000)}`,
          medicineId: med.id,
          medicineName: med.name,
          type: "reservation_pickup",
          quantityDelta: -r.quantity,
          previousQuantity: prevQty,
          newQuantity: medicines[medIdx].quantity,
          batchNumber: fefo.batchNumbersTouched.join(", ") || med.batchNumber,
          expiryDate: medicines[medIdx].expiryDate,
          reason: `تسليم حجز ${r.code}`,
          actorName: sessionUser?.name || "صيدلي",
          actorRole: sessionUser?.role === "admin" ? "admin" : "pharmacist",
          pharmacyId: med.pharmacyId || "p1",
          createdAt: new Date().toISOString(),
        };
        stockMovements = [pickupMov, ...stockMovements];
        dataRepo.saveMovements(stockMovements);
        stockDeducted = true;
      }

      if (reservation.status) r.status = reservation.status;
      if (isStaff) {
        if (reservation.paymentStatus) r.paymentStatus = reservation.paymentStatus;
        if (reservation.paymentMethod) r.paymentMethod = reservation.paymentMethod;
        if (reservation.paymentTransactionId) r.paymentTransactionId = reservation.paymentTransactionId;
      }
      dataRepo.saveReservations(reservations);
      if (stockDeducted) {
        dataRepo.saveMedicines(medicines);
      }

      let statusSmsResult = null;
      let statusWaResult = null;
      let statusEmailResult = null;

      if (r.status === "ready") {
        const readyMsg = `${r.pharmacyName || "SauverPharm"}: مرحباً ${r.consumerName}، دواؤك "${r.medicineName}" أصبح جاهزاً للاستلام الآن بكود: ${r.code}. نشكركم.`;
        const readyWaMsg = `*دواؤك جاهز للاستلام - ${r.pharmacyName || "SauverPharm"}* 🟢\n\nمرحباً *${r.consumerName}*،\nدواؤك *${r.medicineName}* جاهز الآن للاستلام.\nكود الاستلام: *${r.code}*`;
        [statusSmsResult, statusWaResult, statusEmailResult] = await Promise.all([
          sendTwilioSms(r.consumerPhone, readyMsg),
          sendTwilioWhatsApp(r.consumerPhone, readyWaMsg),
          r.consumerEmail ? sendBookingConfirmationEmail(r.consumerEmail, r, "ready") : Promise.resolve(null),
        ]);
      } else if (r.status === "cancelled") {
        const cancelMsg = `منصة SauverPharm: مرحباً ${r.consumerName}، تم إلغاء حجز دواء ${r.medicineName} (كود: ${r.code}).`;
        [statusSmsResult, statusWaResult, statusEmailResult] = await Promise.all([
          sendTwilioSms(r.consumerPhone, cancelMsg),
          sendTwilioWhatsApp(r.consumerPhone, cancelMsg),
          r.consumerEmail ? sendBookingConfirmationEmail(r.consumerEmail, r, "cancelled") : Promise.resolve(null),
        ]);
      }

      return res.json({
        success: true,
        reservation: isStaff ? r : sanitizeReservationForCitizen(r, true),
        notification: {
          smsSent: statusSmsResult ? (statusSmsResult.success && !statusSmsResult.simulated) : false,
          smsSimulated: statusSmsResult ? statusSmsResult.simulated : false,
          smsSid: statusSmsResult?.sid || null,
          smsError: statusSmsResult?.error || null,
          whatsappSent: statusWaResult ? (statusWaResult.success && !statusWaResult.simulated) : false,
          whatsappSimulated: statusWaResult ? statusWaResult.simulated : false,
          whatsappSid: statusWaResult?.sid || null,
          whatsappError: statusWaResult?.error || null,
          emailSent: statusEmailResult ? (statusEmailResult.success && !statusEmailResult.simulated) : false,
          emailSimulated: statusEmailResult ? statusEmailResult.simulated : false,
          emailError: statusEmailResult?.error || null,
          phoneTarget: isStaff ? (statusSmsResult?.to || r.consumerPhone) : maskPhone(r.consumerPhone),
          emailTarget: isStaff ? (r.consumerEmail || null) : null,
          statusUpdated: r.status,
          timestamp: new Date().toISOString()
        }
      });
    }
    return res.status(404).json({ error: "الحجز غير موجود" });
  }
  res.status(400).json({ error: "Invalid Action" });
});

// Citizen Reservation Ticket Lookup (verified by code + trailing phone digits)
app.post("/api/reservation/lookup", (req, res) => {
  const { code, phoneLast4 } = req.body || {};
  const normalizedCode = String(code || "").trim().toUpperCase();
  const phoneDigits = String(phoneLast4 || "").replace(/\D/g, "");
  if (!normalizedCode || phoneDigits.length < 4) {
    return res.status(400).json({ error: "يرجى إدخال كود الحجز (SP-XXXX) وآخر 4 أرقام من رقم الهاتف." });
  }
  const found = reservations.find((r) => {
    const resDigits = String(r.consumerPhone || "").replace(/\D/g, "");
    return r.code.toUpperCase() === normalizedCode && resDigits.endsWith(phoneDigits);
  });
  if (!found) {
    return res.status(404).json({ error: "لم يتم العثور على حجز مطابق لهذا الكود وأرقام الهاتف." });
  }
  return res.json({ success: true, reservation: sanitizeReservationForCitizen(found, true) });
});

// Endpoint to trigger manual dispatch of real SMS / WhatsApp / Email (Staff OR verified reservation ticket + rate limit)
app.post("/api/send-dispatch", async (req, res) => {
  const clientIp = getClientIp(req);
  const ipRate = checkRateLimit(dispatchIpRateStore, clientIp, 12, 10 * 60 * 1000);
  if (!ipRate.allowed) {
    return res.status(429).json({
      success: false,
      error: `تم إرسال عدد كبير من الإشعارات خلال فترة قصيرة. يرجى الانتظار ${ipRate.retryAfterSec} ثانية.`
    });
  }

  const { channel = "sms", recipient, subject, message, code } = req.body || {};
  if (!recipient || !message) {
    return res.status(400).json({ error: "المستلم والرسالة مطلوبان" });
  }

  const sessionUser = getSessionUser(req);
  const isStaff = sessionUser?.role === "pharmacist" || sessionUser?.role === "admin";
  if (!isStaff) {
    const cleanRecipient = String(recipient).trim().toLowerCase();
    const cleanCode = String(code || "").trim().toUpperCase();
    const matchedRes = cleanCode
      ? reservations.find((r) => r.code.toUpperCase() === cleanCode)
      : undefined;
    const recipientMatchesBooking = matchedRes && (
      String(matchedRes.consumerPhone || "").replace(/\D/g, "") === cleanRecipient.replace(/\D/g, "") ||
      (matchedRes.consumerEmail && matchedRes.consumerEmail.toLowerCase().trim() === cleanRecipient)
    );
    if (!matchedRes || !recipientMatchesBooking) {
      return res.status(403).json({
        success: false,
        error: "غير مصرح بإرسال رسائل إلا للحجز المرتبط بكود التذكرة أو عبر حساب الصيدلية."
      });
    }
  }

  let delivered = false;
  let simulated = false;
  let sidOrMsgId: string | undefined;
  let errorMsg: string | undefined;
  let resolvedRecipient = recipient;

  if (channel === "whatsapp") {
    const waRes = await sendTwilioWhatsApp(recipient, message);
    delivered = waRes.success && !waRes.simulated;
    simulated = waRes.simulated;
    sidOrMsgId = waRes.sid;
    errorMsg = waRes.error;
    resolvedRecipient = waRes.to || recipient;
  } else if (channel === "email") {
    if (!isValidEmailAddress(recipient)) {
      return res.status(400).json({ success: false, error: "عنوان البريد الإلكتروني للمستلم غير صالح." });
    }
    const emailRes = await sendEmail({
      to: recipient,
      subject: subject || "إشعار حجز دواء SauverPharm",
      text: message,
    });
    delivered = emailRes.success && !emailRes.simulated;
    simulated = emailRes.simulated;
    sidOrMsgId = emailRes.messageId;
    errorMsg = emailRes.error;
    resolvedRecipient = emailRes.to || recipient;
  } else {
    const smsRes = await sendTwilioSms(recipient, message);
    delivered = smsRes.success && !smsRes.simulated;
    simulated = smsRes.simulated;
    sidOrMsgId = smsRes.sid;
    errorMsg = smsRes.error;
    resolvedRecipient = smsRes.to || recipient;
  }

  const logEntry = {
    id: "disp_" + Date.now(),
    channel,
    recipient: resolvedRecipient,
    subject: subject || "إشعار حجز دواء SauverPharm",
    message,
    code,
    timestamp: new Date().toISOString(),
    status: delivered ? "delivered" : simulated ? "simulated" : "failed",
    twilioSid: sidOrMsgId || null,
    simulated,
    error: errorMsg || null,
  };

  console.log(`[SauverPharm DISPATCH] Channel: ${String(channel).toUpperCase()} | To: ${resolvedRecipient} | Status: ${logEntry.status}`);

  res.json({
    success: delivered,
    simulated,
    error: errorMsg || null,
    dispatch: logEntry,
    message: delivered
      ? channel === "whatsapp"
        ? `تم إرسال رسالة واتساب فعلياً إلى ${resolvedRecipient}`
        : channel === "email"
        ? `تم إرسال البريد الإلكتروني فعلياً إلى ${resolvedRecipient}`
        : `تم إرسال الرسالة النصية SMS فعلياً إلى ${resolvedRecipient}`
      : errorMsg || "تعذر الإرسال المباشر عبر الخادم."
  });
});

const evaluationSendInFlight = new Set<string>();
const contactSendInFlight = new Set<string>();
const centralRetryInFlight = new Set<string>();

// App Evaluations endpoints (persist first, then automatic direct SMTP dispatch with duplicate guard)
app.get("/api/evaluations", (req, res) => {
  const count = evaluations.length;
  const average = count > 0
    ? (evaluations.reduce((acc, curr) => acc + curr.score, 0) / count).toFixed(2)
    : "5.00";
  res.json({
    evaluations: evaluations.map(sanitizePublicEvaluation),
    ownerEmail: getOwnerEmail(),
    stats: { count, average }
  });
});

app.post("/api/evaluation", async (req, res) => {
  const { name, email, role, score, comment, clientSubmissionId, website } = req.body || {};
  if (typeof website === "string" && website.trim()) {
    return res.status(400).json({ success: false, error: "تم رفض الطلب غير الصالح." });
  }
  if (!String(name || "").trim() || !String(comment || "").trim()) {
    return res.status(400).json({ error: "الاسم والتعليق حقلان إجباريان لإرسال التقييم" });
  }

  const trimmedName = String(name).trim();
  const trimmedEmail = typeof email === "string" && email.trim() ? email.trim() : undefined;
  if (trimmedName.length < 2 || trimmedName.length > 120) {
    return res.status(400).json({ error: "يجب أن يتراوح طول الاسم بين حرفين و120 حرفاً." });
  }
  if (trimmedEmail && !isValidEmailAddress(trimmedEmail)) {
    return res.status(400).json({ error: "يرجى إدخال عنوان بريد إلكتروني صحيح أو تركه فارغاً." });
  }

  const trimmedRole = typeof role === "string" && role.trim() ? role.trim().slice(0, 40) : "consumer";
  const normalizedScore = Math.max(1, Math.min(5, Math.round(Number(score) || 5)));
  const trimmedComment = String(comment).trim();
  if (trimmedComment.length < 3 || trimmedComment.length > 2000) {
    return res.status(400).json({ error: "يجب أن يتراوح طول التعليق بين 3 و2000 حرف." });
  }

  const submissionKey = typeof clientSubmissionId === "string" && clientSubmissionId.trim()
    ? clientSubmissionId.trim()
    : "";

  const computeStats = () => {
    const count = evaluations.length;
    const average = count > 0
      ? (evaluations.reduce((acc, curr) => acc + curr.score, 0) / count).toFixed(2)
      : "5.00";
    return { count, average };
  };

  // Prevent concurrent duplicate dispatches for the same submission key
  if (submissionKey && evaluationSendInFlight.has(submissionKey)) {
    return res.status(409).json({
      success: false,
      error: "طلب إرسال هذا التقييم قيد المعالجة بالفعل."
    });
  }

  // Check for existing matching evaluation (by clientSubmissionId or exact recent duplicate within 2 minutes)
  const nowMs = Date.now();
  const existing = evaluations.find(ev => {
    if (submissionKey && ev.clientSubmissionId === submissionKey) {
      return true;
    }
    const createdMs = ev.createdAt ? Date.parse(ev.createdAt) : 0;
    const isRecent = createdMs > 0 && (nowMs - createdMs) < 120000;
    return (
      isRecent &&
      ev.name === trimmedName &&
      (ev.email || undefined) === trimmedEmail &&
      ev.role === trimmedRole &&
      ev.score === normalizedScore &&
      ev.comment === trimmedComment
    );
  });

  if (existing) {
    const stats = computeStats();
    // Strict duplicate-send guard: never send twice if already sent!
    if (existing.emailDelivery?.status === "sent") {
      console.log(`[Evaluation Duplicate Prevented] EvalId: ${existing.id} | Already sent at ${existing.emailDelivery.sentAt}`);
      return res.json({
        success: true,
        saved: true,
        duplicatePrevented: true,
        evaluation: sanitizePublicEvaluation(existing),
        evaluations: evaluations.map(sanitizePublicEvaluation),
        stats,
        emailNotification: {
          sent: true,
          alreadySent: true,
          status: "sent",
          to: existing.emailDelivery.recipient,
          messageId: existing.emailDelivery.messageId || null,
          sentAt: existing.emailDelivery.sentAt || null,
          attempts: existing.emailDelivery.attempts,
          error: null,
        }
      });
    }

    if (evaluationSendInFlight.has(existing.id)) {
      return res.status(409).json({
        success: false,
        error: "إرسال البريد لهذا التقييم قيد التنفيذ حالياً."
      });
    }

    // Retry email delivery only for this already-saved evaluation (never duplicate the evaluation record)
    evaluationSendInFlight.add(existing.id);
    if (submissionKey) evaluationSendInFlight.add(submissionKey);

    try {
      const attemptAt = new Date().toISOString();
      const emailResult = await sendOwnerEvaluationEmail(existing, stats);
      const completedAt = new Date().toISOString();
      const prevAttempts = existing.emailDelivery?.attempts || 0;

      existing.emailDelivery = {
        status: emailResult.success ? "sent" : "failed",
        recipient: emailResult.to,
        messageId: emailResult.messageId || null,
        attempts: prevAttempts + 1,
        sentAt: emailResult.success ? completedAt : null,
        lastAttemptAt: attemptAt,
        error: emailResult.success ? null : (emailResult.error || "فشل إرسال البريد الإلكتروني."),
      };
      writeJsonFile(EVALUATIONS_FILE, evaluations);

      upsertCentralEmailLog({
        sourceType: "evaluation",
        sourceId: existing.id,
        subject: emailResult.subject || `تقييم جديد لمنصة SauverPharm (${existing.score}/5) - من ${existing.name}`,
        recipient: emailResult.to,
        sender: emailResult.sender,
        result: emailResult,
        attempts: existing.emailDelivery.attempts,
        sentAt: existing.emailDelivery.sentAt,
        lastAttemptAt: attemptAt,
        createdAt: existing.createdAt,
      });

      return res.json({
        success: true,
        saved: true,
        reusedExistingEvaluation: true,
        evaluation: sanitizePublicEvaluation(existing),
        evaluations: evaluations.map(sanitizePublicEvaluation),
        stats,
        emailNotification: {
          sent: emailResult.success,
          alreadySent: false,
          status: existing.emailDelivery.status,
          to: existing.emailDelivery.recipient,
          messageId: existing.emailDelivery.messageId || null,
          sentAt: existing.emailDelivery.sentAt || null,
          attempts: existing.emailDelivery.attempts,
          error: existing.emailDelivery.error || null,
        }
      });
    } finally {
      evaluationSendInFlight.delete(existing.id);
      if (submissionKey) evaluationSendInFlight.delete(submissionKey);
    }
  }

  const clientIp = getClientIp(req);
  const evalRate = checkRateLimit(evaluationIpRateStore, clientIp, 8, 10 * 60 * 1000);
  if (!evalRate.allowed) {
    return res.status(429).json({
      success: false,
      error: `تم إرسال عدة تقييمات خلال فترة قصيرة. يرجى الانتظار ${evalRate.retryAfterSec} ثانية.`
    });
  }

  // Step 1: Persist the new evaluation to the database first
  const nowIso = new Date().toISOString();
  const ownerEmail = getOwnerEmail();
  const newEvaluation: AppEvaluation = {
    id: `eval-${Date.now()}-${crypto.randomBytes(3).toString("hex")}`,
    clientSubmissionId: submissionKey || undefined,
    name: trimmedName,
    email: trimmedEmail,
    role: trimmedRole,
    score: normalizedScore,
    comment: trimmedComment,
    date: nowIso.split("T")[0],
    createdAt: nowIso,
    isVerified: true,
    emailDelivery: {
      status: "pending",
      recipient: ownerEmail,
      messageId: null,
      attempts: 0,
      sentAt: null,
      lastAttemptAt: nowIso,
      error: null,
    }
  };

  evaluations = [newEvaluation, ...evaluations];
  writeJsonFile(EVALUATIONS_FILE, evaluations);

  const stats = computeStats();

  // Step 2: Automatically send the email once via fixed platform SMTP credentials and log delivery state
  evaluationSendInFlight.add(newEvaluation.id);
  if (submissionKey) evaluationSendInFlight.add(submissionKey);

  try {
    const emailResult = await sendOwnerEvaluationEmail(newEvaluation, stats);
    const completedIso = new Date().toISOString();

    newEvaluation.emailDelivery = {
      status: emailResult.success ? "sent" : "failed",
      recipient: emailResult.to,
      messageId: emailResult.messageId || null,
      attempts: 1,
      sentAt: emailResult.success ? completedIso : null,
      lastAttemptAt: completedIso,
      error: emailResult.success ? null : (emailResult.error || "فشل إرسال البريد الإلكتروني التلقائي."),
    };
    writeJsonFile(EVALUATIONS_FILE, evaluations);

    upsertCentralEmailLog({
      sourceType: "evaluation",
      sourceId: newEvaluation.id,
      subject: emailResult.subject || `تقييم جديد لمنصة SauverPharm (${newEvaluation.score}/5) - من ${newEvaluation.name}`,
      recipient: emailResult.to,
      sender: emailResult.sender,
      result: emailResult,
      attempts: 1,
      sentAt: newEvaluation.emailDelivery.sentAt,
      lastAttemptAt: completedIso,
      createdAt: nowIso,
    });

    if (newEvaluation.emailDelivery.status === "sent") {
      console.log(
        `[Evaluation Delivery] EvalId: ${newEvaluation.id} | Delivered (MessageId: ${newEvaluation.emailDelivery.messageId || "ok"})`
      );
    } else {
      console.info(
        `[Evaluation Saved] EvalId: ${newEvaluation.id} | Email pending retry (attempts: ${newEvaluation.emailDelivery.attempts})`
      );
    }

    return res.json({
      success: true,
      saved: true,
      evaluation: sanitizePublicEvaluation(newEvaluation),
      evaluations: evaluations.map(sanitizePublicEvaluation),
      stats,
      emailNotification: {
        sent: emailResult.success,
        alreadySent: false,
        status: newEvaluation.emailDelivery.status,
        to: newEvaluation.emailDelivery.recipient,
        messageId: newEvaluation.emailDelivery.messageId,
        sentAt: newEvaluation.emailDelivery.sentAt,
        attempts: newEvaluation.emailDelivery.attempts,
        error: newEvaluation.emailDelivery.error,
      }
    });
  } finally {
    evaluationSendInFlight.delete(newEvaluation.id);
    if (submissionKey) evaluationSendInFlight.delete(submissionKey);
  }
});

// Safe single-retry endpoint that strictly blocks resending if already sent (Admin only)
app.post("/api/evaluation/:id/resend", requireRoles("admin"), async (req, res) => {
  const { id } = req.params;
  const target = evaluations.find(ev => ev.id === id);
  if (!target) {
    return res.status(404).json({ success: false, error: "التقييم غير موجود." });
  }

  if (target.emailDelivery?.status === "sent") {
    return res.json({
      success: true,
      alreadySent: true,
      evaluation: sanitizePublicEvaluation(target),
      emailNotification: {
        sent: true,
        alreadySent: true,
        status: "sent",
        to: target.emailDelivery.recipient,
        messageId: target.emailDelivery.messageId || null,
        sentAt: target.emailDelivery.sentAt || null,
        attempts: target.emailDelivery.attempts,
        error: null,
      }
    });
  }

  if (evaluationSendInFlight.has(target.id)) {
    return res.status(409).json({ success: false, error: "الإرسال قيد التنفيذ حالياً." });
  }

  evaluationSendInFlight.add(target.id);
  try {
    const count = evaluations.length;
    const average = count > 0
      ? (evaluations.reduce((acc, curr) => acc + curr.score, 0) / count).toFixed(2)
      : "5.00";

    const attemptAt = new Date().toISOString();
    const emailResult = await sendOwnerEvaluationEmail(target, { count, average });
    const completedAt = new Date().toISOString();
    const prevAttempts = target.emailDelivery?.attempts || 0;

    target.emailDelivery = {
      status: emailResult.success ? "sent" : "failed",
      recipient: emailResult.to,
      messageId: emailResult.messageId || null,
      attempts: prevAttempts + 1,
      sentAt: emailResult.success ? completedAt : null,
      lastAttemptAt: attemptAt,
      error: emailResult.success ? null : (emailResult.error || "فشل إرسال البريد الإلكتروني."),
    };
    writeJsonFile(EVALUATIONS_FILE, evaluations);

    upsertCentralEmailLog({
      sourceType: "evaluation",
      sourceId: target.id,
      subject: emailResult.subject || `تقييم جديد لمنصة SauverPharm (${target.score}/5) - من ${target.name}`,
      recipient: emailResult.to,
      sender: emailResult.sender,
      result: emailResult,
      attempts: target.emailDelivery.attempts,
      sentAt: target.emailDelivery.sentAt,
      lastAttemptAt: attemptAt,
      createdAt: target.createdAt,
    });

    return res.json({
      success: true,
      alreadySent: false,
      evaluation: sanitizePublicEvaluation(target),
      emailNotification: {
        sent: emailResult.success,
        alreadySent: false,
        status: target.emailDelivery.status,
        to: target.emailDelivery.recipient,
        messageId: target.emailDelivery.messageId || null,
        sentAt: target.emailDelivery.sentAt || null,
        attempts: target.emailDelivery.attempts,
        error: target.emailDelivery.error || null,
      }
    });
  } finally {
    evaluationSendInFlight.delete(target.id);
  }
});

// 6. Add / Update Pharmacy & Duty Schedule (Admin / Pharmacist for duty toggle)
app.post("/api/pharmacy", requireRoles("admin", "pharmacist"), (req, res) => {
  const sessionUser = (req as any).sessionUser as SessionUser;
  const { action, id, name, address, phone, district, lat, lng, isOnDuty, dutySchedule } = req.body || {};

  if (action === "toggleDuty" && id) {
    const pIdx = targetPharmacies.findIndex((p) => p.id === id);
    if (pIdx < 0) {
      return res.status(404).json({ error: "الصيدلية غير موجودة." });
    }
    targetPharmacies[pIdx] = {
      ...targetPharmacies[pIdx],
      isOnDuty: typeof isOnDuty === "boolean" ? isOnDuty : !targetPharmacies[pIdx].isOnDuty,
      dutySchedule: typeof dutySchedule === "string" && dutySchedule.trim()
        ? dutySchedule.trim()
        : targetPharmacies[pIdx].dutySchedule,
      lastStockSyncAt: new Date().toISOString(),
    };
    dataRepo.savePharmacies(targetPharmacies);
    return res.json({ success: true, pharmacy: targetPharmacies[pIdx], pharmacies: targetPharmacies });
  }

  if (sessionUser.role !== "admin") {
    return res.status(403).json({ error: "إضافة صيدلية جديدة متاح لمدير الشبكة فقط." });
  }

  if (!name?.trim() || !address?.trim()) {
    return res.status(400).json({ error: "اسم الصيدلية والعنوان حقلان إجباريان" });
  }
  const parsedLat = Number(lat);
  const parsedLng = Number(lng);
  const newP: Pharmacy = {
    id: "p_" + Date.now().toString() + "_" + Math.floor(Math.random() * 100),
    name: String(name).trim(),
    address: String(address).trim(),
    phone: typeof phone === "string" && phone.trim() ? phone.trim() : "038 60 00 00",
    district: typeof district === "string" && district.trim() ? district.trim() : "الطارف",
    lat: Number.isFinite(parsedLat) ? parsedLat : (36.7600 + Math.random() * 0.1),
    lng: Number.isFinite(parsedLng) ? parsedLng : (8.3100 + Math.random() * 0.1),
    isOnDuty: Boolean(isOnDuty),
    dutySchedule: typeof dutySchedule === "string" && dutySchedule.trim()
      ? dutySchedule.trim()
      : (isOnDuty ? "مناوبة 24/24" : "دوام نهاري 08:00 - 19:30"),
    lastStockSyncAt: new Date().toISOString(),
  };
  targetPharmacies.push(newP);
  dataRepo.savePharmacies(targetPharmacies);
  res.json({ success: true, pharmacy: newP, pharmacies: targetPharmacies });
});

// Contact Us Submissions (validate sender email & anti-spam, persist first, then auto-notify OWNER_EMAIL with Reply-To)
app.post("/api/contact", async (req, res) => {
  const { name, email, phone, subject, message, clientSubmissionId, website } = req.body || {};
  if (typeof website === "string" && website.trim()) {
    return res.status(400).json({ success: false, error: "تم رفض الطلب غير الصالح." });
  }

  if (!String(name || "").trim() || !String(message || "").trim()) {
    return res.status(400).json({ success: false, error: "الاسم ونص الرسالة مطلبان رئيسيان" });
  }

  const trimmedName = String(name).trim();
  const trimmedEmail = typeof email === "string" ? email.trim() : "";
  const trimmedPhone = typeof phone === "string" && phone.trim() ? phone.trim().slice(0, 40) : undefined;
  const trimmedSubject = typeof subject === "string" && subject.trim() ? subject.trim().slice(0, 120) : "feedback";
  const trimmedMessage = String(message).trim();

  if (trimmedName.length < 2 || trimmedName.length > 120) {
    return res.status(400).json({ success: false, error: "يجب أن يتراوح طول الاسم بين حرفين و120 حرفاً." });
  }
  if (!trimmedEmail || !isValidEmailAddress(trimmedEmail)) {
    return res.status(400).json({
      success: false,
      error: "يرجى إدخال بريد إلكتروني صحيح حتى تتمكن الإدارة من الرد على رسالتك."
    });
  }
  if (trimmedMessage.length < 3 || trimmedMessage.length > 4000) {
    return res.status(400).json({
      success: false,
      error: "يجب أن يتراوح طول الرسالة بين 3 و4000 حرف."
    });
  }
  if (countExternalUrls(trimmedMessage) > 4) {
    return res.status(400).json({
      success: false,
      error: "تم رفض الرسالة لاحتوائها على عدد مفرط من الروابط الخارجية."
    });
  }

  const submissionKey = typeof clientSubmissionId === "string" && clientSubmissionId.trim()
    ? clientSubmissionId.trim()
    : "";

  if (submissionKey && contactSendInFlight.has(submissionKey)) {
    return res.status(409).json({
      success: false,
      error: "طلب إرسال هذه الرسالة قيد المعالجة بالفعل."
    });
  }

  const nowMs = Date.now();
  const existing = contactSubmissions.find((cnt) => {
    if (submissionKey && cnt.clientSubmissionId === submissionKey) {
      return true;
    }
    const createdMs = cnt.createdAt ? Date.parse(cnt.createdAt) : 0;
    const isRecent = createdMs > 0 && (nowMs - createdMs) < 120000;
    return (
      isRecent &&
      cnt.name === trimmedName &&
      (cnt.email || "").toLowerCase() === trimmedEmail.toLowerCase() &&
      cnt.subject === trimmedSubject &&
      cnt.message === trimmedMessage
    );
  });

  if (existing) {
    if (existing.emailDelivery?.status === "sent") {
      return res.json({
        success: true,
        saved: true,
        duplicatePrevented: true,
        submission: existing,
        emailNotification: {
          sent: true,
          alreadySent: true,
          status: "sent",
          to: existing.emailDelivery.recipient,
          messageId: existing.emailDelivery.messageId || null,
          sentAt: existing.emailDelivery.sentAt || null,
          attempts: existing.emailDelivery.attempts,
          error: null,
        }
      });
    }

    if (contactSendInFlight.has(existing.id)) {
      return res.status(409).json({
        success: false,
        error: "إرسال إشعار هذه الرسالة قيد التنفيذ حالياً."
      });
    }

    contactSendInFlight.add(existing.id);
    if (submissionKey) contactSendInFlight.add(submissionKey);
    try {
      const attemptAt = new Date().toISOString();
      const emailResult = await sendOwnerContactEmail(existing);
      const completedAt = new Date().toISOString();
      const prevAttempts = existing.emailDelivery?.attempts || 0;

      existing.emailDelivery = {
        status: emailResult.success ? "sent" : "failed",
        recipient: emailResult.to,
        messageId: emailResult.messageId || null,
        attempts: prevAttempts + 1,
        sentAt: emailResult.success ? completedAt : null,
        lastAttemptAt: attemptAt,
        error: emailResult.success ? null : (emailResult.error || "فشل إرسال إشعار الرسالة للإدارة."),
      };
      writeJsonFile(CONTACTS_FILE, contactSubmissions);

      upsertCentralEmailLog({
        sourceType: "contact",
        sourceId: existing.id,
        subject: emailResult.subject || `رسالة تواصل جديدة (${existing.subject}) - من ${existing.name}`,
        recipient: emailResult.to,
        sender: emailResult.sender,
        result: emailResult,
        attempts: existing.emailDelivery.attempts,
        sentAt: existing.emailDelivery.sentAt,
        lastAttemptAt: attemptAt,
        createdAt: existing.createdAt,
      });

      return res.json({
        success: true,
        saved: true,
        reusedExistingSubmission: true,
        submission: existing,
        emailNotification: {
          sent: emailResult.success,
          alreadySent: false,
          status: existing.emailDelivery.status,
          to: existing.emailDelivery.recipient,
          messageId: existing.emailDelivery.messageId || null,
          sentAt: existing.emailDelivery.sentAt || null,
          attempts: existing.emailDelivery.attempts,
          error: existing.emailDelivery.error || null,
        }
      });
    } finally {
      contactSendInFlight.delete(existing.id);
      if (submissionKey) contactSendInFlight.delete(submissionKey);
    }
  }

  // Anti-spam rate limits for new Contact Us submissions (per IP & per sender email)
  const clientIp = getClientIp(req);
  const ipRate = checkRateLimit(contactIpRateStore, clientIp, 6, 10 * 60 * 1000);
  if (!ipRate.allowed) {
    return res.status(429).json({
      success: false,
      error: `تم إرسال عدة رسائل خلال فترة قصيرة. يرجى الانتظار ${ipRate.retryAfterSec} ثانية قبل إرسال رسالة جديدة.`
    });
  }
  const emailRate = checkRateLimit(contactEmailRateStore, trimmedEmail.toLowerCase(), 4, 10 * 60 * 1000);
  if (!emailRate.allowed) {
    return res.status(429).json({
      success: false,
      error: `تم إرسال عدة رسائل من هذا البريد الإلكتروني خلال فترة قصيرة. يرجى الانتظار ${emailRate.retryAfterSec} ثانية.`
    });
  }

  // Step 1: Save contact message in persistent DB first
  const nowIso = new Date().toISOString();
  const ownerEmail = getOwnerEmail();
  const submission: ContactSubmission = {
    id: `cnt_${Date.now()}_${crypto.randomBytes(3).toString("hex")}`,
    clientSubmissionId: submissionKey || undefined,
    name: trimmedName,
    email: trimmedEmail,
    phone: trimmedPhone,
    subject: trimmedSubject,
    message: trimmedMessage,
    createdAt: nowIso,
    emailDelivery: {
      status: "pending",
      recipient: ownerEmail,
      messageId: null,
      attempts: 0,
      sentAt: null,
      lastAttemptAt: nowIso,
      error: null,
    },
  };

  contactSubmissions = [submission, ...contactSubmissions];
  writeJsonFile(CONTACTS_FILE, contactSubmissions);

  // Step 2: Immediately send automated notification email to OWNER_EMAIL via fixed platform sender
  contactSendInFlight.add(submission.id);
  if (submissionKey) contactSendInFlight.add(submissionKey);

  try {
    const emailResult = await sendOwnerContactEmail(submission);
    const completedIso = new Date().toISOString();

    submission.emailDelivery = {
      status: emailResult.success ? "sent" : "failed",
      recipient: emailResult.to,
      messageId: emailResult.messageId || null,
      attempts: 1,
      sentAt: emailResult.success ? completedIso : null,
      lastAttemptAt: completedIso,
      error: emailResult.success ? null : (emailResult.error || "فشل إرسال إشعار الرسالة تلقائياً."),
    };
    writeJsonFile(CONTACTS_FILE, contactSubmissions);

    upsertCentralEmailLog({
      sourceType: "contact",
      sourceId: submission.id,
      subject: emailResult.subject || `رسالة تواصل جديدة (${submission.subject}) - من ${submission.name}`,
      recipient: emailResult.to,
      sender: emailResult.sender,
      result: emailResult,
      attempts: 1,
      sentAt: submission.emailDelivery.sentAt,
      lastAttemptAt: completedIso,
      createdAt: nowIso,
    });

    if (submission.emailDelivery.status === "sent") {
      console.log(
        `[Contact Delivery] ContactId: ${submission.id} | Delivered (MessageId: ${submission.emailDelivery.messageId || "ok"})`
      );
    } else {
      console.info(
        `[Contact Saved] ContactId: ${submission.id} | Email pending retry (attempts: ${submission.emailDelivery.attempts})`
      );
    }

    return res.json({
      success: true,
      saved: true,
      submission,
      emailNotification: {
        sent: emailResult.success,
        alreadySent: false,
        status: submission.emailDelivery.status,
        to: submission.emailDelivery.recipient,
        messageId: submission.emailDelivery.messageId || null,
        sentAt: submission.emailDelivery.sentAt || null,
        attempts: submission.emailDelivery.attempts,
        error: submission.emailDelivery.error || null,
      }
    });
  } finally {
    contactSendInFlight.delete(submission.id);
    if (submissionKey) contactSendInFlight.delete(submissionKey);
  }
});

app.post("/api/contact/:id/resend", requireRoles("admin"), async (req, res) => {
  const { id } = req.params;
  const target = contactSubmissions.find((c) => c.id === id);
  if (!target) {
    return res.status(404).json({ success: false, error: "رسالة التواصل غير موجودة." });
  }

  if (target.emailDelivery?.status === "sent") {
    return res.json({
      success: true,
      alreadySent: true,
      submission: target,
      emailNotification: {
        sent: true,
        alreadySent: true,
        status: "sent",
        to: target.emailDelivery.recipient,
        messageId: target.emailDelivery.messageId || null,
        sentAt: target.emailDelivery.sentAt || null,
        attempts: target.emailDelivery.attempts,
        error: null,
      }
    });
  }

  if (contactSendInFlight.has(target.id)) {
    return res.status(409).json({ success: false, error: "الإرسال قيد التنفيذ حالياً." });
  }

  contactSendInFlight.add(target.id);
  try {
    const attemptAt = new Date().toISOString();
    const emailResult = await sendOwnerContactEmail(target);
    const completedAt = new Date().toISOString();
    const prevAttempts = target.emailDelivery?.attempts || 0;

    target.emailDelivery = {
      status: emailResult.success ? "sent" : "failed",
      recipient: emailResult.to,
      messageId: emailResult.messageId || null,
      attempts: prevAttempts + 1,
      sentAt: emailResult.success ? completedAt : null,
      lastAttemptAt: attemptAt,
      error: emailResult.success ? null : (emailResult.error || "فشل إرسال البريد الإلكتروني."),
    };
    writeJsonFile(CONTACTS_FILE, contactSubmissions);

    upsertCentralEmailLog({
      sourceType: "contact",
      sourceId: target.id,
      subject: emailResult.subject || `رسالة تواصل جديدة (${target.subject}) - من ${target.name}`,
      recipient: emailResult.to,
      sender: emailResult.sender,
      result: emailResult,
      attempts: target.emailDelivery.attempts,
      sentAt: target.emailDelivery.sentAt,
      lastAttemptAt: attemptAt,
      createdAt: target.createdAt,
    });

    return res.json({
      success: true,
      alreadySent: false,
      submission: target,
      emailNotification: {
        sent: emailResult.success,
        alreadySent: false,
        status: target.emailDelivery.status,
        to: target.emailDelivery.recipient,
        messageId: target.emailDelivery.messageId || null,
        sentAt: target.emailDelivery.sentAt || null,
        attempts: target.emailDelivery.attempts,
        error: target.emailDelivery.error || null,
      }
    });
  } finally {
    contactSendInFlight.delete(target.id);
  }
});

// Centralized Admin Email Notification Audit & Retry Endpoints (Admin only)
app.get("/api/admin/email-notifications", requireRoles("admin"), (req, res) => {
  const sent = centralEmailLogs.filter((n) => n.status === "sent").length;
  const failed = centralEmailLogs.filter((n) => n.status === "failed").length;
  const enrichedNotifications = centralEmailLogs.map((n) => {
    if (n.sourceType === "contact") {
      const cnt = contactSubmissions.find((c) => c.id === n.sourceId);
      return {
        ...n,
        sourceMeta: cnt
          ? {
              senderName: cnt.name,
              replyToEmail: cnt.email || null,
              phone: cnt.phone || null,
              messagePreview: cnt.message,
            }
          : null,
      };
    }
    if (n.sourceType === "evaluation") {
      const ev = evaluations.find((e) => e.id === n.sourceId);
      return {
        ...n,
        sourceMeta: ev
          ? {
              senderName: ev.name,
              replyToEmail: ev.email || null,
              score: ev.score,
              messagePreview: ev.comment,
            }
          : null,
      };
    }
    const rz = reservations.find((r) => r.id === n.sourceId);
    return {
      ...n,
      sourceMeta: rz
        ? {
            senderName: rz.consumerName,
            replyToEmail: rz.consumerEmail || null,
            messagePreview: `${rz.medicineName} (${rz.code})`,
          }
        : null,
    };
  });

  res.json({
    ownerEmail: getOwnerEmail(),
    sender: getPlatformSender(),
    stats: {
      total: centralEmailLogs.length,
      sent,
      failed,
    },
    notifications: enrichedNotifications,
    contacts: contactSubmissions,
  });
});

app.post("/api/admin/email-notifications/:sourceType/:sourceId/retry", requireRoles("admin"), async (req, res) => {
  const { sourceType, sourceId } = req.params;
  const lockKey = `${sourceType}:${sourceId}`;

  if (centralRetryInFlight.has(lockKey)) {
    return res.status(409).json({ success: false, error: "إعادة المحاولة قيد التنفيذ بالفعل." });
  }

  centralRetryInFlight.add(lockKey);
  try {
    if (sourceType === "evaluation") {
      const target = evaluations.find((ev) => ev.id === sourceId);
      if (!target) {
        return res.status(404).json({ success: false, error: "سجل التقييم غير موجود." });
      }
      if (target.emailDelivery?.status === "sent") {
        const log = centralEmailLogs.find((n) => n.sourceType === "evaluation" && n.sourceId === sourceId) || null;
        return res.json({ success: true, alreadySent: true, notification: log, sourceRecord: target });
      }
      const count = evaluations.length;
      const average = count > 0
        ? (evaluations.reduce((acc, curr) => acc + curr.score, 0) / count).toFixed(2)
        : "5.00";
      const attemptAt = new Date().toISOString();
      const emailResult = await sendOwnerEvaluationEmail(target, { count, average });
      const completedAt = new Date().toISOString();
      target.emailDelivery = {
        status: emailResult.success ? "sent" : "failed",
        recipient: emailResult.to,
        messageId: emailResult.messageId || null,
        attempts: (target.emailDelivery?.attempts || 0) + 1,
        sentAt: emailResult.success ? completedAt : null,
        lastAttemptAt: attemptAt,
        error: emailResult.success ? null : (emailResult.error || "فشل إرسال البريد الإلكتروني."),
      };
      writeJsonFile(EVALUATIONS_FILE, evaluations);
      const log = upsertCentralEmailLog({
        sourceType: "evaluation",
        sourceId: target.id,
        subject: emailResult.subject || `تقييم جديد لمنصة SauverPharm (${target.score}/5) - من ${target.name}`,
        recipient: emailResult.to,
        sender: emailResult.sender,
        result: emailResult,
        attempts: target.emailDelivery.attempts,
        sentAt: target.emailDelivery.sentAt,
        lastAttemptAt: attemptAt,
        createdAt: target.createdAt,
      });
      return res.json({ success: true, alreadySent: false, sent: emailResult.success, notification: log, sourceRecord: target });
    }

    if (sourceType === "contact") {
      const target = contactSubmissions.find((c) => c.id === sourceId);
      if (!target) {
        return res.status(404).json({ success: false, error: "سجل رسالة التواصل غير موجود." });
      }
      if (target.emailDelivery?.status === "sent") {
        const log = centralEmailLogs.find((n) => n.sourceType === "contact" && n.sourceId === sourceId) || null;
        return res.json({ success: true, alreadySent: true, notification: log, sourceRecord: target });
      }
      const attemptAt = new Date().toISOString();
      const emailResult = await sendOwnerContactEmail(target);
      const completedAt = new Date().toISOString();
      target.emailDelivery = {
        status: emailResult.success ? "sent" : "failed",
        recipient: emailResult.to,
        messageId: emailResult.messageId || null,
        attempts: (target.emailDelivery?.attempts || 0) + 1,
        sentAt: emailResult.success ? completedAt : null,
        lastAttemptAt: attemptAt,
        error: emailResult.success ? null : (emailResult.error || "فشل إرسال البريد الإلكتروني."),
      };
      writeJsonFile(CONTACTS_FILE, contactSubmissions);
      const log = upsertCentralEmailLog({
        sourceType: "contact",
        sourceId: target.id,
        subject: emailResult.subject || `رسالة تواصل جديدة (${target.subject}) - من ${target.name}`,
        recipient: emailResult.to,
        sender: emailResult.sender,
        result: emailResult,
        attempts: target.emailDelivery.attempts,
        sentAt: target.emailDelivery.sentAt,
        lastAttemptAt: attemptAt,
        createdAt: target.createdAt,
      });
      return res.json({ success: true, alreadySent: false, sent: emailResult.success, notification: log, sourceRecord: target });
    }

    if (sourceType === "reservation") {
      const target = reservations.find((r) => r.id === sourceId);
      if (!target) {
        return res.status(404).json({ success: false, error: "سجل الحجز غير موجود." });
      }
      const existingLog = centralEmailLogs.find((n) => n.sourceType === "reservation" && n.sourceId === sourceId);
      if (existingLog?.status === "sent") {
        return res.json({ success: true, alreadySent: true, notification: existingLog, sourceRecord: target });
      }
      const attemptAt = new Date().toISOString();
      const emailResult = await sendOwnerReservationEmail(target);
      const completedAt = new Date().toISOString();
      const log = upsertCentralEmailLog({
        sourceType: "reservation",
        sourceId: target.id,
        subject: emailResult.subject || `حجز دواء جديد (${target.code}) - ${target.medicineName}`,
        recipient: emailResult.to,
        sender: emailResult.sender,
        result: emailResult,
        attempts: (existingLog?.attempts || 0) + 1,
        sentAt: emailResult.success ? completedAt : null,
        lastAttemptAt: attemptAt,
        createdAt: target.reservationDate,
      });
      return res.json({ success: true, alreadySent: false, sent: emailResult.success, notification: log, sourceRecord: target });
    }

    return res.status(400).json({ success: false, error: "نوع الإشعار غير صالح." });
  } finally {
    centralRetryInFlight.delete(lockKey);
  }
});

function formatGeminiError(error: any, fallback: string): { status: number; message: string } {
  let status = Number(error?.status);
  let rawMessage = String(error?.message || "");
  try {
    const parsed = JSON.parse(rawMessage);
    if (parsed?.error) {
      if (!status && parsed.error.code) status = Number(parsed.error.code);
      if (parsed.error.message) rawMessage = String(parsed.error.message);
    }
  } catch {
    // Keep rawMessage as-is
  }
  const safeStatus = status >= 400 && status < 600 ? status : 500;
  if (safeStatus === 503) {
    return {
      status: 503,
      message: "نموذج الذكاء الاصطناعي يشهد ضغطاً مؤقتاً حالياً، يرجى إعادة المحاولة بعد بضع ثوانٍ.",
    };
  }
  if (safeStatus === 429) {
    return {
      status: 429,
      message: "تم تجاوز حد الحصة المسموح به للذكاء الاصطناعي مؤقتاً، يرجى المحاولة لاحقاً أو التحقق من مفتاح API في Settings > Secrets.",
    };
  }
  return {
    status: safeStatus,
    message: rawMessage || fallback,
  };
}

async function callWithTransientRetry<T>(fn: () => Promise<T>, maxRetries = 2): Promise<T> {
  let lastError: any;
  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    try {
      return await fn();
    } catch (error: any) {
      lastError = error;
      const code = Number(error?.status);
      const isTransient = code === 503 || code === 429 || String(error?.message || "").includes('"code":503');
      if (!isTransient || attempt === maxRetries) {
        throw error;
      }
      await new Promise((resolve) => setTimeout(resolve, 600 * Math.pow(2, attempt)));
    }
  }
  throw lastError;
}

// 6. Gemini Smart AI Analyst & Assistant Proxy
app.post("/api/gemini/analyze", async (req, res) => {
  if (!ai) {
    return res.status(503).json({
      error: "خدمة التحليل الذكي غير مفعّلة حالياً على الخادم. يرجى التحقق من ضبط GEMINI_API_KEY في الإعدادات."
    });
  }

  const { prompt, context, language = "ar" } = req.body || {};
  const safeContext = context && typeof context === "object" ? context : {};
  const langInstruction =
    language === "fr"
      ? "Répondez en français professionnel pharmaceutique avec une structure Markdown claire."
      : language === "en"
      ? "Respond in professional clinical pharmacy English with clean Markdown structure."
      : "أجب باللغة العربية بأسلوب مهني صيدلاني بليغ وجميل، ونسق الإجابة بـ Markdown منظم ذو مظهر ممتاز.";

  const compactMedicines = Array.isArray(safeContext.medicines)
    ? safeContext.medicines.slice(0, 80).map((m: any) => ({
        id: m.id,
        name: m.name,
        activeIngredient: m.activeIngredient,
        price: m.price,
        quantity: m.quantity,
        expiryDate: m.expiryDate,
        category: m.category,
        isEmergency: m.isEmergency,
        timesSold: m.timesSold,
        batches: Array.isArray(m.batches) ? m.batches.map((b: any) => ({ batchNumber: b.batchNumber, quantity: b.quantity, expiryDate: b.expiryDate, status: b.status })) : undefined,
      }))
    : [];
  const compactSales = Array.isArray(safeContext.sales) ? safeContext.sales.slice(0, 60) : [];
  const compactSuppliers = Array.isArray(safeContext.suppliers) ? safeContext.suppliers.slice(0, 30) : [];
  const compactReservations = Array.isArray(safeContext.reservations)
    ? safeContext.reservations.slice(0, 40).map((r: any) => ({
        medicineName: r.medicineName,
        quantity: r.quantity,
        status: r.status,
        reservationDate: r.reservationDate,
      }))
    : [];

  const systemPrompt = `أنت المساعد الذكي والخبير الصيدلاني لمنصة "SauverPharm".
وظيفتك مساعدة الصيدلي في تحليل المخزون، تقديم توصيات حول الأدوية منتهية الصلاحية والراكدة، تقرير الخسائر، اقتراح الأدوية البديلة للزبائن، واقتراح خطة للشراء الذكي للتزود بالأدوية من الموردين لتقليل الهدر المالي.

فيما يلي بيانات الصيدلية الحالية لمراجعتها بدقة:
أولا الأدوية المتاحة: ${JSON.stringify(compactMedicines)}
ثانيا سجل المبيعات: ${JSON.stringify(compactSales)}
ثالثا الموردين المتاحين: ${JSON.stringify(compactSuppliers)}
رابعا قائمة طلبات الحجز الحالية: ${JSON.stringify(compactReservations)}

ركّز على التوصيات والحلول العملية (مثال: خصومات للأدوية قرب الانتهاء، تبادل أدوية مع الصيدليات المجاورة، أولوية صرف الأدوية لتقليل الخسائر).
${langInstruction}`;

  try {
    const response = await callWithTransientRetry(() =>
      ai!.models.generateContent({
        model: "gemini-4-hydrogen",
        contents: prompt || "قم بتحليل مخزون الصيدلية وقدم لي تقريراً تفصيلياً عن المخاطر والأدوية الراكدة وطرق تقليل الخسائر والطلبيات الموصى بها.",
        config: {
          systemInstruction: systemPrompt,
          thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        }
      })
    );

    res.json({ text: response.text || "لم يتم استلام نص تحليلي من النموذج الذكي." });
  } catch (error: any) {
    console.info("[Gemini Analyze Notice]", error?.message || error);
    const formatted = formatGeminiError(error, "حدث خطأ أثناء الاتصال بالذكاء الاصطناعي");
    res.status(formatted.status).json({ error: formatted.message });
  }
});

// 7. Gemini 3D Medicine Package Creator
app.post("/api/gemini/generate-medicine-image", async (req, res) => {
  if (!ai) {
    return res.status(403).json({ error: "لم يتم تكوين مفتاح GEMINI_API_KEY لتوليد الصور الذكية. يرجى تفعيله في الإعدادات." });
  }

  const { name, manufacturer, category } = req.body || {};
  if (!name) {
    return res.status(400).json({ error: "اسم الدواء مطلوب للتوليد المخصص" });
  }

  // Detailed clinical pharmaceutical packaging design prompt
  const prompt = `A pristine professional clinical pharmaceutical cardboard box packaging mockup for the medicine "${name}", manufactured by "${manufacturer || "Saidal Algerie"}". Styled in professional medical design language, 1:1 square box, high contrast white container background with clean blue and ${category === 'emergency' ? 'red' : 'green'} stripes. Clean studio lighting, photorealistic clinical 3D render.`;

  try {
    const response = await callWithTransientRetry(() =>
      ai!.models.generateContent({
        model: "gemini-3.1-flash-lite-image",
        contents: {
          parts: [{ text: prompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: "1:1",
          },
        },
      })
    );

    let imageUrl = "";
    for (const part of response.candidates?.[0]?.content?.parts ?? []) {
      if (part.inlineData?.data) {
        const mime = part.inlineData.mimeType ?? "image/png";
        imageUrl = `data:${mime};base64,${part.inlineData.data}`;
        break;
      }
    }

    if (imageUrl) {
      return res.json({ success: true, imageUrl });
    } else {
      return res.status(500).json({ error: "لم يتمكن نموذج الذكاء الاصطناعي من توليد مخرجات صحيحة." });
    }
  } catch (error: any) {
    console.info("[Gemini Image Gen Notice]", error?.message || error);
    const formatted = formatGeminiError(error, "فشل توليد صورة الدواء باستخدام Gemini");
    return res.status(formatted.status).json({ error: formatted.message });
  }
});

async function startServer() {
  // Vite middleware for development (handles /src/assets both raw and ?import ES modules)
  if (process.env.NODE_ENV !== "production") {
    app.set("etag", false);
    app.use((req, res, next) => {
      if (!req.path.startsWith("/api/")) {
        res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate, proxy-revalidate");
        res.setHeader("Pragma", "no-cache");
        res.setHeader("Expires", "0");
      }
      next();
    });
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    // Statically serve /src/assets for JSON-referenced dynamic image resources in production
    app.use('/src/assets', express.static(path.join(process.cwd(), 'src/assets')));
    app.use(express.static(distPath, {
      setHeaders: (res, filePath) => {
        if (filePath.endsWith(".html")) {
          res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
        }
      },
    }));
    app.get('*', (req, res) => {
      res.setHeader("Cache-Control", "no-store, no-cache, must-revalidate");
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer();
