import React, { useState, useEffect, useRef } from "react";
import { 
  Camera, Upload, QrCode, X, Check, AlertTriangle, 
  Search, Image as ImageIcon, RefreshCw, AlertCircle, Info
} from "lucide-react";
import jsQR from "jsqr";
import { Medicine } from "../types";
import { summarizeBatchAvailability } from "../services/medicineDomain";

interface QrCodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onScanSuccess: (barcode: string) => void;
  medicines: Medicine[];
  language?: "ar" | "fr" | "en";
}

export default function QrCodeScannerModal({
  isOpen,
  onClose,
  onScanSuccess,
  medicines,
  language = "ar"
}: QrCodeScannerModalProps) {
  const [activeTab, setActiveTab] = useState<"camera" | "upload" | "simulate">("camera");
  const [cameraState, setCameraState] = useState<"idle" | "loading" | "scanning" | "error" | "denied">("idle");
  const [scanResult, setScanResult] = useState<{ barcode: string; medicine: Medicine | null } | null>(null);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [isCwdLoading, setIsCwdLoading] = useState(false);

  // Video and Canvas refs for live scanning
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const animationFrameId = useRef<number | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const isScanningRef = useRef(false);

  // Local translations
  const allTranslations = {
    ar: {
      modalTitle: "مسح رمز الاستجابة السريعة والباركود الذكي 📷",
      tabCamera: "كاميرا البث المباشر",
      tabUpload: "تحميل صورة الرمز",
      tabSimulate: "محاكي الأكواد التجريبية",
      cameraLoading: "جاري تشغيل عدسة الكاميرا...",
      cameraNoPerm: "يرجى منح صلاحية استخدام الكاميرا لمسح الرموز.",
      cameraHint: "ضع الرمز (QR Code / Barcode) داخل الإطار المضيء ليتم رصده تلقائياً.",
      uploadHint: "اسحب صورة الرمز هنا أو انقر لاختيار ملف من جهازك",
      uploadSuccess: "تم مسح وقراءة الرمز بنجاح!",
      uploadFail: "فشل رصد رمز QR صالح في هذه الصورة. يرجى التأكد من جودة الصورة وتجربة كود آخر.",
      simHint: "هذه الرموز تطابق قاعدة بيانات أدوية الصيدلية الحالية. يمكنك مسحها بكاميرا هاتفك أو النقر على 'محاكاة المسح' لفحص التفاصيل فورياً:",
      scanSuccessTitle: "تم التعرف بنجاح على الدواء!",
      selectViewMed: "عرض التفاصيل وطلب الحجز 📋",
      notInDatabase: "الرمز المعني غير ملحق حالياً بقاعدة البيانات الصيدلانية لمخزن SauverPharm.",
      barcodeLabel: "الرمز الشريطي:",
      medName: "اسم الدواء:",
      price: "السعر:",
      qty: "المخزون المتوفر:",
      exp: "تاريخ انتهاء الصلاحية:",
      errCameraInit: "فشل تهيئة الكاميرا. تأكد من توفر كاميرا وتفعيل رخصتها في المتصفح.",
      close: "إغلاق",
      simulationAction: "⚡ محاكاة المسح",
      reScan: "مسح رمز جديد",
      manualSearch: "أدخل الباركود يدوياً:",
      emergencyBadge: "🚨 استعجالي",
      unitsLabel: "علب",
      notReferenced: "رقم الدواء غير مسجل",
      deniedTitle: "صلاحية كاميرا الويب محجوبة",
      deniedDesc: "مستعرض الويب يمنع تشغيل الكاميرا داخل الإطار الآمن. يرجى تفعيلها من إعدادات المتصفح، أو اختر طريقة بديلة سريعة:",
      uploadAlt: "تحميل صورة الرمز 📤",
      simAlt: "محاكاة الرمز من المخزن ⚡",
      retryPerm: "إعادة محاولة طلب الإذن",
      camErrTitle: "تعذر تشغيل كاميرا البث المباشر",
      camErrDesc: "المتصفح يفتقر للعتاد أو الكاميرا مستخدمة في تطبيق آخر. يرجى الاستعانة بخيارات المسح اليدوي أو تحميل صور الباركود:",
      refreshFeed: "تحديث تدفق الكاميرا",
      decodingImg: "جاري قراءة الصورة وتفكيك الأكواد...",
      stockWord: "المخزون",
      submitBtn: "تفحّص"
    },
    fr: {
      modalTitle: "Scanner QR Code & Code-Barres Intuitif 📷",
      tabCamera: "Scanner par caméra",
      tabUpload: "Déposer une image",
      tabSimulate: "Générateur / Simulateur",
      cameraLoading: "Initialisation du flux de la caméra...",
      cameraNoPerm: "Veuillez autoriser l'accès à la caméra pour scanner les codes.",
      cameraHint: "Placez le code (QR Code / Code-barres) au centre du cadre lumineux pour le scanner.",
      uploadHint: "Glissez-déposez l'image contenant le QR code ici, ou cliquez pour parcourir vos fichiers.",
      uploadSuccess: "Code lu avec succès !",
      uploadFail: "Aucun QR code valide détecté dans cette image. Assurez-vous qu'elle soit claire.",
      simHint: "Ces codes correspondent à la base de données actuelle de la pharmacie. Scannez-les avec votre smartphone ou cliquez sur 'Simuler' pour tester l'identification instantanée :",
      scanSuccessTitle: "Médicament identifié avec succès !",
      selectViewMed: "Consulter la fiche et réserver 📋",
      notInDatabase: "Ce code-barres n'est rattaché à aucun médicament de la base SauverPharm.",
      barcodeLabel: "Code-barres :",
      medName: "Médicament :",
      price: "Prix :",
      qty: "Quantité en stock :",
      exp: "Date d'expiration :",
      errCameraInit: "Impossible d'accéder à la caméra. Veuillez vérifier vos autorisations système.",
      close: "Fermer",
      simulationAction: "⚡ Simuler le scan",
      reScan: "Scanner à nouveau",
      manualSearch: "Saisir code-barres manuellement :",
      emergencyBadge: "🚨 Urgence",
      unitsLabel: "unités",
      notReferenced: "Code non référencé",
      deniedTitle: "Accès à la caméra refusé",
      deniedDesc: "L'autorisation d'accès à la caméra a été bloquée. Veuillez utiliser les alternatives rapides ci-dessous :",
      uploadAlt: "Déposer une image 📤",
      simAlt: "Simuler le code ⚡",
      retryPerm: "Réessayer d'accéder à la caméra",
      camErrTitle: "Impossible d'ouvrir la caméra",
      camErrDesc: "La caméra est indisponible ou utilisée par un autre processus. Veuillez utiliser l'un des modes alternatifs :",
      refreshFeed: "Rafraîchir le flux",
      decodingImg: "Analyse de l'image et décodage en cours...",
      stockWord: "Stock",
      submitBtn: "Vérifier"
    },
    en: {
      modalTitle: "Smart QR Code & Barcode Scanner 📷",
      tabCamera: "Live Camera",
      tabUpload: "Upload Image",
      tabSimulate: "Code Simulator",
      cameraLoading: "Starting camera stream...",
      cameraNoPerm: "Please allow camera access to scan medicine codes.",
      cameraHint: "Place the QR Code or Barcode inside the illuminated frame for automatic detection.",
      uploadHint: "Drag and drop a QR code image here, or click to select from your device.",
      uploadSuccess: "Code scanned successfully!",
      uploadFail: "No valid QR code found in this image. Please try a clearer image.",
      simHint: "These codes match the current pharmacy database. Scan them with your phone or click 'Simulate Scan' to test instant recognition:",
      scanSuccessTitle: "Medicine Identified Successfully!",
      selectViewMed: "View Details & Select 📋",
      notInDatabase: "This barcode is not currently registered in the SauverPharm inventory database.",
      barcodeLabel: "Barcode:",
      medName: "Medicine:",
      price: "Price:",
      qty: "Available Stock:",
      exp: "Expiration Date:",
      errCameraInit: "Failed to initialize camera. Check browser permissions or connected hardware.",
      close: "Close",
      simulationAction: "⚡ Simulate Scan",
      reScan: "Scan Again",
      manualSearch: "Enter barcode manually:",
      emergencyBadge: "🚨 Emergency",
      unitsLabel: "units",
      notReferenced: "Unregistered Code",
      deniedTitle: "Camera Permission Blocked",
      deniedDesc: "Camera access was denied or blocked by the browser. Use one of the quick alternatives below:",
      uploadAlt: "Upload Code Image 📤",
      simAlt: "Simulate From Stock ⚡",
      retryPerm: "Retry Camera Permission",
      camErrTitle: "Unable to Start Live Camera",
      camErrDesc: "No camera hardware was detected or it is busy in another app. Try uploading an image or using the simulator:",
      refreshFeed: "Refresh Camera Feed",
      decodingImg: "Decoding image and reading barcode...",
      stockWord: "Stock",
      submitBtn: "Check"
    }
  };
  const t = allTranslations[language] || allTranslations.ar;

  // Sound feedback synthesizer after successful scan
  const playScannedBeep = () => {
    try {
      const context = new (window.AudioContext || (window as any).webkitAudioContext)();
      const oscillator = context.createOscillator();
      const gainNode = context.createGain();
      oscillator.connect(gainNode);
      gainNode.connect(context.destination);
      oscillator.type = "sine";
      oscillator.frequency.setValueAtTime(880, context.currentTime); // A5 high pleasant pitch
      gainNode.gain.setValueAtTime(0.001, context.currentTime);
      gainNode.gain.exponentialRampToValueAtTime(0.35, context.currentTime + 0.05);
      gainNode.gain.exponentialRampToValueAtTime(0.001, context.currentTime + 0.2);
      oscillator.onended = () => {
        context.close().catch(() => {});
      };
      oscillator.start();
      oscillator.stop(context.currentTime + 0.2);
    } catch (err) {
      console.warn("Audio Context beep failed", err);
    }
  };

  // Stop camera helper
  const stopCamera = () => {
    isScanningRef.current = false;
    if (animationFrameId.current) {
      cancelAnimationFrame(animationFrameId.current);
      animationFrameId.current = null;
    }
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }
    setCameraState("idle");
  };

  // Start video stream for camera tab
  const startCamera = async () => {
    stopCamera();
    setCameraState("loading");
    setCameraError(null);

    try {
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error("navigator.mediaDevices or getUserMedia unavailable");
      }

      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "environment" } // Rear camera preferred on mobile
      });

      mediaStreamRef.current = stream;
      
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.setAttribute("playsinline", "true"); // critical for iOS
        try {
          await videoRef.current.play();
        } catch {
          // Ignore AbortError if modal closed or tab switched mid-play
        }
        isScanningRef.current = true;
        setCameraState("scanning");
        
        // Start decoding loop
        animationFrameId.current = requestAnimationFrame(scanTick);
      }
    } catch (err: any) {
      console.warn("Camera access error:", err);
      const errMsg = String(err?.message || "").toLowerCase();
      const errName = String(err?.name || "").toLowerCase();
      if (
        errName === "notallowederror" || 
        errName === "permissiondeniederror" || 
        errMsg.includes("permission denied") || 
        errMsg.includes("not allowed") ||
        errMsg.includes("denied")
      ) {
        setCameraState("denied");
      } else {
        setCameraState("error");
        setCameraError(`${t.errCameraInit} (${err?.message || err})`);
      }
    }
  };

  // Frame tick processor
  const scanTick = () => {
    if (!videoRef.current || !isScanningRef.current) return;

    if (videoRef.current.readyState === videoRef.current.HAVE_ENOUGH_DATA) {
      const canvas = canvasRef.current;
      if (canvas) {
        const context = canvas.getContext("2d");
        if (context) {
          canvas.width = videoRef.current.videoWidth;
          canvas.height = videoRef.current.videoHeight;
          context.drawImage(videoRef.current, 0, 0, canvas.width, canvas.height);

          const imageData = context.getImageData(0, 0, canvas.width, canvas.height);
          const code = jsQR(imageData.data, imageData.width, imageData.height, {
            inversionAttempts: "dontInvert"
          });

          if (code && code.data) {
            handleCodeDiscovered(code.data.trim());
            return; // stop scanning once code found
          }
        }
      }
    }

    // Keep scanning
    animationFrameId.current = requestAnimationFrame(scanTick);
  };

  // Handles code discovery (Beep, resolve medicine, show result card)
  const handleCodeDiscovered = (scannedValue: string) => {
    playScannedBeep();
    stopCamera();

    // Match code to the medicine list
    const foundMed = medicines.find(
      m => m.barcode === scannedValue || m.id === scannedValue
    ) || null;

    setScanResult({
      barcode: scannedValue,
      medicine: foundMed
    });
  };

  // Manage camera stream and modal state in a single clean lifecycle effect
  useEffect(() => {
    if (!isOpen) {
      stopCamera();
      setScanResult(null);
      setUploadError(null);
      setCameraError(null);
      setActiveTab("camera");
      return;
    }

    if (activeTab === "camera" && !scanResult) {
      startCamera();
    } else {
      stopCamera();
    }

    return () => stopCamera();
  }, [isOpen, activeTab]);

  // Handle file upload processing
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadError(null);
    setIsCwdLoading(true);

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext("2d");
        
        if (ctx) {
          ctx.drawImage(img, 0, 0);
          try {
            const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
            const code = jsQR(imgData.data, imgData.width, imgData.height);
            setIsCwdLoading(false);

            if (code && code.data) {
              handleCodeDiscovered(code.data.trim());
            } else {
              setUploadError(t.uploadFail);
            }
          } catch (err) {
            console.warn("Image decode failed:", err);
            setIsCwdLoading(false);
            setUploadError(t.uploadFail);
          }
        } else {
          setIsCwdLoading(false);
          setUploadError(t.uploadFail);
        }
      };
      img.onerror = () => {
        setIsCwdLoading(false);
        setUploadError(t.uploadFail);
      };
      img.src = event.target?.result as string;
    };
    reader.readAsDataURL(file);
  };

  // Handle click manual inputs
  const [manualCode, setManualCode] = useState("");
  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualCode.trim()) {
      handleCodeDiscovered(manualCode.trim());
      setManualCode("");
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/80 backdrop-blur-md overflow-y-auto">
      <div className="bg-slate-950 border border-slate-800 rounded-3xl w-full max-w-2xl overflow-hidden shadow-2xl relative flex flex-col my-8">
        
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-800 flex items-center justify-between" dir={language === "ar" ? "rtl" : "ltr"}>
          <div className="flex items-center gap-3">
            <span className="p-2.5 bg-emerald-950 text-emerald-400 rounded-xl">
              <QrCode className="w-5 h-5" />
            </span>
            <h2 className="font-extrabold text-sm md:text-base text-white tracking-tight">{t.modalTitle}</h2>
          </div>
          <button 
            type="button" 
            onClick={onClose}
            className="p-1 px-3 bg-slate-900 hover:bg-slate-800 rounded-xl text-slate-400 hover:text-white transition-colors text-xs font-bold leading-6 flex items-center gap-1.5 cursor-pointer text-center"
          >
            <span>{t.close}</span>
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Modal Tabs */}
        <div className="px-5 pt-3 bg-slate-950/70 border-b border-slate-900 flex gap-2" dir={language === "ar" ? "rtl" : "ltr"}>
          <button
            onClick={() => setActiveTab("camera")}
            className={`px-4 py-2 text-xs font-extrabold rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 border-b-2 ${
              activeTab === "camera" 
                ? "border-emerald-500 text-emerald-400 bg-slate-900/50" 
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <Camera className="w-3.5 h-3.5" />
            {t.tabCamera}
          </button>
          
          <button
            onClick={() => setActiveTab("upload")}
            className={`px-4 py-2 text-xs font-extrabold rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 border-b-2 ${
              activeTab === "upload" 
                ? "border-emerald-500 text-emerald-400 bg-slate-900/50" 
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            {t.tabUpload}
          </button>

          <button
            onClick={() => setActiveTab("simulate")}
            className={`px-4 py-2 text-xs font-extrabold rounded-t-xl transition-all cursor-pointer flex items-center gap-1.5 border-b-2 ${
              activeTab === "simulate" 
                ? "border-emerald-500 text-emerald-400 bg-slate-900/50" 
                : "border-transparent text-slate-400 hover:text-slate-200"
            }`}
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t.tabSimulate}
          </button>
        </div>

        {/* Modal Main Core Body Area */}
        <div className="p-6 flex-1 max-h-[60vh] overflow-y-auto space-y-5" dir={language === "ar" ? "rtl" : "ltr"}>
          
          {/* SUCCESS SCAN SCREEN */}
          {scanResult ? (
            <div className="space-y-4 animate-in fade-in zoom-in duration-200">
              <div className="p-4 bg-emerald-950/30 border border-emerald-900 text-emerald-300 rounded-2xl flex items-center gap-3">
                <div className="p-2 bg-emerald-500/20 text-emerald-400 rounded-xl">
                  <Check className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-extrabold text-[13px]">{t.scanSuccessTitle}</h4>
                  <p className="text-xs opacity-90">{t.barcodeLabel} <strong className="font-mono bg-slate-900 text-emerald-400 px-2 py-0.5 rounded ml-1 text-[11px]">{scanResult.barcode}</strong></p>
                </div>
              </div>

              {scanResult.medicine ? (
                /* MATCH FOUND REAL PATIENT MEDICINE CARD */
                <div className="bg-slate-900/80 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-inner">
                  <div className="flex flex-col sm:flex-row justify-between items-start gap-4">
                    <div className="space-y-2 text-right w-full sm:flex-1">
                      <div className="flex items-center gap-2">
                        <span className={`text-[10px] uppercase font-bold px-2.5 py-1 rounded-full ${
                          scanResult.medicine.category === "emergency" ? "bg-red-500/20 text-red-400" :
                          scanResult.medicine.category === "chronic" ? "bg-amber-500/20 text-amber-400" :
                          scanResult.medicine.category === "antibiotic" ? "bg-indigo-500/20 text-indigo-400" : "bg-teal-500/20 text-teal-400"
                        }`}>
                          {scanResult.medicine.category}
                        </span>
                        {scanResult.medicine.isEmergency && (
                          <span className="text-[10px] bg-rose-600/30 text-rose-300 animate-pulse font-extrabold px-2.5 py-1 rounded-full">
                            {t.emergencyBadge}
                          </span>
                        )}
                      </div>
                      <h3 className="text-lg font-black text-white">{scanResult.medicine.name}</h3>
                      <p className="text-xs text-slate-400">{t.barcodeLabel} <span className="font-mono text-slate-200">{scanResult.medicine.barcode}</span></p>
                    </div>
                    {scanResult.medicine.imageUrl ? (
                      <img 
                        src={scanResult.medicine.imageUrl} 
                        alt={scanResult.medicine.name} 
                        className="w-20 h-20 object-cover bg-slate-800 rounded-xl border border-slate-700 mx-auto sm:mx-0 shrink-0"
                        referrerPolicy="no-referrer"
                      />
                    ) : (
                      <div className="w-20 h-20 bg-slate-800 rounded-xl border border-slate-700 flex items-center justify-center text-slate-500 mx-auto sm:mx-0 shrink-0">
                        <ImageIcon className="w-8 h-8" />
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-3 pt-3 border-t border-slate-800">
                    <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-900 text-right">
                      <span className="text-[10.5px] text-slate-400 block">{t.price}</span>
                      <strong className="text-sm font-sans text-teal-400">{(Number(scanResult.medicine.price) || 0).toFixed(2)} DZD</strong>
                    </div>
                    
                    <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-900 text-right">
                      <span className="text-[10.5px] text-slate-400 block">{t.qty}</span>
                      {(() => {
                        const batch = summarizeBatchAvailability(scanResult.medicine);
                        return (
                          <strong className={`text-sm ${batch.usableQuantity <= 0 ? "text-rose-500" : "text-emerald-400"}`}>
                            {batch.usableQuantity} {t.unitsLabel}
                          </strong>
                        );
                      })()}
                    </div>

                    <div className="bg-slate-950 p-2.5 rounded-xl border border-slate-900 text-right col-span-2">
                      <span className="text-[10.5px] text-slate-400 block">{t.exp}</span>
                      {(() => {
                        const batch = summarizeBatchAvailability(scanResult.medicine);
                        const dispDate = batch.nearestActiveExpiryDate || scanResult.medicine.expiryDate;
                        const isNearOrExpired = batch.expiredQuantity > 0 || (batch.daysUntilExpiry !== null && batch.daysUntilExpiry <= 30);
                        return (
                          <strong className={`text-xs ${isNearOrExpired ? "text-rose-500 animate-pulse font-extrabold" : "text-slate-200"}`}>
                            {dispDate}
                          </strong>
                        );
                      })()}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      if (scanResult.medicine) {
                        onScanSuccess(scanResult.medicine.barcode);
                        onClose();
                      }
                    }}
                    className="w-full py-3 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-black text-xs rounded-xl transition-all shadow-md select-none transform hover:scale-[1.01] active:scale-[0.99] block text-center cursor-pointer"
                  >
                    {t.selectViewMed}
                  </button>
                </div>
              ) : (
                /* CODE READ SUCCESSFULLY BUT ITEM NOT IN SYSTEM */
                <div className="bg-slate-900 border border-slate-800 rounded-2xl p-5 space-y-4 shadow-sm">
                  <div className="flex items-start gap-3 text-amber-400">
                    <AlertTriangle className="w-5 h-5 shrink-0 mt-0.5" />
                    <div>
                      <h4 className="font-extrabold text-xs">{t.notReferenced}</h4>
                      <p className="text-xs text-slate-400 leading-relaxed mt-1">{t.notInDatabase}</p>
                    </div>
                  </div>
                  <div className="bg-slate-950 p-3.5 rounded-xl border border-slate-800 font-mono text-center text-xs text-amber-500">
                    {scanResult.barcode}
                  </div>
                </div>
              )}

              <div className="flex gap-2 justify-end pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setScanResult(null);
                    if (activeTab === "camera") startCamera();
                  }}
                  className="px-4 py-2 text-xs font-bold text-teal-300 hover:text-white bg-slate-800 hover:bg-slate-700 transition-colors rounded-xl flex items-center gap-1.5 cursor-pointer text-center"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  {t.reScan}
                </button>
              </div>
            </div>
          ) : (
            /* SCANNERS WORKFLOW BY TABS */
            <>
              {/* TAB 1: CAMERA LIVE STREAM WEBCAM */}
              {activeTab === "camera" && (
                <div className="space-y-4">
                  {cameraState === "loading" && (
                    <div className="h-64 bg-slate-900/40 rounded-2xl border border-slate-800 flex flex-col items-center justify-center space-y-3">
                      <RefreshCw className="w-8 h-8 text-emerald-500 animate-spin" />
                      <p className="text-xs text-slate-400">{t.cameraLoading}</p>
                    </div>
                  )}

                  {cameraState === "denied" && (
                    <div className="bg-rose-950/15 rounded-2xl border border-rose-900/40 p-6 text-center space-y-4 max-w-md mx-auto">
                      <div className="flex flex-col items-center space-y-2">
                        <AlertCircle className="w-9 h-9 text-rose-500" />
                        <h4 className="font-extrabold text-sm text-rose-300">{t.deniedTitle}</h4>
                        <p className="text-xs text-rose-100/75 leading-relaxed">{t.deniedDesc}</p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
                        <button
                          type="button"
                          onClick={() => setActiveTab("upload")}
                          className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-emerald-400 font-extrabold text-[11px] rounded-xl flex items-center justify-center gap-1.5 border border-emerald-900/60 transition-all cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {t.uploadAlt}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab("simulate")}
                          className="px-3.5 py-2 bg-slate-900 hover:bg-slate-800 text-teal-300 font-extrabold text-[11px] rounded-xl flex items-center justify-center gap-1.5 border border-teal-900/60 transition-all cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          {t.simAlt}
                        </button>
                      </div>

                      <div className="pt-2">
                        <button 
                          type="button"
                          onClick={startCamera} 
                          className="text-slate-400 hover:text-white underline text-[10px] font-bold cursor-pointer"
                        >
                          {t.retryPerm}
                        </button>
                      </div>
                    </div>
                  )}

                  {cameraState === "error" && (
                    <div className="bg-slate-900/50 rounded-2xl border border-slate-800 p-6 text-center space-y-4 max-w-md mx-auto">
                      <div className="flex flex-col items-center space-y-2">
                        <AlertCircle className="w-9 h-9 text-orange-500 animate-pulse" />
                        <h4 className="font-extrabold text-sm text-slate-300">{t.camErrTitle}</h4>
                        <p className="text-xs text-slate-400 leading-relaxed font-sans text-center">
                          {cameraError || t.camErrDesc}
                        </p>
                      </div>

                      <div className="flex flex-col sm:flex-row gap-2 justify-center pt-2">
                        <button
                          type="button"
                          onClick={() => setActiveTab("upload")}
                          className="px-3.5 py-2 bg-slate-950 hover:bg-slate-900 text-emerald-400 font-extrabold text-[11px] rounded-xl flex items-center justify-center gap-1.5 border border-emerald-950 transition-all cursor-pointer"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          {t.uploadAlt}
                        </button>
                        <button
                          type="button"
                          onClick={() => setActiveTab("simulate")}
                          className="px-3.5 py-2 bg-slate-950 hover:bg-slate-900 text-teal-300 font-extrabold text-[11px] rounded-xl flex items-center justify-center gap-1.5 border border-teal-950 transition-all cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" />
                          {t.simAlt}
                        </button>
                      </div>

                      <div className="pt-2">
                        <button 
                          type="button"
                          onClick={startCamera} 
                          className="text-slate-500 hover:text-slate-300 text-[10px] font-bold cursor-pointer"
                        >
                          {t.refreshFeed}
                        </button>
                      </div>
                    </div>
                  )}

                  {cameraState === "scanning" && (
                    <div className="relative rounded-2xl overflow-hidden border border-slate-800 shadow-2xl h-80 bg-slate-950 flex items-center justify-center group">
                      
                      {/* Hidden analyzing Canvas */}
                      <canvas ref={canvasRef} className="hidden" />

                      {/* Live Video Feed */}
                      <video 
                        ref={videoRef} 
                        className="w-full h-full object-cover rounded-2xl grayscale-30 border border-slate-800"
                        playsInline
                        muted
                      />

                      {/* Visual scanning green HUD lines */}
                      <div className="absolute inset-x-8 inset-y-8 border-2 border-emerald-500/20 rounded-xl pointer-events-none flex items-center justify-center">
                        
                        {/* 4 neon corner highlights */}
                        <div className="absolute top-0 left-0 w-5 h-5 border-t-4 border-l-4 border-emerald-400 rounded-tl pointer-events-none" />
                        <div className="absolute top-0 right-0 w-5 h-5 border-t-4 border-r-4 border-emerald-400 rounded-tr pointer-events-none" />
                        <div className="absolute bottom-0 left-0 w-5 h-5 border-b-4 border-l-4 border-emerald-400 rounded-bl pointer-events-none" />
                        <div className="absolute bottom-0 right-0 w-5 h-5 border-b-4 border-r-4 border-emerald-400 rounded-br pointer-events-none" />

                        {/* Scanning lasers horizontal loop animation */}
                        <div className="absolute w-full h-0.5 bg-emerald-500 shadow-[0_0_12px_rgba(16,185,129,0.8)] animate-bounce left-0 pointer-events-none" />
                      </div>

                      {/* Hint bubble in the camera top */}
                      <div className="absolute top-4 inset-x-4 flex justify-center">
                        <span className="bg-slate-900/90 backdrop-blur-md px-3 py-1.5 rounded-full text-[10px] sm:text-xs text-emerald-300 font-extrabold shadow-sm text-center">
                          {t.cameraHint}
                        </span>
                      </div>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 2: PICTURE FILE UPLOAD SCANE */}
              {activeTab === "upload" && (
                <div className="space-y-4">
                  <div className="relative border-2 border-dashed border-slate-800 hover:border-emerald-500 bg-slate-900/25 hover:bg-slate-900/40 rounded-2xl transition-all cursor-pointer p-8 text-center flex flex-col items-center justify-center group h-64">
                    <input 
                      type="file" 
                      accept="image/*" 
                      onChange={handleImageUpload}
                      className="absolute inset-0 w-full h-full opacity-0 cursor-pointer" 
                    />
                    
                    {isCwdLoading ? (
                      <div className="space-y-3">
                        <RefreshCw className="w-10 h-10 text-emerald-500 animate-spin mx-auto" />
                        <p className="text-xs text-slate-400">{t.decodingImg}</p>
                      </div>
                    ) : (
                      <div className="space-y-3">
                        <div className="p-3 bg-slate-900 text-teal-400 rounded-full w-14 h-14 flex items-center justify-center mx-auto transition-transform group-hover:scale-110">
                          <Upload className="w-6 h-6" />
                        </div>
                        <p className="text-xs text-slate-300 font-extrabold tracking-wide">{t.uploadHint}</p>
                        <p className="text-[10px] text-slate-500 font-medium">JPEG, PNG, WEBP, GIF</p>
                      </div>
                    )}
                  </div>

                  {uploadError && (
                    <div className="p-3 bg-rose-950/45 border border-rose-900/50 text-rose-300 rounded-xl text-xs flex items-start gap-2 leading-relaxed">
                      <AlertTriangle className="w-4 h-4 shrink-0 text-rose-400 mt-0.5" />
                      <p>{uploadError}</p>
                    </div>
                  )}
                </div>
              )}

              {/* TAB 3: SIMULATED/GENERATE HEALTH MEDICINES SHELF */}
              {activeTab === "simulate" && (
                <div className="space-y-4">
                  <div className="p-3.5 bg-slate-900 border border-slate-800 text-slate-400 rounded-xl text-xs flex items-start gap-2 leading-relaxed">
                    <Info className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                    <p>{t.simHint}</p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3" dir={language === "ar" ? "rtl" : "ltr"}>
                    {medicines.slice(0, 6).map((m) => (
                      <div 
                        key={m.id}
                        className="p-3.5 bg-slate-900/60 border border-slate-800 rounded-2xl flex items-center justify-between gap-2.5 hover:border-teal-500/50 transition-colors"
                      >
                        <div className="space-y-1 flex-1 min-w-0">
                          <h4 className="font-extrabold text-xs text-white truncate">{m.name}</h4>
                          <p className="text-[10px] font-mono text-slate-400 truncate">S/N: {m.barcode}</p>
                          <p className="text-[9px] text-teal-400 font-sans">
                            {(Number(m.price) || 0).toFixed(0)} DZD • {t.stockWord}: {summarizeBatchAvailability(m).usableQuantity}
                          </p>
                          
                          <button
                            type="button"
                            onClick={() => handleCodeDiscovered(m.barcode)}
                            className="bg-teal-950 hover:bg-emerald-900/80 text-teal-300 hover:text-white text-[9px] font-extrabold py-1 px-2.5 rounded-lg border border-teal-800/65 transition-all cursor-pointer mt-1"
                          >
                            {t.simulationAction}
                          </button>
                        </div>

                        {/* QR Code graphic generated automatically using stable HTTPS QR Server API */}
                        <div className="relative bg-white p-1 rounded-lg shrink-0 group shadow-lg">
                          <img 
                            src={`https://api.qrserver.com/v1/create-qr-code/?size=90x90&data=${encodeURIComponent(m.barcode)}`}
                            alt="QR"
                            className="w-18 h-18 object-contain"
                            referrerPolicy="no-referrer"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* MANUAL INTEGRATION AT BASE FOOTER */}
              <div className="pt-4 border-t border-slate-900">
                <form onSubmit={handleManualSubmit} className="flex gap-2">
                  <div className="relative flex-1">
                    <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      placeholder={t.manualSearch}
                      value={manualCode}
                      onChange={(e) => setManualCode(e.target.value)}
                      className="w-full pl-8 pr-3 py-1.5 bg-slate-900/65 border border-slate-800 rounded-xl text-xs focus:outline-hidden focus:border-emerald-500 font-mono text-white"
                    />
                  </div>
                  <button
                    type="submit"
                    className="p-1 px-3 bg-slate-800 hover:bg-slate-700 text-teal-300 text-xs font-bold rounded-xl transition-all cursor-pointer leading-7"
                  >
                    {t.submitBtn}
                  </button>
                </form>
              </div>
            </>
          )}

        </div>

      </div>
    </div>
  );
}
