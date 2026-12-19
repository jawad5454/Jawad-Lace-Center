// Colors used for LACE and DAHGA items (Roman Urdu names)
export const LACE_DAHGA_COLORS = [
  "Tor", "Golden", "Golden Zard", "Soor", "Spain", "Off White", "Multi",
  "Malta Teez", "Golden Spain", "Mustard", "Zard", "Lemon", "Goshti", "Goshti Tor",
  "Sabz", "Gulabi Teez", "Gulabi Tat", "Neela Teez", "Malta Tat", "Neela Darmiana",
  "Neela Torshin", "Sabz 2", "Mongi", "Tota", "Pyazi", "Niswari", "Peach Mithai",
  "Peach Gulabi", "Feroza Spain", "Feroza", "Pista Teez", "Pista Darmiana",
  "Lemon Spain", "Nekrozi Zard", "Nekrozi Zard Shin", "Nekrozi Sabz", "Nekrozi Tor Sabz",
  "Niswari 3", "Chocolati", "Niswari Golden", "Niswari Tor", "Niswari Zard",
  "Violet", "Jamun Teez", "Malta Tor", "Malta Niswari", "Mithai Spain",
  "Mithai Golden", "Sagreen Sabz", "Sagreen Spain", "Sagreen Feroza", "Era",
  "Era Tor", "Era Blue", "Era Tor Blue", "Tor Spain", "Gulle Khari",
  "Purple", "Purple Tor", "Pyazi 2", "Iqra"
];

// Background color palette for item rows (Excel-like fill colors)
export const BACKGROUND_COLORS = [
  { name: "White", hex: "#ffffff" },
  { name: "Light Blue", hex: "#dbeafe" },
  { name: "Light Green", hex: "#dcfce7" },
  { name: "Light Yellow", hex: "#fef9c3" },
  { name: "Light Pink", hex: "#fce7f3" },
  { name: "Light Purple", hex: "#f3e8ff" },
  { name: "Light Orange", hex: "#ffedd5" },
  { name: "Light Grey", hex: "#f1f5f9" },
  { name: "Light Teal", hex: "#ccfbf1" },
  { name: "Light Khaki", hex: "#fef3c7" },
  { name: "Blue", hex: "#bfdbfe" },
  { name: "Green", hex: "#bbf7d0" },
];

export const COLOR_BG_MAP = {
  "Tor": "#312e81", "Golden": "#f59e0b", "Golden Zard": "#fde68a", "Soor": "#dc2626",
  "Spain": "#e2e8f0", "Off White": "#fffbeb", "Multi": "#c4b5fd", "Malta Teez": "#f97316",
  "Golden Spain": "#fcd34d", "Mustard": "#ca8a04", "Zard": "#fef08a", "Lemon": "#bef264",
  "Goshti": "#fda4af", "Goshti Tor": "#fb7185", "Sabz": "#4ade80", "Gulabi Teez": "#f472b6",
  "Gulabi Tat": "#ec4899", "Neela Teez": "#60a5fa", "Malta Tat": "#ea580c", "Neela Darmiana": "#3b82f6",
  "Neela Torshin": "#06b6d4", "Sabz 2": "#16a34a", "Mongi": "#9f1239", "Tota": "#84cc16",
  "Pyazi": "#c084fc", "Niswari": "#7c2d12", "Peach Mithai": "#fbbf24", "Peach Gulabi": "#f9a8d4",
  "Feroza Spain": "#67e8f9", "Feroza": "#06b6d4", "Pista Teez": "#84cc16", "Pista Darmiana": "#65a30d",
  "Lemon Spain": "#ecfccb", "Nekrozi Zard": "#bbf7d0", "Nekrozi Zard Shin": "#86efac", "Nekrozi Sabz": "#4ade80",
  "Nekrozi Tor Sabz": "#16a34a", "Niswari 3": "#9a3412", "Chocolati": "#92400e", "Niswari Golden": "#b45309",
  "Niswari Tor": "#7c2d12", "Niswari Zard": "#c2410c", "Violet": "#a78bfa", "Jamun Teez": "#7c3aed",
  "Malta Tor": "#c2410c", "Malta Niswari": "#9a3412", "Mithai Spain": "#fde68a", "Mithai Golden": "#fbbf24",
  "Sagreen Sabz": "#16a34a", "Sagreen Spain": "#bbf7d0", "Sagreen Feroza": "#5eead4", "Era": "#a3e635",
  "Era Tor": "#65a30d", "Era Blue": "#60a5fa", "Era Tor Blue": "#3b82f6", "Tor Spain": "#cbd5e1",
  "Gulle Khari": "#fbbf24", "Purple": "#9333ea", "Purple Tor": "#6b21a8", "Pyazi 2": "#a855f7", "Iqra": "#1f2937",
};

export function getColorBg(colorName) {
  return COLOR_BG_MAP[colorName] || "";
}

export function getContrastTextColor(hexColor) {
  if (!hexColor) return "#1e293b";
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);
  const brightness = (r * 299 + g * 587 + b * 114) / 1000;
  return brightness > 140 ? "#1e293b" : "#ffffff";
}

export function getColorsForCategory(category) {
  return LACE_DAHGA_COLORS;
}

const COLOR_EMOJI_MAP = [
  { hex: "#dc2626", emoji: "🔴" },
  { hex: "#f97316", emoji: "🟠" },
  { hex: "#facc15", emoji: "🟡" },
  { hex: "#22c55e", emoji: "🟢" },
  { hex: "#3b82f6", emoji: "🔵" },
  { hex: "#9333ea", emoji: "🟣" },
  { hex: "#1e293b", emoji: "⚫" },
  { hex: "#ffffff", emoji: "⚪" },
  { hex: "#92400e", emoji: "🟤" },
];

export function getColorEmoji(hexColor) {
  if (!hexColor) return "🎨";
  const r = parseInt(hexColor.slice(1, 3), 16);
  const g = parseInt(hexColor.slice(3, 5), 16);
  const b = parseInt(hexColor.slice(5, 7), 16);
  if (isNaN(r) || isNaN(g) || isNaN(b)) return "🎨";
  let minDist = Infinity;
  let closest = "🎨";
  for (const c of COLOR_EMOJI_MAP) {
    const cr = parseInt(c.hex.slice(1, 3), 16);
    const cg = parseInt(c.hex.slice(3, 5), 16);
    const cb = parseInt(c.hex.slice(5, 7), 16);
    const dist = (r - cr) ** 2 + (g - cg) ** 2 + (b - cb) ** 2;
    if (dist < minDist) { minDist = dist; closest = c.emoji; }
  }
  return closest;
}

export function getColorEmojiForName(colorName, itemBgColors) {
  const hex = itemBgColors?.[colorName] || COLOR_BG_MAP[colorName] || "";
  return getColorEmoji(hex);
}