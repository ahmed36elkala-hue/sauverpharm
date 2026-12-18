import React, { useState, useEffect, useCallback } from "react";
import { 
  ShieldCheck, Award, Users, DollarSign, ToggleLeft, ToggleRight,
  TrendingUp, Plus, Trash2, Calendar, MapPin, ClipboardList, 
  Settings, Flame, Activity, CheckCircle, Ticket, Heart, AlertTriangle,
  SlidersHorizontal, Eye, EyeOff, ArrowUp, ArrowDown, ArrowLeft, ArrowRight,
  Mail, RefreshCw, Loader2, Download, Clock
} from "lucide-react";
import {
  Medicine,
  Sale,
  Supplier,
  Reservation,
  Alert,
  Pharmacy,
  CentralEmailNotification,
  Coupon,
  StockMovement,
  StorageCapabilities,
  PredictiveAnalyticsSummary,
} from "../types";
import { buildPredictiveAnalyticsSummary } from "../utils/predictiveAnalytics";
import {
  generateSyntheticPharmacyDataset,
  SYNTHETIC_DISCLAIMER_AR,
  SyntheticScenarioType,
} from "../utils/syntheticDataGenerator";
import { exportRegionalReportToCsv } from "../utils/inventoryExport";
import { summarizeBatchAvailability } from "../services/medicineDomain";
import { APP_TEXT } from "../utils/i18n";
import { getApiUrl } from "../utils/api";
import { motion, AnimatePresence } from "motion/react";

interface AdminDashboardProps {
  medicines: Medicine[];
  sales: Sale[];
  suppliers: Supplier[];
  reservations: Reservation[];
  alerts: Alert[];
  pharmacies: Pharmacy[];
  coupons?: Coupon[];
  stockMovements?: StockMovement[];
  storageCapabilities?: StorageCapabilities | null;
  authToken?: string | null;
  onRefresh: () => void;
  onModifyMedicine: (action: "add" | "edit" | "delete", med: Partial<Medicine>) => Promise<boolean | void>;
  onAddPharmacy: (pharm: Partial<Pharmacy>) => Promise<void>;
  onTogglePharmacyDuty?: (pharmacyId: string, isOnDuty: boolean, dutySchedule?: string) => Promise<boolean>;
  language?: "ar" | "fr" | "en";
}

const adminTranslations = {
  ar: {
    revenue: "الناتج المالي الصافي (الولاية)",
    revenueDelta: "+12.4% زيادة كفاءة توفير السيولة",
    discounts: "إجمالي الخصومات والمساعدات الاجتماعية",
    discountsDesc: "مساهمات الرعاية الاجتماعية والدعم للمرضى",
    inventory: "الأدوية النشطة بالمخازن",
    inventoryDesc: "أدوية منتهية أو بحاجة عزل فوري",
    reservations: "الحجوزات من قبل المواطنين",
    reservationsDesc: "حجوزات تم تسليمها بنجاح للمريض",
    currency: "دج",
    medCount: "أدوية",
    bookingCount: "حجز",
    ownerLabel: "مالك ومؤسس المنصة",
    coFounder: "Co-Founder & Owner 🇩🇿",
    
    // Customize panel
    custPanelTitle: "⚙️ لوحة تكييف واجهة الإدارة وحوكمة المنصة",
    custPanelDesc: "قم بتبديل وطلب لوحات البيانات والرسوم البيانية التفاعلية لحوكمة ولاية الطارف.",
    resetBtn: "إستعادة الوضع الافتراضي 🔄",
    statCardsCustHeader: "📊 ترتيب وإخفاء بطاقات الإحصائيات (الأرقام الكبرى)",
    tabSecCustHeader: "📑 ترتيب وإخفاء أقسام وتبويبات الإدارة",
    arrowTip: "اضغط على الأسهم للترتيب",
    hide: "إخفاء",
    show: "إظهار"
  },
  fr: {
    revenue: "Revenu Net Territorial (Wilaya)",
    revenueDelta: "+12.4% Efficacité de liquidité",
    discounts: "Total Réductions & Aides Sociales",
    discountsDesc: "Contributions d'assistance sociale & soutien aux patients",
    inventory: "Médicaments Actifs en Stock",
    inventoryDesc: "périmés ou nécessitant une isolation",
    reservations: "Réservations par les Citoyens",
    reservationsDesc: "réservations livrées avec succès au patient",
    currency: "DZD",
    medCount: "médicaments",
    bookingCount: "réservation(s)",
    ownerLabel: "Co-Fondateur & Propriétaire",
    coFounder: "Co-Founder & Owner 🇩🇿",
    
    custPanelTitle: "⚙️ Configuration de l'Interface d'Administration",
    custPanelDesc: "Modifiez l'agencement des éléments d'analyse territorial de la wilaya d'El Tarf.",
    resetBtn: "Réinitialiser aux paramètres d'origine 🔄",
    statCardsCustHeader: "📊 Trier & masquer les composants statistiques (Chiffres)",
    tabSecCustHeader: "📑 Trier & masquer les sections principales de l'admin",
    arrowTip: "Cliquez sur les flèches pour trier",
    hide: "Masquer",
    show: "Afficher"
  },
  en: {
    revenue: "Net Regional Revenue (Wilaya)",
    revenueDelta: "+12.4% Liquidity delivery optimization",
    discounts: "Total Discounts & Social Support",
    discountsDesc: "Social assistance contributions & support for patients",
    inventory: "Active Stock Medicines",
    inventoryDesc: "meds expired or requiring isolation",
    reservations: "Reservations by Citizens",
    reservationsDesc: "reservations successfully delivered to patient",
    currency: "DZD",
    medCount: "medicines",
    bookingCount: "reservation(s)",
    ownerLabel: "Co-Founder & Platform Owner",
    coFounder: "Co-Founder & Owner 🇩🇿",
    
    custPanelTitle: "⚙️ Administration Interface Layout Panel",
    custPanelDesc: "Change the layout and order of analytics and monitoring blocks for El Tarf state governance.",
    resetBtn: "Reset to Default Layout 🔄",
    statCardsCustHeader: "📊 Order & Hide Key Stats Cards (Metrics)",
    tabSecCustHeader: "📑 Order & Hide Platform Sections",
    arrowTip: "Click arrows to order",
    hide: "Hide",
    show: "Show"
  }
};

export default function AdminDashboard({
  medicines,
  sales,
  suppliers,
  reservations,
  alerts,
  pharmacies,
  coupons: propCoupons,
  stockMovements = [],
  storageCapabilities = null,
  authToken = null,
  onRefresh,
  onModifyMedicine,
  onAddPharmacy,
  onTogglePharmacyDuty,
  language = "ar",
}: AdminDashboardProps) {
  const dTrans = adminTranslations[language] || adminTranslations.ar;
  const i18n = APP_TEXT[language] || APP_TEXT.ar;
  const adminHeaders = useCallback((): Record<string, string> => {
    const h: Record<string, string> = { "Content-Type": "application/json" };
    if (authToken) h.Authorization = `Bearer ${authToken}`;
    return h;
  }, [authToken]);

  // Dynamic label getters for customized stats / layouts based on language 
  const getStatLabel = (id: string) => {
    const stats: Record<string, Record<string, string>> = {
      revenue: {
        ar: "الناتج المالي الصافي (الولاية)",
        fr: "Revenu Net Territorial (Wilaya)",
        en: "Net Regional Revenue (Wilaya)"
      },
      discounts: {
        ar: "إجمالي الخصومات والمساعدات الاجتماعية",
        fr: "Total Réductions & Aides Sociales",
        en: "Total Discounts & Social Support"
      },
      inventory: {
        ar: "الأدوية النشطة بالمخازن",
        fr: "Médicaments Actifs en Stock",
        en: "Active Stock Medicines"
      },
      reservations: {
        ar: "الحجوزات من قبل المواطنين",
        fr: "Réservations par les Citoyens",
        en: "Reservations by Citizens"
      }
    };
    return stats[id]?.[language] || stats[id]?.ar;
  };

  const getSectionLabel = (id: string) => {
    const sections: Record<string, Record<string, string>> = {
      sales_chart: {
        ar: "مخطط توزيع المبيعات بالبلديات",
        fr: "Distribution des ventes par commune",
        en: "Sales Distribution by Communes"
      },
      composition_chart: {
        ar: "مخطط تكوين مخزون الدواء الدائري",
        fr: "Composition circulaire du stock",
        en: "Circular Stock Composition Chart"
      },
      user_management: {
        ar: "إدارة الحسابات وصلاحيات المستخدمين",
        fr: "Gestion des comptes & permissions",
        en: "Account & Permission Management"
      },
      coupons_manager: {
        ar: "وحدة واجهة التحكم بالكوبونات",
        fr: "Gestionnaire de coupons de réduction",
        en: "Coupon Controller Dashboard"
      },
      pharmacies_network: {
        ar: "الشبكة الجغرافية لصيدليات الطارف",
        fr: "Réseau géographique des pharmacies",
        en: "Geo-Network of Pharmacists"
      },
      governance_log: {
        ar: "مراقب السجلات وحوكمة الأمان (Audit Logging)",
        fr: "Audit Log & Gouvernance de sécurité",
        en: "Audit Log & Security Governance"
      },
      email_notifications: {
        ar: "إشعارات البريد المركزي وإعادة المحاولة (SMTP)",
        fr: "Notifications Email & Réessais (SMTP)",
        en: "Central Email Notifications & Retry (SMTP)"
      },
      regional_intelligence: {
        ar: "الرصد الإقليمي المجهول الهوية للطلب وعدم التوفر",
        fr: "Observatoire Anonymisé de la Demande & Pénuries",
        en: "Anonymized Regional Demand & Shortage Observatory"
      }
    };
    return sections[id]?.[language] || sections[id]?.ar;
  };
  // Coupon admin list (synced with backend /api/coupons)
  const [coupons, setCoupons] = useState<Coupon[]>(() => propCoupons || [
    { id: "c1", code: "CHRONIC10", discountPercent: 10, description: "خصم 10% لمرضى الأمراض المزمنة", status: "active", usageCount: 45, createdAt: new Date().toISOString() },
    { id: "c2", code: "EMERGENCY20", discountPercent: 20, description: "خصم 20% للحالات الطارئة والإنقاذ", status: "active", usageCount: 12, createdAt: new Date().toISOString() },
    { id: "c3", code: "HELP15", discountPercent: 15, description: "خصم 15% للفئات الهشة والمسنين", status: "active", usageCount: 28, createdAt: new Date().toISOString() },
    { id: "c4", code: "FREE100", discountPercent: 100, description: "إعفاء كلي 100% للعائلات المسجلة اجتماعياً", status: "active", usageCount: 6, createdAt: new Date().toISOString() }
  ]);
  const [couponSaving, setCouponSaving] = useState(false);

  const [newCouponCode, setNewCouponCode] = useState("");
  const [newCouponPercent, setNewCouponPercent] = useState<number>(10);
  const [newCouponDesc, setNewCouponDesc] = useState("");

  // Pharmacy list state
  const [localPharmacies, setLocalPharmacies] = useState<Pharmacy[]>(pharmacies);
  const [newPharmName, setNewPharmName] = useState("");
  const [newPharmAddress, setNewPharmAddress] = useState("");
  const [newPharmPhone, setNewPharmPhone] = useState("");
  const [newPharmDistrict, setNewPharmDistrict] = useState("الطارف");
  const [newPharmLat, setNewPharmLat] = useState("36.7686");
  const [newPharmLng, setNewPharmLng] = useState("8.3134");
  const [showAddPharmacyModal, setShowAddPharmacyModal] = useState(false);

  // Synchronize local states when parent props database updates
  useEffect(() => {
    setLocalPharmacies(pharmacies);
  }, [pharmacies]);

  useEffect(() => {
    if (Array.isArray(propCoupons) && propCoupons.length > 0) {
      setCoupons(propCoupons);
    }
  }, [propCoupons]);

  // Emergency Mode state
  const [emergencyCrisisMode, setEmergencyCrisisMode] = useState(false);

  // User Management State
  const [users, setUsers] = useState([
    { id: "u1", name: "الدكتور سمير أحمد", role: "pharmacist", email: "samir.ahmed@sauverpharm.dz", phone: "0661 23 45 67", status: "نشط", pharmacy: "صيدلية الشفاء (الطارف)", dateAdded: "2026-01-10", permissions: ["إدخال دواء", "تسجيل مبيعات", "قراءة المخزون"] },
    { id: "u2", name: "أمينة منصوري", role: "inventory_manager", email: "amina.m@sauverpharm.dz", phone: "0655 98 76 54", status: "نشط", pharmacy: "المخزن الاستراتيجي المركزي", dateAdded: "2026-02-15", permissions: ["مراقبة صلاحية الدواء", "تعديل كميات المخزون", "قراءة المخزون"] },
    { id: "u3", name: "كريم بوشامي", role: "viewer", email: "karim.b@sauverpharm.dz", phone: "0552 11 22 33", status: "نشط", pharmacy: "مديرية الصحة - ولاية الطارف", dateAdded: "2026-03-01", permissions: ["عرض التقارير المالية", "مشاهدة سجل التدقيق"] },
    { id: "u4", name: "الدكتورة مريم ساحلي", role: "pharmacist", email: "m.sahli@sauverpharm.dz", phone: "0770 44 55 66", status: "معطل", pharmacy: "صيدلية الهلال (القالة)", dateAdded: "2026-04-12", permissions: ["تسجيل مبيعات", "قراءة المخزون"] }
  ]);

  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [confirmDeleteUserId, setConfirmDeleteUserId] = useState<string | null>(null);
  const [userFormError, setUserFormError] = useState("");
  const [couponFormError, setCouponFormError] = useState("");
  const [pharmacyFormError, setPharmacyFormError] = useState("");
  const [userFormName, setUserFormName] = useState("");
  const [userFormEmail, setUserFormEmail] = useState("");
  const [userFormPhone, setUserFormPhone] = useState("");
  const [userFormRole, setUserFormRole] = useState<"pharmacist" | "inventory_manager" | "viewer">("pharmacist");
  const [userFormPharmacy, setUserFormPharmacy] = useState("");
  const [userFormStatus, setUserFormStatus] = useState<string>("نشط");

  const handleAddOrUpdateUser = (e: React.FormEvent) => {
    e.preventDefault();
    setUserFormError("");
    if (!userFormName.trim() || !userFormEmail.trim()) {
      setUserFormError("يرجى ملء الاسم والبريد الإلكتروني.");
      return;
    }

    const defaultPerms = 
      userFormRole === "pharmacist" 
        ? ["إدخال دواء", "تسجيل مبيعات", "قراءة المخزون"] 
        : userFormRole === "inventory_manager" 
        ? ["مراقبة صلاحية الدواء", "تعديل كميات المخزون", "قراءة المخزون"] 
        : ["عرض التقارير المالية", "مشاهدة سجل التدقيق"];

    if (editingUserId) {
      setUsers(users.map(u => u.id === editingUserId ? {
        ...u,
        name: userFormName.trim(),
        email: userFormEmail.trim(),
        phone: userFormPhone.trim(),
        role: userFormRole,
        pharmacy: userFormPharmacy.trim() || "صيدلية محلية عامة",
        status: userFormStatus,
        permissions: defaultPerms
      } : u));
      setEditingUserId(null);
    } else {
      const newUser = {
        id: "usr_" + Date.now().toString(),
        name: userFormName.trim(),
        email: userFormEmail.trim(),
        phone: userFormPhone.trim() || "0660 00 00 00",
        role: userFormRole,
        pharmacy: userFormPharmacy.trim() || "صيدلية محلية عامة",
        status: userFormStatus,
        dateAdded: new Date().toISOString().split("T")[0],
        permissions: defaultPerms
      };
      setUsers([...users, newUser]);
    }

    // Reset Form
    setUserFormName("");
    setUserFormEmail("");
    setUserFormPhone("");
    setUserFormRole("pharmacist");
    setUserFormPharmacy("");
    setUserFormStatus("نشط");
  };

  const startEditUser = (u: any) => {
    setUserFormError("");
    setEditingUserId(u.id);
    setUserFormName(u.name || "");
    setUserFormEmail(u.email || "");
    setUserFormPhone(u.phone || "");
    setUserFormRole(u.role || "pharmacist");
    setUserFormPharmacy(u.pharmacy || "");
    setUserFormStatus(u.status || "نشط");
  };

  const deleteUser = (id: string) => {
    setUsers(users.filter(u => u.id !== id));
    setConfirmDeleteUserId(null);
    if (editingUserId === id) {
      setEditingUserId(null);
      setUserFormName("");
      setUserFormEmail("");
      setUserFormPhone("");
      setUserFormRole("pharmacist");
      setUserFormPharmacy("");
      setUserFormStatus("نشط");
    }
  };

  // Dashboard Customization
  const [showCustomizePanel, setShowCustomizePanel] = useState(false);

  const [statConfig, setStatConfig] = useState<Array<{ id: string; label: string; visible: boolean }>>(() => {
    const saved = localStorage.getItem("sauver_admin_stats_v1");
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      { id: "revenue", label: "الناتج المالي الصافي (الولاية)", visible: true },
      { id: "discounts", label: "إجمالي الخصومات والمساعدات الاجتماعية", visible: true },
      { id: "inventory", label: "الأدوية النشطة بالمخازن", visible: true },
      { id: "reservations", label: "الحجوزات من قبل المواطنين", visible: true }
    ];
  });

  const defaultSectionsList = [
    { id: "regional_intelligence", label: "الرصد الإقليمي المجهول الهوية للطلب وعدم التوفر", visible: true },
    { id: "email_notifications", label: "إشعارات البريد المركزي وإعادة المحاولة (SMTP)", visible: true },
    { id: "sales_chart", label: "مخطط توزيع المبيعات بالبلديات", visible: true },
    { id: "composition_chart", label: "مخطط تكوين مخزون الدواء الدائري", visible: true },
    { id: "user_management", label: "إدارة الحسابات وصلاحيات المستخدمين", visible: true },
    { id: "coupons_manager", label: "وحدة واجهة التحكم بالكوبونات", visible: true },
    { id: "pharmacies_network", label: "الشبكة الجغرافية لصيدليات الطارف", visible: true },
    { id: "governance_log", label: "مراقب السجلات وحوكمة الأمان (Audit Logging)", visible: true }
  ];

  const [sectionConfig, setSectionConfig] = useState<Array<{ id: string; label: string; visible: boolean }>>(() => {
    const saved = localStorage.getItem("sauver_admin_sections_v2");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          let next = [...parsed];
          if (!next.some((s: any) => s?.id === "email_notifications")) {
            next = [{ id: "email_notifications", label: "إشعارات البريد المركزي وإعادة المحاولة (SMTP)", visible: true }, ...next];
          }
          if (!next.some((s: any) => s?.id === "regional_intelligence")) {
            next = [{ id: "regional_intelligence", label: "الرصد الإقليمي المجهول الهوية للطلب وعدم التوفر", visible: true }, ...next];
          }
          return next;
        }
      } catch (e) {}
    }
    return defaultSectionsList;
  });

  // Central Admin Email Notifications & Retry State
  interface EnrichedAdminNotification extends CentralEmailNotification {
    sourceMeta?: {
      senderName?: string;
      replyToEmail?: string | null;
      phone?: string | null;
      score?: number;
      messagePreview?: string;
    } | null;
  }

  const [emailNotifications, setEmailNotifications] = useState<EnrichedAdminNotification[]>([]);
  const [emailNotifMeta, setEmailNotifMeta] = useState<{
    ownerEmail: string;
    sender: string;
    stats: { total: number; sent: number; failed: number };
    smtpVerified: boolean;
    smtpConfigured: boolean;
    resendConfigured: boolean;
    readyForDelivery: boolean;
    smtpHost: string;
    smtpPort: number;
    smtpError?: string;
  }>({
    ownerEmail: "ahmed36elkala@gmail.com",
    sender: "SauverPharm",
    stats: { total: 0, sent: 0, failed: 0 },
    smtpVerified: false,
    smtpConfigured: false,
    resendConfigured: false,
    readyForDelivery: false,
    smtpHost: "smtp.gmail.com",
    smtpPort: 465,
  });
  const [loadingEmailNotifs, setLoadingEmailNotifs] = useState(false);
  const [retryingNotifKey, setRetryingNotifKey] = useState<string | null>(null);
  const [adminRetryFeedback, setAdminRetryFeedback] = useState<string>("");

  const fetchEmailNotifications = useCallback(async () => {
    setLoadingEmailNotifs(true);
    try {
      const [notifRes, statusRes] = await Promise.all([
        fetch(getApiUrl("/api/admin/email-notifications"), {
          headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
        }),
        fetch(getApiUrl("/api/email/status")),
      ]);
      const notifData = notifRes.ok ? await notifRes.json().catch(() => ({})) : {};
      const statusData = statusRes.ok ? await statusRes.json().catch(() => ({})) : {};

      if (Array.isArray(notifData.notifications)) {
        setEmailNotifications(notifData.notifications);
      }
      setEmailNotifMeta({
        ownerEmail: notifData.ownerEmail || statusData.ownerEmail || "ahmed36elkala@gmail.com",
        sender: notifData.sender || statusData.sender || "SauverPharm",
        stats: notifData.stats || { total: 0, sent: 0, failed: 0 },
        smtpVerified: Boolean(statusData.verified),
        smtpConfigured: Boolean(statusData.configured),
        resendConfigured: Boolean(statusData.resendConfigured),
        readyForDelivery: Boolean(statusData.readyForDelivery || statusData.verified || statusData.resendConfigured),
        smtpHost: statusData.host || "smtp.gmail.com",
        smtpPort: statusData.port || 465,
        smtpError: statusData.error,
      });
    } catch {
      // Keep previous state cleanly if offline
    } finally {
      setLoadingEmailNotifs(false);
    }
  }, [authToken]);

  const [predictiveSummary, setPredictiveSummary] = useState<PredictiveAnalyticsSummary | null>(null);
  const [adminLeadTimeDays, setAdminLeadTimeDays] = useState<number>(3);
  const [adminDataMode, setAdminDataMode] = useState<"real_only" | "sandbox_simulation">("real_only");
  const [adminScenario, setAdminScenario] = useState<SyntheticScenarioType>("balanced");
  const [periodFilter, setPeriodFilter] = useState<"all" | "7" | "30" | "90">("all");
  const [communeFilter, setCommuneFilter] = useState<string>("all");
  const [togglingDutyId, setTogglingDutyId] = useState<string | null>(null);
  const [regionalExportNote, setRegionalExportNote] = useState<string>("");
  const [consentedPharmacyIds, setConsentedPharmacyIds] = useState<string[]>(() =>
    pharmacies.map((p) => p.id)
  );
  const [savingAnalyticsConfig, setSavingAnalyticsConfig] = useState<boolean>(false);

  const availableCommunes = Array.from(
    new Set(localPharmacies.map((p) => (p.district || "الطارف").trim()).filter(Boolean))
  );

  const fetchAnalyticsConfig = useCallback(async () => {
    if (!authToken) return;
    try {
      const res = await fetch(getApiUrl("/api/analytics/config"), {
        headers: { Authorization: `Bearer ${authToken}` },
      });
      if (!res.ok) return;
      const data = await res.json().catch(() => null);
      if (data?.syntheticConfig) {
        setAdminDataMode(data.syntheticConfig.enabled ? "sandbox_simulation" : "real_only");
        if (data.syntheticConfig.scenario) {
          setAdminScenario(data.syntheticConfig.scenario);
        }
      }
      if (Array.isArray(data?.consentedPharmacyIds)) {
        setConsentedPharmacyIds(data.consentedPharmacyIds);
      }
    } catch {
      // Keep local default state if offline
    }
  }, [authToken]);

  const fetchPredictiveAnalytics = useCallback(
    async (
      overrideMode?: "real_only" | "sandbox_simulation",
      overrideScenario?: SyntheticScenarioType
    ) => {
      const activeMode = overrideMode || adminDataMode;
      const activeScen = overrideScenario || adminScenario;
      const periodDaysNum = periodFilter === "all" ? undefined : Number(periodFilter);
      const communeParam = communeFilter !== "all" ? `&commune=${encodeURIComponent(communeFilter)}` : "";
      const periodParam = periodDaysNum ? `&periodDays=${periodDaysNum}` : "";
      try {
        const res = await fetch(
          getApiUrl(
            `/api/analytics/predictive?mode=${activeMode}&scenario=${activeScen}&leadTimeDays=${adminLeadTimeDays}&targetCoverageDays=15${periodParam}${communeParam}`
          ),
          {
            headers: authToken ? { Authorization: `Bearer ${authToken}` } : undefined,
          }
        );
        if (res.ok) {
          const data = await res.json().catch(() => null);
          if (data && Array.isArray(data.regionalIndicators)) {
            setPredictiveSummary(data);
            return;
          }
        }
      } catch {
        // Fallback below uses local deterministic calculation
      }
      if (activeMode === "sandbox_simulation") {
        const synthetic = generateSyntheticPharmacyDataset({
          scenario: activeScen,
          daysHistory: 42,
          seed: 202621,
          pharmacies: localPharmacies,
        });
        setPredictiveSummary(
          buildPredictiveAnalyticsSummary({
            medicines: synthetic.medicines,
            sales: synthetic.sales,
            reservations: [],
            pharmacies: localPharmacies,
            demandSignals: synthetic.demandSignals,
            dailySeriesByMedicine: synthetic.dailySeriesByMedicine,
            leadTimeDays: adminLeadTimeDays,
            targetCoverageDays: 15,
            dataMode: "sandbox_simulation",
            consentedPharmacyIds,
            periodDays: periodDaysNum,
            communeFilter,
          })
        );
        return;
      }
      const consentedPharms = localPharmacies.filter((p) =>
        consentedPharmacyIds.includes(p.id)
      );
      setPredictiveSummary(
        buildPredictiveAnalyticsSummary({
          medicines,
          sales,
          reservations,
          pharmacies: consentedPharms.length > 0 ? consentedPharms : localPharmacies,
          leadTimeDays: adminLeadTimeDays,
          targetCoverageDays: 15,
          dataMode: "real_only",
          consentedPharmacyIds,
          periodDays: periodDaysNum,
          communeFilter,
        })
      );
    },
    [
      authToken,
      adminDataMode,
      adminScenario,
      adminLeadTimeDays,
      periodFilter,
      communeFilter,
      medicines,
      sales,
      reservations,
      localPharmacies,
      consentedPharmacyIds,
    ]
  );

  const persistAnalyticsConfig = useCallback(
    async (next: {
      enabled?: boolean;
      scenario?: SyntheticScenarioType;
      consentedIds?: string[];
    }) => {
      const nextMode =
        next.enabled !== undefined
          ? next.enabled
            ? "sandbox_simulation"
            : "real_only"
          : adminDataMode;
      const nextScenario = next.scenario || adminScenario;
      const nextConsented = next.consentedIds || consentedPharmacyIds;

      setAdminDataMode(nextMode);
      setAdminScenario(nextScenario);
      setConsentedPharmacyIds(nextConsented);

      if (authToken) {
        setSavingAnalyticsConfig(true);
        try {
          await fetch(getApiUrl("/api/analytics/config"), {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${authToken}`,
            },
            body: JSON.stringify({
              enabled: nextMode === "sandbox_simulation",
              scenario: nextScenario,
              consentedPharmacyIds: nextConsented,
            }),
          });
        } catch {
          // Local state updated even if request fails
        } finally {
          setSavingAnalyticsConfig(false);
        }
      }
      await fetchPredictiveAnalytics(nextMode, nextScenario);
    },
    [authToken, adminDataMode, adminScenario, consentedPharmacyIds, fetchPredictiveAnalytics]
  );

  useEffect(() => {
    fetchAnalyticsConfig();
  }, [fetchAnalyticsConfig]);

  useEffect(() => {
    fetchEmailNotifications();
  }, [fetchEmailNotifications]);

  useEffect(() => {
    fetchPredictiveAnalytics();
  }, [fetchPredictiveAnalytics]);

  const handleAdminRetryNotification = async (sourceType: string, sourceId: string) => {
    const key = `${sourceType}:${sourceId}`;
    if (retryingNotifKey) return;
    setRetryingNotifKey(key);
    setAdminRetryFeedback("");
    try {
      const res = await fetch(
        getApiUrl(`/api/admin/email-notifications/${encodeURIComponent(sourceType)}/${encodeURIComponent(sourceId)}/retry`),
        {
          method: "POST",
          headers: adminHeaders(),
        }
      );
      const data = await res.json().catch(() => ({}));
      if (data.alreadySent) {
        setAdminRetryFeedback("تم منع التكرار: هذا الإشعار قد أُرسل مسبقاً بنجاح.");
      } else if (data.sent) {
        setAdminRetryFeedback("تمت إعادة إرسال الإشعار بنجاح إلى بريد الإدارة.");
      } else {
        setAdminRetryFeedback(data.notification?.error || data.error || "تعذر إرسال البريد أثناء إعادة المحاولة.");
      }
      await fetchEmailNotifications();
    } catch {
      setAdminRetryFeedback("تعذر الاتصال بالخادم لإعادة المحاولة.");
    } finally {
      setRetryingNotifKey(null);
    }
  };

  const moveItem = <T,>(list: T[], index: number, direction: 'up' | 'down'): T[] => {
    const newList = [...list];
    const targetIndex = direction === 'up' ? index - 1 : index + 1;
    if (targetIndex < 0 || targetIndex >= newList.length) return list;
    const temp = newList[index];
    newList[index] = newList[targetIndex];
    newList[targetIndex] = temp;
    return newList;
  };

  const handleToggleStat = (id: string) => {
    const updated = statConfig.map(s => s.id === id ? { ...s, visible: !s.visible } : s);
    setStatConfig(updated);
    localStorage.setItem("sauver_admin_stats_v1", JSON.stringify(updated));
  };

  const handleMoveStat = (index: number, direction: 'up' | 'down') => {
    const updated = moveItem(statConfig, index, direction);
    setStatConfig(updated);
    localStorage.setItem("sauver_admin_stats_v1", JSON.stringify(updated));
  };

  const handleToggleSectionVisibility = (id: string) => {
    const updated = sectionConfig.map(s => s.id === id ? { ...s, visible: !s.visible } : s);
    setSectionConfig(updated);
    localStorage.setItem("sauver_admin_sections_v2", JSON.stringify(updated));
  };

  const handleMoveSection = (index: number, direction: 'up' | 'down') => {
    const updated = moveItem(sectionConfig, index, direction);
    setSectionConfig(updated);
    localStorage.setItem("sauver_admin_sections_v2", JSON.stringify(updated));
  };

  const resetCustomizer = () => {
    const defaultStats = [
      { id: "revenue", label: "الناتج المالي الصافي (الولاية)", visible: true },
      { id: "discounts", label: "إجمالي الخصومات والمساعدات الاجتماعية", visible: true },
      { id: "inventory", label: "الأدوية النشطة بالمخازن", visible: true },
      { id: "reservations", label: "الحجوزات من قبل المواطنين", visible: true }
    ];
    setStatConfig(defaultStats);
    setSectionConfig(defaultSectionsList);
    localStorage.setItem("sauver_admin_stats_v1", JSON.stringify(defaultStats));
    localStorage.setItem("sauver_admin_sections_v2", JSON.stringify(defaultSectionsList));
  };

  // Stats
  const totalSalesRevenue = sales.reduce((acc, s) => acc + (Number(s.totalPrice) || 0), 0);
  const totalDiscountsGiven = sales.reduce((acc, s) => acc + (Number(s.discountAmount) || 0), 0);
  const totalUniqueMeds = medicines.length;
  const expiredMedsCount = medicines.filter(m => {
    const summary = summarizeBatchAvailability(m);
    if (summary.expiredQuantity > 0) return true;
    const expiry = new Date(m.expiryDate);
    return !isNaN(expiry.getTime()) && expiry.getTime() <= Date.now();
  }).length;

  // Add Coupon (persisted via /api/coupons)
  const handleAddCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    setCouponFormError("");
    if (!newCouponCode.trim() || !newCouponDesc.trim()) return;
    const codeUpper = newCouponCode.trim().toUpperCase();
    if (coupons.some(c => c.code === codeUpper)) {
      setCouponFormError("رمز الكوبون مكرر بالفعل!");
      return;
    }
    setCouponSaving(true);
    try {
      const res = await fetch(getApiUrl("/api/coupons"), {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({
          action: "add",
          coupon: {
            code: codeUpper,
            discountPercent: Math.max(1, Math.min(100, Number(newCouponPercent) || 10)),
            description: newCouponDesc.trim(),
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setCouponFormError(data.error || "تعذر حفظ الكوبون على الخادم.");
        return;
      }
      if (Array.isArray(data.coupons)) setCoupons(data.coupons);
      setNewCouponCode("");
      setNewCouponPercent(10);
      setNewCouponDesc("");
      onRefresh();
    } catch {
      setCouponFormError("تعذر الاتصال بالخادم لحفظ الكوبون.");
    } finally {
      setCouponSaving(false);
    }
  };

  // Toggle Coupon Status (persisted)
  const toggleCouponStatus = async (code: string) => {
    try {
      const res = await fetch(getApiUrl("/api/coupons"), {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ action: "toggle", coupon: { code } }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.coupons)) {
        setCoupons(data.coupons);
        onRefresh();
      }
    } catch {
      // Ignore network hiccup
    }
  };

  // Delete Coupon (persisted)
  const deleteCoupon = async (code: string) => {
    try {
      const res = await fetch(getApiUrl("/api/coupons"), {
        method: "POST",
        headers: adminHeaders(),
        body: JSON.stringify({ action: "delete", coupon: { code } }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && Array.isArray(data.coupons)) {
        setCoupons(data.coupons);
        onRefresh();
      }
    } catch {
      // Ignore network hiccup
    }
  };

  // Add Pharmacy to local state & call backend
  const handleAddPharmacy = async (e: React.FormEvent) => {
    e.preventDefault();
    setPharmacyFormError("");
    if (!newPharmName.trim() || !newPharmAddress.trim()) {
      setPharmacyFormError("يرجى ملء الاسم والعنوان بالكامل!");
      return;
    }
    
    const parsedLat = parseFloat(newPharmLat) || (36.7600 + Math.random() * 0.1);
    const parsedLng = parseFloat(newPharmLng) || (8.3100 + Math.random() * 0.1);

    const newP: Partial<Pharmacy> = {
      name: newPharmName.trim(),
      address: newPharmAddress.trim(),
      phone: newPharmPhone.trim() || "038 60 00 00",
      district: newPharmDistrict.trim() || "الطارف",
      lat: parsedLat,
      lng: parsedLng
    };
    
    await onAddPharmacy(newP);
    
    // Clear state inputs & close modal
    setNewPharmName("");
    setNewPharmAddress("");
    setNewPharmPhone("");
    setNewPharmDistrict("الطارف");
    setNewPharmLat("36.7686");
    setNewPharmLng("8.3134");
    setShowAddPharmacyModal(false);
  };

  // Dynamic Live Audit Logs derived from real sales, reservations, email logs, and coupons
  const formatAuditTime = (iso?: string) => {
    if (!iso) return "--:--";
    const d = new Date(iso);
    if (isNaN(d.getTime())) return "--:--";
    return d.toLocaleTimeString("ar-DZ", { hour: "2-digit", minute: "2-digit" });
  };

  const liveAuditLogs = [
    ...sales.slice(0, 6).map((s) => ({
      id: `sale_${s.id}`,
      sortTs: new Date(s.date).getTime() || 0,
      time: formatAuditTime(s.date),
      type: "sale" as const,
      text: `تسجيل عملية بيع: ${s.medicineName} (${s.quantity} علبة) بقيمة ${(Number(s.totalPrice) || 0).toFixed(0)} دج${s.couponApplied ? ` • كوبون ${s.couponApplied}` : ""}`,
      user: "نقطة البيع (POS)",
    })),
    ...reservations.slice(0, 6).map((r) => ({
      id: `res_${r.id}`,
      sortTs: new Date(r.reservationDate).getTime() || 0,
      time: formatAuditTime(r.reservationDate),
      type: "reservation" as const,
      text: `حجز دواء ${r.medicineName} (${r.quantity} علبة) بكود ${r.code} — الحالة: ${r.status}`,
      user: r.consumerName || "مواطن",
    })),
    ...emailNotifications.slice(0, 4).map((e) => ({
      id: `mail_${e.id}`,
      sortTs: new Date(e.lastAttemptAt || e.createdAt).getTime() || 0,
      time: formatAuditTime(e.lastAttemptAt || e.createdAt),
      type: "coupon" as const,
      text: `إشعار بريدي (${e.sourceType}): ${e.subject} — ${e.status === "sent" ? "تم الإرسال ✓" : "بانتظار إعادة المحاولة"}`,
      user: "نظام الإشعارات البريدية",
    })),
  ]
    .sort((a, b) => b.sortTs - a.sortTs)
    .slice(0, 10);

  // Live commune analytics derived from registered pharmacies, sales, and reservations
  const communeAnalytics = (() => {
    const districts: string[] = Array.from(
      new Set<string>(localPharmacies.map((p) => (p.district || "الطارف").trim()))
    );
    if (districts.length === 0) districts.push("الطارف");

    const rows = districts.map((district, idx) => {
      const pharmsInDistrict = localPharmacies.filter(
        (p) => (p.district || "الطارف").trim() === district
      );
      const resCount = reservations.filter((r) =>
        pharmsInDistrict.some((p) => p.name === r.pharmacyName || (r.pharmacyName || "").includes(district))
      ).length;
      // Assign recorded sales across primary hub or matching district pharmacies
      const districtSales = idx === 0
        ? sales
        : sales.filter((s) => pharmsInDistrict.some((p) => (s.medicineName || "").includes(p.district || "")));
      const revenue = idx === 0
        ? totalSalesRevenue
        : districtSales.reduce((acc, s) => acc + (Number(s.totalPrice) || 0), 0);
      const discount = idx === 0
        ? totalDiscountsGiven
        : districtSales.reduce((acc, s) => acc + (Number(s.discountAmount) || 0), 0);
      return {
        district,
        pharmacyCount: pharmsInDistrict.length,
        resCount,
        revenue,
        discount,
      };
    });

    const maxRevenue = Math.max(1, ...rows.map((r) => r.revenue + r.discount));
    return rows.map((r) => ({
      ...r,
      revenuePct: Math.min(90, Math.max(r.revenue > 0 ? 12 : 4, Math.round((r.revenue / maxRevenue) * 85))),
      discountPct: Math.min(25, r.discount > 0 ? Math.max(4, Math.round((r.discount / maxRevenue) * 85)) : 0),
    }));
  })();

  // Live stock composition counts (including cardiac)
  const categoryCounts = medicines.reduce((acc: Record<string, number>, curr) => {
    const cat = curr.category || "general";
    acc[cat] = (acc[cat] || 0) + (Number(curr.quantity) || 0);
    return acc;
  }, { general: 0, emergency: 0, chronic: 0, antibiotic: 0, cardiac: 0 });

  const totalQuantity = Object.values(categoryCounts).reduce((a, b) => a + (Number(b) || 0), 0) || 1;
  const circleCircumference = 2 * Math.PI * 50;
  const generalFrac = categoryCounts.general / totalQuantity;
  const emergencyFrac = categoryCounts.emergency / totalQuantity;
  const chronicFrac = categoryCounts.chronic / totalQuantity;
  const antibioticFrac = (categoryCounts.antibiotic + (categoryCounts.cardiac || 0)) / totalQuantity;

  return (
    <div className="space-y-6 animate-fadeIn text-slate-800">
      
      {/* Emergency Crisis Master Notification */}
      {emergencyCrisisMode && (
        <div className="bg-red-600 text-white p-4 rounded-3xl shadow-xl flex flex-col md:flex-row items-center justify-between gap-4 border-2 border-red-400/30 animate-pulse relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-r from-red-700/40 to-transparent pointer-events-none"></div>
          <div className="relative z-10 flex items-center gap-3.5">
            <div className="bg-white/20 p-2.5 rounded-2xl">
              <Flame className="w-6 h-6 text-yellow-300 animate-bounce" />
            </div>
            <div>
              <h3 className="font-black text-sm tracking-wide">نمط الطوارئ الاستثنائي الولائي (الأحمر) مفعل حالياً!</h3>
              <p className="text-[11px] text-red-100 mt-0.5">يتم الآن توجيه كافة الأدوية المصنفة استعجالية (Emergency) وتوزيعها بشكل فوري مع تصفير هوامش الربح وتقديم الرصد الحر لنسب هدر الدواء.</p>
            </div>
          </div>
          <button 
            onClick={() => setEmergencyCrisisMode(false)}
            className="relative z-10 bg-white text-red-600 text-xs font-black px-4 py-2 rounded-xl hover:bg-red-50 transition-colors shadow-sm shrink-0 cursor-pointer"
          >
            إلغاء تفعيل حالة الطوارئ
          </button>
        </div>
      )}

      {/* Admin Title / Salutation */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-4 bg-emerald-50/75 p-5 rounded-3xl border border-emerald-100/50">
        <div className="flex-1">
          <div className="flex items-center gap-2">
            <span className="p-1 px-2.5 bg-emerald-600 text-white rounded-full text-[10px] uppercase font-black tracking-widest animate-pulse">👑 لوحة المالك</span>
            <span className="text-xs text-emerald-700 font-bold">بوابة الإدارة المركزية لولاية الطارف</span>
          </div>
          <h1 className="text-xl font-bold tracking-tight text-slate-900 mt-1">فضاء الإدارة والتحكم الشامل للمنصة</h1>
          <p className="text-xs text-slate-500 mt-0.5 font-sans">إدارة الكوبونات والخصومات والمساهمة الاجتماعية، ومراقبة شبكة الصيدليات والأثر المالي.</p>
        </div>
        
        <div className="flex flex-wrap gap-2 items-center">
          {/* Customizer switch */}
          <button
            onClick={() => setShowCustomizePanel(!showCustomizePanel)}
            className={`p-3 px-4 rounded-xl border shadow-xs flex items-center justify-center gap-1.5 text-xs font-black cursor-pointer transition-all duration-300 ${
              showCustomizePanel 
                ? "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700" 
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
            }`}
          >
            <Settings className="w-4 h-4 animate-spin-slow" />
            {language === "ar" ? "تخصيص وترتيب اللوحة" : language === "fr" ? "Personnaliser" : "Customize"}
          </button>

          {/* Toggle master crisis control */}
          <div className="flex items-center gap-3 bg-white p-2.5 rounded-xl border border-emerald-100 shadow-xs justify-between">
            <div className="text-right font-sans">
              <p className="text-[10px] font-bold text-slate-700 leading-none">
                {language === "ar" ? "الاستجابة للكوارث" : language === "fr" ? "Crise de Catastrophe" : "Disaster Response"}
              </p>
              <p className="text-[8px] text-slate-400 mt-0.5">
                {language === "ar" ? "تحول كلي مجاني" : language === "fr" ? "Bascule complète" : "Complete Toggle"}
              </p>
            </div>
            <button 
              type="button"
              onClick={() => setEmergencyCrisisMode(!emergencyCrisisMode)}
              className="cursor-pointer transition-transform duration-300 active:scale-95 text-slate-400"
            >
              {emergencyCrisisMode ? (
                <ToggleRight className="w-10 h-6 text-red-500" />
              ) : (
                <ToggleLeft className="w-10 h-6 text-slate-300" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Customizer settings section */}
        {showCustomizePanel && (
          <div
            className="bg-emerald-50 border border-emerald-100/80 p-6 rounded-3xl space-y-5 overflow-hidden shadow-xs text-slate-800"
          >
            <div className="flex justify-between items-center border-b border-emerald-200/50 pb-3">
              <div className="flex items-center gap-2">
                <SlidersHorizontal className="w-5 h-5 text-emerald-700 animate-pulse" />
                <h3 className="font-black text-sm text-emerald-950">{dTrans.custPanelTitle}</h3>
              </div>
              <button
                type="button"
                onClick={resetCustomizer}
                className="text-[10px] bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 px-3 py-1 rounded-xl transition-all cursor-pointer font-bold"
              >
                {dTrans.resetBtn}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs font-sans">
              {/* Stat Cards Customizer */}
              <div className="bg-white/80 p-4 rounded-xl border border-emerald-200/50 space-y-3">
                <div className="flex items-center justify-between font-bold text-slate-500 border-b border-slate-100 pb-2">
                  <span>{dTrans.statCardsCustHeader}</span>
                  <span className="text-[9px] text-emerald-600">{dTrans.arrowTip}</span>
                </div>
                <div className="space-y-2">
                  {statConfig.map((stat, idx) => (
                    <div
                      key={stat.id}
                      className="flex items-center justify-between bg-emerald-50/40 p-2 px-3 rounded-lg border border-emerald-100/50"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center font-mono font-bold text-[10px]">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-slate-700">{getStatLabel(stat.id)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleStat(stat.id)}
                          className={`p-1 rounded-md border transition-all cursor-pointer ${
                            stat.visible
                              ? "bg-emerald-100 border-emerald-200 text-emerald-700"
                              : "bg-slate-100 border-slate-200 text-slate-400"
                          }`}
                        >
                          {stat.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>

                        <div className="flex gap-0.5 border border-slate-200 rounded bg-white p-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveStat(idx, 'up')}
                            className="p-1 text-slate-400 hover:text-emerald-600 disabled:opacity-20 cursor-pointer"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === statConfig.length - 1}
                            onClick={() => handleMoveStat(idx, 'down')}
                            className="p-1 text-slate-400 hover:text-emerald-600 disabled:opacity-20 cursor-pointer"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Sections Customizer */}
              <div className="bg-white/80 p-4 rounded-xl border border-emerald-200/50 space-y-3">
                <div className="flex items-center justify-between font-bold text-slate-500 border-b border-slate-100 pb-2">
                  <span>{dTrans.tabSecCustHeader}</span>
                  <span className="text-[9px] text-emerald-600 font-sans">{dTrans.arrowTip}</span>
                </div>
                <div className="space-y-2">
                  {sectionConfig.map((sect, idx) => (
                    <div
                      key={sect.id}
                      className="flex items-center justify-between bg-emerald-50/40 p-2 px-3 rounded-lg border border-emerald-100/50"
                    >
                      <div className="flex items-center gap-2">
                        <span className="w-5 h-5 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center font-mono font-bold text-[10px]">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-slate-700">{getSectionLabel(sect.id)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => handleToggleSectionVisibility(sect.id)}
                          className={`p-1 rounded-md border transition-all cursor-pointer ${
                            sect.visible
                              ? "bg-emerald-100 border-emerald-200 text-emerald-700"
                              : "bg-slate-100 border-slate-200 text-slate-400"
                          }`}
                        >
                          {sect.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>

                        <div className="flex gap-0.5 border border-slate-200 rounded bg-white p-0.5 font-sans">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveSection(idx, 'up')}
                            className="p-1 text-slate-400 hover:text-emerald-600 disabled:opacity-20 cursor-pointer"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === sectionConfig.length - 1}
                            onClick={() => handleMoveSection(idx, 'down')}
                            className="p-1 text-slate-400 hover:text-emerald-600 disabled:opacity-20 cursor-pointer"
                          >
                            <ArrowDown className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        )}

      {/* Platform Owners & Founders Widget */}
      <div className="bg-gradient-to-br from-emerald-950 to-slate-900 text-white rounded-3xl p-6 border border-emerald-800/30 relative overflow-hidden shadow-md">
        <div className="absolute top-0 right-0 w-64 h-64 bg-emerald-500/10 rounded-full blur-3xl -mr-16 -mt-16 pointer-events-none"></div>
        <div className="absolute bottom-0 left-0 w-48 h-48 bg-teal-500/5 rounded-full blur-2xl -ml-12 -mb-12 pointer-events-none"></div>
         
        <div className="relative z-10 flex flex-col lg:flex-row items-start lg:items-center justify-between gap-6">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400 animate-pulse" />
              <span className="text-[10px] font-black uppercase tracking-widest text-emerald-300">
                {language === "ar" ? "هيئة حوكمة وملكيات المنصة" : language === "fr" ? "Organe de Gouvernance de la Plateforme" : "Platform Governance & Ownership"}
              </span>
            </div>
            <h3 className="text-base font-black">
              {language === "ar" ? "ملاك ومؤسسي منصة SauverPharm الجزائرية" : language === "fr" ? "Propriétaires & Fondateurs de SauverPharm Algérie" : "Owners & Founders of SauverPharm Algeria"}
            </h3>
            <p className="text-xs text-slate-300 leading-relaxed font-sans max-w-2xl">
              {language === "ar" ? "تخضع المنصة لإشراف وإدارة المذكورين أدناه لضمان سلاسة توفير الدواء، مواجهة الأزمات بمستوى عالٍ من كفاءة التدبير، ودعم المستشفيات وشبكات الرعاية الصحية الولائية." : language === "fr" ? "La plateforme est supervisée par les personnes mentionnées ci-dessous pour assurer un approvisionnement fluide, une gestion de crise efficace et le soutien aux hôpitaux régionaux." : "The platform is supervised by those listed below to ensure smooth drug supply, high-efficiency crisis management, and regional healthcare network support."}
            </p>
          </div>
           
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full lg:w-auto shrink-0">
            {/* Owner 1: Denine Ahmed */}
            <div className="bg-white/5 backdrop-blur-xs border border-white/10 p-4 rounded-2xl flex items-center gap-3.5 hover:bg-white/10 transition-colors duration-200">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-emerald-500 to-teal-400 flex items-center justify-center text-white text-sm font-black shadow-inner">
                DA
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-400 block pb-0.5">{dTrans.ownerLabel}</span>
                <span className="text-sm font-black text-white">
                  {language === "ar" ? "دنين أحمد" : "Denine Ahmed"}
                </span>
                <span className="text-[9px] text-emerald-400 bg-emerald-950/50 border border-emerald-800/40 px-1.5 py-0.5 rounded-md font-bold block mt-1 w-max">
                  {dTrans.coFounder}
                </span>
              </div>
            </div>
 
            {/* Owner 2: Saker Yacoub */}
            <div className="bg-white/5 backdrop-blur-xs border border-white/10 p-4 rounded-2xl flex items-center gap-3.5 hover:bg-white/10 transition-colors duration-200">
              <div className="w-11 h-11 rounded-xl bg-gradient-to-tr from-teal-500 to-emerald-400 flex items-center justify-center text-white text-sm font-black shadow-inner">
                SY
              </div>
              <div className="text-right">
                <span className="text-xs font-bold text-slate-400 block pb-0.5">{dTrans.ownerLabel}</span>
                <span className="text-sm font-black text-white">
                  {language === "ar" ? "ساكر يعقوب" : "Saker Yacoub"}
                </span>
                <span className="text-[9px] text-emerald-400 bg-emerald-950/50 border border-emerald-800/40 px-1.5 py-0.5 rounded-md font-bold block mt-1 w-max">
                  {dTrans.coFounder}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Grid statistics (Admin version with soft green background highlight) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {statConfig.map((stat) => {
          if (!stat.visible) return null;
          if (stat.id === "revenue") {
            return (
              <div key="revenue" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs hover:shadow-md transition-shadow relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full -mr-6 -mt-6 group-hover:scale-125 transition-transform duration-500"></div>
                <div className="flex items-center justify-between mb-3 text-slate-400">
                  <span className="text-xs font-bold text-slate-500 font-sans">{dTrans.revenue}</span>
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-2xl">
                    <DollarSign className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-black text-slate-800 font-mono tracking-tight block">
                  {totalSalesRevenue.toFixed(2)} {dTrans.currency}
                </span>
                <p className="text-[10px] text-emerald-600 font-bold mt-1.5 flex items-center gap-1 font-sans">
                  <TrendingUp className="w-3 h-3" />
                  <span>{dTrans.revenueDelta}</span>
                </p>
              </div>
            );
          }
          if (stat.id === "discounts") {
            return (
              <div key="discounts" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs hover:shadow-md transition-shadow relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-amber-500/5 rounded-full -mr-6 -mt-6 group-hover:scale-125 transition-transform duration-500"></div>
                <div className="flex items-center justify-between mb-3 text-slate-400">
                  <span className="text-xs font-bold text-slate-500 font-sans">{dTrans.discounts}</span>
                  <div className="p-2 bg-amber-50 text-amber-600 rounded-2xl">
                    <Award className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-black text-slate-800 font-mono tracking-tight block">
                  {totalDiscountsGiven.toFixed(2)} {dTrans.currency}
                </span>
                <p className="text-[10px] text-slate-500 mt-1.5 font-sans">
                  {dTrans.discountsDesc}
                </p>
              </div>
            );
          }
          if (stat.id === "inventory") {
            return (
              <div key="inventory" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs hover:shadow-md transition-shadow relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-teal-500/5 rounded-full -mr-6 -mt-6 group-hover:scale-125 transition-transform duration-500"></div>
                <div className="flex items-center justify-between mb-3 text-slate-400">
                  <span className="text-xs font-bold text-slate-500 font-sans">{dTrans.inventory}</span>
                  <div className="p-2 bg-teal-50 text-teal-600 rounded-2xl">
                    <Activity className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-black text-slate-800 font-mono tracking-tight block">
                  {totalUniqueMeds} {dTrans.medCount}
                </span>
                <p className="text-[10px] text-red-500 font-bold mt-1.5 font-sans">
                  {expiredMedsCount} {dTrans.inventoryDesc}
                </p>
              </div>
            );
          }
          if (stat.id === "reservations") {
            return (
              <div key="reservations" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs hover:shadow-md transition-shadow relative overflow-hidden group">
                <div className="absolute top-0 right-0 w-24 h-24 bg-emerald-500/5 rounded-full -mr-6 -mt-6 group-hover:scale-125 transition-transform duration-500"></div>
                <div className="flex items-center justify-between mb-3 text-slate-400">
                  <span className="text-xs font-bold text-slate-500 font-sans">{dTrans.reservations}</span>
                  <div className="p-2 bg-emerald-50 text-emerald-600 rounded-2xl">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <span className="text-2xl font-black text-slate-800 font-mono tracking-tight block">
                  {reservations.length} {dTrans.bookingCount}
                </span>
                <p className="text-[10px] text-emerald-600 font-bold mt-1.5 font-sans">
                  {reservations.filter(r => r.status === "collected").length} {dTrans.reservationsDesc}
                </p>
              </div>
            );
          }
          return null;
        })}
      </div>

      {/* Dynamic Sections Render Section: Charts */}
      <div className="space-y-6">
        {sectionConfig.map((sect) => {
          if (!sect.visible) return null;

          if (sect.id === "regional_intelligence") {
            const periodDaysNum = periodFilter === "all" ? undefined : Number(periodFilter);
            const activeSummary =
              predictiveSummary ||
              buildPredictiveAnalyticsSummary({
                medicines,
                sales,
                reservations,
                pharmacies: localPharmacies,
                leadTimeDays: adminLeadTimeDays,
                targetCoverageDays: 15,
                dataMode: adminDataMode,
                consentedPharmacyIds,
                periodDays: periodDaysNum,
                communeFilter,
              });
            const ri = activeSummary.regionalIntelligence;

            return (
              <div key="regional_intelligence" className="bg-white border border-emerald-100/80 p-6 rounded-3xl shadow-xs space-y-5">
                <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-100 pb-4">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-900">
                        Regional Pharmaceutical Intelligence Engine v2.1
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                        بيانات مجمّعة ومجهولة الهوية 100%
                      </span>
                      {activeSummary.containsSyntheticData ? (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                          بيئة محاكاة تجريبية (اصطناعية)
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-sky-50 text-sky-800 border border-sky-200">
                          بيانات صيدليات فعلية ({ri.realConsentedPharmaciesCount}/{ri.totalPharmaciesCount} موافقة)
                        </span>
                      )}
                      {savingAnalyticsConfig && (
                        <span className="text-[10px] text-slate-400 font-bold">جاري حفظ الإعدادات...</span>
                      )}
                    </div>
                    <h3 className="font-black text-base text-slate-900 mt-1.5">
                      محرك الاستخبارات الدوائية الإقليمي — ربط توفر الصيدليات بإشارات البحث المجهولة الهوية
                    </h3>
                    <p className="text-xs text-slate-500 mt-0.5">
                      يكتشف ارتفاع الطلب، البحث غير المؤكد بتوفر فعلي، تراجع كفاية المخزون، وتكرار عدم توفر الأصناف مع التمييز الصارم بين إشارات البحث والعجز المؤكد في الصيدليات.
                    </p>
                  </div>

                  {/* Mode Switcher, Scenario Selector, Period/Commune Filters, Lead Time & CSV Export */}
                  <div className="flex flex-wrap items-center gap-2 bg-slate-50 px-3 py-2 rounded-2xl border border-slate-200 text-xs">
                    <div className="flex items-center rounded-xl bg-white border border-slate-200 p-0.5">
                      <button
                        type="button"
                        onClick={() => persistAnalyticsConfig({ enabled: false })}
                        className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                          adminDataMode === "real_only"
                            ? "bg-emerald-600 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        بيانات حقيقية
                      </button>
                      <button
                        type="button"
                        onClick={() => persistAnalyticsConfig({ enabled: true })}
                        className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                          adminDataMode === "sandbox_simulation"
                            ? "bg-amber-500 text-white"
                            : "text-slate-600 hover:bg-slate-100"
                        }`}
                      >
                        محاكاة تجريبية
                      </button>
                    </div>

                    {adminDataMode === "sandbox_simulation" && (
                      <select
                        value={adminScenario}
                        onChange={(e) =>
                          persistAnalyticsConfig({
                            enabled: true,
                            scenario: e.target.value as SyntheticScenarioType,
                          })
                        }
                        className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 font-bold text-amber-900 cursor-pointer"
                      >
                        <option value="balanced">طلب متوازن</option>
                        <option value="demand_surge">طفرة طلب إقليمية</option>
                        <option value="supply_disruption">تأخر وتذبذب التوريد</option>
                        <option value="expiry_stress">ضغط صلاحية الدفعات</option>
                      </select>
                    )}

                    <select
                      aria-label="تصفية الفترة الزمنية"
                      value={periodFilter}
                      onChange={(e) => setPeriodFilter(e.target.value as any)}
                      className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-bold text-slate-700 cursor-pointer"
                    >
                      <option value="all">{i18n.periodAll}</option>
                      <option value="7">{i18n.period7d}</option>
                      <option value="30">{i18n.period30d}</option>
                      <option value="90">{i18n.period90d}</option>
                    </select>

                    <select
                      aria-label="تصفية حسب البلدية"
                      value={communeFilter}
                      onChange={(e) => setCommuneFilter(e.target.value)}
                      className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-bold text-slate-700 cursor-pointer"
                    >
                      <option value="all">{i18n.allCommunes}</option>
                      {availableCommunes.map((c) => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>

                    <span className="font-bold text-slate-600">مهلة التوريد:</span>
                    <select
                      value={adminLeadTimeDays}
                      onChange={(e) => setAdminLeadTimeDays(Number(e.target.value))}
                      className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-mono font-bold text-emerald-800 cursor-pointer"
                    >
                      {[2, 3, 5, 7, 10].map((d) => (
                        <option key={d} value={d}>{d} أيام</option>
                      ))}
                    </select>

                    <button
                      type="button"
                      onClick={() => {
                        const fileName = exportRegionalReportToCsv(ri, language);
                        setRegionalExportNote(`تم تصدير التقرير الجهوي (${ri.communeIndicators.length} بلدية • ${fileName}) بصيغة CSV.`);
                        setTimeout(() => setRegionalExportNote(""), 4000);
                      }}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{i18n.exportCsvBtn}</span>
                    </button>
                  </div>
                </div>

                {(regionalExportNote || storageCapabilities) && (
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] bg-slate-50 border border-slate-200 rounded-2xl px-4 py-2.5 text-slate-700">
                    <span>
                      {storageCapabilities?.notesAr || "التخزين المحلي عبر ملفات JSON، مع طبقة Repository جاهزة للربط مع PostgreSQL أو Firestore."}
                      {" • "}حركات مخزون موثقة: <strong className="font-mono tabular-nums">{stockMovements.length}</strong>
                    </span>
                    {regionalExportNote && (
                      <span className="font-black text-emerald-700">{regionalExportNote}</span>
                    )}
                  </div>
                )}

                {/* Mandatory Synthetic Simulation Watermark */}
                {activeSummary.containsSyntheticData && (
                  <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-3">
                    <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                    <div className="text-xs space-y-1">
                      <div className="font-black">
                        {ri.syntheticWatermark || "نتائج محاكاة تجريبية — ليست نتائج علمية أو سوقية فعلية"}
                      </div>
                      <p className="text-amber-900 leading-relaxed">
                        {activeSummary.syntheticDisclaimer || SYNTHETIC_DISCLAIMER_AR} هذا الوضع مخصص لاختبار خوارزميات التنبؤ والإنذار الإقليمي فقط، ويمكن استبداله بالبيانات الحقيقية الموافق عليها من الصيدليات عبر لوحة الموافقات أدناه.
                      </p>
                    </div>
                  </div>
                )}

                {/* Pharmacy Consent Governance Bar */}
                {localPharmacies.length > 0 && (
                  <div className="bg-slate-50/90 border border-slate-200/80 rounded-2xl p-3.5 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="font-black text-slate-800">
                        حوكمة استبدال البيانات التجريبية ببيانات الصيدليات الفعلية (بالموافقة):
                      </div>
                      <span className="font-mono text-[11px] text-emerald-800 font-bold">
                        {consentedPharmacyIds.length} / {localPharmacies.length} صيدلية موافِقة
                      </span>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {localPharmacies.map((p) => {
                        const checked = consentedPharmacyIds.includes(p.id);
                        return (
                          <label
                            key={p.id}
                            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-xl text-[11px] font-bold border cursor-pointer transition-colors ${
                              checked
                                ? "bg-emerald-50 border-emerald-300 text-emerald-900"
                                : "bg-white border-slate-200 text-slate-500"
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const nextIds = checked
                                  ? consentedPharmacyIds.filter((id) => id !== p.id)
                                  : [...consentedPharmacyIds, p.id];
                                persistAnalyticsConfig({ consentedIds: nextIds });
                              }}
                              className="accent-emerald-600"
                            />
                            <span>{p.name} ({p.district || "الطارف"})</span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Network Predictive KPI Strip v2.1 */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                    <span className="text-[11px] font-bold text-emerald-800">متوسط كفاية المخزون بالشبكة</span>
                    <div className="text-2xl font-black text-emerald-950 font-mono mt-1">
                      {ri.networkAvgDaysOfCoverage} يوم
                    </div>
                    <span className="text-[10px] text-emerald-700/80">
                      مخاطر مرتفعة: {activeSummary.highRiskCount} • متوسطة: {activeSummary.mediumRiskCount}
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-100">
                    <span className="text-[11px] font-bold text-rose-800">مؤشر عدم التوفر وتباين البلديات</span>
                    <div className="text-2xl font-black text-rose-700 font-mono mt-1">
                      {ri.networkUnavailabilityRate}%
                    </div>
                    <span className="text-[10px] text-rose-700 font-mono">
                      تباين بين البلديات: {ri.interCommuneVarianceScore} نقطة
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200">
                    <span className="text-[11px] font-bold text-sky-900">دقة التنبؤ الإقليمي (Out-of-Sample)</span>
                    <div className="text-2xl font-black text-sky-950 font-mono mt-1">
                      {activeSummary.modelSummary.avgWape !== null
                        ? `WAPE ${activeSummary.modelSummary.avgWape}%`
                        : "غير كافٍ"}
                    </div>
                    <span className="text-[10px] text-sky-800 font-mono">
                      {activeSummary.modelSummary.avgMae !== null
                        ? `MAE ${activeSummary.modelSummary.avgMae} • أساس ${activeSummary.modelSummary.avgBaselineWape ?? "—"}%`
                        : `${activeSummary.modelSummary.insufficientDataCount} صنف ببيانات غير كافية`}
                    </span>
                  </div>

                  <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100">
                    <span className="text-[11px] font-bold text-indigo-800">التموين الاستباقي الموصى به</span>
                    <div className="text-2xl font-black text-indigo-900 font-mono mt-1">
                      +{activeSummary.totalSuggestedRestockUnits} وحدة
                    </div>
                    <span className="text-[10px] text-indigo-700 font-mono">
                      {Math.round(activeSummary.estimatedRestockBudgetDzd).toLocaleString()} دج • آخر تحديث: {new Date(ri.generatedAt).toLocaleTimeString("ar-DZ", { hour: "2-digit", minute: "2-digit" })}
                    </span>
                  </div>
                </div>

                {/* Repeated Unavailable Items & Cross-Check Summary */}
                {(ri.repeatedShortageItems.length > 0 || ri.demandSurgeCommunes.length > 0 || ri.unconfirmedSearchWarningCommunes.length > 0) && (
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2">
                      <div className="text-xs font-black text-slate-800">
                        أصناف متكررة عدم التوفر عبر البلديات (مع التحقق المعرفي)
                      </div>
                      {ri.repeatedShortageItems.length === 0 ? (
                        <p className="text-[11px] text-slate-500">لا توجد أصناف متكررة النقص حالياً.</p>
                      ) : (
                        <div className="space-y-1.5">
                          {ri.repeatedShortageItems.slice(0, 5).map((item) => (
                            <div key={item.medicineName} className="flex items-center justify-between gap-2 text-[11px] bg-white px-3 py-1.5 rounded-xl border border-slate-200/70">
                              <span className="font-bold text-slate-800 truncate">{item.medicineName}</span>
                              <div className="flex items-center gap-2 shrink-0">
                                <span className="font-mono text-slate-500">
                                  {item.communesAffected} بلدية • {item.totalRepeats} تكرار
                                </span>
                                <span className={`px-2 py-0.5 rounded-full text-[9.5px] font-black ${
                                  item.confirmedByPharmacyData
                                    ? "bg-rose-100 text-rose-800"
                                    : "bg-amber-100 text-amber-800"
                                }`}>
                                  {item.confirmedByPharmacyData ? "مؤكد بالمخزون" : "إشارة بحث فقط"}
                                </span>
                              </div>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                      <div className="font-black text-slate-800">ملخص الإنذارات الإقليمية المجمعة</div>
                      <p className="text-[11px] text-slate-600 leading-relaxed">
                        <strong>قاعدة التحقق:</strong> لا تُحتسب عمليات البحث وحدها دليلاً على نقص الدواء؛ بل تُقارن ببيانات التوفر الفعلية والمحدّثة للصيدليات المربوطة قبل إعلان أي عجز تمويني.
                      </p>
                      <div className="flex flex-wrap gap-2 pt-1 text-[10.5px]">
                        <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 font-bold border border-indigo-200">
                          بلديات ارتفاع الطلب: {ri.demandSurgeCommunes.length > 0 ? ri.demandSurgeCommunes.join("، ") : "لا توجد طفرة"}
                        </span>
                        <span className="px-2.5 py-1 rounded-xl bg-amber-50 text-amber-900 font-bold border border-amber-200">
                          بحث غير مؤكد: {ri.unconfirmedSearchWarningCommunes.length > 0 ? ri.unconfirmedSearchWarningCommunes.join("، ") : "لا يوجد"}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Anonymized Commune Indicators Grid */}
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
                  {activeSummary.regionalIndicators.map((reg) => (
                    <div
                      key={reg.commune}
                      className={`p-4 rounded-2xl border space-y-3 transition-all ${
                        reg.pressureLevel === "high"
                          ? "bg-rose-50/35 border-rose-200"
                          : reg.pressureLevel === "moderate"
                            ? "bg-amber-50/35 border-amber-200"
                            : "bg-slate-50/70 border-slate-200"
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5">
                            <h4 className="font-black text-sm text-slate-900">بلدية {reg.commune}</h4>
                            {reg.isSyntheticDataIncluded && (
                              <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-black">
                                تجريبي
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] text-slate-500 font-bold block mt-0.5">
                            {reg.pharmacyCount} صيدليات ({reg.realPharmacyCount} موافِقة) • عينة: {reg.sampleSize} حدث
                          </span>
                        </div>
                        <span className={`px-2.5 py-1 rounded-full text-[10px] font-black shrink-0 ${
                          reg.pressureLevel === "high"
                            ? "bg-rose-100 text-rose-800"
                            : reg.pressureLevel === "moderate"
                              ? "bg-amber-100 text-amber-800"
                              : "bg-emerald-100 text-emerald-800"
                        }`}>
                          {reg.pressureLevel === "high" ? "ضغط مرتفع" : reg.pressureLevel === "moderate" ? "ضغط متوسط" : "مستقر"}
                        </span>
                      </div>

                      {/* Epistemic Verification Callout: search vs verified pharmacy stock */}
                      <div className={`p-2.5 rounded-xl border text-[10.5px] leading-snug ${
                        reg.epistemicStatus === "confirmed_supply_deficit"
                          ? "bg-rose-50 border-rose-200 text-rose-900"
                          : reg.epistemicStatus === "unconfirmed_search_pressure"
                            ? "bg-amber-50 border-amber-200 text-amber-950"
                            : "bg-emerald-50/70 border-emerald-200 text-emerald-900"
                      }`}>
                        <div className="font-black mb-0.5">
                          {reg.epistemicStatus === "confirmed_supply_deficit"
                            ? "عجز تمويني مؤكد بالصيدليات"
                            : reg.epistemicStatus === "unconfirmed_search_pressure"
                              ? "ضغط بحث لم يُؤكَّد كعجز بعد"
                              : "توازن مؤكد بين الطلب والتوفر"}
                        </div>
                        <p>{reg.epistemicNote}</p>
                      </div>

                      {/* Demand Index, Surge, Unconfirmed Search Ratio & Unavailability */}
                      <div className="space-y-2 text-[11px]">
                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>مؤشر الطلب المحلي ({reg.demandSurgePct >= 0 ? `+${reg.demandSurgePct}%` : `${reg.demandSurgePct}%`}):</span>
                            <span className="font-mono">{reg.demandIndex}/100</span>
                          </div>
                          <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-slate-200/70">
                            <div className="h-full bg-indigo-500 rounded-full" style={{ width: `${reg.demandIndex}%` }} />
                          </div>
                        </div>

                        <div>
                          <div className="flex justify-between font-bold text-slate-700 mb-1">
                            <span>نقص مؤكد بالمخزون:</span>
                            <span className={`font-mono ${reg.unavailabilityRate >= 45 ? "text-rose-600" : "text-slate-800"}`}>
                              {reg.confirmedShortageCount} مؤكد • {reg.unavailabilityRate}%
                            </span>
                          </div>
                          <div className="w-full h-2 bg-white rounded-full overflow-hidden border border-slate-200/70">
                            <div
                              className={`h-full rounded-full ${
                                reg.unavailabilityRate >= 45 ? "bg-rose-500" : reg.unavailabilityRate >= 25 ? "bg-amber-500" : "bg-emerald-500"
                              }`}
                              style={{ width: `${reg.unavailabilityRate}%` }}
                            />
                          </div>
                        </div>

                        <div className="flex items-center justify-between text-[10px] text-slate-600 font-bold pt-0.5">
                          <span>بحث دون توفر مؤكد: {reg.unconfirmedSearchCount}/{reg.searchEventsCount} ({reg.unconfirmedSearchRatio}%)</span>
                          <span className="font-mono">
                            حداثة الجرد: {reg.verifiedStockFreshnessHours !== null ? `${reg.verifiedStockFreshnessHours}سا` : "غير محدث"}
                          </span>
                        </div>
                      </div>

                      {/* Top Demanded & Repeated Unavailable Medicines */}
                      <div className="bg-white/90 rounded-xl p-2.5 border border-slate-200/70 space-y-1.5">
                        <div className="flex items-center justify-between text-[10px] font-black text-slate-500">
                          <span>أبرز الأصناف وتكرار عدم التوفر</span>
                          <span className="font-mono">كفاية ~{reg.avgDaysOfCoverage} يوم</span>
                        </div>
                        {reg.topDemandedMedicines.map((tm) => (
                          <div key={tm.name} className="flex items-center justify-between text-[10.5px] gap-2">
                            <span className="font-bold text-slate-700 truncate">{tm.name}</span>
                            <span className="font-mono text-slate-500 shrink-0">
                              {tm.requests} طلب {tm.shortageCount > 0 ? `• ${tm.shortageCount} نقص` : tm.unconfirmedSearches > 0 ? `• ${tm.unconfirmedSearches} بحث غير مؤكد` : ""}
                            </span>
                          </div>
                        ))}
                        {reg.repeatedUnavailableItems.length > 0 && (
                          <div className="flex flex-wrap gap-1 pt-1 border-t border-slate-100">
                            {reg.repeatedUnavailableItems.slice(0, 3).map((rep) => (
                              <span
                                key={rep.name}
                                className={`px-1.5 py-0.5 rounded text-[9px] font-bold ${
                                  rep.verifiedStatus === "confirmed_shortage"
                                    ? "bg-rose-50 text-rose-800 border border-rose-200"
                                    : "bg-amber-50 text-amber-800 border border-amber-200"
                                }`}
                              >
                                {rep.name} ({rep.repeatCount}×)
                              </span>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Reliability, Sample Size & Last Updated Metadata */}
                      <div className="flex flex-wrap items-center justify-between gap-1 text-[10px] text-slate-500 border-t border-slate-200/60 pt-2">
                        <span className={`px-2 py-0.5 rounded-full font-black ${
                          reg.reliabilityLevel === "high"
                            ? "bg-emerald-100 text-emerald-800"
                            : reg.reliabilityLevel === "medium"
                              ? "bg-sky-100 text-sky-800"
                              : "bg-slate-200 text-slate-700"
                        }`}>
                          موثوقية المؤشر: {reg.reliabilityLevel === "high" ? "عالية" : reg.reliabilityLevel === "medium" ? "متوسطة" : "محدودة"}
                        </span>
                        <span className="font-mono">
                          تحديث: {new Date(reg.lastUpdatedAt).toLocaleString("ar-DZ", { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })}
                        </span>
                      </div>
                      <p className="text-[10px] text-slate-500 leading-relaxed">
                        {reg.reliabilityReason} • {reg.decisionInsight}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            );
          }

          if (sect.id === "sales_chart") {
            return (
              <div key="sales_chart" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs space-y-4">
                <div className="flex justify-between items-center">
                  <div>
                    <h3 className="font-black text-sm text-slate-800">منحنى توزيع أداء الصرف والخصومات بالدوائر</h3>
                    <p className="text-[10px] text-slate-400 font-sans">تحليل نسبي لأربع بلديات رئيسية بولاية الطارف (الفاتورة الإجمالية دج)</p>
                  </div>
                  <span className="bg-emerald-50 text-emerald-700 text-[10px] font-bold px-2.5 py-1 rounded-full border border-emerald-100 font-sans">
                    مباشر • تحديث تلقائي
                  </span>
                </div>

                {/* Live Dynamic Bar Chart by El Tarf Communes */}
                <div className="space-y-3.5 pt-2 font-sans">
                  {communeAnalytics.map((row) => (
                    <div key={row.district} className="space-y-1">
                      <div className="flex justify-between text-xs text-slate-600 gap-2 flex-wrap">
                        <span className="font-bold">
                          بلدية {row.district} <span className="text-[10px] text-slate-400">({row.pharmacyCount} صيدلية • {row.resCount} حجز)</span>
                        </span>
                        <span className="font-mono text-[11px] font-bold text-slate-700">
                          {Math.round(row.revenue).toLocaleString()} دج مبيع • <span className="text-rose-500">{Math.round(row.discount).toLocaleString()} دج دعم</span>
                        </span>
                      </div>
                      <div className="w-full bg-slate-100 h-3.5 rounded-full overflow-hidden flex">
                        <div className="bg-emerald-500 h-full rounded-r-full transition-all duration-700" style={{ width: `${row.revenuePct}%` }}></div>
                        {row.discountPct > 0 && (
                          <div className="bg-rose-500 h-full rounded-l-full transition-all duration-700" style={{ width: `${row.discountPct}%` }}></div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>

                <div className="flex items-center gap-4 text-[10px] text-slate-400 border-t border-slate-100 pt-3 mt-2 pr-1 font-sans">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-md bg-emerald-500"></span>
                    <span>قيمة الفاتورات الصافية المسجلة</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-md bg-rose-500"></span>
                    <span>الدعم المالي الممنوح عبر الكوبونات</span>
                  </div>
                </div>
              </div>
            );
          }

          if (sect.id === "composition_chart") {
            return (
              <div key="composition_chart" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs space-y-4 animate-fadeIn">
                <h3 className="font-black text-sm text-slate-800">تكوين مخزون الدواء المركزي (مباشر)</h3>
                <p className="text-[10px] text-slate-400 font-sans">حسب التصنيفات المعتمدة بالمستودع الاستراتيجي لولاية الطارف</p>

                <div className="flex items-center justify-center py-2 h-36">
                  <svg className="w-32 h-32 transform -rotate-90">
                    <circle cx="64" cy="64" r="50" fill="transparent" stroke="#E2E8F0" strokeWidth="12" />
                    <circle cx="64" cy="64" r="50" fill="transparent" stroke="#10B981" strokeWidth="12"
                      strokeDasharray={`${circleCircumference * generalFrac} ${circleCircumference * (1 - generalFrac)}`}
                    />
                    <circle cx="64" cy="64" r="50" fill="transparent" stroke="#EF4444" strokeWidth="12"
                      strokeDasharray={`${circleCircumference * emergencyFrac} ${circleCircumference * (1 - emergencyFrac)}`}
                      strokeDashoffset={-circleCircumference * generalFrac}
                    />
                    <circle cx="64" cy="64" r="50" fill="transparent" stroke="#F59E0B" strokeWidth="12"
                      strokeDasharray={`${circleCircumference * chronicFrac} ${circleCircumference * (1 - chronicFrac)}`}
                      strokeDashoffset={-circleCircumference * (generalFrac + emergencyFrac)}
                    />
                    <circle cx="64" cy="64" r="50" fill="transparent" stroke="#3B82F6" strokeWidth="12"
                      strokeDasharray={`${circleCircumference * antibioticFrac} ${circleCircumference * (1 - antibioticFrac)}`}
                      strokeDashoffset={-circleCircumference * (generalFrac + emergencyFrac + chronicFrac)}
                    />
                    <text x="64" y="68" fill="#1E293B" className="font-bold text-xs font-sans" textAnchor="middle" transform="rotate(90 64 64)">
                      {totalQuantity} وحدة
                    </text>
                  </svg>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-[10px] font-sans">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500"></span>
                    <span className="text-slate-500">عامة: {categoryCounts.general}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-500"></span>
                    <span className="text-slate-500">استعجالية: {categoryCounts.emergency}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500"></span>
                    <span className="text-slate-500">مزمنة: {categoryCounts.chronic}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-blue-500"></span>
                    <span className="text-slate-500">مضادات: {categoryCounts.antibiotic}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-indigo-500"></span>
                    <span className="text-slate-500">القلب: {categoryCounts.cardiac || 0}</span>
                  </div>
                </div>
              </div>
            );
          }

          return null;
        })}
      </div>

      {/* Dynamic Sections Render Section: Management Panels */}
      <div className="space-y-6 mt-6">
        {sectionConfig.map((sect) => {
          if (!sect.visible) return null;

          if (sect.id === "user_management") {
            return (
              <div key="user_management" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs space-y-5 animate-fadeIn">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Users className="w-5 h-5 text-emerald-600 animate-pulse" />
                    <div>
                      <h3 className="font-black text-sm text-slate-800">إدارة صلاحيات مستخدمي النظام والرقابة</h3>
                      <p className="text-[10px] text-slate-400 font-sans">بوابة الإدارة الشاملة لإنشاء وتعديل وحذف الحسابات وتحديد مستويات الأذونات</p>
                    </div>
                  </div>
                  <span className="text-[9.5px] bg-emerald-50 text-emerald-700 border border-emerald-100/80 rounded font-bold px-2.5 py-1">
                    إجمالي الحسابات: {users.length} حسابات نشطة
                  </span>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                  {/* Left Column: Registered Users Cards List */}
                  <div className="lg:col-span-12 xl:col-span-7 space-y-3.5 max-h-[500px] overflow-y-auto pr-1">
                    <h4 className="text-xs font-black text-slate-600 mb-1 flex items-center gap-1.5">
                      <span>👤 قائمة الحسابات والامتيازات الحالية</span>
                      <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full animate-ping"></span>
                    </h4>
                    {users.map((u) => (
                      <div 
                        key={u.id} 
                        className={`p-4 rounded-2xl border transition-all duration-200 hover:shadow-xs ${
                          u.status === "نشط" 
                            ? "bg-slate-50/70 border-slate-200 hover:border-emerald-200/50" 
                            : "bg-slate-50/30 border-slate-200/50 opacity-65"
                        }`}
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex items-center gap-2 flex-wrap">
                              <span className="font-black text-slate-800 text-xs">{u.name}</span>
                              <span className={`text-[9.5px] font-bold px-2 py-0.5 rounded-full ${
                                u.role === "pharmacist" 
                                  ? "bg-emerald-100 text-emerald-800" 
                                  : u.role === "inventory_manager"
                                  ? "bg-amber-100 text-amber-800"
                                  : "bg-slate-200 text-slate-700"
                              }`}>
                                {u.role === "pharmacist" 
                                  ? "👨‍⚕️ صيدلي معتمد" 
                                  : u.role === "inventory_manager"
                                  ? "📦 مدير المخزون"
                                  : "👁️ مراقب / مشاهد"}
                              </span>
                              {u.status === "نشط" ? (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 bg-emerald-500/15 text-emerald-600 rounded font-sans">نشط</span>
                              ) : (
                                <span className="text-[9px] font-bold px-1.5 py-0.5 bg-rose-500/10 text-rose-600 rounded font-sans">معطل مؤقتاً</span>
                              )}
                            </div>
                            
                            <p className="text-[11px] text-slate-500 flex items-center gap-1 flex-wrap font-sans">
                              <span>📧 {u.email}</span>
                              <span>•</span>
                              <span>📞 {u.phone}</span>
                            </p>
                            
                            <div className="text-[10.5px] text-slate-600 font-sans flex items-center gap-1">
                              <span className="font-bold text-emerald-950">المنشأة:</span>
                              <span>{u.pharmacy}</span>
                              <span className="text-slate-400 text-[10px] mr-2">تاريخ التسجيل: {u.dateAdded}</span>
                            </div>
                          </div>

                          <div className="flex items-center gap-1.5 self-end sm:self-center font-sans lg:pb-2">
                            <button 
                              onClick={() => startEditUser(u)}
                              className="p-1 px-3 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[10.5px] font-bold cursor-pointer transition-colors text-slate-600"
                              title="تعديل الحساب"
                            >
                              تعديل
                            </button>
                            {confirmDeleteUserId === u.id ? (
                              <div className="flex items-center gap-1">
                                <button
                                  type="button"
                                  onClick={() => deleteUser(u.id)}
                                  className="px-2 py-1 rounded-lg bg-rose-600 text-white text-[10px] font-bold cursor-pointer hover:bg-rose-700"
                                >
                                  تأكيد الحذف
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteUserId(null)}
                                  className="px-2 py-1 rounded-lg bg-slate-200 text-slate-700 text-[10px] font-bold cursor-pointer hover:bg-slate-300"
                                >
                                  إلغاء
                                </button>
                              </div>
                            ) : (
                              <button 
                                onClick={() => setConfirmDeleteUserId(u.id)}
                                className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer transition-colors"
                                title="حذف الحساب نهائياً"
                              >
                                <Trash2 className="w-4 h-4" />
                              </button>
                            )}
                          </div>
                        </div>

                        {/* User Permissions Badges */}
                        <div className="mt-3 pt-2.5 border-t border-slate-200/50 flex flex-wrap gap-1">
                          <span className="text-[9px] text-slate-400 font-bold ml-1.5 self-center">الصلاحيات كصندقة:</span>
                          {u.permissions.map((perm, pidx) => (
                            <span 
                              key={pidx} 
                              className="text-[9.5px] px-2 py-0.5 bg-slate-100 text-slate-600 rounded-md border border-slate-200/50 font-sans"
                            >
                              🔒 {perm}
                            </span>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Right Column: Add/Edit User Form Side */}
                  <div className="lg:col-span-12 xl:col-span-5 bg-emerald-50/40 p-5 rounded-2xl border border-emerald-100/60 space-y-4">
                    <div className="border-b border-emerald-100 pb-2">
                      <h4 className="text-xs font-black text-slate-800 font-sans">
                        {editingUserId ? "⚙️ تعديل وتحديث بيانات الحساب" : "✨ إنشاء وتسجيل حساب جديد في المنصة"}
                      </h4>
                      <p className="text-[10px] text-slate-400 mt-0.5 font-sans">عين للمستخدم دوراً مناسباً لمنحه أذونات تلقائية متوافقة.</p>
                    </div>

                    <form onSubmit={handleAddOrUpdateUser} className="space-y-3.5 text-xs font-sans">
                      {userFormError && (
                        <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-[11px] font-bold">
                          ⚠️ {userFormError}
                        </div>
                      )}
                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">الاسم الكامل للمستخدم:</label>
                        <input 
                          type="text" 
                          placeholder="مثال: د. أمين بن جلول"
                          value={userFormName}
                          onChange={(e) => setUserFormName(e.target.value)}
                          className="w-full bg-white border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2 focus:outline-hidden focus:border-emerald-500 font-sans"
                          required
                        />
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">البريد الإلكتروني:</label>
                          <input 
                            type="email" 
                            placeholder="username@sauverpharm.dz"
                            value={userFormEmail}
                            onChange={(e) => setUserFormEmail(e.target.value)}
                            className="w-full bg-white border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2 focus:outline-hidden focus:border-emerald-500 font-mono"
                            required
                          />
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">الهاتف الجوال:</label>
                          <input 
                            type="text" 
                            placeholder="0661 00 00 00"
                            value={userFormPhone}
                            onChange={(e) => setUserFormPhone(e.target.value)}
                            className="w-full bg-white border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2 focus:outline-hidden focus:border-emerald-500 font-mono"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">مستوى الصلاحية (الدور):</label>
                          <select
                            value={userFormRole}
                            onChange={(e) => setUserFormRole(e.target.value as any)}
                            className="w-full bg-white border border-slate-200 text-slate-800 text-[11px] rounded-xl px-2.5 py-2 focus:outline-hidden focus:border-emerald-500 font-sans font-bold cursor-pointer"
                          >
                            <option value="pharmacist">👨‍⚕️ صيدلاني (كامل العمليات)</option>
                            <option value="inventory_manager">📦 مدير مخازن (المخزون فقط)</option>
                            <option value="viewer">👁️ مراقب / مشاهد (قراءة فقط)</option>
                          </select>
                        </div>
                        <div>
                          <label className="text-[10px] font-bold text-slate-500 block mb-1">حالة الحساب الجارية:</label>
                          <select
                            value={userFormStatus}
                            onChange={(e) => setUserFormStatus(e.target.value)}
                            className="w-full bg-white border border-slate-200 text-slate-800 text-[11px] rounded-xl px-2.5 py-2 focus:outline-hidden focus:border-emerald-500 font-sans font-bold cursor-pointer"
                          >
                            <option value="نشط">🟢 نشط ومصرح له دخول</option>
                            <option value="معطل">🔴 معطل / مجمد</option>
                          </select>
                        </div>
                      </div>

                      <div>
                        <label className="text-[10px] font-bold text-slate-500 block mb-1">الصيدلية / المنشأة الموكل بها:</label>
                        <input 
                          type="text" 
                          placeholder="مثال: صيدلية المركز، أو مجمع التوزيع"
                          value={userFormPharmacy}
                          onChange={(e) => setUserFormPharmacy(e.target.value)}
                          className="w-full bg-white border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2 focus:outline-hidden focus:border-emerald-500 font-sans"
                        />
                      </div>

                      <div className="flex gap-2 pt-1 font-sans">
                        <button
                          type="submit"
                          className="flex-1 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2 rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer font-sans"
                        >
                          {editingUserId ? "تحديث وتعديل الحساب" : "إنشاء ونشر الحساب"}
                        </button>
                        
                        {editingUserId && (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingUserId(null);
                              setUserFormName("");
                              setUserFormEmail("");
                              setUserFormPhone("");
                              setUserFormRole("pharmacist");
                              setUserFormPharmacy("");
                              setUserFormStatus("نشط");
                            }}
                            className="bg-white border border-slate-300 hover:bg-slate-100 text-slate-700 font-bold text-[11.5px] px-3 py-1.5 rounded-xl transition-all cursor-pointer font-sans"
                          >
                            إلغاء
                          </button>
                        )}
                      </div>
                    </form>
                  </div>
                </div>
              </div>
            );
          }

          if (sect.id === "coupons_manager") {
            return (
              <div key="coupons_manager" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <Ticket className="w-5 h-5 text-emerald-600" />
                    <h3 className="font-black text-sm text-slate-800">إدارة القسائم والخصومات النشطة</h3>
                  </div>
                  <span className="text-[10px] text-slate-400 font-sans">تطبيق كوبونات جديدة للشباب والصيادلة</span>
                </div>

                {/* List of Existing Coupons (Persisted & Synced with Pharmacist POS) */}
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                  {coupons.map((coupon) => {
                    const isActive = coupon.status === "active" || (coupon.status as string) === "نشط";
                    return (
                      <div 
                        key={coupon.code} 
                        className={`p-3 rounded-2xl border flex items-center justify-between text-xs transition-colors ${
                          isActive 
                            ? "bg-slate-50 border-slate-200" 
                            : "bg-slate-50/50 border-slate-200/55 opacity-60"
                        }`}
                      >
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-black font-mono px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded">
                              {coupon.code}
                            </span>
                            <span className="text-[10px] text-slate-400 font-sans">({coupon.discountPercent}%)</span>
                            {isActive ? (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 bg-emerald-500/10 text-emerald-600 rounded">فعال</span>
                            ) : (
                              <span className="text-[9px] font-bold px-1.5 py-0.5 bg-slate-300 text-slate-600 rounded">معطل</span>
                            )}
                          </div>
                          <p className="text-[11px] text-slate-500 font-medium mt-1 font-sans">{coupon.description}</p>
                          <p className="text-[10px] text-emerald-700/80 mt-0.5 font-mono">مرات الاستعمال: {coupon.usageCount} عملية صرف</p>
                        </div>

                        <div className="flex items-center gap-1 font-sans">
                          <button 
                            type="button"
                            onClick={() => toggleCouponStatus(coupon.code)}
                            className="p-1 px-2 rounded-lg bg-white border border-slate-200 hover:bg-slate-100 text-[10px] font-bold cursor-pointer transition-colors text-slate-600"
                            title="تعديل الحالة"
                          >
                            {isActive ? "تعطيل" : "تفعيل"}
                          </button>
                          <button 
                            type="button"
                            onClick={() => deleteCoupon(coupon.code)}
                            className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-50 cursor-pointer transition-colors"
                            title="حذف نهائياً"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                {/* Add Coupon Form */}
                <form onSubmit={handleAddCoupon} className="bg-emerald-50/50 p-4 rounded-2xl border border-emerald-100/60 space-y-3">
                  <h4 className="text-xs font-black text-slate-700">إنشاء كوبون دعم جديد:</h4>
                  {couponFormError && (
                    <div className="p-2 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-[11px] font-bold">
                      ⚠️ {couponFormError}
                    </div>
                  )}
                  <div className="grid grid-cols-2 gap-3.5 font-sans">
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1 font-sans">رمز الكوبون (انجليزي):</label>
                      <input 
                        type="text" 
                        placeholder="مثال: FAST15"
                        value={newCouponCode}
                        onChange={(e) => setNewCouponCode(e.target.value)}
                        className="w-full bg-white border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2 focus:outline-hidden focus:border-emerald-500 font-mono tracking-wider animate-none"
                        required
                      />
                    </div>
                    <div>
                      <label className="text-[10px] font-bold text-slate-500 block mb-1 font-sans">نسبة التخفيض (%):</label>
                      <input 
                        type="number" 
                        min="1"
                        max="100"
                        value={newCouponPercent}
                        onChange={(e) => setNewCouponPercent(parseInt(e.target.value) || 10)}
                        className="w-full bg-white border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2 focus:outline-hidden focus:border-emerald-500 font-mono"
                        required
                      />
                    </div>
                  </div>
                  
                  <div>
                    <label className="text-[10px] font-bold text-slate-500 block mb-1 font-sans">وصف الكوبون وشروط الاستخدام باللغة العربية:</label>
                    <input 
                      type="text" 
                      placeholder="خصم 15% للفئات الأكثر فقراً..."
                      value={newCouponDesc}
                      onChange={(e) => setNewCouponDesc(e.target.value)}
                      className="w-full bg-white border border-slate-200 text-slate-800 text-xs rounded-xl px-3 py-2 focus:outline-hidden focus:border-emerald-500"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={couponSaving}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-xs py-2 rounded-xl transition-all shadow-sm flex items-center justify-center gap-1.5 cursor-pointer font-sans"
                  >
                    <Plus className="w-4 h-4" />
                    <span>{couponSaving ? "جاري الحفظ..." : "إضافة وتفعيل الكوبون الجديد"}</span>
                  </button>
                </form>
              </div>
            );
          }

          if (sect.id === "pharmacies_network") {
            return (
              <div key="pharmacies_network" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs space-y-4">
                <div className="flex justify-between items-center border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2">
                    <MapPin className="w-5 h-5 text-emerald-600" />
                    <h3 className="font-black text-sm text-slate-800">إدارة شبكة صيدليات ولاية الطارف</h3>
                  </div>
                  <span className="text-[9px] bg-amber-50 text-amber-700 border border-amber-200 rounded font-bold px-2 py-0.5 font-sans">
                    قاعدة بيانات الخريطة الطبية
                  </span>
                </div>

                {/* List of pharmacies */}
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                  {localPharmacies.map((pharm) => (
                    <div key={pharm.id} className="p-3 bg-slate-50 rounded-2xl border border-slate-200/80 flex items-center justify-between gap-2 text-xs">
                      <div className="space-y-0.5">
                        <div className="flex items-center gap-2 flex-wrap">
                          <h4 className="font-black text-slate-800">{pharm.name}</h4>
                          {pharm.district && (
                            <span className="bg-emerald-500/10 text-emerald-800 border border-emerald-100/50 rounded-lg font-sans px-2 py-0.5 text-[9px] font-bold">
                              بلدية: {pharm.district}
                            </span>
                          )}
                          <span className={`px-2 py-0.5 rounded-lg text-[9px] font-bold border ${
                            pharm.isOnDuty
                              ? "bg-emerald-100 text-emerald-900 border-emerald-200"
                              : "bg-slate-100 text-slate-600 border-slate-200"
                          }`}>
                            {pharm.isOnDuty ? i18n.onDutyBadge : i18n.regularHoursBadge}
                          </span>
                        </div>
                        <p className="text-[10.5px] text-slate-500 mt-0.5 font-sans">
                          {pharm.address} {pharm.dutySchedule ? `• ${pharm.dutySchedule}` : ""}
                        </p>
                        <p className="text-[10px] text-emerald-700 font-mono mt-1">📞 {pharm.phone || "—"} • GPS: ({(Number(pharm.lat) || 36.7686).toFixed(4)}, {(Number(pharm.lng) || 8.3134).toFixed(4)})</p>
                      </div>
                      
                      {onTogglePharmacyDuty ? (
                        <button
                          type="button"
                          disabled={togglingDutyId === pharm.id}
                          onClick={async () => {
                            setTogglingDutyId(pharm.id);
                            await onTogglePharmacyDuty(pharm.id, !pharm.isOnDuty);
                            setTogglingDutyId(null);
                          }}
                          className={`text-[10.5px] font-bold px-2.5 py-1.5 border rounded-xl font-sans shrink-0 cursor-pointer flex items-center gap-1 transition-colors ${
                            pharm.isOnDuty
                              ? "bg-emerald-600 text-white border-emerald-700 hover:bg-emerald-700"
                              : "bg-white text-slate-700 border-slate-300 hover:bg-slate-100"
                          }`}
                        >
                          <Clock className="w-3 h-3" />
                          <span>{pharm.isOnDuty ? "مناوبة نشطة" : "تفعيل المناوبة"}</span>
                        </button>
                      ) : (
                        <span className="text-[10px] font-bold px-2 py-1 bg-white border border-slate-200 rounded-lg text-slate-500 font-sans shrink-0">
                          متصل بالشبكة
                        </span>
                      )}
                    </div>
                  ))}
                </div>

                {/* Button to open add pharmacy modal */}
                <div className="pt-2">
                  <button
                    type="button"
                    onClick={() => setShowAddPharmacyModal(true)}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs py-2.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-1.5 cursor-pointer font-sans duration-200"
                  >
                    <Plus className="w-4 h-4 animate-pulse" />
                    <span>تسجيل صيدلية جديدة في نافذة منبثقة (Modal)</span>
                  </button>
                </div>
              </div>
            );
          }

          if (sect.id === "governance_log") {
            return (
              <div key="governance_log" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
                  <ClipboardList className="w-5 h-5 text-emerald-600" />
                  <div>
                    <h3 className="font-black text-sm text-slate-800">مراقب الحوكمة الدوائية وسجلات الأمان (Audit Logging)</h3>
                    <p className="text-[10px] text-slate-400 font-sans">سجل عمليات مديري النظام وصيادلة ولاية الطارف لرصد تبادل الأدوية التالفة والخسائر</p>
                  </div>
                </div>

                <div className="space-y-2 max-h-[240px] overflow-y-auto pr-1">
                  {liveAuditLogs.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500 font-sans">
                      لا توجد عمليات مسجلة بعد. ستظهر كل المبيعات والحجوزات والإشعارات البريدية تلقائياً هنا.
                    </div>
                  ) : (
                    liveAuditLogs.map((log) => (
                      <div key={log.id} className="flex justify-between items-start text-xs p-2.5 bg-slate-50 rounded-xl border border-slate-200 relative font-sans">
                        <div className="flex items-start gap-2.5">
                          <span className="text-[10px] font-mono text-slate-400 bg-slate-100 rounded px-1.5 py-0.5 shrink-0 block">{log.time}</span>
                          <div>
                            <p className="text-slate-700 font-medium leading-normal">{log.text}</p>
                            <span className="text-[9.5px] mt-1 text-slate-400 font-bold block">{log.user}</span>
                          </div>
                        </div>

                        <span className={`text-[9px] font-bold px-2 py-0.5 rounded-full shrink-0 ${
                          log.type === "sale" ? "bg-emerald-50 text-emerald-600" :
                          log.type === "reservation" ? "bg-blue-50 text-blue-600" :
                          "bg-purple-100 text-purple-700"
                        }`}>
                          {log.type === "sale" ? "مبيعات" :
                           log.type === "reservation" ? "حجز" :
                           "بريد"}
                        </span>
                      </div>
                    ))
                  )}
                </div>
              </div>
            );
          }

          if (sect.id === "email_notifications") {
            return (
              <div key="email_notifications" className="bg-white border border-emerald-100/60 p-5 rounded-3xl shadow-xs space-y-4">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
                  <div className="flex items-center gap-2.5">
                    <div className="p-2 bg-emerald-50 text-emerald-700 rounded-xl">
                      <Mail className="w-5 h-5" />
                    </div>
                    <div>
                      <h3 className="font-black text-sm text-slate-800">مركز إشعارات البريد الإلكتروني وإعادة المحاولة</h3>
                      <p className="text-[10.5px] text-slate-400 font-sans">
                        بريد استقبال الإدارة: <span className="font-mono font-bold text-emerald-700" dir="ltr">{emailNotifMeta.ownerEmail}</span>
                        {" • "}
                        المرسل الرسمي: <span className="font-mono font-bold text-slate-600" dir="ltr">{emailNotifMeta.sender}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 font-sans">
                    <span className={`text-[10px] font-bold px-2.5 py-1 rounded-full border ${
                      emailNotifMeta.smtpVerified
                        ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                        : emailNotifMeta.resendConfigured
                        ? "bg-sky-50 text-sky-800 border-sky-200"
                        : "bg-amber-50 text-amber-800 border-amber-200"
                    }`}>
                      {emailNotifMeta.smtpVerified
                        ? `SMTP متصل (${emailNotifMeta.smtpHost}:${emailNotifMeta.smtpPort})`
                        : emailNotifMeta.resendConfigured
                        ? "Resend API جاهز كبديل (SMTP يحتاج مصادقة)"
                        : `SMTP يحتاج مصادقة (${emailNotifMeta.smtpHost}:${emailNotifMeta.smtpPort})`}
                    </span>
                    <button
                      type="button"
                      onClick={fetchEmailNotifications}
                      disabled={loadingEmailNotifs}
                      className="text-[11px] font-bold px-3 py-1.5 bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingEmailNotifs ? "animate-spin" : ""}`} />
                      <span>تحديث السجل</span>
                    </button>
                  </div>
                </div>

                {!emailNotifMeta.smtpVerified && emailNotifMeta.smtpError && (
                  <div className="p-3 bg-amber-50 border border-amber-200 rounded-2xl text-[11px] text-amber-950 font-sans leading-relaxed">
                    <span className="font-black">تنبيه حالة Gmail SMTP: </span>
                    {emailNotifMeta.smtpError}
                    {emailNotifMeta.resendConfigured && (
                      <span className="block mt-1 text-sky-800 font-bold">
                        ✓ نظام Resend API البديل مفعّل وجاهز لتسليم الإشعارات تلقائياً عند تعذر Gmail SMTP.
                      </span>
                    )}
                  </div>
                )}

                {adminRetryFeedback && (
                  <div className="p-3 bg-slate-50 border border-slate-200 rounded-2xl text-[11px] text-slate-700 font-bold font-sans">
                    {adminRetryFeedback}
                  </div>
                )}

                <div className="grid grid-cols-3 gap-3 text-center font-sans">
                  <div className="bg-slate-50 border border-slate-200/70 rounded-2xl p-2.5">
                    <span className="text-[10px] text-slate-500 block font-bold">إجمالي الإشعارات</span>
                    <span className="text-base font-black text-slate-800 font-mono">{emailNotifMeta.stats.total}</span>
                  </div>
                  <div className="bg-emerald-50/70 border border-emerald-200/70 rounded-2xl p-2.5">
                    <span className="text-[10px] text-emerald-700 block font-bold">تم الإرسال بنجاح</span>
                    <span className="text-base font-black text-emerald-700 font-mono">{emailNotifMeta.stats.sent}</span>
                  </div>
                  <div className="bg-rose-50/70 border border-rose-200/70 rounded-2xl p-2.5">
                    <span className="text-[10px] text-rose-700 block font-bold">فشل / بانتظار إعادة المحاولة</span>
                    <span className="text-base font-black text-rose-700 font-mono">{emailNotifMeta.stats.failed}</span>
                  </div>
                </div>

                <div className="space-y-2.5 max-h-[300px] overflow-y-auto pr-1">
                  {emailNotifications.length === 0 ? (
                    <div className="p-6 text-center bg-slate-50 rounded-2xl border border-dashed border-slate-200 text-xs text-slate-500 font-sans">
                      لا توجد إشعارات بريدية مسجلة حالياً في السجل المركزي. سيتم تسجيل كل رسالة "تواصل معنا" أو "تقييم" أو "حجز" هنا تلقائياً.
                    </div>
                  ) : (
                    emailNotifications.map((item) => {
                      const lockKey = `${item.sourceType}:${item.sourceId}`;
                      const isRetrying = retryingNotifKey === lockKey;
                      const typeLabel =
                        item.sourceType === "contact"
                          ? "تواصل معنا"
                          : item.sourceType === "evaluation"
                          ? "تقييم المنصة"
                          : "حجز دواء";

                      return (
                        <div key={item.id} className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-2 text-xs font-sans">
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="space-y-0.5">
                              <div className="flex items-center gap-2 flex-wrap">
                                <span className="text-[10px] font-black px-2 py-0.5 rounded-lg bg-emerald-100 text-emerald-800">
                                  {typeLabel}
                                </span>
                                <span className="font-black text-slate-800">{item.subject}</span>
                              </div>
                              <div className="text-[10.5px] text-slate-500 flex flex-wrap items-center gap-2">
                                {item.sourceMeta?.senderName && <span>المرسل: <strong>{item.sourceMeta.senderName}</strong></span>}
                                {item.sourceMeta?.replyToEmail && (
                                  <span className="font-mono text-emerald-700" dir="ltr">
                                    Reply-To: {item.sourceMeta.replyToEmail}
                                  </span>
                                )}
                                <span className="font-mono" dir="ltr">Attempts: {item.attempts}</span>
                              </div>
                            </div>

                            <div className="flex items-center gap-2 shrink-0">
                              {item.status === "sent" ? (
                                <span className="text-[10px] font-black px-2.5 py-1 rounded-xl bg-emerald-100 text-emerald-800 border border-emerald-200">
                                  تم الإرسال ✓
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={Boolean(retryingNotifKey)}
                                  onClick={() => handleAdminRetryNotification(item.sourceType, item.sourceId)}
                                  className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white rounded-xl text-[11px] font-black flex items-center gap-1.5 cursor-pointer transition-colors"
                                >
                                  {isRetrying ? (
                                    <>
                                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                                      <span>جاري الإرسال...</span>
                                    </>
                                  ) : (
                                    <>
                                      <RefreshCw className="w-3.5 h-3.5" />
                                      <span>إعادة المحاولة</span>
                                    </>
                                  )}
                                </button>
                              )}
                            </div>
                          </div>

                          {item.sourceMeta?.messagePreview && (
                            <p className="text-[11px] text-slate-600 bg-white p-2.5 rounded-xl border border-slate-200/60 line-clamp-2">
                              {item.sourceMeta.messagePreview}
                            </p>
                          )}

                          {item.error && item.status !== "sent" && (
                            <p className="text-[10.5px] text-rose-700 bg-rose-50 px-2.5 py-1.5 rounded-xl border border-rose-200/70">
                              سبب الفشل: {item.error}
                            </p>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            );
          }

          return null;
        })}
      </div>

      {/* MODAL: ADD NEW PHARMACY */}
        {showAddPharmacyModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            <div 
              onClick={() => setShowAddPharmacyModal(false)}
              className="absolute inset-0 bg-black/60 backdrop-blur-xs"
            />
            <div 
              className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl relative text-right z-10 overflow-hidden border border-slate-100"
            >
              {/* Header */}
              <div className="border-b pb-3 mb-4 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <span className="p-1 px-2.5 bg-emerald-100 text-emerald-800 rounded-lg text-xs font-black">🏢 صيدلية جديدة</span>
                  <h3 className="font-bold text-lg text-slate-800">إضافة صيدلية جديدة لشبكة ولاية الطارف</h3>
                </div>
                <button 
                  type="button" 
                  onClick={() => setShowAddPharmacyModal(false)}
                  className="text-slate-400 hover:text-slate-600 text-xs font-bold font-mono transition-colors"
                >
                  ✕
                </button>
              </div>

              {/* Form */}
              <form onSubmit={handleAddPharmacy} className="space-y-4">
                {pharmacyFormError && (
                  <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold">
                    ⚠️ {pharmacyFormError}
                  </div>
                )}
                
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* Name */}
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1 block">اسم الصيدلية الرسمي:</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: صيدلية الأمل"
                      value={newPharmName}
                      onChange={(e) => setNewPharmName(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                    />
                  </div>

                  {/* Phone */}
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1 block">رقم الهاتف:</label>
                    <input
                      type="text"
                      placeholder="مثال: 038 60 45 12"
                      value={newPharmPhone}
                      onChange={(e) => setNewPharmPhone(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 font-mono text-left"
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* District / البلدية */}
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1 block">البلدية / الدائرة التابعة:</label>
                    <select
                      value={newPharmDistrict}
                      onChange={(e) => setNewPharmDistrict(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 font-bold text-slate-700"
                    >
                      <option value="الطارف">الطارف مركز</option>
                      <option value="القالة">القالة الساحلية</option>
                      <option value="بوثلجة">بوثلجة</option>
                      <option value="الشط">بلدية الشط</option>
                      <option value="الذرعان">دائرة الذرعان</option>
                      <option value="البسباس">البسباس</option>
                      <option value="بوحجار">بوحجار الجبلية</option>
                    </select>
                  </div>

                  {/* Detailed Address */}
                  <div>
                    <label className="text-xs font-bold text-slate-500 mb-1 block">العنوان بالتفصيل:</label>
                    <input
                      type="text"
                      required
                      placeholder="حي 500 مسكن، الطارف"
                      value={newPharmAddress}
                      onChange={(e) => setNewPharmAddress(e.target.value)}
                      className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                    />
                  </div>
                </div>

                {/* GPS Coordinates */}
                <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                      📍 الإحداثيات الجغرافية (GPS Coordinates)
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        // El Taref Center average lat: 36.7686, lng: 8.3134
                        const randomLat = (36.7200 + Math.random() * 0.15).toFixed(4);
                        const randomLng = (8.2500 + Math.random() * 0.2).toFixed(4);
                        setNewPharmLat(randomLat);
                        setNewPharmLng(randomLng);
                      }}
                      className="text-[10px] bg-emerald-50 hover:bg-emerald-100 text-emerald-700 font-bold px-2 rounded-lg py-1 cursor-pointer transition-colors"
                    >
                      🎲 توليد عشوائي دقيق
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3">
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">خط العرض (Latitude)</label>
                      <input
                        type="number"
                        step="0.000001"
                        required
                        value={newPharmLat}
                        onChange={(e) => setNewPharmLat(e.target.value)}
                        className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                      />
                    </div>
                    <div>
                      <label className="text-[10px] text-slate-400 block mb-0.5">خط الطول (Longitude)</label>
                      <input
                        type="number"
                        step="0.000001"
                        required
                        value={newPharmLng}
                        onChange={(e) => setNewPharmLng(e.target.value)}
                        className="w-full p-2 bg-white border border-slate-200 rounded-lg text-xs font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Info Note */}
                <p className="text-[10px] text-slate-400 leading-normal">
                  ملاحظة: الصيدلية المضافة ستُعرض فوراً على الخريطة والجداول، وسيتم حساب المسافات الطبية تلقائياً لجميع المرضى والمستهلكين عند تصفح المنصة.
                </p>

                {/* Actions */}
                <div className="flex justify-end gap-2 pt-3 border-t">
                  <button
                    type="button"
                    onClick={() => setShowAddPharmacyModal(false)}
                    className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer transition-colors"
                  >
                    إلغاء الأمر
                  </button>
                  <button
                    type="submit"
                    className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer transition-colors shadow-sm"
                  >
                    تأكيد وحفظ الصيدلية الجديدة
                  </button>
                </div>

              </form>
            </div>
          </div>
        )}

    </div>
  );
}
