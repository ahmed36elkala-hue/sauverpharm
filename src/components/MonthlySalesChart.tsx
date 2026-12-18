import React, { useState, useMemo } from "react";
import { 
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, LineChart, Line,
  XAxis, YAxis, CartesianGrid, Tooltip, Legend
} from "recharts";
import { Sale, Medicine } from "../types";
import { TrendingUp, Award, Layers, DollarSign, Calendar, ShoppingCart, Activity } from "lucide-react";
import { motion } from "motion/react";

interface MonthlySalesChartProps {
  sales: Sale[];
  medicines: Medicine[];
  language: "ar" | "fr" | "en";
}

const translations = {
  ar: {
    chartTitle: "مخطط مبيعات الأدوية وحجم الإيرادات 📊",
    chartSubtitle: "التحليل الإحصائي الإيرادي والكمي لحركة الأدوية بالصيدلية",
    totalRevenue: "إجمالي إيرادات الصيدلية:",
    totalSalesCount: "عدد العمليات المنجزة:",
    averageInvoiceVal: "معدل قيمة الفاتورة:",
    topProduct: "الدواء الأكثر طلباً:",
    chartType: "نمط العرض:",
    barChart: "أعمدة",
    lineChart: "خط بياني",
    areaChart: "مساحة ممتدة",
    metricType: "المقياس المعتمد:",
    revenueDzd: "قيمة المبيعات (دج)",
    quantityUnits: "حجم العبوات (وحدات)",
    months: ["جانفي", "فيفري", "مارس", "أفريل", "ماي", "جوان", "جويلية", "أوت", "سبتمبر", "أكتوبر", "نوفمبر", "ديسمبر"],
    yAxisRevenue: "الإيرادات (دج)",
    yAxisQty: "الكمية المباعة (وحدة)",
    sourceLabel: "المصدر: السجل الوطني الرقمي لمنصة SauverPharm للحد من الهدر الدوائي",
    noData: "لا توجد بيانات مبيعات كافية لعرض المخطط الإحصائي",
    currencyUnit: "دج",
    unitBox: "عبوة",
    unitOp: "عملية",
    modeLive: "البيانات الفعلية",
    modeBenchmark: "المؤشر السنوي التقديري"
  },
  fr: {
    chartTitle: "Rapport d'Analyses & Recettes Mensuelles 📊",
    chartSubtitle: "Analyse quantitative et financière des flux de médicaments",
    totalRevenue: "Chiffre d'Affaires Total :",
    totalSalesCount: "Opérations Réalisées :",
    averageInvoiceVal: "Panier Moyen Facturé :",
    topProduct: "Médicament Phare :",
    chartType: "Type de Graphe :",
    barChart: "Barres",
    lineChart: "Courbe",
    areaChart: "Aires",
    metricType: "Métrique Activée :",
    revenueDzd: "Revenu en Dinar (DA)",
    quantityUnits: "Volumes Livrés (Boîtes)",
    months: ["Janvier", "Février", "Mars", "Avril", "Mai", "Juin", "Juillet", "Août", "Septembre", "Octobre", "Novembre", "Décembre"],
    yAxisRevenue: "Recettes (DA)",
    yAxisQty: "Volume (Unités)",
    sourceLabel: "Source: Registre numérique SauverPharm Algérie",
    noData: "Aucune vente enregistrée pour générer le diagramme.",
    currencyUnit: "DA",
    unitBox: "boîtes",
    unitOp: "ventes",
    modeLive: "Ventes Réelles",
    modeBenchmark: "Indicateur Annuel"
  },
  en: {
    chartTitle: "Pharmacy Revenue & Medicine Sales Chart 📊",
    chartSubtitle: "Revenue and volume trends analyzed over time",
    totalRevenue: "Total Revenue Generated:",
    totalSalesCount: "Executed Transactions:",
    averageInvoiceVal: "Avg Order Value (AOV):",
    topProduct: "High-Volume Medicine:",
    chartType: "Chart Style:",
    barChart: "Bar Chart",
    lineChart: "Line Graph",
    areaChart: "Area Render",
    metricType: "Metric Focus:",
    revenueDzd: "Revenue (DZD)",
    quantityUnits: "Quantity (Packages)",
    months: ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"],
    yAxisRevenue: "Revenue (DZD)",
    yAxisQty: "Quantity Sold (Units)",
    sourceLabel: "Source: SauverPharm National Medication Registry System",
    noData: "No registered sales recorded to draw analytical chart.",
    currencyUnit: "DZD",
    unitBox: "boxes",
    unitOp: "sales",
    modeLive: "Live DB Sales",
    modeBenchmark: "Annual Benchmark"
  }
};

export default function MonthlySalesChart({ sales, medicines, language }: MonthlySalesChartProps) {
  const t = translations[language] || translations.ar;
  const isRtl = language === "ar";

  const [chartStyle, setChartStyle] = useState<"bar" | "line" | "area">("area");
  const [metricMode, setMetricMode] = useState<"revenue" | "units">("revenue");
  const [dataMode, setDataMode] = useState<"live" | "benchmark">("live");

  const chartData = useMemo(() => {
    const baseRevenue = [28000, 32000, 45000, 38000, 15000, 29000, 34000, 41000, 31050, 48000, 52000, 61000];
    const baseUnits = [320, 390, 540, 410, 120, 310, 360, 440, 330, 510, 590, 710];

    const data = t.months.map((monthName, idx) => {
      let monthRevenue = dataMode === "benchmark" ? baseRevenue[idx] : 0;
      let monthUnits = dataMode === "benchmark" ? baseUnits[idx] : 0;

      sales.forEach((sale) => {
        try {
          const saleDate = new Date(sale.date);
          if (isNaN(saleDate.getTime())) return;
          const saleMonth = saleDate.getMonth();
          
          if (saleMonth === idx) {
            monthRevenue += Number(sale.totalPrice) || 0;
            monthUnits += Number(sale.quantity) || 0;
          }
        } catch {
          // Skip malformed date
        }
      });

      return {
        name: monthName,
        [t.revenueDzd]: Math.round(monthRevenue),
        [t.quantityUnits]: Math.round(monthUnits),
      };
    });

    return data;
  }, [sales, t, dataMode]);

  const stats = useMemo(() => {
    const baseRevenueSum = [28000, 32000, 45000, 38000, 15000, 29000, 34000, 41000, 31050, 48000, 52000, 61000].reduce((a, b) => a + b, 0);
    const baseUnitsSum = [320, 390, 540, 410, 120, 310, 360, 440, 330, 510, 590, 710].reduce((a, b) => a + b, 0);
    const rawTotal = sales.reduce((acc, s) => acc + (Number(s.totalPrice) || 0), 0);
    const baselineTotal = dataMode === "benchmark" ? baseRevenueSum : 0;
    const finalTotalRevenue = rawTotal + baselineTotal;
    const finalSalesCount = sales.length + (dataMode === "benchmark" ? baseUnitsSum : 0);
    const finalAvgValue = finalSalesCount > 0 ? (finalTotalRevenue / finalSalesCount) : 0;

    let topMed = medicines[0]?.name || "Doliprane 1000mg";
    let maxSold = Number(medicines[0]?.timesSold) || 0;
    medicines.forEach(m => {
      const soldCount = Number(m.timesSold) || 0;
      if (soldCount > maxSold) {
        maxSold = soldCount;
        topMed = m.name;
      }
    });

    return {
      revenue: finalTotalRevenue,
      salesCount: finalSalesCount,
      avgInvoice: finalAvgValue,
      topMed: topMed.split("(")[0]
    };
  }, [sales, medicines, dataMode]);

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-slate-900 border border-slate-800 text-white p-3.5 rounded-2xl shadow-xl text-xs space-y-1.5 font-bold" dir={isRtl ? "rtl" : "ltr"}>
          <p className="border-b border-white/10 pb-1 text-slate-300 flex items-center gap-1.5 leading-none">
            <Calendar className="w-3.5 h-3.5 text-emerald-400" />
            <span>{label}</span>
          </p>
          <p className="text-emerald-400 leading-none">
            {metricMode === "revenue" 
              ? `${Number(payload[0].value || 0).toLocaleString()} ${t.currencyUnit}`
              : `${Number(payload[0].value || 0).toLocaleString()} ${t.unitBox}`
            }
          </p>
        </div>
      );
    }
    return null;
  };

  const chartColor = metricMode === "revenue" ? "#059669" : "#4f46e5"; // emerald green for money, indigo for packaging count

  return (
    <div id="monthly-sales-chart-widget" className="bg-white p-6 rounded-3xl border border-slate-100 shadow-xs space-y-6 w-full mt-6" dir={isRtl ? "rtl" : "ltr"}>
      
      {/* Visual Header */}
      <div className={`flex flex-col md:flex-row justify-between items-start md:items-center gap-4 border-b border-slate-100 pb-4`}>
        <div className="space-y-1">
          <h3 className="text-base font-black text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-600 animate-pulse" />
            <span>{t.chartTitle}</span>
          </h3>
          <p className="text-[10px] text-slate-400 font-bold">
            {t.chartSubtitle}
          </p>
        </div>

        {/* Dashboard Actions and Switches */}
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          {/* Style selects */}
          <div className="flex items-center gap-1.5 bg-slate-50 p-1.5 rounded-xl border border-slate-100">
            <span className="text-[10px] font-bold text-slate-400 px-1 hidden lg:inline">{t.chartType}</span>
            <button
              onClick={() => setChartStyle("area")}
              className={`text-[10px] px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                chartStyle === "area" 
                  ? "bg-slate-900 text-white shadow-xs" 
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.areaChart}
            </button>
            <button
              onClick={() => setChartStyle("bar")}
              className={`text-[10px] px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                chartStyle === "bar" 
                  ? "bg-slate-900 text-white shadow-xs" 
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.barChart}
            </button>
            <button
              onClick={() => setChartStyle("line")}
              className={`text-[10px] px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                chartStyle === "line" 
                  ? "bg-slate-900 text-white shadow-xs" 
                  : "text-slate-500 hover:text-slate-800"
              }`}
            >
              {t.lineChart}
            </button>
          </div>

          {/* Metric selector switches */}
          <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-xl border border-slate-200">
            <span className="text-[10px] font-bold text-slate-400 px-1 hidden lg:inline">{t.metricType}</span>
            <button
              onClick={() => setMetricMode("revenue")}
              className={`text-[10px] px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                metricMode === "revenue"
                  ? "bg-emerald-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              💵 {t.revenueDzd}
            </button>
            <button
              onClick={() => setMetricMode("units")}
              className={`text-[10px] px-3 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                metricMode === "units"
                  ? "bg-indigo-600 text-white shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              📦 {t.quantityUnits}
            </button>
          </div>

          {/* Data source toggle (Live DB vs Annual Benchmark) */}
          <div className="flex items-center gap-1 bg-emerald-50/70 p-1.5 rounded-xl border border-emerald-100">
            <button
              type="button"
              onClick={() => setDataMode("live")}
              className={`text-[10px] px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                dataMode === "live"
                  ? "bg-emerald-700 text-white shadow-xs"
                  : "text-emerald-800 hover:bg-emerald-100/70"
              }`}
            >
              ● {t.modeLive}
            </button>
            <button
              type="button"
              onClick={() => setDataMode("benchmark")}
              className={`text-[10px] px-2.5 py-1 rounded-lg font-bold transition-all cursor-pointer ${
                dataMode === "benchmark"
                  ? "bg-slate-800 text-white shadow-xs"
                  : "text-slate-600 hover:bg-slate-200/70"
              }`}
            >
              {t.modeBenchmark}
            </button>
          </div>
        </div>
      </div>

      {/* KPI Stats widgets grid bar */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Revenue DA */}
        <div className="p-4 rounded-2xl bg-emerald-500/5 border border-emerald-500/10 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[10px] text-emerald-800 font-bold block">{t.totalRevenue}</span>
            <span className="text-sm font-black text-emerald-950 font-mono">
              {Math.round(stats.revenue).toLocaleString()} {t.currencyUnit}
            </span>
          </div>
          <DollarSign className="w-8 h-8 text-emerald-600/30" />
        </div>

        {/* Total volume transactions */}
        <div className="p-4 rounded-2xl bg-indigo-500/5 border border-indigo-500/10 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[10px] text-indigo-800 font-bold block">{t.totalSalesCount}</span>
            <span className="text-sm font-black text-indigo-950 font-mono">
              {stats.salesCount.toLocaleString()} {t.unitOp}
            </span>
          </div>
          <ShoppingCart className="w-8 h-8 text-indigo-600/30" />
        </div>

        {/* Avg value basket order */}
        <div className="p-4 rounded-2xl bg-teal-500/5 border border-teal-500/10 flex items-center justify-between">
          <div className="space-y-0.5">
            <span className="text-[10px] text-teal-800 font-bold block">{t.averageInvoiceVal}</span>
            <span className="text-sm font-black text-teal-950 font-mono">
              {Math.round(stats.avgInvoice).toLocaleString()} {t.currencyUnit}
            </span>
          </div>
          <Activity className="w-8 h-8 text-teal-600/30" />
        </div>

        {/* Most demanded product Saidal */}
        <div className="p-4 rounded-2xl bg-purple-500/5 border border-purple-500/10 flex items-center justify-between">
          <div className="space-y-0.5 text-right">
            <span className="text-[10px] text-purple-800 font-bold block">{t.topProduct}</span>
            <span className="text-[10.5px] font-black text-purple-950 truncate max-w-[150px] block">
              {stats.topMed}
            </span>
          </div>
          <Award className="w-8 h-8 text-purple-600/30" />
        </div>
      </div>

      {/* Main chart render stage with absolute responsiveness */}
      <div className="h-80 w-full bg-slate-50/50 p-4 rounded-2xl border border-slate-100 relative overflow-hidden flex items-center justify-center">
        {chartData.length === 0 ? (
          <p className="text-slate-400 text-xs font-bold">{t.noData}</p>
        ) : (
          <ResponsiveContainer width="100%" height="100%">
            {chartStyle === "bar" ? (
              <BarChart
                data={chartData}
                margin={{ top: 20, right: isRtl ? 10 : 30, left: isRtl ? 30 : 10, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="barGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColor} stopOpacity={0.85}/>
                    <stop offset="95%" stopColor={chartColor} stopOpacity={0.3}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis 
                  dataKey="name" 
                  tick={{ fontSize: 9, fill: "#64748b", fontWeight: "bold" }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />
                <YAxis 
                  tick={{ fontSize: 9, fill: "#64748b", fontWeight: 600 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                  label={{ 
                    value: metricMode === "revenue" ? t.yAxisRevenue : t.yAxisQty, 
                    angle: isRtl ? 90 : -90, 
                    position: "insideBottomLeft", 
                    offset: 15,
                    fontSize: 8,
                    fontWeight: "bold",
                    fill: "#94a3b8"
                  }}
                  orientation={isRtl ? "right" : "left"}
                />
                <Tooltip content={<CustomTooltip />} cursor={{ fill: "rgba(0,0,0,0.02)" }} />
                <Bar 
                  dataKey={metricMode === "revenue" ? t.revenueDzd : t.quantityUnits} 
                  fill="url(#barGlow)"
                  radius={[8, 8, 0, 0]} 
                  barSize={24}
                />
              </BarChart>
            ) : chartStyle === "line" ? (
              <LineChart
                data={chartData}
                margin={{ top: 20, right: isRtl ? 10 : 30, left: isRtl ? 30 : 10, bottom: 5 }}
              >
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis 
                  dataKey="name" 
                  tick={{ fontSize: 9, fill: "#64748b", fontWeight: "bold" }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />
                <YAxis 
                  tick={{ fontSize: 9, fill: "#64748b", fontWeight: 600 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                  label={{ 
                    value: metricMode === "revenue" ? t.yAxisRevenue : t.yAxisQty, 
                    angle: isRtl ? 90 : -90, 
                    position: "insideBottomLeft", 
                    offset: 15,
                    fontSize: 8,
                    fontWeight: "bold",
                    fill: "#94a3b8"
                  }}
                  orientation={isRtl ? "right" : "left"}
                />
                <Tooltip content={<CustomTooltip />} />
                <Line 
                  type="monotone" 
                  dataKey={metricMode === "revenue" ? t.revenueDzd : t.quantityUnits} 
                  stroke={chartColor} 
                  strokeWidth={3}
                  dot={{ r: 4, stroke: "#ffffff", strokeWidth: 1.5, fill: chartColor }}
                  activeDot={{ r: 6, stroke: "#ffffff", strokeWidth: 2, fill: chartColor }}
                />
              </LineChart>
            ) : (
              <AreaChart
                data={chartData}
                margin={{ top: 20, right: isRtl ? 10 : 30, left: isRtl ? 30 : 10, bottom: 5 }}
              >
                <defs>
                  <linearGradient id="areaGlow" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor={chartColor} stopOpacity={0.4}/>
                    <stop offset="95%" stopColor={chartColor} stopOpacity={0.0}/>
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                <XAxis 
                  dataKey="name" 
                  tick={{ fontSize: 9, fill: "#64748b", fontWeight: "bold" }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                />
                <YAxis 
                  tick={{ fontSize: 9, fill: "#64748b", fontWeight: 600 }}
                  axisLine={{ stroke: "#cbd5e1" }}
                  tickLine={false}
                  label={{ 
                    value: metricMode === "revenue" ? t.yAxisRevenue : t.yAxisQty, 
                    angle: isRtl ? 90 : -90, 
                    position: "insideBottomLeft", 
                    offset: 15,
                    fontSize: 8,
                    fontWeight: "bold",
                    fill: "#94a3b8"
                  }}
                  orientation={isRtl ? "right" : "left"}
                />
                <Tooltip content={<CustomTooltip />} />
                <Area 
                  type="monotone" 
                  dataKey={metricMode === "revenue" ? t.revenueDzd : t.quantityUnits} 
                  stroke={chartColor} 
                  strokeWidth={2.5}
                  fillOpacity={1} 
                  fill="url(#areaGlow)" 
                />
              </AreaChart>
            )}
          </ResponsiveContainer>
        )}
      </div>

      {/* Verification footer sign-off */}
      <div className="flex justify-between items-center text-[9px] text-slate-400 font-extrabold border-t border-slate-100 pt-3 uppercase tracking-wide">
        <span>SauverPharm Analytics Module</span>
        <span>{t.sourceLabel}</span>
      </div>

    </div>
  );
}
