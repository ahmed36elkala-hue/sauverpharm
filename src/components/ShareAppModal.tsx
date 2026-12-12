import React, { useState } from "react";
import { Share2, Copy, Check, ExternalLink, QrCode, Globe, Smartphone, X, Send } from "lucide-react";

interface ShareAppModalProps {
  isOpen: boolean;
  onClose: () => void;
  language?: "ar" | "fr" | "en";
}

export const PUBLIC_APP_URL = "https://ais-pre-uumvzu2fwrtmxubjm56xe4-358967133641.europe-west3.run.app";

export default function ShareAppModal({ isOpen, onClose, language = "ar" }: ShareAppModalProps) {
  const [copied, setCopied] = useState(false);
  const [showQr, setShowQr] = useState(false);

  if (!isOpen) return null;

  const shareTitle = 
    language === "ar"
      ? "منصة SauverPharm الرقمية - الرابط العام للمستخدمين"
      : language === "fr"
      ? "Plateforme SauverPharm - Lien Public d'Accès"
      : "SauverPharm Platform - Public Access Link";

  const shareDescription = 
    language === "ar"
      ? "💊 منصة SauverPharm: النظام الرقمي الوطني لإدارة الصيدليات ومراقبة الصلاحية والبحث الفوري عن الأدوية وأقرب صيدلية."
      : language === "fr"
      ? "💊 Plateforme SauverPharm: Système national de gestion des pharmacies, contrôle des dates de péremption et recherche instantanée de médicaments."
      : "💊 SauverPharm Platform: National pharmacy management, expiration tracking, and emergency medication search.";

  const handleCopy = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(PUBLIC_APP_URL);
      } else {
        const textArea = document.createElement("textarea");
        textArea.value = PUBLIC_APP_URL;
        document.body.appendChild(textArea);
        textArea.select();
        document.execCommand("copy");
        document.body.removeChild(textArea);
      }
      setCopied(true);
      setTimeout(() => setCopied(false), 3000);
    } catch (err) {
      console.warn("Failed to copy link", err);
    }
  };

  const handleNativeShare = async () => {
    if (navigator.share) {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareDescription,
          url: PUBLIC_APP_URL,
        });
      } catch (err) {
        // User canceled or failed
      }
    } else {
      handleCopy();
    }
  };

  const whatsappUrl = `https://api.whatsapp.com/send?text=${encodeURIComponent(
    `${shareDescription}\n\n🔗 ${PUBLIC_APP_URL}`
  )}`;

  const qrImageUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
    PUBLIC_APP_URL
  )}&color=064e3b&bgcolor=ffffff`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in">
      <div 
        className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-emerald-100 overflow-hidden relative"
        dir={language === "ar" ? "rtl" : "ltr"}
      >
        {/* Top Gradient Banner */}
        <div className="h-2.5 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600 w-full" />

        {/* Modal Header */}
        <div className="p-6 pb-4 flex items-start justify-between border-b border-slate-100">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 flex items-center justify-center border border-emerald-200/60 shadow-xs">
              <Share2 className="w-6 h-6" />
            </div>
            <div>
              <h3 className="text-base font-black text-emerald-950 flex items-center gap-2">
                {language === "ar" ? "رابط المشاركة المتاح لجميع المستخدمين" : language === "fr" ? "Lien de Partage Public" : "Public Share Link"}
                <span className="text-[10px] bg-emerald-100 text-emerald-800 font-bold px-2 py-0.5 rounded-full">
                  {language === "ar" ? "مباشر ودائم" : "Public"}
                </span>
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {language === "ar" 
                  ? "يمكن لأي مستخدم (مريض، صيدلي، مواطن) الدخول واستخدام النظام فوراً عبر هذا الرابط"
                  : "Accessible à tous les utilisateurs (patients, pharmaciens, administrateurs) sans restriction."}
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-slate-400 hover:text-slate-600 hover:bg-slate-100 rounded-xl transition-colors cursor-pointer"
            aria-label="Close"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="p-6 space-y-5">
          {/* Main Link Box */}
          <div className="space-y-1.5">
            <label className="text-xs font-black text-slate-700 block">
              {language === "ar" ? "الرابط الرسمي المشترك للمنصة (Public URL):" : "URL Officielle Partagée :"}
            </label>
            <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-2xl p-2 pl-3">
              <Globe className="w-4 h-4 text-emerald-600 shrink-0" />
              <input
                type="text"
                readOnly
                value={PUBLIC_APP_URL}
                className="w-full bg-transparent text-xs font-mono font-bold text-slate-800 outline-none select-all"
                dir="ltr"
              />
              <button
                type="button"
                onClick={handleCopy}
                className={`px-3.5 py-2 rounded-xl text-xs font-black transition-all flex items-center gap-1.5 cursor-pointer shrink-0 select-none ${
                  copied
                    ? "bg-emerald-600 text-white shadow-xs"
                    : "bg-emerald-700 hover:bg-emerald-800 text-white"
                }`}
              >
                {copied ? (
                  <>
                    <Check className="w-4 h-4" />
                    <span>{language === "ar" ? "تم النسخ!" : "Copié !"}</span>
                  </>
                ) : (
                  <>
                    <Copy className="w-4 h-4" />
                    <span>{language === "ar" ? "نسخ الرابط" : "Copier"}</span>
                  </>
                )}
              </button>
            </div>
            {copied && (
              <p className="text-[11px] font-bold text-emerald-700 flex items-center gap-1 animate-fade-in pt-1">
                <Check className="w-3.5 h-3.5" />
                <span>{language === "ar" ? "تم نسخ الرابط بنجاح إلى الحافظة، يمكنك الآن لصقه ومشاركته في أي مكان!" : "Lien copié dans le presse-papiers !"}</span>
              </p>
            )}
          </div>

          {/* Share Action Buttons */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* WhatsApp */}
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-center gap-2 py-2.5 px-3 bg-emerald-500 hover:bg-emerald-600 text-white rounded-xl text-xs font-black transition-all shadow-xs cursor-pointer select-none"
            >
              <Send className="w-4 h-4" />
              <span>{language === "ar" ? "واتساب (WhatsApp)" : "WhatsApp"}</span>
            </a>

            {/* Native Share */}
            <button
              type="button"
              onClick={handleNativeShare}
              className="flex items-center justify-center gap-2 py-2.5 px-3 bg-teal-600 hover:bg-teal-700 text-white rounded-xl text-xs font-black transition-all shadow-xs cursor-pointer select-none"
            >
              <Smartphone className="w-4 h-4" />
              <span>{language === "ar" ? "مشاركة الهاتف" : "Partager"}</span>
            </button>

            {/* QR Code toggle */}
            <button
              type="button"
              onClick={() => setShowQr(!showQr)}
              className="flex items-center justify-center gap-2 py-2.5 px-3 bg-slate-100 hover:bg-slate-200 text-slate-800 rounded-xl text-xs font-black transition-all border border-slate-200 cursor-pointer select-none"
            >
              <QrCode className="w-4 h-4 text-emerald-700" />
              <span>{showQr ? (language === "ar" ? "إخفاء QR" : "Masquer QR") : (language === "ar" ? "رمز QR للمسح" : "Code QR")}</span>
            </button>
          </div>

          {/* QR Code section */}
          {showQr && (
            <div className="p-4 bg-emerald-50/60 rounded-2xl border border-emerald-100 flex flex-col items-center justify-center text-center space-y-2 animate-fade-in">
              <div className="bg-white p-3 rounded-2xl shadow-sm border border-emerald-200/70 inline-block">
                <img
                  src={qrImageUrl}
                  alt="SauverPharm QR Code"
                  className="w-48 h-48 rounded-lg"
                  loading="lazy"
                />
              </div>
              <p className="text-[11px] font-bold text-emerald-900">
                {language === "ar" 
                  ? "امسح الرمز بكاميرا أي هاتف للدخول الفوري إلى المنصة" 
                  : "Scannez avec un appareil photo pour ouvrir la plateforme."}
              </p>
            </div>
          )}

          {/* Security & Access Notice */}
          <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-[11px] text-slate-600 leading-relaxed space-y-1">
            <div className="flex items-center gap-1.5 font-black text-emerald-950">
              <span className="w-2 h-2 rounded-full bg-emerald-500" />
              <span>{language === "ar" ? "معلومات إتاحة الرابط للعموم:" : "Informations d'accès public :"}</span>
            </div>
            <ul className="list-disc list-inside space-y-0.5 text-[10.5px] text-slate-600 pr-1">
              <li>{language === "ar" ? "الرابط مُستضاف عبر خوادم Google Cloud الموثوقة ومتاح على مدار الساعة." : "Hébergé en ligne en haute disponibilité."}</li>
              <li>{language === "ar" ? "يدعم الاستخدام المباشر من متصفح الهواتف الذكية والحواسيب بدون الحاجة لتثبيت برامج إضافية." : "Compatible tous navigateurs mobiles et desktop."}</li>
              <li>{language === "ar" ? "متاح لجميع ولايات الوطن ولأي مستخدم داخل أو خارج الجزائر." : "Accessible publiquement partout."}</li>
            </ul>
          </div>
        </div>

        {/* Footer */}
        <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
          <a
            href={PUBLIC_APP_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="text-xs font-black text-emerald-700 hover:text-emerald-800 flex items-center gap-1 hover:underline"
          >
            <span>{language === "ar" ? "فتح الرابط في نافذة جديدة" : "Ouvrir dans un nouvel onglet"}</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 text-xs font-black rounded-xl cursor-pointer transition-colors"
          >
            {language === "ar" ? "إغلاق" : "Fermer"}
          </button>
        </div>
      </div>
    </div>
  );
}
