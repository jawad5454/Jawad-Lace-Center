const STORAGE_KEY = "stockmaster_layout_config";
const CONTROL_KEY = "stockmaster_control_config";
const DASHBOARD_KEY = "stockmaster_dashboard_config";
const CATEGORY_COL_KEY = "stockmaster_category_col_config";
const MENU_KEY = "stockmaster_menu_config";

// === Sticky Bar (ItemDetail top row) ===
export const LAYOUT_ELEMENTS = [
  { id: "back", label: "Back", labelEn: "Back" },
  { id: "prev", label: "Previous", labelEn: "Previous" },
  { id: "name", label: "Item Name", labelEn: "Item Name" },
  { id: "image", label: "Image", labelEn: "Image" },
  { id: "price", label: "Price", labelEn: "Price" },
  { id: "total", label: "Total Amount", labelEn: "Total Amount" },
  { id: "menu", label: "Menu", labelEn: "Menu" },
  { id: "qty", label: "Quantity", labelEn: "Quantity" },
  { id: "next", label: "Next", labelEn: "Next" },
];

export const DEFAULT_LAYOUT = {
  order: ["back", "prev", "name", "image", "price", "total", "menu", "qty", "next"],
  hidden: [],
  labels: { back: "Back", prev: "Previous", next: "Next" },
};

export function getLayoutConfig() {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return { ...DEFAULT_LAYOUT, ...parsed, labels: { ...DEFAULT_LAYOUT.labels, ...(parsed.labels || {}) } };
    }
  } catch (e) {}
  return { ...DEFAULT_LAYOUT, labels: { ...DEFAULT_LAYOUT.labels } };
}

export function saveLayoutConfig(config) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(config)); } catch (e) {}
}

export function resetLayoutConfig() {
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
}

// === Control Bar (UndoRedoBar) ===
export const CONTROL_ELEMENTS = [
  { id: "redo", label: "Redo", labelEn: "Redo" },
  { id: "modes", label: "Modes (Card/Table/Slide)", labelEn: "Modes" },
  { id: "sort", label: "Sort (Priority/Order)", labelEn: "Sort" },
  { id: "search", label: "Search", labelEn: "Search" },
  { id: "undo", label: "Undo", labelEn: "Undo" },
];

export const EDITABLE_LABELS = [
  { key: "redo", label: "Redo" },
  { key: "card", label: "Card" },
  { key: "table", label: "Table" },
  { key: "slideshow", label: "Slide" },
  { key: "priority", label: "Priority" },
  { key: "order", label: "Order" },
  { key: "search", label: "Search text" },
  { key: "undo", label: "Undo" },
  { key: "prev", label: "Prev button" },
  { key: "next", label: "Next button" },
  { key: "back", label: "Back button" },
];

export const DEFAULT_CONTROL_LAYOUT = {
  order: ["redo", "modes", "sort", "search", "undo"],
  hidden: [],
  labels: {
    redo: "Redo", card: "Card", table: "Table", slideshow: "Slide",
    priority: "Priority", order: "Order", search: "Search colors...", undo: "Undo",
    prev: "Previous", next: "Next", back: "Back",
  },
};

export function getControlLayout() {
  try {
    const stored = localStorage.getItem(CONTROL_KEY);
    if (stored) {
      const parsed = JSON.parse(stored);
      return { ...DEFAULT_CONTROL_LAYOUT, ...parsed, labels: { ...DEFAULT_CONTROL_LAYOUT.labels, ...(parsed.labels || {}) } };
    }
  } catch (e) {}
  return { ...DEFAULT_CONTROL_LAYOUT, labels: { ...DEFAULT_CONTROL_LAYOUT.labels } };
}

export function saveControlLayout(config) {
  try { localStorage.setItem(CONTROL_KEY, JSON.stringify(config)); } catch (e) {}
}

export function resetControlLayout() {
  try { localStorage.removeItem(CONTROL_KEY); } catch (e) {}
}

// === Dashboard ===
export const DASHBOARD_ELEMENTS = [
  { id: "grandTotal", label: "Grand Total Card", labelEn: "Grand Total" },
  { id: "standardCats", label: "Standard Categories", labelEn: "Standard Categories" },
  { id: "customCats", label: "Custom Categories", labelEn: "Custom Categories" },
  { id: "detailSummary", label: "Detailed Summary", labelEn: "Detailed Summary" },
];

export const DEFAULT_DASHBOARD_LAYOUT = {
  order: ["grandTotal", "standardCats", "customCats", "detailSummary"],
  hidden: [],
};

export function getDashboardLayout() {
  try {
    const stored = localStorage.getItem(DASHBOARD_KEY);
    if (stored) { const parsed = JSON.parse(stored); return { ...DEFAULT_DASHBOARD_LAYOUT, ...parsed }; }
  } catch (e) {}
  return { ...DEFAULT_DASHBOARD_LAYOUT };
}

export function saveDashboardLayout(config) {
  try { localStorage.setItem(DASHBOARD_KEY, JSON.stringify(config)); } catch (e) {}
}

export function resetDashboardLayout() {
  try { localStorage.removeItem(DASHBOARD_KEY); } catch (e) {}
}

// === Category Page Columns ===
export const CATEGORY_COLUMNS = [
  { id: "name", label: "Name", labelEn: "Name" },
  { id: "price", label: "Price", labelEn: "Price" },
  { id: "total_quantity", label: "Quantity", labelEn: "Quantity" },
  { id: "total_amount", label: "Total Amount", labelEn: "Total Amount" },
  { id: "priority", label: "Priority", labelEn: "Priority" },
];

export const DEFAULT_CATEGORY_COLUMN_LAYOUT = {
  order: ["price", "name", "total_quantity", "total_amount", "priority"],
  hidden: ["priority"],
};

export function getCategoryColumns() {
  try {
    const stored = localStorage.getItem(CATEGORY_COL_KEY);
    if (stored) { const parsed = JSON.parse(stored); return { ...DEFAULT_CATEGORY_COLUMN_LAYOUT, ...parsed }; }
  } catch (e) {}
  return { ...DEFAULT_CATEGORY_COLUMN_LAYOUT };
}

export function saveCategoryColumns(config) {
  try { localStorage.setItem(CATEGORY_COL_KEY, JSON.stringify(config)); } catch (e) {}
}

export function resetCategoryColumns() {
  try { localStorage.removeItem(CATEGORY_COL_KEY); } catch (e) {}
}

// === ItemDetail Menu Items ===
export const MENU_ELEMENTS = [
  { id: "edit", label: "Edit", labelEn: "Edit" },
  { id: "copyColors", label: "Copy Colors", labelEn: "Copy Colors" },
  { id: "pasteColors", label: "Paste Colors", labelEn: "Paste Colors" },
  { id: "scan", label: "Scan", labelEn: "Scan" },
  { id: "print", label: "Print", labelEn: "Print" },
  { id: "clearQuantities", label: "Clear Quantities", labelEn: "Clear Quantities" },
];

export const DEFAULT_MENU_LAYOUT = {
  order: ["edit", "copyColors", "pasteColors", "scan", "print", "clearQuantities"],
  hidden: [],
};

export function getMenuLayout() {
  try {
    const stored = localStorage.getItem(MENU_KEY);
    if (stored) { const parsed = JSON.parse(stored); return { ...DEFAULT_MENU_LAYOUT, ...parsed }; }
  } catch (e) {}
  return { ...DEFAULT_MENU_LAYOUT };
}

export function saveMenuLayout(config) {
  try { localStorage.setItem(MENU_KEY, JSON.stringify(config)); } catch (e) {}
}

export function resetMenuLayout() {
  try { localStorage.removeItem(MENU_KEY); } catch (e) {}
}

// === Reset All ===
export function resetAllLayouts() {
  resetLayoutConfig(); resetControlLayout(); resetDashboardLayout();
  resetCategoryColumns(); resetMenuLayout();
}