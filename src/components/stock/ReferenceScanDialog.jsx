import { useState, useRef } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import {
  Loader2, Check, Plus, Camera, Image as ImageIcon, RotateCcw,
  ScanLine, AlertCircle, Crosshair, Save, Layers, RefreshCw,
} from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { getColorBg } from "@/lib/colors";
import { useToast } from "@/components/ui/use-toast";
import {
  sampleColorAt, sampleReferenceByOrder, matchReferenceRegions,
} from "@/lib/canvasColorDetect";

const readFileAsDataURL = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

export default function ReferenceScanDialog({
  open, onOpenChange, colors = [], limits = {}, colorBgColors = {}, onApply, item,
}) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const existingSigs = item?.color_signatures || {};
  const hasReference = Object.keys(existingSigs).length > 0;

  const [step, setStep] = useState("mode");
  const [refImageDataUrl, setRefImageDataUrl] = useState("");
  const [markers, setMarkers] = useState([]);
  const [signatures, setSignatures] = useState(existingSigs);
  const [sampling, setSampling] = useState(false);
  const [savingRef, setSavingRef] = useState(false);
  const [scanImageDataUrl, setScanImageDataUrl] = useState("");
  const [analyzing, setAnalyzing] = useState(false);
  const [result, setResult] = useState(null);
  const [confidences, setConfidences] = useState({});
  const [unitSize, setUnitSize] = useState(() => {
    try { return Number(localStorage.getItem("canvas_unit_size")) || 1; } catch { return 1; }
  });
  const [manualColor, setManualColor] = useState("");
  const [manualQty, setManualQty] = useState("");
  const [dragIdx, setDragIdx] = useState(null);
  const [columns, setColumns] = useState(4);
  const [showConfusionConfirm, setShowConfusionConfirm] = useState(false);
  const imgRef = useRef(null);
  const markersRef = useRef(markers);
  markersRef.current = markers;

  const updateUnitSize = (v) => {
    const n = Math.max(1, Number(v) || 1);
    setUnitSize(n);
    try { localStorage.setItem("canvas_unit_size", String(n)); } catch {}
  };

  const reset = () => {
    setStep("mode");
    setRefImageDataUrl("");
    setMarkers([]);
    setScanImageDataUrl("");
    setResult(null);
    setConfidences({});
    setManualColor("");
    setManualQty("");
    setDragIdx(null);
    setShowConfusionConfirm(false);
  };

  // ---- Reference setup ----
  const handleRefFile = async (file) => {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataURL(file);
      setRefImageDataUrl(dataUrl);
      setSampling(true);
      const sigs = await sampleReferenceByOrder(dataUrl, colors, columns);
      const rowsPerCol = Math.ceil(colors.length / Math.max(1, columns));
      const newMarkers = colors.map((c, i) => {
        const col = Math.floor(i / rowsPerCol);
        const row = i % rowsPerCol;
        return {
          color: c,
          nx: columns > 1 ? (col + 0.5) / columns : 0.5,
          ny: rowsPerCol > 1 ? (row + 0.5) / rowsPerCol : 0.5,
          rgb: sigs[c] || null,
        };
      });
      setMarkers(newMarkers);
      setStep("ref-adjust");
    } catch {
      toast({ title: "Could not read image", variant: "destructive" });
    }
    setSampling(false);
  };

  const handleMarkerPointerDown = (e, idx) => {
    e.preventDefault();
    e.stopPropagation();
    try { e.target.setPointerCapture(e.pointerId); } catch {}
    setDragIdx(idx);
  };

  const handleContainerPointerMove = (e) => {
    if (dragIdx == null || !imgRef.current) return;
    const rect = imgRef.current.getBoundingClientRect();
    const nx = Math.max(0.02, Math.min(0.98, (e.clientX - rect.left) / rect.width));
    const ny = Math.max(0.02, Math.min(0.98, (e.clientY - rect.top) / rect.height));
    setMarkers((prev) => prev.map((m, i) => (i === dragIdx ? { ...m, nx, ny } : m)));
  };

  const handleContainerPointerUp = async () => {
    if (dragIdx == null) return;
    const idx = dragIdx;
    setDragIdx(null);
    const m = markersRef.current[idx];
    if (!m || !refImageDataUrl) return;
    try {
      const rgb = await sampleColorAt(refImageDataUrl, m.nx, m.ny, 0.06);
      if (rgb) {
        setMarkers((prev) => prev.map((mm, i) => (i === idx ? { ...mm, rgb } : mm)));
      }
    } catch {}
  };

  const handleSaveReference = async () => {
    const sigs = {};
    for (const m of markers) {
      if (m.rgb) sigs[m.color] = m.rgb;
    }
    if (Object.keys(sigs).length === 0) {
      toast({ title: "No colors sampled", variant: "destructive" });
      return;
    }
    setSavingRef(true);
    try {
      if (item?.id) {
        await base44.entities.StockItem.update(item.id, { color_signatures: sigs });
      }
      setSignatures(sigs);
      toast({ title: "Reference saved ✓", description: `${Object.keys(sigs).length} colors locked` });
      setStep("scan-upload");
    } catch (err) {
      toast({ title: "Save failed", description: err?.message, variant: "destructive" });
    }
    setSavingRef(false);
  };

  // ---- Scan ----
  const handleScanFile = async (file) => {
    if (!file) return;
    try {
      const dataUrl = await readFileAsDataURL(file);
      setScanImageDataUrl(dataUrl);
      await runScan(dataUrl);
    } catch {
      toast({ title: "Could not read image", variant: "destructive" });
    }
  };

  const runScan = async (url) => {
    setAnalyzing(true);
    try {
      const { counts, confidences: confs } = await matchReferenceRegions(url, signatures, 85, unitSize);
      setResult(counts);
      setConfidences(confs);
      setStep("scan-results");
      const found = Object.values(counts).filter((c) => c > 0).length;
      if (found === 0) {
        toast({ title: "No colors found", description: "Try a clearer photo or re-setup the reference", variant: "destructive" });
      }
    } catch {
      toast({ title: "Scan failed", description: "Could not analyze image", variant: "destructive" });
    }
    setAnalyzing(false);
  };

  const computeFinal = (color, qty) => {
    const lim = Number(limits[color]) || 0;
    if (lim > 0) return Math.max(0, lim - (Number(qty) || 0));
    return Number(qty) || 0;
  };

  const isLowConfidence = (color) => confidences[color] != null && confidences[color] < 50;
  const hasConfusion = () => {
    if (!result) return false;
    return Object.entries(result).some(([color, qty]) => (Number(qty) || 0) > 0 && isLowConfidence(color));
  };

  const handleAdjust = (color, delta) => {
    const current = Number(result?.[color]) || 0;
    setResult({ ...(result || {}), [color]: Math.max(0, current + delta) });
  };
  const handleSetQty = (color, val) => {
    setResult({ ...(result || {}), [color]: Math.max(0, Number(val) || 0) });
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
    reset();
    onOpenChange(false);
  };

  const identifiedColors = result ? Object.entries(result).filter(([, v]) => Number(v) > 0) : [];

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) reset(); onOpenChange(v); }}>
      <DialogContent className="max-w-md max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="text-base flex items-center gap-1.5">
            <Layers size={16} className="text-indigo-500" /> Reference Scan
          </DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          <div className="flex items-start gap-1.5 bg-indigo-50 border border-indigo-200 rounded-lg p-2">
            <AlertCircle size={12} className="text-indigo-600 shrink-0 mt-0.5" />
            <p className="text-[10px] text-indigo-700">
              100% free & offline. Save one reference photo with colors in order — system locks each color's signature. Later, scan any photo and it finds those colors by signature, counts them, and applies limit − counted.
            </p>
          </div>

          {/* Mode select */}
          {step === "mode" && (
            <div className="space-y-2.5">
              {hasReference ? (
                <>
                  <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                    <Check size={16} className="text-emerald-600" />
                    <span className="text-xs text-emerald-700">Reference ready — {Object.keys(existingSigs).length} colors locked</span>
                  </div>
                  <Button onClick={() => setStep("scan-upload")} className="w-full h-12 bg-indigo-600 hover:bg-indigo-700">
                    <ScanLine className="w-4 h-4 ml-1" /> Scan Now
                  </Button>
                  <Button variant="outline" onClick={() => setStep("ref-upload")} className="w-full h-10">
                    <RefreshCw className="w-4 h-4 ml-1" /> Re-setup Reference
                  </Button>
                </>
              ) : (
                <>
                  <p className="text-xs text-slate-600 text-center py-2">No reference saved yet. Capture a photo with all colors laid out in order (left-to-right matching your color list).</p>
                  <Button onClick={() => setStep("ref-upload")} className="w-full h-12 bg-indigo-600 hover:bg-indigo-700">
                    <Crosshair className="w-4 h-4 ml-1" /> Setup Reference
                  </Button>
                </>
              )}
            </div>
          )}

          {/* Reference upload */}
          {step === "ref-upload" && (
            <div className="space-y-3">
              <div className="bg-indigo-50 border border-indigo-200 rounded-lg p-2.5">
                <label className="text-xs font-medium text-indigo-700 mb-1.5 block">Columns — kitne column mein colors rakhe hain?</label>
                <div className="flex gap-1.5">
                  {[1, 2, 3, 4, 5, 6].map((c) => (
                    <button key={c} onClick={() => setColumns(c)} className={`flex-1 h-8 rounded-md text-sm font-medium border-2 transition-colors ${columns === c ? "border-indigo-600 bg-indigo-600 text-white" : "border-indigo-200 text-indigo-600 hover:bg-indigo-100"}`}>
                      {c}
                    </button>
                  ))}
                </div>
                <p className="text-[10px] text-indigo-600 mt-1">Aapki photo mein 4 column hain — 4 select karein. Colors har column mein upar se neeche, phir agla column.</p>
              </div>
              <p className="text-xs text-slate-500">Good lighting, then capture the full shelf:</p>
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-indigo-300 rounded-xl cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-colors">
                  {sampling ? <Loader2 className="w-7 h-7 animate-spin text-indigo-400" /> : (
                    <><Camera size={32} className="text-indigo-400 mb-2" /><span className="text-sm text-slate-600 font-medium">Camera</span></>
                  )}
                  <input type="file" accept="image/*" capture="environment" onChange={(e) => handleRefFile(e.target.files?.[0])} className="hidden" />
                </label>
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-indigo-300 rounded-xl cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-colors">
                  {sampling ? <Loader2 className="w-7 h-7 animate-spin text-indigo-400" /> : (
                    <><ImageIcon size={32} className="text-indigo-400 mb-2" /><span className="text-sm text-slate-600 font-medium">Gallery</span></>
                  )}
                  <input type="file" accept="image/*" onChange={(e) => handleRefFile(e.target.files?.[0])} className="hidden" />
                </label>
              </div>
              {hasReference && (
                <button onClick={() => setStep("mode")} className="text-xs text-slate-400 hover:text-slate-600">Back</button>
              )}
            </div>
          )}

          {/* Reference adjust markers */}
          {step === "ref-adjust" && refImageDataUrl && (
            <div className="space-y-3">
              <p className="text-xs text-slate-500">Markers auto-placed left-to-right. Drag any marker to the correct color if needed. The swatch shows the sampled color.</p>
              <div
                className="relative rounded-xl overflow-hidden touch-none select-none"
                onPointerMove={handleContainerPointerMove}
                onPointerUp={handleContainerPointerUp}
                onPointerCancel={handleContainerPointerUp}
              >
                <img ref={imgRef} src={refImageDataUrl} alt="reference" className="w-full h-52 object-cover pointer-events-none" />
                {markers.map((m, i) => {
                  const swatch = m.rgb ? `rgb(${m.rgb.r}, ${m.rgb.g}, ${m.rgb.b})` : getColorBg(m.color);
                  return (
                    <div
                      key={m.color}
                      onPointerDown={(e) => handleMarkerPointerDown(e, i)}
                      className="absolute -translate-x-1/2 -translate-y-1/2 cursor-grab active:cursor-grabbing"
                      style={{ left: `${m.nx * 100}%`, top: `${m.ny * 100}%` }}
                    >
                      <div className="flex flex-col items-center gap-0.5">
                        <div className="w-7 h-7 rounded-full border-2 border-white shadow-md ring-2 ring-indigo-500" style={{ backgroundColor: swatch }} />
                        <span className="text-[9px] font-semibold text-white bg-indigo-600/90 px-1 py-0.5 rounded truncate max-w-[60px]">{m.color}</span>
                      </div>
                    </div>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <Button variant="outline" onClick={() => setStep("ref-upload")} className="flex-1 h-9">Retake</Button>
                <Button onClick={handleSaveReference} disabled={savingRef} className="flex-1 h-9 bg-indigo-600 hover:bg-indigo-700">
                  {savingRef ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Save className="w-4 h-4 ml-1" /> Save Reference</>}
                </Button>
              </div>
            </div>
          )}

          {/* Scan upload */}
          {step === "scan-upload" && (
            <div className="space-y-3">
              <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                <Check size={14} className="text-emerald-600" />
                <span className="text-xs text-emerald-700">Reference active — {Object.keys(signatures).length} colors</span>
              </div>
              <p className="text-xs text-slate-500">Photo can be in any arrangement. System will find colors by signature:</p>
              {analyzing ? (
                <div className="flex flex-col items-center justify-center h-40 gap-2">
                  <Loader2 className="w-8 h-8 animate-spin text-indigo-500" />
                  <span className="text-sm text-slate-500">Finding colors…</span>
                </div>
              ) : (
                <div className="grid grid-cols-2 gap-3">
                  <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-indigo-300 rounded-xl cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-colors">
                    <Camera size={32} className="text-indigo-400 mb-2" />
                    <span className="text-sm text-slate-600 font-medium">Camera</span>
                    <input type="file" accept="image/*" capture="environment" onChange={(e) => handleScanFile(e.target.files?.[0])} className="hidden" />
                  </label>
                  <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-indigo-300 rounded-xl cursor-pointer hover:border-indigo-400 hover:bg-indigo-50 transition-colors">
                    <ImageIcon size={32} className="text-indigo-400 mb-2" />
                    <span className="text-sm text-slate-600 font-medium">Gallery</span>
                    <input type="file" accept="image/*" onChange={(e) => handleScanFile(e.target.files?.[0])} className="hidden" />
                  </label>
                </div>
              )}
              <div className="bg-violet-50 border border-violet-200 rounded-lg p-2.5">
                <label className="text-xs font-medium text-violet-700 flex items-center justify-between">
                  <span>Unit size</span>
                  <input type="number" min="1" value={unitSize} onChange={(e) => updateUnitSize(e.target.value)} className="w-16 text-center border border-violet-200 rounded-md px-2 py-1 text-xs tabular-nums focus:outline-none focus:border-violet-400 bg-white" />
                </label>
                <p className="text-[10px] text-violet-600 mt-1">Bigger = only large items counted. Smaller = count small items too.</p>
              </div>
              <button onClick={() => setStep("mode")} className="text-xs text-slate-400 hover:text-slate-600">Back</button>
            </div>
          )}

          {/* Scan results */}
          {step === "scan-results" && result && (
            <>
              <img src={scanImageDataUrl} alt="scan" className="w-full h-28 object-cover rounded-xl" />
              <div className="flex items-center justify-between bg-indigo-50 border border-indigo-200 rounded-lg px-3 py-2">
                <span className="text-sm font-medium text-indigo-700">Found by reference</span>
                <span className="text-xs text-indigo-600">{Object.keys(signatures).length} colors in reference</span>
              </div>
              <div className="bg-slate-50 rounded-xl p-2.5 max-h-44 overflow-y-auto">
                {identifiedColors.length > 0 ? (
                  <div className="space-y-1.5">
                    {identifiedColors.map(([color, detected]) => {
                      const lim = Number(limits[color]) || 0;
                      const finalVal = computeFinal(color, detected);
                      const sig = signatures[color];
                      const sigSwatch = sig ? `rgb(${sig.r}, ${sig.g}, ${sig.b})` : getColorBg(color);
                      const low = isLowConfidence(color);
                      return (
                        <div key={color} className={`flex items-center gap-2 text-xs bg-white rounded-lg px-2 py-1.5 border ${low ? "border-amber-300" : "border-slate-100"}`}>
                          <div className="w-5 h-5 rounded-md border border-slate-200 shrink-0" style={{ backgroundColor: sigSwatch }} />
                          <span className="flex-1 truncate text-slate-700">{color}</span>
                          {low && <span className="text-[9px] text-amber-600 font-semibold">⚠?</span>}
                          <button onClick={() => handleAdjust(color, -1)} className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 font-bold active:scale-90 transition">−</button>
                          <input type="number" min="0" value={detected} onChange={(e) => handleSetQty(color, e.target.value)} className="w-12 text-center text-sm font-bold text-slate-900 bg-slate-50 rounded-md px-1 py-0.5 tabular-nums focus:outline-none focus:ring-1 focus:ring-indigo-400" />
                          <button onClick={() => handleAdjust(color, 1)} className="w-6 h-6 rounded-md bg-slate-100 text-slate-600 font-bold active:scale-90 transition">+</button>
                          {lim > 0 ? (
                            <span className="text-[10px] text-indigo-600 font-semibold tabular-nums whitespace-nowrap" title={`limit ${lim} − qty ${detected}`}>= {finalVal}</span>
                          ) : (
                            <span className="text-[10px] text-slate-400 tabular-nums">qty</span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-2">No colors detected. Add manually below.</p>
                )}
              </div>
              {hasConfusion() && (
                <div className="flex items-start gap-1.5 bg-amber-50 border border-amber-200 rounded-lg p-2">
                  <AlertCircle size={12} className="text-amber-600 shrink-0 mt-0.5" />
                  <p className="text-[10px] text-amber-700">Some colors detected with low confidence (⚠). Check counts and adjust before applying.</p>
                </div>
              )}
              {Object.values(result).some((q) => (Number(q) || 0) > 0) && Object.keys(limits || {}).length > 0 && (
                <p className="text-[10px] text-indigo-700 bg-indigo-50 rounded-lg p-2 border border-indigo-100">Final = limit − counted qty. Applied value shown in indigo (=N).</p>
              )}
              <div className="bg-amber-50 rounded-xl p-2.5 border border-amber-100">
                <p className="text-xs font-semibold text-amber-700 mb-2">Manual entry</p>
                <div className="flex gap-1.5">
                  <input list="ref-scan-color-list" type="text" value={manualColor} onChange={(e) => setManualColor(e.target.value)} placeholder="Color" className="flex-1 border border-amber-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-amber-400 bg-white" />
                  <input type="number" min="0" value={manualQty} onChange={(e) => setManualQty(e.target.value)} placeholder="Qty" className="w-20 border border-amber-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-amber-400 bg-white" />
                  <button onClick={handleAddManual} className="bg-amber-500 text-white rounded-lg px-2 py-1.5 text-xs font-medium hover:bg-amber-600"><Plus size={14} /></button>
                </div>
                <datalist id="ref-scan-color-list">{colors.map((c) => <option key={c} value={c} />)}</datalist>
              </div>
              <button onClick={() => { setResult(null); setScanImageDataUrl(""); setStep("scan-upload"); }} className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 transition-colors">
                <RotateCcw size={12} /> Rescan
              </button>
            </>
          )}
        </div>
        {step === "scan-results" && identifiedColors.length > 0 && (
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
            <Button onClick={handleApply} className="bg-indigo-600 hover:bg-indigo-700"><Check className="w-4 h-4 ml-1" /> Apply</Button>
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
            <Button onClick={doApply} className="bg-indigo-600 hover:bg-indigo-700"><Check className="w-4 h-4 ml-1" /> Apply anyway</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Dialog>
  );
}