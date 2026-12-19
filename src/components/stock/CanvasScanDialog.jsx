import { useState, useRef } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Loader2, Check, Plus, Camera, Image as ImageIcon, RotateCcw, ScanLine, AlertCircle, Sparkles } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { getColorBg } from "@/lib/colors";
import { useToast } from "@/components/ui/use-toast";
import { detectColors, autoCountRegions } from "@/lib/canvasColorDetect";

// Reads a local File as a data URL (no upload, no network)
const readFileAsDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export default function CanvasScanDialog({ open, onOpenChange, colors = [], limits = {}, colorBgColors = {}, onApply }) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [step, setStep] = useState("upload"); // upload -> analyzing -> results
  const [imageDataUrl, setImageDataUrl] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null); // { [color]: count }
  const [autoCounts, setAutoCounts] = useState(null);
  const [usingAuto, setUsingAuto] = useState(true);
  const [manualColor, setManualColor] = useState("");
  const [manualQty, setManualQty] = useState("");
  const [unitSize, setUnitSize] = useState(() => { try { return Number(localStorage.getItem("canvas_unit_size")) || 1; } catch { return 1; } });
  const [confidences, setConfidences] = useState({});
  const [showConfusionConfirm, setShowConfusionConfirm] = useState(false);
  const fileInputRef = useRef(null);

  const updateUnitSize = (v) => { const n = Math.max(1, Number(v) || 1); setUnitSize(n); try { localStorage.setItem("canvas_unit_size", String(n)); } catch {} };

  // final = limit - qty (when limit set), else qty
  const isLowConfidence = (color) => (confidences[color] != null && confidences[color] < 50);
  const hasConfusion = (res = result) => {
    if (!res) return false;
    return Object.entries(res).some(([color, qty]) => (Number(qty) || 0) > 0 && isLowConfidence(color));
  };

  const savedColors = colors.map((c) => ({ name: c, hex: colorBgColors?.[c] || getColorBg(c) })).filter((sc) => sc.hex);

  const handleFile = async (file) => {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataURL(file);
      setImageDataUrl(dataUrl);
      setStep("preview");
      setResult(null);
      setAutoCounts(null);
    } catch {
      toast({ title: "Could not read image", variant: "destructive" });
    }
  };

  const handleCamera = (e) => handleFile(e.target.files?.[0]);
  const handleGallery = (e) => handleFile(e.target.files?.[0]);

  const runDetection = async (tryAutoCount) => {
    if (!imageDataUrl) return;
    setAnalyzing(true);
    try {
      const { matched } = await detectColors(imageDataUrl, savedColors);
      const base = {};
      const confs = {};
      for (const m of matched) { base[m.color] = 0; confs[m.color] = m.confidence ?? 100; }
      setResult(base);
      setConfidences(confs);

      if (tryAutoCount) {
        try {
          const counts = await autoCountRegions(imageDataUrl, savedColors, undefined, unitSize);
          setAutoCounts(counts);
          const merged = { ...base };
          for (const m of matched) {
            merged[m.color] = counts[m.color] || 0;
          }
          setResult(merged);
          setUsingAuto(true);
        } catch {
          setAutoCounts(null);
          setUsingAuto(false);
        }
      } else {
        setAutoCounts(null);
        setUsingAuto(false);
      }

      setStep("results");
      if (matched.length === 0) {
        toast({ title: "No saved colors matched", description: "Try a clearer photo or adjust manually.", variant: "destructive" });
      }
    } catch (err) {
      toast({ title: "Detection failed", description: "Could not analyze image in the browser.", variant: "destructive" });
    }
    setAnalyzing(false);
  };

  // final = limit - qty (when limit set), else qty
  const computeFinal = (color, qty) => {
    const lim = Number(limits[color]) || 0;
    if (lim > 0) return Math.max(0, lim - (Number(qty) || 0));
    return Number(qty) || 0;
  };

  const handleAdjust = (color, delta) => {
    const current = Number(result?.[color]) || 0;
    const newVal = Math.max(0, current + delta);
    setResult({ ...(result || {}), [color]: newVal });
    setUsingAuto(false);
  };

  const handleSetQty = (color, val) => {
    setResult({ ...(result || {}), [color]: Math.max(0, Number(val) || 0) });
    setUsingAuto(false);
  };

  const handleAddManual = () => {
    if (!manualColor.trim() || !manualQty) return;
    setResult({ ...(result || {}), [manualColor.trim()]: Number(manualQty) || 0 });
    setManualColor(""); setManualQty("");
  };

  const handleApply = () => {
    if (!result) return;
    if (hasConfusion()) { setShowConfusionConfirm(true); return; }
    doApply();
  };
  const doApply = () => {
    if (!result) return;
    const finalEntries = {};
    for (const [color, detected] of Object.entries(result)) {
      const final = computeFinal(color, detected);
      if (Number(final) > 0) finalEntries[color] = final;
    }
    onApply(finalEntries);
    handleReset();
    onOpenChange(false);
  };

  const handleReset = () => {
    setImageDataUrl(""); setResult(null); setAutoCounts(null); setStep("upload");
    setManualColor(""); setManualQty(""); setUsingAuto(true); setConfidences({}); setShowConfusionConfirm(false);
  };

  const identifiedColors = result ? Object.entries(result).filter(([, v]) => Number(v) > 0) : [];

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleReset(); onOpenChange(v); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-1.5">
            <Sparkles size={16} className="text-emerald-500" /> Free Canvas Scan
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="flex items-start gap-1.5 bg-emerald-50 border border-emerald-200 rounded-lg p-2">
            <AlertCircle size={12} className="text-emerald-600 shrink-0 mt-0.5" />
            <p className="text-[10px] text-emerald-700">100% free & offline — colors detected in your browser, no AI credits used. Best results with good lighting and spread-out items.</p>
          </div>

          {/* Upload step */}
          {step === "upload" && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-emerald-300 rounded-xl cursor-pointer hover:border-emerald-400 hover:bg-emerald-50 transition-colors">
                  <Camera size={32} className="text-emerald-400 mb-2" />
                  <span className="text-sm text-slate-600 font-medium">Camera</span>
                  <input type="file" accept="image/*" capture="environment" onChange={handleCamera} className="hidden" />
                </label>
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-emerald-300 rounded-xl cursor-pointer hover:border-emerald-400 hover:bg-emerald-50 transition-colors">
                  <ImageIcon size={32} className="text-emerald-400 mb-2" />
                  <span className="text-sm text-slate-600 font-medium">Gallery</span>
                  <input type="file" accept="image/*" onChange={handleGallery} className="hidden" />
                </label>
              </div>
            </div>
          )}

          {/* Preview step */}
          {step === "preview" && (
            <div className="space-y-3">
              <img src={imageDataUrl} alt="scan" className="w-full h-44 object-cover rounded-xl" />
              {analyzing ? (
                <div className="flex items-center justify-center py-4 gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-emerald-500" />
                  <span className="text-sm text-slate-500">Detecting colors…</span>
                </div>
              ) : (
                <>
                  <div className="bg-violet-50 border border-violet-200 rounded-lg p-2.5">
                    <label className="text-xs font-medium text-violet-700 flex items-center justify-between">
                      <span>Unit size (real-world reference)</span>
                      <input type="number" min="1" value={unitSize} onChange={(e) => updateUnitSize(e.target.value)} className="w-16 text-center border border-violet-200 rounded-md px-2 py-1 text-xs tabular-nums focus:outline-none focus:border-violet-400 bg-white" />
                    </label>
                    <p className="text-[10px] text-violet-600 mt-1">Bigger = only large items counted. Smaller = count small items too. Set before scanning.</p>
                  </div>
                  <Button onClick={() => runDetection(true)} className="w-full h-11 bg-emerald-600 hover:bg-emerald-700">
                    <ScanLine className="w-4 h-4 ml-1" /> Detect + Auto Count
                  </Button>
                  <Button variant="outline" onClick={() => runDetection(false)} className="w-full h-10">
                    Detect Colors Only (manual count)
                  </Button>
                  <button onClick={() => { setImageDataUrl(""); setStep("upload"); }} className="text-xs text-slate-400 hover:text-slate-600 px-2">
                    Change image
                  </button>
                </>
              )}
            </div>
          )}

          {/* Results step */}
          {step === "results" && result && (
            <>
              <img src={imageDataUrl} alt="scan" className="w-full h-28 object-cover rounded-xl" />
              <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                <span className="text-sm font-medium text-emerald-700">Detected colors</span>
                <span className="text-xs text-emerald-600">{usingAuto ? "auto-count" : "manual"}</span>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5 max-h-44 overflow-y-auto">
                {identifiedColors.length > 0 ? (
                  <div className="space-y-1.5">
                    {identifiedColors.map(([color, detected]) => {
                      const lim = Number(limits[color]) || 0;
                      const finalVal = computeFinal(color, detected);
                      const bg = colorBgColors?.[color] || getColorBg(color);
                      const low = isLowConfidence(color);
                      return (
                        <div key={color} className={`flex items-center gap-2 text-xs bg-white rounded-lg px-2 py-1.5 border ${low ? "border-amber-300" : "border-slate-100"}`}>
                          <div className="w-5 h-5 rounded-md border border-slate-200 shrink-0" style={{ backgroundColor: bg || "#f1f5f9" }} />
                          <span className="flex-1 truncate text-slate-700">{color}</span>
                          {low && <span className="text-[9px] text-amber-600 font-semibold">⚠?</span>}
                          <button onClick={() => handleAdjust(color, -1)} className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 font-bold active:scale-90 transition">−</button>
                          <input
                            type="number"
                            min="0"
                            value={detected}
                            onChange={(e) => handleSetQty(color, e.target.value)}
                            className="w-12 text-center text-sm font-bold text-slate-900 bg-slate-50 rounded-md px-1 py-0.5 tabular-nums focus:outline-none focus:ring-1 focus:ring-emerald-400"
                          />
                          <button onClick={() => handleAdjust(color, 1)} className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 font-bold active:scale-90 transition">+</button>
                          {lim > 0 ? (
                            <span className="text-[10px] text-emerald-600 font-semibold tabular-nums whitespace-nowrap" title={`limit ${lim} − qty ${detected}`}>
                              ={finalVal}
                            </span>
                          ) : (
                            <span className="text-[10px] text-slate-400 tabular-nums">qty</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-2">No colors detected yet. Add manually below.</p>
                )}
              </div>
              {hasConfusion() && (
                <div className="flex items-start gap-1.5 bg-amber-50 border border-amber-200 rounded-lg p-2">
                  <AlertCircle size={12} className="text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-amber-700">Some colors detected with low confidence (⚠). Please check the counts and adjust before applying.</p>
                </div>
              )}
              {Object.values(result || {}).some((q) => (Number(q) || 0) > 0) && Object.keys(limits || {}).length > 0 && (
                <p className="text-[10px] text-emerald-700 bg-emerald-50 rounded-lg p-2 border border-emerald-100">Final = limit − counted qty. Applied value is shown in green (=N).</p>
              )}
              <div className="bg-amber-50 rounded-xl p-2.5 border border-amber-100">
                <p className="text-xs font-semibold text-amber-700 mb-2">{t("scan.manualEntry") || "Manual entry"}</p>
                <div className="flex gap-1.5">
                  <input list="canvas-scan-color-list" type="text" value={manualColor} onChange={(e) => setManualColor(e.target.value)} placeholder={t("scan.colorName") || "Color"} className="flex-1 border border-amber-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-amber-400 bg-white" />
                  <input type="number" min="0" value={manualQty} onChange={(e) => setManualQty(e.target.value)} placeholder="Qty" className="w-20 border border-amber-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-amber-400 bg-white" />
                  <button onClick={handleAddManual} className="bg-amber-500 text-white rounded-lg px-2 py-1.5 text-xs font-medium hover:bg-amber-600"><Plus size={14} /></button>
                </div>
                <datalist id="canvas-scan-color-list">{colors.map((c) => <option key={c} value={c} />)}</datalist>
              </div>
              <button onClick={() => { setResult(null); setStep("preview"); }} className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 transition-colors">
                <RotateCcw size={12} /> Rescan
              </button>
            </>
          )}
        </div>
        {step === "results" && identifiedColors.length > 0 && (
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={handleApply} className="bg-emerald-600 hover:bg-emerald-700"><Check className="w-4 h-4 ml-1" /> Apply</Button>
          </DialogFooter>
        )}
      </DialogContent>
      <Dialog open={showConfusionConfirm} onOpenChange={setShowConfusionConfirm}>
        <DialogContent className="max-w-xs">
          <DialogHeader>
            <DialogTitle className="text-base flex items-center gap-1.5"><AlertCircle size={16} className="text-amber-500" /> Confirm counts?</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-slate-600 py-2">Some colors were detected with low confidence. Please review the counts above and adjust if needed. Apply anyway?</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setShowConfusionConfirm(false)}>Review</Button>
            <Button onClick={doApply} className="bg-emerald-600 hover:bg-emerald-700"><Check className="w-4 h-4 ml-1" /> Apply anyway</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}