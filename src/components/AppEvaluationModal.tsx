import React, { useState, useEffect } from "react";
import { Star, X, CheckCircle, AlertTriangle, Mail, Loader2, RefreshCw } from "lucide-react";
import { getApiUrl } from "../utils/api";
import { AppEvaluation } from "../types";

interface AppEvaluationModalProps {
  isOpen: boolean;
  onClose: () => void;
  language: "ar" | "fr" | "en";
}

interface EmailDeliveryStatus {
  sent: boolean;
  alreadySent?: boolean;
  status: "pending" | "sent" | "failed";
  to: string;
  messageId?: string | null;
  sentAt?: string | null;
  attempts?: number;
  error?: string | null;
}

const createSubmissionId = () =>
  `sub_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

const localTranslations = {
  ar: {
    modalTitle: "تقييم منصة SauverPharm 🇩🇿",
    subtitle: "رأيكم يساهم في الحد من الهدر الدوائي ويصل تلقائياً لبريد مالك المنصة",
    yourRating: "تقييمك الشخصي للمنصة:",
    addComment: "اكتب آرائك أو مقترحاتك لتحسين التطبيق:",
    commentPlaceholder: "مثال: التطبيق ممتاز وساهم كثيراً في تسهيل البحث عن الأدوية النادرة والتنبيهات المباشرة رائعة...",
    yourName: "الاسم الكريم:",
    namePlaceholder: "مثل: د. سليم السعيد",
    yourEmail: "البريد الإلكتروني (اختياري):",
    emailPlaceholder: "name@example.com",
    yourRole: "صفتك المهنية / المدنية:",
    roleConsumer: "مواطن / مريض",
    rolePharmacist: "صيدلاني ممارس",
    roleInspector: "مفتش وزارة الصحة / مديرية الصحة والسكان",
    submitBtn: "إرسال التقييم الآن 📤",
    submittingBtn: "جاري حفظ التقييم وإرسال البريد تلقائياً...",
    successMsg: "تم حفظ تقييمك في قاعدة البيانات وإرسال البريد الإلكتروني بنجاح!",
    partialFailureMsg: "تم حفظ تقييمك في قاعدة البيانات، لكن فشل إرسال البريد الإلكتروني التلقائي.",
    closeBtn: "إغلاق",
    recentReviews: "أحدث التقييمات المسجلة:"
  },
  fr: {
    modalTitle: "Évaluation de SauverPharm 🇩🇿",
    subtitle: "Votre avis est enregistré et envoyé automatiquement au propriétaire",
    yourRating: "Votre note globale :",
    addComment: "Laissez vos suggestions pour améliorer l'application :",
    commentPlaceholder: "Ex: Excellente plateforme ! Les notifications directes facilitent les réservations urgentes...",
    yourName: "Votre Nom complet :",
    namePlaceholder: "Ex: Dr. Slimane Saadi",
    yourEmail: "Adresse e-mail (optionnel) :",
    emailPlaceholder: "nom@example.com",
    yourRole: "Votre Statut :",
    roleConsumer: "Citoyen / Patient",
    rolePharmacist: "Pharmacien Praticien",
    roleInspector: "Inspecteur MSP / DSP El Tarf",
    submitBtn: "Envoyer l'évaluation 📤",
    submittingBtn: "Enregistrement et envoi automatique...",
    successMsg: "Évaluation enregistrée et e-mail envoyé automatiquement avec succès !",
    partialFailureMsg: "Évaluation enregistrée dans la base, mais l'envoi automatique de l'e-mail a échoué.",
    closeBtn: "Fermer",
    recentReviews: "Derniers avis enregistrés :"
  },
  en: {
    modalTitle: "SauverPharm Evaluation 🇩🇿",
    subtitle: "Your feedback is saved and automatically emailed to the platform owner",
    yourRating: "Your Overall Rating:",
    addComment: "Leave your suggestions or feedback to build a better app:",
    commentPlaceholder: "E.g. The web app is excellent. Alerts help receive urgent patient reservations instantly...",
    yourName: "Your Full Name:",
    namePlaceholder: "E.g. Dr. Salim Ahmed",
    yourEmail: "Email Address (optional):",
    emailPlaceholder: "name@example.com",
    yourRole: "Your System Role:",
    roleConsumer: "Citizen / Patient",
    rolePharmacist: "Practicing Pharmacist",
    roleInspector: "MOH / DSP Health Inspector",
    submitBtn: "Submit Evaluation 📤",
    submittingBtn: "Saving evaluation & sending email...",
    successMsg: "Your evaluation was saved and emailed automatically!",
    partialFailureMsg: "Your evaluation was saved in the database, but automatic email delivery failed.",
    closeBtn: "Close",
    recentReviews: "Latest registered feedback:"
  }
};

export default function AppEvaluationModal({ isOpen, onClose, language }: AppEvaluationModalProps) {
  const trans = localTranslations[language];

  const [evaluations, setEvaluations] = useState<AppEvaluation[]>([]);
  const [ownerEmail, setOwnerEmail] = useState("ahmed36elkala@gmail.com");
  const [personalScore, setPersonalScore] = useState<number>(5);
  const [personalComment, setPersonalComment] = useState("");
  const [personalName, setPersonalName] = useState("");
  const [personalEmail, setPersonalEmail] = useState("");
  const [personalRole, setPersonalRole] = useState("consumer");
  const [hoveredStar, setHoveredStar] = useState<number | null>(null);
  const [clientSubmissionId, setClientSubmissionId] = useState<string>(() => createSubmissionId());

  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRetryingEmail, setIsRetryingEmail] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [submittedEval, setSubmittedEval] = useState<AppEvaluation | null>(null);
  const [emailStatus, setEmailStatus] = useState<EmailDeliveryStatus | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setSubmittedEval(null);
    setEmailStatus(null);
    setSubmitError("");
    setClientSubmissionId(createSubmissionId());
    let cancelled = false;

    const loadEvaluations = async () => {
      try {
        const res = await fetch(getApiUrl("/api/evaluations"));
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          if (!cancelled) {
            if (Array.isArray(data.evaluations)) {
              setEvaluations(data.evaluations);
              localStorage.setItem("sauverpharm_evaluations_v1", JSON.stringify(data.evaluations));
            }
            if (data.ownerEmail) {
              setOwnerEmail(data.ownerEmail);
            }
          }
          return;
        }
      } catch {
        // Fallback to local cache if server is unreachable
      }

      if (!cancelled && typeof window !== "undefined") {
        const stored = localStorage.getItem("sauverpharm_evaluations_v1");
        if (stored) {
          try {
            setEvaluations(JSON.parse(stored));
          } catch {
            // ignore
          }
        }
      }
    };

    loadEvaluations();
    return () => {
      cancelled = true;
    };
  }, [isOpen]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    if (!personalName.trim() || !personalComment.trim()) return;
    const trimmedEmail = personalEmail.trim();
    const emailPattern = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
    if (trimmedEmail && !emailPattern.test(trimmedEmail)) {
      setSubmitError("يرجى إدخال عنوان بريد إلكتروني صحيح أو ترك الحقل فارغاً.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");
    setEmailStatus(null);

    const payload = {
      name: personalName.trim(),
      email: trimmedEmail || undefined,
      role: personalRole,
      score: personalScore,
      comment: personalComment.trim(),
      clientSubmissionId,
    };

    try {
      const res = await fetch(getApiUrl("/api/evaluation"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || "تعذر حفظ التقييم في قاعدة البيانات.");
      }

      if (Array.isArray(data.evaluations)) {
        setEvaluations(data.evaluations);
        localStorage.setItem("sauverpharm_evaluations_v1", JSON.stringify(data.evaluations));
      } else if (data.evaluation) {
        const updated = [data.evaluation, ...evaluations];
        setEvaluations(updated);
        localStorage.setItem("sauverpharm_evaluations_v1", JSON.stringify(updated));
      }

      setSubmittedEval(data.evaluation || null);
      setEmailStatus(data.emailNotification || {
        sent: false,
        status: "failed",
        to: ownerEmail,
        error: "لم يتم استلام تأكيد إرسال البريد من الخادم."
      });
      setPersonalComment("");
      setPersonalName("");
      setPersonalEmail("");
      setPersonalScore(5);
    } catch (err: any) {
      setSubmitError(err?.message || "حدث خطأ أثناء حفظ التقييم، يرجى المحاولة مجدداً.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetryEmailOnly = async () => {
    if (!submittedEval || isRetryingEmail || emailStatus?.sent) return;
    setIsRetryingEmail(true);
    try {
      const res = await fetch(getApiUrl(`/api/evaluation/${encodeURIComponent(submittedEval.id)}/resend`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json().catch(() => ({}));
      if (data.evaluation) {
        setSubmittedEval(data.evaluation);
        setEvaluations(prev => prev.map(ev => (ev.id === data.evaluation.id ? data.evaluation : ev)));
      }
      if (data.emailNotification) {
        setEmailStatus(data.emailNotification);
      } else if (!res.ok) {
        setEmailStatus(prev => prev ? { ...prev, error: data.error || "تعذر إعادة محاولة إرسال الإشعار." } : prev);
      }
    } catch {
      setEmailStatus(prev => prev ? { ...prev, error: "تعذر الاتصال بالخادم لإعادة محاولة الإرسال." } : prev);
    } finally {
      setIsRetryingEmail(false);
    }
  };

  const handleResetForNewReview = () => {
    setSubmittedEval(null);
    setEmailStatus(null);
    setSubmitError("");
    setClientSubmissionId(createSubmissionId());
  };

  if (!isOpen) return null;

  const isRtl = language === "ar";
  const totalCount = evaluations.length;
  const averageScore = totalCount > 0
    ? (evaluations.reduce((acc, curr) => acc + curr.score, 0) / totalCount).toFixed(2)
    : "5.00";

  const getRoleLabel = (role: string) => {
    switch (role) {
      case "pharmacist": return trans.rolePharmacist;
      case "admin": return trans.roleInspector;
      default: return trans.roleConsumer;
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" dir={isRtl ? "rtl" : "ltr"}>
      <div
        onClick={onClose}
        className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm"
      />

      <div className="relative bg-white w-full max-w-md rounded-3xl overflow-hidden shadow-2xl border border-slate-100 flex flex-col max-h-[88vh] z-10">
        <div className="h-2 flex">
          <div className="flex-1 bg-[#006633]" />
          <div className="w-[10%] bg-white relative flex justify-center items-center">
            <span className="absolute text-[8px] text-[#d21034] font-black scale-150">☪☆</span>
          </div>
          <div className="flex-1 bg-[#d21034]" />
        </div>

        <div className="p-5 bg-radial from-slate-50 to-white border-b border-slate-100 flex justify-between items-start">
          <div className="space-y-1">
            <h2 className="text-base font-black text-slate-950 flex items-center gap-1.5 flex-nowrap">
              <span>⭐</span> {trans.modalTitle}
            </h2>
            <p className="text-[10px] text-slate-500 font-bold leading-normal">
              {trans.subtitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1 rounded-xl hover:bg-slate-100 transition-colors cursor-pointer text-slate-400 hover:text-slate-600"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-5 overflow-y-auto space-y-4 flex-1 bg-slate-50/50">
          <div className="bg-white p-4 rounded-2xl border border-emerald-100 flex items-center justify-between">
            <div>
              <span className="text-[10px] font-bold text-slate-400 block">متوسط تقييم المنصة</span>
              <span className="text-lg font-black text-emerald-900">{averageScore} / 5 ★</span>
            </div>
            <div className="text-left">
              <span className="text-[10px] font-bold text-slate-400 block">إرسال تلقائي عبر SMTP إلى</span>
              <span className="text-[10.5px] font-mono font-bold text-emerald-700" dir="ltr">{ownerEmail}</span>
            </div>
          </div>

          <div className="bg-white p-5 rounded-2xl border border-slate-200 space-y-4">
            <h3 className="text-xs font-black text-slate-800 border-b border-slate-100 pb-2">
              {language === "ar" ? "أضف تقييمك الشخصي للمنصة ✍️" : "Laisser votre évaluation ✍️"}
            </h3>

            {submittedEval ? (
              <div className="space-y-3">
                {emailStatus?.sent ? (
                  <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-center space-y-2 text-emerald-900">
                    <CheckCircle className="w-9 h-9 text-emerald-600 mx-auto" />
                    <p className="text-xs font-black leading-relaxed">{trans.successMsg}</p>
                    <div className="pt-1 text-[10.5px] text-emerald-800 space-y-0.5">
                      <div className="flex items-center justify-center gap-1.5 font-bold">
                        <Mail className="w-3.5 h-3.5" />
                        <span>تم الإرسال التلقائي إلى: {emailStatus.to}</span>
                      </div>
                      <p className="font-mono text-[10px] text-emerald-700" dir="ltr">
                        Status: {emailStatus.status} {emailStatus.messageId ? `• ID: ${emailStatus.messageId}` : ""}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="p-4 bg-rose-50 border border-rose-200 rounded-xl text-xs space-y-2.5 text-rose-950">
                    <div className="flex items-start gap-2">
                      <AlertTriangle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
                      <div className="space-y-1">
                        <p className="font-black leading-relaxed">{trans.partialFailureMsg}</p>
                        <p className="text-[10.5px] text-rose-800 leading-relaxed">
                          {emailStatus?.error || "فشل الاتصال بخادم Gmail SMTP (smtp.gmail.com:465)."}
                        </p>
                        <p className="font-mono text-[10px] text-rose-700" dir="ltr">
                          Saved ID: {submittedEval.id} • Delivery Status: {emailStatus?.status || "failed"} • Attempts: {emailStatus?.attempts || 1}
                        </p>
                      </div>
                    </div>

                    <button
                      type="button"
                      disabled={isRetryingEmail}
                      onClick={handleRetryEmailOnly}
                      className="w-full py-2 px-3 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-lg text-[11px] font-black flex items-center justify-center gap-1.5 cursor-pointer transition-colors"
                    >
                      {isRetryingEmail ? (
                        <>
                          <Loader2 className="w-3.5 h-3.5 animate-spin" />
                          <span>جاري إعادة المحاولة عبر الخادم...</span>
                        </>
                      ) : (
                        <>
                          <RefreshCw className="w-3.5 h-3.5" />
                          <span>إعادة محاولة إرسال البريد لهذا التقييم</span>
                        </>
                      )}
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleResetForNewReview}
                  className="w-full py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs cursor-pointer transition-colors"
                >
                  إضافة تقييم آخر
                </button>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                {submitError && (
                  <div className="p-3 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs font-bold">
                    ⚠️ {submitError}
                  </div>
                )}

                <div>
                  <span className="text-[10px] font-bold text-slate-500 block mb-1.5">{trans.yourRating}</span>
                  <div className="flex gap-1.5">
                    {Array.from({ length: 5 }).map((_, i) => {
                      const starValue = i + 1;
                      const isFilled = hoveredStar !== null ? starValue <= hoveredStar : starValue <= personalScore;
                      return (
                        <button
                          key={i}
                          type="button"
                          onClick={() => setPersonalScore(starValue)}
                          onMouseEnter={() => setHoveredStar(starValue)}
                          onMouseLeave={() => setHoveredStar(null)}
                          className="p-1 -m-1 cursor-pointer transition-transform duration-100 active:scale-95"
                        >
                          <Star
                            className={`w-7 h-7 transition-colors duration-200 ${
                              isFilled
                                ? "text-amber-400 fill-amber-400 drop-shadow-xs"
                                : "text-slate-200 hover:text-amber-200"
                            }`}
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">{trans.yourName}</label>
                  <input
                    type="text"
                    required
                    value={personalName}
                    onChange={(e) => setPersonalName(e.target.value)}
                    placeholder={trans.namePlaceholder}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 outline-none transition-all placeholder:text-slate-400"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">{trans.yourEmail}</label>
                  <input
                    type="email"
                    value={personalEmail}
                    onChange={(e) => setPersonalEmail(e.target.value)}
                    placeholder={trans.emailPlaceholder}
                    dir="ltr"
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 outline-none transition-all placeholder:text-slate-400 font-mono text-left"
                  />
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">{trans.yourRole}</label>
                  <select
                    value={personalRole}
                    onChange={(e) => setPersonalRole(e.target.value)}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 outline-none bg-white transition-all cursor-pointer"
                  >
                    <option value="consumer">{trans.roleConsumer}</option>
                    <option value="pharmacist">{trans.rolePharmacist}</option>
                    <option value="admin">{trans.roleInspector}</option>
                  </select>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-500 block mb-1">{trans.addComment}</label>
                  <textarea
                    required
                    rows={3}
                    value={personalComment}
                    onChange={(e) => setPersonalComment(e.target.value)}
                    placeholder={trans.commentPlaceholder}
                    className="w-full text-xs p-2.5 rounded-xl border border-slate-200 focus:border-emerald-500 focus:ring-2 focus:ring-emerald-500/10 outline-none transition-all placeholder:text-slate-400 leading-normal resize-none"
                  />
                </div>

                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white font-bold rounded-xl text-xs transition-all duration-300 shadow-sm hover:shadow active:scale-[0.98] cursor-pointer text-center flex items-center justify-center gap-2"
                >
                  {isSubmitting ? (
                    <>
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span>{trans.submittingBtn}</span>
                    </>
                  ) : (
                    <span>{trans.submitBtn}</span>
                  )}
                </button>
              </form>
            )}
          </div>

          {evaluations.length > 0 && (
            <div className="space-y-2.5">
              <h4 className="text-[11px] font-black text-slate-700">{trans.recentReviews} ({totalCount})</h4>
              {evaluations.slice(0, 4).map((ev) => (
                <div key={ev.id} className="bg-white p-3.5 rounded-xl border border-slate-200/80 space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <div>
                      <span className="text-xs font-black text-slate-800 block">{ev.name}</span>
                      <span className="text-[10px] text-slate-400 font-bold">{getRoleLabel(ev.role)} • {ev.date}</span>
                    </div>
                    <div className="text-left">
                      <span className="text-xs font-black text-amber-500 block">{"★".repeat(ev.score)}</span>
                      {ev.emailDelivery && (
                        <span className={`text-[9px] font-bold ${
                          ev.emailDelivery.status === "sent"
                            ? "text-emerald-600"
                            : ev.emailDelivery.status === "pending"
                            ? "text-amber-600"
                            : "text-rose-600"
                        }`}>
                          {ev.emailDelivery.status === "sent"
                            ? "تم الإرسال"
                            : ev.emailDelivery.status === "pending"
                            ? "قيد الإرسال"
                            : "فشل الإرسال"}
                        </span>
                      )}
                    </div>
                  </div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{ev.comment}</p>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="p-4 bg-slate-100 border-t border-slate-200 flex justify-end gap-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            className="py-2 px-5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors cursor-pointer"
          >
            {trans.closeBtn}
          </button>
        </div>
      </div>
    </div>
  );
}
