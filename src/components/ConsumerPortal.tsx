import React, { useState, useEffect, useRef } from "react";
import { 
  Search, AlertCircle, MapPin, Calendar, Clock, Check, 
  Sparkles, ShieldAlert, Phone, Trash2, Plus, Minus, Filter, ClipboardList, X, Map as MapIcon, List
} from "lucide-react";
import { Medicine, Reservation, Pharmacy, ReservationCreateResponse, ReservationNotification } from "../types";
import { getApiUrl } from "../utils/api";
import MedicalMap from "./MedicalMap";
import {
  formatFreshnessLabel,
  getPharmacistApprovedAlternatives,
  matchesMedicineSearch,
  summarizeBatchAvailability,
} from "../services/medicineDomain";
import { APP_TEXT } from "../utils/i18n";

interface ConsumerPortalProps {
  medicines: Medicine[];
  pharmacies: Pharmacy[];
  reservations: Reservation[];
  onCreateReservation: (reservation: Partial<Reservation>) => Promise<ReservationCreateResponse | null>;
  onUpdateReservation?: (id: string, status?: Reservation["status"], extraInfo?: Partial<Reservation>) => Promise<void>;
  onRefresh?: () => void;
  language?: "ar" | "fr" | "en";
}

const portalNavLabels = {
  ar: {
    tabSearch: "البحث عن دواء",
    tabPharmacies: "دليل الصيدليات",
    tabReservations: "حجوزاتي الحالية",
    inStockOnly: "المتوفر فقط",
    viewList: "عرض القائمة",
    viewMap: "الخريطة التفاعلية",
    myBookingsTitle: "حجوزاتك الحالية",
    myBookingsDesc: "اعرض الأكواد والبطاقات الطبية للصيدلاني عند وصولك للصيدلية لاستدعاء جرعتك وتأكيد الاستلام مباشرة.",
    lookupTitle: "تتبع حجز عبر كود التذكرة",
    lookupCodePlaceholder: "كود الحجز (مثال: SP-7289)",
    lookupPhonePlaceholder: "آخر 4 أرقام من الهاتف",
    lookupBtn: "بحث عن الحجز 🔍",
    lookupChecking: "جاري التحقق...",
    pickupCodeLabel: "كود الاستلام الرقمي:",
    statusCollected: "تم الاستلام بنجاح ✅",
    statusReady: "الدواء جاهز للاستلام 🟢",
    statusPending: "قيد المراجعة والتحضير ⏳",
    statusCancelled: "تم إلغاء الطلب ❌",
    statusApproved: "تمت الموافقة على الطلب 👍",
    medLabel: "الدواء المطلوب:",
    pharmLabel: "الصيدلية المستضيفة للجرعة:",
    timeLabel: "وقت الاستلام المفضل:",
    cancelConfirm: "تأكيد الإلغاء",
    cancelBack: "تراجع",
    cancelOrder: "إلغاء الطلب",
    noBookingsTitle: "لا توجد لديك حجوزات مرتبطة بهذا الجهاز",
    noBookingsDesc: "عندما تقوم بحجز دواء أو تتبع كود التذكرة أعلاه، ستظهر بطاقة الاستلام وتفاصيل الحالة هنا.",
  },
  fr: {
    tabSearch: "Rechercher un médicament",
    tabPharmacies: "Annuaire des pharmacies",
    tabReservations: "Mes réservations",
    inStockOnly: "En stock uniquement",
    viewList: "Vue liste",
    viewMap: "Carte interactive",
    myBookingsTitle: "Vos réservations actuelles",
    myBookingsDesc: "Présentez votre code numérique au pharmacien pour retirer votre traitement directement.",
    lookupTitle: "Suivre une réservation par code",
    lookupCodePlaceholder: "Code (ex: SP-7289)",
    lookupPhonePlaceholder: "4 derniers chiffres tél.",
    lookupBtn: "Rechercher 🔍",
    lookupChecking: "Vérification...",
    pickupCodeLabel: "Code de retrait :",
    statusCollected: "Retiré avec succès ✅",
    statusReady: "Prêt pour retrait 🟢",
    statusPending: "En cours de préparation ⏳",
    statusCancelled: "Demande annulée ❌",
    statusApproved: "Demande approuvée 👍",
    medLabel: "Médicament demandé :",
    pharmLabel: "Pharmacie :",
    timeLabel: "Heure de retrait souhaitée :",
    cancelConfirm: "Confirmer l'annulation",
    cancelBack: "Retour",
    cancelOrder: "Annuler la demande",
    noBookingsTitle: "Aucune réservation liée à cet appareil",
    noBookingsDesc: "Effectuez une réservation ou saisissez votre code ci-dessus pour suivre votre statut.",
  },
  en: {
    tabSearch: "Find Medicine",
    tabPharmacies: "Pharmacies Directory",
    tabReservations: "My Reservations",
    inStockOnly: "In Stock Only",
    viewList: "List View",
    viewMap: "Interactive Map",
    myBookingsTitle: "Your Current Reservations",
    myBookingsDesc: "Show your digital pickup code to the pharmacist when arriving to collect your medicine.",
    lookupTitle: "Track Booking by Ticket Code",
    lookupCodePlaceholder: "Booking Code (e.g. SP-7289)",
    lookupPhonePlaceholder: "Last 4 phone digits",
    lookupBtn: "Lookup Ticket 🔍",
    lookupChecking: "Checking...",
    pickupCodeLabel: "Digital Pickup Code:",
    statusCollected: "Collected ✅",
    statusReady: "Ready for Pickup 🟢",
    statusPending: "Pending Review ⏳",
    statusCancelled: "Cancelled ❌",
    statusApproved: "Approved 👍",
    medLabel: "Requested Medicine:",
    pharmLabel: "Hosting Pharmacy:",
    timeLabel: "Preferred Pickup Time:",
    cancelConfirm: "Confirm Cancel",
    cancelBack: "Back",
    cancelOrder: "Cancel Booking",
    noBookingsTitle: "No bookings linked to this device",
    noBookingsDesc: "When you book a medicine or look up a ticket code above, your pickup card appears here.",
  },
};

export default function ConsumerPortal({
  medicines,
  pharmacies,
  reservations,
  onCreateReservation,
  onUpdateReservation,
  onRefresh,
  language = "ar",
}: ConsumerPortalProps) {
  const navT = portalNavLabels[language] || portalNavLabels.ar;
  const i18n = APP_TEXT[language] || APP_TEXT.ar;
  const [searchInputValue, setSearchInputValue] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [activeCategory, setActiveCategory] = useState<string>("all");
  const [selectedCommune, setSelectedCommune] = useState<string>("all");
  const [onDutyOnly, setOnDutyOnly] = useState<boolean>(false);
  const [inStockOnly, setInStockOnly] = useState<boolean>(false);
  const [expandedAltMedIds, setExpandedAltMedIds] = useState<Record<string, boolean>>({});
  const [activeTab, setActiveTab] = useState<"search" | "pharmacies" | "reservations">("search");
  const [pharmaciesView, setPharmaciesView] = useState<"list" | "map">("list");
  
  // Real-time notification telemetry for patient SMS, WhatsApp & Email
  const [lastCreatedRes, setLastCreatedRes] = useState<Reservation | null>(null);
  const [lastNotification, setLastNotification] = useState<ReservationNotification | null>(null);
  const [dispatchingKey, setDispatchingKey] = useState<string | null>(null);
  const [dispatchFeedback, setDispatchFeedback] = useState<Record<string, { ok: boolean; text: string }>>({});

  // Ticket lookup state
  const [lookupCode, setLookupCode] = useState("");
  const [lookupPhoneLast4, setLookupPhoneLast4] = useState("");
  const [lookupLoading, setLookupLoading] = useState(false);
  const [lookupError, setLookupError] = useState("");
  const [lookupSuccess, setLookupSuccess] = useState("");

  // Reservation Modal state
  const [selectedMed, setSelectedMed] = useState<Medicine | null>(null);
  const [resForm, setResForm] = useState({
    consumerName: "",
    consumerPhone: "",
    consumerEmail: "",
    quantity: 1,
    pickupTime: "16:00"
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [bookingSuccessCode, setBookingSuccessCode] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState("");
  const [confirmCancelId, setConfirmCancelId] = useState<string | null>(null);
  const [copiedMessage, setCopiedMessage] = useState(false);

  const categories =
    language === "fr"
      ? [
          { key: "all", name: "Tous" },
          { key: "emergency", name: "Urgences" },
          { key: "chronic", name: "Chroniques" },
          { key: "cardiac", name: "Cardiologie" },
          { key: "antibiotic", name: "Antibiotiques" },
          { key: "general", name: "Général" },
        ]
      : language === "en"
        ? [
            { key: "all", name: "All" },
            { key: "emergency", name: "Emergency" },
            { key: "chronic", name: "Chronic" },
            { key: "cardiac", name: "Cardiac" },
            { key: "antibiotic", name: "Antibiotics" },
            { key: "general", name: "General" },
          ]
        : [
            { key: "all", name: "كل الأدوية" },
            { key: "emergency", name: "حالات طارئة" },
            { key: "chronic", name: "الأمراض المزمنة" },
            { key: "cardiac", name: "القلب والشرايين" },
            { key: "antibiotic", name: "مضادات حيوية" },
            { key: "general", name: "عام ومسكنات" },
          ];

  const availableCommunes = Array.from(
    new Set(pharmacies.map((p) => (p.district || "الطارف").trim()).filter(Boolean))
  );

  // Pick up time slots for simplicity
  const timeSlots = ["09:00", "11:00", "14:00", "16:00", "18:00", "20:00", "22:00"];

  const nowTs = Date.now();
  const resolveMedPharmacy = (med: Medicine): Pharmacy | undefined =>
    pharmacies.find((p) => p.id === med.pharmacyId) || pharmacies[0];

  const filteredPharmacies = pharmacies.filter((p) => {
    const matchesCommune = selectedCommune === "all" || (p.district || "الطارف").trim() === selectedCommune;
    const matchesDuty = !onDutyOnly || Boolean(p.isOnDuty);
    return matchesCommune && matchesDuty;
  });

  // Smart filter by trade name, active ingredient, dosage, manufacturer, barcode, commune, duty & stock
  const filteredMeds = medicines.filter((m) => {
    const matchesSearch = matchesMedicineSearch(m, searchTerm);
    const matchesCategory = activeCategory === "all" || m.category === activeCategory;
    const batchSummary = summarizeBatchAvailability(m, nowTs);
    const matchesStock = !inStockOnly || batchSummary.usableQuantity > 0;
    const hostPharm = resolveMedPharmacy(m);
    const matchesCommune =
      selectedCommune === "all" || (hostPharm?.district || "الطارف").trim() === selectedCommune;
    const matchesDuty = !onDutyOnly || Boolean(hostPharm?.isOnDuty);
    return matchesSearch && matchesCategory && matchesStock && matchesCommune && matchesDuty;
  });

  // Debounced anonymous demand signal telemetry (zero PII: medicine name/category, availability, commune)
  const lastLoggedQueryRef = useRef<string>("");
  useEffect(() => {
    const q = searchTerm.trim();
    if (q.length < 3) return;
    const signalKey = `${q.toLowerCase()}|${activeCategory}|${selectedCommune}`;
    const timer = setTimeout(() => {
      if (lastLoggedQueryRef.current === signalKey) return;
      lastLoggedQueryRef.current = signalKey;
      const firstMatch = filteredMeds[0];
      const hasAvailable = filteredMeds.some((m) => summarizeBatchAvailability(m, Date.now()).usableQuantity > 0);
      const defaultCommune =
        selectedCommune !== "all" ? selectedCommune : pharmacies[0]?.district || "الطارف";
      fetch(getApiUrl("/api/analytics/demand-signal"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          commune: defaultCommune,
          medicineId: firstMatch?.id,
          medicineName: firstMatch?.name || q,
          category: firstMatch?.category || (activeCategory !== "all" ? activeCategory : "general"),
          available: hasAvailable,
        }),
      }).catch(() => {});
    }, 900);
    return () => clearTimeout(timer);
  }, [searchTerm, activeCategory, selectedCommune]);

  const handleOpenBooking = (med: Medicine) => {
    // Attempt to prefill name from local state if saved previously
    const savedName = localStorage.getItem("patient_saved_name") || "";
    const savedPhone = localStorage.getItem("patient_saved_phone") || "";
    const savedEmail = localStorage.getItem("patient_saved_email") || "";
    
    setResForm({
      consumerName: savedName,
      consumerPhone: savedPhone,
      consumerEmail: savedEmail,
      quantity: 1,
      pickupTime: "16:00"
    });
    setSelectedMed(med);
    setBookingSuccessCode(null);
    setLastNotification(null);
    setDispatchFeedback({});
    setErrorMsg("");
  };

  const triggerServerDispatch = async (
    key: string,
    channel: "sms" | "whatsapp" | "email",
    recipient: string,
    message: string,
    code?: string,
    subject?: string
  ) => {
    setDispatchingKey(key);
    try {
      const res = await fetch(getApiUrl("/api/send-dispatch"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ channel, recipient, message, code, subject })
      });
      const data = await res.json().catch(() => ({}));
      setDispatchFeedback(prev => ({
        ...prev,
        [key]: {
          ok: Boolean(data.success),
          text: data.message || (data.success ? "تم الإرسال بنجاح" : "فشل الإرسال")
        }
      }));
    } catch {
      setDispatchFeedback(prev => ({
        ...prev,
        [key]: { ok: false, text: "تعذر الاتصال بالخادم لتنفيذ الإرسال." }
      }));
    } finally {
      setDispatchingKey(null);
    }
  };

  const handleCreateBookingSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedMed) return;

    if (!resForm.consumerName.trim() || !resForm.consumerPhone.trim()) {
      setErrorMsg("يرجى ملء الاسم ورقم الهاتف لإكمال الحجز");
      return;
    }

    setIsSubmitting(true);
    setErrorMsg("");

    try {
      try {
        localStorage.setItem("patient_saved_name", resForm.consumerName);
        localStorage.setItem("patient_saved_phone", resForm.consumerPhone);
        localStorage.setItem("patient_saved_email", resForm.consumerEmail);
      } catch {}

      const reservationData = {
        medicineId: selectedMed.id,
        consumerName: resForm.consumerName,
        consumerPhone: resForm.consumerPhone,
        consumerEmail: resForm.consumerEmail,
        quantity: resForm.quantity,
        pickupTime: resForm.pickupTime,
        paymentMethod: "cash" as const,
        paymentStatus: "unpaid" as const
      };

      const result = await onCreateReservation(reservationData);
      if (!result?.reservation) {
        setErrorMsg("تعذر تسجيل الحجز على الخادم. يرجى التحقق من الكمية والمحاولة مرة أخرى.");
        return;
      }

      setBookingSuccessCode(result.reservation.code);
      setLastCreatedRes(result.reservation);
      setLastNotification(result.notification || null);
    } catch (err) {
      setErrorMsg("فشل معالجة الطلب، يرجى المحاولة مرة أخرى.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLookupBooking = async (e: React.FormEvent) => {
    e.preventDefault();
    setLookupError("");
    setLookupSuccess("");
    if (!lookupCode.trim() || lookupPhoneLast4.replace(/\D/g, "").length < 4) {
      setLookupError("يرجى إدخال كود الحجز وآخر 4 أرقام من رقم الهاتف.");
      return;
    }
    setLookupLoading(true);
    try {
      const res = await fetch(getApiUrl("/api/reservation/lookup"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: lookupCode.trim(), phoneLast4: lookupPhoneLast4.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data.reservation) {
        setLookupError(data.error || "تعذر العثور على حجز مطابق.");
        return;
      }
      try {
        const prevCodes = JSON.parse(localStorage.getItem("sauverpharm_my_booking_codes") || "[]");
        const nextCodes = Array.from(new Set([data.reservation.code, ...(Array.isArray(prevCodes) ? prevCodes : [])])).slice(0, 20);
        localStorage.setItem("sauverpharm_my_booking_codes", JSON.stringify(nextCodes));
      } catch {}
      setLookupSuccess(`${data.reservation.code} — ${data.reservation.medicineName}`);
      setLookupCode("");
      setLookupPhoneLast4("");
      onRefresh?.();
    } catch {
      setLookupError("تعذر الاتصال بالخادم حالياً.");
    } finally {
      setLookupLoading(false);
    }
  };

  const handleCancelReservation = async (id: string, code: string) => {
    if (onUpdateReservation) {
      await onUpdateReservation(id, "cancelled", { code });
      setConfirmCancelId(null);
    }
  };

  return (
    <div id="consumer-portal-root" className={`space-y-6 ${language === "ar" ? "text-right" : "text-left"}`} dir={language === "ar" ? "rtl" : "ltr"}>
      
      {/* Navigation Tabs - Super big and easy to click */}
      <div className="grid grid-cols-3 p-1.5 bg-slate-100/95 rounded-2xl border border-slate-200">
        <button
          onClick={() => setActiveTab("search")}
          className={`py-3 text-xs md:text-sm font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            activeTab === "search" 
              ? "bg-white text-emerald-800 shadow-md" 
              : "text-slate-600 hover:text-emerald-700 hover:bg-white/50"
          }`}
        >
          <Search className="w-4 h-4 shrink-0" />
          <span>{navT.tabSearch}</span>
        </button>

        <button
          onClick={() => setActiveTab("pharmacies")}
          className={`py-3 text-xs md:text-sm font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 ${
            activeTab === "pharmacies" 
              ? "bg-white text-emerald-800 shadow-md" 
              : "text-slate-600 hover:text-emerald-700 hover:bg-white/50"
          }`}
        >
          <MapPin className="w-4 h-4 shrink-0" />
          <span>{navT.tabPharmacies}</span>
        </button>

        <button
          onClick={() => setActiveTab("reservations")}
          className={`py-3 text-xs md:text-sm font-black rounded-xl transition-all cursor-pointer flex items-center justify-center gap-1.5 relative ${
            activeTab === "reservations" 
              ? "bg-white text-emerald-800 shadow-md" 
              : "text-slate-600 hover:text-emerald-700 hover:bg-white/50"
          }`}
        >
          <ClipboardList className="w-4 h-4 shrink-0" />
          <span>{navT.tabReservations}</span>
          {reservations.length > 0 && (
            <span className="absolute -top-1 -left-1 w-5 h-5 bg-rose-500 text-white rounded-full flex items-center justify-center text-[10px] font-bold">
              {reservations.length}
            </span>
          )}
        </button>
      </div>

      {/* SEARCH TAB CONTENT */}
      {activeTab === "search" && (
        <div className="space-y-6">
          {/* Quick Filters Group */}
          <div className="bg-white p-4 rounded-2xl border border-slate-100 shadow-xs space-y-4">
            {/* Live Instant Search Bar with Clear button */}
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className={`absolute top-1/2 -translate-y-1/2 text-slate-400 w-5 h-5 ${language === "ar" ? "right-3.5" : "left-3.5"}`} />
                <input
                  type="text"
                  placeholder={i18n.searchPlaceholderCitizen}
                  value={searchInputValue}
                  onChange={(e) => {
                    setSearchInputValue(e.target.value);
                    setSearchTerm(e.target.value);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      setSearchTerm(searchInputValue);
                    }
                  }}
                  className={`w-full py-3 bg-slate-50 border border-slate-200 focus:outline-emerald-600 rounded-xl text-xs font-bold focus:bg-white text-slate-800 ${
                    language === "ar" ? "text-right pr-11 pl-10" : "text-left pl-11 pr-10"
                  }`}
                />
                {searchInputValue && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchInputValue("");
                      setSearchTerm("");
                    }}
                    className={`absolute top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 p-1 rounded-full cursor-pointer ${
                      language === "ar" ? "left-3" : "right-3"
                    }`}
                    aria-label="Clear search"
                  >
                    <X className="w-4 h-4" />
                  </button>
                )}
              </div>
              <button
                type="button"
                onClick={() => setSearchTerm(searchInputValue)}
                className="px-6 py-3 sm:py-0 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black cursor-pointer flex items-center justify-center gap-1.5 shrink-0"
              >
                <Search className="w-4 h-4" />
                <span>{language === "ar" ? "بحث ذكي" : language === "fr" ? "Rechercher" : "Search"}</span>
              </button>
            </div>

            {/* Location (Commune), On-Duty Pharmacy & Availability Filters */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={selectedCommune}
                    onChange={(e) => setSelectedCommune(e.target.value)}
                    aria-label={i18n.allCommunes}
                    className="px-3 py-1.5 rounded-lg text-[11px] font-bold bg-slate-50 border border-slate-200 text-slate-700 focus:outline-emerald-600 cursor-pointer"
                  >
                    <option value="all">{i18n.allCommunes}</option>
                    {availableCommunes.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>

                  <button
                    type="button"
                    onClick={() => setOnDutyOnly(!onDutyOnly)}
                    className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                      onDutyOnly
                        ? "bg-teal-50 border-teal-400 text-teal-900"
                        : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                    }`}
                  >
                    <Clock className="w-3.5 h-3.5" />
                    <span>{i18n.onDutyOnly}</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setInStockOnly(!inStockOnly)}
                  className={`px-3 py-1.5 rounded-lg text-[11px] font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                    inStockOnly
                      ? "bg-emerald-50 border-emerald-400 text-emerald-900"
                      : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                  }`}
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>{navT.inStockOnly}</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-2">
                {categories.map((cat) => (
                  <button
                    key={cat.key}
                    onClick={() => setActiveCategory(cat.key)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all cursor-pointer border ${
                      activeCategory === cat.key
                        ? "bg-emerald-600 border-emerald-600 text-white shadow-xs"
                        : "bg-white border-slate-200 text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {cat.name}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Medicines Cards list */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {filteredMeds.length > 0 ? (
              filteredMeds.map((med) => {
                const batchSummary = summarizeBatchAvailability(med, nowTs);
                const usableQty = batchSummary.usableQuantity;
                const expiredOnly = usableQty === 0 && batchSummary.expiredQuantity > 0;
                const isBookable = usableQty > 0;
                const hostPharm = resolveMedPharmacy(med);
                const approvedAlts = getPharmacistApprovedAlternatives(med);
                const showAlts = Boolean(expandedAltMedIds[med.id]);

                return (
                  <div
                    key={med.id}
                    className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 hover:border-emerald-300 transition-all flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex justify-between items-start gap-2 flex-wrap">
                        <span
                          className={`px-2.5 py-0.5 rounded-md text-[11px] font-extrabold tabular-nums border ${
                            expiredOnly
                              ? "bg-rose-50 text-rose-900 border-rose-300"
                              : usableQty > 5
                                ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                                : usableQty > 0
                                  ? "bg-amber-50 text-amber-800 border-amber-200"
                                  : "bg-rose-50 text-rose-800 border-rose-200"
                          }`}
                        >
                          {expiredOnly
                            ? i18n.expiredBlockedBadge
                            : usableQty > 5
                              ? `${i18n.availableBadge} (${usableQty})`
                              : usableQty > 0
                                ? `${i18n.lowStockBadge} (${usableQty})`
                                : i18n.outOfStockBadge}
                        </span>

                        {hostPharm && (
                          <span
                            className={`text-[10.5px] font-bold px-2 py-0.5 rounded-md border ${
                              hostPharm.isOnDuty
                                ? "bg-teal-50 text-teal-800 border-teal-200"
                                : "bg-slate-50 text-slate-600 border-slate-200"
                            }`}
                          >
                            {hostPharm.isOnDuty ? i18n.onDutyBadge : i18n.regularHoursBadge} • {hostPharm.district || "الطارف"}
                          </span>
                        )}
                      </div>

                      <div className="space-y-1">
                        <h4 className="text-base font-extrabold text-slate-900">{med.name}</h4>
                        {med.activeIngredient && (
                          <p className="text-xs font-bold text-emerald-800">
                            {i18n.activeIngredientLabel} {med.activeIngredient}
                            {med.dosageForm ? ` • ${med.dosageForm}` : ""}
                          </p>
                        )}
                        <p className="text-xs text-slate-500 font-medium tabular-nums">
                          {med.manufacturer} • {med.barcode}
                          {hostPharm ? ` • ${hostPharm.name}` : ""}
                        </p>
                      </div>

                      <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500 font-semibold">
                        <span className="inline-flex items-center gap-1 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded-md">
                          <Clock className="w-3 h-3 text-emerald-600" />
                          <span>
                            {i18n.lastUpdatedLabel} {formatFreshnessLabel(med.lastUpdatedAt, language, nowTs)}
                          </span>
                        </span>
                        {med.rackLocation && (
                          <span className="bg-slate-50 border border-slate-200 text-slate-700 px-2 py-0.5 rounded-md">
                            📍 {med.rackLocation}
                          </span>
                        )}
                      </div>

                      {/* Pharmacist-Approved Alternatives ONLY (No Automatic Substitution) */}
                      {approvedAlts.length > 0 && (
                        <div className="pt-1">
                          <button
                            type="button"
                            onClick={() =>
                              setExpandedAltMedIds((prev) => ({ ...prev, [med.id]: !prev[med.id] }))
                            }
                            className="text-[11px] font-bold text-teal-800 bg-teal-50 hover:bg-teal-100 border border-teal-200 px-2.5 py-1 rounded-lg cursor-pointer transition-colors"
                          >
                            {i18n.approvedAltsTitle} ({approvedAlts.length}) {showAlts ? "▲" : "▼"}
                          </button>

                          {showAlts && (
                            <div className="mt-2 p-3 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-[11px]">
                              <p className="text-amber-900 bg-amber-50 border border-amber-200 rounded-lg p-2 font-bold leading-relaxed">
                                {i18n.approvedAltsDisclaimer}
                              </p>
                              {approvedAlts.map((alt, aIdx) => (
                                <div key={aIdx} className="bg-white border border-slate-200 rounded-lg p-2 space-y-0.5">
                                  <div className="font-extrabold text-slate-900">{alt.name}</div>
                                  {alt.activeIngredient && (
                                    <div className="text-emerald-700 font-semibold">{alt.activeIngredient}</div>
                                  )}
                                  {alt.note && <div className="text-slate-600">{alt.note}</div>}
                                  <div className="text-[10px] text-slate-400 font-mono">
                                    ✓ {alt.approvedBy}
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-3 border-t border-slate-100 gap-4">
                      <div>
                        <span className="text-[10px] text-slate-500 block">
                          {language === "ar" ? "السعر المقنن للجمهور:" : language === "fr" ? "Prix public :" : "Public Price:"}
                        </span>
                        <span className="text-sm font-black text-slate-900 tabular-nums">
                          {(Number(med.price) || 0).toFixed(1)} {language === "ar" ? "دج" : "DZD"}
                        </span>
                      </div>

                      <div className="text-left">
                        <button
                          onClick={() => handleOpenBooking(med)}
                          disabled={!isBookable}
                          className={`px-4 py-2.5 rounded-xl text-xs font-black transition-all shadow-xs ${
                            isBookable
                              ? "bg-emerald-600 hover:bg-emerald-700 text-white select-none cursor-pointer"
                              : "bg-slate-100 text-slate-400 cursor-not-allowed"
                          }`}
                        >
                          {expiredOnly
                            ? i18n.expiredBlockedBadge
                            : isBookable
                              ? language === "ar"
                                ? "طلب حجز (بانتظار الصيدلي)"
                                : language === "fr"
                                  ? "Réserver (confirmation requise)"
                                  : "Request Reservation"
                              : i18n.outOfStockBadge}
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="col-span-full bg-white rounded-2xl border border-slate-200 p-12 text-center space-y-3">
                <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto text-rose-500">
                  <ShieldAlert className="w-8 h-8" />
                </div>
                <h4 className="text-sm font-black text-slate-800">{i18n.noResultsTitle}</h4>
                <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                  {i18n.noResultsSubtitle}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PHARMACIES TAB CONTENT */}
      {activeTab === "pharmacies" && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-200 flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <h3 className="text-sm font-black text-slate-900">
                  {language === "ar"
                    ? "دليل الصيدليات والمناوبات الليلية"
                    : language === "fr"
                      ? "Annuaire des pharmacies et gardes"
                      : "Pharmacies & On-Duty Directory"}
                </h3>
                <p className="text-xs text-slate-500">
                  {language === "ar"
                    ? "تصفية حسب البلدية أو الصيدليات المناوبة مع المسار والمعلومات المحدّثة."
                    : language === "fr"
                      ? "Filtrez par commune ou pharmacies de garde avec itinéraire."
                      : "Filter by commune or on-duty pharmacies with direct directions."}
                </p>
              </div>
              <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-xl border border-slate-200 shrink-0 self-start">
                <button
                  type="button"
                  onClick={() => setPharmaciesView("list")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                    pharmaciesView === "list" ? "bg-white text-emerald-800 shadow-xs" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <List className="w-3.5 h-3.5" />
                  <span>{navT.viewList}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPharmaciesView("map")}
                  className={`px-3 py-1.5 rounded-lg text-xs font-black flex items-center gap-1.5 cursor-pointer transition-all ${
                    pharmaciesView === "map" ? "bg-emerald-600 text-white shadow-xs" : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <MapIcon className="w-3.5 h-3.5" />
                  <span>{navT.viewMap}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <select
                value={selectedCommune}
                onChange={(e) => setSelectedCommune(e.target.value)}
                className="px-3 py-1.5 rounded-lg text-xs font-bold bg-slate-50 border border-slate-200 text-slate-700 cursor-pointer"
              >
                <option value="all">{i18n.allCommunes}</option>
                {availableCommunes.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>

              <button
                type="button"
                onClick={() => setOnDutyOnly(!onDutyOnly)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition-all cursor-pointer flex items-center gap-1.5 ${
                  onDutyOnly
                    ? "bg-teal-50 border-teal-400 text-teal-900"
                    : "bg-slate-50 border-slate-200 text-slate-600 hover:bg-slate-100"
                }`}
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{i18n.onDutyOnly}</span>
              </button>
            </div>
          </div>

          {pharmaciesView === "map" ? (
            <MedicalMap
              pharmacies={filteredPharmacies}
              medicines={medicines}
              language={language}
            />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredPharmacies.map((pharmacy) => (
                <div 
                  key={pharmacy.id}
                  className="bg-white rounded-2xl border border-slate-200 p-5 shadow-xs flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2.5">
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <div className="w-8 h-8 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center text-sm font-extrabold">
                          🏥
                        </div>
                        <div>
                          <h4 className="text-[14px] font-black text-slate-800">{pharmacy.name}</h4>
                          <p className="text-[10.5px] text-teal-700 font-bold">{pharmacy.district || "الطارف"}</p>
                        </div>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2.5 py-1 rounded-md border ${
                          pharmacy.isOnDuty
                            ? "bg-teal-50 text-teal-900 border-teal-300"
                            : "bg-slate-50 text-slate-600 border-slate-200"
                        }`}
                      >
                        {pharmacy.isOnDuty ? i18n.onDutyBadge : i18n.regularHoursBadge}
                      </span>
                    </div>

                    <p className="text-xs text-slate-500 flex items-center gap-1.5">
                      <MapPin className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span>{pharmacy.address}</span>
                    </p>
                    <p className="text-[11px] text-slate-500 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                      <span>{pharmacy.dutySchedule || "08:00 - 19:30"}</span>
                      <span>•</span>
                      <span>{i18n.lastUpdatedLabel} {formatFreshnessLabel(pharmacy.lastStockSyncAt, language, nowTs)}</span>
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                    <a
                      href={`https://www.google.com/maps/dir/?api=1&destination=${pharmacy.lat},${pharmacy.lng}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-xl text-xs font-black transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{language === "ar" ? "المسار بالخريطة" : language === "fr" ? "Itinéraire" : "Directions"}</span>
                    </a>

                    <a 
                      href={`tel:${(pharmacy.phone || "").replace(/[\s\-]/g, "")}`}
                      className="px-3 py-1.5 bg-slate-100 hover:bg-emerald-50 border border-slate-200 hover:border-emerald-300 text-slate-800 hover:text-emerald-800 rounded-xl text-xs font-black transition-colors flex items-center gap-1 cursor-pointer"
                    >
                      <Phone className="w-3.5 h-3.5 text-emerald-600" />
                      <span>{language === "ar" ? "اتصال" : language === "fr" ? "Appeler" : "Call"}</span>
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* RESERVATIONS TAB CONTENT */}
      {activeTab === "reservations" && (
        <div className="space-y-4">
          <div className="bg-white p-5 rounded-2xl border border-slate-100 space-y-4">
            <div className="space-y-1">
              <h3 className="text-sm font-black text-slate-800">{navT.myBookingsTitle}</h3>
              <p className="text-xs text-slate-500">{navT.myBookingsDesc}</p>
            </div>

            {/* Ticket Lookup Form */}
            <form onSubmit={handleLookupBooking} className="bg-emerald-50/60 border border-emerald-200/80 rounded-2xl p-3.5 space-y-2.5">
              <div className="text-[11px] font-black text-emerald-950">{navT.lookupTitle}</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  value={lookupCode}
                  onChange={(e) => setLookupCode(e.target.value.toUpperCase())}
                  placeholder={navT.lookupCodePlaceholder}
                  className="px-3 py-2 bg-white border border-emerald-200 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  dir="ltr"
                />
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={10}
                  value={lookupPhoneLast4}
                  onChange={(e) => setLookupPhoneLast4(e.target.value.replace(/\D/g, ""))}
                  placeholder={navT.lookupPhonePlaceholder}
                  className="px-3 py-2 bg-white border border-emerald-200 rounded-xl text-xs font-mono font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  dir="ltr"
                />
                <button
                  type="submit"
                  disabled={lookupLoading}
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white rounded-xl text-xs font-black cursor-pointer transition-colors"
                >
                  {lookupLoading ? navT.lookupChecking : navT.lookupBtn}
                </button>
              </div>
              {lookupError && <p className="text-[11px] font-bold text-rose-700">⚠️ {lookupError}</p>}
              {lookupSuccess && <p className="text-[11px] font-bold text-emerald-800">✅ {lookupSuccess}</p>}
            </form>
          </div>

          <div className="space-y-3.5">
            {reservations.length > 0 ? (
              reservations.map((res) => {
                const isPending = res.status === "pending";
                const isReady = res.status === "ready";
                const isCollected = res.status === "collected";
                const isCancelled = res.status === "cancelled";
                const hasUnmaskedPhone = Boolean(res.consumerPhone && !res.consumerPhone.includes("*"));

                return (
                  <div 
                    key={res.id}
                    className="bg-white rounded-2xl border border-slate-100 shadow-xs overflow-hidden relative"
                  >
                    {/* Color bar indicator depending on status */}
                    <div className={`absolute top-0 right-0 left-0 h-1.5 ${
                      isCollected ? "bg-teal-600" : isReady ? "bg-emerald-500" : isPending ? "bg-amber-400" : isCancelled ? "bg-slate-300" : "bg-indigo-500"
                    }`} />

                    <div className="p-5 space-y-4">
                      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                        <div className="space-y-1">
                          <span className="text-[10px] text-slate-400 font-bold block">{navT.pickupCodeLabel}</span>
                          <span className="text-base font-black text-slate-800 font-mono tracking-wider">{res.code}</span>
                        </div>

                        {/* Status Badges */}
                        <div className="flex items-center gap-2">
                          <span className={`px-3 py-1 rounded-full text-xs font-black ${
                            isCollected
                              ? "bg-teal-50 text-teal-800 border border-teal-200"
                              : isReady 
                              ? "bg-emerald-50 text-emerald-800 border border-emerald-200" 
                              : isPending 
                              ? "bg-amber-50 text-amber-800 border border-amber-200"
                              : isCancelled
                              ? "bg-slate-100 text-slate-500"
                              : "bg-indigo-50 text-indigo-800 border border-indigo-200"
                          }`}>
                            {isCollected
                              ? navT.statusCollected
                              : isReady 
                              ? navT.statusReady
                              : isPending 
                              ? navT.statusPending
                              : isCancelled 
                              ? navT.statusCancelled
                              : navT.statusApproved
                            }
                          </span>
                        </div>
                      </div>

                      <div className={`grid grid-cols-1 md:grid-cols-3 gap-3 bg-slate-50 p-4 rounded-xl ${language === "ar" ? "text-right" : "text-left"}`}>
                        <div>
                          <span className="text-[10.5px] text-slate-400 block">{navT.medLabel}</span>
                          <span className="text-xs font-black text-slate-800">{res.medicineName}</span>
                        </div>
                        <div>
                          <span className="text-[10.5px] text-slate-400 block">{navT.pharmLabel}</span>
                          <span className="text-xs font-bold text-[#0D382B]">{res.pharmacyName || "صيدلية الطارف المعتمدة"}</span>
                        </div>
                        <div>
                          <span className="text-[10.5px] text-slate-400 block">{navT.timeLabel}</span>
                          <span className="text-xs font-bold text-slate-800 flex items-center gap-1 font-mono">
                            <Clock className="w-3.5 h-3.5 text-slate-400" />
                            <span>{res.pickupTime}</span>
                          </span>
                        </div>
                      </div>

                      {/* Quick Communication Actions for Existing Booking */}
                      <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          {hasUnmaskedPhone && (
                            <>
                              <a
                                href={`sms:${(res.consumerPhone || "").replace(/\s+/g, "")}?body=${encodeURIComponent(
                                  `منصة SauverPharm: حجز دواء ${res.medicineName} بكود: ${res.code}. الحالة الحالية: ${
                                    res.status === "ready" ? "جاهز للاستلام 🟢" : "قيد المراجعة ⏳"
                                  }.`
                                )}`}
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <span>📱</span>
                                <span>SMS</span>
                              </a>

                              <a
                                href={`https://wa.me/${(res.consumerPhone || "").replace(/^0/, "213").replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                                  `*تأكيد حجز دواء - منصة SauverPharm*\nالدواء: *${res.medicineName}*\nكود الاستلام: *${res.code}*\nالوقت المفضل: *${res.pickupTime}*\nالحالة: *${
                                    res.status === "ready" ? "جاهز للاستلام" : "قيد المراجعة"
                                  }*`
                                )}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 rounded-lg text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                              >
                                <span>💬</span>
                                <span>WhatsApp</span>
                              </a>
                            </>
                          )}

                          {res.consumerEmail && (
                            <a
                              href={`mailto:${res.consumerEmail}?subject=${encodeURIComponent(
                                `تحديث حجز دواء ${res.medicineName} - ${res.code}`
                              )}&body=${encodeURIComponent(
                                `مرحباً ${res.consumerName}،\nتفاصيل حجز دواء ${res.medicineName}:\nكود الاستلام: ${res.code}\nالحالة: ${res.status}`
                              )}`}
                              className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-800 border border-sky-200 rounded-lg text-[10.5px] font-bold flex items-center gap-1 cursor-pointer transition-colors"
                            >
                              <span>✉️</span>
                              <span>Email</span>
                            </a>
                          )}
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="text-slate-400 font-sans text-xs">
                            {(() => {
                              const d = new Date(res.reservationDate);
                              return isNaN(d.getTime()) ? (res.reservationDate || "—") : d.toLocaleDateString(language === "ar" ? "ar-DZ" : language === "fr" ? "fr-DZ" : "en-US");
                            })()}
                          </span>

                          {isPending && (
                            confirmCancelId === res.id ? (
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCancelReservation(res.id, res.code)}
                                  className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white rounded-lg font-black text-[11px] cursor-pointer"
                                >
                                  {navT.cancelConfirm}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmCancelId(null)}
                                  className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold text-[11px] cursor-pointer"
                                >
                                  {navT.cancelBack}
                                </button>
                              </div>
                            ) : (
                              <button
                                onClick={() => setConfirmCancelId(res.id)}
                                className="text-rose-600 hover:text-white px-3 py-1 bg-rose-50 hover:bg-rose-600 rounded-lg font-black transition-all cursor-pointer flex items-center gap-1 text-xs"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                <span>{navT.cancelOrder}</span>
                              </button>
                            )
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="bg-white rounded-2xl border border-slate-100 p-12 text-center space-y-3">
                <div className="w-16 h-16 bg-slate-50 rounded-2xl flex items-center justify-center mx-auto text-slate-400">
                  <ClipboardList className="w-8 h-8" />
                </div>
                <h4 className="text-sm font-black text-slate-800">{navT.noBookingsTitle}</h4>
                <p className="text-xs text-slate-500">{navT.noBookingsDesc}</p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SIMPLIFIED BOOKING MODAL */}
      {selectedMed && (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl border border-emerald-100 w-full max-w-lg shadow-2xl overflow-hidden text-right leading-relaxed">
            {/* Top color bar */}
            <div className="h-2 bg-gradient-to-r from-emerald-500 to-teal-600" />

            <div className="p-6 space-y-6">
              <div className="flex justify-between items-start gap-4">
                <button
                  type="button"
                  onClick={() => setSelectedMed(null)}
                  className="p-1 px-2.5 bg-slate-100 hover:bg-slate-200 hover:text-slate-900 border border-slate-200 rounded-lg text-slate-500 font-bold transition-all text-xs cursor-pointer"
                >
                  إغلاق ✕
                </button>
                <div className="space-y-1">
                  <h3 className="text-lg font-black text-slate-800">طلب وحجز الدواء</h3>
                  <p className="text-xs text-slate-400 font-medium">حجز جرعتك في بضع ثوانٍ</p>
                </div>
              </div>

              {!bookingSuccessCode ? (
                <form onSubmit={handleCreateBookingSubmit} className="space-y-4">
                  {errorMsg && (
                    <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold font-sans">
                      ⚠️ {errorMsg}
                    </div>
                  )}

                  {/* Summary card */}
                  <div className="bg-emerald-50/55 p-3.5 rounded-xl border border-emerald-100 flex justify-between items-center">
                    <span className="text-xs font-black text-emerald-950">
                      {selectedMed.name}
                    </span>
                    <span className="text-xs bg-emerald-600 text-white font-extrabold px-2.5 py-1 rounded-lg">
                      {(Number(selectedMed.price) || 0).toFixed(1)} دج
                    </span>
                  </div>

                  {/* Fields */}
                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-black text-slate-700 block">اسم المريض الكامل:</label>
                    <input
                      type="text"
                      required
                      placeholder="مثال: أحمد بلقاسم"
                      value={resForm.consumerName}
                      onChange={(e) => setResForm({ ...resForm, consumerName: e.target.value })}
                      className="w-full text-right pr-4 pl-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all text-slate-800"
                    />
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-black text-slate-700 block">رقم الهاتف لتاكيد الاتصال واستلام SMS:</label>
                    <input
                      type="tel"
                      required
                      placeholder="مثال: 0670000000"
                      value={resForm.consumerPhone}
                      onChange={(e) => setResForm({ ...resForm, consumerPhone: e.target.value })}
                      className="w-full text-left pr-4 pl-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all text-slate-800"
                      dir="ltr"
                    />
                  </div>

                  <div className="space-y-1.5 font-sans">
                    <label className="text-xs font-black text-slate-700 flex justify-between items-center">
                      <span>البريد الإلكتروني لتلقي إشعارات الحجز (اختياري):</span>
                      <span className="text-[10.5px] text-emerald-600 font-bold bg-emerald-50 px-2 py-0.5 rounded-md">إشعار تلقائي</span>
                    </label>
                    <input
                      type="email"
                      placeholder="مثال: patient@email.com"
                      value={resForm.consumerEmail}
                      onChange={(e) => setResForm({ ...resForm, consumerEmail: e.target.value })}
                      className="w-full text-left pr-4 pl-4 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs font-mono font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:bg-white transition-all text-slate-800"
                      dir="ltr"
                    />
                  </div>

                  <div className="grid grid-cols-2 gap-4">
                    {/* Quantity selectors */}
                    <div className="space-y-1.5 font-sans text-right">
                      <label className="text-xs font-black text-slate-700 block">الكمية المطلوبة:</label>
                      <div className="flex items-center gap-2 justify-end">
                        <button
                          type="button"
                          onClick={() => {
                            const maxUsable = Math.max(1, summarizeBatchAvailability(selectedMed, nowTs).usableQuantity);
                            setResForm({ ...resForm, quantity: Math.min(maxUsable, resForm.quantity + 1) });
                          }}
                          className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold flex items-center justify-center cursor-pointer select-none"
                        >
                          <Plus className="w-3.5 h-3.5" />
                        </button>
                        <span className="w-10 text-center font-bold font-sans text-xs tabular-nums">{resForm.quantity}</span>
                        <button
                          type="button"
                          onClick={() => setResForm({ ...resForm, quantity: Math.max(1, resForm.quantity - 1) })}
                          className="w-8 h-8 rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 font-extrabold flex items-center justify-center cursor-pointer select-none"
                        >
                          <Minus className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    {/* Pickup time slot */}
                    <div className="space-y-1.5 font-sans text-right">
                      <label className="text-xs font-black text-slate-700 block">وقت الاستلام المفضل:</label>
                      <select
                        value={resForm.pickupTime}
                        onChange={(e) => setResForm({ ...resForm, pickupTime: e.target.value })}
                        className="w-full pr-3 pl-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl text-xs font-bold focus:outline-none focus:ring-2 focus:ring-emerald-500 text-slate-800 focus:bg-white cursor-pointer"
                      >
                        {timeSlots.map((slot) => (
                          <option key={slot} value={slot}>
                            {slot}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="pt-4">
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="w-full py-3 bg-gradient-to-r from-emerald-600 to-emerald-700 text-white font-extrabold rounded-xl transition-all shadow-md select-none flex items-center justify-center gap-1.5 cursor-pointer hover:from-emerald-700 hover:to-emerald-800 text-xs"
                    >
                      {isSubmitting ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>جاري إرسال طلب الحجز...</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-4 h-4" />
                          <span>إرسال طلب الحجز للصيدلية</span>
                        </>
                      )}
                    </button>
                  </div>
                </form>
              ) : (
                <div className="space-y-4 text-center py-2" dir="rtl">
                  <div className="w-14 h-14 bg-emerald-100 text-emerald-800 rounded-full flex items-center justify-center mx-auto text-2xl shadow-inner">
                    🎉
                  </div>
                  <div className="space-y-1">
                    <h4 className="text-base font-black text-slate-800">تم تسجيل طلب الحجز بنجاح!</h4>
                    <p className="text-xs text-slate-600">
                      {i18n.pendingConfirmHint} — ستصلك حالة التجهيز عند تأكيد الصيدلي.
                    </p>
                  </div>

                  {/* Booking Code Card */}
                  <div className="bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-200/80 inline-flex flex-col items-center min-w-[240px]">
                    <span className="text-[10px] text-emerald-800 font-bold uppercase tracking-wider">كود الاستلام الرسمي:</span>
                    <span className="text-2xl font-black text-emerald-950 font-mono tracking-widest my-0.5">{bookingSuccessCode}</span>
                    <span className="text-[10px] text-emerald-700 font-bold">
                      {selectedMed.name} ({resForm.quantity} علبة)
                    </span>
                  </div>

                  {/* Real dispatch options to Phone / SMS / WhatsApp / Email */}
                  <div className="bg-slate-50 border border-slate-200/80 p-3.5 rounded-2xl space-y-3 text-right">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-black text-slate-800 flex items-center gap-1.5">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                        <span>حالة الإرسال التلقائي لهاتفك وواتسابك وبريدك:</span>
                      </span>
                      <span className="text-[10px] font-mono text-slate-500" dir="ltr">
                        {lastNotification?.phoneTarget || resForm.consumerPhone}
                      </span>
                    </div>

                    {/* 1. Real SMS Delivery Status Card */}
                    <div className={`p-3 rounded-2xl border space-y-2 ${
                      lastNotification?.smsSent
                        ? "bg-emerald-600 text-white border-emerald-700"
                        : "bg-white text-slate-800 border-amber-200"
                    }`}>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="font-black text-xs flex items-center gap-1.5">
                            <span>{lastNotification?.smsSent ? "✅ تم إرسال رسالة SMS فعلياً لهاتفك" : "📲 إشعار SMS (رسالة نصية)"}</span>
                          </div>
                          <p className={`text-[10px] ${lastNotification?.smsSent ? "text-emerald-100" : "text-amber-800"}`}>
                            {lastNotification?.smsSent
                              ? `تم إرسال الرسالة النصية إلى ${lastNotification.phoneTarget}`
                              : "الإرسال الآلي غير مفعّل حالياً؛ يمكنك الإرسال مباشرة عبر تطبيق الرسائل بهاتفك."}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={dispatchingKey === "modal-sms"}
                            onClick={() => triggerServerDispatch(
                              "modal-sms",
                              "sms",
                              resForm.consumerPhone,
                              `منصة SauverPharm: مرحباً ${resForm.consumerName}، تم تسجيل طلب حجزك لدواء ${selectedMed.name} (${resForm.quantity} علبة) بكود: ${bookingSuccessCode} بانتظار تأكيد الصيدلي. وقت الاستلام المقترح: ${resForm.pickupTime}.`,
                              bookingSuccessCode
                            )}
                            className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-black cursor-pointer transition-colors ${
                              lastNotification?.smsSent
                                ? "bg-white/20 hover:bg-white/30 text-white"
                                : "bg-emerald-600 hover:bg-emerald-700 text-white"
                            }`}
                          >
                            {dispatchingKey === "modal-sms" ? "جاري الإرسال..." : "إرسال SMS عبر الخادم ⚡"}
                          </button>

                          <a
                            href={`sms:${resForm.consumerPhone.replace(/[\s\-]/g, "")}?body=${encodeURIComponent(
                              `منصة SauverPharm 🇩🇿: مرحباً ${resForm.consumerName}، تم تسجيل طلب حجزك لدواء "${selectedMed.name}" (${resForm.quantity} علبة)${lastCreatedRes?.pharmacyName ? ` لدى ${lastCreatedRes.pharmacyName}` : ""} بانتظار تأكيد الصيدلي. كود المتابعة: ${bookingSuccessCode}. الوقت المقترح: ${resForm.pickupTime}.`
                            )}`}
                            className={`px-2.5 py-1.5 rounded-lg text-[10.5px] font-black transition-colors ${
                              lastNotification?.smsSent
                                ? "bg-white text-emerald-900 hover:bg-emerald-50"
                                : "bg-slate-100 hover:bg-slate-200 text-slate-800"
                            }`}
                          >
                            من الهاتف 📱
                          </a>
                        </div>
                      </div>
                      {dispatchFeedback["modal-sms"] && (
                        <p className={`text-[10px] font-bold px-2 py-1 rounded ${
                          dispatchFeedback["modal-sms"].ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
                        }`}>
                          {dispatchFeedback["modal-sms"].text}
                        </p>
                      )}
                    </div>

                    {/* 2. Real WhatsApp Delivery Status Card */}
                    <div className={`p-3 rounded-2xl border space-y-2 ${
                      lastNotification?.whatsappSent
                        ? "bg-emerald-50 border-emerald-300 text-emerald-950"
                        : "bg-white border-emerald-200 text-slate-800"
                    }`}>
                      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                        <div className="space-y-0.5">
                          <div className="font-black text-xs flex items-center gap-1.5">
                            <span>{lastNotification?.whatsappSent ? "✅ تم إرسال رسالة واتساب فعلياً لرقمك" : "💬 إشعار واتساب (WhatsApp API)"}</span>
                          </div>
                          <p className="text-[10px] text-slate-600">
                            {lastNotification?.whatsappSent
                              ? `تم الإرسال إلى واتساب ${lastNotification.phoneTarget}`
                              : "يمكنك حفظ أو مشاركة تفاصيل الحجز مباشرة عبر تطبيق واتساب أدناه."}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          <button
                            type="button"
                            disabled={dispatchingKey === "modal-wa"}
                            onClick={() => triggerServerDispatch(
                              "modal-wa",
                              "whatsapp",
                              resForm.consumerPhone,
                              `*طلب حجز دواء (بانتظار تأكيد الصيدلي) - SauverPharm* 🇩🇿\n\nالمريض: *${resForm.consumerName}*\nالدواء: *${selectedMed.name}*\nالكمية: *${resForm.quantity} علبة*\nكود المتابعة: *${bookingSuccessCode}*\nالوقت المقترح: *${resForm.pickupTime}*`,
                              bookingSuccessCode
                            )}
                            className="px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10.5px] font-black cursor-pointer transition-colors"
                          >
                            {dispatchingKey === "modal-wa" ? "جاري الإرسال..." : "إرسال واتساب آلي ⚡"}
                          </button>

                          <a
                            href={`https://wa.me/${(lastNotification?.phoneTarget || resForm.consumerPhone).replace(/^0/, "213").replace(/[^0-9]/g, "")}?text=${encodeURIComponent(
                              `*طلب حجز دواء (بانتظار تأكيد الصيدلي) - SauverPharm* 🇩🇿\n\nالمريض: *${resForm.consumerName}*\nالدواء: *${selectedMed.name}*\nالكمية: *${resForm.quantity} علبة*\nكود المتابعة: *${bookingSuccessCode}*\nالوقت المقترح: *${resForm.pickupTime}*\nالصيدلية: *${lastCreatedRes?.pharmacyName || "الصيدلية المختارة"}*\n\nيرجى إبراز هذا الكود بعد تأكيد الصيدلي.`
                            )}`}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="px-2.5 py-1.5 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 rounded-lg text-[10.5px] font-black transition-colors"
                          >
                            فتح واتساب 💬
                          </a>
                        </div>
                      </div>
                      {dispatchFeedback["modal-wa"] && (
                        <p className={`text-[10px] font-bold px-2 py-1 rounded ${
                          dispatchFeedback["modal-wa"].ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
                        }`}>
                          {dispatchFeedback["modal-wa"].text}
                        </p>
                      )}
                    </div>

                    {/* 3. Real Email Delivery Status & Direct Gmail Link */}
                    {resForm.consumerEmail && (
                      <div className="p-3 bg-white border border-sky-200 rounded-2xl space-y-2 text-right">
                        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2">
                          <div className="space-y-0.5">
                            <div className="font-black text-xs text-sky-950">
                              {lastNotification?.emailSent ? "✅ تم إرسال التأكيد لبريدك الإلكتروني فعلياً" : "📧 إشعار البريد الإلكتروني"}
                            </div>
                            <p className="text-[10px] text-slate-500">
                              {lastNotification?.emailSent
                                ? `تم الإرسال إلى ${resForm.consumerEmail}`
                                : "تم حفظ الحجز بنجاح؛ يمكنك إرسال نسخة فورية إلى بريدك عبر الزر أدناه."}
                            </p>
                          </div>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              disabled={dispatchingKey === "modal-email"}
                              onClick={() => triggerServerDispatch(
                                "modal-email",
                                "email",
                                resForm.consumerEmail,
                                `مرحباً ${resForm.consumerName}، تم تسجيل طلب حجز دواء "${selectedMed.name}" (${resForm.quantity} علبة) بكود المتابعة: ${bookingSuccessCode} بانتظار تأكيد الصيدلي. الوقت المقترح: ${resForm.pickupTime}.`,
                                bookingSuccessCode,
                                `طلب حجز دواء: ${selectedMed.name} - كود: ${bookingSuccessCode}`
                              )}
                              className="px-2.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-[10.5px] font-black cursor-pointer transition-colors"
                            >
                              {dispatchingKey === "modal-email" ? "جاري..." : "إرسال إيميل ⚡"}
                            </button>
                            <a
                              href={`https://mail.google.com/mail/?view=cm&fs=1&to=${encodeURIComponent(resForm.consumerEmail || "")}&su=${encodeURIComponent(
                                `طلب حجز دواء: ${selectedMed.name} - كود: ${bookingSuccessCode}`
                              )}&body=${encodeURIComponent(
                                `السلام عليكم ورحمة الله وبركاته،\n\nالسيد(ة): ${resForm.consumerName}\nتم تسجيل طلب حجزكم لدواء "${selectedMed.name}" (${resForm.quantity} علبة) عبر منصة SauverPharm وهو بانتظار تأكيد الصيدلي.\n\nبيانات الطلب:\n- كود المتابعة: ${bookingSuccessCode}\n- وقت الاستلام المقترح: ${resForm.pickupTime}\n- الصيدلية: ${lastCreatedRes?.pharmacyName || "الصيدلية المختارة"}\n\nنشكركم على استخدام منصة SauverPharm.`
                              )}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 bg-sky-50 hover:bg-sky-100 border border-sky-200 text-sky-800 rounded-lg text-[10.5px] font-black transition-colors"
                            >
                              Gmail ✉️
                            </a>
                          </div>
                        </div>
                        {dispatchFeedback["modal-email"] && (
                          <p className={`text-[10px] font-bold px-2 py-1 rounded ${
                            dispatchFeedback["modal-email"].ok ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-800"
                          }`}>
                            {dispatchFeedback["modal-email"].text}
                          </p>
                        )}
                      </div>
                    )}

                    <div className="pt-1 flex items-center justify-between text-[10px] text-slate-500 bg-white p-2 rounded-lg border border-slate-100">
                      <span className="font-bold">📋 نص الإشعار الصادر تلقائياً:</span>
                      <button
                        type="button"
                        onClick={async () => {
                          const textToCopy = `منصة SauverPharm: تم تسجيل طلب حجز ${selectedMed.name} للمريض ${resForm.consumerName} بكود: ${bookingSuccessCode} (بانتظار تأكيد الصيدلي)`;
                          try {
                            if (navigator.clipboard && window.isSecureContext) {
                              await navigator.clipboard.writeText(textToCopy);
                            } else {
                              const textArea = document.createElement("textarea");
                              textArea.value = textToCopy;
                              document.body.appendChild(textArea);
                              textArea.select();
                              document.execCommand("copy");
                              document.body.removeChild(textArea);
                            }
                            setCopiedMessage(true);
                            setTimeout(() => setCopiedMessage(false), 2500);
                          } catch {
                            setCopiedMessage(false);
                          }
                        }}
                        className="text-emerald-700 hover:text-emerald-800 font-black cursor-pointer underline"
                      >
                        {copiedMessage ? "✅ تم النسخ بنجاح" : "نسخ الرسالة"}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={() => setSelectedMed(null)}
                      className="w-full py-2.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-black cursor-pointer shadow-xs transition-colors"
                    >
                      إتمام ومتابعة في قائمة حجوزاتي
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

    </div>
  );
}
