import { Medicine, RegionalIntelligenceReport, StockMovement } from "../types";

export type ExportLanguage = "ar" | "fr" | "en";

export interface InventoryExportSummary {
  count: number;
  totalUnits: number;
  totalValue: number;
  expiredCount: number;
  expiredValue: number;
  nearExpiryCount: number;
  nearExpiryValue: number;
  outOfStockCount: number;
  fileName: string;
}

const labels = {
  ar: {
    sheetInventory: "جرد المخزون",
    sheetSummary: "ملخص الجرد السنوي",
    reportTitle: "تقرير الجرد السنوي للأدوية والمخزون — منصة SauverPharm DZ",
    generatedAt: "تاريخ التصدير:",
    scopeAll: "النطاق: كامل المخزون المسجل",
    scopeFiltered: "النطاق: القائمة المصفّاة حالياً",
    headers: [
      "#",
      "المعرف",
      "اسم الدواء",
      "الشركة المصنعة",
      "التصنيف",
      "الباركود",
      "موقع الرف",
      "استعجالي",
      "الكمية المتوفرة",
      "سعر الوحدة (دج)",
      "القيمة الإجمالية (دج)",
      "تاريخ الصلاحية",
      "حالة الصلاحية",
      "الكمية المباعة",
    ],
    totalRowLabel: "الإجمالي العام للجرد",
    yes: "نعم",
    no: "لا",
    categories: {
      chronic: "أمراض مزمنة",
      emergency: "أدوية استعجالية",
      antibiotic: "مضادات حيوية",
      cardiac: "القلب والشرايين",
      general: "عام ومسكنات",
    } as Record<string, string>,
    statusExpired: "منتهي الصلاحية",
    statusNear: "قارب على الانتهاء (<=90 يوم)",
    statusSafe: "صالح وآمن",
    statusUnknown: "غير محدد",
    summaryTitle: "ملخص الجرد السنوي وتقييم المخزون",
    summaryMetric: "المؤشر",
    summaryValue: "القيمة / العدد",
    metricTotalSkus: "إجمالي الأصناف الدوائية",
    metricTotalUnits: "إجمالي الوحدات (علبة)",
    metricTotalValue: "القيمة الإجمالية للمخزون (دج)",
    metricSafeValue: "قيمة المخزون الصالح للتداول (دج)",
    metricExpiredCount: "عدد الأدوية منتهية الصلاحية",
    metricExpiredValue: "قيمة الخسائر / منتهي الصلاحية (دج)",
    metricNearCount: "أدوية تقارب على الانتهاء (<=90 يوم)",
    metricNearValue: "قيمة المخزون القريب من الانتهاء (دج)",
    metricOutOfStock: "أصناف نافدة من المخزون (كمية = 0)",
    categoryBreakdownTitle: "توزيع الجرد حسب التصنيف الدوائي",
    catColSkus: "عدد الأصناف",
    catColQty: "إجمالي الكمية",
    catColVal: "القيمة المالية (دج)",
  },
  fr: {
    sheetInventory: "Inventaire Stock",
    sheetSummary: "Résumé Annuel",
    reportTitle: "Rapport d'Inventaire Annuel des Médicaments — SauverPharm DZ",
    generatedAt: "Date d'export :",
    scopeAll: "Périmètre : Stock complet",
    scopeFiltered: "Périmètre : Liste filtrée",
    headers: [
      "#",
      "ID",
      "Nom du médicament",
      "Fabricant",
      "Catégorie",
      "Code-barres",
      "Emplacement",
      "Urgence",
      "Quantité",
      "Prix unitaire (DZD)",
      "Valeur totale (DZD)",
      "Date d'expiration",
      "Statut péremption",
      "Quantité vendue",
    ],
    totalRowLabel: "TOTAL INVENTAIRE",
    yes: "Oui",
    no: "Non",
    categories: {
      chronic: "Maladies chroniques",
      emergency: "Urgences",
      antibiotic: "Antibiotiques",
      cardiac: "Cardiologie",
      general: "Soins généraux",
    } as Record<string, string>,
    statusExpired: "Périmé",
    statusNear: "Proche expiration (<=90j)",
    statusSafe: "Valide",
    statusUnknown: "Non défini",
    summaryTitle: "Synthèse d'Inventaire Annuel",
    summaryMetric: "Indicateur",
    summaryValue: "Valeur / Nombre",
    metricTotalSkus: "Nombre total de références",
    metricTotalUnits: "Total des unités en stock",
    metricTotalValue: "Valeur totale du stock (DZD)",
    metricSafeValue: "Valeur du stock valide (DZD)",
    metricExpiredCount: "Médicaments périmés",
    metricExpiredValue: "Valeur des pertes périmées (DZD)",
    metricNearCount: "Proches de l'expiration (<=90j)",
    metricNearValue: "Valeur à risque (<90j) (DZD)",
    metricOutOfStock: "Ruptures de stock (Qté = 0)",
    categoryBreakdownTitle: "Répartition par Catégorie",
    catColSkus: "Références",
    catColQty: "Quantité totale",
    catColVal: "Valeur totale (DZD)",
  },
  en: {
    sheetInventory: "Inventory Stock",
    sheetSummary: "Annual Summary",
    reportTitle: "Annual Pharmacy Inventory Report — SauverPharm DZ",
    generatedAt: "Exported on:",
    scopeAll: "Scope: Full Inventory",
    scopeFiltered: "Scope: Filtered View",
    headers: [
      "#",
      "ID",
      "Medicine Name",
      "Manufacturer",
      "Category",
      "Barcode",
      "Rack Location",
      "Emergency",
      "Quantity",
      "Unit Price (DZD)",
      "Total Value (DZD)",
      "Expiry Date",
      "Expiry Status",
      "Units Sold",
    ],
    totalRowLabel: "INVENTORY TOTAL",
    yes: "Yes",
    no: "No",
    categories: {
      chronic: "Chronic",
      emergency: "Emergency",
      antibiotic: "Antibiotics",
      cardiac: "Cardiac",
      general: "General",
    } as Record<string, string>,
    statusExpired: "Expired",
    statusNear: "Near Expiry (<=90d)",
    statusSafe: "Valid / Safe",
    statusUnknown: "Unknown",
    summaryTitle: "Annual Stocktaking Summary",
    summaryMetric: "Metric",
    summaryValue: "Value / Count",
    metricTotalSkus: "Total Medicine SKUs",
    metricTotalUnits: "Total Stock Units",
    metricTotalValue: "Total Inventory Value (DZD)",
    metricSafeValue: "Valid Stock Valuation (DZD)",
    metricExpiredCount: "Expired Medicines Count",
    metricExpiredValue: "Expired Loss Value (DZD)",
    metricNearCount: "Near-Expiry Count (<=90d)",
    metricNearValue: "Near-Expiry Risk Value (DZD)",
    metricOutOfStock: "Out-of-Stock Items (Qty = 0)",
    categoryBreakdownTitle: "Category Breakdown",
    catColSkus: "SKUs",
    catColQty: "Total Units",
    catColVal: "Total Value (DZD)",
  },
};

function sanitizeFormulaPrefix(value: unknown): string {
  const str = String(value ?? "");
  if (/^[=+\-@\t\r]/.test(str)) {
    return `'${str}`;
  }
  return str;
}

function escapeXml(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function getExpiryState(expiryDate: string, nowTs: number): "expired" | "near" | "safe" | "unknown" {
  const ts = new Date(expiryDate).getTime();
  if (isNaN(ts)) return "unknown";
  const diffDays = Math.ceil((ts - nowTs) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return "expired";
  if (diffDays <= 90) return "near";
  return "safe";
}

function computeInventoryMetrics(medicines: Medicine[], lang: ExportLanguage) {
  const t = labels[lang] || labels.ar;
  const nowTs = Date.now();

  let totalUnits = 0;
  let totalValue = 0;
  let expiredCount = 0;
  let expiredValue = 0;
  let nearExpiryCount = 0;
  let nearExpiryValue = 0;
  let outOfStockCount = 0;

  const categoryStats: Record<string, { label: string; skus: number; qty: number; val: number }> = {};

  const rows = medicines.map((m, idx) => {
    const qty = Math.max(0, Number(m.quantity) || 0);
    const unitPrice = Math.max(0, Number(m.price) || 0);
    const lineValue = qty * unitPrice;
    const sold = Math.max(0, Number(m.timesSold) || 0);
    const expState = getExpiryState(m.expiryDate, nowTs);
    const expLabel =
      expState === "expired"
        ? t.statusExpired
        : expState === "near"
        ? t.statusNear
        : expState === "safe"
        ? t.statusSafe
        : t.statusUnknown;
    const catLabel = t.categories[m.category] || m.category || t.categories.general;

    totalUnits += qty;
    totalValue += lineValue;
    if (qty === 0) outOfStockCount += 1;
    if (expState === "expired") {
      expiredCount += 1;
      expiredValue += lineValue;
    } else if (expState === "near") {
      nearExpiryCount += 1;
      nearExpiryValue += lineValue;
    }

    if (!categoryStats[m.category]) {
      categoryStats[m.category] = { label: catLabel, skus: 0, qty: 0, val: 0 };
    }
    categoryStats[m.category].skus += 1;
    categoryStats[m.category].qty += qty;
    categoryStats[m.category].val += lineValue;

    return {
      index: idx + 1,
      id: m.id,
      name: m.name,
      manufacturer: m.manufacturer,
      categoryLabel: catLabel,
      barcode: m.barcode || "",
      rackLocation: m.rackLocation || "—",
      emergencyLabel: m.isEmergency ? t.yes : t.no,
      qty,
      unitPrice,
      lineValue,
      expiryDate: m.expiryDate || "—",
      expState,
      expLabel,
      sold,
    };
  });

  const safeValue = Math.max(0, totalValue - expiredValue);

  return {
    rows,
    totalUnits,
    totalValue,
    safeValue,
    expiredCount,
    expiredValue,
    nearExpiryCount,
    nearExpiryValue,
    outOfStockCount,
    categoryStats: Object.values(categoryStats),
  };
}

function triggerDownload(blob: Blob, fileName: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportInventoryToCsv(
  medicines: Medicine[],
  lang: ExportLanguage = "ar",
  isFiltered = false
): InventoryExportSummary {
  const t = labels[lang] || labels.ar;
  const metrics = computeInventoryMetrics(medicines, lang);
  const dateStamp = new Date().toISOString().split("T")[0];
  const fileName = `SauverPharm_Inventory_${isFiltered ? "Filtered_" : "Annual_"}${dateStamp}.csv`;

  const escapeCsv = (val: unknown) =>
    `"${sanitizeFormulaPrefix(val).replace(/"/g, '""')}"`;

  const dataRows = metrics.rows.map((r) =>
    [
      r.index,
      r.id,
      r.name,
      r.manufacturer,
      r.categoryLabel,
      r.barcode,
      r.rackLocation,
      r.emergencyLabel,
      r.qty,
      r.unitPrice.toFixed(2),
      r.lineValue.toFixed(2),
      r.expiryDate,
      r.expLabel,
      r.sold,
    ]
      .map(escapeCsv)
      .join(",")
  );

  const totalSold = metrics.rows.reduce((acc, r) => acc + r.sold, 0);
  const summaryRow = [
    "",
    "",
    t.totalRowLabel,
    "",
    "",
    "",
    "",
    "",
    metrics.totalUnits,
    "",
    metrics.totalValue.toFixed(2),
    "",
    `${medicines.length} SKUs`,
    totalSold,
  ]
    .map(escapeCsv)
    .join(",");

  const csvContent =
    "\uFEFF" +
    [t.headers.map(escapeCsv).join(","), ...dataRows, summaryRow].join("\n");

  const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
  triggerDownload(blob, fileName);

  return {
    count: medicines.length,
    totalUnits: metrics.totalUnits,
    totalValue: metrics.totalValue,
    expiredCount: metrics.expiredCount,
    expiredValue: metrics.expiredValue,
    nearExpiryCount: metrics.nearExpiryCount,
    nearExpiryValue: metrics.nearExpiryValue,
    outOfStockCount: metrics.outOfStockCount,
    fileName,
  };
}

export function exportInventoryToExcel(
  medicines: Medicine[],
  lang: ExportLanguage = "ar",
  isFiltered = false
): InventoryExportSummary {
  const t = labels[lang] || labels.ar;
  const metrics = computeInventoryMetrics(medicines, lang);
  const now = new Date();
  const dateStamp = now.toISOString().split("T")[0];
  const timestampStr = now.toLocaleString(lang === "ar" ? "ar-DZ" : lang === "fr" ? "fr-DZ" : "en-US");
  const fileName = `SauverPharm_Inventory_${isFiltered ? "Filtered_" : "Annual_"}${dateStamp}.xls`;
  const isRtl = lang === "ar" ? "1" : "0";

  const colWidths = [42, 72, 210, 115, 115, 110, 82, 72, 88, 95, 115, 92, 138, 88];
  const headerCells = t.headers
    .map(
      (h) =>
        `<Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(h)}</Data></Cell>`
    )
    .join("");

  const firstDataRowIdx = 4;
  const lastDataRowIdx = firstDataRowIdx + metrics.rows.length - 1;

  const bodyRowsXml = metrics.rows
    .map((r, i) => {
      const baseStyle = i % 2 === 1 ? "RowAlt" : "Row";
      const numStyle = i % 2 === 1 ? "NumAlt" : "Num";
      const curStyle = i % 2 === 1 ? "CurrencyAlt" : "Currency";
      const qtyStyle = r.qty === 0 ? "BadgeDanger" : r.qty <= 5 ? "BadgeWarn" : numStyle;
      const statusStyle =
        r.expState === "expired"
          ? "BadgeDanger"
          : r.expState === "near"
          ? "BadgeWarn"
          : "BadgeSafe";

      return `<Row ss:Height="22">
        <Cell ss:StyleID="${numStyle}"><Data ss:Type="Number">${r.index}</Data></Cell>
        <Cell ss:StyleID="${baseStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaPrefix(r.id))}</Data></Cell>
        <Cell ss:StyleID="${baseStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaPrefix(r.name))}</Data></Cell>
        <Cell ss:StyleID="${baseStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaPrefix(r.manufacturer))}</Data></Cell>
        <Cell ss:StyleID="${baseStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaPrefix(r.categoryLabel))}</Data></Cell>
        <Cell ss:StyleID="${baseStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaPrefix(r.barcode))}</Data></Cell>
        <Cell ss:StyleID="${baseStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaPrefix(r.rackLocation))}</Data></Cell>
        <Cell ss:StyleID="${baseStyle}"><Data ss:Type="String">${escapeXml(r.emergencyLabel)}</Data></Cell>
        <Cell ss:StyleID="${qtyStyle}"><Data ss:Type="Number">${r.qty}</Data></Cell>
        <Cell ss:StyleID="${curStyle}"><Data ss:Type="Number">${r.unitPrice.toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="${curStyle}"><Data ss:Type="Number">${r.lineValue.toFixed(2)}</Data></Cell>
        <Cell ss:StyleID="${baseStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaPrefix(r.expiryDate))}</Data></Cell>
        <Cell ss:StyleID="${statusStyle}"><Data ss:Type="String">${escapeXml(r.expLabel)}</Data></Cell>
        <Cell ss:StyleID="${numStyle}"><Data ss:Type="Number">${r.sold}</Data></Cell>
      </Row>`;
    })
    .join("\n");

  const hasRows = metrics.rows.length > 0;
  const qtyFormula = hasRows ? `=SUM(R${firstDataRowIdx}C9:R${lastDataRowIdx}C9)` : "";
  const valFormula = hasRows ? `=SUM(R${firstDataRowIdx}C11:R${lastDataRowIdx}C11)` : "";
  const soldFormula = hasRows ? `=SUM(R${firstDataRowIdx}C14:R${lastDataRowIdx}C14)` : "";

  const totalRowXml = `<Row ss:Height="26">
    <Cell ss:StyleID="TotalRow" ss:MergeAcross="7"><Data ss:Type="String">${escapeXml(t.totalRowLabel)} (${medicines.length})</Data></Cell>
    <Cell ss:StyleID="TotalNum"${qtyFormula ? ` ss:Formula="${qtyFormula}"` : ""}><Data ss:Type="Number">${metrics.totalUnits}</Data></Cell>
    <Cell ss:StyleID="TotalRow"><Data ss:Type="String">—</Data></Cell>
    <Cell ss:StyleID="TotalCurrency"${valFormula ? ` ss:Formula="${valFormula}"` : ""}><Data ss:Type="Number">${metrics.totalValue.toFixed(2)}</Data></Cell>
    <Cell ss:StyleID="TotalRow" ss:MergeAcross="1"><Data ss:Type="String">${escapeXml(dateStamp)}</Data></Cell>
    <Cell ss:StyleID="TotalNum"${soldFormula ? ` ss:Formula="${soldFormula}"` : ""}><Data ss:Type="Number">${metrics.rows.reduce((a, b) => a + b.sold, 0)}</Data></Cell>
  </Row>`;

  const summaryMetricsRows = [
    [t.metricTotalSkus, medicines.length, "Number", "Num"],
    [t.metricTotalUnits, metrics.totalUnits, "Number", "Num"],
    [t.metricTotalValue, Number(metrics.totalValue.toFixed(2)), "Number", "Currency"],
    [t.metricSafeValue, Number(metrics.safeValue.toFixed(2)), "Number", "Currency"],
    [t.metricExpiredCount, metrics.expiredCount, "Number", "BadgeDanger"],
    [t.metricExpiredValue, Number(metrics.expiredValue.toFixed(2)), "Number", "BadgeDanger"],
    [t.metricNearCount, metrics.nearExpiryCount, "Number", "BadgeWarn"],
    [t.metricNearValue, Number(metrics.nearExpiryValue.toFixed(2)), "Number", "BadgeWarn"],
    [t.metricOutOfStock, metrics.outOfStockCount, "Number", "BadgeDanger"],
  ]
    .map(
      ([label, val, type, style]) => `<Row ss:Height="22">
        <Cell ss:StyleID="Row"><Data ss:Type="String">${escapeXml(label)}</Data></Cell>
        <Cell ss:StyleID="${style}"><Data ss:Type="${type}">${val}</Data></Cell>
      </Row>`
    )
    .join("\n");

  const categoryRowsXml = metrics.categoryStats
    .map(
      (cat, idx) => `<Row ss:Height="22">
        <Cell ss:StyleID="${idx % 2 === 1 ? "RowAlt" : "Row"}"><Data ss:Type="String">${escapeXml(cat.label)}</Data></Cell>
        <Cell ss:StyleID="${idx % 2 === 1 ? "NumAlt" : "Num"}"><Data ss:Type="Number">${cat.skus}</Data></Cell>
        <Cell ss:StyleID="${idx % 2 === 1 ? "NumAlt" : "Num"}"><Data ss:Type="Number">${cat.qty}</Data></Cell>
        <Cell ss:StyleID="${idx % 2 === 1 ? "CurrencyAlt" : "Currency"}"><Data ss:Type="Number">${cat.val.toFixed(2)}</Data></Cell>
      </Row>`
    )
    .join("\n");

  const workbookXml = `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:html="http://www.w3.org/TR/REC-html40">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Color="#1E293B"/>
  </Style>
  <Style ss:ID="Title">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="14" ss:Bold="1" ss:Color="#064E3B"/>
   <Interior ss:Color="#ECFDF5" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="Subtitle">
   <Alignment ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Italic="1" ss:Color="#475569"/>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="Header">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center" ss:WrapText="1"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="2" ss:Color="#047857"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#FFFFFF"/>
   <Interior ss:Color="#065F46" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="Row">
   <Alignment ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
  </Style>
  <Style ss:ID="RowAlt">
   <Alignment ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="Num">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <NumberFormat ss:Format="#,##0"/>
  </Style>
  <Style ss:ID="NumAlt">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="#,##0"/>
  </Style>
  <Style ss:ID="Currency">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <NumberFormat ss:Format="#,##0.00"/>
  </Style>
  <Style ss:ID="CurrencyAlt">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="#,##0.00"/>
  </Style>
  <Style ss:ID="BadgeSafe">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#065F46"/>
   <Interior ss:Color="#D1FAE5" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="BadgeWarn">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#92400E"/>
   <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="BadgeDanger">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Borders>
    <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
   </Borders>
   <Font ss:FontName="Calibri" ss:Size="10" ss:Bold="1" ss:Color="#9F1239"/>
   <Interior ss:Color="#FFE4E6" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="TotalRow">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#064E3B"/>
   <Interior ss:Color="#D1FAE5" ss:Pattern="Solid"/>
  </Style>
  <Style ss:ID="TotalNum">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#064E3B"/>
   <Interior ss:Color="#D1FAE5" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="#,##0"/>
  </Style>
  <Style ss:ID="TotalCurrency">
   <Alignment ss:Horizontal="Center" ss:Vertical="Center"/>
   <Font ss:FontName="Calibri" ss:Size="11" ss:Bold="1" ss:Color="#064E3B"/>
   <Interior ss:Color="#D1FAE5" ss:Pattern="Solid"/>
   <NumberFormat ss:Format="#,##0.00"/>
  </Style>
 </Styles>
 <Worksheet ss:Name="${escapeXml(t.sheetInventory)}" ss:RightToLeft="${isRtl}">
  <Table>
   ${colWidths.map((w) => `<Column ss:Width="${w}"/>`).join("\n   ")}
   <Row ss:Height="28">
    <Cell ss:StyleID="Title" ss:MergeAcross="13"><Data ss:Type="String">${escapeXml(t.reportTitle)}</Data></Cell>
   </Row>
   <Row ss:Height="20">
    <Cell ss:StyleID="Subtitle" ss:MergeAcross="6"><Data ss:Type="String">${escapeXml(`${t.generatedAt} ${timestampStr}`)}</Data></Cell>
    <Cell ss:StyleID="Subtitle" ss:MergeAcross="6"><Data ss:Type="String">${escapeXml(isFiltered ? t.scopeFiltered : t.scopeAll)}</Data></Cell>
   </Row>
   <Row ss:Height="26">
    ${headerCells}
   </Row>
   ${bodyRowsXml}
   ${totalRowXml}
  </Table>
 </Worksheet>
 <Worksheet ss:Name="${escapeXml(t.sheetSummary)}" ss:RightToLeft="${isRtl}">
  <Table>
   <Column ss:Width="260"/>
   <Column ss:Width="150"/>
   <Column ss:Width="130"/>
   <Column ss:Width="150"/>
   <Row ss:Height="28">
    <Cell ss:StyleID="Title" ss:MergeAcross="3"><Data ss:Type="String">${escapeXml(t.summaryTitle)}</Data></Cell>
   </Row>
   <Row ss:Height="24">
    <Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(t.summaryMetric)}</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(t.summaryValue)}</Data></Cell>
   </Row>
   ${summaryMetricsRows}
   <Row ss:Height="16"/>
   <Row ss:Height="26">
    <Cell ss:StyleID="Title" ss:MergeAcross="3"><Data ss:Type="String">${escapeXml(t.categoryBreakdownTitle)}</Data></Cell>
   </Row>
   <Row ss:Height="24">
    <Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(t.headers[4])}</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(t.catColSkus)}</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(t.catColQty)}</Data></Cell>
    <Cell ss:StyleID="Header"><Data ss:Type="String">${escapeXml(t.catColVal)}</Data></Cell>
   </Row>
   ${categoryRowsXml}
  </Table>
 </Worksheet>
</Workbook>`;

  const blob = new Blob(["\uFEFF" + workbookXml], {
    type: "application/vnd.ms-excel;charset=utf-8;",
  });
  triggerDownload(blob, fileName);

  return {
    count: medicines.length,
    totalUnits: metrics.totalUnits,
    totalValue: metrics.totalValue,
    expiredCount: metrics.expiredCount,
    expiredValue: metrics.expiredValue,
    nearExpiryCount: metrics.nearExpiryCount,
    nearExpiryValue: metrics.nearExpiryValue,
    outOfStockCount: metrics.outOfStockCount,
    fileName,
  };
}

export function exportMovementsToCsv(
  movements: StockMovement[],
  lang: ExportLanguage = "ar"
): string {
  const dateStamp = new Date().toISOString().split("T")[0];
  const fileName = `SauverPharm_Movements_${dateStamp}.csv`;
  const headers =
    lang === "fr"
      ? ["Date", "Médicament", "Type", "Delta", "Avant", "Après", "Lot", "Péremption", "Acteur", "Motif"]
      : lang === "en"
        ? ["Date", "Medicine", "Type", "Delta", "Prev Qty", "New Qty", "Batch", "Expiry", "Actor", "Reason"]
        : ["التاريخ", "الدواء", "نوع الحركة", "التغير", "الرصيد السابق", "الرصيد الجديد", "رقم الدفعة", "الصلاحية", "المنفذ", "السبب"];

  const esc = (v: unknown) => `"${sanitizeFormulaPrefix(v).replace(/"/g, '""')}"`;
  const rows = movements.map((m) =>
    [
      m.createdAt,
      m.medicineName,
      m.type,
      m.quantityDelta,
      m.previousQuantity,
      m.newQuantity,
      m.batchNumber || "",
      m.expiryDate || "",
      m.actorName,
      m.reason || "",
    ]
      .map(esc)
      .join(",")
  );
  const csvContent = "\uFEFF" + [headers.map(esc).join(","), ...rows].join("\n");
  triggerDownload(new Blob([csvContent], { type: "text/csv;charset=utf-8;" }), fileName);
  return fileName;
}

export function exportRegionalReportToCsv(
  report: RegionalIntelligenceReport,
  lang: ExportLanguage = "ar"
): string {
  const dateStamp = new Date().toISOString().split("T")[0];
  const fileName = `SauverPharm_Regional_Report_${dateStamp}.csv`;
  const headers =
    lang === "fr"
      ? [
          "Commune",
          "Pharmacies",
          "Demandes",
          "Recherches non confirmées",
          "Ruptures confirmées",
          "Taux indisponibilité (%)",
          "Couverture moyenne (j)",
          "Statut épistémique",
          "Fiabilité",
          "Synthèse",
        ]
      : lang === "en"
        ? [
            "Commune",
            "Pharmacies",
            "Demand Events",
            "Unconfirmed Searches",
            "Confirmed Shortages",
            "Unavailability (%)",
            "Avg Coverage (d)",
            "Epistemic Status",
            "Reliability",
            "Insight",
          ]
        : [
            "البلدية",
            "الصيدليات",
            "أحداث الطلب",
            "بحث غير مؤكد",
            "شح مؤكد",
            "معدل عدم التوفر (%)",
            "متوسط الكفاية (يوم)",
            "التصنيف",
            "الموثوقية",
            "التوصية",
          ];

  const esc = (v: unknown) => `"${sanitizeFormulaPrefix(v).replace(/"/g, '""')}"`;
  const rows = report.communeIndicators.map((c) =>
    [
      c.commune,
      c.pharmacyCount,
      c.demandEvents,
      c.unconfirmedSearchCount,
      c.confirmedShortageCount,
      c.unavailabilityRate,
      c.avgDaysOfCoverage,
      c.epistemicStatus,
      c.reliabilityLevel,
      c.decisionInsight,
    ]
      .map(esc)
      .join(",")
  );
  const csvContent = "\uFEFF" + [headers.map(esc).join(","), ...rows].join("\n");
  triggerDownload(new Blob([csvContent], { type: "text/csv;charset=utf-8;" }), fileName);
  return fileName;
}

