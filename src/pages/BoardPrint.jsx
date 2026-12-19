import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Printer } from "lucide-react";
import { Button } from "@/components/ui/button";
import ShopBoard from "@/components/board/ShopBoard";
import BoardControls from "@/components/board/BoardControls";
import RouteKitPicker from "@/components/board/RouteKitPicker";
import { getBoardSize, loadBoard, saveBoard } from "@/lib/board/presets";
import { trackEvent } from "@/lib/analytics";

const PRINT_ID = "board-print-area";
// A4 par 8mm margin ke baad kitni jagah bachti hai (96dpi)
const PAGE = { wide: 1062, tall: 733 };

export default function BoardPrint() {
  const [data, setData] = useState(loadBoard);
  const [scale, setScale] = useState(0.4);
  const boxRef = useRef(null);
  const printRef = useRef(null);
  const size = getBoardSize(data.size);

  useEffect(() => saveBoard(data), [data]);

  useEffect(() => {
    const el = boxRef.current;
    if (!el) return;
    const fit = () => {
      const cs = window.getComputedStyle(el);
      const avail = el.clientWidth - parseFloat(cs.paddingLeft || 0) - parseFloat(cs.paddingRight || 0);
      setScale(Math.min(1, avail / size.w));
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [size.w]);

  const patch = (change) => setData((prev) => ({ ...prev, ...change }));

  const handlePrint = () => {
    trackEvent("print_board");
    const el = printRef.current;
    // Page bhi board ke rukh ke mutabiq — khari (portrait) board chhoti na rahe
    const page = size.landscape ? PAGE : { wide: PAGE.tall, tall: PAGE.wide };
    const k = Math.min(page.wide / size.w, page.tall / size.h) * 0.99;
    if (el) {
      // Layout box bhi chhota karein — warna page se bahar nikal kar kinara kat jata hai
      el.style.width = `${Math.floor(size.w * k)}px`;
      el.style.height = `${Math.floor(size.h * k)}px`;
      el.style.overflow = "hidden";
      el.style.transformOrigin = "top left";
      el.style.transform = `scale(${k})`;
      // Kaghaz ke bilkul beech mein — bayein/dayein barabar khali jagah
      el.style.setProperty("left", `${Math.max(0, Math.round((page.wide - size.w * k) / 2))}px`, "important");
      el.style.setProperty("top", `${Math.max(0, Math.round((page.tall - size.h * k) / 2))}px`, "important");
    }
    const pageStyle = document.createElement("style");
    pageStyle.textContent = `@media print { @page { size: A4 ${
      size.landscape ? "landscape" : "portrait"
    }; margin: 8mm; } }`;
    document.head.appendChild(pageStyle);

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      pageStyle.remove();
      if (el) {
        el.style.transform = "";
        el.style.width = "";
        el.style.height = "";
        el.style.overflow = "";
        el.style.removeProperty("left");
        el.style.removeProperty("top");
      }
      window.removeEventListener("afterprint", cleanup);
    };
    window.addEventListener("afterprint", cleanup);
    setTimeout(cleanup, 20000);
    setTimeout(() => window.print(), 80);
  };

  return (
    <div className="mx-auto max-w-5xl p-4 pb-28">
      <h1 className="font-heading text-xl font-bold">دکان کا بورڈ</h1>
      <p className="mt-1 text-xs text-muted-foreground">
        کٹ: بڑا بورڈ + تیر سٹرپ (راستے کے موڑ پر) + پرچہ (ہاتھ میں دینے کے لیے)۔ بڑے بورڈ کے لیے پرنٹ میں "Save as PDF" کر کے پرنٹنگ والے کو دیں۔
      </p>

      <div className="mt-4">
        <RouteKitPicker active={data.kit} onPick={(piece) => patch({ ...piece.patch, arrow_angle: 0 })} />
      </div>

      <div ref={boxRef} className="mt-4 w-full overflow-hidden rounded-2xl border border-border bg-muted/30 p-2">
        <div className="mx-auto" style={{ width: size.w * scale, height: size.h * scale }}>
          <div style={{ width: size.w, height: size.h, transform: `scale(${scale})`, transformOrigin: "top left" }}>
            <ShopBoard data={data} />
          </div>
        </div>
      </div>

      <div className="mt-4 space-y-4">
        <BoardControls data={data} onPatch={patch} />
        <Button onClick={handlePrint} className="btn-cta w-full rounded-2xl py-5">
          <Printer size={18} className="mr-2" /> پرنٹ / PDF بنائیں
        </Button>
      </div>

      {createPortal(
        <div id={PRINT_ID} className="board-print-copy" ref={printRef}>
          <ShopBoard data={data} />
        </div>,
        document.body
      )}
    </div>
  );
}