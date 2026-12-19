import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Check, X } from "lucide-react";

export default function ScanCropOverlay({ imageUrl, onCropComplete, onCancel }) {
  const containerRef = useRef(null);
  const imgRef = useRef(null);
  const [dragStart, setDragStart] = useState(null);
  const [dragEnd, setDragEnd] = useState(null);

  const getPos = (e) => {
    const rect = containerRef.current.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: Math.max(0, Math.min(rect.width, clientX - rect.left)),
      y: Math.max(0, Math.min(rect.height, clientY - rect.top)),
    };
  };

  const handleStart = (e) => {
    e.preventDefault();
    const pos = getPos(e);
    setDragStart(pos);
    setDragEnd(pos);
  };

  const handleMove = (e) => {
    if (!dragStart) return;
    e.preventDefault();
    setDragEnd(getPos(e));
  };

  const handleCrop = () => {
    if (!dragStart || !dragEnd || !imgRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    const scaleX = imgRef.current.naturalWidth / rect.width;
    const scaleY = imgRef.current.naturalHeight / rect.height;

    const x = Math.min(dragStart.x, dragEnd.x) * scaleX;
    const y = Math.min(dragStart.y, dragEnd.y) * scaleY;
    const w = Math.abs(dragEnd.x - dragStart.x) * scaleX;
    const h = Math.abs(dragEnd.y - dragStart.y) * scaleY;

    if (w < 10 || h < 10) return;

    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(imgRef.current, x, y, w, h, 0, 0, w, h);

    canvas.toBlob((blob) => {
      const file = new File([blob], "cropped.jpg", { type: "image/jpeg" });
      onCropComplete(file);
    }, "image/jpeg", 0.9);
  };

  const selStyle = (() => {
    if (!dragStart || !dragEnd) return null;
    const left = Math.min(dragStart.x, dragEnd.x);
    const top = Math.min(dragStart.y, dragEnd.y);
    const w = Math.abs(dragEnd.x - dragStart.x);
    const h = Math.abs(dragEnd.y - dragStart.y);
    return { left, top, width: w, height: h };
  })();

  return (
    <div className="space-y-3">
      <p className="text-xs text-blue-600 bg-blue-50 rounded-lg p-2">غیر ضروری حصے کو کاٹنے کے لیے تصویر پر drag کریں</p>
      <div
        ref={containerRef}
        className="relative touch-none select-none cursor-crosshair"
        onMouseDown={handleStart}
        onMouseMove={handleMove}
        onMouseUp={() => {}}
        onTouchStart={handleStart}
        onTouchMove={handleMove}
        onTouchEnd={() => {}}
      >
        <img ref={imgRef} src={imageUrl} alt="crop" className="w-full rounded-xl pointer-events-none" />
        {selStyle && selStyle.width > 5 && selStyle.height > 5 && (
          <div className="absolute border-2 border-blue-500 bg-blue-500/10 pointer-events-none" style={selStyle} />
        )}
        {(!selStyle || selStyle.width < 5) && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <span className="text-xs text-white bg-black/50 rounded px-2 py-1">حصہ منتخب کریں</span>
          </div>
        )}
      </div>
      <div className="flex gap-2">
        <Button onClick={handleCrop} disabled={!selStyle || selStyle.width < 10} className="flex-1 h-10">
          <Check className="w-4 h-4 ml-1" /> کراپ لگائیں
        </Button>
        <Button variant="outline" onClick={onCancel} className="flex-1 h-10">
          <X className="w-4 h-4 ml-1" /> بغیر کراپ
        </Button>
      </div>
    </div>
  );
}