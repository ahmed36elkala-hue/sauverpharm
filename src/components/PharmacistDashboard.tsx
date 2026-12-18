import React, { useState, useEffect } from "react";
import { 
  Package, PlusCircle, Trash, Edit, CheckCircle2, AlertOctagon, 
  Search, TrendingUp, DollarSign, Bell, Layers, Users, Calendar, 
  TrendingDown, ShoppingCart, RefreshCw, FileText, Sparkles,
  Settings, SlidersHorizontal, Eye, EyeOff, ArrowUp, ArrowDown, ArrowLeft, ArrowRight,
  QrCode, Download, Printer, Plus, Minus, FileSpreadsheet, ChevronDown,
  Clock, Truck, Activity, ArrowLeftRight, ShieldCheck
} from "lucide-react";
import {
  Medicine,
  Sale,
  Supplier,
  Reservation,
  Alert,
  Coupon,
  Pharmacy,
  StockMovement,
  StockMovementType,
  StorageCapabilities,
  PharmacistApprovedAlternative,
  StockForecastItem,
  PredictiveAnalyticsSummary,
} from "../types";
import SmartAnalyst from "./SmartAnalyst";
import MonthlySalesChart from "./MonthlySalesChart";
import { generateSaidalBox } from "../utils/proceduralImage";
import { exportInventoryToCsv, exportInventoryToExcel, exportMovementsToCsv } from "../utils/inventoryExport";
import { computeMedicineForecasts, buildPredictiveAnalyticsSummary } from "../utils/predictiveAnalytics";
import {
  generateSyntheticPharmacyDataset,
  SYNTHETIC_DISCLAIMER_AR,
  SyntheticScenarioType,
} from "../utils/syntheticDataGenerator";
import {
  matchesMedicineSearch,
  summarizeBatchAvailability,
  formatFreshnessLabel,
} from "../services/medicineDomain";
import { APP_TEXT } from "../utils/i18n";
import { getApiUrl } from "../utils/api";
import { motion, AnimatePresence } from "motion/react";
import QrCodeScannerModal from "./QrCodeScannerModal";

interface PharmacistDashboardProps {
  medicines: Medicine[];
  sales: Sale[];
  suppliers: Supplier[];
  reservations: Reservation[];
  alerts: Alert[];
  coupons?: Coupon[];
  pharmacies?: Pharmacy[];
  stockMovements?: StockMovement[];
  storageCapabilities?: StorageCapabilities | null;
  authToken?: string | null;
  onRefresh: () => void;
  onModifyMedicine: (action: "add" | "edit" | "delete", med: Partial<Medicine>) => Promise<boolean | void>;
  onRegisterSale: (medicineId: string, qty: number, discountAmount?: number, couponApplied?: string) => Promise<boolean>;
  onModifySupplier: (action: "add" | "delete", supplier: Partial<Supplier>) => Promise<void>;
  onUpdateReservation: (id: string, status: Reservation["status"]) => Promise<void>;
  onRecordStockMovement?: (payload: {
    medicineId: string;
    type: StockMovementType;
    quantity: number;
    batchNumber?: string;
    expiryDate?: string;
    reason?: string;
    supplierName?: string;
  }) => Promise<boolean>;
  onTogglePharmacyDuty?: (pharmacyId: string, isOnDuty: boolean, dutySchedule?: string) => Promise<boolean>;
  language?: "ar" | "fr" | "en";
}

const dashboardTranslations = {
  ar: {
    totalSales: "إجمالي المبيعات",
    stableToday: "مستقر اليوم",
    currency: "دج",
    registeredMeds: "باقة الأدوية المسجلة",
    medsCategory: "صنف",
    shelvesOrganized: "تم ترتيب الأرفف",
    damagedExpired: "تالف/منتهي الصلاحية",
    requireIsolation: "يتطلب العزل فوراً",
    medCount: "أدوية",
    medCountSingle: "دواء",
    criticalStock: "المخزون الحرج والنقص",
    needStockUpdate: "تحتاج التزويد بالمخزون",
    
    // Customize panel
    custPanelTitle: "⚙️ لوحة التحكم في الهيكل والعرض للصيدليات",
    custPanelDesc: "قم بتخصيص ظهور البطاقات والتبويبات وترتيبها الفوري لتطوير بيئة عملك اليومية والتحكم السلس.",
    resetBtn: "إستعادة الوضع الافتراضي 🔄",
    statCardsCustHeader: "📊 ترتيب وإخفاء بطاقات الإحصائيات (الأرقام الكبرى)",
    tabSecCustHeader: "📑 ترتيب وإخفاء التبويبات والأقسام الرئيسية للمنصة",
    arrowTip: "اضغط على الأسهم للترتيب",
    hide: "إخفاء",
    show: "إظهار",
    
    // Top alert banner
    recommendationTitle: "💡 المساعد الذكي يقترح الإجراء الترويجي للمخزون!",
    recommendationDescOnNearExpiry: "يعرض النظام وجود حزم من دواء الأموكسيسيلين وأدوية أخرى قريبة للانتهاء. نقترح توليد كوبونات ترويجية مع خصم 45% فوراً لتصريف المبيعات للعيادات والحد من فاقد الإهلاك.",
    activateProposedAction: "تفعيل الإجراءات المقترحة ⚡"
  },
  fr: {
    totalSales: "Total des Ventes",
    stableToday: "Stable aujourd'hui",
    currency: "DZD",
    registeredMeds: "Médicaments Enregistrés",
    medsCategory: "types",
    shelvesOrganized: "Étagères organisées",
    damagedExpired: "Périmé / Perdu",
    requireIsolation: "Nécessite isolation immédiate",
    medCount: "médicament(s)",
    medCountSingle: "médicament",
    criticalStock: "Stock Critique & Ruptures",
    needStockUpdate: "Alimentation requise",
    
    custPanelTitle: "⚙️ Tableau de Personnalisation de l'Interface",
    custPanelDesc: "Personnalisez l'affichage des cartes et des onglets et leur ordre pour optimiser votre flux de travail quotidien.",
    resetBtn: "Réinitialiser aux paramètres d'origine 🔄",
    statCardsCustHeader: "📊 Trier & masquer les cartes de statistiques (Grands chiffres)",
    tabSecCustHeader: "📑 Trier & masquer les onglets principaux de la plateforme",
    arrowTip: "Cliquez sur les flèches pour trier",
    hide: "Masquer",
    show: "Afficher",
    
    recommendationTitle: "💡 Recommandation intelligente d'actions de stock !",
    recommendationDescOnNearExpiry: "Le système détecte des lots d'Amoxicilline et d'autres médicaments proches de l'expiration. Nous suggérons de générer des coupons promotionnels à -45% pour booster l'écoulement.",
    activateProposedAction: "Activer les actions suggérées ⚡"
  },
  en: {
    totalSales: "Total Sales",
    stableToday: "Stable Today",
    currency: "DZD",
    registeredMeds: "Registered Medicines",
    medsCategory: "classes",
    shelvesOrganized: "Shelves organized",
    damagedExpired: "Damaged / Expired",
    requireIsolation: "Requires immediate isolation",
    medCount: "meds",
    medCountSingle: "med",
    criticalStock: "Critical Stock & Deficit",
    needStockUpdate: "Replenishment needed",
    
    custPanelTitle: "⚙️ Interface Layout Control Panel",
    custPanelDesc: "Customize the visibility and order of stat cards and main section tabs to match your ideal pharmacy workflows.",
    resetBtn: "Reset to Default Layout 🔄",
    statCardsCustHeader: "📊 Order & Hide Statistics Cards (Key Metrics)",
    tabSecCustHeader: "📑 Order & Hide Platform Main Section Tabs",
    arrowTip: "Click arrows to order",
    hide: "Hide",
    show: "Show",
    
    recommendationTitle: "💡 Smart Assistant Suggests Stock Clearance Action!",
    recommendationDescOnNearExpiry: "System detected batches of Amoxicillin & other medicines nearing expiry. We suggest generating immediate promo coupons with up to 45% discount to clear stock.",
    activateProposedAction: "Activate Proposed Actions ⚡"
  }
};

export default function PharmacistDashboard({
  medicines,
  sales,
  suppliers,
  reservations,
  alerts,
  coupons = [],
  pharmacies = [],
  stockMovements = [],
  storageCapabilities = null,
  authToken = null,
  onRefresh,
  onModifyMedicine,
  onRegisterSale,
  onModifySupplier,
  onUpdateReservation,
  onRecordStockMovement,
  onTogglePharmacyDuty,
  language = "ar",
}: PharmacistDashboardProps) {
  const dTrans = dashboardTranslations[language] || dashboardTranslations.ar;
  const i18n = APP_TEXT[language] || APP_TEXT.ar;

  // Dynamic dynamic tab / stats text resolution based on selected language
  const getTabLabel = (id: string) => {
    const tabs: Record<string, Record<string, string>> = {
      inventory: {
        ar: "إدارة المخزون المالي والأرفف",
        fr: "Gestion des stocks & étagères",
        en: "Stock & Shelf Management"
      },
      movements: {
        ar: "حركات المخزون والدفعات",
        fr: "Mouvements & Lots",
        en: "Stock Movements & Batches"
      },
      sales: {
        ar: "باصات المبيعات والفواتير",
        fr: "Ventes & Facturation",
        en: "Sales & Billing"
      },
      reservations: {
        ar: "حجوزات المرضى الاستعجالية",
        fr: "Réservations de patients",
        en: "Patient Bookings"
      },
      suppliers: {
        ar: "الموردون وطلبيات الشراء",
        fr: "Fournisseurs & Commandes",
        en: "Suppliers & Purchase"
      },
      ai: {
        ar: "تحليل الذكاء الاصطناعي (Gemini)",
        fr: "Analyse IA (Gemini)",
        en: "AI Analysis (Gemini)"
      },
      forecast: {
        ar: "التنبؤ وكفاية المخزون",
        fr: "Prévision & Couverture",
        en: "Stock Forecast & Reorder"
      },
      alerts: {
        ar: "صندوق تنبيهات المخاطر",
        fr: "Alertes de risque",
        en: "Risk Alerts Box"
      }
    };
    return tabs[id]?.[language] || tabs[id]?.ar;
  };

  const getStatLabel = (id: string) => {
    const stats: Record<string, Record<string, string>> = {
      sales: {
        ar: "إجمالي مبيعات الصيدلية",
        fr: "Total des ventes de pharmacie",
        en: "Total Pharmacy Sales"
      },
      registered: {
        ar: "باقة الأدوية المسجلة",
        fr: "Médicaments enregistrés",
        en: "Registered Medicines"
      },
      expired: {
        ar: "تالف/منتهي الصلاحية",
        fr: "Périmé / Perdu",
        en: "Expired / Loss"
      },
      low_stock: {
        ar: "المخزون الحرج والنقص",
        fr: "Stock critique & Ruptures",
        en: "Critical Stock & Deficit"
      }
    };
    return stats[id]?.[language] || stats[id]?.ar;
  };
  const [activeTab, setActiveTab] = useState<"inventory" | "movements" | "sales" | "suppliers" | "reservations" | "forecast" | "ai" | "alerts">("inventory");
  const [leadTimeDays, setLeadTimeDays] = useState<number>(3);
  const [targetCoverageDays, setTargetCoverageDays] = useState<number>(15);
  const [forecastFilter, setForecastFilter] = useState<"all" | "action_needed" | "critical" | "warning">("all");
  const [dataMode, setDataMode] = useState<"real_only" | "sandbox_simulation">("real_only");
  const [sandboxScenario, setSandboxScenario] = useState<SyntheticScenarioType>("balanced");
  const [remotePredictiveSummary, setRemotePredictiveSummary] = useState<PredictiveAnalyticsSummary | null>(null);
  const [loadingForecastApi, setLoadingForecastApi] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    if (!authToken) {
      setRemotePredictiveSummary(null);
      return;
    }
    setLoadingForecastApi(true);
    fetch(
      getApiUrl(
        `/api/analytics/predictive?mode=${dataMode}&scenario=${sandboxScenario}&leadTimeDays=${leadTimeDays}&targetCoverageDays=${targetCoverageDays}`
      ),
      { headers: { Authorization: `Bearer ${authToken}` } }
    )
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.medicineForecasts)) {
          setRemotePredictiveSummary(data);
        }
      })
      .catch(() => {
        if (!cancelled) setRemotePredictiveSummary(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingForecastApi(false);
      });
    return () => {
      cancelled = true;
    };
  }, [authToken, dataMode, sandboxScenario, leadTimeDays, targetCoverageDays, medicines.length, sales.length]);

  const localPredictiveSummary: PredictiveAnalyticsSummary = React.useMemo(() => {
    if (dataMode === "sandbox_simulation") {
      const synthetic = generateSyntheticPharmacyDataset({
        scenario: sandboxScenario,
        daysHistory: 42,
        seed: 202621,
      });
      return buildPredictiveAnalyticsSummary({
        medicines: synthetic.medicines,
        sales: synthetic.sales,
        reservations: [],
        pharmacies: [],
        demandSignals: synthetic.demandSignals,
        dailySeriesByMedicine: synthetic.dailySeriesByMedicine,
        leadTimeDays,
        targetCoverageDays,
        dataMode: "sandbox_simulation",
      });
    }
    return buildPredictiveAnalyticsSummary({
      medicines,
      sales,
      reservations,
      pharmacies: [],
      leadTimeDays,
      targetCoverageDays,
      dataMode: "real_only",
    });
  }, [dataMode, sandboxScenario, medicines, sales, reservations, leadTimeDays, targetCoverageDays]);

  const activeForecastSummary =
    remotePredictiveSummary && remotePredictiveSummary.dataMode === dataMode
      ? remotePredictiveSummary
      : localPredictiveSummary;

  const medicineForecasts: StockForecastItem[] = React.useMemo(() => {
    if (activeForecastSummary?.medicineForecasts?.length) {
      return activeForecastSummary.medicineForecasts;
    }
    return computeMedicineForecasts({
      medicines,
      sales,
      reservations,
      leadTimeDays,
      targetCoverageDays,
    });
  }, [activeForecastSummary, medicines, sales, reservations, leadTimeDays, targetCoverageDays]);

  const forecastMap = React.useMemo(() => {
    const map = new Map<string, StockForecastItem>();
    if (dataMode === "real_only") {
      medicineForecasts.forEach((f) => map.set(f.medicineId, f));
    } else {
      computeMedicineForecasts({
        medicines,
        sales,
        reservations,
        leadTimeDays,
        targetCoverageDays,
      }).forEach((f) => map.set(f.medicineId, f));
    }
    return map;
  }, [medicineForecasts, dataMode, medicines, sales, reservations, leadTimeDays, targetCoverageDays]);

  const forecastActionCount = medicineForecasts.filter(
    (f) => f.riskLevel === "critical" || f.riskLevel === "warning"
  ).length;
  
  // Dashboard Customization
  const [showCustomizePanel, setShowCustomizePanel] = useState(false);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const [statConfig, setStatConfig] = useState<Array<{ id: string; label: string; visible: boolean }>>(() => {
    const saved = localStorage.getItem("sauver_pharmacist_stats_v1");
    if (saved) {
      try { return JSON.parse(saved); } catch (e) {}
    }
    return [
      { id: "sales", label: "إجمالي مبيعات الصيدلية", visible: true },
      { id: "registered", label: "باقة الأدوية المسجلة", visible: true },
      { id: "expired", label: "تالف/منتهي الصلاحية", visible: true },
      { id: "low_stock", label: "المخزون الحرج والنقص", visible: true }
    ];
  });

  const [tabConfig, setTabConfig] = useState<Array<{ id: string; label: string; visible: boolean }>>(() => {
    const saved = localStorage.getItem("sauver_pharmacist_tabs_v1");
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) {
          let next = [...parsed];
          if (!next.some((t: any) => t?.id === "movements")) {
            const invIdx = next.findIndex((t: any) => t?.id === "inventory");
            const movTab = { id: "movements", label: "حركات المخزون والدفعات", visible: true };
            if (invIdx >= 0) next.splice(invIdx + 1, 0, movTab);
            else next.unshift(movTab);
          }
          if (!next.some((t: any) => t?.id === "forecast")) {
            const idx = next.findIndex((t: any) => t?.id === "ai");
            const forecastTab = { id: "forecast", label: "التنبؤ وكفاية المخزون", visible: true };
            if (idx >= 0) next.splice(idx, 0, forecastTab);
            else next.push(forecastTab);
          }
          return next;
        }
      } catch (e) {}
    }
    return [
      { id: "inventory", label: "إدارة المخزون المالي والأرفف", visible: true },
      { id: "movements", label: "حركات المخزون والدفعات", visible: true },
      { id: "sales", label: "باصات المبيعات والفواتير", visible: true },
      { id: "reservations", label: "حجوزات المرضى الاستعجالية", visible: true },
      { id: "suppliers", label: "الموردون وطلبيات الشراء", visible: true },
      { id: "forecast", label: "التنبؤ وكفاية المخزون", visible: true },
      { id: "ai", label: "تحليل الذكاء الاصطناعي (Gemini)", visible: true },
      { id: "alerts", label: "صندوق تنبيهات المخاطر", visible: true }
    ];
  });

  useEffect(() => {
    const currentTabObj = tabConfig.find(t => t.id === activeTab);
    if (currentTabObj && !currentTabObj.visible) {
      const firstVisible = tabConfig.find(t => t.visible);
      if (firstVisible) {
        setActiveTab(firstVisible.id as any);
      }
    }
  }, [tabConfig, activeTab]);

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
    localStorage.setItem("sauver_pharmacist_stats_v1", JSON.stringify(updated));
  };

  const handleMoveStat = (index: number, direction: 'up' | 'down') => {
    const updated = moveItem(statConfig, index, direction);
    setStatConfig(updated);
    localStorage.setItem("sauver_pharmacist_stats_v1", JSON.stringify(updated));
  };

  const handleToggleTabVisibility = (id: string) => {
    const updated = tabConfig.map(t => t.id === id ? { ...t, visible: !t.visible } : t);
    setTabConfig(updated);
    localStorage.setItem("sauver_pharmacist_tabs_v1", JSON.stringify(updated));
  };

  const handleMoveTab = (index: number, direction: 'up' | 'down') => {
    const updated = moveItem(tabConfig, index, direction);
    setTabConfig(updated);
    localStorage.setItem("sauver_pharmacist_tabs_v1", JSON.stringify(updated));
  };

  const resetCustomizer = () => {
    const defaultStats = [
      { id: "sales", label: "إجمالي مبيعات الصيدلية", visible: true },
      { id: "registered", label: "باقة الأدوية المسجلة", visible: true },
      { id: "expired", label: "تالف/منتهي الصلاحية", visible: true },
      { id: "low_stock", label: "المخزون الحرج والنقص", visible: true }
    ];
    const defaultTabs = [
      { id: "inventory", label: "إدارة المخزون المالي والأرفف", visible: true },
      { id: "movements", label: "حركات المخزون والدفعات", visible: true },
      { id: "sales", label: "باصات المبيعات والفواتير", visible: true },
      { id: "reservations", label: "حجوزات المرضى الاستعجالية", visible: true },
      { id: "suppliers", label: "الموردون وطلبيات الشراء", visible: true },
      { id: "forecast", label: "التنبؤ وكفاية المخزون", visible: true },
      { id: "ai", label: "تحليل الذكاء الاصطناعي (Gemini)", visible: true },
      { id: "alerts", label: "صندوق تنبيهات المخاطر", visible: true }
    ];
    setStatConfig(defaultStats);
    setTabConfig(defaultTabs);
    localStorage.setItem("sauver_pharmacist_stats_v1", JSON.stringify(defaultStats));
    localStorage.setItem("sauver_pharmacist_tabs_v1", JSON.stringify(defaultTabs));
  };
  
  // Search & Filter States
  const [searchTerm, setSearchTerm] = useState("");
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<string>("all");
  const [expiryWarningFilter, setExpiryWarningFilter] = useState<string>("all");
  const [expandedBatchMedIds, setExpandedBatchMedIds] = useState<Record<string, boolean>>({});
  const [togglingDutyId, setTogglingDutyId] = useState<string | null>(null);

  // Stock Movement Ledger Form & Filters
  const [movementForm, setMovementForm] = useState<{
    medicineId: string;
    type: StockMovementType;
    quantity: number;
    batchNumber: string;
    expiryDate: string;
    supplierName: string;
    reason: string;
  }>({
    medicineId: "",
    type: "in",
    quantity: 10,
    batchNumber: "",
    expiryDate: "",
    supplierName: "",
    reason: "",
  });
  const [movementSubmitting, setMovementSubmitting] = useState(false);
  const [movementSearch, setMovementSearch] = useState("");
  const [movementTypeFilter, setMovementTypeFilter] = useState<"all" | StockMovementType>("all");

  // Form states for adding medicine
  const [showAddModal, setShowAddModal] = useState(false);
  const [editingMed, setEditingMed] = useState<Medicine | null>(null);
  const [newMedForm, setNewMedForm] = useState({
    name: "",
    activeIngredient: "",
    dosageForm: "",
    batchNumber: "",
    price: 0,
    quantity: 0,
    expiryDate: "",
    barcode: "",
    manufacturer: "Saidal", // set standard Algerian brand Saidal as default manufacturer
    category: "general" as Medicine["category"],
    isEmergency: false,
    rackLocation: "",
    imageUrl: "",
    pharmacistApprovedAlternatives: [] as PharmacistApprovedAlternative[],
  });
  const [altDraft, setAltDraft] = useState({
    alternativeName: "",
    activeIngredient: "",
    dosageForm: "",
    note: "",
  });

  // Image Upload & Generation States
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [imageGenError, setImageGenError] = useState("");

  const handleImageUploadLocal = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onloadend = () => {
      if (typeof reader.result === "string") {
        setNewMedForm(prev => ({ ...prev, imageUrl: reader.result as string }));
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateGeminiImage = async () => {
    if (!newMedForm.name) {
      setImageGenError("يرجى كتابة اسم الدواء أولاً لتتمكن من توليد صورة مخصصة له.");
      return;
    }
    setIsGeneratingImage(true);
    setImageGenError("");
    try {
      const res = await fetch(getApiUrl("/api/gemini/generate-medicine-image"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: newMedForm.name,
          manufacturer: newMedForm.manufacturer || "Saidal",
          category: newMedForm.category
        })
      });
      if (res.ok) {
        const data = await res.json().catch(() => ({}));
        if (data.imageUrl) {
          setNewMedForm(prev => ({ ...prev, imageUrl: data.imageUrl }));
        }
      } else {
        const data = await res.json().catch(() => ({}));
        setImageGenError(data.error || "فشل توليد الصورة");
      }
    } catch (err: any) {
      console.warn("Gemini image gen error", err);
      setImageGenError("حدث خطأ في الاتصال بالشبكة.");
    } finally {
      setIsGeneratingImage(false);
    }
  };

  const handleApplyProceduralImage = () => {
    const svgDataUrl = generateSaidalBox(newMedForm.name, newMedForm.manufacturer || "Saidal", newMedForm.category, newMedForm.barcode || "3400935570535");
    setNewMedForm(prev => ({ ...prev, imageUrl: svgDataUrl }));
  };

  // Sales Form States
  const [selectedMedId, setSelectedMedId] = useState("");
  const [saleQty, setSaleQty] = useState(1);
  const [invoiceCart, setInvoiceCart] = useState<Array<{ medicine: Medicine; qty: number }>>([]);
  const [salesMessage, setSalesMessage] = useState({ type: "", text: "" });

  // Discount & Coupon State
  const [couponInput, setCouponInput] = useState("");
  const [activeCoupon, setActiveCoupon] = useState<{ code: string; discountPercent: number; description: string } | null>(null);
  const [manualDiscountPercent, setManualDiscountPercent] = useState<number>(0);
  const [manualDiscountDinar, setManualDiscountDinar] = useState<number>(0);
  const [couponError, setCouponError] = useState("");
  const [couponSuccess, setCouponSuccess] = useState("");
  const [lastReceipt, setLastReceipt] = useState<{
    receiptNo: string;
    date: string;
    items: Array<{ name: string; qty: number; unitPrice: number; total: number }>;
    subtotal: number;
    discount: number;
    netTotal: number;
    couponLabel?: string;
  } | null>(null);

  const AVAILABLE_COUPONS = coupons.length > 0
    ? coupons.filter((c) => c.status === "active").map((c) => ({
        code: c.code,
        discountPercent: c.discountPercent,
        description: c.description,
      }))
    : [
        { code: "CHRONIC10", discountPercent: 10, description: "خصم 10% لمرضى الأمراض المزمنة" },
        { code: "EMERGENCY20", discountPercent: 20, description: "خصم 20% للحالات الطارئة والإنقاذ" },
        { code: "HELP15", discountPercent: 15, description: "خصم 15% للفئات الهشة والمسنين" },
        { code: "FREE100", discountPercent: 100, description: "إعفاء كلي 100% للعائلات المسجلة اجتماعياً" }
      ];

  const handleApplyCoupon = (code: string) => {
    setCouponError("");
    setCouponSuccess("");
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      setActiveCoupon(null);
      return;
    }
    const found = AVAILABLE_COUPONS.find(c => c.code.toUpperCase() === trimmed);
    if (found) {
      setActiveCoupon(found);
      setCouponSuccess(`تم تطبيق الكوبون ${found.code} بنجاح: ${found.description} (${found.discountPercent}%)`);
    } else {
      setActiveCoupon(null);
      setCouponError("كوبون غير صالح أو معطّل! يرجى التأكد من الرمز.");
    }
  };

  const handleExportInventory = (format: "excel" | "csv", scope: "all" | "filtered" = "all") => {
    const isFilteredScope = scope === "filtered" && (
      searchTerm.trim() !== "" || categoryFilter !== "all" || expiryWarningFilter !== "all"
    );
    const dataset = scope === "filtered" ? filteredMedicines : medicines;
    if (dataset.length === 0) {
      setShowExportMenu(false);
      setActionNotification({
        type: "error",
        text: language === "ar"
          ? "لا توجد أدوية مطابقة للتصدير حالياً."
          : language === "fr"
          ? "Aucun médicament à exporter pour le moment."
          : "No medicines available to export right now."
      });
      setTimeout(() => setActionNotification(null), 4000);
      return;
    }

    const summary = format === "excel"
      ? exportInventoryToExcel(dataset, language, isFilteredScope)
      : exportInventoryToCsv(dataset, language, isFilteredScope);

    setShowExportMenu(false);
    const formattedVal = summary.totalValue.toLocaleString(
      language === "ar" ? "ar-DZ" : language === "fr" ? "fr-DZ" : "en-US",
      { minimumFractionDigits: 2, maximumFractionDigits: 2 }
    );
    const formatLabel = format === "excel" ? "Excel (.xls)" : "CSV (.csv)";

    setActionNotification({
      type: "success",
      text: language === "ar"
        ? `تم تصدير تقرير الجرد (${summary.count} صنف • ${summary.totalUnits} علبة • ${formattedVal} دج) بصيغة ${formatLabel}.`
        : language === "fr"
        ? `Inventaire exporté (${summary.count} réf. • ${summary.totalUnits} unités • ${formattedVal} DZD) en ${formatLabel}.`
        : `Inventory exported (${summary.count} SKUs • ${summary.totalUnits} units • ${formattedVal} DZD) as ${formatLabel}.`
    });
    setTimeout(() => setActionNotification(null), 5000);
  };

  // Supplier Form state
  const [suppForm, setSuppForm] = useState({ name: "", phone: "", address: "", email: "" });
  const [showSuppModal, setShowSuppModal] = useState(false);

  // Expiry Notifications & Action states
  const [discountMed, setDiscountMed] = useState<Medicine | null>(null);
  const [discountPercentage, setDiscountPercentage] = useState<number>(30);
  const [supplierMed, setSupplierMed] = useState<Medicine | null>(null);
  const [supplierSelectedId, setSupplierSelectedId] = useState<string>("");
  const [isolateMed, setIsolateMed] = useState<Medicine | null>(null);
  const [deleteConfirmMed, setDeleteConfirmMed] = useState<Medicine | null>(null);
  const [actionNotification, setActionNotification] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const confirmApplyDiscount = async () => {
    if (!discountMed) return;
    const discountedPrice = discountMed.price * (1 - discountPercentage/100);
    try {
      await onModifyMedicine("edit", { ...discountMed, price: discountedPrice });
      setActionNotification({ 
        type: "success", 
        text: `تم بنجاح تخفيض سعر ${discountMed.name} بنسبة ${discountPercentage}% ليصبح ${discountedPrice.toFixed(2)} دج للوحدة لتسريع بيعه المباشر والوقاية من التلف!`
      });
      setDiscountMed(null);
      setTimeout(() => setActionNotification(null), 7500);
    } catch (err) {
      console.warn(err);
      setActionNotification({ type: "error", text: "فشل تفعيل التخفيض في قاعدة البيانات." });
    }
  };

  const confirmApplyIsolate = async () => {
    if (!isolateMed) return;
    try {
      if (onRecordStockMovement) {
        await onRecordStockMovement({
          medicineId: isolateMed.id,
          type: "expired_quarantine",
          quantity: Math.max(1, isolateMed.quantity || 1),
          batchNumber: isolateMed.batchNumber,
          expiryDate: isolateMed.expiryDate,
          reason: "عزل دواء منتهي الصلاحية من أرفف الصرف",
        });
      } else {
        await onModifyMedicine("edit", { ...isolateMed, quantity: 0 });
      }
      setActionNotification({ 
        type: "success", 
        text: `تم بنجاح نقل ${isolateMed.name} إلى منطقة العزل وتوثيق الحركة حماية للمستهلك.`
      });
      setIsolateMed(null);
      setTimeout(() => setActionNotification(null), 7500);
    } catch (err) {
      console.warn(err);
      setActionNotification({ type: "error", text: "فشل تفعيل عزل الدواء تالفاً." });
    }
  };

  // Stats Calculations
  const totalSalesVal = sales.reduce((acc, s) => acc + (Number(s.totalPrice) || 0), 0);
  const totalMedicinesCount = medicines.length;
  const lowStockCount = medicines.filter(m => summarizeBatchAvailability(m).usableQuantity <= 5).length;
  const expiredCount = medicines.filter(m => {
    const summary = summarizeBatchAvailability(m);
    if (summary.expiredQuantity > 0) return true;
    const expiry = new Date(m.expiryDate);
    const today = new Date();
    return !isNaN(expiry.getTime()) && expiry.getTime() <= today.getTime();
  }).length;

  const handleAddOrEditMedicine = async (e: React.FormEvent) => {
    e.preventDefault();
    const result = editingMed
      ? await onModifyMedicine("edit", { ...editingMed, ...newMedForm })
      : await onModifyMedicine("add", newMedForm);
    if (result === false) {
      return;
    }
    setEditingMed(null);
    setShowAddModal(false);
    setAltDraft({ alternativeName: "", activeIngredient: "", dosageForm: "", note: "" });
    setNewMedForm({
      name: "", activeIngredient: "", dosageForm: "", batchNumber: "", price: 0, quantity: 0, expiryDate: "", barcode: "",
      manufacturer: "Saidal", category: "general", isEmergency: false, rackLocation: "", imageUrl: "",
      pharmacistApprovedAlternatives: [],
    });
  };

  const handleSubmitMovement = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onRecordStockMovement || !movementForm.medicineId || movementForm.quantity <= 0) return;
    setMovementSubmitting(true);
    try {
      const ok = await onRecordStockMovement({
        medicineId: movementForm.medicineId,
        type: movementForm.type,
        quantity: Number(movementForm.quantity) || 1,
        batchNumber: movementForm.batchNumber.trim() || undefined,
        expiryDate: movementForm.expiryDate.trim() || undefined,
        supplierName: movementForm.supplierName.trim() || undefined,
        reason: movementForm.reason.trim() || undefined,
      });
      if (ok) {
        setActionNotification({
          type: "success",
          text: "تم تسجيل حركة المخزون وتحديث الدفعات وحالة التوفر بنجاح.",
        });
        setMovementForm((prev) => ({
          ...prev,
          quantity: 10,
          batchNumber: "",
          reason: "",
        }));
      } else {
        setActionNotification({
          type: "error",
          text: "تعذر تسجيل حركة المخزون. تحقق من الكمية المتاحة أو الصلاحيات.",
        });
      }
      setTimeout(() => setActionNotification(null), 5000);
    } finally {
      setMovementSubmitting(false);
    }
  };

  const handleAddSupplier = async (e: React.FormEvent) => {
    e.preventDefault();
    await onModifySupplier("add", suppForm);
    setSuppForm({ name: "", phone: "", address: "", email: "" });
    setShowSuppModal(false);
  };

  const addToCart = () => {
    const med = medicines.find(m => m.id === selectedMedId);
    if (!med) return;
    const batchSummary = summarizeBatchAvailability(med);
    if (batchSummary.usableQuantity <= 0 && batchSummary.expiredQuantity > 0) {
      setSalesMessage({ type: "error", text: `تنبيه سلامة: الدواء "${med.name}" منتهي الصلاحية ولا يمكن إضافته لسلة البيع.` });
      return;
    }
    const safeQty = Math.max(1, Math.floor(Number(saleQty) || 1));
    const existingItem = invoiceCart.find(item => item.medicine.id === med.id);
    const totalRequestedQty = (existingItem?.qty || 0) + safeQty;
    if (batchSummary.usableQuantity < totalRequestedQty) {
      setSalesMessage({ type: "error", text: `الكمية الصالحة المتوفرة (${batchSummary.usableQuantity}) غير كافية للكمية المطلوبة.` });
      return;
    }
    if (existingItem) {
      setInvoiceCart(invoiceCart.map(item =>
        item.medicine.id === med.id ? { ...item, medicine: med, qty: totalRequestedQty } : item
      ));
    } else {
      setInvoiceCart([...invoiceCart, { medicine: med, qty: safeQty }]);
    }
    setSalesMessage({ type: "success", text: "تمت إضافة العنصر لطلبات الفاتورة" });
  };

  const checkoutInvoice = async () => {
    if (invoiceCart.length === 0) return;
    const originalSum = invoiceCart.reduce((acc, curr) => acc + (curr.qty * curr.medicine.price), 0);
    const totalPercentDiscount = Math.min(100, (activeCoupon?.discountPercent || 0) + manualDiscountPercent);
    const percentageDiscountAmount = originalSum * (totalPercentDiscount / 100);
    const totalDiscountAmount = Math.min(originalSum, percentageDiscountAmount + manualDiscountDinar);

    const remainingItems: Array<{ medicine: Medicine; qty: number }> = [];
    const succeededItems: Array<{ name: string; qty: number; unitPrice: number; total: number }> = [];
    let succeededCount = 0;

    const couponAppliedText = activeCoupon 
      ? `${activeCoupon.code}${manualDiscountPercent > 0 || manualDiscountDinar > 0 ? ' + خصم يدوي' : ''}`
      : (manualDiscountPercent > 0 || manualDiscountDinar > 0 ? 'خصم يدوي' : undefined);

    for (const item of invoiceCart) {
      const itemOriginalPrice = item.qty * (Number(item.medicine.price) || 0);
      const proportion = originalSum > 0 ? (itemOriginalPrice / originalSum) : 0;
      const itemDiscountAmount = totalDiscountAmount * proportion;

      const ok = await onRegisterSale(item.medicine.id, item.qty, itemDiscountAmount, couponAppliedText);
      if (ok) {
        succeededCount += 1;
        succeededItems.push({
          name: item.medicine.name,
          qty: item.qty,
          unitPrice: Number(item.medicine.price) || 0,
          total: itemOriginalPrice,
        });
      } else {
        remainingItems.push(item);
      }
    }

    setInvoiceCart(remainingItems);
    if (remainingItems.length === 0) {
      setLastReceipt({
        receiptNo: `INV-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`,
        date: new Date().toLocaleString("ar-DZ"),
        items: succeededItems,
        subtotal: originalSum,
        discount: totalDiscountAmount,
        netTotal: Math.max(0, originalSum - totalDiscountAmount),
        couponLabel: couponAppliedText,
      });
      setActiveCoupon(null);
      setCouponInput("");
      setManualDiscountPercent(0);
      setManualDiscountDinar(0);
      setCouponSuccess("");
      setCouponError("");
      setSalesMessage({ type: "success", text: "تم تسجيل عملية البيع بنجاح وتطبيق الخصم وإصدار سند الدفع!" });
    } else if (succeededCount > 0) {
      setSalesMessage({ type: "error", text: "تم تسجيل بعض الأدوية، وتعذر إتمام البقية بسبب نقص المخزون أو خطأ في الاتصال." });
    } else {
      setSalesMessage({ type: "error", text: "تعذر إتمام عملية البيع. يرجى التحقق من المخزون المتاح." });
    }
  };

  const updateCartItemQty = (medId: string, delta: number) => {
    setInvoiceCart((prev) =>
      prev
        .map((item) => {
          if (item.medicine.id !== medId) return item;
          const nextQty = item.qty + delta;
          if (nextQty <= 0) return null;
          const usable = summarizeBatchAvailability(item.medicine).usableQuantity;
          if (nextQty > usable) {
            setSalesMessage({ type: "error", text: `الحد الأقصى الصالح المتوفر من ${item.medicine.name} هو ${usable} وحدة.` });
            return item;
          }
          return { ...item, qty: nextQty };
        })
        .filter((x): x is { medicine: Medicine; qty: number } => Boolean(x))
    );
  };

  const removeCartItem = (medId: string) => {
    setInvoiceCart((prev) => prev.filter((item) => item.medicine.id !== medId));
  };

  const deleteMed = (med: Medicine) => {
    setDeleteConfirmMed(med);
  };

  const confirmDeleteMedicine = async () => {
    if (!deleteConfirmMed) return;
    const medToDelete = deleteConfirmMed;
    setDeleteConfirmMed(null);
    await onModifyMedicine("delete", medToDelete);
    setActionNotification({
      type: "success",
      text: `تم حذف الدواء ${medToDelete.name} من مخزون الصيدلية بنجاح.`
    });
    setTimeout(() => setActionNotification(null), 5000);
  };

  // Expiry styling check
  const getExpiryLabel = (dateStr: string) => {
    const expiry = new Date(dateStr);
    if (isNaN(expiry.getTime())) {
      return { label: "تاريخ غير محدد", color: "bg-slate-50 border-slate-200 text-slate-600" };
    }
    const today = new Date();
    const diffDays = Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));

    if (diffDays <= 0) return { label: "منتهي 🔴", color: "bg-rose-50 border-rose-200 text-rose-700 font-bold" };
    if (diffDays <= 30) return { label: `حرج (${diffDays} يوم) ⚠️`, color: "bg-amber-50 border-amber-200 text-amber-800 font-bold" };
    if (diffDays <= 90) return { label: "قريب (أقل من 3 أشهر) ⏳", color: "bg-amber-50/50 border-amber-100 text-amber-700" };
    return { label: "صالح وسليم ✅", color: "bg-emerald-50 border-emerald-100 text-emerald-700" };
  };

  // Filter medicines (trade name, active ingredient, dosage, barcode, manufacturer)
  const filteredMedicines = medicines.filter(m => {
    const matchesSearch = matchesMedicineSearch(m, searchTerm);
    const matchesCategory = categoryFilter === "all" || m.category === categoryFilter;
    
    const summary = summarizeBatchAvailability(m);
    const expiry = new Date(summary.nearestActiveExpiryDate || m.expiryDate);
    const today = new Date();
    const diffDays = isNaN(expiry.getTime()) ? 9999 : Math.ceil((expiry.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
    
    let matchesWarning = true;
    if (expiryWarningFilter === "expired") {
      matchesWarning = summary.expiredQuantity > 0 || diffDays <= 0;
    } else if (expiryWarningFilter === "near") {
      matchesWarning = summary.nearExpiryQuantity > 0 || (diffDays > 0 && diffDays <= 90);
    } else if (expiryWarningFilter === "safe") {
      matchesWarning = summary.expiredQuantity === 0 && diffDays > 90;
    }

    return matchesSearch && matchesCategory && matchesWarning;
  });

  // Calculate in-stock medicines expiring within 90 days safely
  const todayVal = new Date();
  const expiringMedicines = medicines.filter(m => {
    const summary = summarizeBatchAvailability(m);
    if (summary.usableQuantity <= 0) return false;
    if (summary.nearExpiryQuantity > 0) return true;
    const expiry = new Date(summary.nearestActiveExpiryDate || m.expiryDate);
    if (isNaN(expiry.getTime())) return false;
    const diffDays = Math.ceil((expiry.getTime() - todayVal.getTime()) / (1000 * 60 * 60 * 24));
    return diffDays > 0 && diffDays <= 90;
  });
  const expiringMedicinesCount = expiringMedicines.length;

  return (
    <div id="pharmacist-dashboard-frame" className="space-y-6">
      {/* Action Notification Feedbacks Toast */}
      {actionNotification && (
        <div
          className={`fixed top-4 left-4 right-4 md:left-auto md:w-md p-4 rounded-2xl shadow-xl z-50 border flex items-start gap-3 text-right font-sans ${
            actionNotification.type === "success"
              ? "bg-emerald-50 border-emerald-300 text-emerald-900"
              : "bg-rose-50 border-rose-300 text-rose-900"
          }`}
          dir="rtl"
        >
          <span className="text-xl shrink-0">{actionNotification.type === "success" ? "💡" : "⚠️"}</span>
          <div className="flex-1">
            <h5 className="font-black text-xs">إشعار حركية النظام</h5>
            <p className="text-[11.5px] mt-0.5 leading-relaxed font-medium">{actionNotification.text}</p>
          </div>
          <button
            onClick={() => setActionNotification(null)}
            className="text-slate-400 hover:text-slate-700 text-xs font-bold leading-none"
          >
            ×
          </button>
        </div>
      )}

      {/* Top Banner & Duty / Storage Status */}
      <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div>
            <span className="text-xs font-bold text-emerald-700 tracking-wider bg-emerald-50 border border-emerald-100 px-3 py-1 rounded-full">
              مساحة إدارة الصيدلية
            </span>
            <h1 className="text-2xl font-black text-slate-800 mt-2 flex items-center gap-2">
              فضاء الصيدلي الذكي - SAUVERPHARM
            </h1>
            <p className="text-sm text-slate-500 mt-1">
              مراقبة المخزون والدفعات (FEFO)، سجل حركات الدخول والخروج، وتحليل المبيعات والحجوزات.
            </p>
          </div>
          
          <div className="flex flex-wrap gap-2">
            <button
              onClick={() => setShowCustomizePanel(!showCustomizePanel)}
              className={`p-3 rounded-xl border shadow-xs flex items-center gap-1.5 text-xs font-bold cursor-pointer transition-colors ${
                showCustomizePanel 
                  ? "bg-emerald-600 border-emerald-600 text-white hover:bg-emerald-700" 
                  : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Settings className="w-4 h-4" />
              {language === "ar" ? "تخصيص اللوحة والترتيب" : language === "fr" ? "Personnaliser" : "Customize"}
            </button>
            
            <button
              type="button"
              onClick={() => onRefresh()}
              className="p-3 bg-slate-50 hover:bg-slate-100 text-slate-600 rounded-xl transition-all border border-slate-100 shadow-xs flex items-center gap-1 text-xs cursor-pointer"
            >
              <RefreshCw className="w-4 h-4" />
              {language === "ar" ? "تحديث البيانات المباشرة" : language === "fr" ? "Actualiser" : "Refresh"}
            </button>
          </div>
        </div>

        {(pharmacies.length > 0 || storageCapabilities) && (
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pt-3 border-t border-slate-100 text-xs">
            {pharmacies.length > 0 && onTogglePharmacyDuty && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-bold text-slate-600">حالة المناوبة الحالية للصيدليات:</span>
                {pharmacies.slice(0, 4).map((pharm) => (
                  <button
                    key={pharm.id}
                    type="button"
                    disabled={togglingDutyId === pharm.id}
                    onClick={async () => {
                      setTogglingDutyId(pharm.id);
                      await onTogglePharmacyDuty(pharm.id, !pharm.isOnDuty);
                      setTogglingDutyId(null);
                    }}
                    className={`px-3 py-1.5 rounded-xl border text-[11px] font-bold transition-colors cursor-pointer flex items-center gap-1.5 ${
                      pharm.isOnDuty
                        ? "bg-emerald-50 border-emerald-300 text-emerald-800"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>{pharm.name}</span>
                    <span className="text-[10px]">
                      {pharm.isOnDuty ? `(${i18n.onDutyBadge})` : `(${i18n.regularHoursBadge})`}
                    </span>
                  </button>
                ))}
              </div>
            )}

            {storageCapabilities && (
              <div className="text-[11px] text-slate-500 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-xl">
                {storageCapabilities.notesAr}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Customizer Panel */}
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
                className="text-[10px] bg-white border border-emerald-200 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 px-3 py-1 rounded-xl transition-all cursor-pointer font-bold duration-300"
              >
                {dTrans.resetBtn}
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs font-sans">
              {/* Stat Cards Customizer */}
              <div className="bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-emerald-200/40 space-y-3.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 border-b border-slate-100 pb-2">
                  <span>{dTrans.statCardsCustHeader}</span>
                  <span className="text-[9px] text-emerald-600">{dTrans.arrowTip}</span>
                </div>
                <div className="space-y-2">
                  {statConfig.map((stat, idx) => (
                    <div
                      key={stat.id}
                      className="flex items-center justify-between bg-emerald-50/40 border border-emerald-100/80 p-2 px-3 rounded-xl hover:bg-emerald-50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 h-5 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center font-mono font-bold text-[10px] shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-slate-800">{getStatLabel(stat.id)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Visibility toggle button */}
                        <button
                          type="button"
                          onClick={() => handleToggleStat(stat.id)}
                          className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                            stat.visible
                              ? "bg-emerald-500/10 border-emerald-200 text-emerald-700 hover:bg-emerald-500/20"
                              : "bg-slate-100 border-slate-200 text-slate-400 hover:bg-slate-200"
                          }`}
                          title={stat.visible ? "إخفاء" : "إظهار"}
                        >
                          {stat.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        
                        {/* Shifting buttons */}
                        <div className="flex gap-0.5 border border-slate-200 rounded-lg bg-white overflow-hidden p-0.5 animate-fadeIn">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveStat(idx, 'up')}
                            className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 disabled:opacity-30 disabled:pointer-events-none rounded-md cursor-pointer"
                            title="تحريك لليمين"
                          >
                            <ArrowRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === statConfig.length - 1}
                            onClick={() => handleMoveStat(idx, 'down')}
                            className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 disabled:opacity-30 disabled:pointer-events-none rounded-md cursor-pointer"
                            title="تحريك ليسار"
                          >
                            <ArrowLeft className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Tabs Sections Customizer */}
              <div className="bg-white/80 backdrop-blur-md p-4 rounded-2xl border border-emerald-200/40 space-y-3.5">
                <div className="flex items-center justify-between text-[11px] font-bold text-slate-500 border-b border-slate-100 pb-2">
                  <span>{dTrans.tabSecCustHeader}</span>
                  <span className="text-[9px] text-emerald-600">{dTrans.arrowTip}</span>
                </div>
                <div className="space-y-2">
                  {tabConfig.map((sect, idx) => (
                    <div
                      key={sect.id}
                      className="flex items-center justify-between bg-emerald-50/40 border border-emerald-100/80 p-2 px-3 rounded-xl hover:bg-emerald-50 transition-colors"
                    >
                      <div className="flex items-center gap-2.5">
                        <span className="w-5 h-5 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center font-mono font-bold text-[10px] shrink-0">
                          {idx + 1}
                        </span>
                        <span className="font-bold text-slate-800">{getTabLabel(sect.id)}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {/* Visibility toggle button */}
                        <button
                          type="button"
                          onClick={() => handleToggleTabVisibility(sect.id)}
                          className={`p-1.5 rounded-lg border transition-all cursor-pointer ${
                            sect.visible
                              ? "bg-emerald-500/10 border-emerald-200 text-emerald-700 hover:bg-emerald-500/20"
                              : "bg-slate-100 border-slate-200 text-slate-400 hover:bg-slate-200"
                          }`}
                          title={sect.visible ? "إخفاء" : "إظهار"}
                        >
                          {sect.visible ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                        </button>
                        
                        {/* Shifting buttons */}
                        <div className="flex gap-0.5 border border-slate-200 rounded-lg bg-white overflow-hidden p-0.5">
                          <button
                            type="button"
                            disabled={idx === 0}
                            onClick={() => handleMoveTab(idx, 'up')}
                            className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 disabled:opacity-30 disabled:pointer-events-none rounded-md cursor-pointer"
                            title="تحريك لأعلى"
                          >
                            <ArrowUp className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={idx === tabConfig.length - 1}
                            onClick={() => handleMoveTab(idx, 'down')}
                            className="p-1 text-slate-400 hover:text-emerald-700 hover:bg-emerald-50 disabled:opacity-30 disabled:pointer-events-none rounded-md cursor-pointer"
                            title="تحريك لأسفل"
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

      {/* Expiry Notifications Alert Bar */}
      {expiringMedicinesCount > 0 && (
        <div 
          className="bg-gradient-to-l from-amber-500/10 via-rose-500/5 to-transparent border border-amber-200/80 p-5 rounded-3xl flex flex-col md:flex-row items-center justify-between gap-4 shadow-xs"
        >
          <div className="flex items-start gap-3.5 text-right">
            <div className="p-2.5 bg-amber-50 text-amber-800 border border-amber-200/50 rounded-2xl shrink-0 mt-0.5">
              <Bell className="w-5 h-5 text-amber-600" />
            </div>
            <div>
              <h4 className="text-xs font-black text-slate-800 flex items-center gap-1.5 flex-wrap">
                <span>⚠️ مستشعر الصلاحية والسلامة:</span>
                <span className="bg-rose-500/15 text-rose-700 border border-rose-200 px-2.5 py-0.5 rounded-full text-[10px] font-bold font-sans">
                  {expiringMedicinesCount} أدوية
                </span>
                <span>تقترب من تاريخ انتهاء الصلاحية الجاري (خلال 30 إلى 90 يوماً)!</span>
              </h4>
              <p className="text-[11px] text-slate-500 mt-1 leading-relaxed">
                يقترح نظام "SauverPharm" تفعيل آليات الدفاع السريعة: تطبيق خصومات تصفية تشجيعية للمرضى، إرسال خطابات ترحيل واستبدال بالبريد إلى الموزعين المعتمدين، أو عزلها وإتلافها فوراً حال اكتمال صلاحيتها.
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setActiveTab("alerts");
              const el = document.getElementById("pharmacist-dashboard-frame");
              if (el) el.scrollIntoView({ behavior: 'smooth' });
            }}
            className="p-2.5 px-5 bg-amber-500 hover:bg-amber-600 border border-amber-600 text-white rounded-xl transition-all font-black text-xs cursor-pointer shadow-xs whitespace-nowrap self-end md:self-center"
          >
            تفعيل الإجراءات المقترحة ⚡
          </button>
        </div>
      )}

      {/* Grid of Key Stats */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        {statConfig.map((stat) => {
          if (!stat.visible) return null;
          if (stat.id === "sales") {
            return (
              <div key="sales" className="bg-white p-5 rounded-3xl border border-slate-100 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400 font-bold">{dTrans.totalSales}</span>
                  <h3 className="text-2xl font-black text-slate-800 mt-1 font-mono">{totalSalesVal.toFixed(2)} {dTrans.currency}</h3>
                  <span className="text-[10px] text-emerald-600 font-medium font-sans">{dTrans.stableToday}</span>
                </div>
                <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                  <TrendingUp className="w-6 h-6" />
                </div>
              </div>
            );
          }
          if (stat.id === "registered") {
            return (
              <div key="registered" className="bg-white p-5 rounded-3xl border border-slate-100 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400 font-bold font-sans">{dTrans.registeredMeds}</span>
                  <h3 className="text-2xl font-black text-slate-800 mt-1 font-mono">{totalMedicinesCount} {dTrans.medsCategory}</h3>
                  <span className="text-[10px] text-slate-500 font-sans">{dTrans.shelvesOrganized}</span>
                </div>
                <div className="p-3 bg-slate-100 text-slate-600 rounded-2xl">
                  <Package className="w-6 h-6" />
                </div>
              </div>
            );
          }
          if (stat.id === "expired") {
            return (
              <div key="expired" className="bg-white p-5 rounded-3xl border border-slate-100 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400 font-bold font-sans">{dTrans.damagedExpired}</span>
                  <h3 className="text-2xl font-black text-rose-600 mt-1 font-mono">{expiredCount} {dTrans.medCountSingle}</h3>
                  <span className="text-[10px] text-rose-500 font-medium font-sans">{dTrans.requireIsolation}</span>
                </div>
                <div className="p-3 bg-rose-50 text-rose-600 rounded-2xl">
                  <AlertOctagon className="w-6 h-6 animate-pulse" />
                </div>
              </div>
            );
          }
          if (stat.id === "low_stock") {
            return (
              <div key="low_stock" className="bg-white p-5 rounded-3xl border border-slate-100 shadow-xs flex items-center justify-between">
                <div>
                  <span className="text-xs text-slate-400 font-bold font-sans">{dTrans.criticalStock}</span>
                  <h3 className="text-2xl font-black text-amber-600 mt-1 font-mono">{lowStockCount} {dTrans.medCount}</h3>
                  <span className="text-[10px] text-amber-600 font-sans">{dTrans.needStockUpdate}</span>
                </div>
                <div className="p-3 bg-amber-50 text-amber-500 rounded-2xl">
                  <TrendingDown className="w-6 h-6" />
                </div>
              </div>
            );
          }
          return null;
        })}
      </div>

      {/* Main Sections Tab Control */}
      <div className="flex border-b border-slate-200 overflow-x-auto gap-1">
        {tabConfig
          .filter(t => t.visible)
          .map((tab) => {
            let Icon = Package;
            let badge = 0;
            if (tab.id === "inventory") Icon = Package;
            else if (tab.id === "movements") { Icon = ArrowLeftRight; badge = stockMovements.length; }
            else if (tab.id === "sales") Icon = ShoppingCart;
            else if (tab.id === "reservations") { Icon = Users; badge = reservations.filter(r => r.status === "pending").length; }
            else if (tab.id === "suppliers") Icon = Layers;
            else if (tab.id === "forecast") { Icon = Activity; badge = forecastActionCount; }
            else if (tab.id === "ai") Icon = Sparkles;
            else if (tab.id === "alerts") { Icon = Bell; badge = alerts.length; }

            return (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-5 py-3.5 text-sm font-bold border-b-2 transition-all whitespace-nowrap cursor-pointer ${
                  activeTab === tab.id 
                    ? "border-emerald-600 text-emerald-700 bg-emerald-50/30" 
                    : "border-transparent text-slate-500 hover:text-slate-700 hover:bg-slate-50"
                }`}
              >
                <Icon className="w-4 h-4" />
                <span>{getTabLabel(tab.id)}</span>
                {!!badge && (
                  <span className="px-1.5 py-0.5 text-[9.5px] bg-slate-200 text-slate-800 rounded-full font-bold tabular-nums">
                    {badge}
                  </span>
                )}
              </button>
            )
          })}
      </div>

      {/* TAB CONTENT: INVENTORY */}
      {activeTab === "inventory" && (
        <motion.div 
          initial={{ opacity: 0, y: 12 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-6"
        >
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div className="flex-1 flex flex-col md:flex-row gap-2">
              {/* Search Bar */}
              <div className="relative flex-1 flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="ابحث باسم الدواء أو الرمز شريطي (Barcode)..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-100 rounded-xl text-sm focus:outline-hidden focus:border-emerald-500 font-sans"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => setIsQrScannerOpen(true)}
                  className="px-3.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-100 text-emerald-700 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer select-none shrink-0"
                  title="مسح رمز الاستجابة السريعة (QR Code) لمطابقة الدواء فوريا"
                >
                  <QrCode className="w-4 h-4" />
                  <span className="hidden sm:inline">مسح رمز QR 📷</span>
                </button>
              </div>

              {/* Filters */}
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value)}
                className="p-2 border border-slate-100 bg-slate-50 rounded-xl text-xs"
              >
                <option value="all">كل التصنيفات الطبية</option>
                <option value="chronic">أدوية مزمنة (Chronic)</option>
                <option value="emergency">أدوية استعجالية (Emergency)</option>
                <option value="antibiotic">مضادات حيوية (Antibiotics)</option>
                <option value="general">رعاية عامة (General)</option>
                <option value="cardiac">أدوية القلب والشرايين</option>
              </select>

              <select
                value={expiryWarningFilter}
                onChange={(e) => setExpiryWarningFilter(e.target.value)}
                className="p-2 border border-slate-100 bg-slate-50 rounded-xl text-xs"
              >
                <option value="all">كل تواريخ الصلاحية</option>
                <option value="expired">منتهية الصلاحية 🔴</option>
                <option value="near">قاربت على الانتهاء (أقل من 3 أشهر) ⏳</option>
                <option value="safe">صلاحية آمنة ومريحة ✅</option>
              </select>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0 relative">
              {/* Quick 1-click Annual Excel Export */}
              <button
                type="button"
                onClick={() => handleExportInventory("excel", "all")}
                className="bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl py-2 px-3 text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer"
                title={language === "ar" ? "تصدير ملف Excel جاهز للجرد السنوي (مع ملخص وقيم المخزون)" : "Exporter Excel Inventaire Annuel"}
              >
                <FileSpreadsheet className="w-4 h-4 text-emerald-700" />
                <span>{language === "ar" ? "تصدير Excel للجرد" : language === "fr" ? "Excel Inventaire" : "Excel Export"}</span>
              </button>

              {/* Export Options Dropdown (Excel / CSV, Full / Filtered) */}
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowExportMenu((prev) => !prev)}
                  className="bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-200 rounded-xl py-2 px-3 text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer"
                  title={language === "ar" ? "خيارات تصدير Excel و CSV" : "Options d'export Excel / CSV"}
                >
                  <Download className="w-4 h-4 text-slate-600" />
                  <span>{language === "ar" ? "CSV / خيارات" : "CSV / Options"}</span>
                  <ChevronDown className={`w-3.5 h-3.5 transition-transform ${showExportMenu ? "rotate-180" : ""}`} />
                </button>

                {showExportMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setShowExportMenu(false)}
                    />
                    <div
                      className={`absolute top-full mt-2 w-64 bg-white rounded-2xl shadow-xl border border-slate-200 p-2 z-30 space-y-1 ${
                        language === "ar" ? "left-0 text-right" : "right-0 text-left"
                      }`}
                    >
                      <div className="px-2.5 py-1 text-[10px] font-black text-slate-400 uppercase tracking-wide">
                        {language === "ar" ? "ملف Excel شامل (ورقتا عمل)" : language === "fr" ? "Classeur Excel (.xls)" : "Excel Workbook (.xls)"}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleExportInventory("excel", "all")}
                        className="w-full px-3 py-2 rounded-xl hover:bg-emerald-50 text-slate-800 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <FileSpreadsheet className="w-4 h-4 text-emerald-600 shrink-0" />
                          <span>{language === "ar" ? "كامل المخزون للجرد السنوي" : language === "fr" ? "Tout le stock (Annuel)" : "Full Annual Inventory"}</span>
                        </span>
                        <span className="text-[10px] font-mono bg-emerald-100 text-emerald-800 px-1.5 py-0.5 rounded">{medicines.length}</span>
                      </button>
                      {(searchTerm.trim() !== "" || categoryFilter !== "all" || expiryWarningFilter !== "all") && (
                        <button
                          type="button"
                          onClick={() => handleExportInventory("excel", "filtered")}
                          className="w-full px-3 py-2 rounded-xl hover:bg-emerald-50 text-slate-700 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors"
                        >
                          <span className="flex items-center gap-2">
                            <FileSpreadsheet className="w-4 h-4 text-teal-600 shrink-0" />
                            <span>{language === "ar" ? "نتائج التصفية الحالية فقط" : language === "fr" ? "Liste filtrée uniquement" : "Current Filtered View"}</span>
                          </span>
                          <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">{filteredMedicines.length}</span>
                        </button>
                      )}

                      <div className="border-t border-slate-100 my-1" />
                      <div className="px-2.5 py-1 text-[10px] font-black text-slate-400 uppercase tracking-wide">
                        {language === "ar" ? "ملف CSV قياسي (UTF-8)" : "CSV Standard (UTF-8)"}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleExportInventory("csv", "all")}
                        className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-800 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors"
                      >
                        <span className="flex items-center gap-2">
                          <Download className="w-4 h-4 text-slate-600 shrink-0" />
                          <span>{language === "ar" ? "CSV — كامل المخزون" : language === "fr" ? "CSV — Stock complet" : "CSV — Full Inventory"}</span>
                        </span>
                        <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">{medicines.length}</span>
                      </button>
                      {(searchTerm.trim() !== "" || categoryFilter !== "all" || expiryWarningFilter !== "all") && (
                        <button
                          type="button"
                          onClick={() => handleExportInventory("csv", "filtered")}
                          className="w-full px-3 py-2 rounded-xl hover:bg-slate-50 text-slate-700 text-xs font-bold flex items-center justify-between gap-2 cursor-pointer transition-colors"
                        >
                          <span className="flex items-center gap-2">
                            <Download className="w-4 h-4 text-slate-500 shrink-0" />
                            <span>{language === "ar" ? "CSV — القائمة المصفّاة" : language === "fr" ? "CSV — Liste filtrée" : "CSV — Filtered View"}</span>
                          </span>
                          <span className="text-[10px] font-mono bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">{filteredMedicines.length}</span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>

              <button
                type="button"
                onClick={() => {
                  setEditingMed(null);
                  setAltDraft({ alternativeName: "", activeIngredient: "", dosageForm: "", note: "" });
                  setNewMedForm({
                    name: "", activeIngredient: "", dosageForm: "", batchNumber: "", price: 0, quantity: 0, expiryDate: "", barcode: "",
                    manufacturer: "Saidal", category: "general", isEmergency: false, rackLocation: "", imageUrl: "",
                    pharmacistApprovedAlternatives: [],
                  });
                  setShowAddModal(true);
                }}
                className="bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl py-2 px-4 text-sm font-medium transition-all flex items-center gap-1.5 shrink-0 cursor-pointer"
              >
                <PlusCircle className="w-4 h-4" />
                إضافة دواء جديد
              </button>
            </div>
          </div>

          {/* Medicines Cards & Table */}
          <div className="overflow-x-auto border border-slate-100 rounded-2xl">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-bold text-[10px] tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-5 py-4">اسم الدواء والمادة الفعالة</th>
                  <th className="px-5 py-4">الصلاحية والدفعات (FEFO)</th>
                  <th className="px-5 py-4">الباركود</th>
                  <th className="px-5 py-4">التصنيف الطبي</th>
                  <th className="px-5 py-4 text-center">حالة استعجالية</th>
                  <th className="px-5 py-4 font-mono text-center">الكمية القابلة للصرف</th>
                  <th className="px-5 py-4 font-mono text-center">السعر للوحدة</th>
                  <th className="px-5 py-4 text-center">الإجراءات</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMedicines.map((med) => {
                  const batchSummary = summarizeBatchAvailability(med);
                  const expiryInfo = getExpiryLabel(batchSummary.nearestActiveExpiryDate || med.expiryDate);
                  const itemImageSrc = med.imageUrl || generateSaidalBox(med.name, med.manufacturer, med.category, med.barcode);
                  const isBatchesOpen = Boolean(expandedBatchMedIds[med.id]);
                  const batchesList = med.batches || [];
                  return (
                    <React.Fragment key={med.id}>
                      <motion.tr
                        initial={{ opacity: 0, y: 8 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.25, ease: "easeOut" }}
                        className="hover:bg-slate-50/50 transition-colors"
                      >
                        <td className="px-5 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-12 h-12 bg-white rounded-xl border border-slate-100 flex items-center justify-center overflow-hidden shrink-0 shadow-xs">
                              <img
                                src={itemImageSrc}
                                alt={med.name}
                                className="w-full h-full object-cover"
                                referrerPolicy="no-referrer"
                              />
                            </div>
                            <div className="space-y-0.5">
                              <div className="font-bold text-slate-800 text-sm">{med.name}</div>
                              {med.activeIngredient && (
                                <div className="text-[11px] text-emerald-700 font-bold">
                                  {med.activeIngredient} {med.dosageForm ? `• ${med.dosageForm}` : ""}
                                </div>
                              )}
                              <div className="text-[10px] text-slate-400">
                                {med.manufacturer} {med.rackLocation ? `• رف: ${med.rackLocation}` : ""} • {formatFreshnessLabel(med.lastUpdatedAt, language)}
                              </div>
                            </div>
                          </div>
                        </td>
                        <td className="px-5 py-4 space-y-1">
                          <div className={`px-2 py-1 rounded-lg border text-[11px] inline-block ${expiryInfo.color}`}>
                            {batchSummary.nearestActiveExpiryDate || med.expiryDate} {expiryInfo.label}
                          </div>
                          <div>
                            <button
                              type="button"
                              onClick={() =>
                                setExpandedBatchMedIds((prev) => ({
                                  ...prev,
                                  [med.id]: !prev[med.id],
                                }))
                              }
                              className="text-[10px] font-bold text-sky-700 hover:underline cursor-pointer"
                            >
                              {batchesList.length > 0
                                ? `الدفعات (${batchesList.length}) ${isBatchesOpen ? "▲" : "▼"}`
                                : `دفعة ${med.batchNumber || "—"}`}
                            </button>
                            {batchSummary.expiredQuantity > 0 && (
                              <span className="mr-2 text-[10px] font-black text-rose-700 bg-rose-50 px-1.5 py-0.5 rounded">
                                منتهي: {batchSummary.expiredQuantity}
                              </span>
                            )}
                          </div>
                        </td>
                        <td className="px-5 py-4 font-mono text-[11px] text-slate-500">{med.barcode}</td>
                        <td className="px-5 py-4">
                          <span className={`px-2 py-1 rounded-full text-[10px] font-bold ${
                            med.category === "emergency" ? "bg-red-100 text-red-700" :
                            med.category === "chronic" ? "bg-indigo-100 text-indigo-700" :
                            med.category === "antibiotic" ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600"
                          }`}>
                            {med.category === "emergency" ? "طوارئ وإنقاذ" :
                             med.category === "chronic" ? "مرض مزمن" :
                             med.category === "antibiotic" ? "مضاد حيوي" : "عام"}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center">
                          <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold ${med.isEmergency ? "bg-rose-600 text-white" : "bg-slate-50 text-slate-500"}`}>
                            {med.isEmergency ? "نعم - استعجالي" : "لا"}
                          </span>
                        </td>
                        <td className="px-5 py-4 text-center font-mono tabular-nums">
                          <div className={`font-bold ${batchSummary.usableQuantity === 0 ? "text-rose-600" : batchSummary.usableQuantity <= 5 ? "text-amber-600" : "text-slate-800"}`}>
                            {batchSummary.usableQuantity} صالح
                          </div>
                          {batchSummary.usableQuantity !== med.quantity && (
                            <span className="text-[10px] text-slate-500 block">الإجمالي: {med.quantity}</span>
                          )}
                          {(() => {
                            const f = forecastMap.get(med.id);
                            if (!f) return null;
                            return (
                              <span
                                className={`inline-block mt-1 px-2 py-0.5 rounded-full text-[9.5px] font-sans font-bold ${
                                  f.riskLevel === "critical"
                                    ? "bg-rose-50 text-rose-700 border border-rose-200"
                                    : f.riskLevel === "warning"
                                      ? "bg-amber-50 text-amber-800 border border-amber-200"
                                      : f.riskLevel === "overstock"
                                        ? "bg-sky-50 text-sky-700 border border-sky-200"
                                        : "bg-emerald-50 text-emerald-700 border border-emerald-200"
                                }`}
                              >
                                كفاية: {f.daysOfCoverage >= 365 ? "+365" : f.daysOfCoverage} يوم
                                {f.suggestedRestockQty > 0 ? ` • اطلب +${f.suggestedRestockQty}` : ""}
                              </span>
                            );
                          })()}
                        </td>
                        <td className="px-5 py-4 text-center font-mono tabular-nums font-bold text-slate-800">{(Number(med.price) || 0).toFixed(2)} دج</td>
                        <td className="px-5 py-4">
                          <div className="flex justify-center gap-1.5">
                            <button
                              onClick={() => {
                                setEditingMed(med);
                                setAltDraft({ alternativeName: "", activeIngredient: "", dosageForm: "", note: "" });
                                setNewMedForm({
                                  name: med.name,
                                  activeIngredient: med.activeIngredient || "",
                                  dosageForm: med.dosageForm || "",
                                  batchNumber: med.batchNumber || "",
                                  price: med.price,
                                  quantity: med.quantity,
                                  expiryDate: med.expiryDate,
                                  barcode: med.barcode,
                                  manufacturer: med.manufacturer,
                                  category: med.category,
                                  isEmergency: med.isEmergency,
                                  rackLocation: med.rackLocation || "",
                                  imageUrl: med.imageUrl || "",
                                  pharmacistApprovedAlternatives: med.pharmacistApprovedAlternatives || [],
                                });
                                setShowAddModal(true);
                              }}
                              className="p-1.5 hover:bg-emerald-50 text-emerald-600 rounded-lg transition-colors border border-emerald-100 cursor-pointer"
                              title="تعديل"
                            >
                              <Edit className="w-3.5 h-3.5" />
                            </button>
                            {onRecordStockMovement && (
                              <button
                                type="button"
                                onClick={() => {
                                  setMovementForm({
                                    medicineId: med.id,
                                    type: "in",
                                    quantity: 10,
                                    batchNumber: "",
                                    expiryDate: med.expiryDate,
                                    supplierName: "",
                                    reason: "تزويد مخزون دفعة جديدة",
                                  });
                                  setActiveTab("movements");
                                }}
                                className="p-1.5 hover:bg-sky-50 text-sky-700 rounded-lg transition-colors border border-sky-100 cursor-pointer"
                                title="تسجيل حركة مخزون / دفعة جديدة"
                              >
                                <ArrowLeftRight className="w-3.5 h-3.5" />
                              </button>
                            )}
                            <button
                              onClick={() => deleteMed(med)}
                              className="p-1.5 hover:bg-rose-50 text-rose-600 rounded-lg transition-colors border border-rose-100 cursor-pointer"
                              title="حذف"
                            >
                              <Trash className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </td>
                      </motion.tr>
                      {isBatchesOpen && batchesList.length > 0 && (
                        <tr className="bg-slate-50/70">
                          <td colSpan={8} className="px-6 py-3">
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                              <span className="text-[11px] font-black text-slate-700">
                                تفاصيل دفعات {med.name} (تطبيق FEFO — الأقرب انتهاءً يُصرف أولاً)
                              </span>
                              {batchSummary.expiredQuantity > 0 && onRecordStockMovement && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    onRecordStockMovement({
                                      medicineId: med.id,
                                      type: "expired_quarantine",
                                      quantity: batchSummary.expiredQuantity,
                                      reason: "عزل آلي للدفعات المنتهية الصلاحية",
                                    })
                                  }
                                  className="px-2.5 py-1 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[10.5px] font-bold cursor-pointer"
                                >
                                  عزل الكميات المنتهية ({batchSummary.expiredQuantity})
                                </button>
                              )}
                            </div>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                              {batchesList.map((b) => (
                                <div key={b.id} className="bg-white border border-slate-200 rounded-xl p-2.5 text-[11px] flex items-center justify-between">
                                  <div>
                                    <div className="font-mono font-bold text-slate-800">{b.batchNumber}</div>
                                    <div className="text-[10px] text-slate-500 font-mono">صلاحية: {b.expiryDate}</div>
                                    {b.supplierName && <div className="text-[10px] text-slate-400">المورد: {b.supplierName}</div>}
                                  </div>
                                  <div className="text-left">
                                    <div className="font-mono font-black text-slate-800 tabular-nums">{b.quantity} وحدة</div>
                                    <span className={`text-[9.5px] font-bold px-1.5 py-0.5 rounded ${
                                      b.status === "active"
                                        ? "bg-emerald-50 text-emerald-700"
                                        : b.status === "near_expiry"
                                          ? "bg-amber-50 text-amber-800"
                                          : "bg-rose-50 text-rose-700"
                                    }`}>
                                      {b.status === "active" ? "صالح" : b.status === "near_expiry" ? "قريب الانتهاء" : b.status === "quarantined" ? "معزول" : "منتهي"}
                                    </span>
                                  </div>
                                </div>
                              ))}
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}

                {filteredMedicines.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-slate-400 text-sm">
                      لم يتم العثور على أية أدوية مطابقة للبحث أو تصفية الفلتر.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* TAB CONTENT: SALES & INVOICING */}
      {activeTab === "sales" && (
        <motion.div 
          initial={{ opacity: 0, y: 12 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="space-y-6"
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Create Sales Terminal (Left) */}
          <div className="lg:col-span-7 bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-4">
            <h3 className="font-bold text-base text-slate-800">تفويض عملية بيع ووصفة طبية جديدة</h3>
            
            {salesMessage.text && (
              <div className={`p-3 rounded-xl text-xs font-bold ${salesMessage.type === "success" ? "bg-emerald-50 text-emerald-800 border-emerald-200" : "bg-rose-50 text-rose-800 border-rose-200"}`}>
                {salesMessage.text}
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">البحث عن الدواء المراد بيعه</label>
                <div className="flex gap-2">
                  <select
                    value={selectedMedId}
                    onChange={(e) => setSelectedMedId(e.target.value)}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs flex-1"
                  >
                    <option value="">اختر الدواء من المخزن...</option>
                    {medicines.map((m) => {
                      const summary = summarizeBatchAvailability(m);
                      const isExpiredOnly = summary.usableQuantity <= 0 && summary.expiredQuantity > 0;
                      return (
                        <option key={m.id} value={m.id} disabled={summary.usableQuantity <= 0}>
                          {m.name} ({(Number(m.price) || 0).toFixed(2)} دج) [{isExpiredOnly ? "منتهي الصلاحية" : `صالح: ${summary.usableQuantity}`}]
                        </option>
                      );
                    })}
                  </select>
                  <button
                    type="button"
                    onClick={() => setIsQrScannerOpen(true)}
                    className="p-2.5 bg-indigo-50 hover:bg-indigo-100 border border-indigo-100 text-indigo-700 rounded-xl text-[11px] font-bold transition-all flex items-center gap-1.5 shrink-0 cursor-pointer select-none"
                    title="امسح علبة الدواء بكاميرا الباركود/QR لحقنه فوراً بالسلة"
                  >
                    <QrCode className="w-4 h-4" />
                    <span>مسح علبة 📷</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">الكمية الصادرة في الفاتورة</label>
                <input
                  type="number"
                  min="1"
                  value={saleQty}
                  onChange={(e) => setSaleQty(Math.max(1, parseInt(e.target.value) || 1))}
                  className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs"
                />
              </div>
            </div>

            <button
              onClick={addToCart}
              disabled={!selectedMedId}
              className="w-full sm:w-auto bg-emerald-600 hover:bg-emerald-700 text-white font-medium py-2.5 px-6 rounded-xl text-xs flex items-center justify-center gap-1.5 transition-all disabled:opacity-40"
            >
              <PlusCircle className="w-4 h-4" />
              أضف للفاتورة الحالية
            </button>

            {/* Invoicing Logs history */}
            <div className="border-t border-slate-100 pt-4">
              <h4 className="font-bold text-xs text-slate-400 mb-3 uppercase tracking-wider">العمليات الأخيرة المسجلة اليوم</h4>
              <div className="space-y-2 max-h-[220px] overflow-y-auto">
                {sales.map((sal) => (
                  <div key={sal.id} className="flex justify-between items-center bg-slate-50 p-2.5 rounded-xl text-xs">
                    <div>
                      <span className="font-bold text-slate-800">{sal.medicineName}</span>
                      <p className="text-[10px] text-slate-400 font-mono">الفاتورة: {sal.invoiceNo} • {(() => { const d = new Date(sal.date); return isNaN(d.getTime()) ? "—" : d.toLocaleTimeString("ar-DZ"); })()}</p>
                      {sal.couponApplied && (
                        <span className="inline-block mt-1 px-2 py-0.5 bg-rose-50 border border-rose-100 text-rose-600 rounded text-[9px] font-bold">
                          🏷️ خصم: {sal.couponApplied}
                        </span>
                      )}
                    </div>
                    <div className="text-left font-mono">
                      <span className="font-bold text-slate-700">{sal.quantity} وحدات</span>
                      {sal.discountAmount ? (
                        <>
                          <span className="text-[10px] text-slate-400 line-through block font-medium">
                            {((Number(sal.quantity) || 0) * (Number(sal.price) || 0)).toFixed(2)} دج
                          </span>
                          <p className="font-bold text-emerald-600">
                            +{(Number(sal.totalPrice) || 0).toFixed(2)} دج
                          </p>
                        </>
                      ) : (
                        <p className="font-bold text-emerald-600">
                          +{(Number(sal.totalPrice) || 0).toFixed(2)} دج
                        </p>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Checkout & Bill Widget (Right) */}
          <div className="lg:col-span-5 bg-slate-900 text-white p-6 rounded-3xl shadow-md min-h-[350px] flex flex-col justify-between">
            <div className="space-y-4">
              <div className="flex justify-between items-center border-b border-white/10 pb-3">
                <span className="text-xs bg-emerald-500 text-slate-950 px-2.5 py-1 rounded-full font-bold">INV-CRAFT-2026</span>
                <span className="text-xs font-mono text-slate-400">فاتورة بيع مباشرة</span>
              </div>

              {invoiceCart.length === 0 ? (
                <div className="text-center py-10 text-slate-500 space-y-2">
                  <FileText className="w-10 h-10 mx-auto text-slate-600" />
                  <p className="text-xs">سلة الفاتورة الحالية فارغة. أضف بعض الأدوية من واجهة البيع على اليسار.</p>
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[220px] overflow-y-auto pr-1">
                  {invoiceCart.map((item) => (
                    <div key={item.medicine.id} className="flex justify-between items-center gap-2 text-xs bg-white/5 p-2.5 rounded-xl border border-white/5">
                      <div className="min-w-0 flex-1">
                        <span className="font-bold block truncate">{item.medicine.name}</span>
                        <span className="text-[10px] text-slate-400 font-mono">
                          {item.qty} × {(Number(item.medicine.price) || 0).toFixed(2)} دج
                        </span>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => updateCartItemQty(item.medicine.id, -1)}
                          className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                          title="إنقاص الكمية"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="w-5 text-center font-mono font-bold text-[11px]">{item.qty}</span>
                        <button
                          type="button"
                          onClick={() => updateCartItemQty(item.medicine.id, 1)}
                          className="w-6 h-6 rounded-md bg-white/10 hover:bg-white/20 flex items-center justify-center text-white cursor-pointer"
                          title="زيادة الكمية"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                        <span className="font-bold text-emerald-400 font-mono min-w-[68px] text-left">
                          {(item.qty * (Number(item.medicine.price) || 0)).toFixed(2)} دج
                        </span>
                        <button
                          type="button"
                          onClick={() => removeCartItem(item.medicine.id)}
                          className="p-1 text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-md cursor-pointer"
                          title="إزالة من الفاتورة"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {invoiceCart.length > 0 && (
              <div className="border-t border-white/10 pt-4 mt-4 space-y-4">
                
                {/* Coupon Code section */}
                <div className="bg-white/5 p-3 rounded-2xl border border-white/5 space-y-2">
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] text-slate-300 font-bold">تطبيق كوبون تخفيض مالي:</span>
                    <span className="text-[9px] text-emerald-400">كوبونات معتمدة سريعة</span>
                  </div>
                  
                  {/* Suggest standard coupon buttons */}
                  <div className="flex flex-wrap gap-1">
                    {AVAILABLE_COUPONS.map((cp) => (
                      <button
                        key={cp.code}
                        type="button"
                        onClick={() => {
                          setCouponInput(cp.code);
                          handleApplyCoupon(cp.code);
                        }}
                        className={`text-[9px] font-bold px-2 py-1 rounded-md transition-all cursor-pointer ${
                          activeCoupon?.code === cp.code
                            ? "bg-emerald-500 text-slate-950 font-black"
                            : "bg-white/10 text-slate-300 hover:bg-white/15"
                        }`}
                        title={cp.description}
                      >
                        {cp.code} ({cp.discountPercent}%)
                      </button>
                    ))}
                  </div>

                  <div className="flex gap-1.5 mt-2">
                    <input
                      type="text"
                      placeholder="أدخل رمز كوبون مخصص..."
                      value={couponInput}
                      onChange={(e) => setCouponInput(e.target.value)}
                      className="bg-white/10 border border-white/10 text-white placeholder-slate-500 text-[10px] rounded-lg px-2 py-1.5 grow focus:outline-hidden focus:border-emerald-500"
                    />
                    <button
                      type="button"
                      onClick={() => handleApplyCoupon(couponInput)}
                      className="bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-[10px] font-black px-3 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
                    >
                      تطبيق
                    </button>
                    {activeCoupon && (
                      <button
                        type="button"
                        onClick={() => {
                          setActiveCoupon(null);
                          setCouponInput("");
                          setCouponSuccess("");
                          setCouponError("");
                        }}
                        className="bg-rose-500 hover:bg-rose-600 text-white text-[10px] font-bold px-2.5 py-1.5 rounded-lg transition-colors cursor-pointer shrink-0"
                        title="إلغاء الكوبون"
                      >
                        إلغاء
                      </button>
                    )}
                  </div>

                  {couponSuccess && (
                    <p className="text-[10px] text-emerald-400 font-bold bg-emerald-500/10 p-1.5 rounded border border-emerald-500/15">
                      ✓ {couponSuccess}
                    </p>
                  )}
                  {couponError && (
                    <p className="text-[10px] text-rose-400 font-bold bg-rose-500/10 p-1.5 rounded border border-rose-500/15">
                      ✗ {couponError}
                    </p>
                  )}
                </div>

                {/* Manual Discounts */}
                <div className="bg-white/5 p-3 rounded-2xl border border-white/5 space-y-2.5">
                  <span className="text-[11px] text-slate-300 font-bold block">تخفيض يدوي إضافي (اختياري):</span>
                  
                  <div className="grid grid-cols-2 gap-3">
                    {/* Manual Percent Slider */}
                    <div>
                      <div className="flex justify-between items-center mb-1 text-[10px] text-slate-400">
                        <span>نسبة مئوية:</span>
                        <span className="text-white font-mono font-bold">{manualDiscountPercent}%</span>
                      </div>
                      <input
                        type="range"
                        min="0"
                        max="100"
                        step="5"
                        value={manualDiscountPercent}
                        onChange={(e) => setManualDiscountPercent(parseInt(e.target.value) || 0)}
                        className="w-full accent-emerald-500 bg-white/15 h-1 rounded-lg cursor-pointer"
                      />
                    </div>

                    {/* Manual Fixed Price Input */}
                    <div>
                      <div className="flex justify-between items-center mb-1 text-[10px] text-slate-400">
                        <span>قيمة نقدية (دج):</span>
                        <span className="text-white font-mono font-bold">{manualDiscountDinar} دج</span>
                      </div>
                      <input
                        type="number"
                        min="0"
                        placeholder="خصم بقيمة..."
                        value={manualDiscountDinar || ""}
                        onChange={(e) => setManualDiscountDinar(Math.max(0, parseFloat(e.target.value) || 0))}
                        className="w-full bg-white/10 border border-white/10 text-white placeholder-slate-500 text-[10px] rounded-lg px-2 py-1 focus:outline-hidden focus:border-emerald-500 font-mono"
                      />
                    </div>
                  </div>
                </div>

                {/* Clear all discounts button */}
                {(activeCoupon || manualDiscountPercent > 0 || manualDiscountDinar > 0) && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveCoupon(null);
                      setCouponInput("");
                      setManualDiscountPercent(0);
                      setManualDiscountDinar(0);
                      setCouponSuccess("");
                      setCouponError("");
                    }}
                    className="w-full text-center text-[10px] text-rose-400 hover:text-rose-300 underline font-bold cursor-pointer"
                  >
                    تصفير وإلغاء جميع التخفيضات المطبقة
                  </button>
                )}

                {/* Detailed Invoice Cost Mathematics */}
                <div className="border-t border-white/10 pt-3 space-y-1.5 text-xs">
                  <div className="flex justify-between text-slate-400 font-medium">
                    <span>المجموع الإجمالي (المخزون):</span>
                    <span className="font-mono text-slate-300">
                      {invoiceCart.reduce((acc, curr) => acc + (curr.qty * curr.medicine.price), 0).toFixed(2)} دج
                    </span>
                  </div>

                  {/* Calculated Active discounts detail lines (capped at 100%) */}
                  {(() => {
                    const cappedPct = Math.min(100, (activeCoupon?.discountPercent || 0) + manualDiscountPercent);
                    const baseSum = invoiceCart.reduce((acc, curr) => acc + (curr.qty * (Number(curr.medicine.price) || 0)), 0);
                    return cappedPct > 0 ? (
                      <div className="flex justify-between text-rose-400 text-[11px]">
                        <span>إجمالي نسبة التخفيض (الكوبون + يدوي):</span>
                        <span className="font-mono font-bold">
                          -{cappedPct}% (-{(baseSum * (cappedPct / 100)).toFixed(2)} دج)
                        </span>
                      </div>
                    ) : null;
                  })()}

                  {manualDiscountDinar > 0 && (
                    <div className="flex justify-between text-rose-400 text-[11px]">
                      <span>تخفيض القيمة الثابتة الكلي:</span>
                      <span className="font-mono font-bold">-{manualDiscountDinar.toFixed(2)} دج</span>
                    </div>
                  )}

                  {/* Final Net price */}
                  <div className="flex justify-between font-bold text-white border-t border-white/10 pt-2 text-sm">
                    <span className="text-emerald-400">الصافي الإجمالي للدفع (Net):</span>
                    <span className="font-mono text-emerald-400 text-lg">
                      {Math.max(
                        0,
                        (() => {
                          const base = invoiceCart.reduce((acc, curr) => acc + (curr.qty * (Number(curr.medicine.price) || 0)), 0);
                          const cappedPct = Math.min(100, (activeCoupon?.discountPercent || 0) + manualDiscountPercent);
                          const rateDis = base * (cappedPct / 100);
                          return base - rateDis - manualDiscountDinar;
                        })()
                      ).toFixed(2)} دج
                    </span>
                  </div>
                </div>

                <button
                  onClick={checkoutInvoice}
                  className="w-full bg-emerald-500 hover:bg-emerald-600 text-slate-950 text-xs py-3 rounded-xl font-bold transition-all shadow-sm cursor-pointer"
                >
                  تأكيد البيع وطباعة سند الدفع للزبون
                </button>
              </div>
            )}
          </div>
        </div>

          <MonthlySalesChart 
            sales={sales} 
            medicines={medicines} 
            language={language || "ar"} 
          />
        </motion.div>
      )}

      {/* TAB CONTENT: RESERVATIONS */}
      {activeTab === "reservations" && (
        <motion.div 
          initial={{ opacity: 0, y: 12 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-4"
        >
          <div className="flex justify-between items-center">
            <h3 className="font-bold text-base text-slate-800">حجوزات المرضى عبر تطبيق الموبايل والإنترنت</h3>
            <span className="text-xs font-serif bg-indigo-50 text-indigo-700 px-3 py-1 rounded-full">تحديث فوري نشط</span>
          </div>

          <div className="overflow-x-auto border border-slate-100 rounded-2xl">
            <table className="w-full text-right text-xs">
              <thead className="bg-slate-50 text-slate-500 uppercase font-bold text-[10px] tracking-wider border-b border-slate-100">
                <tr>
                  <th className="px-6 py-4">رمز الحجز</th>
                  <th className="px-6 py-4">اسم المريض وهاتفه</th>
                  <th className="px-6 py-4">العلاج المحجوز والكمية</th>
                  <th className="px-6 py-4 text-center">وقت الاستلام المقترح</th>
                  <th className="px-6 py-4 text-center">تاريخ الحجز</th>
                  <th className="px-6 py-4 text-center">حالة الدفع والوسيلة</th>
                  <th className="px-6 py-4 text-center">حالة الطلب الحالي</th>
                  <th className="px-6 py-4 text-center">الإجراء الفوري</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reservations.map((res) => (
                  <tr key={res.id} className="hover:bg-slate-50/50 transition-colors">
                    <td className="px-6 py-4">
                      <span className="font-mono font-bold text-emerald-600 bg-emerald-50 border border-emerald-100 px-2 py-1 rounded-lg">
                        {res.code}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800">{res.consumerName}</div>
                      <div className="text-[10px] text-slate-400 font-mono">الهاتف: {res.consumerPhone}</div>
                      {res.consumerEmail && (
                        <div className="text-[10px] text-sky-600 font-mono">الإيميل: {res.consumerEmail}</div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800">{res.medicineName}</div>
                      <div className="text-[10px] text-emerald-600 font-bold">{res.quantity} وحدة محجوزة</div>
                    </td>
                    <td className="px-6 py-4 text-center font-bold text-slate-700 font-mono">🕚 {res.pickupTime}</td>
                    <td className="px-6 py-4 text-center text-slate-400 text-[10px] font-mono">
                      {(() => {
                        const d = new Date(res.reservationDate);
                        return isNaN(d.getTime()) ? (res.reservationDate || "—") : d.toLocaleDateString("ar-DZ");
                      })()}
                    </td>
                    <td className="px-6 py-4 text-center">
                      {res.paymentStatus === "paid" ? (
                        <div className="flex flex-col items-center gap-1">
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-300 inline-flex items-center gap-1 shadow-xs">
                            🟢 مدفوع مسبقاً
                          </span>
                          <span className="text-[9px] text-emerald-800 font-bold bg-emerald-50 px-1.5 py-0.5 rounded border border-emerald-200">
                            {res.paymentMethod === "baridimob" ? "📱 بريدي موب" : "💳 الذهبية / CIB"}
                          </span>
                          {res.paymentTransactionId && (
                            <span className="text-[8px] bg-slate-100 text-slate-500 font-mono rounded px-1 max-w-[120px] truncate" title={res.paymentTransactionId}>
                              Ref: {res.paymentTransactionId}
                            </span>
                          )}
                        </div>
                      ) : res.paymentStatus === "processing" ? (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-100 text-amber-800 border border-amber-300 animate-pulse">
                          ⏳ قيد المعالجة
                        </span>
                      ) : (
                        <div className="flex flex-col items-center gap-0.5">
                          <span className="px-2 py-0.5 rounded-full text-[9px] font-bold bg-slate-100 text-slate-600 border border-slate-200">
                            💵 كاش بالصيدلية
                          </span>
                          <span className="text-[8px] text-slate-400">غير مدفوع إلكترونياً</span>
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4 text-center">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        res.status === "pending" ? "bg-amber-100 text-amber-800" :
                        res.status === "ready" ? "bg-blue-100 text-blue-800 animate-pulse" :
                        res.status === "collected" ? "bg-emerald-100 text-emerald-800" : "bg-slate-100 text-slate-600"
                      }`}>
                        {res.status === "pending" ? "قيد المراجعة" :
                         res.status === "ready" ? "جاهز للاستلام" :
                         res.status === "collected" ? "تم الاستلام بنجاح" : "تم الإلغاء"}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1.5 items-center">
                        <div className="flex justify-center gap-1.5">
                          {res.status === "pending" && (
                            <button
                              onClick={() => onUpdateReservation(res.id, "ready")}
                              className="bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-bold py-1 px-2.5 rounded-lg transition-all cursor-pointer shadow-xs"
                            >
                              تجهيز العلاج
                            </button>
                          )}
                          {res.status === "ready" && (
                            <button
                              onClick={() => onUpdateReservation(res.id, "collected")}
                              className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-bold py-1 px-2.5 rounded-lg transition-all cursor-pointer shadow-xs"
                            >
                              جرى التسليم للزبون
                            </button>
                          )}
                          {res.status !== "collected" && res.status !== "cancelled" && (
                            <button
                              onClick={() => onUpdateReservation(res.id, "cancelled")}
                              className="text-[10px] border border-slate-200 hover:bg-slate-50 text-slate-400 py-1 px-2 rounded-lg transition-all cursor-pointer"
                            >
                              إلغاء
                            </button>
                          )}
                        </div>

                        {/* Real Patient Communication Quick Links */}
                        <div className="flex items-center gap-1 pt-1 border-t border-slate-100">
                          <a
                            href={`sms:${(res.consumerPhone || "").replace(/\s+/g, "")}?body=${encodeURIComponent(
                              `صيدلية الشفاء: مرحباً ${res.consumerName}، تم تجهيز دواء "${res.medicineName}" وهو جاهز للاستلام بكود: ${res.code}. نشكركم.`
                            )}`}
                            className="p-1 px-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded border border-emerald-200 text-[9px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                            title="إرسال SMS مباشر للمريض"
                          >
                            <span>📱</span>
                            <span>SMS</span>
                          </a>
                          <a
                            href={`https://wa.me/${(res.consumerPhone || "").replace(/^0/, "213").replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                              `*إشعار من صيدلية الشفاء - SauverPharm* 🇩🇿\n\nمرحباً بك *${res.consumerName}*،\nطلبك لدواء *${res.medicineName}* (كود: *${res.code}*) أضحى جاهزاً للاستلام بالصيدلية.\n\nأهلاً وسهلاً بك في أي وقت.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 px-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded border border-emerald-200 text-[9px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                            title="إرسال رسالة واتساب للمريض"
                          >
                            <span>💬</span>
                            <span>واتساب</span>
                          </a>
                          {res.consumerEmail && (
                            <a
                              href={`mailto:${res.consumerEmail}?subject=${encodeURIComponent(
                                `دواؤك جاهز للاستلام: ${res.medicineName} (كود: ${res.code})`
                              )}&body=${encodeURIComponent(
                                `السلام عليكم ${res.consumerName}،\nنفيدكم بأن دواء ${res.medicineName} قد تم تجهيزه بصيدلية الشفاء وجاهز لاستلامكم.\nكود الاستلام: ${res.code}\nدمتم بصحة وعافية.`
                              )}`}
                              className="p-1 px-1.5 bg-sky-50 hover:bg-sky-100 text-sky-800 rounded border border-sky-200 text-[9px] font-bold inline-flex items-center gap-0.5 cursor-pointer"
                              title="إرسال بريد إلكتروني للمريض"
                            >
                              <span>✉️</span>
                              <span>إيميل</span>
                            </a>
                          )}
                        </div>
                      </div>
                    </td>
                  </tr>
                ))}

                {reservations.length === 0 && (
                  <tr>
                    <td colSpan={8} className="text-center py-12 text-slate-400">
                      لا يوجد أي حجوزات نشطة حالياً من لدن المرضى.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </motion.div>
      )}

      {/* TAB CONTENT: SUPPLIERS */}
      {activeTab === "suppliers" && (
        <motion.div 
          initial={{ opacity: 0, y: 12 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-6"
        >
          <div className="flex justify-between items-center">
            <div>
              <h3 className="font-bold text-base text-slate-800">إدارة شبكة الموردين ومصادر الشراء</h3>
              <p className="text-xs text-slate-400 mt-1">تنسيق فواتير توريد الأدوية والحالات الطارئة.</p>
            </div>
            <button
              onClick={() => setShowSuppModal(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs py-2 px-4 rounded-xl font-bold transition-all flex items-center gap-1"
            >
              <PlusCircle className="w-4 h-4" />
              أضف شريك توريد
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
            {suppliers.map((supp) => (
              <div key={supp.id} className="border border-slate-100 p-5 rounded-2xl bg-slate-50/50 flex flex-col justify-between">
                <div className="space-y-3">
                  <div className="flex justify-between items-start">
                    <span className="text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded">
                      شريك موثق
                    </span>
                    <button
                      onClick={() => onModifySupplier("delete", supp)}
                      className="text-slate-400 hover:text-rose-600 transition-colors"
                      title="حذف المورد"
                    >
                      <Trash className="w-4 h-4" />
                    </button>
                  </div>
                  <h4 className="font-bold text-slate-800 text-sm">{supp.name}</h4>
                  <div className="space-y-1.5 text-xs text-slate-500">
                    <p>📞 الهاتف: <span className="font-mono">{supp.phone}</span></p>
                    <p>📍 المقر: <span>{supp.address}</span></p>
                    <p>📧 الإيميل: <span className="font-mono">{supp.email}</span></p>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-slate-200/50 flex justify-between items-center text-[11px]">
                  <span className="text-slate-400">الأدوية الموردة:</span>
                  <span className="font-bold text-slate-700">{supp.productsCount} صنف مسجل</span>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* TAB CONTENT: PREDICTIVE STOCK COVERAGE & REORDER ENGINE v2.1 */}
      {activeTab === "forecast" && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="space-y-6"
          dir={language === "ar" ? "rtl" : "ltr"}
        >
          {/* Header, Sandbox Switcher & Statistical Parameters */}
          <div className="bg-white p-6 rounded-3xl border border-emerald-100 shadow-xs space-y-5">
            <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800">
                    محرك التنبؤ الإحصائي والتعلم الآلي الزمني v2.1
                  </span>
                  <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 text-slate-700 font-mono">
                    تقسيم زمني صارم (Train/Test Split)
                  </span>
                  {activeForecastSummary.containsSyntheticData ? (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300">
                      وضع المحاكاة التجريبية (بيانات اصطناعية)
                    </span>
                  ) : (
                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black bg-sky-50 text-sky-800 border border-sky-200">
                      بيانات الصيدلية الفعلية
                    </span>
                  )}
                  {loadingForecastApi && (
                    <span className="text-[10px] text-slate-400 font-bold">جاري التحديث...</span>
                  )}
                </div>
                <h3 className="font-black text-base text-slate-900 mt-1.5">
                  مؤشرات كفاية المخزون القابل للاستخدام، تقييم النماذج، ومخاطر النفاد الاستباقية
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  يقارن المحرك المتوسط المتحرك والتنعيم الأسي ونموذج الانحدار الخطي (ML) مع خط الأساس البسيط على بيانات اختبار مستقبلية معزولة لحساب MAE وWAPE، مع استبعاد الكميات منتهية الصلاحية وتوضيح أسباب كل تنبيه.
                </p>
              </div>

              {/* Controls: Data Mode, Scenario, Lead Time, Target Coverage */}
              <div className="flex flex-wrap items-center gap-2.5 bg-slate-50 p-3 rounded-2xl border border-slate-200/80 text-xs">
                <div className="flex items-center rounded-xl bg-white border border-slate-200 p-0.5">
                  <button
                    type="button"
                    onClick={() => setDataMode("real_only")}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                      dataMode === "real_only"
                        ? "bg-emerald-600 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    البيانات الحقيقية
                  </button>
                  <button
                    type="button"
                    onClick={() => setDataMode("sandbox_simulation")}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-colors cursor-pointer ${
                      dataMode === "sandbox_simulation"
                        ? "bg-amber-500 text-white"
                        : "text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    بيئة تجريبية (محاكاة)
                  </button>
                </div>

                {dataMode === "sandbox_simulation" && (
                  <label className="flex items-center gap-1.5 font-bold text-amber-900">
                    <span>السيناريو:</span>
                    <select
                      value={sandboxScenario}
                      onChange={(e) => setSandboxScenario(e.target.value as SyntheticScenarioType)}
                      className="bg-amber-50 border border-amber-200 rounded-lg px-2 py-1 font-bold text-amber-900 cursor-pointer"
                    >
                      <option value="balanced">طلب متوازن</option>
                      <option value="demand_surge">طفرة طلب حادة</option>
                      <option value="supply_disruption">تأخر وتذبذب التوريد</option>
                      <option value="expiry_stress">ضغط انتهاء الصلاحية</option>
                    </select>
                  </label>
                )}

                <label className="flex items-center gap-1.5 font-bold text-slate-700">
                  <Truck className="w-4 h-4 text-emerald-600" />
                  <span>مهلة التوريد:</span>
                  <select
                    value={leadTimeDays}
                    onChange={(e) => setLeadTimeDays(Number(e.target.value))}
                    className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-mono font-bold text-emerald-800 cursor-pointer"
                  >
                    {[1, 2, 3, 5, 7, 10, 14].map((d) => (
                      <option key={d} value={d}>{d} أيام</option>
                    ))}
                  </select>
                </label>

                <label className="flex items-center gap-1.5 font-bold text-slate-700">
                  <Clock className="w-4 h-4 text-indigo-600" />
                  <span>التغطية:</span>
                  <select
                    value={targetCoverageDays}
                    onChange={(e) => setTargetCoverageDays(Number(e.target.value))}
                    className="bg-white border border-slate-200 rounded-lg px-2 py-1 font-mono font-bold text-indigo-800 cursor-pointer"
                  >
                    {[7, 15, 21, 30, 45].map((d) => (
                      <option key={d} value={d}>{d} يوم</option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {/* Synthetic Disclaimer Banner (mandatory whenever synthetic records are shown) */}
            {activeForecastSummary.containsSyntheticData && (
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-300 text-amber-950 flex items-start gap-3">
                <AlertOctagon className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                <div className="text-xs space-y-1">
                  <div className="font-black">
                    بيانات تجريبية اصطناعية — غير حقيقية وليست نتائج سوقية أو علمية فعلية
                  </div>
                  <p className="text-amber-900 leading-relaxed">
                    {activeForecastSummary.syntheticDisclaimer || SYNTHETIC_DISCLAIMER_AR} جميع الأرصدة ومعدلات الاستهلاك وتواريخ الصلاحية الظاهرة هنا مولّدة للمحاكاة فقط ويمكن التحول للبيانات الحقيقية في أي وقت.
                  </p>
                </div>
              </div>
            )}

            {/* KPI & Model Quality Evaluation Cards */}
            {(() => {
              const highRiskItems = medicineForecasts.filter((f) => f.riskTier === "high").length;
              const mediumRiskItems = medicineForecasts.filter((f) => f.riskTier === "medium").length;
              const lowRiskItems = medicineForecasts.filter((f) => f.riskTier === "low").length;
              const totalExpiredUnits = medicineForecasts.reduce((acc, f) => acc + f.expiredQuantity, 0);
              const totalUsableUnits = medicineForecasts.reduce((acc, f) => acc + f.usableQuantity, 0);
              const totalReorderUnits = medicineForecasts.reduce((acc, f) => acc + f.suggestedRestockQty, 0);
              const { evaluatedCount, insufficientDataCount, avgWape, avgMae, avgBaselineWape } =
                activeForecastSummary.modelSummary;

              return (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                  <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-100">
                    <span className="text-[11px] font-bold text-emerald-700">المخزون القابل للاستخدام والكفاية</span>
                    <div className="text-2xl font-black text-emerald-950 font-mono mt-1">
                      {activeForecastSummary.avgDaysOfCoverage} يوم
                    </div>
                    <p className="text-[10px] text-emerald-800 mt-0.5 font-mono">
                      صالح: {totalUsableUnits} وحدة {totalExpiredUnits > 0 ? `• مستبعد منتهٍ: ${totalExpiredUnits}` : ""}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-100">
                    <span className="text-[11px] font-bold text-rose-700">تصنيف مخاطر نفاد المخزون</span>
                    <div className="text-2xl font-black text-rose-700 font-mono mt-1">
                      {highRiskItems} مرتفع • {mediumRiskItems} متوسط
                    </div>
                    <p className="text-[10px] text-rose-600 mt-0.5">
                      مخاطر منخفضة (مستقر): {lowRiskItems} أصناف
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-sky-50/70 border border-sky-200">
                    <span className="text-[11px] font-bold text-sky-900">جودة نماذج التنبؤ (Out-of-Sample)</span>
                    <div className="text-2xl font-black text-sky-950 font-mono mt-1">
                      {avgWape !== null ? `WAPE ${avgWape}%` : "قيد جمع البيانات"}
                    </div>
                    <p className="text-[10px] text-sky-800 mt-0.5 font-mono">
                      {avgMae !== null ? `MAE ${avgMae} • خط الأساس ${avgBaselineWape ?? "—"}%` : "تحتاج ≥10 أيام تاريخية"} • غير كافٍ: {insufficientDataCount} / مقيّم: {evaluatedCount}
                    </p>
                  </div>

                  <div className="p-4 rounded-2xl bg-indigo-50/70 border border-indigo-100">
                    <span className="text-[11px] font-bold text-indigo-800">التموين المقترح لتغطية {targetCoverageDays} يوم</span>
                    <div className="text-2xl font-black text-indigo-900 font-mono mt-1">+{totalReorderUnits} وحدة</div>
                    <p className="text-[10px] text-indigo-700 font-mono mt-0.5">
                      تكلفة تقديرية: {Math.round(activeForecastSummary.estimatedRestockBudgetDzd).toLocaleString()} دج
                    </p>
                  </div>
                </div>
              );
            })()}

            {/* Filter Pills */}
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {[
                { id: "all", label: `كل الأدوية (${medicineForecasts.length})` },
                { id: "action_needed", label: `تحتاج إعادة تموين (${forecastActionCount})` },
                { id: "critical", label: `مخاطر مرتفعة (${medicineForecasts.filter(f => f.riskTier === "high").length})` },
                { id: "warning", label: `مخاطر متوسطة (${medicineForecasts.filter(f => f.riskTier === "medium").length})` },
              ].map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setForecastFilter(pill.id as any)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold cursor-pointer transition-all ${
                    forecastFilter === pill.id
                      ? "bg-emerald-600 text-white shadow-xs"
                      : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            {/* Forecast Analytical Table v2.1 */}
            <div className="overflow-x-auto border border-slate-100 rounded-2xl">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-500 font-bold text-[10px] uppercase border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">الدواء ومصدر البيانات</th>
                    <th className="px-4 py-3 text-center">الصالح / المنتهي</th>
                    <th className="px-4 py-3 text-center">النموذج ودقة التنبؤ (MAE/WAPE)</th>
                    <th className="px-4 py-3 text-center">كفاية المخزون ومستوى الخطر</th>
                    <th className="px-4 py-3 text-center">نقطة الطلب والتموين</th>
                    <th className="px-4 py-3">أسباب التنبيه والتوصية</th>
                    <th className="px-4 py-3 text-center">إجراء</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {medicineForecasts
                    .filter((f) => {
                      if (forecastFilter === "action_needed") return f.riskTier === "high" || f.riskTier === "medium";
                      if (forecastFilter === "critical") return f.riskTier === "high";
                      if (forecastFilter === "warning") return f.riskTier === "medium";
                      return true;
                    })
                    .map((f) => {
                      const medObj = f.isSynthetic ? undefined : medicines.find((m) => m.id === f.medicineId);
                      const coveragePct = Math.min(100, Math.round((f.daysOfCoverage / Math.max(1, targetCoverageDays)) * 100));
                      const defaultSupplier =
                        suppliers.find((s) => (s.name || "").toLowerCase().includes("saidal")) || suppliers[0];

                      const riskBadgeClass =
                        f.riskTier === "high"
                          ? "bg-rose-100 text-rose-800 border-rose-200"
                          : f.riskTier === "medium"
                            ? "bg-amber-100 text-amber-800 border-amber-200"
                            : "bg-emerald-100 text-emerald-800 border-emerald-200";
                      const riskLabel =
                        f.riskTier === "high" ? "خطر مرتفع" : f.riskTier === "medium" ? "خطر متوسط" : "خطر منخفض";

                      return (
                        <tr key={f.medicineId} className="hover:bg-slate-50/60 transition-colors align-top">
                          <td className="px-4 py-3">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="font-bold text-slate-800">{f.medicineName}</span>
                              {f.isSynthetic ? (
                                <span className="px-1.5 py-0.5 rounded bg-amber-100 text-amber-900 text-[9px] font-black">
                                  بيانات تجريبية
                                </span>
                              ) : (
                                <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-800 text-[9px] font-bold">
                                  حقيقي
                                </span>
                              )}
                            </div>
                            <div className="flex items-center gap-1.5 mt-1 text-[10px] text-slate-400">
                              <span>{f.isEmergency ? "🚨 استعجالي" : f.category}</span>
                              <span>•</span>
                              <span>استهلاك: {f.dailyConsumption}/يوم (±{f.demandStdDev})</span>
                            </div>
                          </td>

                          <td className="px-4 py-3 text-center font-mono">
                            <div className="font-black text-slate-800">{f.usableQuantity} صالح</div>
                            {f.expiredQuantity > 0 && (
                              <span className="block text-[9.5px] font-bold text-rose-600 mt-0.5">
                                {f.expiredQuantity} منتهي الصلاحية (مستبعد)
                              </span>
                            )}
                            {f.nearExpiryQuantity > 0 && (
                              <span className="block text-[9.5px] font-bold text-amber-600 mt-0.5">
                                {f.nearExpiryQuantity} قريب الانتهاء
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-center">
                            <div className="font-bold text-slate-800 text-[11px]">{f.winningModelLabel}</div>
                            {f.forecastQuality === "insufficient_data" ? (
                              <div className="mt-1 inline-block px-2 py-0.5 rounded-lg bg-slate-100 text-slate-600 text-[9.5px] font-bold">
                                بيانات غير كافية ({f.confidencePercent}% ثقة)
                              </div>
                            ) : (
                              <div className="mt-1 space-y-0.5 font-mono text-[10px]">
                                <div className="text-sky-800 font-bold">
                                  MAE {f.modelMetrics.mae} • WAPE {f.modelMetrics.wape}%
                                </div>
                                <div className="text-slate-400">
                                  الأساس: {f.modelMetrics.baselineWape}%
                                  {f.modelMetrics.improvementVsBaselinePct !== null && f.modelMetrics.improvementVsBaselinePct > 0
                                    ? ` (تحسن +${f.modelMetrics.improvementVsBaselinePct}%)`
                                    : ""}
                                </div>
                                <div className="text-emerald-700 font-sans font-bold">
                                  جودة: {f.forecastQuality === "high" ? "عالية" : f.forecastQuality === "medium" ? "متوسطة" : "منخفضة"} ({f.confidencePercent}%)
                                </div>
                              </div>
                            )}
                            <p className="text-[9.5px] text-slate-400 mt-1 max-w-[180px] mx-auto leading-snug">
                              {f.qualityExplanation}
                            </p>
                          </td>

                          <td className="px-4 py-3 text-center">
                            <div className="mb-1">
                              <span className={`px-2 py-0.5 rounded-full text-[10px] font-black border ${riskBadgeClass}`}>
                                {riskLabel}
                              </span>
                            </div>
                            <div className={`font-mono font-black ${
                              f.riskTier === "high" ? "text-rose-600" :
                              f.riskTier === "medium" ? "text-amber-600" : "text-emerald-700"
                            }`}>
                              {f.daysOfCoverage >= 365 ? "+365" : f.daysOfCoverage} يوم
                            </div>
                            <div className="w-24 mx-auto bg-slate-100 h-1.5 rounded-full overflow-hidden mt-1">
                              <div
                                className={`h-full rounded-full ${
                                  f.riskTier === "high" ? "bg-rose-500" :
                                  f.riskTier === "medium" ? "bg-amber-500" : "bg-emerald-500"
                                }`}
                                style={{ width: `${Math.max(6, coveragePct)}%` }}
                              />
                            </div>
                            {f.estimatedStockoutDate && (
                              <span className="text-[9.5px] font-mono text-slate-400 block mt-0.5">
                                النفاد: {f.estimatedStockoutDate}
                              </span>
                            )}
                          </td>

                          <td className="px-4 py-3 text-center font-mono">
                            <div className="font-bold text-slate-700">نقطة الطلب: {f.reorderPoint}</div>
                            <div className="text-[9.5px] text-slate-400">احتياطي: {f.safetyStockUnits}</div>
                            <div className="mt-1.5">
                              {f.suggestedRestockQty > 0 ? (
                                <span className="px-2.5 py-1 rounded-xl bg-indigo-50 text-indigo-800 border border-indigo-200 font-black">
                                  +{f.suggestedRestockQty} وحدة
                                </span>
                              ) : (
                                <span className="text-slate-400 font-bold">مكتفٍ (0)</span>
                              )}
                            </div>
                          </td>

                          <td className="px-4 py-3 text-[10.5px] text-slate-600 max-w-xs space-y-1.5">
                            <div className="font-bold text-slate-800 leading-snug">{f.recommendationText}</div>
                            <ul className="space-y-0.5 text-[10px] text-slate-500 list-disc list-inside">
                              {f.alertReasons.map((reason, rIdx) => (
                                <li key={rIdx}>{reason}</li>
                              ))}
                            </ul>
                          </td>

                          <td className="px-4 py-3 text-center">
                            {f.isSynthetic ? (
                              <span className="inline-block px-2.5 py-1 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                                محاكاة فقط
                              </span>
                            ) : medObj && (f.suggestedRestockQty > 0 || f.riskTier === "high") ? (
                              <button
                                type="button"
                                onClick={() => {
                                  setSupplierMed(medObj);
                                  setSupplierSelectedId(defaultSupplier?.id || "");
                                }}
                                className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-[10px] font-bold cursor-pointer transition-colors whitespace-nowrap"
                              >
                                طلب تموين 📦
                              </button>
                            ) : (
                              <span className="text-[10px] font-bold text-emerald-600">مستقر ✓</span>
                            )}
                          </td>
                        </tr>
                      );
                    })}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* TAB CONTENT: STOCK MOVEMENTS & BATCH LEDGER */}
      {activeTab === "movements" && (
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="space-y-6"
          dir={language === "ar" ? "rtl" : "ltr"}
        >
          <div className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-4">
              <div>
                <h3 className="font-black text-base text-slate-900 flex items-center gap-2">
                  <ArrowLeftRight className="w-5 h-5 text-emerald-600" />
                  <span>{i18n.movementsTabLabel}</span>
                </h3>
                <p className="text-xs text-slate-500 mt-1">
                  توثيق حركات الدخول (استلام دفعات جديدة)، الخروج، التسوية الجردية، وعزل المنتهي وفق نظام تتبع FEFO.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  if (stockMovements.length === 0) {
                    setActionNotification({ type: "error", text: "لا توجد حركات مسجلة للتصدير حالياً." });
                    setTimeout(() => setActionNotification(null), 4000);
                    return;
                  }
                  const fileName = exportMovementsToCsv(stockMovements, language);
                  setActionNotification({
                    type: "success",
                    text: `تم تصدير سجل الحركات (${stockMovements.length} حركة • ${fileName}) بصيغة CSV بنجاح.`,
                  });
                  setTimeout(() => setActionNotification(null), 4000);
                }}
                className="px-3.5 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
              >
                <Download className="w-4 h-4" />
                <span>{i18n.exportCsvBtn}</span>
              </button>
            </div>

            {onRecordStockMovement && (
              <form onSubmit={handleSubmitMovement} className="bg-slate-50/80 border border-slate-200/80 p-4 rounded-2xl space-y-4">
                <div className="text-xs font-black text-slate-800">تسجيل حركة مخزون جديدة</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">الدواء</label>
                    <select
                      required
                      value={movementForm.medicineId}
                      onChange={(e) => {
                        const chosen = medicines.find((m) => m.id === e.target.value);
                        setMovementForm((prev) => ({
                          ...prev,
                          medicineId: e.target.value,
                          expiryDate: chosen?.expiryDate || prev.expiryDate,
                        }));
                      }}
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs"
                    >
                      <option value="">اختر الدواء...</option>
                      {medicines.map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.name} (صالح: {summarizeBatchAvailability(m).usableQuantity})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">نوع الحركة</label>
                    <select
                      value={movementForm.type}
                      onChange={(e) => setMovementForm((prev) => ({ ...prev, type: e.target.value as StockMovementType }))}
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-bold"
                    >
                      <option value="in">دخول / استلام دفعة جديدة (+)</option>
                      <option value="out">خروج / صرف يدوي (FEFO -)</option>
                      <option value="adjustment">تسوية جردية (=)</option>
                      <option value="expired_quarantine">عزل منتهي الصلاحية</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">
                      {movementForm.type === "adjustment" ? "الكمية الجديدة المعتمدة" : "الكمية"}
                    </label>
                    <input
                      type="number"
                      min={movementForm.type === "adjustment" ? 0 : 1}
                      required
                      value={movementForm.quantity}
                      onChange={(e) => setMovementForm((prev) => ({ ...prev, quantity: parseInt(e.target.value, 10) || 0 }))}
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-mono tabular-nums"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">تاريخ الصلاحية (للدفعة الواردة)</label>
                    <input
                      type="date"
                      value={movementForm.expiryDate}
                      onChange={(e) => setMovementForm((prev) => ({ ...prev, expiryDate: e.target.value }))}
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">رقم الدفعة (Batch No.)</label>
                    <input
                      type="text"
                      placeholder="مثال: LOT-2026-B4"
                      value={movementForm.batchNumber}
                      onChange={(e) => setMovementForm((prev) => ({ ...prev, batchNumber: e.target.value }))}
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs font-mono"
                    />
                  </div>

                  <div>
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">المورد (اختياري)</label>
                    <input
                      type="text"
                      placeholder="اسم الموزع"
                      value={movementForm.supplierName}
                      onChange={(e) => setMovementForm((prev) => ({ ...prev, supplierName: e.target.value }))}
                      className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs"
                    />
                  </div>

                  <div className="sm:col-span-2">
                    <label className="text-[11px] font-bold text-slate-600 block mb-1">ملاحظة / سبب العملية</label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        placeholder="مثال: استلام فاتورة توريد شهرية"
                        value={movementForm.reason}
                        onChange={(e) => setMovementForm((prev) => ({ ...prev, reason: e.target.value }))}
                        className="flex-1 p-2.5 bg-white border border-slate-200 rounded-xl text-xs"
                      />
                      <button
                        type="submit"
                        disabled={movementSubmitting}
                        className="px-4 py-2.5 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-black cursor-pointer shrink-0"
                      >
                        {movementSubmitting ? "جاري الحفظ..." : "تسجيل الحركة"}
                      </button>
                    </div>
                  </div>
                </div>
              </form>
            )}

            {/* Ledger Search & Filter */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  placeholder="ابحث باسم الدواء، رقم الدفعة، الموظف أو السبب..."
                  value={movementSearch}
                  onChange={(e) => setMovementSearch(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs"
                />
              </div>
              <select
                value={movementTypeFilter}
                onChange={(e) => setMovementTypeFilter(e.target.value as any)}
                className="p-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold"
              >
                <option value="all">جميع أنواع الحركات</option>
                <option value="in">دخول مخزون</option>
                <option value="out">خروج / بيع</option>
                <option value="reservation_pickup">تسليم حجز</option>
                <option value="adjustment">تسوية جرد</option>
                <option value="expired_quarantine">عزل منتهي الصلاحية</option>
              </select>
            </div>

            <div className="overflow-x-auto border border-slate-100 rounded-2xl">
              <table className="w-full text-right text-xs">
                <thead className="bg-slate-50 text-slate-500 uppercase font-bold text-[10px] border-b border-slate-100">
                  <tr>
                    <th className="px-4 py-3">التاريخ والوقت</th>
                    <th className="px-4 py-3">الدواء</th>
                    <th className="px-4 py-3">نوع الحركة</th>
                    <th className="px-4 py-3 text-center">التغيّر</th>
                    <th className="px-4 py-3 text-center">الرصيد (قبل → بعد)</th>
                    <th className="px-4 py-3">الدفعة / الصلاحية</th>
                    <th className="px-4 py-3">المنفّذ والسبب</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stockMovements
                    .filter((mv) => {
                      const matchesType = movementTypeFilter === "all" || mv.type === movementTypeFilter;
                      const q = movementSearch.trim().toLowerCase();
                      const matchesQ =
                        !q ||
                        mv.medicineName.toLowerCase().includes(q) ||
                        (mv.batchNumber || "").toLowerCase().includes(q) ||
                        (mv.actorName || "").toLowerCase().includes(q) ||
                        (mv.reason || "").toLowerCase().includes(q);
                      return matchesType && matchesQ;
                    })
                    .slice(0, 80)
                    .map((mv) => (
                      <tr key={mv.id} className="hover:bg-slate-50/50">
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-500">
                          {new Date(mv.createdAt).toLocaleString("ar-DZ", {
                            month: "short",
                            day: "numeric",
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </td>
                        <td className="px-4 py-3 font-bold text-slate-800">{mv.medicineName}</td>
                        <td className="px-4 py-3">
                          <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                            mv.type === "in"
                              ? "bg-emerald-50 text-emerald-700"
                              : mv.type === "expired_quarantine"
                                ? "bg-rose-50 text-rose-700"
                                : mv.type === "adjustment"
                                  ? "bg-amber-50 text-amber-800"
                                  : "bg-sky-50 text-sky-700"
                          }`}>
                            {mv.type === "in"
                              ? "دخول"
                              : mv.type === "out"
                                ? "خروج"
                                : mv.type === "reservation_pickup"
                                  ? "تسليم حجز"
                                  : mv.type === "expired_quarantine"
                                    ? "عزل منتهي"
                                    : "تسوية"}
                          </span>
                        </td>
                        <td className={`px-4 py-3 text-center font-mono font-black tabular-nums ${
                          mv.quantityDelta >= 0 ? "text-emerald-700" : "text-rose-700"
                        }`}>
                          {mv.quantityDelta >= 0 ? `+${mv.quantityDelta}` : mv.quantityDelta}
                        </td>
                        <td className="px-4 py-3 text-center font-mono tabular-nums text-slate-600">
                          {mv.previousQuantity} → <strong className="text-slate-900">{mv.newQuantity}</strong>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-600">
                          {mv.batchNumber || "—"} {mv.expiryDate ? `• ${mv.expiryDate}` : ""}
                        </td>
                        <td className="px-4 py-3 text-[11px] text-slate-600">
                          <div className="font-bold text-slate-800">{mv.actorName || "النظام"}</div>
                          <div className="text-[10px] text-slate-500">{mv.reason || "—"}</div>
                        </td>
                      </tr>
                    ))}
                  {stockMovements.length === 0 && (
                    <tr>
                      <td colSpan={7} className="text-center py-10 text-slate-400">
                        لم يتم تسجيل أي حركات مخزون بعد.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </motion.div>
      )}

      {/* TAB CONTENT: AI */}
      {activeTab === "ai" && (
        <motion.div 
          initial={{ opacity: 0, y: 12 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 0.3, ease: "easeOut" }}
        >
          <SmartAnalyst 
            medicines={medicines}
            sales={sales}
            suppliers={suppliers}
            reservations={reservations}
            alerts={alerts}
            language={language}
          />
        </motion.div>
      )}

      {/* TAB CONTENT: ALERTS BOX */}
      {activeTab === "alerts" && (
        <motion.div 
          initial={{ opacity: 0, y: 12 }} 
          animate={{ opacity: 1, y: 0 }} 
          transition={{ duration: 0.3, ease: "easeOut" }}
          className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-4"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
            <div>
              <h3 className="font-bold text-base text-slate-800">مركز إشعارات وتقويض الخسائر الذكي</h3>
              <p className="text-xs text-slate-500 mt-1">
                يقوم النظام بفحص صلاحيات الأدوية ونسب ركودها بصورة فورية على مدار الساعة لتنبيه الصيدلاني بأي طارئ.
              </p>
            </div>
            {expiringMedicinesCount > 0 && (
              <span className="text-[10px] bg-rose-50 text-rose-700 border border-rose-200 rounded px-2.5 py-1 font-bold whitespace-nowrap self-start sm:self-center font-sans">
                تحتاج انتباهك: {expiringMedicinesCount} أدوية توشك على الانتهاء
              </span>
            )}
          </div>

          {/* Smart Purchasing & Inventory Health Recommendations Feed */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 py-1" dir="rtl">
            {/* Column 1: Out of stock critical items */}
            {(() => {
              const totalOosList = medicines.filter(m => summarizeBatchAvailability(m).usableQuantity <= 0);
              const standardSups = suppliers || [];
              
              return (
                <div className="bg-gradient-to-br from-indigo-50/50 to-slate-50 border border-indigo-100 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[9.5px] bg-indigo-600 text-white font-extrabold px-2.5 py-0.5 rounded-full font-sans uppercase tracking-wider">
                      توصية إعادة التزود 📢
                    </span>
                    <h4 className="font-extrabold text-xs text-slate-800">أدوية وعلاجات نافدة ننصح بطلبها</h4>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    الأدوية التالية مفقودة تماماً من الرف الرئيسي. يرجى توجيه طلب توريد مباشر لأحد الموزعين المعتمدين لتلبية رعاية المرضى:
                  </p>
                  
                  {totalOosList.length > 0 ? (
                    <div className="space-y-2">
                      {totalOosList.slice(0, 3).map((oosMed) => {
                        const suggestedSupplier = standardSups.find(s => 
                          (s.name || "").toLowerCase().includes("saidal") || (Number(s.productsCount) || 0) > 50
                        ) || standardSups[0];

                        return (
                          <div key={oosMed.id} className="bg-white border border-slate-200 p-2.5 rounded-xl flex items-center justify-between gap-3 text-right shadow-xs">
                            <div className="flex items-center gap-2 overflow-hidden">
                              <span className="text-[11px] bg-indigo-50 p-1 rounded">📦</span>
                              <div className="min-w-0">
                                <span className="font-black text-xs text-slate-800 block leading-tight truncate">{oosMed.name}</span>
                                <span className="text-[9px] text-indigo-600 block pt-0.5 truncate">المزود المقترح: {(suggestedSupplier?.name || "").split(" ")[0] || "تصفية الإمداد"}</span>
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                setSupplierMed(oosMed);
                                setSupplierSelectedId(suggestedSupplier?.id || "");
                              }}
                              className="text-[10px] bg-indigo-600 hover:bg-indigo-700 text-white font-bold px-2.5 py-1.5 rounded-xl transition-all cursor-pointer shrink-0 font-sans hover:scale-[1.01] active:scale-[0.99] shadow-xs"
                            >
                              طلب علاج 📦
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-400 text-center py-2">جميع الأدوية الأساسية والطارئة متوفرة بالمخزون حالياً ✅</p>
                  )}
                </div>
              );
            })()}

            {/* Column 2: Loss Prevention Near-Expiry recommendations */}
            {(() => {
              const currentDate = new Date();
              const nearExpiryList = medicines.filter(m => {
                const summary = summarizeBatchAvailability(m);
                if (summary.usableQuantity <= 0) return false;
                if (summary.nearExpiryQuantity > 0) return true;
                const expDate = new Date(summary.nearestActiveExpiryDate || m.expiryDate);
                if (isNaN(expDate.getTime())) return false;
                const diffTime = expDate.getTime() - currentDate.getTime();
                const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                return diffDays > 0 && diffDays <= 180;
              });

              return (
                <div className="bg-gradient-to-br from-rose-50/50 to-slate-50 border border-rose-100 rounded-2xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-[9.5px] bg-rose-600 text-white font-extrabold px-2.5 py-0.5 rounded-full font-sans uppercase tracking-wider">
                      أولوية المبيعات 🏷️
                    </span>
                    <h4 className="font-extrabold text-xs text-slate-800">اقتراحات للحد من خسائر تاريخ الصلاحية</h4>
                  </div>
                  <p className="text-[11px] text-slate-500 leading-relaxed">
                    تحتوي الصيدلية على حصص تقترب صلاحيتها من الانتهاء. نقترح تقديم خصم فوري في الفاتورة لتعجيل بيعها بدلاً من تلفها:
                  </p>

                  {nearExpiryList.length > 0 ? (
                    <div className="space-y-2">
                      {nearExpiryList.slice(0, 3).map((expMed) => {
                        const expTime = new Date(expMed.expiryDate).getTime();
                        const daysLeft = isNaN(expTime) ? 0 : Math.ceil((expTime - currentDate.getTime()) / (1000 * 60 * 60 * 24));
                        const discountValue = daysLeft <= 30 ? 40 : daysLeft <= 90 ? 25 : 15;

                        return (
                          <div key={expMed.id} className="bg-white border border-slate-200 p-2.5 rounded-xl flex items-center justify-between gap-3 text-right shadow-xs">
                            <div className="flex items-center gap-2 overflow-hidden">
                              <span className="text-[11px] bg-rose-50 p-1 rounded">⏳</span>
                              <div className="min-w-0">
                                <span className="font-black text-xs text-slate-800 block leading-tight truncate">{expMed.name}</span>
                                <span className="text-[9px] text-rose-600 font-bold block pt-0.5 truncate">تبقت: {daysLeft} يوم ({expMed.expiryDate})</span>
                              </div>
                            </div>
                            <button
                              onClick={() => {
                                setDiscountMed(expMed);
                                setDiscountPercentage(discountValue);
                              }}
                              className="text-[10px] bg-rose-600 hover:bg-rose-700 text-white font-bold px-2.5 py-1.5 rounded-xl transition-all cursor-pointer shrink-0 font-sans hover:scale-[1.01] active:scale-[0.99] shadow-xs"
                            >
                              خصم {discountValue}% 🏷️
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="text-[10px] text-slate-400 text-center py-2">لا توجد أية أدوية تقترب مخزوناتها من الانتهاء حالياً 🎉</p>
                  )}
                </div>
              );
            })()}
          </div>

          <div className="space-y-4">
            {alerts.map((alt) => {
              const linkedMed = alt.medicineId ? medicines.find(m => m.id === alt.medicineId) : null;
              
              return (
                <div 
                  key={alt.id} 
                  className={`p-5 rounded-2xl border flex flex-col gap-4 transition-all hover:shadow-xs shadow-2xs ${
                    alt.severity === "critical" 
                      ? "bg-rose-50/70 border-rose-200 text-rose-800" 
                      : alt.severity === "warning"
                        ? "bg-amber-50/70 border-amber-200 text-amber-800"
                        : "bg-blue-50/70 border-blue-100 text-blue-800"
                  }`}
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="flex gap-3">
                      <div className="mt-0.5 font-bold text-xl leading-none shrink-0 select-none">
                        {alt.type === "expiry" ? "⏳" : alt.type === "stock" ? "🚨" : "📢"}
                      </div>
                      <div>
                        <h4 className="font-black text-sm text-slate-800 flex items-center gap-2">
                          <span>{alt.title}</span>
                          {linkedMed && (
                            <span className="text-[10px] bg-white px-2 py-0.5 border border-slate-200 rounded font-normal font-sans text-slate-500">
                              رمز الدواء: {linkedMed.id}
                            </span>
                          )}
                        </h4>
                        <p className="text-xs mt-1.5 leading-relaxed text-slate-600 font-medium">{alt.message}</p>
                        <span className="text-[9.5px] font-sans text-slate-400 block mt-2">تاريخ الكشف التلقائي: {alt.date}</span>
                      </div>
                    </div>

                    {alt.type === "expiry" && linkedMed && (
                      <span className="text-[10px] bg-white border border-slate-200 text-slate-600 font-bold px-3 py-1.5 rounded-xl font-sans shrink-0 hidden md:inline-block">
                        الكمية المتوفرة: {linkedMed.quantity} وحدة
                      </span>
                    )}
                  </div>

                  {/* Suggestive actions buttons block */}
                  {alt.type === "expiry" && linkedMed && (
                    <div className="pt-3.5 border-t border-slate-200/40 flex flex-wrap gap-2 text-xs font-sans">
                      <span className="text-[10px] font-bold text-slate-400 self-center ml-2">الإجراءات الوقائية المقترحة:</span>
                      
                      <button
                        onClick={() => {
                          setDiscountMed(linkedMed);
                          setDiscountPercentage(30);
                        }}
                        className="p-1.5 px-3 bg-white hover:bg-emerald-50 text-emerald-700 border border-emerald-200 hover:border-emerald-300 rounded-xl text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1 shrink-0 shadow-xs font-sans hover:scale-[1.01] active:scale-[0.99]"
                      >
                        🏷️ تقديم خصم ترويحي تصفية
                      </button>
                      
                      <button
                        onClick={() => {
                          setSupplierMed(linkedMed);
                          setSupplierSelectedId("");
                        }}
                        className="p-1.5 px-3 bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 hover:border-blue-300 rounded-xl text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1 shrink-0 shadow-xs font-sans hover:scale-[1.01] active:scale-[0.99]"
                      >
                        📞 الاتصال بالمورد لطلب ترحيل
                      </button>
                      
                      {linkedMed.quantity > 0 && (
                        <button
                          onClick={() => {
                            setIsolateMed(linkedMed);
                          }}
                          className="p-1.5 px-3 bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 hover:border-rose-300 rounded-xl text-[11px] font-bold cursor-pointer transition-colors flex items-center gap-1 shrink-0 shadow-xs font-sans hover:scale-[1.01] active:scale-[0.99]"
                        >
                          🚛 عزل الدفعة وإتلاف الكمية
                        </button>
                      )}
                    </div>
                  )}
                </div>
              );
            })}

            {alerts.length === 0 && (
              <div className="text-center py-12 text-slate-400">
                ممتاز! جميع المخزونات مطروحة وأخلاقية، وليس هناك أي دواء منتهٍ أو ذي كمية منقوصة قريبة.
              </div>
            )}
          </div>
        </motion.div>
      )}

      {/* MODAL: ADD / EDIT MEDICINE */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-xl max-h-[90vh] overflow-y-auto p-6 shadow-2xl relative text-right my-auto">
            <h3 className="font-bold text-lg text-slate-800 border-b pb-3 mb-4">
              {editingMed ? "تعديل تفاصيل الدواء الحالي بالمخزن" : "إضافة دواء جديد إلى مخزن صيدلية الشفاء"}
            </h3>

            <form onSubmit={handleAddOrEditMedicine} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">اسم الدواء (كامل مع الجرعة)</label>
                  <input
                    type="text"
                    required
                    placeholder="مثل: Doliprane 1000mg"
                    value={newMedForm.name}
                    onChange={(e) => setNewMedForm({ ...newMedForm, name: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">المادة الفعالة (DCI / Active Ingredient)</label>
                  <input
                    type="text"
                    placeholder="مثل: Paracétamol"
                    value={newMedForm.activeIngredient}
                    onChange={(e) => setNewMedForm({ ...newMedForm, activeIngredient: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">الشكل الصيدلاني والجرعة</label>
                  <input
                    type="text"
                    placeholder="مثل: Comprimé 1000mg"
                    value={newMedForm.dosageForm}
                    onChange={(e) => setNewMedForm({ ...newMedForm, dosageForm: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">رقم الدفعة (Batch Number)</label>
                  <input
                    type="text"
                    placeholder="مثل: LOT-2026-A1"
                    value={newMedForm.batchNumber}
                    onChange={(e) => setNewMedForm({ ...newMedForm, batchNumber: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs font-mono focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">رمز الباركود (Barcode)</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: 3400935570535"
                    value={newMedForm.barcode}
                    onChange={(e) => setNewMedForm({ ...newMedForm, barcode: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">سعر الوحدة (دج)</label>
                  <input
                    type="number"
                    step="0.01"
                    required
                    min="0"
                    value={newMedForm.price}
                    onChange={(e) => setNewMedForm({ ...newMedForm, price: parseFloat(e.target.value) || 0 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">الكمية الابتدائية بالمخزن</label>
                  <input
                    type="number"
                    required
                    min="0"
                    value={newMedForm.quantity}
                    onChange={(e) => setNewMedForm({ ...newMedForm, quantity: parseInt(e.target.value) || 0 })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">تاريخ نهاية الصلاحية (Expiry Date)</label>
                  <input
                    type="date"
                    required
                    value={newMedForm.expiryDate}
                    onChange={(e) => setNewMedForm({ ...newMedForm, expiryDate: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 font-sans"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">الشركة المصنعة</label>
                  <input
                    type="text"
                    required
                    placeholder="مثل: Saidal, Sanofi"
                    value={newMedForm.manufacturer}
                    onChange={(e) => setNewMedForm({ ...newMedForm, manufacturer: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  />
                </div>

                <div>
                  <label className="text-xs font-bold text-slate-500 mb-1 block">التصنيف الطبي</label>
                  <select
                    value={newMedForm.category}
                    onChange={(e) => setNewMedForm({ ...newMedForm, category: e.target.value as any })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  >
                    <option value="general">رعاية عامة (General)</option>
                    <option value="chronic">أدوية الأمراض المزمنة (Chronic)</option>
                    <option value="emergency">أدوية الاستعجال الطارئة (Emergency)</option>
                    <option value="antibiotic">مضادات حيوية (Antibiotic)</option>
                    <option value="cardiac">أدوية القلب والشرايين</option>
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label className="text-xs font-bold text-slate-500 mb-1 block">رقم رف التخزين</label>
                  <input
                    type="text"
                    placeholder="مثال: Block A-R4"
                    value={newMedForm.rackLocation}
                    onChange={(e) => setNewMedForm({ ...newMedForm, rackLocation: e.target.value })}
                    className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                  />
                </div>
              </div>

              {/* Pharmacist-Approved Alternatives Editor (No Automatic Substitution) */}
              <div className="bg-sky-50/60 border border-sky-200 rounded-2xl p-4 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-black text-sky-950 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-sky-700" />
                    <span>{i18n.approvedAltsTitle}</span>
                  </span>
                  <span className="text-[10px] text-sky-800 font-bold">مضبوط يدوياً من الصيدلي فقط</span>
                </div>
                <p className="text-[10.5px] text-sky-900 leading-relaxed">
                  {i18n.approvedAltsDisclaimer}
                </p>

                {newMedForm.pharmacistApprovedAlternatives.length > 0 && (
                  <div className="space-y-1.5">
                    {newMedForm.pharmacistApprovedAlternatives.map((alt, altIdx) => (
                      <div key={`${alt.name}-${altIdx}`} className="bg-white border border-sky-200 rounded-xl px-3 py-2 flex items-center justify-between text-[11px]">
                        <div>
                          <div className="font-bold text-slate-800">{alt.name}</div>
                          <div className="text-[10px] text-slate-500">
                            {alt.activeIngredient} {alt.dosageForm ? `• ${alt.dosageForm}` : ""} {alt.note ? `• ${alt.note}` : ""}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setNewMedForm((prev) => ({
                              ...prev,
                              pharmacistApprovedAlternatives: prev.pharmacistApprovedAlternatives.filter((_, i) => i !== altIdx),
                            }))
                          }
                          className="text-rose-600 hover:text-rose-800 text-[10px] font-bold px-2 py-1 rounded bg-rose-50 cursor-pointer"
                        >
                          حذف
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <input
                    type="text"
                    placeholder="اسم الدواء البديل المعتمد"
                    value={altDraft.alternativeName}
                    onChange={(e) => setAltDraft((prev) => ({ ...prev, alternativeName: e.target.value }))}
                    className="p-2 bg-white border border-sky-200 rounded-xl text-xs"
                  />
                  <input
                    type="text"
                    placeholder="المادة الفعالة للبديل (DCI)"
                    value={altDraft.activeIngredient}
                    onChange={(e) => setAltDraft((prev) => ({ ...prev, activeIngredient: e.target.value }))}
                    className="p-2 bg-white border border-sky-200 rounded-xl text-xs"
                  />
                  <input
                    type="text"
                    placeholder="الشكل والجرعة"
                    value={altDraft.dosageForm}
                    onChange={(e) => setAltDraft((prev) => ({ ...prev, dosageForm: e.target.value }))}
                    className="p-2 bg-white border border-sky-200 rounded-xl text-xs"
                  />
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      placeholder="ملاحظة تنظيمية"
                      value={altDraft.note}
                      onChange={(e) => setAltDraft((prev) => ({ ...prev, note: e.target.value }))}
                      className="flex-1 p-2 bg-white border border-sky-200 rounded-xl text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!altDraft.alternativeName.trim()) return;
                        setNewMedForm((prev) => ({
                          ...prev,
                          pharmacistApprovedAlternatives: [
                            ...prev.pharmacistApprovedAlternatives,
                            {
                              name: altDraft.alternativeName.trim(),
                              activeIngredient: altDraft.activeIngredient.trim() || prev.activeIngredient || "—",
                              dosageForm: altDraft.dosageForm.trim() || undefined,
                              note: altDraft.note.trim() || undefined,
                              approvedBy: "الصيدلي المسؤول",
                              approvedAt: new Date().toISOString(),
                            },
                          ],
                        }));
                        setAltDraft({ alternativeName: "", activeIngredient: "", dosageForm: "", note: "" });
                      }}
                      className="px-3 py-2 bg-sky-700 hover:bg-sky-800 text-white rounded-xl text-[11px] font-bold cursor-pointer shrink-0"
                    >
                      + اعتماد بديل
                    </button>
                  </div>
                </div>
              </div>

              {/* Emergency Switch */}
              <div className="flex items-center gap-2.5 bg-slate-50 p-3 rounded-xl border border-slate-100">
                <input
                  type="checkbox"
                  id="emergency_check"
                  checked={newMedForm.isEmergency}
                  onChange={(e) => setNewMedForm({ ...newMedForm, isEmergency: e.target.checked })}
                  className="w-4 h-4 text-emerald-600 border-slate-200 rounded-sm focus:ring-emerald-500"
                />
                <label htmlFor="emergency_check" className="text-xs font-bold text-slate-700 cursor-pointer">
                  دواء منقذ للحياة / استعجالي (يظهر بوضوح في تطبيق المستهلك للبحث الطارئ) 🚨
                </label>
              </div>

              {/* Advanced Image Integration Panel - Saidal Presets & Gemini Imagen AI */}
              <div className="bg-slate-50/50 p-4 rounded-2xl border border-slate-100 space-y-3">
                <span className="text-xs font-extrabold text-slate-700 block border-b pb-1.5">🖼️ هوية الدواء البصرية وتصميم الغلاف (تحميل وتوليد صيدال)</span>
                
                <div className="flex flex-col sm:flex-row gap-4">
                  {/* Live Visual Packaging Render */}
                  <div className="w-full sm:w-48 h-32 rounded-xl border border-slate-200/80 bg-white shadow-xs overflow-hidden flex items-center justify-center shrink-0 relative group">
                    <img
                      src={newMedForm.imageUrl || generateSaidalBox(newMedForm.name, newMedForm.manufacturer, newMedForm.category, newMedForm.barcode)}
                      alt="Medicine Cover"
                      className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
                      referrerPolicy="no-referrer"
                    />
                    <div className="absolute bottom-1.5 right-1.5 bg-slate-900/75 backdrop-blur-xs text-[8px] text-white px-1.5 py-0.5 rounded-md font-bold font-mono">
                      {newMedForm.imageUrl ? "غلاف مخصص نشط" : "عرض افتراضي صيدال تلقائي"}
                    </div>
                  </div>

                  {/* Actions & Integration triggers */}
                  <div className="flex-1 flex flex-col justify-between gap-2.5">
                    <p className="text-[10px] text-slate-400 leading-normal">
                      يمكنك رفع صورة الدواء الحقيقية، أو استعمال التصميم الوطني التلقائي المستوحى من <span className="font-bold text-emerald-600">علب صيدال (Saidal)</span> الجزائرية، أو توليد صورة ثلاثية الأبعاد واقعية بواسطة الذكاء الاصطناعي مجاناً.
                    </p>

                    <div className="grid grid-cols-2 gap-2">
                      {/* Form File Uploader Button */}
                      <label className="p-2 bg-white hover:bg-slate-50 border border-slate-200 rounded-xl text-[10px] font-bold text-slate-700 cursor-pointer transition-colors text-center shadow-xs flex items-center justify-center gap-1">
                        <PlusCircle className="w-3 h-3 text-slate-500" />
                        <span>رفع صورة للملف</span>
                        <input
                          type="file"
                          accept="image/*"
                          onChange={handleImageUploadLocal}
                          className="hidden"
                        />
                      </label>

                      {/* Procedural Preset Selector */}
                      <button
                        type="button"
                        onClick={handleApplyProceduralImage}
                        className="p-2 bg-white hover:bg-indigo-50/50 border border-indigo-100 hover:border-indigo-200 rounded-xl text-[10px] font-bold text-indigo-700 transition-colors shadow-xs flex items-center justify-center gap-1"
                        title="تحويل العرض الإفتراضي لصيدال إلى صورة محفوظة للدواء"
                      >
                        🇩🇿 صنع علبة صيدال
                      </button>
                    </div>

                    {/* Gemini AI Generator Interface */}
                    <button
                      type="button"
                      disabled={isGeneratingImage}
                      onClick={handleGenerateGeminiImage}
                      className="w-full p-2 bg-gradient-to-r from-emerald-600 to-indigo-600 hover:from-emerald-700 hover:to-indigo-700 disabled:from-slate-400 disabled:to-slate-400 text-white rounded-xl text-[10px] font-extrabold transition-all shadow-md active:scale-[0.99] flex items-center justify-center gap-1.5"
                    >
                      <Sparkles className={`w-3 h-3 text-emerald-100 ${isGeneratingImage ? "animate-spin" : ""}`} />
                      {isGeneratingImage ? "جاري توليد التصميم بالذكاء الاصطناعي (Gemini)..." : "توليد علبة 3D واقعية بالذكاء الاصطناعي ✨"}
                    </button>

                    {newMedForm.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setNewMedForm(prev => ({ ...prev, imageUrl: "" }))}
                        className="text-[9px] text-rose-600 hover:underline text-right block self-end"
                      >
                        🗑️ إزالة الغلاف المخصص والعودة للنمط الافتراضي
                      </button>
                    )}

                    {imageGenError && (
                      <span className="text-[9px] text-rose-500 font-bold bg-rose-50 p-1.5 rounded-lg border border-rose-100 block text-center">
                        ⚠️ {imageGenError}
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
                >
                  إلغاء الأمر
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold"
                >
                  حفظ في النظام
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: ADD SUPPLIER */}
      {showSuppModal && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl relative text-right">
            <h3 className="font-bold text-lg text-slate-800 border-b pb-3 mb-4">إضافة شريك توريد وتوزيع أدوية</h3>

            <form onSubmit={handleAddSupplier} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">اسم شركة خطوط التوزيع</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: مديت فارم الجزائر"
                  value={suppForm.name}
                  onChange={(e) => setSuppForm({ ...suppForm, name: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">رقم الهاتف للطلبيات</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: 021 00 00 00"
                  value={suppForm.phone}
                  onChange={(e) => setSuppForm({ ...suppForm, phone: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 font-sans"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">العنوان الجغرافي للشركة</label>
                <input
                  type="text"
                  required
                  placeholder="مثال: الرغاية، الجزائر العاصمة"
                  value={suppForm.address}
                  onChange={(e) => setSuppForm({ ...suppForm, address: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1 block">البريد الإلكتروني للشركة</label>
                <input
                  type="email"
                  required
                  placeholder="example@mail.com"
                  value={suppForm.email}
                  onChange={(e) => setSuppForm({ ...suppForm, email: e.target.value })}
                  className="w-full p-2.5 bg-slate-50 border border-slate-100 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 font-sans"
                />
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowSuppModal(false)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold"
                >
                  إلغاء الأمر
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold"
                >
                  حفظ المورد لشراكة التزويد
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL: OFFER DISCOUNT */}
      {discountMed && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl relative text-right"
          >
            <h3 className="font-bold text-base text-slate-800 border-b pb-3 mb-4 flex items-center gap-2">
              <span>🏷️ تقديم خصم لتسريع تصفية الدواء</span>
            </h3>
            
            <div className="space-y-4">
              <div className="bg-emerald-50/50 p-3.5 border border-emerald-100/80 rounded-2xl">
                <p className="text-[10px] text-slate-500 font-bold">الدواء المختار للتخفيض والبيع السريع:</p>
                <h4 className="font-black text-slate-800 text-sm mt-1">{discountMed.name}</h4>
                <div className="grid grid-cols-2 gap-2 mt-2.5 text-[11px] text-slate-500 font-sans">
                  <div>المخزون المتوفر: <span className="font-bold text-slate-700">{discountMed.quantity} وحدة</span></div>
                  <div>نهاية الصلاحية: <span className="font-bold text-slate-700">{discountMed.expiryDate}</span></div>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block">نسبة الخصم المقترحة (%):</label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="10"
                    max="90"
                    step="5"
                    value={discountPercentage}
                    onChange={(e) => setDiscountPercentage(parseInt(e.target.value))}
                    className="flex-1 accent-emerald-600 h-1.5 bg-slate-100 rounded-lg cursor-pointer"
                  />
                  <span className="font-mono font-bold text-emerald-700 text-sm bg-emerald-50 border border-emerald-200 px-3 py-1 rounded-xl">{discountPercentage}%</span>
                </div>
                <div className="flex gap-1.5 mt-2 justify-between">
                  {[20, 35, 50, 75].map((p) => (
                    <button
                      key={p}
                      type="button"
                      onClick={() => setDiscountPercentage(p)}
                      className={`py-1 px-3 border rounded-xl text-[10.5px] font-sans font-bold cursor-pointer transition-colors ${
                        discountPercentage === p
                          ? "bg-emerald-600 border-emerald-600 text-white"
                          : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {p}% خصم
                    </button>
                  ))}
                </div>
              </div>

              <div className="bg-slate-50 p-4 border border-slate-200 rounded-2xl space-y-2 text-xs font-sans">
                <div className="flex justify-between">
                  <span className="text-slate-500">سعر البيع الحالي:</span>
                  <span className="font-bold text-slate-700 font-mono">{discountMed.price.toFixed(2)} دج</span>
                </div>
                <div className="flex justify-between border-b border-dashed border-slate-200 pb-2">
                  <span className="text-slate-500">سعر البيع المقترح بالخصم:</span>
                  <span className="font-black text-emerald-700 font-mono text-sm">{(discountMed.price * (1 - discountPercentage/100)).toFixed(2)} دج</span>
                </div>
                <div className="flex justify-between pt-1">
                  <span className="text-slate-500 font-bold">قيمة الخسارة الملافاة من المخزون:</span>
                  <span className="font-mono font-black text-slate-800">{(discountMed.price * (discountPercentage/100) * discountMed.quantity).toFixed(2)} دج</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setDiscountMed(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إلغاء
                </button>
                <button
                  type="button"
                  onClick={confirmApplyDiscount}
                  className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  حفظ وتطبيق التخفيض المقترح ✅
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* MODAL: CONTACT SUPPLIER */}
      {supplierMed && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-3xl w-full max-w-lg p-6 shadow-2xl relative text-right"
          >
            <h3 className="font-bold text-base text-slate-800 border-b pb-3 mb-4 flex items-center gap-2">
              <span>📞 تنسيق استرجاع / ترحيل الدفعة مع المورد المعول عليه</span>
            </h3>
            
            <div className="space-y-4">
              <div className="bg-blue-50/50 p-4 border border-blue-100 rounded-2xl">
                <p className="text-[10px] text-slate-500 font-bold">معلومات الدواء وشحنة المخزن:</p>
                <h4 className="font-black text-slate-800 text-sm mt-1">{supplierMed.name}</h4>
                <div className="grid grid-cols-2 gap-2 mt-2 text-[11px] text-slate-500 font-sans">
                  <div>المصنع والشركة: <span className="font-bold text-slate-700">{supplierMed.manufacturer}</span></div>
                  <div>رصيد المخزن الحالي: <span className="font-bold text-slate-700">{supplierMed.quantity} وحدة</span></div>
                  <div>تاريخ نهاية الصلاحية: <span className="font-bold text-slate-700">{supplierMed.expiryDate}</span></div>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-500 mb-1.5 block">اختر جهة التوريد المناسبة للمراسلة:</label>
                <select
                  value={supplierSelectedId}
                  onChange={(e) => setSupplierSelectedId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold text-slate-800 cursor-pointer focus:outline-hidden focus:border-blue-500"
                >
                  <option value="">-- اختر موزعاً من الشركاء المتاحين --</option>
                  {suppliers.map(s => (
                    <option key={s.id} value={s.id}>{s.name} ({s.address})</option>
                  ))}
                </select>
              </div>

              {(() => {
                const selectedSupplier = suppliers.find(s => s.id === supplierSelectedId);
                if (!selectedSupplier) {
                  return (
                    <div className="p-4 bg-slate-50 border border-slate-100 rounded-2xl text-center text-xs text-slate-400">
                      يرجى تحديد شريك توريد لعرض قنوات الاتصال وتجهيز البريد الرسمي لتعويض الدفعة.
                    </div>
                  );
                }

                const emailSubject = encodeURIComponent(`طلب إرجاع دواء يقترب من انتهاء الصلاحية: ${supplierMed.name}`);
                const emailBody = encodeURIComponent(
                  `السلام عليكم ورحمة الله وبركاته، مجمع ${selectedSupplier.name}.\n\n` +
                  `إشارة إلى قنوات الاتفاق التعاوني المشترك المبرم بيننا، نود إشعاركم بأن لدينا بمستودعات صيدلية الشفاء دفعة من دواء (${supplierMed.name}) مصنع من لدن (${supplierMed.manufacturer})، برقم باركود (${supplierMed.barcode}) وينتهي في تاريخ (${supplierMed.expiryDate})، بكمية متوفرة تعادل (${supplierMed.quantity}) أصناف.\n\n` +
                  `علماً بأن الدفعة مرشحة للتلف الصلاحي ونأمل من جهتكم الكريمة تنسيق ترحيلها واسترجاع القيمة المادية أو استبدالها بمنتجات طبية ذات تواريخ صلاحية أطول للحد من التكلفة الركودية.\n\n` +
                  `في انتظار تواصلكم، ولكم جزيل التقدير والامتنان الكلي.\n\n` +
                  `المرسل: الدكتور سمير أحمد\n` +
                  `رقم الاتصال: 038 60 12 34\n` +
                  `صيدلية الشفاء (الطارف)`
                );
                
                return (
                  <motion.div 
                    initial={{ opacity: 0, y: 5 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="bg-slate-50 p-4 border border-slate-200 rounded-2xl space-y-3 font-sans text-xs"
                  >
                    <h4 className="font-bold text-slate-700 border-b border-slate-200 pb-1.5 flex justify-between">
                      <span>📞 قنوات الاتصال والبيانات الفنية للشريك:</span>
                      <span className="text-[10px] text-emerald-600 bg-white border px-1.5 rounded">نشط الآن</span>
                    </h4>
                    <div className="space-y-1.5 text-slate-600">
                      <p>📍 المقر الجغرافي: <span className="font-bold text-slate-800">{selectedSupplier.address}</span></p>
                      <p>📞 رقم الهاتف المباشر: <span className="font-mono font-bold text-slate-800">{selectedSupplier.phone}</span></p>
                      <p>📧 البريد الإلكتروني للتوريد: <span className="font-mono font-bold text-slate-800">{selectedSupplier.email}</span></p>
                    </div>

                    <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-200">
                      <a
                        href={`mailto:${selectedSupplier.email}?subject=${emailSubject}&body=${emailBody}`}
                        className="flex-1 p-2 text-center bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-[11px] font-bold transition-all flex items-center justify-center gap-1.5 cursor-pointer shadow-xs"
                      >
                        ✉️ صياغة وإرسال البريد الرسمي
                      </a>
                      <button
                        type="button"
                        onClick={async () => {
                          try {
                            if (navigator.clipboard && window.isSecureContext) {
                              await navigator.clipboard.writeText(selectedSupplier.phone);
                            } else {
                              const ta = document.createElement("textarea");
                              ta.value = selectedSupplier.phone;
                              document.body.appendChild(ta);
                              ta.select();
                              document.execCommand("copy");
                              document.body.removeChild(ta);
                            }
                            setActionNotification({ type: "success", text: `تم نسخ رقم هاتف المورد ${selectedSupplier.name} بنجاح!` });
                            setTimeout(() => setActionNotification(null), 3000);
                          } catch {
                            setActionNotification({ type: "error", text: "تعذر نسخ الرقم تلقائياً." });
                          }
                        }}
                        className="p-2 px-4 bg-white hover:bg-slate-100 border border-slate-200 text-slate-700 rounded-xl text-[11px] font-bold cursor-pointer transition-colors"
                      >
                        📋 نسخ هاتف الموزع
                      </button>
                    </div>
                  </motion.div>
                );
              })()}

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => { setSupplierMed(null); setSupplierSelectedId(""); }}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إغلاق النافذة
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* MODAL: ISOLATE & WRITE-OFF */}
      {isolateMed && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div 
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl relative text-right"
          >
            <h3 className="font-bold text-base text-rose-800 border-b pb-3 mb-4 flex items-center gap-2">
              <span>🚨 عزل الدواء وتحرير محضر إعدام الكمية</span>
            </h3>
            
            <div className="space-y-4">
              <div className="bg-rose-50/50 p-4 border border-rose-100/60 text-xs text-rose-900 leading-relaxed font-sans rounded-2xl">
                <p className="font-bold text-rose-950 mb-1">🛡️ تنبيه حماية المرضى والصحة العامة:</p>
                تتطلب تشريعات الصحة والرقابة الصيدلانية عزل أي دواء انتهت صلاحيته أو منتهي كلياً في زاوية منفصلة مخصصة كحجر آمن (Quarantine Zone) ومزود ببطاقات تحذير لمنع استخدامه أو بيعه عن طريق الخطأ.
              </div>

              <div className="bg-slate-50 p-3.5 border border-slate-200 rounded-2xl space-y-1 text-slate-700 text-xs">
                <p>الدواء المراد إعدامه: <span className="font-black text-slate-800">{isolateMed.name}</span></p>
                <p>الرصيد المحتسب بالمخزن: <span className="font-bold text-slate-700">{isolateMed.quantity} وحدة</span></p>
                <p>تاريخ الانتهاء المسجل: <span className="font-mono font-bold text-slate-700">{isolateMed.expiryDate}</span></p>
              </div>

              <div className="bg-amber-50 border border-amber-200 p-3 rounded-xl text-amber-900 text-[11px] font-sans">
                ⚠️ بمجرد التأكيد، سيقوم النظام تلقائياً بتصفير رصيد المستودع لتسجيل عدم صلاحية البيع وتدوين الخسارة رقمياً.
              </div>

              <div className="flex justify-end gap-2 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setIsolateMed(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  التراجع عن الإجراء
                </button>
                <button
                  type="button"
                  onClick={confirmApplyIsolate}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  عزل وتصفير الكمية فورا 🗑️
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* MODAL: CONFIRM DELETE MEDICINE */}
      {deleteConfirmMed && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 10 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl relative text-right"
          >
            <h3 className="font-bold text-base text-rose-800 border-b pb-3 mb-4 flex items-center gap-2">
              <span>🗑️ تأكيد حذف الدواء من النظام</span>
            </h3>
            <div className="space-y-4">
              <div className="bg-rose-50/70 p-4 border border-rose-200 text-xs text-rose-900 leading-relaxed font-sans rounded-2xl">
                هل أنت متأكد من حذف الدواء <strong className="font-black">{deleteConfirmMed.name}</strong> من المخزون نهائياً؟ لا يمكن التراجع عن هذا الإجراء.
              </div>
              <div className="flex justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setDeleteConfirmMed(null)}
                  className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
                >
                  إلغاء الأمر
                </button>
                <button
                  type="button"
                  onClick={confirmDeleteMedicine}
                  className="px-5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold cursor-pointer"
                >
                  تأكيد الحذف النهائي
                </button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* MODAL: PRINTABLE RECEIPT AFTER CHECKOUT */}
      {lastReceipt && (
        <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-3xl w-full max-w-md p-6 shadow-2xl relative text-right border border-emerald-100 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div>
                <h3 className="font-black text-base text-emerald-950">🧾 سند الدفع الصيدلاني</h3>
                <p className="text-[10px] text-slate-400 font-mono mt-0.5">{lastReceipt.receiptNo} • {lastReceipt.date}</p>
              </div>
              <button
                type="button"
                onClick={() => setLastReceipt(null)}
                className="text-slate-400 hover:text-slate-700 text-xs font-black px-2 py-1 rounded-lg bg-slate-50 cursor-pointer"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-50 rounded-2xl p-3.5 border border-slate-100 space-y-2 text-xs">
              {lastReceipt.items.map((it, idx) => (
                <div key={idx} className="flex justify-between items-center border-b border-slate-200/50 last:border-0 pb-1.5 last:pb-0">
                  <div>
                    <span className="font-bold text-slate-800 block">{it.name}</span>
                    <span className="text-[10px] text-slate-400 font-mono">{it.qty} × {it.unitPrice.toFixed(2)} دج</span>
                  </div>
                  <span className="font-mono font-bold text-slate-800">{it.total.toFixed(2)} دج</span>
                </div>
              ))}
            </div>

            <div className="space-y-1 text-xs border-t border-slate-100 pt-3">
              <div className="flex justify-between text-slate-500">
                <span>المجموع الفرعي:</span>
                <span className="font-mono">{lastReceipt.subtotal.toFixed(2)} دج</span>
              </div>
              {lastReceipt.discount > 0 && (
                <div className="flex justify-between text-rose-600 font-bold">
                  <span>التخفيض {lastReceipt.couponLabel ? `(${lastReceipt.couponLabel})` : ""}:</span>
                  <span className="font-mono">-{lastReceipt.discount.toFixed(2)} دج</span>
                </div>
              )}
              <div className="flex justify-between text-sm font-black text-emerald-800 pt-1.5 border-t border-dashed border-slate-200">
                <span>الصافي المدفوع:</span>
                <span className="font-mono">{lastReceipt.netTotal.toFixed(2)} دج</span>
              </div>
            </div>

            <div className="flex gap-2 pt-2">
              <button
                type="button"
                onClick={() => window.print()}
                className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Printer className="w-4 h-4" />
                <span>طباعة السند</span>
              </button>
              <button
                type="button"
                onClick={() => setLastReceipt(null)}
                className="px-4 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold cursor-pointer"
              >
                إغلاق
              </button>
            </div>
          </div>
        </div>
      )}

      <QrCodeScannerModal
        isOpen={isQrScannerOpen}
        onClose={() => setIsQrScannerOpen(false)}
        onScanSuccess={(barcode) => {
          const matched = medicines.find(
            (m) => m.barcode === barcode || m.id === barcode
          );
          if (matched) {
            if (activeTab === "sales") {
              setSelectedMedId(matched.id);
            } else {
              setSearchTerm(matched.barcode);
            }
          } else {
            setSearchTerm(barcode);
          }
        }}
        medicines={medicines}
        language={language}
      />
    </div>
  );
}
