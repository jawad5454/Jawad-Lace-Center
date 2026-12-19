export function copyColors(item, selectedColors) {
  const filterObj = (obj) => {
    if (!selectedColors) return obj || {};
    const result = {};
    for (const [k, v] of Object.entries(obj || {})) { if (selectedColors.includes(k)) result[k] = v; }
    return result;
  };
  const data = {
    color_bg_colors: filterObj(item.color_bg_colors),
    color_text_colors: filterObj(item.color_text_colors),
    custom_colors: (item.custom_colors || []).filter((c) => !selectedColors || selectedColors.includes(c)),
    sourceName: item.name,
  };
  try { localStorage.setItem("colorClipboard", JSON.stringify(data)); } catch (e) {}
}

export function getClipboard() {
  try { return JSON.parse(localStorage.getItem("colorClipboard")); } catch (e) { return null; }
}

export function hasClipboard() {
  try { return !!localStorage.getItem("colorClipboard"); } catch (e) { return false; }
}