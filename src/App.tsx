import React, { useState, useEffect, useRef } from "react";
import {
  Medicine,
  Sale,
  Supplier,
  Reservation,
  Alert,
  Pharmacy,
  User,
  ReservationCreateResponse,
  Coupon,
  StockMovement,
  StockMovementType,
  StorageCapabilities,
} from "./types";
import { motion, AnimatePresence, MotionConfig } from "motion/react";
import PharmacistDashboard from "./components/PharmacistDashboard";
import ConsumerPortal from "./components/ConsumerPortal";
import AdminDashboard from "./components/AdminDashboard";
import HelpAndSupportModal from "./components/HelpAndSupportModal";
import AppEvaluationModal from "./components/AppEvaluationModal";
import AuthPortal from "./components/AuthPortal";
import ShareAppModal from "./components/ShareAppModal";
import pharmacyBg from "./assets/images/pharmaceutical_bg_1780516000150.png";
import { getApiUrl, resolveAssetUrl } from "./utils/api";
import { summarizeBatchAvailability } from "./services/medicineDomain";
import { Activity, ShieldAlert, Award, HeartHandshake, Eye, HelpCircle, BookOpen, Lock, Unlock, Mail, Key, EyeOff, ShieldCheck, LogOut, UserCheck, Bell, Star, Smartphone, Share2, RefreshCw, Menu, X } from "lucide-react";

const translations = {
  ar: {
    dashboardTitle: "لوحة المتابعة الشاملة والتوزيع",
    ownerTitle: "لوحة الادمن والرقابة الهيكلية الدوائية",
    patientTitle: "فضاء البحث والتأمين الدوائي للمرضى",
    subHeader: "القناة السحابية مشفرة وآمنة • قاعدة البيانات الولائية - ولاية الطارف، الجزائر",
    needSupply: "أدوية تحتاج إمداد",
    riskAlerts: "تنبيهات مخاطر نشطة",
    statusConnected: "الحالة: متصل",
    userTypeAndControl: "نوع المستخدم والتحكم",
    pharmacistSpace: "👨‍⚕️ مساحة الصيدلية (اللوحة)",
    patientPortal: "📞 المريض (البحث والحجز)",
    systemAdmin: "👑 الادمن (التحكم)",
    adminOwnerName: "الادمن",
    locked: "مغلق",
    secure: "آمن",
    lockSession: "قفل لوحة المالك ونزع الصلاحية",
    toolsAndSupport: "الأدوات والدعم",
    userGuide: "دليل المستخدم",
    contactUs: "تواصل معنا",
    aboutUs: "من نحن ℹ️",
    supplyStats: "إحصائيات الإمداد",
    registeredMeds: "الأدوية المسجلة:",
    activeBookings: "الحجوزات النشطة:",
    emergencyAlerts: "التنبيهات العاجلة:",
    pharmacistTitle: "مدير صيدلة المناوبة",
    shiftPharmacistName: "الدكتور سمير أحمد",
    langSelect: "لغة العرض / Langue / Language",
    nationalSystem: "نظام وطني رقمي للحد من هدر وانتهاء صلاحية الدواء",
    loadingText: "جاري تحميل حالة قاعدة البيانات لنظام SauverPharm...",
    notificationTitle: "التنبيهات المكتبية على حاسوبك",
    notificationBtnGrant: "تفعيل تنبيهات النظام 🔔",
    notificationBtnGranted: "التنبيهات المكتبية نشطة ✅",
    notificationBtnDenied: "التنبيهات مرفوضة بالمتصفح ❌",
    notificationUnsupported: "التنبيهات غير مدعومة بالمتصفح ⚠️",
    notificationDesc: "تلقى تنبيهات فورية على شاشة كمبيوترك في حال انتهاء الأدوية أو وصول حجوزات مريض طارئة.",
    evaluateAppLabel: "تقييم أداء المنصة ⭐",
    evaluateAppDesc: "قيم تجربتك وشارك اقتراحاتك التطويرية مباشرة",
    downloadAndroidTitle: "تطبيق الأندرويد والويندوز 📱💻",
    downloadAndroidDesc: "تنزيل ملف الـ APK للموبايل أو مشغل ويندوز لسطح المكتب للوصول الفوري للخدمة.",
    voiceAlertTitle: "التنبيهات الصوتية الصيدلانية 🎙️",
    voiceAlertDesc: "يتلو مساعد SauverPharm الصوتي تنبيهات الصلاحية والنفاد فور حدوثها لتأمين الرقابة المستمرة.",
    voiceAlertBtnOn: "التنبيه الصوتي: مُفعّل 🔊",
    voiceAlertBtnOff: "التنبيه الصوتي: صامت 🔇"
  },
  fr: {
    dashboardTitle: "Tableau de Bord Global et Distribution",
    ownerTitle: "Espace Propriétaire - Contrôle Structurelle",
    patientTitle: "Espace Recherche & Assurance Médicale",
    subHeader: "Canal cloud chiffré et sécurisé • Base de données - Wilaya d'El Tarf, Algérie",
    needSupply: "Besoin d'approvisionnement",
    riskAlerts: "Alertes de risque actives",
    statusConnected: "Statut: Connecté",
    userTypeAndControl: "Type d'utilisateur",
    pharmacistSpace: "👨‍⚕️ Espace Pharmacien",
    patientPortal: "📞 Portail Patients (Recherche & Réservation)",
    systemAdmin: "👑 Administration du Système",
    adminOwnerName: "Espace Propriétaire",
    locked: "Verrouillé",
    secure: "Sécurisé",
    lockSession: "Verrouiller la session propriétaire",
    toolsAndSupport: "Outils & Support",
    userGuide: "Guide de l'utilisateur",
    contactUs: "Contactez-nous",
    aboutUs: "À propos ℹ️",
    supplyStats: "Statistiques d'approvisionnement",
    registeredMeds: "Médicaments enregistrés :",
    activeBookings: "Réservations actives :",
    emergencyAlerts: "Alertes urgentes :",
    pharmacistTitle: "Gérant Pharmacie de Garde",
    shiftPharmacistName: "Dr. Samir Ahmed",
    langSelect: "Langue d'affichage / Language",
    nationalSystem: "Système national pour réduire le gaspillage de médicaments",
    loadingText: "Chargement de la base de données SauverPharm...",
    notificationTitle: "Notifications de bureau",
    notificationBtnGrant: "Activer les notifications 🔔",
    notificationBtnGranted: "Notifications actives ✅",
    notificationBtnDenied: "Bloqué sur le navigateur ❌",
    notificationUnsupported: "Non supporté par le navigateur ⚠️",
    notificationDesc: "Recevez des alertes instantanées sur votre écran pour les expirations et réservations urgentes.",
    evaluateAppLabel: "Évaluer l'application ⭐",
    evaluateAppDesc: "Partagez votre avis et suggestions d'amélioration",
    downloadAndroidTitle: "App Android & Windows 📱💻",
    downloadAndroidDesc: "Installez l'APK pour Android ou l'application bureau de haute performance pour Windows d'un clic.",
    voiceAlertTitle: "Alertes Vocales Pharmaceutiques 🎙️",
    voiceAlertDesc: "L'assistant vocal SauverPharm lit instantanément les alertes d'expiration et de rupture de stock.",
    voiceAlertBtnOn: "Alerte Vocale : Activée 🔊",
    voiceAlertBtnOff: "Alerte Vocale : Muet 🔇"
  },
  en: {
    dashboardTitle: "Global Dashboard & Distribution",
    ownerTitle: "Owner Portal - Structural Regulation",
    patientTitle: "Search & Medical Security Portal",
    subHeader: "Secure Encrypted Cloud Channel • Regional Database - El Tarf, Algeria",
    needSupply: "Need Replenishment",
    riskAlerts: "Active risk alerts",
    statusConnected: "Status: Connected",
    userTypeAndControl: "User Type & Control",
    pharmacistSpace: "👨‍⚕️ Pharmacist Space",
    patientPortal: "📞 Patient Portal (Search & Book)",
    systemAdmin: "👑 System Administration",
    adminOwnerName: "Owner Portal",
    locked: "Locked",
    secure: "Secure",
    lockSession: "Lock Owner Session",
    toolsAndSupport: "Tools & Support",
    userGuide: "User Guide",
    contactUs: "Contact Us",
    aboutUs: "About Us ℹ️",
    supplyStats: "Supply Statistics",
    registeredMeds: "Registered meds:",
    activeBookings: "Active bookings:",
    emergencyAlerts: "Emergency alerts:",
    pharmacistTitle: "On-Duty Pharmacist Manager",
    shiftPharmacistName: "Dr. Samir Ahmed",
    langSelect: "Display Language / Display",
    nationalSystem: "National digital system to reduce medicine waste",
    loadingText: "Loading SauverPharm database state...",
    notificationTitle: "Desktop Notifications",
    notificationBtnGrant: "Enable Notifications 🔔",
    notificationBtnGranted: "Notifications Active ✅",
    notificationBtnDenied: "Blocked in Browser ❌",
    notificationUnsupported: "Not Supported by Browser ⚠️",
    notificationDesc: "Get instant system alerts directly on your monitor for expirations and urgent customer bookings.",
    evaluateAppLabel: "Rate Application ⭐",
    evaluateAppDesc: "Share your rating and feedback or new features",
    downloadAndroidTitle: "Android & Windows App 📱💻",
    downloadAndroidDesc: "Download our native APK for mobile or standalone borderless launcher Client for Windows PC.",
    voiceAlertTitle: "Pharmaceutical Voice Alerts 🎙️",
    voiceAlertDesc: "SauverPharm voice assistant reads expiration and stock alerts aloud in real time.",
    voiceAlertBtnOn: "Voice Alerts: Active 🔊",
    voiceAlertBtnOff: "Voice Alerts: Muted 🔇"
  },
};

export default function App() {
  const [language, setLanguage] = useState<"ar" | "fr" | "en">(() => {
    try {
      const saved = localStorage.getItem("sauverpharm_lang");
      if (saved === "ar" || saved === "fr" || saved === "en") return saved;
    } catch {}
    return "ar";
  });

  useEffect(() => {
    try {
      localStorage.setItem("sauverpharm_lang", language);
    } catch {}
    if (typeof document !== "undefined") {
      document.documentElement.lang = language;
      document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
    }
  }, [language]);

  const [appToast, setAppToast] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const showAppToast = (type: "success" | "error", text: string) => {
    setAppToast({ type, text });
    setTimeout(() => setAppToast(prev => (prev?.text === text ? null : prev)), 5000);
  };
  const [currentUser, setCurrentUser] = useState<User | null>(null);
  const [sessionToken, setSessionToken] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.removeItem("sauverpharm_user");
    } catch {}
  }, []);

  const [role, setRole] = useState<"pharmacist" | "consumer" | "admin">("consumer");
  const [prevRole, setPrevRole] = useState<"pharmacist" | "consumer" | "admin">("consumer");
  const [logoError, setLogoError] = useState(false);
  const [helpModalOpen, setHelpModalOpen] = useState(false);
  const [defaultHelpTab, setDefaultHelpTab] = useState<"about" | "guide" | "contact">("about");
  const [evaluationModalOpen, setEvaluationModalOpen] = useState(false);
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [deferredPrompt, setDeferredPrompt] = useState<any>(null);

  // Centralized session fields verified by server Bearer token
  const isAdminAuthenticated = Boolean(currentUser?.role === "admin" && sessionToken);
  const activeAdminName = isAdminAuthenticated && currentUser ? currentUser.name : "";
  const [authEmail, setAuthEmail] = useState("");
  const [authPassword, setAuthPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [authLoading, setAuthLoading] = useState(false);
  const [isSyncing, setIsSyncing] = useState(false);

  const authHeaders = (tokenOverride?: string | null): Record<string, string> => {
    const activeToken = tokenOverride !== undefined ? tokenOverride : sessionToken;
    const headers: Record<string, string> = { "Content-Type": "application/json" };
    if (activeToken) {
      headers.Authorization = `Bearer ${activeToken}`;
    }
    return headers;
  };

  const handleAuthSuccess = (user: User, token: string) => {
    setSessionToken(token || null);
    setCurrentUser(user);
    setRole(user.role);
    setPrevRole(user.role);
    fetchData(false, token || null);
  };

  const handleSignOut = () => {
    try {
      localStorage.removeItem("sauverpharm_user");
    } catch {}
    setSessionToken(null);
    setCurrentUser(null);
    setRole("consumer");
    setPrevRole("consumer");
    fetchData(false, null);
  };

  const handleAdminLoginSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError("");
    setAuthLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/auth/login"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: authEmail, password: authPassword }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (res.status >= 400 && res.status < 500) {
          setAuthError(`❌ ${data.error || "البريد الإلكتروني أو كلمة المرور غير مطابقة لبياناتنا المعتمدة."}`);
          return;
        }
        throw new Error(data.error || "خطأ غير معروف في الاتصال");
      }
      if (data.user && data.user.role === "admin" && data.token) {
        handleAuthSuccess(data.user, data.token);
        setAuthError("");
      } else if (data.user) {
        setAuthError("❌ الحساب مسجل بالمنصة ولكن ليس لديه رتبة ‘مشرف/إداري’ للوصول لقاعدة التحليلات الشاملة.");
      } else {
        setAuthError("❌ اسم المستخدم أو كلمة المرور غير مطابقة لبياناتنا المعتمدة.");
      }
    } catch (err: any) {
      console.warn("Admin authentication server unreachable:", err);
      setAuthError("❌ تعذر الاتصال بخادم التحقق حالياً. يرجى التأكد من اتصال الشبكة والمحاولة مجدداً.");
    } finally {
      setAuthLoading(false);
    }
  };

  const handleAdminLogout = () => {
    handleSignOut();
  };

  // Premium, clinical concentric ripple pulse state on logo interaction
  const [logoPulseAngle, setLogoPulseAngle] = useState(0);
  const [logoRipples, setLogoRipples] = useState<{ id: number; color: string }[]>([]);

  const handleLogoClick = () => {
    // 3D rotational spin angle increment
    setLogoPulseAngle(prev => prev + 360);

    // Generate dynamic concentric pulse rings mimicking a peaceful heartbeat/healing aura
    const now = Date.now();
    const rippleColors = [
      "rgba(16, 185, 129, 0.45)", // Emerald
      "rgba(20, 184, 166, 0.35)", // Teal
      "rgba(59, 130, 246, 0.25)"  // Blue
    ];
    
    setLogoRipples(rippleColors.map((color, i) => ({
      id: now + i,
      color
    })));

    // Self-cleaning timer
    setTimeout(() => {
      setLogoRipples([]);
    }, 1600);
  };

  const changeRole = (newRole: "pharmacist" | "consumer" | "admin") => {
    setPrevRole(role);
    setRole(newRole);
  };

  const getDirection = () => {
    const rolesOrder: ("pharmacist" | "consumer" | "admin")[] = ["pharmacist", "consumer", "admin"];
    const prevIdx = rolesOrder.indexOf(prevRole);
    const currIdx = rolesOrder.indexOf(role);
    return currIdx > prevIdx ? 1 : -1;
  };

  const customDir = getDirection();

  const slideVariants = {
    enter: (dir: number) => ({
      x: dir > 0 ? 120 : -120,
      opacity: 0,
    }),
    center: {
      x: 0,
      opacity: 1,
    },
    exit: (dir: number) => ({
      x: dir > 0 ? -120 : 120,
      opacity: 0,
    }),
  };
  
  // Data State
  const [medicines, setMedicines] = useState<Medicine[]>([]);
  const [sales, setSales] = useState<Sale[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [reservations, setReservations] = useState<Reservation[]>([]);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [pharmacies, setPharmacies] = useState<Pharmacy[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [stockMovements, setStockMovements] = useState<StockMovement[]>([]);
  const [storageCapabilities, setStorageCapabilities] = useState<StorageCapabilities | null>(null);
  const [loading, setLoading] = useState(true);
  const [dataError, setDataError] = useState<string>("");

  // Fetch state on mount with silent background updates when data is already active to prevent UI flickering/resets
  const fetchData = async (forceSpinner = false, tokenOverride?: string | null) => {
    const shouldShowSpinner = forceSpinner === true || medicines.length === 0;
    const activeToken = tokenOverride !== undefined ? tokenOverride : sessionToken;
    try {
      if (shouldShowSpinner) {
        setLoading(true);
      }
      setIsSyncing(true);
      setDataError("");

      let codesQuery = "";
      try {
        const savedCodes = JSON.parse(localStorage.getItem("sauverpharm_my_booking_codes") || "[]");
        if (Array.isArray(savedCodes) && savedCodes.length > 0) {
          codesQuery = `?codes=${encodeURIComponent(savedCodes.join(","))}`;
        }
      } catch {}

      const headers: Record<string, string> = {};
      if (activeToken) {
        headers.Authorization = `Bearer ${activeToken}`;
      }

      const res = await fetch(getApiUrl(`/api/data${codesQuery}`), { headers });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const data = await res.json().catch(() => ({}));
      
      const mappedMedicines = (data.medicines || []).map((med: any) => {
        if (med.imageUrl) {
          return { ...med, imageUrl: resolveAssetUrl(med.imageUrl) };
        }
        return med;
      });

      setMedicines(mappedMedicines);
      setSales(data.sales || []);
      setSuppliers(data.suppliers || []);
      setReservations(data.reservations || []);
      setAlerts(data.alerts || []);
      setPharmacies(data.pharmacies || []);
      setCoupons(data.coupons || []);
      setStockMovements(data.stockMovements || []);
      setStorageCapabilities(data.storageCapabilities || null);
    } catch (err) {
      console.warn("Error loading pharmacy database state", err);
      setDataError("تعذر تحميل أحدث بيانات المنصة من الخادم. يرجى المحاولة مرة أخرى.");
    } finally {
      setIsSyncing(false);
      if (shouldShowSpinner) {
        setLoading(false);
      }
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  useEffect(() => {
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e);
      console.log("capture beforeinstallprompt", e);
    };
    window.addEventListener("beforeinstallprompt", handleBeforeInstall);
    return () => {
      window.removeEventListener("beforeinstallprompt", handleBeforeInstall);
    };
  }, []);

  // System Notification State
  const [notificationStatus, setNotificationStatus] = useState<"granted" | "denied" | "default" | "unsupported" | string>(() => {
    try {
      if (typeof window === "undefined" || !("Notification" in window)) {
        return "unsupported";
      }
      return window.Notification.permission;
    } catch {
      return "unsupported";
    }
  });

  const requestNotificationPermission = async () => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setNotificationStatus("unsupported");
      return;
    }
    try {
      const permission = await window.Notification.requestPermission();
      setNotificationStatus(permission);
      if (permission === "granted") {
        new window.Notification(
          language === "ar" ? "نظام SauverPharm: تم تفعيل التنبيهات المكتبية 🔔" : language === "fr" ? "SauverPharm: Notifications activées 🔔" : "SauverPharm: Desktop Notifications Active 🔔",
          {
            body: language === "ar" 
              ? "ستتلقى تنبيهات فورية مباشرة على شاشة جهازك لكافة المستجدات، حجوزات المرضى وحالات الطوارئ المعتمدة." 
              : language === "fr"
                ? "Vous recevrez des alertes instantanées directement sur votre écran pour toutes les nouveautés."
                : "You will receive instant alerts directly on your monitor for updates and reservations.",
            icon: "/logo.png"
          }
        );
      }
    } catch (err) {
      console.warn("Error requesting system notification permissions", err);
    }
  };

  const notifiedIdsRef = useRef<Set<string>>(new Set());

  // Polling database state disabled to ensure complete stability of the user interface during search/reservations
  useEffect(() => {
    // Removed background polling timer to prevent unexpected UI jitter or resets during citizen action
  }, []);

  // Sync effect to trigger system-level desktop notifications on new alerts
  useEffect(() => {
    if (loading || !alerts.length) return;
    try {
      if (typeof window === "undefined" || !("Notification" in window) || window.Notification.permission !== "granted") return;
    } catch {
      return;
    }

    const unnotifiedAlerts = alerts.filter(a => !notifiedIdsRef.current.has(a.id));
    if (unnotifiedAlerts.length > 0) {
      if (notifiedIdsRef.current.size === 0) {
        // First load: just mark existing alerts as notified to prevent annoying initial boot spam,
        // but post one beautiful summary bulletin of active risks on computer
        unnotifiedAlerts.forEach(a => notifiedIdsRef.current.add(a.id));
        const criticalCount = alerts.filter(a => a.severity === "critical").length;
        if (criticalCount > 0) {
          try {
            new window.Notification(
              language === "ar" ? "SauverPharm: تنبيهات عاجلة نشطة ⚠️" : "SauverPharm: Pending System Risks ⚠️", 
              {
                body: language === "ar" 
                  ? `يوجد حالياً ${criticalCount} تنبيهات حرجة مسجلة بالنظام (تعدى تواريخ الصلاحية أو نقص مخزون حرج).` 
                  : `There are ${criticalCount} active critical supply risk warnings requiring pharmacist review.`,
                icon: "/logo.png"
              }
            );
          } catch {
            // Browser/iFrame restricts Notification constructor
          }
        }
      } else {
        // Live newly generated or polled alert: notify immediately!
        unnotifiedAlerts.slice(0, 3).forEach(a => {
          notifiedIdsRef.current.add(a.id);
          try {
            new window.Notification(a.title, {
              body: a.message,
              icon: "/logo.png"
            });
          } catch {
            // Ignore restricted Notification constructor
          }
        });
        unnotifiedAlerts.forEach(a => notifiedIdsRef.current.add(a.id));
      }
    }
  }, [alerts, loading, language]);

  // Sync effect to trigger system-level desktop notifications on new reservations
  useEffect(() => {
    if (loading || !reservations.length) return;
    try {
      if (typeof window === "undefined" || !("Notification" in window) || window.Notification.permission !== "granted") return;
    } catch {
      return;
    }

    const pendingReservations = reservations.filter(r => r.status === "pending" && !notifiedIdsRef.current.has(r.id));
    if (pendingReservations.length > 0) {
      if (notifiedIdsRef.current.size === 0) {
        pendingReservations.forEach(r => notifiedIdsRef.current.add(r.id));
      } else {
        pendingReservations.forEach(r => {
          notifiedIdsRef.current.add(r.id);
          try {
            new window.Notification(
              language === "ar" ? "طلب حجز دواء جديد 📥" : "Nouvelle Réservation REÇUE 📥", 
              {
                body: language === "ar" 
                  ? `حجز جديد من المريض ${r.consumerName} لدواء ${r.medicineName}، الاستلام بترميز: ${r.code}` 
                  : `Nouveau ticket pour ${r.medicineName} par ${r.consumerName}, Code: ${r.code}`,
                icon: "/logo.png"
              }
            );
          } catch {
            // Ignore restricted Notification constructor
          }
        });
      }
    }
  }, [reservations, loading, language]);

  // Modify medicine state (Add/Edit/Delete)
  const handleModifyMedicine = async (action: "add" | "edit" | "delete", med: Partial<Medicine>): Promise<boolean> => {
    try {
      const res = await fetch(getApiUrl("/api/medicine"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ action, medicine: med })
      });
      if (res.ok) {
        await fetchData(false);
        return true;
      } else {
        const data = await res.json().catch(() => ({}));
        showAppToast("error", `❌ تعذر تحديث الدواء: ${data.error || "خطأ في الخادم"}`);
        return false;
      }
    } catch (err) {
      console.warn("Error modifying medicine", err);
      showAppToast("error", "❌ تعذر الاتصال بالخادم لتحديث بيانات الدواء.");
      return false;
    }
  };

  // Register Sale
  const handleRegisterSale = async (medicineId: string, qty: number, discountAmount?: number, couponApplied?: string): Promise<boolean> => {
    try {
      const res = await fetch(getApiUrl("/api/sale"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ medicineId, quantity: qty, discountAmount, couponApplied })
      });
      if (res.ok) {
        await fetchData();
        return true;
      } else {
        const data = await res.json().catch(() => ({}));
        showAppToast("error", `❌ فشل في تسجيل البيع: ${data.error || "خطأ غير معروف"}`);
        return false;
      }
    } catch (err) {
      console.warn("Error calling register sale", err);
      showAppToast("error", "❌ تعذر الاتصال بالخادم لتسجيل البيع.");
      return false;
    }
  };

  // Modify Suppliers list
  const handleModifySupplier = async (action: "add" | "delete", supp: Partial<Supplier>) => {
    try {
      const res = await fetch(getApiUrl("/api/supplier"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ action, supplier: supp })
      });
      if (res.ok) {
        await fetchData();
      } else {
        const data = await res.json().catch(() => ({}));
        showAppToast("error", `❌ تعذر تحديث بيانات المورد: ${data.error || "خطأ في الخادم"}`);
      }
    } catch (err) {
      console.warn("Error modifying supplier", err);
      showAppToast("error", "❌ تعذر الاتصال بالخادم لتحديث الموردين.");
    }
  };

  // Update Reservation status
  const handleUpdateReservationStatus = async (id: string, status?: Reservation["status"], extraInfo?: Partial<Reservation>) => {
    try {
      const res = await fetch(getApiUrl("/api/reservation"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ 
          action: "updateStatus", 
          reservation: { 
            id, 
            status, 
            ...extraInfo 
          } 
        })
      });
      if (res.ok) {
        await fetchData();
      } else {
        const data = await res.json().catch(() => ({}));
        showAppToast("error", `❌ تعذر تحديث حالة الحجز: ${data.error || "خطأ في الخادم"}`);
      }
    } catch (err) {
      console.warn("Error updating reservation status", err);
      showAppToast("error", "❌ تعذر الاتصال بالخادم لتحديث الحجز.");
    }
  };

  // Create patient reservation
  const handleCreateReservation = async (reservation: Partial<Reservation>): Promise<ReservationCreateResponse | null> => {
    try {
      const res = await fetch(getApiUrl("/api/reservation"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ action: "create", reservation })
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.reservation) {
        try {
          const prevCodes = JSON.parse(localStorage.getItem("sauverpharm_my_booking_codes") || "[]");
          const nextCodes = Array.from(new Set([data.reservation.code, ...(Array.isArray(prevCodes) ? prevCodes : [])])).slice(0, 20);
          localStorage.setItem("sauverpharm_my_booking_codes", JSON.stringify(nextCodes));
        } catch {}
        await fetchData();
        return {
          reservation: data.reservation,
          notification: data.notification
        };
      }
      if (data?.error) {
        showAppToast("error", `❌ ${data.error}`);
      }
    } catch (err) {
      console.warn("Error creating reservation", err);
    }
    return null;
  };

  const handleCreatePharmacy = async (pharm: Partial<Pharmacy>) => {
    try {
      const res = await fetch(getApiUrl("/api/pharmacy"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(pharm)
      });
      if (res.ok) {
        await fetchData();
        showAppToast("success", "✅ تم تسجيل الصيدلية الجديدة بنجاح في شبكة ولاية الطارف.");
      } else {
        const errData = await res.json().catch(() => ({}));
        showAppToast("error", `❌ فشل في إضافة الصيدلية: ${errData.error || "خطأ غير معروف"}`);
      }
    } catch (err) {
      console.warn("Error creating pharmacy", err);
      showAppToast("error", "❌ تعذر الاتصال بالخادم أثناء إضافة الصيدلية.");
    }
  };

  const handleRecordStockMovement = async (payload: {
    medicineId: string;
    type: StockMovementType;
    quantity: number;
    batchNumber?: string;
    expiryDate?: string;
    supplierName?: string;
    reason?: string;
  }): Promise<boolean> => {
    try {
      const res = await fetch(getApiUrl("/api/stock-movements"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await fetchData();
        showAppToast("success", "✅ تم تسجيل حركة المخزون وتحديث رصيد الدفعات بنجاح.");
        return true;
      }
      showAppToast("error", `❌ ${data.error || "تعذر تسجيل حركة المخزون."}`);
      return false;
    } catch (err) {
      console.warn("Error recording stock movement", err);
      showAppToast("error", "❌ تعذر الاتصال بالخادم لتسجيل حركة المخزون.");
      return false;
    }
  };

  const handleTogglePharmacyDuty = async (pharmacyId: string, isOnDuty?: boolean, dutySchedule?: string): Promise<boolean> => {
    try {
      const res = await fetch(getApiUrl("/api/pharmacy"), {
        method: "POST",
        headers: authHeaders(),
        body: JSON.stringify({ action: "toggleDuty", id: pharmacyId, isOnDuty, dutySchedule }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.success) {
        await fetchData();
        showAppToast("success", "✅ تم تحديث جدول المناوبة الليلية للصيدلية.");
        return true;
      }
      showAppToast("error", `❌ ${data.error || "تعذر تحديث جدول المناوبة."}`);
      return false;
    } catch (err) {
      console.warn("Error toggling pharmacy duty", err);
      showAppToast("error", "❌ تعذر الاتصال بالخادم لتحديث جدول المناوبة.");
      return false;
    }
  };

  const renderWorkspaceContent = () => {
    if (!currentUser) {
      return (
        <div className="w-full relative min-h-[600px] flex items-center justify-center rounded-3xl overflow-hidden p-2 sm:p-6 shadow-inner border border-emerald-100/30">
          {/* Stunning Blurred Pharmacy Background Image */}
          <div className="absolute inset-0 z-0 overflow-hidden pointer-events-none select-none">
            <img 
              src={pharmacyBg} 
              alt="Pharmacy Background" 
              className="w-full h-full object-cover filter blur-[5px] brightness-[0.85] scale-105"
              referrerPolicy="no-referrer"
            />
            {/* Soft dark-green professional overlay */}
            <div className="absolute inset-0 bg-gradient-to-tr from-emerald-950/20 via-[#0D382B]/10 to-transparent" />
          </div>
          
          <div className="relative z-10 w-full">
            <AuthPortal 
              language={language}
              initialRole={role}
              onAuthSuccess={handleAuthSuccess}
            />
          </div>
        </div>
      );
    }
    
    if (loading) {
      return (
        <div className="flex flex-col items-center justify-center py-20 space-y-4">
          <div className="w-12 h-12 border-4 border-emerald-600 border-t-transparent rounded-full animate-spin" />
          <p className="text-xs font-bold text-slate-500">{translations[language].loadingText}</p>
        </div>
      );
    }

    if (role === "pharmacist") {
      return (
        <div className="w-full">
          <PharmacistDashboard 
            medicines={medicines}
            sales={sales}
            suppliers={suppliers}
            reservations={reservations}
            alerts={alerts}
            coupons={coupons}
            pharmacies={pharmacies}
            stockMovements={stockMovements}
            storageCapabilities={storageCapabilities}
            authToken={sessionToken}
            onRefresh={() => fetchData(false)}
            onModifyMedicine={handleModifyMedicine}
            onRegisterSale={handleRegisterSale}
            onModifySupplier={handleModifySupplier}
            onUpdateReservation={handleUpdateReservationStatus}
            onRecordStockMovement={handleRecordStockMovement}
            onTogglePharmacyDuty={handleTogglePharmacyDuty}
            language={language}
          />
        </div>
      );
    }

    if (role === "admin") {
      return (
        <div className={isAdminAuthenticated ? "w-full" : "w-full max-w-lg mx-auto py-4"}>
          {!isAdminAuthenticated ? (
            <div className="bg-white rounded-3xl border border-emerald-100 shadow-xl overflow-hidden relative">
              {/* Glowing back auror */}
              <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600"></div>
              
              <div className="p-8 space-y-6">
                <div className="text-center space-y-2.5">
                  <div className="w-16 h-16 bg-emerald-50 rounded-2xl flex items-center justify-center mx-auto border border-emerald-200/50 shadow-xs relative">
                    <Lock className="w-7 h-7 text-emerald-600" />
                    <div className="absolute -top-1 -right-1 w-3.5 h-3.5 bg-amber-500 rounded-full border-2 border-white flex items-center justify-center">
                      <span className="text-[7px] text-white font-black font-sans">!</span>
                    </div>
                  </div>
                  <h3 className="text-lg font-black text-emerald-950">بوابة الأمن الرقابي للولاية</h3>
                  <p className="text-xs text-slate-500 leading-relaxed max-w-sm mx-auto">
                    يرجى إثبات ملكية المنصة للمؤَسِّسَيْن <span className="font-bold text-emerald-700">دنين أحمد</span> و <span className="font-bold text-emerald-700 font-sans">ساكر يعقوب</span> للوصول لقاعدة التحليلات الشاملة والأعضاء وإدارة الصيدليات.
                  </p>
                </div>

                {/* Quick Founder Email Selectors (Password entered securely by founder) */}
                <div className="bg-emerald-50/55 border border-emerald-100/75 p-3.5 rounded-2xl space-y-2">
                  <span className="text-[10px] text-emerald-800 font-bold block text-right">اختر حساب المؤسس ثم أدخل كلمة المرور المعتمدة:</span>
                  <div className="flex flex-wrap gap-2 justify-end">
                    <button
                      type="button"
                      onClick={() => {
                        setAuthEmail("denine@sauverpharm.dz");
                        setAuthError("");
                      }}
                      className="text-[10.5px] px-3 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-100 hover:border-emerald-300 rounded-lg font-bold transition-all duration-200 flex items-center gap-1 cursor-pointer"
                    >
                      <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
                      <span>الحساب ①: دنين أحمد</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setAuthEmail("saker@sauverpharm.dz");
                        setAuthError("");
                      }}
                      className="text-[10.5px] px-3 py-1.5 bg-white hover:bg-emerald-50 text-emerald-800 border border-emerald-100 hover:border-emerald-300 rounded-lg font-bold transition-all duration-200 flex items-center gap-1 cursor-pointer"
                    >
                      <span className="w-2 h-2 bg-teal-500 rounded-full"></span>
                      <span>الحساب ②: ساكر يعقوب</span>
                    </button>
                  </div>
                </div>

                <form onSubmit={handleAdminLoginSubmit} className="space-y-4 text-right">
                  {authError && (
                    <div className="p-3 bg-red-50 border border-red-200 text-red-700 text-xs rounded-xl font-bold leading-relaxed text-right">
                      {authError}
                    </div>
                  )}

                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-black text-slate-700 block text-right">عنوان البريد الإلكتروني للمالك:</label>
                    <div className="relative">
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                        <Mail className="w-4 h-4" />
                      </span>
                      <input
                        type="email"
                        required
                        placeholder="username@sauverpharm.dz"
                        value={authEmail}
                        onChange={(e) => setAuthEmail(e.target.value)}
                        className="w-full text-right pr-10 pl-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all text-slate-800"
                      />
                    </div>
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-black text-[#0D382B] block text-right">كلمة المرور الخاصة:</label>
                    <div className="relative">
                      <span className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400">
                        <Key className="w-4 h-4" />
                      </span>
                      <button
                        type="button"
                        onClick={() => setShowPassword(!showPassword)}
                        className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-emerald-600 transition-colors"
                      >
                        {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                      </button>
                      <input
                        type={showPassword ? "text" : "password"}
                        required
                        placeholder="••••••••"
                        value={authPassword}
                        onChange={(e) => setAuthPassword(e.target.value)}
                        className="w-full pr-10 pl-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all text-slate-800 text-right"
                        dir="ltr"
                      />
                    </div>
                  </div>

                  <div className="pt-2 flex gap-3 text-right">
                    <button
                      type="button"
                      onClick={() => changeRole("consumer")}
                      className="flex-1 py-3 text-xs font-bold bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl cursor-pointer transition-colors text-center"
                    >
                      تراجع للخارج
                    </button>
                    
                    <button
                      type="submit"
                      disabled={authLoading}
                      className="flex-1 py-3 text-xs font-black bg-gradient-to-r from-emerald-600 to-emerald-700 hover:from-emerald-700 hover:to-emerald-800 text-white rounded-xl cursor-pointer shadow-md select-none transition-all flex items-center justify-center gap-1.5 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      {authLoading ? (
                        <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      ) : (
                        <ShieldCheck className="w-4 h-4" />
                      )}
                      <span>{authLoading ? "جاري التحقق الرقمي..." : "تأكيد الهوية الرقمية 🔒"}</span>
                    </button>
                  </div>
                </form>
              </div>

              <div className="bg-slate-50/80 border-t border-slate-100 px-8 py-3.5 text-center flex items-center justify-center gap-2">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
                <span className="text-[10px] text-slate-400 font-mono font-bold uppercase tracking-wider">
                  SauverPharm AES-256 Owner Gate Protection
                </span>
              </div>
            </div>
          ) : (
            <div className="space-y-4">
              {/* Founder Success Authentication Banner */}
              <div className="bg-gradient-to-r from-emerald-50/50 via-teal-50/50 to-emerald-50/50 border border-emerald-200/60 p-4 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 bg-emerald-600 text-white rounded-xl flex items-center justify-center font-black text-lg">
                    🛡️
                  </div>
                  <div>
                    <p className="text-xs font-black text-emerald-950">تم إثبات هويتك كمؤسس: {activeAdminName}</p>
                    <p className="text-[10px] text-emerald-700 font-medium">جلسة الإدارة العليا نشطة حالياً وتحت حماية التشفير الثنائي 🇩🇿</p>
                  </div>
                </div>
                <button
                  onClick={handleAdminLogout}
                  className="px-3.5 py-1.5 bg-red-500/10 hover:bg-red-600 text-red-600 hover:text-white rounded-xl text-[10px] font-black border border-red-200 flex items-center gap-1 cursor-pointer transition-colors group"
                >
                  <LogOut className="w-3.5 h-3.5 text-red-500 group-hover:text-white" />
                  <span>قفل وإنهاء الجلسة الآمنة</span>
                </button>
              </div>

              <AdminDashboard 
                medicines={medicines}
                sales={sales}
                suppliers={suppliers}
                reservations={reservations}
                alerts={alerts}
                pharmacies={pharmacies}
                coupons={coupons}
                stockMovements={stockMovements}
                storageCapabilities={storageCapabilities}
                authToken={sessionToken}
                onRefresh={() => fetchData(false)}
                onModifyMedicine={handleModifyMedicine}
                onAddPharmacy={handleCreatePharmacy}
                onTogglePharmacyDuty={handleTogglePharmacyDuty}
                language={language}
              />
            </div>
          )}
        </div>
      );
    }

    return (
      <div className="w-full">
        <ConsumerPortal 
          medicines={medicines}
          pharmacies={pharmacies}
          reservations={reservations}
          onCreateReservation={handleCreateReservation}
          onUpdateReservation={handleUpdateReservationStatus}
          onRefresh={() => fetchData(false)}
          language={language}
        />
      </div>
    );
  };

  return (
    <MotionConfig reducedMotion="always">
      <div className="min-h-screen bg-slate-50 text-slate-900 font-sans antialiased flex flex-col relative pt-1.5 overflow-x-hidden" dir={language === "ar" ? "rtl" : "ltr"}>
      
      {/* Algerian Sovereign Digital Pilot Portal Ribbon */}
      <div className="fixed top-0 inset-x-0 h-1.5 z-50 flex shadow-sm">
        <div className="flex-1 bg-[#006633]" />
        <div className="w-[10%] bg-white flex items-center justify-center relative shadow-inner">
          <div className="absolute inset-0 flex items-center justify-center text-[7px] text-[#d21034] font-black pointer-events-none scale-125">☪☆</div>
        </div>
        <div className="flex-1 bg-[#d21034]" />
      </div>

      {/* Global In-App Toast Banner */}
      {appToast && (
        <div
          className={`fixed top-4 left-4 right-4 md:left-auto md:max-w-md p-3.5 rounded-2xl shadow-xl z-50 border flex items-center justify-between gap-3 text-xs font-bold ${
            appToast.type === "success"
              ? "bg-emerald-50 border-emerald-300 text-emerald-900"
              : "bg-rose-50 border-rose-300 text-rose-900"
          }`}
        >
          <span>{appToast.text}</span>
          <button
            type="button"
            onClick={() => setAppToast(null)}
            className="text-slate-400 hover:text-slate-700 font-black px-1.5 cursor-pointer"
          >
            ✕
          </button>
        </div>
      )}
      
      {/* Dynamic Ambient Background Watermark Animation */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 flex items-center justify-center">
        <div className="absolute top-[20%] left-[10%] w-[450px] h-[450px] bg-gradient-to-tr from-emerald-100/15 via-teal-100/10 to-transparent rounded-full blur-3xl"></div>
        <div className="absolute bottom-[20%] right-[5%] w-[550px] h-[550px] bg-gradient-to-bl from-teal-50/20 via-emerald-100/10 to-transparent rounded-full blur-3xl" style={{ animationDelay: '3s' }}></div>
        
        {/* Floating Rotating Brand Watermark */}
        <div className="absolute right-[-150px] top-[10%] opacity-25 select-none pointer-events-none">
          <div className="relative w-[500px] h-[500px] flex items-center justify-center">
            {/* Spinning decorative geometric dashboard rings */}
            <div className="absolute inset-0 rounded-full border border-emerald-600/20 border-dashed"></div>
            <div className="absolute inset-16 rounded-full border border-teal-500/10" style={{ animationDirection: 'reverse', animationDuration: '40s' }}></div>
            {!logoError ? (
              <img 
                src="/logo.png" 
                alt="SauverPharm Logo BG" 
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-96 h-96 object-cover rounded-full mix-blend-multiply filter contrast-125 brightness-95 opacity-90 shadow-2xl border-4 border-emerald-500/20"
              />
            ) : (
              <span className="text-9xl">💊</span>
            )}
          </div>
        </div>
      </div>

      {/* Premium Horizontal Top Navigation Bar — Requested by User */}
      <header className="bg-white/95 backdrop-blur-md border-b border-emerald-100 shadow-xs px-4 md:px-6 py-2.5 flex flex-col md:flex-row items-center justify-between gap-4 relative z-40" dir={language === "ar" ? "rtl" : "ltr"}>
        {/* Brand identity & mobile drawer toggle */}
        <div className="flex items-center justify-between w-full md:w-auto gap-3 select-none">
          <div className="flex items-center gap-3">
          <div
            onClick={handleLogoClick}
            className="relative cursor-pointer w-10 h-10 shrink-0"
            title="انقر لتفعيل نبضة الشفاء والمدد الدوائي!"
          >
            {/* Animated concentric ripples expanding from behind the logo */}
            <AnimatePresence>
              {logoRipples.map((rip) => (
                <div
                  key={rip.id}
                  style={{ border: `2.5px solid ${rip.color}` }}
                  className="absolute inset-0 rounded-full pointer-events-none z-0"
                />
              ))}
            </AnimatePresence>
            {!logoError ? (
              <img 
                src="/logo.png" 
                alt="SauverPharm Logo" 
                referrerPolicy="no-referrer"
                onError={() => setLogoError(true)}
                className="w-full h-full object-cover rounded-full relative bg-white p-1 shadow-xs border-2 border-emerald-600"
              />
            ) : (
              <div className="w-full h-full bg-emerald-600 rounded-full relative flex items-center justify-center font-black text-white text-xl">💊</div>
            )}
          </div>
          <div className={`${language === "ar" ? "text-right" : "text-left"} space-y-0.5`}>
            <h1 className="text-sm md:text-base font-black tracking-wider text-emerald-950 font-sans leading-none">SAUVERPHARM</h1>
            <div className="flex items-center gap-1.5 mt-0.5">
              <span className="text-[10px] text-emerald-800 font-mono bg-emerald-50 px-2 py-0.5 rounded-md border border-emerald-200 font-bold tabular-nums">v2.4 • Engine v2.1</span>
              <span className="hidden md:inline-block text-[10px] bg-slate-100 text-slate-700 font-bold px-1.5 py-0.5 rounded-md">
                {language === "ar" ? "النظام الوطني النموذجي" : language === "fr" ? "Système Pilote National" : "National Pilot System"}
              </span>
            </div>
          </div>
          </div>

          <button
            type="button"
            onClick={() => setMobileSidebarOpen((v) => !v)}
            aria-label={language === "ar" ? "القائمة الجانبية والأدوات" : "Toggle menu"}
            className="lg:hidden p-2 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 text-slate-700 cursor-pointer"
          >
            {mobileSidebarOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>

        {/* Dynamic Space Selectors / Logged in User Badge */}
        {currentUser ? (
          <div className="flex items-center gap-3 bg-[#E8F3EE] px-4 py-1.5 rounded-2xl border border-emerald-200/50">
            <div className={`flex flex-col ${language === "ar" ? "items-start text-right" : "items-end text-left"}`}>
              <div className="flex items-center gap-1.5 font-black text-emerald-950 text-xs">
                <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                <span>{currentUser.name}</span>
              </div>
              <span className="text-[10px] text-[#0D382B] font-bold bg-white/60 px-2 py-0.5 rounded-md border border-emerald-100 mt-1">
                {currentUser.role === "admin" 
                  ? (language === "ar" ? "👑 الادمن معتمد" : "👑 Admin") 
                  : currentUser.role === "pharmacist" 
                    ? (language === "ar" ? `👨‍⚕️ الصيدلية (${currentUser.pharmacyName || "المنظومة"})` : `👨‍⚕️ Pharmacien`)
                    : (language === "ar" ? "📞 المريض وحجوزاته" : "📞 Citoyen")}
              </span>
            </div>
            <div className="w-[1px] h-8 bg-emerald-300"></div>
            <button
              onClick={handleSignOut}
              className="p-2 gap-1 px-3.5 bg-rose-50 hover:bg-rose-100 text-rose-700 hover:text-rose-800 border border-rose-200 rounded-xl text-xs font-black flex items-center shrink-0 cursor-pointer select-none transition-all"
              title={language === "ar" ? "تسجيل الخروج والإنهاء" : "Se déconnecter"}
            >
              <LogOut className="w-4 h-4" />
              <span className="hidden md:inline">{language === "ar" ? "خروج" : "Quitter"}</span>
            </button>
          </div>
        ) : (
          <div className="flex bg-[#E8F3EE]/80 p-1 rounded-2xl border border-emerald-200/50 shadow-xs max-w-full overflow-x-auto gap-1 items-center">
            <button
              onClick={() => changeRole("consumer")}
              className={`px-3 md:px-5 py-2 rounded-xl text-[11px] md:text-xs font-extrabold transition-all duration-300 flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap ${
                role === "consumer"
                  ? "bg-emerald-600 text-white shadow-xs font-black"
                  : "text-emerald-950/80 hover:bg-emerald-200/40 hover:text-emerald-950"
              }`}
            >
              <span>📞</span>
              <span>{translations[language].patientPortal}</span>
            </button>

            <button
              onClick={() => changeRole("pharmacist")}
              className={`px-3 md:px-5 py-2 rounded-xl text-[11px] md:text-xs font-extrabold transition-all duration-300 flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap ${
                role === "pharmacist"
                  ? "bg-emerald-600 text-white shadow-xs font-black"
                  : "text-emerald-950/80 hover:bg-emerald-200/40 hover:text-emerald-950"
              }`}
            >
              <span>👨‍⚕️</span>
              <span>{translations[language].pharmacistSpace}</span>
            </button>

            <button
              onClick={() => changeRole("admin")}
              className={`px-3 md:px-5 py-2 rounded-xl text-[11px] md:text-xs font-extrabold transition-all duration-300 flex items-center gap-1.5 cursor-pointer select-none whitespace-nowrap ${
                role === "admin"
                  ? "bg-emerald-600 text-white shadow-xs font-black"
                  : "text-emerald-950/80 hover:bg-emerald-200/40 hover:text-emerald-950"
              }`}
            >
              <span>👑</span>
              <span>
                {isAdminAuthenticated 
                  ? `${translations[language].adminOwnerName} (${activeAdminName.split(" ")[0]})` 
                  : translations[language].systemAdmin
                }
              </span>
              {isAdminAuthenticated ? (
                <span className="text-[8px] bg-emerald-900/40 text-emerald-100 px-1 py-0.5 rounded-md font-mono border border-emerald-400/20">🔒 {translations[language].secure}</span>
              ) : (
                <span className="text-[8px] bg-slate-300 text-slate-700 px-1 py-0.5 rounded-md">🔑 {translations[language].locked}</span>
              )}
            </button>
          </div>
        )}

        {/* Quick Language Switcher & Controls & Share Link */}
        <div className="flex items-center gap-2">
          {/* Public Share Button */}
          <button
            type="button"
            onClick={() => setShareModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-700 hover:to-teal-700 text-white rounded-xl text-[11px] font-black shadow-xs hover:shadow transition-all cursor-pointer select-none"
            title={language === "ar" ? "رابط المشاركة المتاح لجميع المستخدمين" : language === "fr" ? "Lien public pour tous les utilisateurs" : "Share public link"}
          >
            <Share2 className="w-3.5 h-3.5" />
            <span className="hidden sm:inline">
              {language === "ar" ? "مشاركة الرابط العام" : language === "fr" ? "Partager le lien" : "Share Public Link"}
            </span>
          </button>

          <div className="flex bg-slate-100/80 p-0.5 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setLanguage("ar")}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                language === "ar" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              العربية
            </button>
            <button
              type="button"
              onClick={() => setLanguage("fr")}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                language === "fr" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              Français
            </button>
            <button
              type="button"
              onClick={() => setLanguage("en")}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black transition-all cursor-pointer ${
                language === "en" ? "bg-white text-emerald-700 shadow-xs" : "text-slate-600 hover:text-slate-900"
              }`}
            >
              English
            </button>
          </div>

          <button
            type="button"
            onClick={() => window.location.reload()}
            title={language === "ar" ? "تحديث أحدث نسخة" : "Refresh"}
            className="hidden sm:flex items-center gap-1 text-[10px] text-emerald-700 font-bold bg-emerald-50 hover:bg-emerald-100 px-2.5 rounded-lg border border-emerald-200 py-1 cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3 h-3" />
            <span>{language === "ar" ? "تحديث" : "Actualiser"}</span>
          </button>

          <div className="hidden lg:flex items-center gap-1.5 text-[10px] text-slate-600 font-bold bg-slate-50 px-2 rounded-lg border border-slate-200 py-1 font-sans">
            <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
            <span>{translations[language].statusConnected}</span>
          </div>
        </div>
      </header>

      {/* Outer row wrapping sidebar & content horizontally below top bars */}
      <div className="flex-1 flex flex-col lg:flex-row relative z-10 w-full overflow-x-clip">

        {/* Sidebar Navigation - Collapsible on mobile, persistent on desktop */}
        <aside className={`${mobileSidebarOpen ? "flex" : "hidden lg:flex"} w-full lg:w-64 bg-white text-slate-800 flex-col shrink-0 relative z-10 border-b lg:border-b-0 ${language === "ar" ? "lg:border-l border-slate-200" : "lg:border-r border-slate-200"}`}>
          <div className="p-6 flex flex-col items-center text-center gap-3 border-b border-emerald-200/60 bg-emerald-100/30 relative overflow-hidden">
          {/* Animated dynamic pharmaceutical & medical background behind logo */}
          <div className="absolute inset-0 pointer-events-none overflow-hidden z-0 select-none">
            {/* Pulsating medical green/teal aura glowing flares */}
            <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-gradient-to-tr from-emerald-500/15 via-teal-400/10 to-transparent rounded-full blur-xl animate-pulse" style={{ animationDuration: "6s" }}></div>
            <div className="absolute top-2 left-6 w-16 h-16 bg-emerald-500/5 rounded-full blur-md"></div>
            
            {/* Static clean professional therapeutic feel */}
            <div className="absolute inset-0 bg-gradient-to-tr from-emerald-100/10 via-teal-100/5 to-transparent rounded-full" />
          </div>

          {/* Main Logo with static elegant design */}
          <div className="relative shrink-0 select-none w-32 h-32 flex items-center justify-center">
            {/* Main Interactive Logo Circle */}
            <div
              onClick={handleLogoClick}
              className="relative cursor-pointer group z-10 w-full h-full"
              title="انقر لتلقي تأكيد فوري! 🇩🇿✨"
            >
              <div className="absolute -inset-1.5 bg-gradient-to-tr from-emerald-400 via-teal-300 to-emerald-400 rounded-full blur-xs opacity-40"></div>
              {!logoError ? (
                <img 
                  src="/logo.png" 
                  alt="SauverPharm Logo" 
                  referrerPolicy="no-referrer"
                  onError={() => setLogoError(true)}
                  className="w-full h-full object-cover rounded-full relative bg-white p-1.5 shadow-md border-3 border-emerald-500/80"
                />
              ) : (
                <div className="w-full h-full bg-gradient-to-tr from-emerald-500 to-teal-500 rounded-full relative flex items-center justify-center font-black text-white text-5xl shadow-lg border-3 border-emerald-400">💊</div>
              )}
            </div>
          </div>

          <div className="relative z-10 space-y-1">
            <h1 className="text-xl font-black tracking-wider text-emerald-950 font-sans">SauverPharm</h1>
            <p className="text-[10px] text-emerald-800 font-mono uppercase tracking-widest bg-emerald-50 px-3.5 py-1 rounded-full border border-emerald-200/70">SauverPharm v2.4.0 • Engine v2.1</p>
          </div>

          {/* Interactive attraction prompt */}
          <div className="relative z-10 w-full text-center">
            <p className="text-[9px] text-emerald-800/65 font-black tracking-wide">
              نظام وطني فوري وآمن لخدمتكم 💚
            </p>
          </div>
        </div>
        
        <div className="p-3.5 space-y-3">
          {/* Essential Compact Navigation Links */}
          <div className="space-y-1">
            <p className={`text-[10px] text-emerald-800/80 font-bold uppercase tracking-wider mb-1.5 ${language === "ar" ? "text-right" : "text-left"}`}>
              {translations[language].userTypeAndControl}
            </p>

            <button
              type="button"
              onClick={() => { changeRole("consumer"); setMobileSidebarOpen(false); }}
              className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-between cursor-pointer ${
                role === "consumer"
                  ? "bg-emerald-600 text-white shadow-xs font-black"
                  : "bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-950 border border-slate-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <span>📞</span>
                <span>{translations[language].patientPortal}</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => { changeRole("pharmacist"); setMobileSidebarOpen(false); }}
              className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-between cursor-pointer ${
                role === "pharmacist"
                  ? "bg-emerald-600 text-white shadow-xs font-black"
                  : "bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-950 border border-slate-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <span>👨‍⚕️</span>
                <span>{translations[language].pharmacistSpace}</span>
              </div>
            </button>

            <button
              type="button"
              onClick={() => { changeRole("admin"); setMobileSidebarOpen(false); }}
              className={`w-full py-2 px-3 rounded-xl text-xs font-bold transition-all duration-200 flex items-center justify-between cursor-pointer ${
                role === "admin"
                  ? "bg-emerald-600 text-white shadow-xs font-black"
                  : "bg-slate-50 hover:bg-emerald-50 text-slate-700 hover:text-emerald-950 border border-slate-200"
              }`}
            >
              <div className="flex items-center gap-2">
                <span>👑</span>
                <span>{translations[language].systemAdmin}</span>
              </div>
            </button>
          </div>

          {/* Compact Quick Utilities */}
          <div className="pt-1 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setShareModalOpen(true)}
              className="py-2 px-2.5 rounded-xl bg-white hover:bg-emerald-50 border border-emerald-200/80 text-emerald-800 text-[10.5px] font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-all"
              title={language === "ar" ? "رابط المشاركة العام" : "Lien public"}
            >
              <Share2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
              <span>{language === "ar" ? "مشاركة الرابط" : "Partager"}</span>
            </button>

            <button
              type="button"
              onClick={() => setEvaluationModalOpen(true)}
              className="py-2 px-2.5 rounded-xl bg-white hover:bg-amber-50 border border-amber-200/80 text-amber-900 text-[10.5px] font-bold flex items-center justify-center gap-1.5 shadow-xs cursor-pointer transition-all"
              title={language === "ar" ? "تقييم المنصة" : "Évaluer"}
            >
              <Star className="w-3.5 h-3.5 text-amber-500 fill-amber-500 shrink-0" />
              <span>{language === "ar" ? "تقييم التطبيق" : "Évaluer"}</span>
            </button>
          </div>

          {/* Desktop Notifications Integration Block - Compact */}
          <div className="p-2.5 rounded-xl bg-white border border-emerald-100/90 shadow-xs space-y-1.5">
            <div className={`flex items-center justify-between gap-1.5 ${language === "ar" ? "flex-row-reverse" : "flex-row"}`}>
              <div className="flex items-center gap-1.5">
                <Bell className="w-3.5 h-3.5 text-emerald-600" />
                <span className="text-[10.5px] text-emerald-950 font-bold">
                  {translations[language].notificationTitle}
                </span>
              </div>
              {notificationStatus === "granted" && (
                <span className="w-2 h-2 rounded-full bg-emerald-500" title="نشط" />
              )}
            </div>

            <button
              type="button"
              onClick={requestNotificationPermission}
              disabled={notificationStatus === "granted" || notificationStatus === "unsupported"}
              className={`w-full py-1 px-2 rounded-lg text-[10px] font-bold transition-all duration-200 cursor-pointer ${
                notificationStatus === "granted"
                  ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                  : notificationStatus === "denied"
                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                    : notificationStatus === "unsupported"
                      ? "bg-slate-100 text-slate-500 border border-slate-200"
                      : "bg-emerald-600 hover:bg-emerald-700 text-white"
              }`}
            >
              {notificationStatus === "granted"
                ? translations[language].notificationBtnGranted
                : notificationStatus === "denied"
                  ? translations[language].notificationBtnDenied
                  : notificationStatus === "unsupported"
                    ? translations[language].notificationUnsupported
                    : translations[language].notificationBtnGrant}
            </button>
          </div>
        </div>

        {/* Dedicated Support & User Guide Row */}
        <div className="px-4 py-2 border-t border-emerald-200/50 space-y-2.5">
          <p className={`text-[10px] text-emerald-800/80 font-bold uppercase tracking-wider ${language === "ar" ? "text-right" : "text-left"}`}>
            {translations[language].toolsAndSupport}
          </p>
          <div className="grid grid-cols-3 gap-2">
            <button
              onClick={() => {
                setDefaultHelpTab("guide");
                setHelpModalOpen(true);
              }}
              className="flex flex-col items-center justify-center py-2.5 px-1.5 rounded-xl bg-white border border-emerald-200/60 hover:border-emerald-500 hover:bg-emerald-50/10 text-slate-800 shadow-xs cursor-pointer text-center duration-200 shrink-0"
            >
              <BookOpen className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-[10px] font-black tracking-wide text-slate-700">{translations[language].userGuide}</span>
            </button>
            <button
              onClick={() => {
                setDefaultHelpTab("about");
                setHelpModalOpen(true);
              }}
              className="flex flex-col items-center justify-center py-2.5 px-1.5 rounded-xl bg-white border border-emerald-200/60 hover:border-emerald-500 hover:bg-emerald-50/10 text-slate-800 shadow-xs cursor-pointer text-center duration-200 shrink-0"
            >
              <Award className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-[10px] font-black tracking-wide text-slate-700">
                {translations[language].aboutUs}
              </span>
            </button>
            <button
              onClick={() => {
                setDefaultHelpTab("contact");
                setHelpModalOpen(true);
              }}
              className="flex flex-col items-center justify-center py-2.5 px-1.5 rounded-xl bg-white border border-[#10B981] hover:border-emerald-500 hover:bg-emerald-50/10 text-slate-800 shadow-xs cursor-pointer text-center duration-200 shrink-0"
            >
              <HelpCircle className="w-4 h-4 text-emerald-600 mb-1" />
              <span className="text-[10px] font-black tracking-wide text-slate-700">{translations[language].contactUs}</span>
            </button>
          </div>
        </div>

        <div className="flex-1 px-4 py-2 hidden lg:block border-t border-emerald-200/50 pt-4">
          <p className={`text-[10px] text-emerald-800/80 font-bold uppercase tracking-wider mb-2 ${language === "ar" ? "text-right" : "text-left"}`}>
            {translations[language].supplyStats}
          </p>
          <div className="space-y-2 text-xs text-emerald-950/90">
            <div className={`flex justify-between items-center py-1 border-b border-emerald-200/40 ${language === "ar" ? "flex-row" : "flex-row-reverse"}`}>
              <span>{translations[language].registeredMeds}</span>
              <span className="font-mono font-bold text-emerald-900">{medicines.length}</span>
            </div>
            <div className={`flex justify-between items-center py-1 border-b border-emerald-200/40 ${language === "ar" ? "flex-row" : "flex-row-reverse"}`}>
              <span>{translations[language].activeBookings}</span>
              <span className="font-mono font-bold text-amber-700">{reservations.filter(r => r.status === "pending").length}</span>
            </div>
            <div className={`flex justify-between items-center py-1 ${language === "ar" ? "flex-row" : "flex-row-reverse"}`}>
              <span>{translations[language].emergencyAlerts}</span>
              <span className="font-mono font-bold text-red-600">{alerts.length}</span>
            </div>
          </div>
        </div>

        <div className="p-4 border-t border-emerald-200/50 mt-auto hidden lg:block">
          <div className={`flex items-center gap-3 p-2.5 rounded-xl bg-emerald-200/25 border border-emerald-200/50 ${language === "ar" ? "flex-row" : "flex-row-reverse text-left"}`}>
            <div className="w-8 h-8 rounded-full bg-emerald-700 flex items-center justify-center border border-white text-white font-bold text-xs shadow-xs">DZ</div>
            <div className="text-[10px] overflow-hidden">
              <p className="font-bold text-emerald-950 leading-tight">{translations[language].shiftPharmacistName}</p>
              <p className="text-emerald-700 font-mono mt-0.5">{translations[language].pharmacistTitle}</p>
            </div>
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main className="flex-1 flex flex-col min-w-0 relative z-10">
        {/* Top Header */}
        <header className={`bg-white border-b border-slate-200 py-4 px-6 flex flex-col sm:flex-row items-center justify-between gap-4 ${language === "ar" ? "text-right" : "text-left"}`}>
          <div>
            <h2 className="text-lg font-black text-slate-900">
              {role === "pharmacist" ? translations[language].dashboardTitle : role === "admin" ? translations[language].ownerTitle : translations[language].patientTitle}
            </h2>
            <p className="text-[11px] text-slate-500">{translations[language].subHeader}</p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => fetchData(false)}
              disabled={isSyncing}
              className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition-colors disabled:opacity-60"
              title={language === "ar" ? "تحديث البيانات الفوري" : language === "fr" ? "Actualiser les données" : "Sync live data"}
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isSyncing ? "animate-spin" : ""}`} />
              <span>{language === "ar" ? "تحديث" : language === "fr" ? "Actualiser" : "Sync"}</span>
            </button>
            <span className="px-2.5 py-1 bg-amber-50 text-amber-700 border border-amber-200 rounded text-[11px] font-bold">
              {medicines.filter(m => summarizeBatchAvailability(m).usableQuantity <= 5).length} {translations[language].needSupply}
            </span>
            <span className="px-2.5 py-1 bg-red-50 text-red-700 border border-red-200 rounded text-[11px] font-bold">
              {alerts.length} {translations[language].riskAlerts}
            </span>
            <div className="w-[1px] h-6 bg-slate-200 mx-1 hidden sm:block"></div>
            <div className="flex items-center gap-1.5 text-xs text-slate-600 font-bold">
              <span className="w-2 h-2 bg-emerald-500 rounded-full"></span>
              <span>{translations[language].statusConnected}</span>
            </div>
          </div>
        </header>

        {/* Dashboard Content */}
        <div className="flex-1 p-4 md:p-6 space-y-6 overflow-x-hidden">
          {dataError && (
            <div className="bg-amber-50 border border-amber-200 text-amber-900 px-4 py-3 rounded-2xl flex flex-wrap items-center justify-between gap-3 text-xs font-bold">
              <span>⚠️ {dataError}</span>
              <button
                type="button"
                onClick={() => fetchData(true)}
                className="px-3 py-1.5 bg-amber-600 hover:bg-amber-700 text-white rounded-xl text-[11px] font-black flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>إعادة المحاولة</span>
              </button>
            </div>
          )}
          {renderWorkspaceContent()}
        </div>

        {/* Bottom Action Bar / Footer */}
        <footer className="bg-emerald-800 text-white py-3.5 px-6 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs mt-auto">
          <div className="flex items-center gap-2 text-[10px] font-mono tracking-wider opacity-90">
            <span>© 2026 SauverPharm</span>
            <span>|</span>
            <span>{translations[language].nationalSystem}</span>
          </div>
          <div className="flex gap-4 text-[11px] font-bold text-emerald-100 flex-wrap justify-center sm:justify-start">
            <span 
              onClick={() => { setDefaultHelpTab("guide"); setHelpModalOpen(true); }}
              className="hover:text-white cursor-pointer hover:underline transition-colors"
            >
              {language === "ar" ? "تعليمات التشغيل" : language === "fr" ? "Guide d'utilisation" : "User Guide"}
            </span>
            <span>•</span>
            <span 
              onClick={() => { setDefaultHelpTab("about"); setHelpModalOpen(true); }}
              className="hover:text-white cursor-pointer hover:underline transition-colors text-amber-300 font-extrabold"
            >
              {language === "ar" ? "من نحن 🤔" : language === "fr" ? "À propos 🤔" : "About Us 🤔"}
            </span>
            <span>•</span>
            <span 
              onClick={() => { setDefaultHelpTab("contact"); setHelpModalOpen(true); }}
              className="hover:text-white cursor-pointer hover:underline transition-colors"
            >
              {language === "ar" ? "تواصل معنا والدعم الفني 📞" : language === "fr" ? "Contactez-nous 📞" : "Contact Us 📞"}
            </span>
          </div>
        </footer>
      </main>
    </div>

      {/* Help, Guide & Contact Portal Modal */}
      <HelpAndSupportModal 
        isOpen={helpModalOpen}
        onClose={() => setHelpModalOpen(false)}
        defaultTab={defaultHelpTab}
      />

      {/* Interactive Platform Evaluation System */}
      <AppEvaluationModal
        isOpen={evaluationModalOpen}
        onClose={() => setEvaluationModalOpen(false)}
        language={language}
      />

      {/* Public Share Modal for all users */}
      <ShareAppModal
        isOpen={shareModalOpen}
        onClose={() => setShareModalOpen(false)}
        language={language}
      />
    </div>
    </MotionConfig>
  );
}
