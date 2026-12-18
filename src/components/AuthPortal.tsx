import React, { useState, useEffect } from "react";
import { 
  Lock, Mail, User, Phone, Shield, 
  Eye, EyeOff, Building, CheckCircle2, Sparkles 
} from "lucide-react";
import { User as UserType } from "../types";
import { getApiUrl } from "../utils/api";

interface AuthPortalProps {
  language: "ar" | "fr" | "en";
  initialRole?: "consumer" | "pharmacist" | "admin";
  onAuthSuccess: (user: UserType, token: string) => void;
}

export default function AuthPortal({ language, initialRole = "consumer", onAuthSuccess }: AuthPortalProps) {
  const [activeTab, setActiveTab] = useState<"login" | "signup">("login");
  const [selectedRole, setSelectedRole] = useState<"consumer" | "pharmacist" | "admin">(initialRole);

  useEffect(() => {
    setSelectedRole(initialRole);
  }, [initialRole]);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");
  const [loading, setLoading] = useState(false);

  // Form Fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");

  // Email Verification State (Backend Gmail SMTP)
  const [verificationCode, setVerificationCode] = useState("");
  const [verificationSent, setVerificationSent] = useState(false);
  const [emailVerified, setEmailVerified] = useState(false);
  const [verifyLoading, setVerifyLoading] = useState(false);
  const [verifyFeedback, setVerifyFeedback] = useState<{ type: "success" | "error"; text: string } | null>(null);
  
  // Pharmacist Specific (Pharmacy Customization)
  const [pharmacyName, setPharmacyName] = useState("");
  const [pharmacyAddress, setPharmacyAddress] = useState("");
  const [pharmacyDistrict, setPharmacyDistrict] = useState("الطارف");

  const translations = {
    ar: {
      loginTitle: "تسجيل الدخول",
      signupTitle: "إنشاء حساب جديد",
      emailLabel: "البريد الإلكتروني",
      passwordLabel: "كلمة المرور السرية",
      nameLabel: "الاسم الكامل",
      phoneLabel: "رقم الهاتف",
      roleLabel: "نوع الحساب",
      consumer: "مريض (البحث وحجز الأدوية)",
      pharmacist: "صيدلية (إدارة المخزون)",
      admin: "الادمن",
      pharmacyName: "اسم الصيدلية التجاري",
      pharmacyAddress: "عنوان الصيدلية بالتفصيل",
      pharmacyDistrict: "البلدية / الدائرة في الطارف",
      loginBtn: "دخول آمن للمنصة 🔒",
      signupBtn: "تسجيل حساب في المنصة 🚀",
      noAccount: "ليس لديك حساب؟ سجل الآن",
      hasAccount: "لديك حساب بالفعل؟ سجل دخولك",
      adminPrefilledNotice: "معلومة: حسابات المشرفين مسبقة الصنع للمراقبة الرقابية للولاية.",
      demoPresets: "أزرار الدخول السريع المباشر ⚡",
      districtTarfed: "الطارف مركز",
      districtKala: "القالة",
      districtChatt: "بلدية الشط",
      districtDrean: "الذرعان",
      districtBouhadjar: "بوحجار",
      districtOumTheboul: "أم الطبول",
      requiredFields: "يرجى ملء جميع الحقول الإلزامية."
    },
    fr: {
      loginTitle: "Connexion",
      signupTitle: "Créer un Compte",
      emailLabel: "Adresse e-mail",
      passwordLabel: "Mot de passe sécurisé",
      nameLabel: "Nom complet",
      phoneLabel: "Numéro de téléphone",
      roleLabel: "Type de compte",
      consumer: "Citoyen (Patient)",
      pharmacist: "Pharmacien Qualifié",
      admin: "Inspecteur d'État",
      pharmacyName: "Nom de la Pharmacie",
      pharmacyAddress: "Adresse détaillée",
      pharmacyDistrict: "Commune / Daïra (El Tarf)",
      loginBtn: "Connexion Sécurisée 🔒",
      signupBtn: "Créer mon Compte 🚀",
      noAccount: "Pas de compte ? Inscrivez-vous",
      hasAccount: "Déjà membre ? Connectez-vous",
      adminPrefilledNotice: "Note: Les comptes d'administration sont pré-générés pour le contrôle étatique.",
      demoPresets: "Accès Rapide Direct ⚡",
      districtTarfed: "El Tarf Centre",
      districtKala: "El Kala",
      districtChatt: "Ech Chatt",
      districtDrean: "Dréan",
      districtBouhadjar: "Bouhadjar",
      districtOumTheboul: "Oum Theboul",
      requiredFields: "Veuillez remplir tous les champs obligatoires."
    },
    en: {
      loginTitle: "Secure Sign In",
      signupTitle: "Register Account",
      emailLabel: "Email address",
      passwordLabel: "Master Password",
      nameLabel: "Full Name",
      phoneLabel: "Phone Number",
      roleLabel: "Account Role",
      consumer: "Citizen (Patient)",
      pharmacist: "Certified Pharmacist",
      admin: "State Inspector",
      pharmacyName: "Pharmacy Brand Name",
      pharmacyAddress: "Detailed Address",
      pharmacyDistrict: "Commune / District (El Tarf)",
      loginBtn: "Secure Log In 🔒",
      signupBtn: "Register on SauverPharm 🚀",
      noAccount: "No account? Sign up here",
      hasAccount: "Already have an account? Sign In",
      adminPrefilledNotice: "Note: Admin credentials match prefilled committee access.",
      demoPresets: "Quick Demonstration Presets 🎓",
      districtTarfed: "El Tarf Centre",
      districtKala: "El Kala",
      districtChatt: "Ech Chatt",
      districtDrean: "Dréan",
      districtBouhadjar: "Bouhadjar",
      districtOumTheboul: "Oum Theboul",
      requiredFields: "Please fill in all required fields."
    }
  }[language];

  const handlePresetClick = (roleType: "consumer" | "pharmacist" | "admin") => {
    setActiveTab("login");
    setSelectedRole(roleType);
    if (roleType === "admin") {
      setEmail("denine@sauverpharm.dz");
    } else if (roleType === "pharmacist") {
      setEmail("pharmacist1@sauverpharm.dz");
    } else {
      setEmail("patient1@gmail.com");
    }
    setPassword("");
    setError("");
    setSuccessMsg(
      language === "ar"
        ? "تم تعبئة البريد الإلكتروني للحساب؛ يرجى إدخال كلمة المرور للمتابعة."
        : language === "fr"
        ? "Adresse e-mail pré-remplie ; veuillez saisir le mot de passe."
        : "Account email filled; please enter the password to continue."
    );
  };

  const handleSendVerificationEmail = async () => {
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setVerifyFeedback({
        type: "error",
        text: language === "ar"
          ? "يرجى إدخال بريد إلكتروني صحيح أولاً."
          : language === "fr"
          ? "Veuillez saisir une adresse e-mail valide."
          : "Please enter a valid email address first."
      });
      return;
    }

    setVerifyLoading(true);
    setVerifyFeedback(null);

    try {
      const response = await fetch(getApiUrl("/api/auth/send-verification"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, name: name.trim() })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.success) {
        setVerifyFeedback({
          type: "error",
          text: data.error || (language === "ar" ? "تعذر إرسال رسالة التحقق عبر البريد." : "Failed to send verification email.")
        });
        return;
      }

      setVerificationSent(true);
      setEmailVerified(false);
      setVerifyFeedback({
        type: "success",
        text: language === "ar"
          ? "تم إرسال رمز التحقق بنجاح إلى بريدك الإلكتروني عبر Gmail SMTP."
          : language === "fr"
          ? "Code de vérification envoyé avec succès via Gmail SMTP."
          : "Verification email sent successfully via Gmail SMTP."
      });
    } catch {
      setVerifyFeedback({
        type: "error",
        text: language === "ar"
          ? "تعذر الاتصال بالخادم لإرسال رسالة التحقق."
          : "Unable to reach backend server to send verification email."
      });
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleConfirmVerificationCode = async () => {
    const trimmedEmail = email.trim();
    const trimmedCode = verificationCode.trim();
    if (!/^\d{6}$/.test(trimmedCode)) {
      setVerifyFeedback({
        type: "error",
        text: language === "ar"
          ? "يرجى إدخال رمز التحقق المكون من 6 أرقام."
          : "Please enter the 6-digit verification code."
      });
      return;
    }

    setVerifyLoading(true);
    setVerifyFeedback(null);

    try {
      const response = await fetch(getApiUrl("/api/auth/verify-email"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: trimmedEmail, code: trimmedCode })
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok || !data.verified) {
        setVerifyFeedback({
          type: "error",
          text: data.error || (language === "ar" ? "رمز التحقق غير صحيح." : "Invalid verification code.")
        });
        return;
      }

      setEmailVerified(true);
      setVerifyFeedback({
        type: "success",
        text: language === "ar"
          ? "تم تأكيد وتوثيق بريدك الإلكتروني بنجاح."
          : language === "fr"
          ? "Adresse e-mail vérifiée avec succès."
          : "Email address verified successfully."
      });
    } catch {
      setVerifyFeedback({
        type: "error",
        text: language === "ar"
          ? "تعذر الاتصال بالخادم لتأكيد الرمز."
          : "Unable to reach backend server to verify code."
      });
    } finally {
      setVerifyLoading(false);
    }
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSuccessMsg("");
    setLoading(true);

    if (!email || !password || (activeTab === "signup" && !name)) {
      setError(translations.requiredFields);
      setLoading(false);
      return;
    }

    const payload = activeTab === "login" 
      ? { email, password }
      : { 
          email, 
          password, 
          name, 
          phone, 
          role: selectedRole,
          pharmacyDetails: selectedRole === "pharmacist" ? {
            name: pharmacyName || `صيدلية د. ${name}`,
            address: pharmacyAddress || "ولاية الطارف",
            phone: phone,
            district: pharmacyDistrict,
            lat: 36.7686 + (Math.random() - 0.5) * 0.15,
            lng: 8.3134 + (Math.random() - 0.5) * 0.15
          } : undefined
        };

    const endpoint = activeTab === "login" ? "/api/auth/login" : "/api/auth/register";

    try {
      const response = await fetch(getApiUrl(endpoint), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload)
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status >= 400 && response.status < 500) {
          setError(data.error || "بيانات الدخول غير صحيحة");
          return;
        }
        throw new Error(data.error || "خطأ في الاتصال بالخادم");
      }

      setSuccessMsg(
        activeTab === "login"
          ? language === "ar"
            ? "🟢 جرى التحقق بنجاح، جاري الانتقال..."
            : language === "fr"
            ? "🟢 Authentification réussie, redirection..."
            : "🟢 Verified securely, redirecting..."
          : language === "ar"
          ? "🎉 تم إنشاء حسابك وتأهيله بالمنصة!"
          : language === "fr"
          ? "🎉 Compte créé et activé !"
          : "🎉 Account created and activated!"
      );
      setTimeout(() => {
        onAuthSuccess(data.user, data.token || "");
      }, 650);
    } catch (err: any) {
      console.warn("Auth server request failed:", err);
      setError(
        language === "ar"
          ? "تعذر الاتصال بخادم المصادقة حالياً. يرجى المحاولة مرة أخرى بعد لحظات."
          : language === "fr"
          ? "Impossible de joindre le serveur d'authentification. Veuillez réessayer."
          : "Unable to reach the authentication server right now. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-lg mx-auto py-10 px-4" dir={language === "ar" ? "rtl" : "ltr"}>
      <div className="bg-white rounded-3xl border border-emerald-100 shadow-2xl overflow-hidden relative">
        {/* Top green glow header border */}
        <div className="absolute top-0 inset-x-0 h-2 bg-gradient-to-r from-emerald-500 via-teal-400 to-emerald-600" />
        
        <div className="p-8 space-y-6">
          {/* Logo & title */}
          <div className="text-center space-y-2">
            <div className="w-16 h-16 bg-gradient-to-tr from-emerald-500 to-teal-400 rounded-2xl flex items-center justify-center mx-auto shadow-sm relative">
              <Shield className="w-8 h-8 text-white" />
              <div className="absolute -bottom-1 -right-1 w-5 h-5 bg-amber-500 rounded-full flex items-center justify-center border-2 border-white">
                <Sparkles className="w-2.5 h-2.5 text-white" />
              </div>
            </div>
            <h2 className="text-xl font-extrabold text-[#0D382B] tracking-tight">
              {activeTab === "login" ? translations.loginTitle : translations.signupTitle}
            </h2>
            <p className="text-xs text-slate-500 max-w-xs mx-auto">
              {language === "ar" 
                ? "بوابة الأمن السحابية الموحدة لمنع هدر الأدوية وتأمين الطرود الصحية" 
                : "Passerelle sécurisée unifiée anti-gaspillage de médicaments"}
            </p>
          </div>

          {/* Quick Preset Buttons for demonstration */}
          <div className="bg-slate-50 border border-slate-200 p-3.5 rounded-2xl space-y-2 text-center">
            <p className="text-[10px] text-emerald-950 font-bold flex items-center justify-center gap-1">
              <span>⚡</span> {translations.demoPresets}
            </p>
            <div className="flex flex-wrap gap-1.5 justify-center">
              <button 
                type="button"
                onClick={() => handlePresetClick("consumer")}
                className="px-2.5 py-1 bg-slate-900 hover:bg-slate-800 text-white rounded-lg text-[10px] whitespace-nowrap font-bold cursor-pointer transition-colors"
              >
                📞 المريض
              </button>
              <button 
                type="button"
                onClick={() => handlePresetClick("pharmacist")}
                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] whitespace-nowrap font-bold cursor-pointer transition-colors"
              >
                👨‍⚕️ الصيدلية
              </button>
              <button 
                type="button"
                onClick={() => handlePresetClick("admin")}
                className="px-2.5 py-1 bg-amber-600 hover:bg-amber-700 text-white rounded-lg text-[10px] whitespace-nowrap font-bold cursor-pointer transition-colors"
              >
                👑 الادمن
              </button>
            </div>
          </div>

          {/* Tabs switch: login vs signup */}
          <div className="grid grid-cols-2 p-1.5 bg-[#E8F3EE] rounded-2xl border border-emerald-100">
            <button
              onClick={() => {
                setActiveTab("login");
                setError("");
                setSuccessMsg("");
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                activeTab === "login" 
                  ? "bg-white text-[#0D382B] shadow-sm" 
                  : "text-slate-600 hover:text-[#0D382B]"
              }`}
            >
              {translations.loginTitle}
            </button>
            <button
              onClick={() => {
                setActiveTab("signup");
                if (selectedRole === "admin") setSelectedRole("consumer");
                setError("");
                setSuccessMsg("");
              }}
              className={`py-2 text-xs font-bold rounded-xl transition-all cursor-pointer ${
                activeTab === "signup" 
                  ? "bg-white text-[#0D382B] shadow-sm" 
                  : "text-slate-600 hover:text-[#0D382B]"
              }`}
            >
              {translations.signupTitle}
            </button>
          </div>

          {/* Form */}
          <form onSubmit={handleFormSubmit} className="space-y-4">
            {/* If sign up: select role */}
            {activeTab === "signup" && (
              <div className="space-y-1 text-right">
                <label className="text-[11px] font-bold text-slate-500 block">{translations.roleLabel}</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole("consumer");
                      setError("");
                    }}
                    className={`py-2 px-3 border rounded-xl text-xs font-bold cursor-pointer ${
                      selectedRole === "consumer"
                        ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                        : "bg-white border-slate-200 text-slate-600"
                    }`}
                  >
                    📞 {translations.consumer}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setSelectedRole("pharmacist");
                      setError("");
                    }}
                    className={`py-2 px-3 border rounded-xl text-xs font-bold cursor-pointer ${
                      selectedRole === "pharmacist"
                        ? "bg-emerald-50 border-emerald-500 text-emerald-800"
                        : "bg-white border-slate-200 text-slate-600"
                    }`}
                  >
                    👨‍⚕️ {translations.pharmacist}
                  </button>
                </div>
              </div>
            )}

            {/* General input fields */}
            {activeTab === "signup" && (
              <div className="space-y-1 text-right">
                <label className="text-[11px] font-bold text-slate-500 block">{translations.nameLabel}</label>
                <div className="relative">
                  <User className="absolute top-2.5 right-3 w-4 h-4 text-slate-400" />
                  <input
                    type="text"
                    required
                    placeholder={language === "ar" ? "مثال: حسام الدين" : "e.g., Houssem Eddine"}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full pr-9 pl-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-right font-medium text-slate-800 focus:outline-[#0D382B]/75"
                  />
                </div>
              </div>
            )}

            <div className="space-y-1 text-right">
              <label className="text-[11px] font-bold text-[#0D382B]/70 block">{translations.emailLabel}</label>
              <div className="relative">
                <Mail className="absolute top-2.5 right-3 w-4 h-4 text-slate-400" />
                <input
                  type="email"
                  required
                  placeholder="name@example.com"
                  value={email}
                  onChange={(e) => {
                    setEmail(e.target.value);
                    if (emailVerified) setEmailVerified(false);
                    if (verificationSent) setVerificationSent(false);
                    if (verifyFeedback) setVerifyFeedback(null);
                  }}
                  className="w-full pr-9 pl-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-right font-medium text-slate-800 focus:outline-[#0D382B]/75"
                />
              </div>

              {activeTab === "signup" && (
                <div className="pt-1.5 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      disabled={verifyLoading || !email.trim()}
                      onClick={handleSendVerificationEmail}
                      className="px-3 py-1.5 bg-emerald-50 hover:bg-emerald-100 disabled:opacity-50 text-emerald-900 border border-emerald-200 rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors"
                    >
                      {verifyLoading
                        ? (language === "ar" ? "جاري الإرسال..." : "Sending...")
                        : verificationSent
                        ? (language === "ar" ? "إعادة إرسال رمز التحقق 📧" : "Resend Code 📧")
                        : (language === "ar" ? "التحقق من البريد الإلكتروني 📧" : "Verify Email 📧")}
                    </button>

                    {emailVerified && (
                      <span className="text-[10.5px] font-black text-emerald-700 flex items-center gap-1">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600" />
                        <span>{language === "ar" ? "بريد موثق" : "Verified"}</span>
                      </span>
                    )}
                  </div>

                  {verificationSent && !emailVerified && (
                    <div className="flex items-center gap-2">
                      <input
                        type="text"
                        inputMode="numeric"
                        maxLength={6}
                        placeholder={language === "ar" ? "أدخل الرمز المكون من 6 أرقام" : "6-digit code"}
                        value={verificationCode}
                        onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-xs text-center font-mono font-bold text-slate-800 focus:outline-[#0D382B]/75"
                      />
                      <button
                        type="button"
                        disabled={verifyLoading || verificationCode.length !== 6}
                        onClick={handleConfirmVerificationCode}
                        className="px-3 py-1.5 bg-[#0D382B] hover:bg-[#165542] disabled:opacity-50 text-white rounded-lg text-[10.5px] font-bold cursor-pointer transition-colors"
                      >
                        {language === "ar" ? "تأكيد الرمز" : "Confirm"}
                      </button>
                    </div>
                  )}

                  {verifyFeedback && (
                    <p
                      className={`p-2 rounded-lg text-[10.5px] font-bold border ${
                        verifyFeedback.type === "success"
                          ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                          : "bg-rose-50 text-rose-700 border-rose-200"
                      }`}
                    >
                      {verifyFeedback.type === "success" ? "✅ " : "⚠️ "}
                      {verifyFeedback.text}
                    </p>
                  )}
                </div>
              )}
            </div>

            {activeTab === "signup" && (
              <div className="space-y-1 text-right">
                <label className="text-[11px] font-bold text-slate-500 block">{translations.phoneLabel}</label>
                <div className="relative">
                  <Phone className="absolute top-2.5 right-3 w-4 h-4 text-slate-400" />
                  <input
                    type="tel"
                    placeholder="0550123456"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full pr-9 pl-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-right font-medium text-slate-800 focus:outline-[#0D382B]/75"
                  />
                </div>
              </div>
            )}

            {/* Pharmacist Custom Pharmacy definition section */}
            {activeTab === "signup" && selectedRole === "pharmacist" && (
              <div className="p-4 bg-emerald-50/50 border border-emerald-200/40 rounded-2xl space-y-3 mt-2 text-right">
                <p className="text-[10px] text-emerald-800 font-extrabold flex items-center gap-1">
                  <Building className="w-3.5 h-3.5" />
                  {language === "ar" ? "تأهب صيدليتك ومقرها الجغرافي بالولاية" : "Configurez votre établissement"}
                </p>
                
                <div className="space-y-1">
                  <label className="text-[10px] font-bold text-slate-500 block">{translations.pharmacyName}</label>
                  <input
                    type="text"
                    required
                    placeholder="مثال: صيدلية البشير (الطارف)"
                    value={pharmacyName}
                    onChange={(e) => setPharmacyName(e.target.value)}
                    className="w-full p-2.5 bg-white border border-slate-200 rounded-xl text-xs text-right font-medium text-slate-800 focus:outline-[#0D382B]/75"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 block">{translations.pharmacyDistrict}</label>
                    <select
                      value={pharmacyDistrict}
                      onChange={(e) => setPharmacyDistrict(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs text-right focus:outline-none text-slate-800"
                    >
                      <option value="الطارف">{translations.districtTarfed}</option>
                      <option value="القالة">{translations.districtKala}</option>
                      <option value="الشط">{translations.districtChatt}</option>
                      <option value="الذرعان">{translations.districtDrean}</option>
                      <option value="بوحجار">{translations.districtBouhadjar}</option>
                      <option value="أم الطبول">{translations.districtOumTheboul}</option>
                    </select>
                  </div>
                  <div className="space-y-1">
                    <label className="text-[10px] font-bold text-slate-500 block">{translations.pharmacyAddress}</label>
                    <input
                      type="text"
                      required
                      placeholder="نهج أول نوفمبر"
                      value={pharmacyAddress}
                      onChange={(e) => setPharmacyAddress(e.target.value)}
                      className="w-full p-2 bg-white border border-slate-200 rounded-xl text-xs text-right focus:outline-[#0D382B]/75 text-slate-800"
                    />
                  </div>
                </div>
              </div>
            )}

            <div className="space-y-1 text-right">
              <label className="text-[11px] font-bold text-[#0D382B]/70 block">{translations.passwordLabel}</label>
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute top-2.5 left-3 w-4 h-4 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
                <Lock className="absolute top-2.5 right-3 w-4 h-4 text-slate-400" />
                <input
                  type={showPassword ? "text" : "password"}
                  required
                  placeholder="••••••••"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full pr-9 pl-9 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-xs text-center font-mono text-slate-800 focus:outline-[#0D382B]/75"
                />
              </div>
            </div>

            {/* Error state */}
            {error && (
              <p className="p-2.5 bg-rose-50 text-rose-700 text-xs rounded-xl border border-rose-100 font-bold">
                ⚠️ {error}
              </p>
            )}

            {/* Success state */}
            {successMsg && (
              <div className="p-3 bg-emerald-50 text-emerald-800 text-xs rounded-xl border border-emerald-100 font-bold flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                <span>{successMsg}</span>
              </div>
            )}

            {/* Feedback for Admin Signup attempt */}
            {activeTab === "signup" && selectedRole === "admin" && (
              <p className="text-[10px] text-amber-600 bg-amber-50 p-2.5 rounded-xl border border-amber-200">
                ⚠️ {translations.adminPrefilledNotice}
              </p>
            )}

            {/* Submit */}
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-[#0D382B] hover:bg-[#165542] text-white rounded-xl text-xs font-black shadow-sm cursor-pointer transition-colors flex items-center justify-center gap-1.5"
            >
              <span>{activeTab === "login" ? translations.loginBtn : translations.signupBtn}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
