import React, { useState, useEffect, useRef } from "react";
import { 
  MapPin, Phone, Clock, Navigation, CheckCircle, 
  AlertTriangle, Heart, Search, HelpCircle, Star, Sparkles, LocateFixed
} from "lucide-react";
import { Pharmacy, Medicine } from "../types";
import { summarizeBatchAvailability } from "../services/medicineDomain";
import { APIProvider, Map, AdvancedMarker, Pin, InfoWindow, useMapsLibrary, useMap } from "@vis.gl/react-google-maps";

interface MedicalMapProps {
  pharmacies: Pharmacy[];
  medicines: Medicine[];
  selectedMedicineId?: string;
  onSelectPharmacy?: (pharmacy: Pharmacy) => void;
  activePharmacyId?: string | null;
  onChangeActivePharmacy?: (id: string | null) => void;
  preferredPharmacyIds?: string[];
  onTogglePreferred?: (id: string) => void;
  language?: "ar" | "fr" | "en";
}

// Map-specific translations
const mapTranslations = {
  ar: {
    gpsActive: "تحديد المواقع غوغل نشط • ولاية الطارف (الجزائر) 🇩🇿",
    gpsMockActive: "خريطة ولاية الطارف التفاعلية 🇩🇿",
    gpsMockTip: "أدخل مفتاح Google Maps في إعدادات المنصة لتفعيل خريطة القمر الصناعي والبحث المباشر.",
    locationOf: "موقع تواجد:",
    searchPlaceholder: "البحث في صيدليات الخدمة بالاسم أو العنوان...",
    searchPlaceholderGoogle: "البحث عن صيدلية إضافية في خرائط غوغل...",
    searchInGoogle: "البحث في النطاق الجغرافي لخرائط غوغل 🌐",
    searching: "جاري تحميل الخريطة والبيانات...",
    noResults: "لم يتم العثور على نتائج تطابق بحثك.",
    selectedPharmacy: "الصيدلية المحددة",
    selectPrompt: "الرجاء اختيار صيدلية من الخريطة لمعاينة التفاصيل وحجز الدواء.",
    phone: "الهاتف:",
    openNow: "مناوبة نشطة",
    regularHours: "دوام نهاري عادي",
    distance: "المسافة التقديرية:",
    availabilityStatus: "حالة توفر الدواء:",
    confirmBooking: "تأكيد حجز الدواء من هذه الصيدلية",
    setAsPreferred: "اعتماد كصيدلية مفضلة ⭐",
    emergency: "استعجالي 🔴",
    basic: "أساسي",
    preferredTip: "إضافة للمفضلة",
    preferredRemove: "إزالة من المفضلة",
    googlePlaceLabel: "صيدلية شريكة (Google Places) 🗺️",
    bookNotice: "يمكنك حجز هذا الدواء فورياً لاستلامه خلال اليوم لضمان عدم نفاده.",
    simCityMap: "خريطة ولاية الطارف التفاعلية",
    googleStockInfo: "المخزون الرقمي غير متصل (تواصل هاتفياً)",
    callPartner: "الاتصال الهاتفي المباشر بالصيدلية 📞",
    partnerDesc: "هذه الصيدلية مستوردة من خرائط غوغل وهي غير مرتبطة حالياً بنظام التحديث الآلي للمخزن. نوصي بالاتصال الهاتفي المباشر لضمان التوفر.",
    getDirections: "توجيه الطريق (خرائط غوغل) 🗺️",
    locateMe: "موقعي GPS",
    locating: "جاري التحديد...",
    nearYou: "قريبة منك",
    kmUnit: "كم",
    fromCenter: "(من وسط الطارف)",
    fromUser: "(من موقعك)",
    legendMain: "رئيسية / متوفر",
    legendLow: "كمية محدودة",
    legendUnavailable: "غير متوفر",
    legendGoogle: "موقع غوغل ماب",
    clickToSelect: "انقر على الصيدلية للتحديد",
    availGeneral: "متوفر بصفة عامة",
    outOfStock: "نفد المخزون الصالح تماماً 🔴",
    lowStock: (q: number) => `تحذير: كمية صالحة محدودة جداً (${q}) ⚠️`,
    inStockMain: (q: number) => `متوفر صالح للاستخدام (${q} وحدة) ✅`,
    expiredBlocked: "موقوف: منتهي الصلاحية ⛔",
    notInBranch: "غير مسجل في مخزون هذه الصيدلية ❌"
  },
  fr: {
    gpsActive: "Google GPS Actif • Wilaya d'El Tarf (Algérie) 🇩🇿",
    gpsMockActive: "Carte Interactive d'El Tarf 🇩🇿",
    gpsMockTip: "Ajoutez la clé Google Maps dans les paramètres pour activer la carte satellite en direct.",
    locationOf: "Emplacement de:",
    searchPlaceholder: "Rechercher une pharmacie par nom ou adresse...",
    searchPlaceholderGoogle: "Rechercher d'autres pharmacies sur Google Maps...",
    searchInGoogle: "Rechercher dans la zone de Google Maps 🌐",
    searching: "Chargement de la carte et des données...",
    noResults: "Aucune pharmacie ne correspond à votre recherche.",
    selectedPharmacy: "Pharmacie Sélectionnée",
    selectPrompt: "Veuillez sélectionner une pharmacie sur la carte pour voir les détails.",
    phone: "Téléphone:",
    openNow: "Pharmacie de garde active",
    regularHours: "Horaires normaux",
    distance: "Distance estimée:",
    availabilityStatus: "Disponibilité du médicament:",
    confirmBooking: "Confirmer la réservation du médicament",
    setAsPreferred: "Ajouter aux pharmacies préférées ⭐",
    emergency: "Urgence 🔴",
    basic: "Essentiel",
    preferredTip: "Ajouter aux favoris",
    preferredRemove: "Retirer des favoris",
    googlePlaceLabel: "Pharmacie Partenaire (Google Places) 🗺️",
    bookNotice: "Vous pouvez réserver ce médicament pour le récupérer aujourd'hui.",
    simCityMap: "Carte Interactive d'El Tarf",
    googleStockInfo: "Stock non connecté (Veuillez appeler)",
    callPartner: "Appeler directement la pharmacie 📞",
    partnerDesc: "Cette pharmacie est issue de Google Places et n'est pas connectée au suivi de stock automatique. Veuillez les appeler pour vérifier la disponibilité.",
    getDirections: "Obtenir l'itinéraire (Google Maps) 🗺️",
    locateMe: "Ma position",
    locating: "Localisation...",
    nearYou: "Proche de vous",
    kmUnit: "km",
    fromCenter: "(depuis El Tarf)",
    fromUser: "(de votre position)",
    legendMain: "Principale / Disponible",
    legendLow: "Stock réduit",
    legendUnavailable: "Non disponible",
    legendGoogle: "Google Place localisé",
    clickToSelect: "Cliquez pour sélectionner",
    availGeneral: "Disponible en général",
    outOfStock: "Rupture de stock valide 🔴",
    lowStock: (q: number) => `Quantité valide critique (${q}) ⚠️`,
    inStockMain: (q: number) => `Disponible et valide (${q} unités) ✅`,
    expiredBlocked: "Bloqué : lot périmé ⛔",
    notInBranch: "Non référencé dans cette pharmacie ❌"
  },
  en: {
    gpsActive: "Google GPS Active • El Tarf Province (Algeria) 🇩🇿",
    gpsMockActive: "Interactive Map • El Tarf 🇩🇿",
    gpsMockTip: "Configure a Google Maps key in platform settings to enable live satellite mapping.",
    locationOf: "Location of:",
    searchPlaceholder: "Search partner pharmacies by name or district...",
    searchPlaceholderGoogle: "Search other pharmacies in Google Maps database...",
    searchInGoogle: "Search El Tarf using Google Places 🌐",
    searching: "Loading live Google Map...",
    noResults: "No pharmacies found matching search.",
    selectedPharmacy: "Selected Pharmacy",
    selectPrompt: "Please select a pharmacy on the map to see details and make a booking.",
    phone: "Phone Number:",
    openNow: "On-Duty Active",
    regularHours: "Regular Hours",
    distance: "Estimated Distance:",
    availabilityStatus: "Stock Status:",
    confirmBooking: "Confirm Booking From This Pharmacy",
    setAsPreferred: "Set as Preferred Pharmacy ⭐",
    emergency: "Emergency 🔴",
    basic: "Essential",
    preferredTip: "Add to favorites",
    preferredRemove: "Remove from favorites",
    googlePlaceLabel: "Partner Pharmacy (Google Places) 🗺️",
    bookNotice: "You can book this medicine immediately to collect today before stock runs out.",
    simCityMap: "El Tarf Interactive Map",
    googleStockInfo: "Stock untracked (Call to verify)",
    callPartner: "Call Pharmacy Directly 📞",
    partnerDesc: "This pharmacy is imported via Google Places and has no automated stock tracking. We suggest calling them to verify availability.",
    getDirections: "Get Directions (Google Maps) 🗺️",
    locateMe: "My GPS",
    locating: "Locating...",
    nearYou: "Nearby",
    kmUnit: "km",
    fromCenter: "(from El Tarf center)",
    fromUser: "(from your location)",
    legendMain: "Main / Available",
    legendLow: "Low Stock",
    legendUnavailable: "Unavailable",
    legendGoogle: "Google Place",
    clickToSelect: "Click a marker to select",
    availGeneral: "Generally available",
    outOfStock: "No usable stock 🔴",
    lowStock: (q: number) => `Critical usable stock (${q}) ⚠️`,
    inStockMain: (q: number) => `Usable stock (${q} units) ✅`,
    expiredBlocked: "Blocked: Expired batch ⛔",
    notInBranch: "Not stocked at this pharmacy ❌"
  }
};

function haversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const R = 6371;
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return R * (2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a)));
}

// Map controller to center map smoothly only when active pharmacy changes (without locking user pan/zoom)
function MapController({ center, activeId }: { center?: { lat: number; lng: number }; activeId?: string | null }) {
  const map = useMap();
  const prevActiveIdRef = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    if (!map || !center) return;
    if (prevActiveIdRef.current !== activeId) {
      prevActiveIdRef.current = activeId;
      map.panTo(center);
      map.setZoom(activeId ? 14 : 11);
    }
  }, [map, center, activeId]);
  return null;
}

// Google Place dynamic search assistant within Google Map wrapper
function GooglePlacesSearchEngine({
  searchTerm,
  onResultsFetched,
  setIsSearching,
  language
}: {
  searchTerm: string;
  onResultsFetched: (results: any[]) => void;
  setIsSearching: (state: boolean) => void;
  language: "ar" | "fr" | "en";
}) {
  const map = useMap();
  const placesLib = useMapsLibrary("places") as any;

  useEffect(() => {
    if (!placesLib?.Place?.searchByText || !map || !searchTerm || searchTerm.trim().length < 2) {
      onResultsFetched([]);
      return;
    }

    const queryLanguageSuffix = language === "ar" ? "صيدلية" : language === "fr" ? "pharmacie" : "pharmacy";
    const delayDebounce = setTimeout(() => {
      setIsSearching(true);
      const center = map.getCenter();

      placesLib.Place.searchByText({
        textQuery: `${queryLanguageSuffix} ${searchTerm.trim()} El Tarf`,
        fields: ["id", "displayName", "formattedAddress", "location", "nationalPhoneNumber"],
        locationBias: center || { lat: 36.7686, lng: 8.3134 },
        maxResultCount: 6,
      })
      .then(({ places }: { places: any[] }) => {
        if (places && places.length > 0) {
          const mapped = places.map((p) => ({
            id: p.id,
            name: p.displayName || "",
            address: p.formattedAddress || "",
            phone: p.nationalPhoneNumber || "038 60 XX XX",
            lat: p.location?.lat() || 36.7686,
            lng: p.location?.lng() || 8.3134,
            isGooglePlace: true,
            district: "Google Places"
          }));
          onResultsFetched(mapped);
        } else {
          onResultsFetched([]);
        }
      })
      .catch((err: any) => {
        console.warn("Places API fetch error:", err);
        onResultsFetched([]);
      })
      .finally(() => {
        setIsSearching(false);
      });
    }, 800);

    return () => clearTimeout(delayDebounce);
  }, [placesLib, map, searchTerm, language]);

  return null;
}

export default function MedicalMap({
  pharmacies,
  medicines,
  selectedMedicineId,
  onSelectPharmacy,
  activePharmacyId: propActivePharmacyId,
  onChangeActivePharmacy,
  preferredPharmacyIds = [],
  onTogglePreferred,
  language = "ar"
}: MedicalMapProps) {
  const dTrans = mapTranslations[language] || mapTranslations.ar;
  const [localActivePharmacyId, setLocalActivePharmacyId] = useState<string | null>(pharmacies[0]?.id || "p1");
  const [mapSearch, setMapSearch] = useState("");
  const [googlePlaces, setGooglePlaces] = useState<Pharmacy[]>([]);
  const [isSearchingGoogle, setIsSearchingGoogle] = useState(false);
  const [userCoords, setUserCoords] = useState<{ lat: number; lng: number } | null>(null);
  const [locatingGps, setLocatingGps] = useState(false);

  const handleLocateUser = () => {
    if (!navigator.geolocation) return;
    setLocatingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setUserCoords({ lat: pos.coords.latitude, lng: pos.coords.longitude });
        setLocatingGps(false);
      },
      () => {
        setLocatingGps(false);
      },
      { enableHighAccuracy: true, timeout: 8000 }
    );
  };

  const activePharmacyId = propActivePharmacyId !== undefined ? propActivePharmacyId : localActivePharmacyId;
  const setActivePharmacyId = (id: string | null) => {
    if (onChangeActivePharmacy) {
      onChangeActivePharmacy(id);
    } else {
      setLocalActivePharmacyId(id);
    }
  };

  // Check for dynamic API key defined by Vite Config Exposer
  const API_KEY =
    process.env.GOOGLE_MAPS_PLATFORM_KEY ||
    (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
    (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
    "";
  const hasValidKey = Boolean(API_KEY) && API_KEY !== "YOUR_API_KEY";

  // Filter local pharmacies based on user mapping search query
  const filteredLocalPharmacies = pharmacies.filter((p) => {
    const term = mapSearch.toLowerCase();
    return (
      (p.name || "").toLowerCase().includes(term) ||
      (p.address || "").toLowerCase().includes(term) ||
      (p.district && p.district.toLowerCase().includes(term))
    );
  });

  // Combine both database pharmacies and google maps records
  const allAvailablePharmacies = [...filteredLocalPharmacies, ...googlePlaces];
  
  const currentPharmacyDetail = allAvailablePharmacies.find((p) => p.id === activePharmacyId);

  // Find active medicine
  const selectedMed = medicines.find((m) => m.id === selectedMedicineId);

  // Resolve real batch-aware availability strictly from database records
  const getAvailabilityStatus = (pharmId: string) => {
    const matchGoogle = googlePlaces.find(p => p.id === pharmId);
    if (matchGoogle) {
      return { status: dTrans.googleStockInfo, color: "text-blue-600 bg-blue-50/50 border-blue-100", unavailable: true };
    }

    if (!selectedMed) {
      return { status: dTrans.availGeneral, color: "text-emerald-600 bg-emerald-50", unavailable: false };
    }

    const ownerPharmId = selectedMed.pharmacyId || "p1";
    if (ownerPharmId !== pharmId) {
      return { status: dTrans.notInBranch, color: "text-rose-600 bg-rose-50", unavailable: true };
    }

    const summary = summarizeBatchAvailability(selectedMed);
    if (summary.usableQuantity <= 0 && summary.expiredQuantity > 0) {
      return { status: dTrans.expiredBlocked, color: "text-rose-700 bg-rose-50 border-rose-200", unavailable: true };
    }
    if (summary.usableQuantity <= 0) {
      return { status: dTrans.outOfStock, color: "text-rose-600 bg-rose-50", unavailable: true };
    }
    if (summary.usableQuantity <= 5) {
      return { status: dTrans.lowStock(summary.usableQuantity), color: "text-amber-600 bg-amber-50", unavailable: false };
    }
    return { status: dTrans.inStockMain(summary.usableQuantity), color: "text-emerald-600 bg-emerald-50", unavailable: false };
  };

  // Project real El Tarf latitude/longitude onto fallback vector map (lat 36.68..36.93, lng 7.75..8.52)
  const getSimCoords = (pharm: Pharmacy, idx: number) => {
    const lat = Number(pharm.lat);
    const lng = Number(pharm.lng);
    if (Number.isFinite(lat) && Number.isFinite(lng) && lat > 30 && lng > 0) {
      const minLat = 36.66;
      const maxLat = 36.94;
      const minLng = 7.75;
      const maxLng = 8.55;
      const rawX = ((lng - minLng) / (maxLng - minLng)) * 76 + 12;
      const rawY = (1 - (lat - minLat) / (maxLat - minLat)) * 68 + 16;
      return {
        x: Math.max(12, Math.min(88, rawX)),
        y: Math.max(16, Math.min(84, rawY)),
      };
    }
    return {
      x: 20 + ((idx * 23) % 65),
      y: 25 + ((idx * 19) % 55),
    };
  };

  const getDistanceLabel = (pharm: Pharmacy) => {
    const origin = userCoords || defaultCenter;
    const pLat = Number.isFinite(Number(pharm.lat)) ? Number(pharm.lat) : defaultCenter.lat;
    const pLng = Number.isFinite(Number(pharm.lng)) ? Number(pharm.lng) : defaultCenter.lng;
    const km = haversineKm(origin.lat, origin.lng, pLat, pLng);
    const originNote = userCoords ? dTrans.fromUser : dTrans.fromCenter;
    if (km < 0.2) return `${dTrans.nearYou} ${originNote}`;
    return `${km.toFixed(1)} ${dTrans.kmUnit} ${originNote}`;
  };

  // Centering focus logic
  const defaultCenter = { lat: 36.7686, lng: 8.3134 }; // El Tarf Province center coord
  const safeLat = currentPharmacyDetail && Number.isFinite(Number(currentPharmacyDetail.lat)) ? Number(currentPharmacyDetail.lat) : defaultCenter.lat;
  const safeLng = currentPharmacyDetail && Number.isFinite(Number(currentPharmacyDetail.lng)) ? Number(currentPharmacyDetail.lng) : defaultCenter.lng;
  const focusCenter = currentPharmacyDetail
    ? { lat: safeLat, lng: safeLng }
    : defaultCenter;

  return (
    <div id="medical-map-master-layout" className="grid grid-cols-1 lg:grid-cols-12 gap-6 bg-white rounded-3xl border border-slate-100 overflow-hidden shadow-sm p-4">
      
      {/* Dynamic Map Body Panel */}
      <div className="lg:col-span-8 space-y-4 flex flex-col justify-between">
        
        {/* Multipurpose Search Bar */}
        <div className="relative flex flex-col sm:flex-row gap-2 z-20">
          <div className="relative flex-1">
            <Search className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-emerald-600" />
            <input
              type="text"
              placeholder={hasValidKey ? dTrans.searchPlaceholderGoogle : dTrans.searchPlaceholder}
              value={mapSearch}
              onChange={(e) => setMapSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 font-sans text-slate-800"
            />
          </div>
          <button
            type="button"
            onClick={handleLocateUser}
            disabled={locatingGps}
            className={`text-[11px] px-3.5 py-2 rounded-xl font-bold border flex items-center justify-center gap-1.5 cursor-pointer transition-all shrink-0 ${
              userCoords
                ? "bg-emerald-600 text-white border-emerald-600"
                : "bg-white text-emerald-700 border-emerald-200 hover:bg-emerald-50"
            }`}
          >
            <LocateFixed className={`w-3.5 h-3.5 ${locatingGps ? "animate-spin" : ""}`} />
            <span>{locatingGps ? dTrans.locating : dTrans.locateMe}</span>
          </button>
          {hasValidKey && mapSearch.length > 0 && (
            <div className="text-[10px] bg-emerald-50 text-emerald-800 border border-emerald-100 flex items-center px-3.5 py-1.5 rounded-xl font-bold animate-pulse">
              <span>{isSearchingGoogle ? dTrans.searching : dTrans.searchInGoogle}</span>
            </div>
          )}
        </div>

        {/* Outer Map Frame */}
        <div className="relative h-[380px] lg:h-[450px] bg-slate-100 rounded-2xl overflow-hidden border border-slate-200">
          {hasValidKey ? (
            <APIProvider apiKey={API_KEY} version="weekly">
              <Map
                defaultCenter={defaultCenter}
                defaultZoom={11}
                mapId="DEMO_MAP_ID"
                style={{ width: "100%", height: "100%" }}
                internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
              >
                {/* Dynamically update mapping from Google Places API searches */}
                <GooglePlacesSearchEngine 
                  searchTerm={mapSearch}
                  onResultsFetched={setGooglePlaces}
                  setIsSearching={setIsSearchingGoogle}
                  language={language}
                />

                <MapController center={focusCenter} activeId={activePharmacyId} />

                {/* Render markers for filtered primary stock pharmacies */}
                {filteredLocalPharmacies.map((p) => {
                  const isActive = p.id === activePharmacyId;
                  const pLat = Number.isFinite(Number(p.lat)) ? Number(p.lat) : defaultCenter.lat;
                  const pLng = Number.isFinite(Number(p.lng)) ? Number(p.lng) : defaultCenter.lng;
                  return (
                    <AdvancedMarker
                      key={p.id}
                      position={{ lat: pLat, lng: pLng }}
                      onClick={() => setActivePharmacyId(p.id)}
                    >
                      <div>
                        <Pin 
                          background={isActive ? "#059669" : "#10b981"} 
                          borderColor="#fff" 
                          glyphColor="#fff"
                        />
                      </div>
                    </AdvancedMarker>
                  );
                })}

                {/* Render Google Places search markers */}
                {googlePlaces.map((p) => {
                  const isActive = p.id === activePharmacyId;
                  const pLat = Number.isFinite(Number(p.lat)) ? Number(p.lat) : defaultCenter.lat;
                  const pLng = Number.isFinite(Number(p.lng)) ? Number(p.lng) : defaultCenter.lng;
                  return (
                    <AdvancedMarker
                      key={p.id}
                      position={{ lat: pLat, lng: pLng }}
                      onClick={() => setActivePharmacyId(p.id)}
                    >
                      <div>
                        <Pin 
                          background={isActive ? "#2563eb" : "#3b82f6"} 
                          borderColor="#fff" 
                          glyphColor="#fff"
                        />
                      </div>
                    </AdvancedMarker>
                  );
                })}

                {/* InfoWindow for Selected Item on Google Map */}
                {currentPharmacyDetail && (
                  <InfoWindow
                    position={{ lat: safeLat, lng: safeLng }}
                    onCloseClick={() => setActivePharmacyId(null)}
                  >
                    <div className="p-1 px-2 text-slate-800 text-right font-sans flex flex-col items-stretch gap-1.5 max-w-[190px]" dir={language === "ar" ? "rtl" : "ltr"}>
                      <h4 className="font-bold text-xs text-emerald-800">{currentPharmacyDetail.name}</h4>
                      <p className="text-[10px] text-slate-500 mt-1">{currentPharmacyDetail.address}</p>
                      <p className="text-[9px] font-mono font-bold text-emerald-700 mt-0.5">{getAvailabilityStatus(currentPharmacyDetail.id).status}</p>
                      <a 
                        href={`https://www.google.com/maps/dir/?api=1&destination=${currentPharmacyDetail.lat},${currentPharmacyDetail.lng}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 text-[10px] inline-flex items-center gap-1.5 font-bold text-white bg-emerald-600 hover:bg-emerald-700 px-3 py-1.5 rounded-lg transition-all text-center justify-center cursor-pointer"
                      >
                        <Navigation className="w-3 h-3" />
                        <span>{dTrans.getDirections}</span>
                      </a>
                    </div>
                  </InfoWindow>
                )}
              </Map>
            </APIProvider>
          ) : (
            /* Mock Simulated Beautiful City Vector Map fallback when API key is missing */
            <div className="absolute inset-0 bg-slate-50 relative flex flex-col justify-between p-4 overflow-hidden select-none">
              {/* Dynamic Interactive Pan-and-Zoom simulation container */}
              <div
                className="absolute inset-0 pointer-events-none"
              >
                {/* Map grid lines simulation */}
                <div 
                  className="absolute inset-0 opacity-20 pointer-events-none" 
                  style={{
                    backgroundImage: "radial-gradient(#10b981 1px, transparent 1px)",
                    backgroundSize: "24px 24px"
                  }} 
                />
                <div className="absolute inset-x-8 top-16 bottom-16 border border-dashed border-slate-200 rounded-full animate-pulse pointer-events-none flex items-center justify-center">
                  <div className="w-[180px] h-[180px] border border-emerald-500/10 rounded-full" />
                </div>

                {/* Vector simulated roads */}
                <svg className="absolute inset-0 w-full h-full text-slate-200 pointer-events-none" stroke="currentColor" strokeWidth="6" fill="none">
                  <path d="M 0,100 L 800,400" />
                  <path d="M 200,0 L 200,500" strokeWidth="8" />
                  <path d="M 0,250 Q 400,100 800,250" strokeWidth="4" strokeDasharray="4 4" />
                  <path d="M 550,0 C 500,200 600,300 550,550" />
                </svg>

                {/* simulated markers of pharmacies */}
                {allAvailablePharmacies.map((pharm, idx) => {
                  const coords = getSimCoords(pharm, idx);
                  const isActive = pharm.id === activePharmacyId;
                  const isAvail = !getAvailabilityStatus(pharm.id).unavailable;

                  return (
                    <button
                      key={pharm.id}
                      onClick={() => {
                        setActivePharmacyId(pharm.id);
                        if (onSelectPharmacy) onSelectPharmacy(pharm);
                      }}
                      style={{ top: `${coords.y}%`, left: `${coords.x}%` }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 z-20 flex flex-col items-center group cursor-pointer pointer-events-auto"
                    >
                      <div className="opacity-0 group-hover:opacity-100 absolute bottom-full mb-1 bg-slate-900 text-white text-[10px] py-0.5 px-2 rounded-md shadow-lg pointer-events-none whitespace-nowrap transition-opacity">
                        {pharm.name}
                      </div>
                      <div 
                        className={`p-2 rounded-full border shadow-md transition-all ${
                          isActive 
                            ? "bg-emerald-600 border-white text-white z-40 scale-110" 
                            : isAvail
                              ? "bg-white border-emerald-300 text-emerald-600"
                              : "bg-white border-slate-300 text-slate-500"
                        }`}
                      >
                        <MapPin className="w-4 h-4" />
                      </div>
                      <span className="text-[9px] mt-1 font-bold bg-white/95 px-1.5 py-0.5 rounded-md shadow-xs outline-slate-100 text-slate-700 max-w-[90px] truncate">
                        {pharm.district || pharm.name.split(" ")[1] || pharm.name}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Map Top Status Strip */}
              <div className="relative z-10 flex justify-between items-center bg-white/95 backdrop-blur-md p-2 rounded-xl border border-slate-200 shadow-xs">
                <span className="text-[10.5px] font-bold text-slate-700 flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-ping" />
                  {dTrans.gpsMockActive}
                </span>
                {selectedMed && (
                  <div className="text-[9.5px] bg-emerald-600 font-bold text-white px-2.5 py-0.5 rounded-full">
                    {dTrans.locationOf} {selectedMed.name.split(" ")[0]}
                  </div>
                )}
              </div>

              {/* Compact Bottom Tip */}
              <div className="relative z-10 mx-auto max-w-[340px] bg-white/90 backdrop-blur-xs px-3.5 py-2 rounded-xl border border-slate-200/80 shadow-xs text-slate-700 text-[10px] flex items-center gap-2 pointer-events-auto">
                <Sparkles className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>{dTrans.gpsMockTip}</span>
              </div>
            </div>
          )}
        </div>

        {/* Legend strip */}
        <div className="bg-slate-50 border border-slate-100 rounded-2xl p-3 flex flex-wrap gap-4 items-center justify-between text-[11px] text-slate-600">
          <div className="flex flex-wrap gap-3">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block" /> 
              {dTrans.legendMain}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500 inline-block" /> 
              {dTrans.legendLow}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500 inline-block" /> 
              {dTrans.legendUnavailable}
            </span>
            {hasValidKey && (
              <span className="flex items-center gap-1">
                <span className="w-2.5 h-2.5 rounded-full bg-blue-500 inline-block" /> 
                {dTrans.legendGoogle}
              </span>
            )}
          </div>
          <span>{dTrans.clickToSelect}</span>
        </div>
      </div>

      {/* Selected Pharmacy Details Panel */}
      <div className="lg:col-span-4 p-4 flex flex-col justify-between border-t lg:border-t-0 lg:border-r border-slate-100">
        <div className="space-y-4">
          <h3 className="text-[10px] font-bold text-slate-400 uppercase tracking-widest">{dTrans.selectedPharmacy}</h3>
          
          {currentPharmacyDetail ? (
            <div className="space-y-4">
              <div className="flex justify-between items-start gap-2">
                <div className="space-y-1">
                  <h4 className="text-base font-black text-slate-800 border-r-4 border-emerald-500 pr-2 leading-tight">
                    {currentPharmacyDetail.name}
                  </h4>
                  {currentPharmacyDetail.district && (
                    <span className="inline-block text-[9px] bg-slate-100 text-slate-600 font-bold px-2 py-0.5 rounded-md">
                      {currentPharmacyDetail.isGooglePlace ? dTrans.googlePlaceLabel : currentPharmacyDetail.district}
                    </span>
                  )}
                  <p className="text-xs text-slate-500 leading-snug flex items-start gap-1">
                    <span>📍</span>
                    <span>{currentPharmacyDetail.address}</span>
                  </p>
                </div>
                
                {/* Toggle Favorite Action */}
                {onTogglePreferred && !currentPharmacyDetail.isGooglePlace && (
                  <button
                    type="button"
                    onClick={() => onTogglePreferred(currentPharmacyDetail.id)}
                    className={`p-2 rounded-xl border cursor-pointer shrink-0 transition-colors ${
                      preferredPharmacyIds.includes(currentPharmacyDetail.id)
                        ? "bg-rose-50 border-rose-100 text-rose-500 hover:bg-rose-100"
                        : "bg-slate-50 border-slate-200 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
                    }`}
                    title={preferredPharmacyIds.includes(currentPharmacyDetail.id) ? dTrans.preferredRemove : dTrans.preferredTip}
                  >
                    <Heart className={`w-4 h-4 ${preferredPharmacyIds.includes(currentPharmacyDetail.id) ? "fill-rose-500 text-rose-500" : ""}`} />
                  </button>
                )}
              </div>

              {/* Medicine availability status box */}
              {selectedMed && (
                <div className={`p-3 rounded-2xl border ${getAvailabilityStatus(currentPharmacyDetail.id).color}`}>
                  <div className="flex justify-between items-center text-[10px] font-bold">
                    <span>{dTrans.availabilityStatus}</span>
                    <span className="px-1.5 py-0.5 bg-white text-slate-700 rounded-md shadow-xs font-mono">
                      {selectedMed.isEmergency ? dTrans.emergency : dTrans.basic}
                    </span>
                  </div>
                  <p className="text-xs font-black mt-1 leading-snug">
                    {getAvailabilityStatus(currentPharmacyDetail.id).status}
                  </p>
                </div>
              )}

              {/* Address / Contact Strip */}
              <div className="space-y-2 text-xs text-slate-600 border-t border-slate-50 pt-2">
                <a
                  href={`tel:${currentPharmacyDetail.phone}`}
                  className="flex items-center gap-2 p-2 hover:bg-slate-50 rounded-xl transition-colors font-mono font-bold"
                >
                  <Phone className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{currentPharmacyDetail.phone}</span>
                </a>
                <div className="flex items-center gap-2 p-2">
                  <Clock className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span>
                    {currentPharmacyDetail.isGooglePlace
                      ? dTrans.regularHours
                      : `${currentPharmacyDetail.isOnDuty ? dTrans.openNow : dTrans.regularHours}${
                          currentPharmacyDetail.dutySchedule ? ` • ${currentPharmacyDetail.dutySchedule}` : ""
                        }`}
                  </span>
                </div>
                <div className="flex items-center gap-2 p-2 font-sans text-slate-500">
                  <Navigation className="w-3.5 h-3.5 text-emerald-600" />
                  <span>{dTrans.distance} {getDistanceLabel(currentPharmacyDetail)}</span>
                </div>
                {/* Active Dynamic Get Directions Navigation Button */}
                <a
                  href={`https://www.google.com/maps/dir/?api=1&destination=${currentPharmacyDetail.lat},${currentPharmacyDetail.lng}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center justify-center gap-2 p-3 bg-slate-50 hover:bg-emerald-100 text-emerald-700 font-bold border border-slate-200/60 hover:border-emerald-200 rounded-xl transition-all font-sans cursor-pointer active:scale-[0.98]"
                >
                  <Navigation className="w-4 h-4 text-emerald-600 animate-pulse" />
                  <span>{dTrans.getDirections}</span>
                </a>
              </div>

              {/* Partner drug information warning for Google Places */}
              {currentPharmacyDetail.isGooglePlace && (
                <div className="p-3 bg-blue-50/50 border border-blue-100 rounded-2xl space-y-1.5 text-slate-700">
                  <h5 className="font-bold text-[10.5px] leading-tight text-blue-900">{dTrans.googlePlaceLabel}</h5>
                  <p className="text-[10px] leading-relaxed text-slate-500">
                    {dTrans.partnerDesc}
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="bg-slate-50/50 rounded-2xl border border-dashed border-slate-200 p-8 text-center text-slate-400">
              <HelpCircle className="w-8 h-8 text-slate-300 mx-auto mb-2" />
              <p className="text-xs">{dTrans.selectPrompt}</p>
            </div>
          )}
        </div>

        {/* Dynamic Interactive Action Buttons depending on type */}
        {currentPharmacyDetail && (
          <div className="mt-6 pt-4 border-t border-slate-100">
            {currentPharmacyDetail.isGooglePlace ? (
              /* If selected pharmacy is a google place partner, offer telephone dial instad of direct DB lock counter */
              <a
                href={`tel:${currentPharmacyDetail.phone}`}
                className="w-full bg-blue-600 hover:bg-blue-700 text-white text-xs py-3 px-4 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-sm text-center"
              >
                <Phone className="w-4 h-4" />
                {dTrans.callPartner}
              </a>
            ) : (
              /* Database supported pharmacy booking */
              <div className="space-y-3">
                {selectedMed && !getAvailabilityStatus(currentPharmacyDetail.id).unavailable && (
                  <>
                    <p className="text-[10px] text-slate-400 font-medium leading-normal">
                      {dTrans.bookNotice}
                    </p>
                    <button
                      onClick={() => {
                        if (onSelectPharmacy) onSelectPharmacy(currentPharmacyDetail);
                      }}
                      className="w-full bg-emerald-600 hover:bg-emerald-700 text-white text-xs py-3 px-4 rounded-xl font-bold transition-all flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                    >
                      <CheckCircle className="w-4 h-4" />
                      {dTrans.confirmBooking}
                    </button>
                  </>
                )}
                {(!selectedMed || getAvailabilityStatus(currentPharmacyDetail.id).unavailable) && (
                  <button
                    onClick={() => {
                      if (onTogglePreferred) onTogglePreferred(currentPharmacyDetail.id);
                    }}
                    className={`w-full text-xs py-3 px-4 rounded-xl font-bold transition-all flex items-center justify-center gap-2 cursor-pointer border ${
                      preferredPharmacyIds.includes(currentPharmacyDetail.id)
                        ? "bg-rose-50 border-rose-200 text-rose-600"
                        : "bg-emerald-50 border-emerald-100 text-emerald-700 hover:bg-emerald-100/50"
                    }`}
                  >
                    ⭐ {preferredPharmacyIds.includes(currentPharmacyDetail.id) ? dTrans.preferredRemove : dTrans.setAsPreferred}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
