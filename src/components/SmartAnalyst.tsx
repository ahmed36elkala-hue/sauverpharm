import React, { useState, useEffect, useRef } from "react";
import { Sparkles, Send, Brain, AlertTriangle, Lightbulb, TrendingUp, RefreshCw } from "lucide-react";
import { Medicine, Sale, Supplier, Reservation, Alert } from "../types";
import { summarizeBatchAvailability } from "../services/medicineDomain";
import { getApiUrl } from "../utils/api";

interface SmartAnalystProps {
  medicines: Medicine[];
  sales: Sale[];
  suppliers: Supplier[];
  reservations: Reservation[];
  alerts: Alert[];
  language?: "ar" | "fr" | "en";
}

const smartTrans = {
  ar: {
    welcome: "أهلاً بك في نظام المساعد الذكي لـ **SauverPharm**! 🧠✨\n\nأنا هنا لمساعدتك في تحليل المخزون، تقويض الخسائر الناتجة عن تواريخ الصلاحية، تخطيط طلبيات الشراء المثلى، واقتراح البدائل العلاجية الشافية للمرضى بذكاء.\n\n**اختر أحد التحليلات السريعة في الأسفل، أو اسألني أي شيء مباشرة!**",
    errorAnalysis: "⚠️ حدث خطأ أثناء التحليل: ",
    serverError: "❌ عذراً، تعذر الاتصال بالخادم الذكي حالياً.",
    activeAnalytic: "الذكاء التحليلي النشط",
    smartSystem: "نظام SauverPharm الذكي",
    desc: "يقوم نظام الذكاء الاصطناعي بربط تواريخ الصلاحية، ونسب ركود الأدوية بالذكاء التحليلي الاستباقي للحد من خسائر الأدوية التالفة وتطوير القطاع الصحي.",
    activeMedsHealth: "صحة الأدوية الفعالة:",
    nearExpiry: "الأدوية القريبة من الانتهاء:",
    numMeds: "أدوية",
    emergencyCritical: "أدوية استعجالية حرجة:",
    programmedSystem: "مبرمجة في النظام",
    quickFormulasHeader: "تحليلات ذكية وصيغ سريعة",
    chatHeaderTitle: "المرشد والاستشاري الصيدلي الذكي",
    chatHeaderSub: "مبني على نموذج Gemini 4 Hydrogen",
    resetBtn: "إعادة تعيين التحليل",
    resetWelcome: "تمت إعادة تعيين جلسة التحليل الذكي بنجاح. كيف يمكنني إرشادك الآن لتنظيم المخزون وحماية الأرباح؟",
    aiThinking: "يقوم الذكاء الاصطناعي الآن بمراجعة المخزون وتوليد حلول تقليل الفاقد...",
    inputPlaceholder: "مثال: كيف أمنع تكرر ركود دواء Augmentin وكيف أعوض الخسارة؟",
    sendBtn: "إرسال",
    quickActions: [
      {
        label: "تنبؤ الخسائر وصلاحية الأدوية",
        prompt: "حلل الأدوية القريبة من انتهاء الصلاحية وقدم لي خطة فورية لتقليص الخسائر المالية وعمل الخصومات المناسبة أو إرجاعها للموردين."
      },
      {
        label: "اقتراحات الطلب الذكي والشراء",
        prompt: "بناءً على الأدوية الراكدة والأكثر مبيعاً ومستويات المخزون الحالية، اقترح لي طلبية تزويد مثالية ونموذج قرارات الشراء الأنسب."
      },
      {
        label: "بدائل علاجية للأدوية المفقودة",
        prompt: "يرجى اقتراح بدائل أدوية متوفرة لدينا للأدوية التي نفدت أو شارفت على النفاد (مثل الفنتولين أو الأدرينالين والمسكنات) لمساعدة المرضى فوراً."
      }
    ]
  },
  fr: {
    welcome: "Bienvenue dans le système d'assistant intelligent de **SauverPharm** ! 🧠✨\n\nJe suis là pour vous aider à analyser les stocks, réduire les pertes dues aux dates de péremption, planifier les commandes d'achat optimales et suggérer intelligemment des alternatives thérapeutiques efficaces pour les patients.\n\n**Choisissez l'une des analyses rapides ci-dessous, ou posez-moi n'importe quelle question directement !**",
    errorAnalysis: "⚠️ Une erreur s'est produite lors de l'analyse : ",
    serverError: "❌ Désolé, connexion au serveur intelligent actuellement impossible.",
    activeAnalytic: "Analyse active basée sur l'IA",
    smartSystem: "Système Intelligent SauverPharm",
    desc: "Le système d'intelligence artificielle relie les dates de péremption et les taux de stagnation des médicaments à une analyse proactive pour réduire les pertes et développer le secteur de la santé.",
    activeMedsHealth: "Santé des composants actifs :",
    nearExpiry: "Médicaments proches de l'expiration :",
    numMeds: "médicaments",
    emergencyCritical: "Médicaments d'urgence critiques :",
    programmedSystem: "programmés dans le système",
    quickFormulasHeader: "Analyses rapides et formules",
    chatHeaderTitle: "Conseiller & Consultant en Pharmacie IA",
    chatHeaderSub: "Propulsé par le modèle Gemini 4 Hydrogen",
    resetBtn: "Réinitialiser l'analyse",
    resetWelcome: "Session d'analyse réinitialisée avec succès. Comment puis-je vous guider pour optimiser vos stocks et protéger vos marges ?",
    aiThinking: "L'IA examine vos stocks et génère des solutions d'optimisation...",
    inputPlaceholder: "Ex: Comment éviter la stagnation de l'Augmentin et compenser les pertes ?",
    sendBtn: "Envoyer",
    quickActions: [
      {
        label: "Prévision des pertes et péremptions",
        prompt: "Analysez les médicaments proches de l'expiration et proposez-moi un plan immédiat pour réduire les pertes financières, appliquer les remises appropriées ou les retourner aux fournisseurs."
      },
      {
        label: "Suggestions de commande et d'achat",
        prompt: "En fonction des médicaments stagnants, des meilleures ventes et des niveaux de stock actuels, proposez-moi d'approvisionner de manière optimale et de calibrer nos achats."
      },
      {
        label: "Alternatives thérapeutiques pour ruptures",
        prompt: "Suggérez des alternatives disponibles pour les médicaments en rupture ou presque épuisés (comme la Ventoline, l'adrénaline ou les analgésiques) afin d'aider immédiatement les patients."
      }
    ]
  },
  en: {
    welcome: "Welcome to **SauverPharm**'s Intelligent Assistant! 🧠✨\n\nI am here to help you analyze inventory, minimize losses due to expiration dates, plan optimal purchase orders, and intelligently suggest therapeutic alternatives for patients.\n\n**Select one of the quick insights below, or ask me anything directly!**",
    errorAnalysis: "⚠️ An error occurred during analysis: ",
    serverError: "❌ Sorry, unable to connect to the smart server right now.",
    activeAnalytic: "Active Analytical AI",
    smartSystem: "SauverPharm Smart System",
    desc: "The artificial intelligence system links expiration dates and stagnation rates to proactive analysis to reduce losses and improve healthcare efficiency.",
    activeMedsHealth: "Active Ingredients Health:",
    nearExpiry: "Near Expiry Medicines:",
    numMeds: "meds",
    emergencyCritical: "Critical Emergency Meds:",
    programmedSystem: "monitored in system",
    quickFormulasHeader: "Smart Analyses & Quick Formulas",
    chatHeaderTitle: "Smart Pharmacy Advisor & Consultant",
    chatHeaderSub: "Based on Gemini 4 Hydrogen Model",
    resetBtn: "Reset Analysis",
    resetWelcome: "Analytical session reset successfully. How can I guide you today to organize your stock and protect your revenue?",
    aiThinking: "AI is reviewing your inventory and generating waste-reduction blueprints...",
    inputPlaceholder: "e.g., How to prevent stagnation of Augmentin and recover financial losses?",
    sendBtn: "Send",
    quickActions: [
      {
        label: "Loss Prediction & Expiration Blueprint",
        prompt: "Analyze medicines near expiration and suggest an immediate plan to reduce monetary losses, set liquidation discounts, or return them."
      },
      {
        label: "Smart Replenishment & Purchase Advice",
        prompt: "Based on stagnant items, active sales, and current stocks, recommend an optimal replenishment draft and purchasing strategy."
      },
      {
        label: "Therapeutic Alternatives for Shortages",
        prompt: "Please recommend available alternatives for drugs in short supply (such as Ventolin, adrenaline, or pain relievers) to help patients."
      }
    ]
  }
};

// Safe inline bold markdown renderer (no raw HTML injection)
function renderInlineBold(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return <strong key={idx} className="font-extrabold text-slate-900">{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export default function SmartAnalyst({
  medicines,
  sales,
  suppliers,
  reservations,
  alerts,
  language = "ar",
}: SmartAnalystProps) {
  const t = smartTrans[language] || smartTrans.ar;
  const [messages, setMessages] = useState<Array<{ sender: "user" | "ai"; text: string }>>([
    {
      sender: "ai",
      text: t.welcome
    }
  ]);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);

  // Only refresh initial welcome message when language switches if user hasn't started chatting yet
  useEffect(() => {
    setMessages((prev) => {
      if (prev.length <= 1) {
        return [{ sender: "ai", text: t.welcome }];
      }
      return prev;
    });
  }, [language, t.welcome]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const nowTs = Date.now();
  const nearExpiryCount = medicines.filter((m) => {
    const summary = summarizeBatchAvailability(m, nowTs);
    if (summary.usableQuantity <= 0) return false;
    return summary.nearExpiryQuantity > 0 || (summary.daysUntilExpiry !== null && summary.daysUntilExpiry > 0 && summary.daysUntilExpiry <= 90);
  }).length;

  const healthyMedsCount = medicines.filter((m) => {
    const summary = summarizeBatchAvailability(m, nowTs);
    return summary.usableQuantity > 0 && summary.expiredQuantity === 0;
  }).length;
  const stockHealthPercent = medicines.length > 0 ? Math.round((healthyMedsCount / medicines.length) * 100) : 100;

  const handleSend = async (customPrompt?: string) => {
    const promptText = customPrompt || input;
    if (!promptText.trim()) return;

    if (!customPrompt) setInput("");

    // Append user message
    setMessages(prev => [...prev, { sender: "user", text: promptText }]);
    setLoading(true);

    try {
      const response = await fetch(getApiUrl("/api/gemini/analyze"), {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          prompt: promptText,
          language,
          context: { medicines, sales, suppliers, reservations, alerts }
        })
      });

      const data = await response.json().catch(() => ({}));
      if (!response.ok || data.error || !data.text) {
        setMessages(prev => [...prev, { sender: "ai", text: `${t.errorAnalysis}${data.error || t.serverError}` }]);
      } else {
        setMessages(prev => [...prev, { sender: "ai", text: data.text }]);
      }
    } catch (err) {
      setMessages(prev => [...prev, { sender: "ai", text: t.serverError }]);
    } finally {
      setLoading(false);
    }
  };

  const quickActions = [
    {
      label: t.quickActions[0].label,
      prompt: t.quickActions[0].prompt,
      icon: AlertTriangle,
      color: "border-rose-100 bg-rose-50/50 text-rose-700 hover:bg-rose-50"
    },
    {
      label: t.quickActions[1].label,
      prompt: t.quickActions[1].prompt,
      icon: TrendingUp,
      color: "border-emerald-100 bg-emerald-50/50 text-emerald-700 hover:bg-emerald-50"
    },
    {
      label: t.quickActions[2].label,
      prompt: t.quickActions[2].prompt,
      icon: Lightbulb,
      color: "border-blue-100 bg-blue-50/50 text-blue-700 hover:bg-blue-50"
    }
  ];

  return (
    <div id="smart-analyst-container" className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* Quick Insights Cards & System Context */}
      <div className="lg:col-span-4 space-y-4">
        <div className="bg-gradient-to-br from-emerald-600 to-blue-600 text-white p-6 rounded-3xl shadow-sm">
          <div className="flex items-center gap-3 mb-4">
            <div className="p-2 bg-white/10 rounded-xl">
              <Brain className="w-6 h-6" />
            </div>
            <div>
              <h3 className="font-bold text-lg">{t.activeAnalytic}</h3>
              <p className="text-xs text-emerald-100">{t.smartSystem}</p>
            </div>
          </div>
          <p className="text-sm text-emerald-50 leading-relaxed mb-4">
            {t.desc}
          </p>
          <div className="bg-black/10 rounded-2xl p-4 text-xs space-y-2">
            <div className="flex justify-between">
              <span className="opacity-80">{t.activeMedsHealth}</span>
              <span className="font-bold text-emerald-300">{stockHealthPercent}%</span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-80">{t.nearExpiry}</span>
              <span className="font-bold text-red-300">
                {nearExpiryCount} {t.numMeds}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="opacity-80">{t.emergencyCritical}</span>
              <span className="font-bold text-blue-300">
                {medicines.filter(m => m.isEmergency).length} {t.programmedSystem}
              </span>
            </div>
          </div>
        </div>

        {/* Quick Action prompts */}
        <div className="bg-white p-5 rounded-3xl border border-slate-100 space-y-3">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider mb-2">{t.quickFormulasHeader}</h4>
          {quickActions.map((act, index) => {
            const Icon = act.icon;
            return (
              <button
                key={index}
                onClick={() => handleSend(act.prompt)}
                disabled={loading}
                className={`w-full text-right p-3 rounded-2xl border text-sm transition-all flex items-start gap-2.5 ${act.color}`}
              >
                <Icon className="w-4 h-4 mt-0.5 shrink-0" />
                <span>{act.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Main Chat Assistant Frame */}
      <div className="lg:col-span-8 bg-white rounded-3xl border border-slate-100 shadow-sm flex flex-col h-[525px] overflow-hidden">
        {/* Chat Header */}
        <div className="px-6 py-4 border-b border-slate-100 bg-slate-50/50 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-emerald-100 flex items-center justify-center text-emerald-600 font-bold">
              ✨
            </div>
            <div>
              <h4 className="font-bold text-sm text-slate-800">{t.chatHeaderTitle}</h4>
              <p className="text-[10px] text-emerald-600 font-medium">{t.chatHeaderSub}</p>
            </div>
          </div>
          <button 
            onClick={() => setMessages([{
              sender: "ai",
              text: t.resetWelcome
            }])}
            className="text-xs text-slate-400 hover:text-emerald-600 flex items-center gap-1 transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            {t.resetBtn}
          </button>
        </div>

        {/* Conversation Box */}
        <div className="flex-1 overflow-y-auto p-6 space-y-4 font-normal text-sm leading-relaxed text-slate-700 bg-slate-50/30">
          {messages.map((msg, i) => (
            <div
              key={i}
              className={`flex ${msg.sender === "user" ? "justify-end" : "justify-start"}`}
            >
              <div
                className={`max-w-[85%] rounded-2xl px-5 py-3.5 shadow-xs whitespace-pre-wrap ${
                  msg.sender === "user"
                    ? "bg-slate-800 text-white rounded-br-none"
                    : "bg-white text-slate-800 border border-slate-100 rounded-bl-none font-sans"
                }`}
              >
                {msg.sender === "ai" ? (
                  <div className="prose prose-emerald max-w-none text-slate-700">
                    {/* Safe Markdown representation with inline bold */}
                    {(msg.text || "").split("\n").map((line, idx) => {
                      if (line.startsWith("### ")) {
                        return <h4 key={idx} className="font-bold text-slate-900 border-r-2 border-emerald-500 pr-2 my-2 text-base">{renderInlineBold(line.replace("### ", ""))}</h4>;
                      }
                      if (line.startsWith("## ")) {
                        return <h3 key={idx} className="font-bold text-slate-900 border-r-4 border-emerald-500 pr-2 my-3 text-lg">{renderInlineBold(line.replace("## ", ""))}</h3>;
                      }
                      if (line.startsWith("- ") || line.startsWith("* ")) {
                        return <div key={idx} className="flex items-start gap-1.5 my-1 text-slate-700"><span className="text-emerald-600 shrink-0">•</span><p className="m-0">{renderInlineBold(line.substring(2))}</p></div>;
                      }
                      if (!line.trim()) {
                        return <div key={idx} className="h-2" />;
                      }
                      return <p key={idx} className="my-1.5 leading-relaxed">{renderInlineBold(line)}</p>;
                    })}
                  </div>
                ) : (
                  msg.text
                )}
              </div>
            </div>
          ))}

          {loading && (
            <div className="flex justify-start">
              <div className="bg-white border border-slate-100 rounded-2xl rounded-bl-none px-5 py-3.5 shadow-xs flex items-center gap-3">
                <div className="flex space-x-1 space-x-reverse">
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-2 h-2 bg-emerald-500 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
                <span className="text-xs text-slate-400">{t.aiThinking}</span>
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        {/* Action input bar */}
        <div className="p-4 border-t border-slate-100 bg-white">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleSend();
            }}
            className="flex gap-2"
          >
            <input
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder={t.inputPlaceholder}
              className="flex-1 bg-slate-50 border border-slate-100 rounded-xl px-4 py-3 text-sm focus:outline-hidden focus:border-emerald-500 focus:bg-white transition-all text-slate-800"
              disabled={loading}
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              className="bg-emerald-600 hover:bg-emerald-700 text-white p-3 px-5 rounded-xl transition-all flex items-center gap-1 shadow-sm shrink-0 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <Send className="w-4 h-4" />
              <span>{t.sendBtn}</span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
