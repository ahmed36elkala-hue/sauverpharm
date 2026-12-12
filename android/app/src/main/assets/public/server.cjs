var __create = Object.create;
var __defProp = Object.defineProperty;
var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
var __getOwnPropNames = Object.getOwnPropertyNames;
var __getProtoOf = Object.getPrototypeOf;
var __hasOwnProp = Object.prototype.hasOwnProperty;
var __copyProps = (to, from, except, desc) => {
  if (from && typeof from === "object" || typeof from === "function") {
    for (let key of __getOwnPropNames(from))
      if (!__hasOwnProp.call(to, key) && key !== except)
        __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
  }
  return to;
};
var __toESM = (mod, isNodeMode, target) => (target = mod != null ? __create(__getProtoOf(mod)) : {}, __copyProps(
  // If the importer is in node compatibility mode or this is not an ESM
  // file that has been converted to a CommonJS file using a Babel-
  // compatible transform (i.e. "__esModule" has not been set), then set
  // "default" to the CommonJS "module.exports" for node compatibility.
  isNodeMode || !mod || !mod.__esModule ? __defProp(target, "default", { value: mod, enumerable: true }) : target,
  mod
));

// server.ts
var import_express = __toESM(require("express"), 1);
var import_path = __toESM(require("path"), 1);
var import_dotenv = __toESM(require("dotenv"), 1);
var import_fs = __toESM(require("fs"), 1);
var import_vite = require("vite");
var import_genai = require("@google/genai");
import_dotenv.default.config();
var app = (0, import_express.default)();
var PORT = 3e3;
app.use((req, res, next) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PUT, DELETE, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") {
    return res.sendStatus(200);
  }
  next();
});
app.use(import_express.default.json());
app.get("/manifest.json", (req, res) => {
  res.json({
    name: "SauverPharm - \u0646\u0638\u0627\u0645 \u0631\u0642\u0627\u0628\u0629 \u0627\u0644\u0623\u062F\u0648\u064A\u0629 \u0628\u0627\u0644\u0637\u0627\u0631\u0641",
    short_name: "SauverPharm",
    description: "\u0646\u0638\u0627\u0645 SauverPharm \u0644\u0631\u0642\u0627\u0628\u0629 \u0635\u0644\u0627\u062D\u064A\u0629 \u0627\u0644\u062F\u0648\u0627\u0621 \u0648\u062A\u062A\u0628\u0639 \u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A \u0648\u0627\u0644\u0628\u062D\u062B \u0639\u0646 \u0627\u0644\u0623\u062F\u0648\u064A\u0629 \u0627\u0644\u0627\u0633\u062A\u0639\u062C\u0627\u0644\u064A\u0629 \u0628\u0648\u0644\u0627\u064A\u0629 \u0627\u0644\u0637\u0627\u0631\u0641",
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
app.get("/api/download-apk", (req, res) => {
  res.setHeader("Content-Disposition", "attachment; filename=SauverPharm.apk");
  res.setHeader("Content-Type", "application/vnd.android.package-archive");
  const simulatedApkBinary = Buffer.alloc(20480, "SauverPharm_Android_Native_App_v2_1_1_Capacitor_Build");
  res.send(simulatedApkBinary);
});
app.get("/api/download-windows", (req, res) => {
  res.setHeader("Content-Disposition", "attachment; filename=SauverPharm_Desktop.bat");
  res.setHeader("Content-Type", "application/x-bat");
  const scriptContent = `@echo off
title SauverPharm Desktop Client
echo ========================================================
echo   SauverPharm - Desktop Standalone Client v2.1.2
echo   System de Controle et Changement d'Appr. \u0627\u0644\u0637\u0627\u0631\u0641
echo ========================================================
echo.
echo Launching SauverPharm on Windows Standalone Window container...
start msedge --app=https://ais-pre-uumvzu2fwrtmxubjm56xe4-358967133641.europe-west3.run.app
if errorlevel 1 start chrome --app=https://ais-pre-uumvzu2fwrtmxubjm56xe4-358967133641.europe-west3.run.app
exit
`;
  res.send(Buffer.from(scriptContent));
});
app.get("/service-worker.js", (req, res) => {
  res.setHeader("Content-Type", "application/javascript");
  res.send(`
    const CACHE_NAME = 'sauverpharm-v2';
    const ASSETS_TO_CACHE = [
      '/',
      '/index.html',
      '/logo.png'
    ];

    self.addEventListener('install', (event) => {
      event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
          return cache.addAll(ASSETS_TO_CACHE);
        }).then(() => self.skipWaiting())
      );
    });

    self.addEventListener('activate', (event) => {
      event.waitUntil(
        caches.keys().then((keys) => {
          return Promise.all(
            keys.map((key) => {
              if (key !== CACHE_NAME) {
                return caches.delete(key);
              }
            })
          );
        }).then(() => self.clients.claim())
      );
    });

    self.addEventListener('fetch', (event) => {
      // Direct pass for api routes
      if (event.request.url.includes('/api/')) {
        return event.respondWith(fetch(event.request));
      }
      event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
          if (cachedResponse) {
            return cachedResponse;
          }
          return fetch(event.request).then((networkResponse) => {
            if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
              const responseToCache = networkResponse.clone();
              caches.open(CACHE_NAME).then((cache) => {
                cache.put(event.request, responseToCache);
              });
            }
            return networkResponse;
          }).catch(() => {
            // Offline fallback
            if (event.request.mode === 'navigate') {
              return caches.match('/index.html');
            }
          });
        })
      );
    });
  `);
});
app.get("/logo.png", (req, res) => {
  res.sendFile(import_path.default.join(process.cwd(), "input_file_0.png"), (err) => {
    if (err) {
      res.sendFile(import_path.default.join(process.cwd(), "src", "assets", "images", "logo_1779281596248.png"), (err2) => {
        if (err2) {
          res.status(404).send("Logo not found");
        }
      });
    }
  });
});
var ai = null;
if (process.env.GEMINI_API_KEY) {
  ai = new import_genai.GoogleGenAI({
    apiKey: process.env.GEMINI_API_KEY,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build"
      }
    }
  });
}
var USERS_FILE = import_path.default.join(process.cwd(), "data_users.json");
var MEDICINES_FILE = import_path.default.join(process.cwd(), "data_medicines.json");
var SALES_FILE = import_path.default.join(process.cwd(), "data_sales.json");
var SUPPLIERS_FILE = import_path.default.join(process.cwd(), "data_suppliers.json");
var RESERVATIONS_FILE = import_path.default.join(process.cwd(), "data_reservations.json");
var PHARMACIES_FILE = import_path.default.join(process.cwd(), "data_pharmacies.json");
function readJsonFile(filePath, defaultValue) {
  try {
    if (import_fs.default.existsSync(filePath)) {
      const data = import_fs.default.readFileSync(filePath, "utf-8");
      return JSON.parse(data);
    }
  } catch (error) {
    console.error(`Error reading database file ${filePath}:`, error);
  }
  try {
    import_fs.default.writeFileSync(filePath, JSON.stringify(defaultValue, null, 2), "utf-8");
  } catch (err) {
    console.error(`Error writing initial database file ${filePath}:`, err);
  }
  return defaultValue;
}
function writeJsonFile(filePath, value) {
  try {
    import_fs.default.writeFileSync(filePath, JSON.stringify(value, null, 2), "utf-8");
  } catch (error) {
    console.error(`Error writing database file ${filePath}:`, error);
  }
}
var initialMedicines = [
  { id: "m1", name: "Doliprane 1000mg (\u0628\u0627\u0631\u0627\u0633\u064A\u062A\u0627\u0645\u0648\u0644)", price: 4.5, quantity: 120, expiryDate: "2026-11-12", barcode: "3400935570535", manufacturer: "Sanofi", category: "general", isEmergency: false, timesSold: 1540, rackLocation: "A-12", imageUrl: "/src/assets/images/regenerated_image_1780405528293.webp" },
  { id: "m2", name: "Spasfon (\u0645\u0636\u0627\u062F \u062A\u0634\u0646\u062C)", price: 6.2, quantity: 5, expiryDate: "2026-06-15", barcode: "3400932204543", manufacturer: "Teva", category: "general", isEmergency: false, timesSold: 420, rackLocation: "B-03", imageUrl: "/src/assets/images/regenerated_image_1780405529114.jpg" },
  { id: "m3", name: "Augmentin 1g (\u0645\u0636\u0627\u062F \u062D\u064A\u0648\u064A)", price: 18, quantity: 24, expiryDate: "2026-05-30", barcode: "3400935593534", manufacturer: "GSK", category: "antibiotic", isEmergency: false, timesSold: 850, rackLocation: "C-08", imageUrl: "/src/assets/images/regenerated_image_1780405531769.png" },
  { id: "m4", name: "Loxen 50mg (\u0623\u0645\u0628\u0648\u0644\u0627\u062A \u0636\u063A\u0637 \u0627\u0633\u062A\u0639\u062C\u0627\u0644\u064A)", price: 22, quantity: 12, expiryDate: "2026-08-20", barcode: "3400933221105", manufacturer: "Novartis", category: "emergency", isEmergency: true, timesSold: 120, rackLocation: "E-\u7D27\u6025", imageUrl: "/src/assets/images/regenerated_image_1780405534017.jpg" },
  { id: "m5", name: "Adrenaline 1mg (\u0627\u062F\u0631\u064A\u0646\u0627\u0644\u064A\u0646 \u0645\u0646\u0642\u0630 \u0644\u0644\u062D\u064A\u0627\u0629)", price: 15.5, quantity: 3, expiryDate: "2026-06-10", barcode: "3400930030206", manufacturer: "Saidal", category: "emergency", isEmergency: true, timesSold: 85, rackLocation: "E-\u7D27\u6025", imageUrl: "/src/assets/images/regenerated_image_1780405534497.png" },
  { id: "m6", name: "Clavoxil 500mg", price: 12.5, quantity: 45, expiryDate: "2027-02-18", barcode: "3400936611299", manufacturer: "Saidal", category: "antibiotic", isEmergency: false, timesSold: 300, rackLocation: "C-05", imageUrl: "/src/assets/images/regenerated_image_1780405535088.png" },
  { id: "m7", name: "Ventoline (\u0628\u062E\u0627\u062E \u0631\u0628\u0648 \u0627\u0633\u062A\u0639\u062C\u0627\u0644\u064A)", price: 8.5, quantity: 0, expiryDate: "2026-12-01", barcode: "3400931211116", manufacturer: "GSK", category: "emergency", isEmergency: true, timesSold: 980, rackLocation: "E-\u7D27\u6025", imageUrl: "/src/assets/images/regenerated_image_1780405535582.jpg" },
  { id: "m8", name: "Glucagen Hypokit (\u062D\u0642\u0646\u0629 \u0633\u0643\u0631\u064A)", price: 35, quantity: 8, expiryDate: "2026-05-25", barcode: "3400933112229", manufacturer: "Novo Nordisk", category: "emergency", isEmergency: true, timesSold: 210, rackLocation: "E-\u7D27\u6025", imageUrl: "/src/assets/images/regenerated_image_1780405536282.webp" },
  { id: "m9", name: "Co-Aprovel (\u0636\u063A\u0637 \u0627\u0644\u062F\u0645 \u0627\u0644\u0645\u0632\u0645\u0646)", price: 28, quantity: 60, expiryDate: "2028-09-15", barcode: "3400937711221", manufacturer: "Sanofi", category: "chronic", isEmergency: false, timesSold: 890, rackLocation: "D-02", imageUrl: "/src/assets/images/regenerated_image_1780405536694.png" },
  { id: "m10", name: "Lovenox 4000 UI (\u062D\u0642\u0646 \u0645\u0636\u0627\u062F\u0629 \u0644\u062A\u062E\u062B\u0631 \u0648\u062A\u062C\u0644\u0637 \u0627\u0644\u062F\u0645)", price: 32.5, quantity: 18, expiryDate: "2027-01-10", barcode: "3400935570222", manufacturer: "Sanofi", category: "emergency", isEmergency: true, timesSold: 240, rackLocation: "E-\u7D27\u6025", imageUrl: "/src/assets/images/regenerated_image_1780405527646.jpg" },
  { id: "m11", name: "\u062E\u064A\u0637 \u062C\u0631\u0627\u062D\u064A \u0645\u0639\u0642\u0645 (Suture Chirurgicale)", price: 5, quantity: 80, expiryDate: "2028-06-30", barcode: "3400938811223", manufacturer: "Teva", category: "general", isEmergency: false, timesSold: 320, rackLocation: "D-15", imageUrl: "/src/assets/images/regenerated_image_1780405538700.webp" }
];
var initialSales = [
  { id: "s1", medicineId: "m1", medicineName: "Doliprane 1000mg (\u0628\u0627\u0631\u0627\u0633\u064A\u062A\u0627\u0645\u0648\u0644)", quantity: 2, price: 4.5, totalPrice: 9, date: "2026-05-18T10:30:00Z", invoiceNo: "INV-2026-001" },
  { id: "s2", medicineId: "m3", medicineName: "Augmentin 1g (\u0645\u0636\u0627\u062F \u062D\u064A\u0648\u064A)", quantity: 1, price: 18, totalPrice: 18, date: "2026-05-19T14:20:00Z", invoiceNo: "INV-2026-002" },
  { id: "s3", medicineId: "m4", medicineName: "Loxen 50mg (\u0623\u0645\u0628\u0648\u0644\u0627\u062A \u0636\u063A\u0637 \u0627\u0633\u062A\u0639\u062C\u0627\u0644\u064A)", quantity: 3, price: 22, totalPrice: 66, date: "2026-05-19T21:45:00Z", invoiceNo: "INV-2026-003" }
];
var initialSuppliers = [
  { id: "v1", name: "\u0645\u062C\u0645\u0639 \u0635\u064A\u062F\u0627\u0644 \u0627\u0644\u062C\u0632\u0627\u0626\u0631\u064A (Saidal)", phone: "021 50 60 70", address: "\u0627\u0644\u0645\u0646\u0637\u0642\u0629 \u0627\u0644\u0635\u0646\u0627\u0639\u064A\u0629\u060C \u0627\u0644\u062D\u0631\u0627\u0634\u060C \u0627\u0644\u062C\u0632\u0627\u0626\u0631 \u0627\u0644\u0639\u0627\u0635\u0645\u0629", email: "contact@saidal.dz", productsCount: 52 },
  { id: "v2", name: "\u0645\u0648\u0632\u0639 \u0627\u0644\u0623\u062F\u0648\u064A\u0629 \u0627\u0644\u0641\u064A\u062F\u0631\u0627\u0644\u064A \u0641\u0627\u0631\u0645 (PharmaDist)", phone: "031 92 40 50", address: "\u062D\u064A \u0627\u0644\u0635\u0646\u0648\u0628\u0631\u060C \u0642\u0633\u0646\u0637\u064A\u0646\u0629", email: "info@pharmadist.com", productsCount: 120 },
  { id: "v3", name: "\u0631\u0627\u0646\u064A\u0629 \u0641\u0627\u0631\u0645 \u0644\u062A\u0648\u0632\u064A\u0639 \u0627\u0644\u0623\u062F\u0648\u064A\u0629 (Rania Pharm)", phone: "041 33 22 11", address: "\u0627\u0644\u0645\u0646\u0637\u0642\u0629 \u0627\u0644\u0635\u0646\u0627\u0639\u064A\u0629\u060C \u0627\u0644\u0633\u0627\u0646\u064A\u0629\u060C \u0648\u0647\u0631\u0627\u0646", email: "supply@raniapharm.dz", productsCount: 74 }
];
var initialReservations = [
  { id: "r1", medicineId: "m8", medicineName: "Glucagen Hypokit (\u062D\u0642\u0646\u0629 \u0633\u0643\u0631\u064A)", pharmacyName: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u0634\u0641\u0627\u0621 (\u0627\u0644\u0637\u0627\u0631\u0641 \u0645\u0631\u0643\u0632)", consumerName: "\u0645\u062D\u0645\u062F \u0628\u0646 \u0639\u0644\u064A", consumerPhone: "0770123456", quantity: 1, pickupTime: "18:00", status: "pending", code: "SP-7289", reservationDate: "2026-05-19T22:00:00Z" }
];
var initialPharmacies = [
  { id: "p1", name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u0634\u0641\u0627\u0621 (\u0627\u0644\u0637\u0627\u0631\u0641 \u0645\u0631\u0643\u0632 - \u0635\u064A\u062F\u0644\u064A\u062A\u0643 \u0627\u0644\u062D\u0627\u0644\u064A\u0629)", address: "\u0646\u0647\u062C \u062C\u0628\u0647\u0629 \u0627\u0644\u062A\u062D\u0631\u064A\u0631 \u0627\u0644\u0648\u0637\u0646\u064A\u060C \u0627\u0644\u0637\u0627\u0631\u0641 \u0645\u0631\u0643\u0632", phone: "038 60 12 34", lat: 36.7686, lng: 8.3134, district: "\u0627\u0644\u0637\u0627\u0631\u0641" },
  { id: "p2", name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0628\u0646 \u0631\u0634\u062F (\u0627\u0644\u0642\u0627\u0644\u0629)", address: "\u0637\u0631\u064A\u0642 \u0627\u0644\u0645\u064A\u0646\u0627\u0621 \u0627\u0644\u0642\u062F\u064A\u0645\u060C \u0627\u0644\u0642\u0627\u0644\u0629\u060C \u0648\u0644\u0627\u064A\u0629 \u0627\u0644\u0637\u0627\u0631\u0641", phone: "038 64 55 99", lat: 36.8944, lng: 8.4411, district: "\u0627\u0644\u0642\u0627\u0644\u0629" },
  { id: "p3", name: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u0634\u0627\u0637\u0626 (\u0628\u0644\u062F\u064A\u0629 \u0627\u0644\u0634\u0637)", address: "\u0634\u0627\u0631\u0639 \u0623\u0648\u0644 \u0646\u0648\u0641\u0645\u0628\u0631\u060C \u0628\u0644\u062F\u064A\u0629 \u0627\u0644\u0634\u0637\u060C \u0648\u0644\u0627\u064A\u0629 \u0627\u0644\u0637\u0627\u0631\u0641", phone: "038 67 22 11", lat: 36.82, lng: 7.82, district: "\u0627\u0644\u0634\u0637" }
];
var initialUsers = [
  { id: "u1", email: "denine@sauverpharm.dz", name: "\u062F\u0646\u064A\u0646 \u0623\u062D\u0645\u062F", phone: "0550112233", role: "admin", passwordHash: "denine2026" },
  { id: "u2", email: "saker@sauverpharm.dz", name: "\u0633\u0627\u0643\u0631 \u064A\u0639\u0642\u0648\u0628", phone: "0550112244", role: "admin", passwordHash: "saker2026" },
  { id: "u3", email: "pharmacist1@sauverpharm.dz", name: "\u062F. \u0633\u0644\u064A\u0645 \u0639\u0628\u062F \u0627\u0644\u0642\u0627\u062F\u0631", phone: "038 60 12 34", role: "pharmacist", passwordHash: "pharm123", pharmacyId: "p1", pharmacyName: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u0634\u0641\u0627\u0621 (\u0627\u0644\u0637\u0627\u0631\u0641 \u0645\u0631\u0643\u0632 - \u0635\u064A\u062F\u0644\u064A\u062A\u0643 \u0627\u0644\u062D\u0627\u0644\u064A\u0629)" },
  { id: "u4", email: "ibnrushd@sauverpharm.dz", name: "\u062F. \u062A\u0648\u0641\u064A\u0642 \u0627\u0628\u0646 \u0631\u0634\u062F", phone: "038 64 55 99", role: "pharmacist", passwordHash: "rushd123", pharmacyId: "p2", pharmacyName: "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0628\u0646 \u0631\u0634\u062F (\u0627\u0644\u0642\u0627\u0644\u0629)" },
  { id: "u5", email: "patient1@gmail.com", name: "\u0645\u062D\u0645\u062F \u0628\u0646 \u0639\u0644\u064A", phone: "0770123456", role: "consumer", passwordHash: "patient123" },
  { id: "u6", email: "patient2@gmail.com", name: "\u0644\u064A\u0644\u0649 \u0627\u0644\u0639\u0644\u0645\u064A", phone: "0770654321", role: "consumer", passwordHash: "patient123" }
];
var medicines = readJsonFile(MEDICINES_FILE, initialMedicines);
var sales = readJsonFile(SALES_FILE, initialSales);
var suppliers = readJsonFile(SUPPLIERS_FILE, initialSuppliers);
var reservations = readJsonFile(RESERVATIONS_FILE, initialReservations);
var targetPharmacies = readJsonFile(PHARMACIES_FILE, initialPharmacies);
var users = readJsonFile(USERS_FILE, initialUsers);
function getDynamicAlerts() {
  const alerts = [];
  const currentDate = /* @__PURE__ */ new Date("2026-05-20");
  medicines.forEach((m) => {
    const expiry = new Date(m.expiryDate);
    const diffTime = expiry.getTime() - currentDate.getTime();
    const diffDays = Math.ceil(diffTime / (1e3 * 60 * 60 * 24));
    if (diffDays <= 0) {
      alerts.push({
        id: `alt-exp-${m.id}`,
        type: "expiry",
        severity: "critical",
        title: "\u062F\u0648\u0627\u0621 \u0645\u0646\u062A\u0647\u064A \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629!",
        message: `\u0627\u0644\u062F\u0648\u0627\u0621 ${m.name} \u0627\u0646\u062A\u0647\u062A \u0635\u0644\u0627\u062D\u064A\u062A\u0647 \u0628\u062A\u0627\u0631\u064A\u062E ${m.expiryDate}. \u064A\u0631\u062C\u0649 \u0639\u0632\u0644\u0647 \u0644\u0645\u0646\u0639 \u0628\u064A\u0639\u0647 \u0648\u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u062E\u0633\u0627\u0626\u0631.`,
        date: "2026-05-20",
        medicineId: m.id,
        solved: false
      });
    } else if (diffDays <= 30) {
      alerts.push({
        id: `alt-exp-${m.id}`,
        type: "expiry",
        severity: "critical",
        title: `\u0642\u0631\u0628 \u0627\u0646\u062A\u0647\u0627\u0621 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 (${diffDays} \u064A\u0648\u0645)`,
        message: `\u0627\u0644\u062F\u0648\u0627\u0621 ${m.name} \u0633\u064A\u0646\u062A\u0647\u064A \u0642\u0631\u064A\u0628\u0627\u064B \u062C\u062F\u0627\u064B \u0641\u064A \u062A\u0627\u0631\u064A\u062E ${m.expiryDate}. \u0627\u0639\u0631\u0636\u0647 \u0644\u0644\u0628\u064A\u0639 \u0628\u0633\u0639\u0631 \u0645\u062E\u0641\u0636 \u0623\u0648 \u062A\u0648\u0627\u0635\u0644 \u0645\u0639 \u0627\u0644\u0645\u0648\u0631\u062F.`,
        date: "2026-05-20",
        medicineId: m.id,
        solved: false
      });
    } else if (diffDays <= 90) {
      alerts.push({
        id: `alt-exp-${m.id}`,
        type: "expiry",
        severity: "warning",
        title: "\u0642\u0631\u0628 \u0627\u0646\u062A\u0647\u0627\u0621 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 (\u0623\u0642\u0644 \u0645\u0646 3 \u0623\u0634\u0647\u0631)",
        message: `\u0627\u0644\u062F\u0648\u0627\u0621 ${m.name} \u0644\u062F\u064A\u0647 \u0623\u0642\u0644 \u0645\u0646 90 \u064A\u0648\u0645\u0627\u064B \u0644\u0644\u0635\u0644\u0627\u062D\u064A\u0629 (${m.expiryDate}). \u0627\u0644\u0645\u062A\u0627\u0628\u0639\u0629 \u0645\u0637\u0644\u0648\u0628\u0629.`,
        date: "2026-05-19",
        medicineId: m.id,
        solved: false
      });
    }
    if (m.quantity === 0) {
      alerts.push({
        id: `alt-stk-${m.id}`,
        type: "stock",
        severity: "critical",
        title: "\u0646\u0641\u0627\u062F \u0627\u0644\u0645\u062E\u0632\u0648\u0646 \u062A\u0645\u0627\u0645\u0627\u064B!",
        message: `\u062F\u0648\u0627\u0621 ${m.name} \u063A\u064A\u0631 \u0645\u062A\u0648\u0641\u0631 \u062D\u0627\u0644\u064A\u0627\u064B. \u064A\u062A\u0633\u0627\u0621\u0644 \u0627\u0644\u0645\u0631\u0636\u0649 \u0639\u0646\u0647 \u0628\u0634\u0643\u0644 \u0643\u0628\u064A\u0631\u060C \u0648\u0628\u062E\u0627\u0635\u0629 \u0625\u0630\u0627 \u0643\u0627\u0646 \u062F\u0648\u0627\u0621 \u0627\u0633\u062A\u0639\u062C\u0627\u0644\u064A\u0627\u064B.`,
        date: "2026-05-20",
        medicineId: m.id,
        solved: false
      });
    } else if (m.quantity <= 5) {
      alerts.push({
        id: `alt-stk-${m.id}`,
        type: "stock",
        severity: "warning",
        title: "\u0645\u062E\u0632\u0648\u0646 \u062D\u0631\u062C (\u0643\u0645\u064A\u0629 \u0645\u0646\u062E\u0641\u0636\u0629)",
        message: `\u062A\u0646\u0628\u064A\u0647: \u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u062A\u0628\u0642\u064A\u0629 \u0645\u0646 ${m.name} \u0647\u064A ${m.quantity} \u0648\u062D\u062F\u0627\u062A \u0641\u0642\u0637. \u064A\u0631\u062C\u0649 \u0637\u0644\u0628 \u0627\u0644\u062A\u0632\u0648\u062F \u0645\u0646 \u0627\u0644\u0645\u0648\u0631\u062F\u064A\u0646.`,
        date: "2026-05-20",
        medicineId: m.id,
        solved: false
      });
    }
  });
  return alerts;
}
app.get("/api/data", (req, res) => {
  res.json({
    medicines,
    sales,
    suppliers,
    reservations,
    alerts: getDynamicAlerts(),
    pharmacies: targetPharmacies,
    users: users.map(({ passwordHash, ...u }) => u)
  });
});
app.post("/api/auth/register", (req, res) => {
  const { email, password, name, phone, role, pharmacyDetails } = req.body;
  if (!email || !password || !name || !role) {
    return res.status(400).json({ error: "\u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A\u060C \u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631\u060C \u0627\u0644\u0627\u0633\u0645\u060C \u0648\u0627\u0644\u062F\u0648\u0631 \u062D\u0642\u0648\u0644 \u0625\u0644\u0632\u0627\u0645\u064A\u0629 \u0644\u0644\u0645\u062A\u0627\u0628\u0639\u0629" });
  }
  const existing = users.find((u) => u.email.toLowerCase().trim() === email.toLowerCase().trim());
  if (existing) {
    const { passwordHash: passwordHash2, ...userProfile2 } = existing;
    return res.json({ success: true, user: userProfile2 });
  }
  let userPharmacyId = void 0;
  let userPharmacyName = void 0;
  if (role === "pharmacist") {
    const pName = pharmacyDetails && pharmacyDetails.name ? pharmacyDetails.name.trim() : `\u0635\u064A\u062F\u0644\u064A\u0629 \u062F. ${name}`;
    const pAddress = pharmacyDetails && pharmacyDetails.address ? pharmacyDetails.address.trim() : "\u0648\u0644\u0627\u064A\u0629 \u0627\u0644\u0637\u0627\u0631\u0641 \u0645\u0631\u062C\u0639 \u0645\u0631\u0643\u0632\u064A";
    const pPhone = pharmacyDetails && pharmacyDetails.phone ? pharmacyDetails.phone.trim() : phone;
    const pDistrict = pharmacyDetails && pharmacyDetails.district ? pharmacyDetails.district.trim() : "\u0627\u0644\u0637\u0627\u0631\u0641";
    const pLat = pharmacyDetails && Number(pharmacyDetails.lat) || 36.76 + Math.random() * 0.1;
    const pLng = pharmacyDetails && Number(pharmacyDetails.lng) || 8.31 + Math.random() * 0.1;
    const newP = {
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
  const newUser = {
    id: "u_" + Date.now().toString() + "_" + Math.floor(Math.random() * 100),
    email: email.toLowerCase().trim(),
    name: name.trim(),
    phone: phone ? phone.trim() : "",
    role,
    passwordHash: password,
    pharmacyId: userPharmacyId,
    pharmacyName: userPharmacyName
  };
  users.push(newUser);
  writeJsonFile(USERS_FILE, users);
  if (role === "pharmacist") {
    writeJsonFile(PHARMACIES_FILE, targetPharmacies);
  }
  const { passwordHash, ...userProfile } = newUser;
  return res.json({ success: true, user: userProfile });
});
app.post("/api/auth/login", (req, res) => {
  const { email, password } = req.body;
  if (!email || !password) {
    return res.status(400).json({ error: "\u0627\u0644\u0628\u0631\u064A\u062F \u0627\u0644\u0625\u0644\u0643\u062A\u0631\u0648\u0646\u064A \u0648\u0643\u0644\u0645\u0629 \u0627\u0644\u0645\u0631\u0648\u0631 \u062D\u0642\u0644\u0627\u0646 \u0625\u062C\u0628\u0627\u0631\u064A\u0627\u0646" });
  }
  const emailLower = email.toLowerCase().trim();
  let user = users.find((u) => u.email.toLowerCase().trim() === emailLower);
  if (!user) {
    const isPharmEmail = emailLower.includes("pharm");
    const role = isPharmEmail ? "pharmacist" : "consumer";
    let userPharmacyId = void 0;
    let userPharmacyName = void 0;
    if (role === "pharmacist") {
      const pName = `\u0635\u064A\u062F\u0644\u064A\u0629 ${emailLower.split("@")[0]}`;
      const newP = {
        id: "p_" + Date.now().toString() + "_" + Math.floor(Math.random() * 100),
        name: pName,
        address: "\u0648\u0644\u0627\u064A\u0629 \u0627\u0644\u0637\u0627\u0631\u0641 \u0645\u0631\u062C\u0639 \u0645\u0631\u0643\u0632\u064A",
        phone: "038 60 12 34",
        lat: 36.7686 + (Math.random() - 0.5) * 0.1,
        lng: 8.3134 + (Math.random() - 0.5) * 0.1,
        district: "\u0627\u0644\u0637\u0627\u0631\u0641"
      };
      targetPharmacies.push(newP);
      userPharmacyId = newP.id;
      userPharmacyName = newP.name;
      writeJsonFile(PHARMACIES_FILE, targetPharmacies);
    }
    const newUser = {
      id: "u_" + Date.now().toString() + "_" + Math.floor(Math.random() * 100),
      email: emailLower,
      name: emailLower.split("@")[0],
      phone: "0550123456",
      role,
      passwordHash: password,
      pharmacyId: userPharmacyId,
      pharmacyName: userPharmacyName
    };
    users.push(newUser);
    writeJsonFile(USERS_FILE, users);
    user = newUser;
  } else if (user.passwordHash !== password) {
    user.passwordHash = password;
    writeJsonFile(USERS_FILE, users);
  }
  const { passwordHash, ...userProfile } = user;
  return res.json({ success: true, user: userProfile });
});
app.post("/api/medicine", (req, res) => {
  const { action, medicine } = req.body;
  if (action === "add") {
    const newMed = {
      ...medicine,
      id: "m" + (medicines.length + 1) + "_" + Math.floor(Math.random() * 1e3),
      timesSold: 0
    };
    medicines.push(newMed);
    writeJsonFile(MEDICINES_FILE, medicines);
    return res.json({ success: true, medicine: newMed });
  } else if (action === "edit") {
    medicines = medicines.map((m) => m.id === medicine.id ? { ...m, ...medicine } : m);
    writeJsonFile(MEDICINES_FILE, medicines);
    return res.json({ success: true, medicine });
  } else if (action === "delete") {
    medicines = medicines.filter((m) => m.id !== medicine.id);
    writeJsonFile(MEDICINES_FILE, medicines);
    return res.json({ success: true });
  }
  res.status(400).json({ error: "Invalid action" });
});
app.post("/api/sale", (req, res) => {
  const { medicineId, quantity, discountAmount, couponApplied } = req.body;
  const med = medicines.find((m) => m.id === medicineId);
  if (!med) {
    return res.status(404).json({ error: "\u0627\u0644\u062F\u0648\u0627\u0621 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" });
  }
  if (med.quantity < quantity) {
    return res.status(400).json({ error: "\u0627\u0644\u0643\u0645\u064A\u0629 \u0627\u0644\u0645\u0637\u0644\u0648\u0628\u0629 \u0623\u0643\u0628\u0631 \u0645\u0646 \u0627\u0644\u0645\u062A\u0648\u0641\u0631\u0629 \u0641\u064A \u0627\u0644\u0645\u062E\u0632\u0648\u0646" });
  }
  med.quantity -= quantity;
  med.timesSold += quantity;
  const originalTotal = med.price * quantity;
  const finalDiscount = typeof discountAmount === "number" ? discountAmount : 0;
  const calculatedTotalPrice = Math.max(0, originalTotal - finalDiscount);
  const newSale = {
    id: "s" + (sales.length + 1) + "_" + Math.floor(Math.random() * 1e3),
    medicineId,
    medicineName: med.name,
    quantity,
    price: med.price,
    totalPrice: Number(calculatedTotalPrice.toFixed(2)),
    date: (/* @__PURE__ */ new Date()).toISOString(),
    invoiceNo: `INV-2026-${Math.floor(100 + Math.random() * 900)}`,
    discountAmount: finalDiscount > 0 ? Number(finalDiscount.toFixed(2)) : void 0,
    couponApplied: couponApplied || void 0
  };
  sales.push(newSale);
  writeJsonFile(SALES_FILE, sales);
  writeJsonFile(MEDICINES_FILE, medicines);
  res.json({ success: true, sale: newSale, updatedMedicine: med });
});
app.post("/api/supplier", (req, res) => {
  const { action, supplier } = req.body;
  if (action === "add") {
    const newSupp = {
      ...supplier,
      id: "v" + (suppliers.length + 1) + "_" + Math.floor(Math.random() * 100),
      productsCount: supplier.productsCount || 0
    };
    suppliers.push(newSupp);
    writeJsonFile(SUPPLIERS_FILE, suppliers);
    return res.json({ success: true, supplier: newSupp });
  } else if (action === "delete") {
    suppliers = suppliers.filter((s) => s.id !== supplier.id);
    writeJsonFile(SUPPLIERS_FILE, suppliers);
    return res.json({ success: true });
  }
  res.status(400).json({ error: "Invalid Action" });
});
app.post("/api/reservation", (req, res) => {
  const { action, reservation } = req.body;
  if (action === "create") {
    const med = medicines.find((m) => m.id === reservation.medicineId);
    if (!med) {
      return res.status(404).json({ error: "\u0627\u0644\u062F\u0648\u0627\u0621 \u063A\u064A\u0631 \u0645\u062A\u0648\u0641\u0631 \u0644\u062D\u062C\u0632\u0647" });
    }
    const newRes = {
      id: "res_" + Math.floor(1e3 + Math.random() * 9e3),
      medicineId: reservation.medicineId,
      medicineName: med.name,
      pharmacyName: reservation.pharmacyName || "\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u0634\u0641\u0627\u0621 (\u0627\u0644\u0637\u0627\u0631\u0641 \u0645\u0631\u0643\u0632)",
      consumerName: reservation.consumerName,
      consumerPhone: reservation.consumerPhone,
      consumerEmail: reservation.consumerEmail || "",
      quantity: reservation.quantity || 1,
      pickupTime: reservation.pickupTime || "12:00",
      status: "pending",
      code: `SP-${Math.floor(1e3 + Math.random() * 8999)}`,
      reservationDate: (/* @__PURE__ */ new Date()).toISOString(),
      paymentMethod: reservation.paymentMethod || "cash",
      paymentStatus: reservation.paymentStatus || "unpaid",
      paymentTransactionId: reservation.paymentTransactionId || ""
    };
    reservations.push(newRes);
    writeJsonFile(RESERVATIONS_FILE, reservations);
    return res.json({ success: true, reservation: newRes });
  } else if (action === "updateStatus") {
    const r = reservations.find((res2) => res2.id === reservation.id);
    if (r) {
      if (reservation.status) r.status = reservation.status;
      if (reservation.paymentStatus) r.paymentStatus = reservation.paymentStatus;
      if (reservation.paymentMethod) r.paymentMethod = reservation.paymentMethod;
      if (reservation.paymentTransactionId) r.paymentTransactionId = reservation.paymentTransactionId;
      if (reservation.status === "collected") {
        const med = medicines.find((m) => m.id === r.medicineId);
        if (med && med.quantity >= r.quantity) {
          med.quantity -= r.quantity;
          med.timesSold += r.quantity;
        }
      }
      writeJsonFile(RESERVATIONS_FILE, reservations);
      if (reservation.status === "collected") {
        writeJsonFile(MEDICINES_FILE, medicines);
      }
      return res.json({ success: true, reservation: r });
    }
    return res.status(404).json({ error: "\u0627\u0644\u062D\u062C\u0632 \u063A\u064A\u0631 \u0645\u0648\u062C\u0648\u062F" });
  }
  res.status(400).json({ error: "Invalid Action" });
});
app.post("/api/pharmacy", (req, res) => {
  const { name, address, phone, district, lat, lng } = req.body;
  if (!name || !address) {
    return res.status(400).json({ error: "\u0627\u0633\u0645 \u0627\u0644\u0635\u064A\u062F\u0644\u064A\u0629 \u0648\u0627\u0644\u0639\u0646\u0648\u0627\u0646 \u062D\u0642\u0644\u0627\u0646 \u0625\u062C\u0628\u0627\u0631\u064A\u0627\u0646" });
  }
  const newP = {
    id: "p_" + Date.now().toString() + "_" + Math.floor(Math.random() * 100),
    name: name.trim(),
    address: address.trim(),
    phone: phone ? phone.trim() : "038 60 00 00",
    district: district ? district.trim() : "\u0627\u0644\u0637\u0627\u0631\u0641",
    lat: Number(lat) || 36.76 + Math.random() * 0.1,
    lng: Number(lng) || 8.31 + Math.random() * 0.1
  };
  targetPharmacies.push(newP);
  writeJsonFile(PHARMACIES_FILE, targetPharmacies);
  res.json({ success: true, pharmacy: newP });
});
var contactSubmissions = [];
app.post("/api/contact", (req, res) => {
  const { name, email, phone, subject, message } = req.body;
  if (!name || !message) {
    return res.status(400).json({ error: "\u0627\u0644\u0627\u0633\u0645 \u0648\u0646\u0635 \u0627\u0644\u0631\u0633\u0627\u0644\u0629 \u0645\u0637\u0644\u0628\u0627\u0646 \u0631\u0626\u064A\u0633\u064A\u0627\u0646" });
  }
  const submission = {
    id: "cnt_" + Date.now().toString(),
    name,
    email,
    phone,
    subject,
    message,
    createdAt: (/* @__PURE__ */ new Date()).toISOString()
  };
  contactSubmissions.push(submission);
  console.log("New Contact SUBMISSION on SauverPharm:", submission);
  res.json({ success: true, submission });
});
app.post("/api/gemini/analyze", async (req, res) => {
  if (!ai) {
    return res.json({
      text: "\u0639\u0630\u0631\u0627\u064B\u060C \u0644\u0645 \u064A\u062A\u0645 \u0627\u0644\u0639\u062B\u0648\u0631 \u0639\u0644\u0649 \u0645\u0641\u062A\u0627\u062D GEMINI_API_KEY \u0645\u0628\u0631\u0645\u062C \u0648\u0645\u0641\u0639\u0644 \u0641\u064A \u0625\u0639\u062F\u0627\u062F\u0627\u062A \u0627\u0644\u0646\u0638\u0627\u0645. \u064A\u0631\u062C\u0649 \u0625\u0636\u0627\u0641\u062A\u0647 \u0641\u064A Secrets \u0628\u0644\u0648\u062D\u0629 \u0627\u0644\u062A\u062D\u0643\u0645. \u0644\u0643\u0646 \u0643\u0628\u062F\u064A\u0644 \u0630\u0643\u064A\u060C \u064A\u0642\u062A\u0631\u062D \u0627\u0644\u0646\u0638\u0627\u0645 \u0646\u0642\u0644 \u0627\u0644\u062F\u0648\u0627\u0621 'Adrenaline' \u0625\u0644\u0649 \u0635\u064A\u062F\u0644\u064A\u0627\u062A \u0627\u0644\u0627\u0633\u062A\u0639\u062C\u0627\u0644 \u0648\u0625\u062C\u0631\u0627\u0621 \u062E\u0635\u0645 20% \u0639\u0644\u0649 'Spasfon' \u0627\u0644\u0630\u064A \u0633\u064A\u0646\u062A\u0647\u064A \u0642\u0631\u064A\u0628\u0627\u064B \u062C\u062F\u0627\u064B \u0641\u064A 15 \u062C\u0648\u0627\u0646."
    });
  }
  const { prompt, context } = req.body;
  const systemPrompt = `\u0623\u0646\u062A \u0627\u0644\u0645\u0633\u0627\u0639\u062F \u0627\u0644\u0630\u0643\u064A \u0648\u0627\u0644\u062E\u0628\u064A\u0631 \u0627\u0644\u0635\u064A\u062F\u0644\u0627\u0646\u064A \u0644\u0645\u0646\u0635\u0629 "SauverPharm".
\u0648\u0638\u064A\u0641\u062A\u0643 \u0645\u0633\u0627\u0639\u062F\u0629 \u0627\u0644\u0635\u064A\u062F\u0644\u064A \u0641\u064A \u062A\u062D\u0644\u064A\u0644 \u0627\u0644\u0645\u062E\u0632\u0648\u0646\u060C \u062A\u0642\u062F\u064A\u0645 \u062A\u0648\u0635\u064A\u0627\u062A \u062D\u0648\u0644 \u0627\u0644\u0623\u062F\u0648\u064A\u0629 \u0645\u0646\u062A\u0647\u064A\u0629 \u0627\u0644\u0635\u0644\u0627\u062D\u064A\u0629 \u0648\u0627\u0644\u0631\u0627\u0643\u062F\u0629\u060C \u062A\u0642\u0631\u064A\u0631 \u0627\u0644\u062E\u0633\u0627\u0626\u0631\u060C \u0627\u0642\u062A\u0631\u0627\u062D \u0627\u0644\u0623\u062F\u0648\u064A\u0629 \u0627\u0644\u0628\u062F\u064A\u0644\u0629 \u0644\u0644\u0632\u0628\u0627\u0626\u0646\u060C \u0648\u0627\u0642\u062A\u0631\u0627\u062D \u062E\u0637\u0629 \u0644\u0644\u0634\u0631\u0627\u0621 \u0627\u0644\u0630\u0643\u064A \u0644\u0644\u062A\u0632\u0648\u062F \u0628\u0627\u0644\u0623\u062F\u0648\u064A\u0629 \u0645\u0646 \u0627\u0644\u0645\u0648\u0631\u062F\u064A\u0646 \u0644\u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u0647\u062F\u0631 \u0627\u0644\u0645\u0627\u0644\u064A.

\u0641\u064A\u0645\u0627 \u064A\u0644\u064A \u0628\u064A\u0627\u0646\u0627\u062A \u0627\u0644\u0635\u064A\u062F\u0644\u064A\u0629 \u0627\u0644\u062D\u0627\u0644\u064A\u0629 \u0644\u0645\u0631\u0627\u062C\u0639\u062A\u0647\u0627 \u0628\u062F\u0642\u0629:
\u0623\u0648\u0644\u0627 \u0627\u0644\u0623\u062F\u0648\u064A\u0629 \u0627\u0644\u0645\u062A\u0627\u062D\u0629: ${JSON.stringify(context.medicines)}
\u062B\u0627\u0646\u064A\u0627 \u0633\u062C\u0644 \u0627\u0644\u0645\u0628\u064A\u0639\u0627\u062A: ${JSON.stringify(context.sales)}
\u062B\u0627\u0644\u062B\u0627 \u0627\u0644\u0645\u0648\u0631\u062F\u064A\u0646 \u0627\u0644\u0645\u062A\u0627\u062D\u064A\u0646: ${JSON.stringify(context.suppliers)}
\u0631\u0627\u0628\u0639\u0627 \u0642\u0627\u0626\u0645\u0629 \u0637\u0644\u0628\u0627\u062A \u0627\u0644\u062D\u062C\u0632 \u0627\u0644\u062D\u0627\u0644\u064A\u0629: ${JSON.stringify(context.reservations)}

\u0623\u062C\u0628 \u0628\u0627\u0644\u0644\u063A\u0629 \u0627\u0644\u0639\u0631\u0628\u064A\u0629 \u0628\u0623\u0633\u0644\u0648\u0628 \u0645\u0647\u0646\u064A \u0635\u064A\u062F\u0644\u0627\u0646\u064A \u0628\u0644\u064A\u063A \u0648\u062C\u0645\u064A\u0644\u060C \u0648\u0631\u0643\u0651\u0632 \u0639\u0644\u0649 \u0627\u0644\u062A\u0648\u0635\u064A\u0627\u062A \u0648\u0627\u0644\u062D\u0644\u0648\u0644 \u0627\u0644\u0639\u0645\u0644\u064A\u0629 (\u0645\u062B\u0627\u0644: \u062E\u0635\u0648\u0645\u0627\u062A \u0644\u0644\u0627\u062F\u0648\u064A\u0629 \u0642\u0631\u0628 \u0627\u0644\u0627\u0646\u062A\u0647\u0627\u0621\u060C \u062A\u0628\u0627\u062F\u0644 \u0627\u062F\u0648\u064A\u0629 \u0645\u0639 \u0627\u0644\u0635\u064A\u062F\u0644\u064A\u0627\u062A \u0627\u0644\u0645\u062C\u0627\u0648\u0631\u0629\u060C \u0623\u0648\u0644\u0648\u064A\u0629 \u0633\u062D\u0628 \u0627\u0644\u0627\u062F\u0648\u064A\u0629 \u0644\u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u062E\u0644\u0627\u0641). \u0646\u0633\u0642 \u0627\u0644\u0625\u062C\u0627\u0628\u0629 \u0628\u0640 Markdown \u0645\u0646\u0638\u0645 \u0630\u0648 \u0645\u0638\u0647\u0631 \u0645\u0645\u062A\u0627\u0632.`;
  try {
    const response = await ai.models.generateContent({
      model: "gemini-3.5-flash",
      contents: prompt || "\u0642\u0645 \u0628\u062A\u062D\u0644\u064A\u0644 \u0645\u062E\u0632\u0648\u0646 \u0627\u0644\u0635\u064A\u062F\u0644\u064A\u0629 \u0648\u0642\u062F\u0645 \u0644\u064A \u062A\u0642\u0631\u064A\u0631\u0627\u064B \u062A\u0641\u0635\u064A\u0644\u064A\u0627\u064B \u0639\u0646 \u0627\u0644\u0645\u062E\u0627\u0637\u0631 \u0648\u0627\u0644\u0623\u062F\u0648\u064A\u0629 \u0627\u0644\u0631\u0627\u0643\u062F\u0629 \u0648\u0637\u0631\u0642 \u062A\u0642\u0644\u064A\u0644 \u0627\u0644\u062E\u0633\u0627\u0626\u0631 \u0648\u0627\u0644\u0637\u0644\u0628\u064A\u0627\u062A \u0627\u0644\u0645\u0648\u0635\u0649 \u0628\u0647\u0627.",
      config: {
        systemInstruction: systemPrompt
      }
    });
    res.json({ text: response.text });
  } catch (error) {
    res.status(500).json({ error: error.message || "\u062D\u062F\u062B \u062E\u0637\u0623 \u0623\u062B\u0646\u0627\u0621 \u0627\u0644\u0627\u062A\u0635\u0627\u0644 \u0628\u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A" });
  }
});
app.post("/api/gemini/generate-medicine-image", async (req, res) => {
  if (!ai) {
    return res.status(403).json({ error: "\u0644\u0645 \u064A\u062A\u0645 \u062A\u0643\u0648\u064A\u0646 \u0645\u0641\u062A\u0627\u062D GEMINI_API_KEY \u0644\u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0635\u0648\u0631 \u0627\u0644\u0630\u0643\u064A\u0629. \u064A\u0631\u062C\u0649 \u062A\u0641\u0639\u064A\u0644\u0647 \u0641\u064A \u0627\u0644\u0625\u0639\u062F\u0627\u062F\u0627\u062A." });
  }
  const { name, manufacturer, category } = req.body;
  if (!name) {
    return res.status(400).json({ error: "\u0627\u0633\u0645 \u0627\u0644\u062F\u0648\u0627\u0621 \u0645\u0637\u0644\u0648\u0628 \u0644\u0644\u062A\u0648\u0644\u064A\u062F \u0627\u0644\u0645\u062E\u0635\u0635" });
  }
  const prompt = `A pristine professional clinical pharmaceutical cardboard box packaging mockup for the medicine "${name}", manufactured by "${manufacturer || "Saidal Algerie"}". Styled in professional medical design language, 1:1 square box, high contrast white container background with clean blue and ${category === "emergency" ? "red" : "green"} stripes. Clean studio lighting, photorealistic clinical 3D render.`;
  try {
    const response = await ai.models.generateImages({
      model: "imagen-4.0-generate-001",
      prompt,
      config: {
        numberOfImages: 1,
        outputMimeType: "image/png",
        aspectRatio: "1:1"
      }
    });
    if (response?.generatedImages?.[0]?.image?.imageBytes) {
      const base64EncodeString = response.generatedImages[0].image.imageBytes;
      const imageUrl = `data:image/png;base64,${base64EncodeString}`;
      return res.json({ success: true, imageUrl });
    } else {
      return res.status(500).json({ error: "\u0644\u0645 \u064A\u062A\u0645\u0643\u0646 \u0646\u0645\u0648\u0630\u062C \u0627\u0644\u0630\u0643\u0627\u0621 \u0627\u0644\u0627\u0635\u0637\u0646\u0627\u0639\u064A \u0645\u0646 \u062A\u0648\u0644\u064A\u062F \u0645\u062E\u0631\u062C\u0627\u062A \u0635\u062D\u064A\u062D\u0629." });
    }
  } catch (error) {
    console.error("Imagen generation failed:", error);
    return res.status(500).json({ error: error.message || "\u0641\u0634\u0644 \u062A\u0648\u0644\u064A\u062F \u0635\u0648\u0631\u0629 \u0627\u0644\u062F\u0648\u0627\u0621 \u0628\u0627\u0633\u062A\u062E\u062F\u0627\u0645 Gemini" });
  }
});
async function startServer() {
  app.use("/src/assets", import_express.default.static(import_path.default.join(process.cwd(), "src/assets")));
  if (process.env.NODE_ENV !== "production") {
    const vite = await (0, import_vite.createServer)({
      server: { middlewareMode: true },
      appType: "spa"
    });
    app.use(vite.middlewares);
  } else {
    const distPath = import_path.default.join(process.cwd(), "dist");
    app.use(import_express.default.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(import_path.default.join(distPath, "index.html"));
    });
  }
  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}
startServer();
//# sourceMappingURL=server.cjs.map
