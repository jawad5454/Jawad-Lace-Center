import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { X, MapPin } from "lucide-react";
import { getColorBg, getContrastTextColor } from "@/lib/colors";

export default function ImageMarkerDialog({ open, onOpenChange, imageUrl, colors, colorBgColors, colorMarkers, onSave }) {
  const [selectedColor, setSelectedColor] = useState("");
  const [markers, setMarkers] = useState({});

  useEffect(() => {
    if (open) {
      setMarkers(colorMarkers || {});
      setSelectedColor(colors?.[0] || "");
    }
  }, [open]);

  const handleImageClick = (e) => {
    if (!selectedColor) return;
    const rect = e.currentTarget.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    if (x < 0 || x > 1 || y < 0 || y > 1) return;
    setMarkers((prev) => ({
      ...prev,
      [selectedColor]: [...(prev[selectedColor] || []), { x, y }],
    }));
  };

  const removeMarker = (color, index) => {
    setMarkers((prev) => {
      const next = { ...prev };
      next[color] = (next[color] || []).filter((_, i) => i !== index);
      if (next[color].length === 0) delete next[color];
      return next;
    });
  };

  const clearColor = (color) => {
    setMarkers((prev) => {
      const next = { ...prev };
      delete next[color];
      return next;
    });
  };

  const handleSave = () => {
    onSave(markers);
    onOpenChange(false);
  };

  const markerCount = Object.values(markers).reduce((s, arr) => s + arr.length, 0);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-base">
            <MapPin size={16} className="text-indigo-500" />
            Mark Colors on Image
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3">
          <p className="text-xs text-slate-500">تصویر پر رنگ کا نشان لگائیں — select a color then tap on the photo to mark where it's located</p>

          {/* Color selector */}
          <div className="flex flex-wrap gap-1.5">
            {colors.map((color) => {
              const bg = colorBgColors?.[color] || getColorBg(color) || "#e2e8f0";
              const isActive = selectedColor === color;
              const count = (markers[color] || []).length;
              return (
                <button
                  key={color}
                  onClick={() => setSelectedColor(color)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border-2 transition-all flex items-center gap-1 ${isActive ? "border-slate-900 ring-2 ring-slate-300" : "border-transparent opacity-70"}`}
                  style={{ backgroundColor: bg, color: getContrastTextColor(bg) }}
                >
                  {color}
                  {count > 0 && <span className="bg-white/30 rounded-full px-1 text-[9px]">{count}</span>}
                </button>
              );
            })}
          </div>

          {/* Image with markers */}
          {imageUrl ? (
            <div className="relative rounded-xl overflow-hidden border-2 border-slate-200 select-none" style={{ touchAction: "manipulation" }}>
              <img
                src={imageUrl}
                alt="item"
                className="w-full h-56 object-contain bg-slate-50 cursor-crosshair"
                onClick={handleImageClick}
              />
              {Object.entries(markers).map(([color, positions]) =>
                positions.map((pos, index) => {
                  const bg = colorBgColors?.[color] || getColorBg(color) || "#e2e8f0";
                  return (
                    <button
                      key={`${color}-${index}`}
                      onClick={(e) => { e.stopPropagation(); removeMarker(color, index); }}
                      className="absolute -translate-x-1/2 -translate-y-1/2 flex items-center gap-0.5 px-1.5 py-0.5 rounded-full shadow-lg border-2 border-white text-[9px] font-bold active:scale-90 transition-transform"
                      style={{
                        left: `${pos.x * 100}%`,
                        top: `${pos.y * 100}%`,
                        backgroundColor: bg,
                        color: getContrastTextColor(bg),
                      }}
                    >
                      {color}
                      <X size={7} />
                    </button>
                  );
                })
              )}
            </div>
          ) : (
            <p className="text-center text-slate-400 text-sm py-8">Upload an item photo first</p>
          )}

          <div className="flex items-center justify-between">
            <span className="text-xs text-slate-400">{markerCount} marker{markerCount !== 1 ? "s" : ""}</span>
            {selectedColor && (markers[selectedColor] || []).length > 0 && (
              <button onClick={() => clearColor(selectedColor)} className="text-xs text-red-500 font-medium">Clear {selectedColor}</button>
            )}
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSave}>Save Markers</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}