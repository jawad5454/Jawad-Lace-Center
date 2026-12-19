import { createPortal } from "react-dom";

const PRINT_ID = "darkhwast-print-area";

/** Sirf darkhwast ka matn print hota hai (baqi app screen chhup jati hai). */
export function printDarkhwast() {
  window.print();
}

export default function DarkhwastDoc({ text, language }) {
  const rtl = language !== "roman";
  return createPortal(
    <div id={PRINT_ID} className="hidden" dir={rtl ? "rtl" : "ltr"}>
      <div className="darkhwast-text">{text || ""}</div>
    </div>,
    document.body
  );
}