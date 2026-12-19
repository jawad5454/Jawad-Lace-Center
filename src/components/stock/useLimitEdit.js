import { useState } from "react";

// Shared limit-editing flow across the colours of a view.
// Triple-click opens editing on a colour; Enter saves + advances to the next colour.
// `onActiveColor` lets the view sync focus / slide to the colour being edited.
export default function useLimitEdit(colors, { onActiveColor } = {}) {
  const [limitEditColor, setLimitEditColor] = useState(null);

  const activate = (color) => {
    setLimitEditColor(color);
    if (color && onActiveColor) onActiveColor(color);
  };

  const openEdit = (color) => activate(color);

  const enterEdit = (color) => {
    const idx = colors.indexOf(color);
    const next = idx >= 0 && idx < colors.length - 1 ? colors[idx + 1] : null;
    activate(next); // null = last colour reached → close editing
  };

  const closeEdit = () => setLimitEditColor(null);
  const editingFor = (color) => limitEditColor === color;

  return { limitEditColor, editingFor, openEdit, enterEdit, closeEdit };
}