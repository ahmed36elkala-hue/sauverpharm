/**
 * Procedural SVG-based Medicine Package Box generator modeling Saidal (الجزائر).
 * Returns a base64 encoded SVG data URL representing a professional pharmaceutical carton.
 */
export function generateSaidalBox(
  name: string,
  manufacturer: string = "Saidal",
  category: "chronic" | "emergency" | "antibiotic" | "general" | "cardiac" | string = "general",
  barcode: string = "3400935570535"
): string {
  // Map category to medicine package theme color
  let primaryColor = "#059669"; // Emerald (General)
  let categoryLabelFr = "USAGE GENERAL";
  let categoryLabelAr = "استعمال عام";
  
  if (category === "emergency") {
    primaryColor = "#e11d48"; // Rose 600
    categoryLabelFr = "URGENCE VITALE";
    categoryLabelAr = "علاج استعجالي";
  } else if (category === "chronic") {
    primaryColor = "#2563eb"; // Blue 600
    categoryLabelFr = "MALADIE CHRONIQUE";
    categoryLabelAr = "دواء الأمراض المزمنة";
  } else if (category === "antibiotic") {
    primaryColor = "#d97706"; // Amber 600
    categoryLabelFr = "ANTIBIOTIQUE";
    categoryLabelAr = "مضاد حيوي";
  } else if (category === "cardiac") {
    primaryColor = "#9333ea"; // Purple 600
    categoryLabelFr = "CARDIOLOGIE";
    categoryLabelAr = "طب القلب والشرايين";
  }

  // Sanitize names
  const medNameClean = name ? name.split("(")[0].trim() : "Doliprane 1000g";
  const medNameArabic = name && name.includes("(") 
    ? name.substring(name.indexOf("(") + 1, name.indexOf(")")).trim() 
    : "صيدال الجزائر";

  const manufacturerText = (manufacturer || "SAIDAL GROUP").toUpperCase();

  // Create SVG string
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 200" width="300" height="200">
    <!-- Definition of glowing elements and shadows -->
    <defs>
      <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" style="stop-color:#ffffff;stop-opacity:1" />
        <stop offset="100%" style="stop-color:#f8fafc;stop-opacity:1" />
      </linearGradient>
      <linearGradient id="brandGrad" x1="0%" y1="0%" x2="100%" y2="0%">
        <stop offset="0%" style="stop-color:#1e40af;stop-opacity:1" />
        <stop offset="100%" style="stop-color:#2563eb;stop-opacity:1" />
      </linearGradient>
    </defs>
    
    <!-- Outer Card board border -->
    <rect width="300" height="200" fill="url(#grad)" rx="14" />
    <rect width="292" height="192" x="4" y="4" rx="10" fill="none" stroke="#e2e8f0" stroke-width="1.5" />
    
    <!-- Wave graphics mimicking Saidal's iconic white-blue packaging wave -->
    <path d="M 4,4 L 296,4 L 296,55 Q 180,75 120,45 Q 60,15 4,50 Z" fill="${primaryColor}" opacity="0.1" />
    <path d="M 4,4 L 280,4 L 280,48 Q 160,65 100,38 Q 40,10 4,40 Z" fill="url(#brandGrad)" />
    
    <!-- White brand crest accent on the top left -->
    <circle cx="28" cy="24" r="10" fill="#ffffff" opacity="0.3" />
    <path d="M 23,24 L 27,28 L 33,20" stroke="#ffffff" stroke-width="2" fill="none" stroke-linecap="round" />
    
    <!-- Brand Name (Saidal Group) -->
    <text x="45" y="28" font-family="'Inter', system-ui, sans-serif" font-weight="900" font-size="11" fill="#ffffff" letter-spacing="0.5">SAIDAL GROUPE</text>
    
    <!-- Main French Label in center -->
    <text x="15" y="94" font-family="'Inter', system-ui, sans-serif" font-weight="800" font-size="16" fill="#0f172a">${medNameClean}</text>
    
    <!-- Main Arabic Translation Label in Center Left -->
    <text x="285" y="94" font-family="system-ui, sans-serif" font-weight="bold" font-size="16" fill="#1e293b" text-anchor="end">${medNameArabic}</text>
    
    <!-- Subtitles and dosages -->
    <text x="15" y="112" font-family="'Inter', system-ui, sans-serif" font-weight="600" font-size="9" fill="#64748b" letter-spacing="0.5">${categoryLabelFr} • COMPRIMÉ</text>
    <text x="285" y="112" font-family="system-ui, sans-serif" font-weight="600" font-size="9" fill="#64748b" text-anchor="end">${categoryLabelAr} • أقراص</text>
    
    <!-- Decorative pharmaceutical graphic layout -->
    <rect x="15" y="124" width="270" height="3" fill="${primaryColor}" rx="1.5" />
    
    <!-- Left Info: Official Ministry Approval Sticker -->
    <g transform="translate(15, 136)">
      <rect width="65" height="42" rx="6" fill="#ffffff" stroke="#cbd5e1" stroke-width="1" />
      <text x="32.5" y="12" font-family="system-ui, sans-serif" font-weight="bold" font-size="6.5" fill="${primaryColor}" text-anchor="middle">وزارة الصحة</text>
      <text x="32.5" y="22" font-family="system-ui, sans-serif" font-weight="medium" font-size="5" fill="#64748b" text-anchor="middle">مراقب ومعتمد</text>
      <text x="32.5" y="32" font-family="'Inter', system-ui, sans-serif" font-weight="700" font-size="5" fill="#1e40af" text-anchor="middle" letter-spacing="0.3">MSP ALGERIA</text>
      <!-- Green check icon -->
      <circle cx="55" cy="12" r="3" fill="#10b981" />
    </g>
    
    <!-- Right Info: Authenticity bar code -->
    <g transform="translate(195, 136)">
      <!-- Fake bar visual lines -->
      <rect x="10" y="2" width="2" height="24" fill="#0f172a" />
      <rect x="14" y="2" width="1" height="24" fill="#0f172a" />
      <rect x="16" y="2" width="3" height="24" fill="#0f172a" />
      <rect x="21" y="2" width="1" height="24" fill="#0f172a" />
      <rect x="24" y="2" width="4" height="24" fill="#0f172a" />
      <rect x="30" y="2" width="2" height="24" fill="#0f172a" />
      <rect x="34" y="2" width="1" height="24" fill="#0f172a" />
      <rect x="37" y="2" width="3" height="24" fill="#0f172a" />
      <rect x="42" y="2" width="1" height="24" fill="#0f172a" />
      <rect x="45" y="2" width="2" height="24" fill="#0f172a" />
      <rect x="49" y="2" width="3" height="24" fill="#0f172a" />
      <rect x="54" y="2" width="1" height="24" fill="#0f172a" />
      <rect x="57" y="2" width="2" height="24" fill="#0f172a" />
      <rect x="61" y="2" width="4" height="24" fill="#0f172a" />
      <rect x="67" y="2" width="1" height="24" fill="#0f172a" />
      <rect x="70" y="2" width="2" height="24" fill="#0f172a" />
      <rect x="74" y="2" width="3" height="24" fill="#0f172a" />
      <rect x="79" y="2" width="1" height="24" fill="#0f172a" />
      
      <text x="45" y="34" font-family="'Courier New', monospace" font-size="7.5" font-weight="bold" fill="#334155" text-anchor="middle">${barcode}</text>
    </g>

    <!-- Center Info: Lot & Exp date -->
    <g transform="translate(90, 136)">
      <text x="45" y="12" font-family="'Inter', system-ui, sans-serif" font-weight="bold" font-size="6.5" fill="#475569" text-anchor="middle">LOT SAID-2026</text>
      <text x="45" y="24" font-family="'Inter', system-ui, sans-serif" font-weight="600" font-size="6.5" fill="#ef4444" text-anchor="middle">EXP: PROCHE</text>
      <!-- Saidal small official print -->
      <rect x="15" y="30" width="60" height="0.5" fill="#cbd5e1" />
      <text x="45" y="38" font-family="system-ui, sans-serif" font-weight="bold" font-size="6" fill="#1e40af" text-anchor="middle">صنع بالجزائر الأصلي</text>
    </g>

    <!-- Final security bottom sticker bar -->
    <path d="M 4,188 L 296,188 L 296,196 L 4,196 Z" fill="${primaryColor}" />
  </svg>`;

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
