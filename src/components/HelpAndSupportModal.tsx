import React, { useState } from "react";
import { motion, AnimatePresence } from "motion/react";
import { 
  BookOpen, 
  PhoneCall, 
  Mail, 
  MapPin, 
  Clock, 
  Send, 
  User, 
  FileText, 
  CheckCircle2, 
  ChevronRight, 
  HelpCircle,
  MessageSquare,
  Sparkles,
  Map,
  ShieldAlert,
  AlertTriangle,
  RefreshCw,
  Loader2
} from "lucide-react";
import { getApiUrl } from "../utils/api";
import { ContactSubmission } from "../types";

interface ContactEmailStatus {
  sent: boolean;
  alreadySent?: boolean;
  status: "pending" | "sent" | "failed";
  to: string;
  messageId?: string | null;
  sentAt?: string | null;
  attempts?: number;
  error?: string | null;
}

const createContactSubmissionId = () =>
  `cnt_sub_${Date.now()}_${Math.random().toString(36).slice(2, 10)}`;

interface HelpAndSupportModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultTab?: "about" | "guide" | "contact";
}

export default function HelpAndSupportModal({ isOpen, onClose, defaultTab = "about" }: HelpAndSupportModalProps) {
  const [activeTab, setActiveTab] = useState<"about" | "guide" | "contact">(defaultTab);
  const [guideRole, setGuideRole] = useState<"pharmacist" | "consumer" | "admin">("pharmacist");
  
  // Contact Form State
  const [formName, setFormName] = useState("");
  const [formEmail, setFormEmail] = useState("");
  const [formPhone, setFormPhone] = useState("");
  const [formSubject, setFormSubject] = useState("feedback");
  const [formMessage, setFormMessage] = useState("");
  const [formWebsite, setFormWebsite] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isRetryingEmail, setIsRetryingEmail] = useState(false);
  const [isSubmitted, setIsSubmitted] = useState(false);
  const [submitError, setSubmitError] = useState("");
  const [clientSubmissionId, setClientSubmissionId] = useState<string>(() => createContactSubmissionId());
  const [submittedContact, setSubmittedContact] = useState<ContactSubmission | null>(null);
  const [emailStatus, setEmailStatus] = useState<ContactEmailStatus | null>(null);

  // Synchronize activeTab when defaultTab changes on modal open
  React.useEffect(() => {
    setActiveTab(defaultTab);
    setSubmitError("");
    if (isOpen) {
      setIsSubmitted(false);
      setSubmittedContact(null);
      setEmailStatus(null);
      setFormWebsite("");
      setClientSubmissionId(createContactSubmissionId());
    }
  }, [defaultTab, isOpen]);

  const handleContactSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;
    const trimmedName = formName.trim();
    const trimmedEmail = formEmail.trim();
    const trimmedMessage = formMessage.trim();
    if (!trimmedName || !trimmedMessage) {
      setSubmitError("يرجى إدخال الاسم الكامل ونص الرسالة.");
      return;
    }
    const emailPattern = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9-]+(?:\.[a-zA-Z0-9-]+)+$/;
    if (!trimmedEmail || !emailPattern.test(trimmedEmail)) {
      setSubmitError("يرجى إدخال بريد إلكتروني صحيح حتى تتمكن الإدارة من الرد على رسالتك.");
      return;
    }

    setIsSubmitting(true);
    setSubmitError("");
    setEmailStatus(null);
    try {
      const res = await fetch(getApiUrl("/api/contact"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmedName,
          email: trimmedEmail,
          phone: formPhone.trim(),
          subject: formSubject,
          message: trimmedMessage,
          website: formWebsite,
          clientSubmissionId
        })
      });

      const data = await res.json().catch(() => ({}));
      if (res.ok && data.saved) {
        setIsSubmitted(true);
        setSubmittedContact(data.submission || null);
        setEmailStatus(
          data.emailNotification || {
            sent: false,
            status: "failed",
            to: "ahmed36elkala@gmail.com",
            error: "لم يتم استلام حالة إشعار البريد من الخادم."
          }
        );
        // Clear form
        setFormName("");
        setFormEmail("");
        setFormPhone("");
        setFormMessage("");
      } else {
        setSubmitError(data.error || "❌ حدث خطأ أثناء إرسال رسالتك. يرجى المحاولة لاحقاً.");
      }
    } catch (err) {
      console.warn("Error sending contact message", err);
      setSubmitError("❌ خطأ في الاتصال بالخادم.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRetryContactEmail = async () => {
    if (!submittedContact || isRetryingEmail || emailStatus?.sent) return;
    setIsRetryingEmail(true);
    try {
      const res = await fetch(getApiUrl(`/api/contact/${encodeURIComponent(submittedContact.id)}/resend`), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      const data = await res.json().catch(() => ({}));
      if (data.submission) {
        setSubmittedContact(data.submission);
      }
      if (data.emailNotification) {
        setEmailStatus(data.emailNotification);
      } else if (!res.ok) {
        setEmailStatus(prev => prev ? { ...prev, error: data.error || "تعذر إعادة محاولة إرسال الإشعار." } : prev);
      }
    } catch {
      setEmailStatus(prev => prev ? { ...prev, error: "تعذر الاتصال بالخادم لإعادة محاولة إرسال الإشعار." } : prev);
    } finally {
      setIsRetryingEmail(false);
    }
  };

  const handleResetContactForm = () => {
    setIsSubmitted(false);
    setSubmittedContact(null);
    setEmailStatus(null);
    setSubmitError("");
    setClientSubmissionId(createContactSubmissionId());
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop screen filter */}
      <div 
        onClick={onClose}
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-xs animate-fadeIn"
      />

      {/* Modal box */}
      <div 
        dir="rtl"
        className="bg-[#EDF5F1] rounded-3xl w-full max-w-4xl h-[90vh] md:h-[80vh] flex flex-col shadow-2xl relative text-right z-10 overflow-hidden border border-emerald-100"
      >
            {/* Header / Tab Bar */}
            <div className="bg-white border-b border-emerald-100 p-4 md:p-6 pb-0 flex flex-col gap-4 shrink-0">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <div className="w-10 h-10 bg-emerald-50 text-emerald-700 rounded-2xl flex items-center justify-center font-bold shadow-xs">
                    💡
                  </div>
                  <div>
                    <h3 className="font-black text-slate-800 text-lg">مركز الدعم والمساعدة والدليل الرقمي</h3>
                    <p className="text-[10px] text-slate-400 mt-0.5 font-sans">تطبيق SauverPharm • ولاية الطارف، الجزائر</p>
                  </div>
                </div>
                <button 
                  type="button" 
                  onClick={onClose}
                  className="w-8 h-8 flex items-center justify-center bg-slate-50 hover:bg-slate-100 text-slate-500 hover:text-slate-800 rounded-full text-xs font-bold transition-all cursor-pointer"
                >
                  ✕
                </button>
              </div>

              {/* Main Tab Handles */}
              <div className="flex gap-2 border-b border-emerald-100 mt-2 overflow-x-auto">
                <button
                  type="button"
                  onClick={() => { setActiveTab("about"); setIsSubmitted(false); }}
                  className={`px-5 py-3 text-xs font-black transition-all border-b-2 flex items-center gap-2 cursor-pointer shrink-0 ${
                    activeTab === "about" 
                      ? "border-emerald-600 text-emerald-800 bg-emerald-50/40 rounded-t-xl" 
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-emerald-600 animate-pulse" />
                  <span>من نحن (Sauver Pharm)</span>
                </button>
                <button
                  type="button"
                  onClick={() => { setActiveTab("guide"); setIsSubmitted(false); }}
                  className={`px-5 py-3 text-xs font-black transition-all border-b-2 flex items-center gap-2 cursor-pointer shrink-0 ${
                    activeTab === "guide" 
                      ? "border-emerald-600 text-emerald-800 bg-emerald-50/40 rounded-t-xl" 
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <BookOpen className="w-4 h-4" />
                  <span>دليل استخدام النظام</span>
                </button>
                <button
                  type="button"
                  onClick={() => setActiveTab("contact")}
                  className={`px-5 py-3 text-xs font-black transition-all border-b-2 flex items-center gap-2 cursor-pointer shrink-0 ${
                    activeTab === "contact" 
                      ? "border-emerald-600 text-emerald-800 bg-emerald-50/40 rounded-t-xl" 
                      : "border-transparent text-slate-500 hover:text-slate-800"
                  }`}
                >
                  <PhoneCall className="w-4 h-4" />
                  <span>تواصل معنا والدعم الفني</span>
                </button>
              </div>
            </div>

            {/* Modal Scroll Content */}
            <div className="flex-1 overflow-y-auto p-4 md:p-6 space-y-6">
              {activeTab === "about" && (
                <div className="space-y-6 font-sans text-right" dir="rtl">
                  
                  {/* Premium Brand Banner */}
                  <div className="p-6 md:p-8 bg-gradient-to-br from-emerald-800 via-emerald-700 to-teal-900 text-white rounded-3xl shadow-lg relative overflow-hidden">
                    <div className="absolute top-0 right-0 w-64 h-64 bg-white/5 rounded-full blur-3xl pointer-events-none -translate-y-12 translate-x-12" />
                    <div className="absolute bottom-0 left-0 w-48 h-48 bg-emerald-400/10 rounded-full blur-2xl pointer-events-none translate-y-12 -translate-x-12 animate-pulse" />
                    
                    <div className="flex flex-col md:flex-row items-center gap-6 justify-between relative z-10 text-right">
                      <div className="space-y-3 flex-1">
                        <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/50 backdrop-blur-xs text-emerald-200 border border-emerald-400/20 text-[10px] font-black tracking-widest uppercase">
                          <Sparkles className="w-3.5 h-3.5 text-emerald-300 animate-spin" style={{ animationDuration: "12s" }} />
                          <span>المشروع الريادي الذكي لرقمنة الأدوية</span>
                        </span>
                        <h4 className="font-extrabold text-2xl md:text-3xl text-white tracking-tight">
                          مشروع إنقاذ فارما (Sauver Pharm)
                        </h4>
                        <p className="text-xs md:text-sm text-emerald-50 leading-relaxed max-w-2xl font-medium">
                          إنقاذ فارما (Sauver Pharm) هو مشروع مبتكر يهدف إلى تطوير منظومة رقمية ذكية تربط بين الصيدليات والمواطنين من أجل تسهيل الوصول إلى الأدوية وتحسين جودة الخدمات الصيدلانية.
                        </p>
                      </div>
                      <div className="p-4 bg-white/10 rounded-2xl border border-white/10 flex flex-col items-center justify-center text-center shrink-0 w-32 md:w-36 shadow-inner">
                        <span className="text-3xl filter drop-shadow-md">🇩🇿</span>
                        <span className="text-[10px] font-black text-emerald-100 uppercase mt-2">الجمهورية الجزائرية</span>
                        <span className="text-[9px] font-bold text-emerald-200/80 mt-0.5">منظومة الرقمنة الصحية</span>
                      </div>
                    </div>
                  </div>

                  {/* Description Paragraph Blocks */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                    
                    {/* Block A: For Citizens */}
                    <div className="bg-white p-6 rounded-2xl border border-emerald-100/50 shadow-xs space-y-4 hover:border-emerald-300/40 transition-colors duration-200">
                      <div className="flex items-center gap-2.5 justify-end border-b border-slate-100 pb-3">
                        <h5 className="font-extrabold text-slate-800 text-sm">سهولة وسرعة البحث</h5>
                        <div className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center text-sm font-bold">
                          🔍
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                        يوفر المشروع منصة ويب وتطبيقاً هاتفياً يسمحان للمستخدمين بالبحث عن الأدوية المتوفرة في الصيدليات القريبة، ومعرفة أماكن تواجدها بشكل سريع ودقيق، مما يقلل من الوقت والجهد المبذولين في البحث عن الأدوية، خاصة في الحالات الاستعجالية.
                      </p>
                    </div>

                    {/* Block B: For Pharmacies */}
                    <div className="bg-white p-6 rounded-2xl border border-emerald-100/50 shadow-xs space-y-4 hover:border-emerald-300/40 transition-colors duration-200">
                      <div className="flex items-center gap-2.5 justify-end border-b border-slate-100 pb-3">
                        <h5 className="font-extrabold text-slate-800 text-sm">التنسيق وإدارة المخزون</h5>
                        <div className="w-8 h-8 rounded-lg bg-teal-50 text-teal-700 flex items-center justify-center text-sm font-bold">
                          📊
                        </div>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                        كما يساهم النظام في مساعدة الصيدليات على إدارة مخزون الأدوية بشكل أكثر فعالية، وتبادل المعلومات المتعلقة بالتوفر والنقص، مما يعزز التنسيق بين مختلف الفاعلين في القطاع الصحي.
                      </p>
                    </div>

                  </div>

                  {/* General Vision and Innovation */}
                  <div className="bg-slate-50 border border-slate-200 p-6 rounded-2xl space-y-3">
                    <div className="flex items-start gap-4">
                      <div className="bg-emerald-500/10 text-emerald-800 p-2.5 rounded-xl text-lg font-bold shrink-0">
                        🚀
                      </div>
                      <div className="space-y-1.5">
                        <h6 className="font-extrabold text-sm text-emerald-950">القيمة المضافة والابتكار الحقيقي لمشروع SAUVERPHARM</h6>
                        <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                          تتجاوز منصة <span className="font-black text-emerald-800">SAUVERPHARM</span> مفهوم البحث التقليدي عن الأدوية لتقدم حلاً استباقياً قائماً على تحليل البيانات والتنبؤ بمخاطر نفاد الأدوية وتحسين إدارة المخزون الصيدلاني؛ عبر محرك إحصائي وتدريجي للتعلم الآلي يحسب معدل الاستهلاك، مدة كفاية المخزون بالأيام، ومؤشرات النفاد المبكر مع اقتراحات إعادة التموين وفق مهلة التوريد.
                        </p>
                        <p className="text-xs text-slate-600 leading-relaxed font-semibold">
                          كما تمتد المنظومة إلى مراقبة الدفعات وتواريخ انتهاء الصلاحية للحد من الهدر، وإنشاء لوحة تحليلية مجمّعة ومجهولة الهوية لرصد أنماط الطلب ومؤشرات عدم التوفر محلياً لدعم اتخاذ القرار، وإرساء نموذج للصيدلة الرقمية الاستباقية في الجزائر.
                        </p>
                      </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 pt-2 border-t border-slate-200/70 text-[11px] font-bold">
                      <div className="bg-white p-3 rounded-xl border border-emerald-100 text-emerald-900">
                        📈 حساب مدة كفاية المخزون بالأيام واكتشاف النفاد المبكر
                      </div>
                      <div className="bg-white p-3 rounded-xl border border-emerald-100 text-emerald-900">
                        📦 اقتراح إعادة التموين وفق معدل الاستهلاك ومهلة التوريد
                      </div>
                      <div className="bg-white p-3 rounded-xl border border-emerald-100 text-emerald-900">
                        🗺️ رصد إقليمي مجهول الهوية لأنماط الطلب وعدم التوفر
                      </div>
                    </div>
                  </div>

                  {/* Mission, Vision & Values cards */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                    
                    {/* Vision */}
                    <div className="bg-white p-5 rounded-2xl border border-emerald-100/50 shadow-xs space-y-2.5">
                      <div className="w-10 h-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center font-bold text-lg">
                        👁️
                      </div>
                      <h6 className="font-black text-emerald-950 text-xs">رؤيتنا</h6>
                      <p className="text-[11px] text-slate-600 leading-relaxed font-bold">
                        بناء شبكة رقمية وطنية تربط الصيدليات والمواطنين وتضمن الوصول السريع إلى الدواء.
                      </p>
                    </div>

                    {/* Mission */}
                    <div className="bg-white p-5 rounded-2xl border border-emerald-100/50 shadow-xs space-y-2.5">
                      <div className="w-10 h-10 bg-teal-50 text-teal-700 rounded-xl flex items-center justify-center font-bold text-lg">
                        ✉️
                      </div>
                      <h6 className="font-black text-emerald-950 text-xs">رسالتنا</h6>
                      <p className="text-[11px] text-slate-600 leading-relaxed font-bold">
                        تقديم حلول رقمية مبتكرة تساهم في تحسين الخدمات الصيدلانية ودعم التحول الرقمي في القطاع الصحي.
                      </p>
                    </div>

                    {/* Values */}
                    <div className="bg-white p-5 rounded-2xl border border-emerald-100/50 shadow-xs space-y-2.5 md:col-span-2 lg:col-span-1">
                      <div className="w-10 h-10 bg-indigo-50 text-indigo-700 rounded-xl flex items-center justify-center font-bold text-lg">
                        💎
                      </div>
                      <h6 className="font-black text-emerald-950 text-xs">قيمنا</h6>
                      <p className="text-[11px] text-slate-600 leading-relaxed font-black">
                        الابتكار – الموثوقية – الشفافية – خدمة المجتمع – المسؤولية الصحية.
                      </p>
                    </div>

                  </div>

                  {/* Official Contact Email in About Us */}
                  <div className="bg-white p-5 rounded-2xl border border-emerald-100/50 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 bg-emerald-50 text-emerald-700 rounded-xl flex items-center justify-center shrink-0">
                        <Mail className="w-5 h-5" />
                      </div>
                      <div>
                        <h6 className="font-black text-emerald-950 text-xs">البريد الإلكتروني الرسمي للمشروع</h6>
                        <p className="text-[11px] text-slate-500 font-semibold mt-0.5">للاستفسارات الرسمية والشراكات مع منصة SauverPharm</p>
                      </div>
                    </div>
                    <a
                      href="mailto:ahmed36elkala@gmail.com"
                      className="font-mono text-xs font-black text-emerald-700 hover:text-emerald-800 bg-emerald-50 px-3.5 py-2 rounded-xl border border-emerald-200/70 transition-colors self-start sm:self-auto"
                      dir="ltr"
                    >
                      ahmed36elkala@gmail.com
                    </a>
                  </div>

                </div>
              )}

              {activeTab === "guide" && (
                <div className="space-y-6 font-sans">
                  
                  {/* Guide Header Banner */}
                  <div className="p-4 bg-gradient-to-r from-emerald-800 to-teal-700 text-white rounded-2xl shadow-xs relative overflow-hidden">
                    <div className="absolute top-0 left-0 w-32 h-32 bg-white/5 rounded-full blur-2xl -translate-x-12 -translate-y-12"></div>
                    <h4 className="font-black text-xs uppercase tracking-wider text-emerald-200">المرشد الدوائي التفاعلي</h4>
                    <p className="text-xs mt-1.5 leading-relaxed max-w-2xl text-emerald-50/95">
                      مرحبًا بك في دليل استخدام منصة <strong>SauverPharm</strong>. تم تصميم النظام للربط الفوري بين الصيدليات والمواطنين لتسهيل البحث عن الأدوية النادرة والحد من هدر وانتهاء الصلاحية في ولاية الطارف. اختر دورك أدناه لقراءة الشرح بالتفصيل:
                    </p>
                  </div>

                  {/* Role tab selector for Guide */}
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setGuideRole("pharmacist")}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        guideRole === "pharmacist"
                          ? "bg-slate-800 text-white shadow-xs font-black"
                          : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
                      }`}
                    >
                      👨‍⚕️ فضاء الصيدلاني (اللوحة)
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuideRole("consumer")}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        guideRole === "consumer"
                          ? "bg-slate-800 text-white shadow-xs font-black"
                          : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
                      }`}
                    >
                      📞 بوابة المرضى (البحث والطلب)
                    </button>
                    <button
                      type="button"
                      onClick={() => setGuideRole("admin")}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                        guideRole === "admin"
                          ? "bg-slate-800 text-white shadow-xs font-black"
                          : "bg-white text-slate-700 hover:bg-slate-100 border border-slate-200"
                      }`}
                    >
                      👑 إدارة النظام (الأدمن)
                    </button>
                  </div>

                  {/* Role Specific Guide Content */}
                  <div
                    className="bg-white p-5 rounded-2xl border border-emerald-100/50 space-y-5"
                  >
                      {guideRole === "pharmacist" && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 border-b pb-2">
                            <span className="text-lg">👨‍⚕️</span>
                            <h5 className="font-black text-slate-800 text-base">دليل استخدام مساحة الصيدلاني المعتمد</h5>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-emerald-700">
                                <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                                إدارة الأدوية والمخزون الحرج
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                يمكنك من تبويب "المخزن الدوائي" إضافة الأدوية، تتبع تاريخ انتهاء الصلاحية للحصص، وتعديل كميات العلب المتاحة. سينبهك المساعد الذكي تلقائياً بالأدوية التي اقترب أجلها لتصنيفها كأدوية عاجلة.
                              </p>
                            </div>

                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-emerald-700">
                                <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                                محطة البيع وإثبات الوصفات الطبية
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                تتيح لك شاشة "المبيعات والفواتير" تخليص العمليات اليومية. قم بالبيع المباشر، تطبيق الكوبونات الترويجية المصدقة من الأدمن لتقليل أسعار الأدوية منتهية الصلاحية بخصومات مغرية لضمان استخدامها بدلاً من هدرها.
                              </p>
                            </div>

                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-emerald-700">
                                <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                                استقبال وتثبيت حجوزات المرضى
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                عند قيام مريض بحجز دواء عبر بوابته الرقمية، سيظهر الطلب فوراً في تبويب "حجوزات المرضى" بصيغة <span className="text-amber-700 font-bold bg-amber-50 px-1 rounded">قيد المراجعة</span>. يمكنك تأكيده، تجهيزه للمريض، أو استكمال تسليمه.
                              </p>
                            </div>

                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-emerald-700">
                                <span className="w-2 h-2 rounded-full bg-emerald-600"></span>
                                المساعد التحليلي الذكي (AI)
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                يربط التبويب بالذكاء الاصطناعي لـ Gemini. يمكنك طرح أسئلة كـ "كيف أحمي مخزوني من الهدر؟" أو "ما هي الأدوية الأكثر طلباً؟" ليعطيك نصائح وإجراءات تفصيلية فورية مخصصة لصيدليتك.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {guideRole === "consumer" && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 border-b pb-2">
                            <span className="text-lg">📞</span>
                            <h5 className="font-black text-slate-800 text-base">دليل استخدام بوابة المرضى والمواطنين</h5>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-emerald-700">
                                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                                البحث والتدقيق الدوائي المتقدم
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                في واجهة المريض، اكتب اسم الدواء الموصوف لك، أو تصفح قائمة الأدوية العاجلة المتاحة بخصومات كبرى. يمكنك تصفيتها حسب الاسم أو الحالة الدوائية لتحديد موقع الدواء فوراً.
                              </p>
                            </div>

                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-emerald-700">
                                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                                خريطة الصيدليات والتناوب الجغرافي
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                توجد خريطة تفاعلية مدعومة بإحداثيات GPS حية. تعرض الخريطة الصيدليات المناوبة وتحدد المسافة بينك وبين كل صيدلية لتسهيل التنقل والوصول الفوري، بالإضافة لأرقام هواتفهم وطرق التواصل معهم.
                              </p>
                            </div>

                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-teal-700">
                                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                                حجز الأدوية النادرة والعاجلة
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                اضغط على زر "طلب الحجز المؤقت" بجانب أي دواء. املأ اسم المريض المستفيد ورقم الهاتف المحمول ثم حدد موقت الاستلام المقترح والكمية. سيقوم الصيدلي بحفظ حصتك ريثما تصل لاستلامها.
                              </p>
                            </div>

                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-teal-700">
                                <span className="w-2 h-2 rounded-full bg-teal-600"></span>
                                الحجوزات ونظام التحقق
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                يرجى عدم الحجز إلا عند التأكد من القدوم، لحفظ حقوق المرضى الآخرين في الأدوية النادرة. يمكنك مراجعة حالة طلبك مباشرة والتواصل هاتفياً مع الصيدلي لتسهيل المعاملة الدوائية الطارئة.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}

                      {guideRole === "admin" && (
                        <div className="space-y-4">
                          <div className="flex items-center gap-2 border-b pb-2">
                            <span className="text-lg">👑</span>
                            <h5 className="font-black text-slate-800 text-base">دليل استخدام لوحة المالك والمالك الهيكلي (الأدمن)</h5>
                          </div>

                          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-rose-700">
                                <span className="w-2 h-2 rounded-full bg-rose-600"></span>
                                تفعيل وضع أزمة الكوارث الدوائية
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                للأدمن صلاحية حصرية لتشغيل "نمط الكوارث الاستثنائي" بنقرة واحدة. عند تفعيله، يتم تقييد الكميات المسموح ببيعها، وترتفع تنبيهات الطوارئ وتُفعل كود الخصم التلقائي الموحد لحماية الفئات الأكثر هشاشة.
                              </p>
                            </div>

                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-rose-700">
                                <span className="w-2 h-2 rounded-full bg-rose-600"></span>
                                إصدار الكوبونات والمحفزات المالية
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                يمكن للأدمن إضافة كوبونات تسويقية ورموز خصم تشجيعية للصيدليات والمرضى، لرفع حافز شراء الأدوية القريبة من انتهاء صلاحيتها والمساعدة في تقليل الخسائر المالية للصيدلاني.
                              </p>
                            </div>

                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-rose-700">
                                <span className="w-2 h-2 rounded-full bg-rose-600"></span>
                                إضافة وإدارة شبكة الصيدليات
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                من تبويب "الشبكة الجغرافية لصيدليات الطارف"، يستطيع الأدمن تسجيل ونشر صيدليات جديدة وتثبيت عناوينها، أرقامها، وإحداثياتها الجغرافية GPS بدقة لتظهر فورياً للمستهلكين والخرائط الحيوية.
                              </p>
                            </div>

                            <div className="p-3.5 bg-slate-50 rounded-xl space-y-2 border border-slate-100">
                              <h6 className="font-bold text-slate-800 text-xs flex items-center gap-1 text-rose-700">
                                <span className="w-2 h-2 rounded-full bg-rose-600"></span>
                                تتبع السجلات ومراجعة الدفاتر الامنية
                              </h6>
                              <p className="text-[11px] text-slate-500 leading-normal">
                                توفر اللوحة سجلاً لحظياً تفصيلاً مشفراً بجميع حركات الدخول وسحب الأرصدة وعمليات البيع وطلب الكوبونات لضمان النزاهة الهيكلية للنظام وتفادي إساءة الاستغلال للأدوية والمؤثرات العقلية.
                              </p>
                            </div>
                          </div>
                        </div>
                      )}
                  </div>

                  {/* Frequently Asked Questions Accordion / Grid */}
                  <div className="space-y-3">
                    <h5 className="font-black text-slate-800 text-sm flex items-center gap-1.5 px-1">
                      <HelpCircle className="w-4 h-4 text-emerald-600" />
                      <span>الأسئلة المتكررة والشائعة:</span>
                    </h5>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                      <div className="bg-white p-4 rounded-xl border border-emerald-100/40 space-y-1.5 shadow-2xs">
                        <span className="font-bold text-slate-800 text-xs">س: هل أسعار الأدوية المذكورة في المنصة حقيقة وإلزامية؟</span>
                        <p className="text-[10.5px] text-slate-500 leading-normal">
                          نعم، تلتزم الصيدليات المنخرطة في SauverPharm بتقديم الخصوم المحددة لتخليص الأدوية قريبة الانتهاء، وهي أسعار مراقبة دورياً من طرف المديرية الولائية والوكالة الوطنية للأدوية.
                        </p>
                      </div>

                      <div className="bg-white p-4 rounded-xl border border-emerald-100/40 space-y-1.5 shadow-2xs">
                        <span className="font-bold text-slate-800 text-xs">س: ماذا يحدث إذا قمت بحجز دواء ولم أحضر لاستلامه؟</span>
                        <p className="text-[10.5px] text-slate-500 leading-normal">
                          سيتم إلغاء الحجز تلقائياً فور انقضاء وقت الاستلام المقترح لإعادة فرز الدواء للمرضى الآخرين، وفي حال تكرار الحجوزات الوهمية قد يؤدي هذا لحظير حجز أدوية لاحقاً لفترة مؤقتة.
                        </p>
                      </div>

                      <div className="bg-white p-4 rounded-xl border border-emerald-100/40 space-y-1.5 shadow-2xs">
                        <span className="font-bold text-slate-800 text-xs">س: كيف أقوم بربط قارئ الباركود وتوليد كشوفات المبيعات؟</span>
                        <p className="text-[10.5px] text-slate-500 leading-normal">
                          النظام يدعم متصفحات الويب ومتوافق تماماً مع جميع قوارئ الباركود عبر لوحة المفاتيح افتراضياً، حيث يتم مسح الباركود تلقائياً في خانة البحث في واجهة فضاء الصيدلاني لإضافتها لسلة البيع.
                        </p>
                      </div>

                      <div className="bg-white p-4 rounded-xl border border-emerald-100/40 space-y-1.5 shadow-2xs">
                        <span className="font-bold text-slate-800 text-xs">س: هل البيانات الطبية للمرضى وعمليات الوصفات آمنة؟</span>
                        <p className="text-[10.5px] text-slate-500 leading-normal">
                          نعم بالكامل، نحن نتبع تشفير البيانات الطبية المعتمد ويتم تخزين الاسم واللقب مؤقتاً لتطابق بيانات التسليم فحسب ثم يتم أرشفتها بطرق آمنة مجهولة المعايير الشخصية.
                        </p>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {activeTab === "contact" && (
                <div className="space-y-6 font-sans">
                  
                  {/* Submission and Form Area */}
                    {!isSubmitted ? (
                      <div 
                        className="grid grid-cols-1 lg:grid-cols-12 gap-6"
                      >
                        {/* Interactive contact details - Left */}
                        <div className="lg:col-span-5 bg-gradient-to-br from-emerald-900 to-teal-950 text-white p-6 rounded-2xl shadow-md flex flex-col justify-between space-y-6 relative overflow-hidden">
                          {/* Decorative overlay background */}
                          <div className="absolute inset-0 bg-emerald-800/10 pointer-events-none"></div>
                          
                          <div className="space-y-4 relative z-10">
                            <span className="p-1 px-3 bg-emerald-600/30 text-emerald-200 rounded-lg text-[9px] font-mono uppercase tracking-widest font-bold border border-emerald-500/20">
                              ساعات الخدمة الحية
                            </span>
                            <h4 className="font-black text-lg text-white">فريق المراقبة والدعم التقني</h4>
                            <p className="text-[11px] text-emerald-100 leading-relaxed">
                              يسعدنا تلقي اقتراحاتكم، بلاغات المرضى، طلبات تفعيل حسابات الصيدليات الجديدة، أو طلبات الدعم المباشر ومكافحة الأزمات الطبية.
                            </p>
                          </div>

                          <div className="space-y-3.5 relative z-10 text-[11px]">
                            {/* Telephone */}
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-emerald-300">
                                <PhoneCall className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-slate-300 text-[9px]">رقم الهاتف السريع</p>
                                <p className="font-mono font-bold hover:text-emerald-300 cursor-pointer">+213 675687320</p>
                              </div>
                            </div>

                            {/* Email */}
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-emerald-300">
                                <Mail className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-slate-300 text-[9px]">البريد الإلكتروني للدعم التقني</p>
                                <a
                                  href="mailto:ahmed36elkala@gmail.com"
                                  className="font-mono hover:text-emerald-300 cursor-pointer inline-block"
                                  dir="ltr"
                                >
                                  ahmed36elkala@gmail.com
                                </a>
                              </div>
                            </div>

                            {/* Active hours */}
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-xl bg-white/10 flex items-center justify-center text-emerald-300">
                                <Clock className="w-4 h-4" />
                              </div>
                              <div>
                                <p className="text-slate-300 text-[9px]">مواعيد العمل واستقبل المكالمات</p>
                                <p className="font-sans">الأحد - الخميس (من 08:00 صباحاً حتى 16:30 مساءً)</p>
                              </div>
                            </div>
                          </div>

                          <div className="pt-4 border-t border-emerald-800 text-[10px] text-emerald-300/80 leading-normal relative z-10">
                            🔒 بروتوكول التحقق مشفر بالكامل وآمن لحماية البيانات وخصوصية المواطنين.
                          </div>
                        </div>

                        {/* Contact Form - Right */}
                        <div className="lg:col-span-7 bg-white p-5 md:p-6 rounded-2xl border border-emerald-100/50 space-y-4">
                          <div className="flex items-center gap-2 border-b pb-2">
                            <MessageSquare className="w-5 h-5 text-emerald-600" />
                            <h4 className="font-black text-slate-800 text-sm">أرسل رسالة فورية إلى فريق الدعم والمراقبة</h4>
                          </div>

                          <form onSubmit={handleContactSubmit} className="space-y-4 text-xs">
                            {submitError && (
                              <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-xs font-bold">
                                {submitError}
                              </div>
                            )}
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                              <div>
                                <label className="text-xs font-bold text-slate-500 mb-1 block">اسمك بالكامل:</label>
                                <div className="relative">
                                  <input
                                    type="text"
                                    required
                                    placeholder="مثال: يوسف دلال"
                                    value={formName}
                                    onChange={(e) => setFormName(e.target.value)}
                                    className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-emerald-600 font-sans"
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="text-xs font-bold text-slate-500 mb-1 block">رقم هاتف الجوال:</label>
                                <input
                                  type="tel"
                                  placeholder="مثال: 0770123456"
                                  value={formPhone}
                                  onChange={(e) => setFormPhone(e.target.value)}
                                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-emerald-600 font-mono text-left"
                                />
                              </div>
                            </div>

                            <div className="hidden" aria-hidden="true">
                              <input
                                type="text"
                                tabIndex={-1}
                                autoComplete="off"
                                value={formWebsite}
                                onChange={(e) => setFormWebsite(e.target.value)}
                              />
                            </div>

                            <div>
                              <label className="text-xs font-bold text-slate-500 mb-1 block">
                                البريد الإلكتروني (للرد المباشر من الإدارة): <span className="text-rose-500">*</span>
                              </label>
                              <input
                                type="email"
                                required
                                dir="ltr"
                                placeholder="name@example.com"
                                value={formEmail}
                                onChange={(e) => setFormEmail(e.target.value)}
                                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-emerald-600 font-mono text-left"
                              />
                            </div>

                            <div>
                              <label className="text-xs font-bold text-slate-500 mb-1 block">موضوع الرسالة الرئيسي:</label>
                              <select
                                value={formSubject}
                                onChange={(e) => setFormSubject(e.target.value)}
                                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-emerald-600 font-bold text-slate-700"
                              >
                                <option value="feedback">اقتراحات وتطوير المنصة</option>
                                <option value="pharmacy_invite">تسجيل حساب صيدلية مهنية جديدة</option>
                                <option value="med_report">بلاغ عن انقطاع/ندرة دواء معين في السوق</option>
                                <option value="tech_issue">مشكلة تقنية أو برمجية في اللوحة</option>
                                <option value="crisis_alert">اتصال طارئ - خلية الأزمات الولائية</option>
                              </select>
                            </div>

                            <div>
                              <label className="text-xs font-bold text-slate-500 mb-1 block">تفاصيل الرسالة أو الطلب:</label>
                              <textarea
                                required
                                rows={4}
                                placeholder="اكتب بالتفصيل ما تريد إرساله لإدارة المنصة ومديرية الصحة..."
                                value={formMessage}
                                onChange={(e) => setFormMessage(e.target.value)}
                                className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:outline-hidden focus:border-emerald-600 font-sans leading-relaxed resize-none"
                              />
                            </div>

                            <button
                              type="submit"
                              disabled={isSubmitting}
                              className="w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-2.5 rounded-xl transition-all shadow-md flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50 duration-200"
                            >
                              {isSubmitting ? (
                                <>
                                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                                  <span>جاري إرسال الطلب والمزامنة...</span>
                                </>
                              ) : (
                                <>
                                  <Send className="w-4 h-4" />
                                  <span>إرسال برقية الدعم الآن</span>
                                </>
                              )}
                            </button>
                          </form>
                        </div>
                      </div>
                    ) : (
                      <div 
                        className="bg-white p-8 rounded-2xl border border-emerald-100/50 shadow-xs max-w-lg mx-auto text-center space-y-4 py-10"
                      >
                        {emailStatus?.sent ? (
                          <>
                            <div className="w-16 h-16 bg-emerald-100 text-emerald-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
                              <CheckCircle2 className="w-10 h-10" />
                            </div>
                            <h4 className="font-black text-slate-800 text-lg">تم حفظ رسالتك وإرسال الإشعار للإدارة بنجاح!</h4>
                            <p className="text-xs text-slate-500 leading-relaxed">
                              شكرًا لتواصلك معنا. تم حفظ رسالتك في قاعدة البيانات وإرسال إشعار تلقائي مباشر إلى بريد إدارة المنصة دون حاجة لأي إجراء يدوي.
                            </p>
                            <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-[11px] text-emerald-900 space-y-1">
                              <div className="font-bold">المستلم الإداري: <span className="font-mono" dir="ltr">{emailStatus.to}</span></div>
                              <div className="font-mono text-[10px] text-emerald-700" dir="ltr">
                                ID: {submittedContact?.id} • Status: {emailStatus.status} {emailStatus.messageId ? `• MailID: ${emailStatus.messageId}` : ""}
                              </div>
                            </div>
                          </>
                        ) : (
                          <>
                            <div className="w-16 h-16 bg-amber-100 text-amber-600 rounded-full flex items-center justify-center mx-auto shadow-sm">
                              <AlertTriangle className="w-10 h-10" />
                            </div>
                            <h4 className="font-black text-slate-800 text-lg">تم حفظ رسالتك في قاعدة البيانات بنجاح</h4>
                            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-800 text-[11px] font-bold">
                              <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                              <span>الرسالة محفوظة بأمان ولن تُفقد</span>
                            </div>
                            <p className="text-xs text-slate-600 leading-relaxed">
                              تنبيه صريح: تعذر إرسال الإشعار التلقائي عبر البريد الإلكتروني للإدارة في هذه المحاولة، ولم يتم إرسال البريد بعد.
                            </p>
                            <div className="p-3.5 bg-rose-50 border border-rose-200 rounded-xl text-[11px] text-rose-900 space-y-1.5 text-right">
                              <p className="font-bold">سبب فشل إرسال البريد:</p>
                              <p className="leading-relaxed">{emailStatus?.error || "تعذر الاتصال بخادم البريد الإلكتروني."}</p>
                              <p className="font-mono text-[10px] text-rose-700" dir="ltr">
                                Saved ID: {submittedContact?.id} • Delivery Status: {emailStatus?.status || "failed"} • Attempts: {emailStatus?.attempts || 1}
                              </p>
                            </div>
                            <button
                              type="button"
                              disabled={isRetryingEmail}
                              onClick={handleRetryContactEmail}
                              className="w-full py-2.5 px-4 bg-rose-600 hover:bg-rose-700 disabled:opacity-60 text-white rounded-xl text-xs font-black flex items-center justify-center gap-2 cursor-pointer transition-colors"
                            >
                              {isRetryingEmail ? (
                                <>
                                  <Loader2 className="w-4 h-4 animate-spin" />
                                  <span>جاري إعادة محاولة إرسال الإشعار...</span>
                                </>
                              ) : (
                                <>
                                  <RefreshCw className="w-4 h-4" />
                                  <span>إعادة محاولة إرسال الإشعار للإدارة</span>
                                </>
                              )}
                            </button>
                          </>
                        )}
                        
                        <div className="pt-2">
                          <button
                            type="button"
                            onClick={handleResetContactForm}
                            className="bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold px-5 py-2 rounded-xl transition-all shadow-xs cursor-pointer"
                          >
                            إرسال رسالة جديدة أخرى
                          </button>
                        </div>
                      </div>
                    )}

                </div>
              )}
            </div>

            {/* Bottom Footer block inside Modal */}
            <div className="p-4 bg-white border-t border-emerald-100 flex items-center justify-between shrink-0 text-[10px] text-slate-400 font-sans">
              <span>بروتوكول دعم العملاء الموحد v2.1 • ولاية الطارف</span>
              <span>مؤمن طبياً بواسطة الأمانة الفنية الولائية</span>
            </div>
          </div>
        </div>
  );
}
