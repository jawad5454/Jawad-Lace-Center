import { useState } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { base44 } from "@/api/base44Client";
import { uploadFile } from "@/lib/fileUpload";
import { ScanLine, Loader2, Check, RotateCcw, Plus, Camera, Image as ImageIcon, Crop, ArrowLeft, Package, AlertCircle, Layers } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { getColorBg } from "@/lib/colors";
import ScanCropOverlay from "@/components/stock/ScanCropOverlay";
import CanvasScanDialog from "@/components/stock/CanvasScanDialog";
import ReferenceScanDialog from "@/components/stock/ReferenceScanDialog";
import { useToast } from "@/components/ui/use-toast";

export default function ColorScanDialog({ open, onOpenChange, colors, limits = {}, colorBgColors = {}, onApply, item, onProfileSaved, onItemImageChange }) {
  const [showCanvasScan, setShowCanvasScan] = useState(false);
  const [showReferenceScan, setShowReferenceScan] = useState(false);
  const { t } = useLanguage();
  const { toast } = useToast();
  const [itemImageUrl, setItemImageUrl] = useState(item?.image_url || "");
  const [uploadingItem, setUploadingItem] = useState(false);

  const handleItemImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingItem(true);
    try {
      const { file_url } = await uploadFile(file);
      setItemImageUrl(file_url);
      if (item?.id) {
        await base44.entities.StockItem.update(item.id, { image_url: file_url });
      }
      onItemImageChange?.(file_url);
    } catch (err) {
      toast({ title: "Image upload failed", description: err?.message || "Check your connection and try again", variant: "destructive" });
    }
    setUploadingItem(false);
  };
  const [step, setStep] = useState("setup");
  const [itemShape, setItemShape] = useState("");
  const [unitsPerScan, setUnitsPerScan] = useState("");
  const [unitType, setUnitType] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [uploading, setUploading] = useState(false);
  const [scanningTotal, setScanningTotal] = useState(false);
  const [scanningColors, setScanningColors] = useState(false);
  const [showCrop, setShowCrop] = useState(false);
  const [totalCount, setTotalCount] = useState(null);
  const [result, setResult] = useState(null);
  const [manualColor, setManualColor] = useState("");
  const [manualQty, setManualQty] = useState("");
  const [verifying, setVerifying] = useState(false);
  const [itemVerified, setItemVerified] = useState(null);

  const handleUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await uploadFile(file);
      setImageUrl(file_url);
      setStep("preview");
      setItemVerified(null);
      handleVerifyItem(file_url);
    } catch (err) {
      toast({ title: "Image upload failed", description: err?.message || "Check your connection and try again", variant: "destructive" });
    }
    setUploading(false);
  };

  const handleVerifyItem = async (scanUrl) => {
    if (!itemImageUrl) { setItemVerified(true); return; }
    setVerifying(true);
    try {
      const res = await base44.integrations.Core.InvokeLLM({
        prompt: `You are comparing two images of inventory items. The FIRST image is a reference photo of a specific item type showing its exact shape, size, material, and packaging. The SECOND image is a scan photo of items in storage (almirah). Items in storage may appear differently — rolled, stacked, folded, or at a different angle — but should be the same fundamental item type. Determine if the items in the scan photo are the SAME type of item as the reference photo. Consider shape, material, texture, packaging style, and overall appearance. Return JSON with "match" (boolean) and "confidence" (number 0-100).`,
        file_urls: [itemImageUrl, scanUrl],
        response_json_schema: { type: "object", properties: { match: { type: "boolean" }, confidence: { type: "number" } } },
      });
      setItemVerified(res?.match === true);
    } catch (err) {
      setItemVerified(null);
    }
    setVerifying(false);
  };

  const handleCropComplete = async (croppedFile) => {
    setUploading(true);
    try {
      const { file_url } = await uploadFile(croppedFile);
      setImageUrl(file_url);
      setShowCrop(false);
      setItemVerified(null);
      handleVerifyItem(file_url);
    } catch (err) {}
    setUploading(false);
  };

  // Phase 1: Scan total item count
  const handleScanTotal = async () => {
    if (!imageUrl) return;
    setScanningTotal(true);
    try {
      const shapeMap = { roll: "Roll", sheet: "Sheet", bundle: "Bundle", pieces: "Loose Pieces" };
      const shapeLabel = shapeMap[itemShape] || itemShape;
      const shapeContext = shapeLabel ? `Item shape: ${shapeLabel}.` : "";
      const unitsContext = unitsPerScan ? `Approximately ${unitsPerScan} ${unitType || "pieces"} expected.` : "";

      const refContext = itemImageUrl
        ? "The FIRST image is a reference photo showing what ONE unit looks like (its exact shape, size, and packaging). The SECOND image is the scan photo containing items to count."
        : "The image is a scan photo containing items to count.";

      const res = await base44.integrations.Core.InvokeLLM({
        prompt: `You are an expert inventory counting AI analyzing a photo of items in storage (almirah/cupboard or manual handling view).

      CONTEXT:
      ${shapeContext}
      ${unitsContext}
      ${refContext}

      TASK: Count the TOTAL number of individual units visible in the scan photo.
      - Look carefully at each distinct piece, roll, sheet, or bundle.
      - Items may be rolled, stacked, folded, or partially visible in the storage.
      - Use the reference photo to understand what constitutes ONE unit.
      - Count every visible unit, even if partially obscured.

      Return only the total count as a number.`,
        file_urls: [itemImageUrl, imageUrl].filter(Boolean),
        response_json_schema: {
          type: "object",
          properties: { total: { type: "number" } },
        },
      });
      setTotalCount(Number(res?.total) || 0);
    } catch (err) {
      toast({ title: "Scan failed", description: "Could not count items. Please try again.", variant: "destructive" });
    }
    setScanningTotal(false);
  };

  // Phase 2: Scan color breakdown
  const handleScanColors = async () => {
    if (!imageUrl) return;
    setScanningColors(true);
    try {
      const colorHexList = colors.map(c => {
        const hex = colorBgColors?.[c] || getColorBg(c);
        return hex ? `${c} (${hex})` : c;
      }).join(", ");

      const shapeMap = { roll: "Roll", sheet: "Sheet", bundle: "Bundle", pieces: "Loose Pieces" };
      const shapeLabel = shapeMap[itemShape] || itemShape;
      const shapeContext = shapeLabel ? `Item shape: ${shapeLabel}.` : "";
      const totalContext = totalCount != null ? `Total items counted: ${totalCount}.` : "";

      const prompt = `You are an expert inventory color-counting AI. Analyze the scan photo to count items by color with maximum accuracy.

CONTEXT:
${shapeContext}
${totalContext}

${itemImageUrl ? "The FIRST image is a reference photo of this item type (showing its exact shape, size, and packaging). The SECOND image is the scan photo to analyze." : "The image is a scan photo to analyze."}

TASK: Identify each visible item in the scan photo, determine its color, and count how many units of each color exist.

KNOWN COLORS (match each item to the closest color name; hex values are provided for precise visual reference):
${colorHexList}

RULES:
- Count each individual unit/roll/sheet separately.
- Match colors precisely using both the color name and hex value.
- Items may be rolled, stacked, folded, or partially visible in storage (almirah/cupboard).
- Use the reference photo to understand what ONE unit looks like.
- Only include colors you can clearly identify with count > 0.
- The sum of all color counts should approximately equal ${totalCount != null ? totalCount : "the total count"}.

Return a JSON object: each matched color name → its counted quantity (number).`;

      const res = await base44.integrations.Core.InvokeLLM({
        prompt,
        file_urls: [itemImageUrl, imageUrl].filter(Boolean),
        response_json_schema: {
          type: "object",
          properties: {
            colors: {
              type: "array",
              items: {
                type: "object",
                properties: {
                  name: { type: "string" },
                  count: { type: "number" },
                },
                required: ["name", "count"],
              },
            },
          },
          required: ["colors"],
        },
      });
      const scanned = {};
      const lowerMap = {};
      colors.forEach((c) => { lowerMap[c.toLowerCase().trim()] = c; });
      const rawColors = Array.isArray(res?.colors) ? res.colors : [];
      for (const entry of rawColors) {
        const key = String(entry?.name || "").toLowerCase().trim();
        if (!key) continue;
        const matched = lowerMap[key] || colors.find((c) => {
          const lc = c.toLowerCase();
          return lc.includes(key) || key.includes(lc);
        });
        if (matched && Number(entry.count) > 0) scanned[matched] = Number(entry.count);
      }
      if (Object.keys(scanned).length === 0) {
        toast({ title: "No colors detected", description: "Could not identify colors. Try a clearer photo or mark manually.", variant: "destructive" });
      } else {
        setResult(scanned);
        setStep("results");
      }
    } catch (err) {
      toast({ title: "Color scan failed", description: "Could not identify colors. Please try again.", variant: "destructive" });
    }
    setScanningColors(false);
  };

  const computeFinal = (color, detected) => {
    const lim = Number(limits[color]) || 0;
    if (lim > 0) return lim;
    return Number(detected) || 0;
  };

  const handleAddManual = () => {
    if (!manualColor.trim() || !manualQty) return;
    setResult({ ...(result || {}), [manualColor.trim()]: Number(manualQty) || 0 });
    setManualColor(""); setManualQty("");
  };

  const handleAdjustFinal = (color, delta) => {
    const current = computeFinal(color, result?.[color] || 0);
    const newVal = Math.max(0, current + delta);
    const lim = Number(limits[color]) || 0;
    const newDetected = lim > 0 ? Math.max(0, lim - newVal) : newVal;
    setResult({ ...result, [color]: newDetected });
  };

  const handleApply = () => {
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
    setImageUrl(""); setResult(null); setTotalCount(null); setManualColor(""); setManualQty("");
    setShowCrop(false); setStep("setup"); setItemShape(""); setUnitsPerScan(""); setUnitType("");
    setItemImageUrl(item?.image_url || ""); setItemVerified(null); setVerifying(false);
  };

  const identifiedColors = result ? Object.entries(result).filter(([, v]) => Number(v) > 0) : [];
  const limitColors = identifiedColors.filter(([c]) => (Number(limits[c]) || 0) > 0);
  const colorSum = identifiedColors.reduce((s, [, v]) => s + (Number(v) || 0), 0);
  const qtyMatch = totalCount != null && colorSum === totalCount;

  const shapes = [
    { value: "roll", label: t("scan.shapeRoll") },
    { value: "sheet", label: t("scan.shapeSheet") },
    { value: "bundle", label: t("scan.shapeBundle") },
    { value: "pieces", label: t("scan.shapePieces") },
  ];

  return (
    <Dialog open={open} onOpenChange={(v) => { if (!v) handleReset(); onOpenChange(v); }}>
      <DialogContent className="max-w-md">
        <DialogHeader>
          <DialogTitle className="text-base">{t("scan.title")}</DialogTitle>
        </DialogHeader>
        <div className="space-y-3 py-2">
          {/* Step 1: Setup */}
          {step === "setup" && (
            <div className="space-y-3">
              {!itemImageUrl && (
                <div className="bg-amber-50 border border-amber-200 rounded-xl p-3 space-y-2">
                  <div className="flex items-center gap-1.5">
                    <AlertCircle size={14} className="text-amber-600" />
                    <p className="text-xs font-semibold text-amber-700">Upload an item photo first for accurate color scanning</p>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <label className="flex items-center justify-center gap-1.5 bg-amber-500 text-white rounded-lg px-3 py-2.5 text-sm font-medium cursor-pointer hover:bg-amber-600 transition-colors">
                      {uploadingItem ? <Loader2 className="w-4 h-4 animate-spin" /> : <><Camera size={16} /> Camera</>}
                      <input type="file" accept="image/*" capture="environment" onChange={handleItemImageUpload} className="hidden" disabled={uploadingItem} />
                    </label>
                    <label className="flex items-center justify-center gap-1.5 bg-amber-500 text-white rounded-lg px-3 py-2.5 text-sm font-medium cursor-pointer hover:bg-amber-600 transition-colors">
                      {uploadingItem ? <Loader2 className="w-4 h-4 animate-spin" /> : <><ImageIcon size={16} /> Gallery</>}
                      <input type="file" accept="image/*" onChange={handleItemImageUpload} className="hidden" disabled={uploadingItem} />
                    </label>
                  </div>
                  <p className="text-[10px] text-amber-600 text-center">The system will recognize the item shape/size from this photo</p>
                </div>
              )}
              {itemImageUrl && (
                <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  <img src={itemImageUrl} alt="item" className="w-10 h-10 object-cover rounded-md border border-emerald-200" />
                  <span className="text-xs text-emerald-700">Item photo ready ✓</span>
                </div>
              )}
              <p className="text-xs text-blue-600 bg-blue-50 rounded-lg p-2">{t("scan.setupDesc")}</p>
              <div className="flex items-start gap-1.5 bg-amber-50 border border-amber-200 rounded-lg p-2">
                <AlertCircle size={12} className="text-amber-600 shrink-0 mt-0.5" />
                <p className="text-[10px] text-amber-700">AI scanning requires integration credits. Use "Manual Count" below for free counting without credits.</p>
              </div>
              <div>
                <label className="text-sm font-medium text-slate-700 mb-1.5 block">{t("scan.itemShape")}</label>
                <div className="grid grid-cols-2 gap-2">
                  {shapes.map(s => (
                    <button key={s.value} onClick={() => setItemShape(s.value)}
                      className={`px-3 py-2 rounded-lg text-sm font-medium border-2 transition-colors ${itemShape === s.value ? "border-slate-900 bg-slate-900 text-white" : "border-slate-200 text-slate-600 hover:border-slate-300"}`}>
                      {s.label}
                    </button>
                  ))}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1.5 block">{t("scan.unitsPerScan")}</label>
                  <input type="number" min="1" value={unitsPerScan} onChange={(e) => setUnitsPerScan(e.target.value)}
                    placeholder="e.g. 10" className="w-full border-2 border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-slate-900" />
                </div>
                <div>
                  <label className="text-sm font-medium text-slate-700 mb-1.5 block">{t("scan.unitType")}</label>
                  <input type="text" value={unitType} onChange={(e) => setUnitType(e.target.value)}
                    placeholder="e.g. pieces" className="w-full border-2 border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-slate-900" />
                </div>
              </div>
              <button onClick={() => { setResult({}); setTotalCount(null); setStep("results"); }} className="w-full flex items-center justify-center gap-2 bg-emerald-50 border border-emerald-200 text-emerald-700 rounded-lg py-2.5 text-sm font-medium hover:bg-emerald-100 transition-colors">
                Manual Count (Free - No Credits)
              </button>
              <button onClick={() => setShowCanvasScan(true)} className="w-full flex items-center justify-center gap-2 bg-violet-50 border border-violet-200 text-violet-700 rounded-lg py-2.5 text-sm font-medium hover:bg-violet-100 transition-colors">
                <ScanLine className="w-4 h-4" /> Free Canvas Scan (No Credits)
              </button>
              <button onClick={() => setShowReferenceScan(true)} className="w-full flex items-center justify-center gap-2 bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg py-2.5 text-sm font-medium hover:bg-indigo-100 transition-colors">
                <Layers className="w-4 h-4" /> Reference Scan (Save Once, Scan Anytime)
              </button>
              <Button onClick={() => setStep("upload")} disabled={!itemShape || !itemImageUrl} className="w-full h-11">
                {t("scan.continueToUpload")} <ArrowLeft className="w-4 h-4 mr-1" />
              </Button>
            </div>
          )}

          {/* Step 2: Upload */}
          {step === "upload" && !imageUrl && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-slate-400 hover:bg-slate-50 transition-colors">
                  {uploading ? <Loader2 className="w-7 h-7 animate-spin text-slate-400" /> : (
                    <><Camera size={32} className="text-slate-400 mb-2" /><span className="text-sm text-slate-600 font-medium">{t("scan.camera")}</span></>
                  )}
                  <input type="file" accept="image/*" capture="environment" onChange={handleUpload} className="hidden" disabled={uploading} />
                </label>
                <label className="flex flex-col items-center justify-center h-40 border-2 border-dashed border-slate-300 rounded-xl cursor-pointer hover:border-slate-400 hover:bg-slate-50 transition-colors">
                  {uploading ? <Loader2 className="w-7 h-7 animate-spin text-slate-400" /> : (
                    <><ImageIcon size={32} className="text-slate-400 mb-2" /><span className="text-sm text-slate-600 font-medium">{t("scan.gallery")}</span></>
                  )}
                  <input type="file" accept="image/*" onChange={handleUpload} className="hidden" disabled={uploading} />
                </label>
              </div>
              <button onClick={() => setStep("setup")} className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 transition-colors">
                <ArrowLeft size={12} className="rotate-180" /> {t("scan.back")}
              </button>
            </div>
          )}

          {/* Step 3: Preview + two-phase scan */}
          {step === "preview" && !showCrop && (
            <>
              <img src={imageUrl} alt="scan" className="w-full h-44 object-cover rounded-xl" />
              {verifying && (
                <div className="flex items-center justify-center gap-2 py-2">
                  <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
                  <span className="text-sm text-blue-600">{t("scan.verifying")}</span>
                </div>
              )}
              {itemVerified === true && (
                <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 mb-1">
                  <Check size={16} className="text-emerald-600" />
                  <span className="text-sm text-emerald-700">{t("scan.itemMatch")}</span>
                </div>
              )}
              {itemVerified === false && (
                <div className="flex items-center gap-2 bg-red-50 border border-red-200 rounded-lg px-3 py-2 mb-1">
                  <AlertCircle size={16} className="text-red-600" />
                  <span className="text-sm text-red-700">{t("scan.itemMismatch")}</span>
                </div>
              )}
              {(scanningTotal || scanningColors) ? (
                <div className="flex items-center justify-center py-4 gap-2">
                  <Loader2 className="w-6 h-6 animate-spin text-slate-400" />
                  <span className="text-sm text-slate-500">{scanningTotal ? t("scan.scanTotal") + "..." : t("scan.identifying")}</span>
                </div>
              ) : (
                <>
                  {/* Phase 1: Total count */}
                  <div className={`rounded-xl p-3 border-2 ${totalCount != null ? "border-emerald-300 bg-emerald-50" : "border-slate-200 bg-slate-50"}`}>
                    <div className="flex items-center justify-between mb-2">
                      <div className="flex items-center gap-1.5">
                        <Package size={16} className="text-slate-500" />
                        <span className="text-sm font-medium text-slate-700">{t("scan.totalItems")}</span>
                      </div>
                      {totalCount != null && <span className="text-2xl font-bold text-emerald-600 tabular-nums">{totalCount}</span>}
                    </div>
                    <Button variant={totalCount != null ? "outline" : "default"} onClick={handleScanTotal} className="w-full h-9 text-sm">
                      {t("scan.scanTotal")}
                    </Button>
                  </div>
                  {/* Phase 2: Color breakdown */}
                  <Button onClick={handleScanColors} className="w-full h-10">
                    <ScanLine className="w-4 h-4 ml-1" /> {t("scan.scanColors")}
                  </Button>
                  <div className="flex gap-2">
                    <Button variant="outline" onClick={() => setShowCrop(true)} className="flex-1 h-9">
                      <Crop className="w-4 h-4 ml-1" /> {t("scan.crop")}
                    </Button>
                    <button onClick={() => { setImageUrl(""); setTotalCount(null); setStep("upload"); }} className="text-xs text-slate-400 hover:text-slate-600 px-2">
                      {t("scan.changeImage")}
                    </button>
                  </div>
                </>
              )}
            </>
          )}

          {/* Crop mode */}
          {step === "preview" && showCrop && (
            uploading ? (
              <div className="flex items-center justify-center h-48"><Loader2 className="w-7 h-7 animate-spin text-slate-400" /></div>
            ) : (
              <ScanCropOverlay imageUrl={imageUrl} onCropComplete={handleCropComplete} onCancel={() => setShowCrop(false)} />
            )
          )}

          {/* Step 4: Results */}
          {step === "results" && result && (
            <>
              <img src={imageUrl} alt="scan" className="w-full h-28 object-cover rounded-xl" />
              {totalCount != null && (
                <div className="flex items-center justify-between bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2">
                  <span className="text-sm font-medium text-emerald-700">{t("scan.totalCounted")}</span>
                  <span className="text-xl font-bold text-emerald-600 tabular-nums">{totalCount}</span>
                </div>
              )}
              {totalCount != null && identifiedColors.length > 0 && (
                <div className={`rounded-lg px-3 py-2 border ${qtyMatch ? "bg-emerald-50 border-emerald-200" : "bg-amber-50 border-amber-200"}`}>
                  <div className="flex items-center justify-between">
                    <span className="text-sm font-medium text-slate-700">{t("scan.qtyCheck")}</span>
                    {qtyMatch ? <Check size={16} className="text-emerald-600" /> : <AlertCircle size={16} className="text-amber-600" />}
                  </div>
                  <div className="flex items-center justify-between mt-1">
                    <span className="text-xs text-slate-500">{t("scan.totalCounted")}: <strong className="tabular-nums">{totalCount}</strong></span>
                    <span className="text-xs text-slate-500">{t("scan.colorSum")}: <strong className="tabular-nums">{colorSum}</strong></span>
                  </div>
                  {!qtyMatch && <p className="text-xs text-amber-600 mt-1">{t("scan.qtyMismatch")}</p>}
                </div>
              )}
              <p className="text-[11px] text-blue-600 bg-blue-50 rounded-lg p-2">{t("scan.limitSubHint")}</p>
              <div className="bg-slate-50 rounded-xl p-2.5 max-h-40 overflow-y-auto">
                <p className="text-xs font-semibold text-slate-600 mb-2">{t("scan.identified")} ({identifiedColors.length}):</p>
                {identifiedColors.length > 0 ? (
                  <div className="space-y-1.5">
                    {identifiedColors.map(([color, detected]) => {
                      const lim = Number(limits[color]) || 0;
                      const finalVal = computeFinal(color, detected);
                      const bg = colorBgColors?.[color] || getColorBg(color);
                      return (
                        <div key={color} className="flex items-center gap-2 text-xs bg-white rounded-lg px-2 py-1.5 border border-slate-100">
                          <div className="w-5 h-5 rounded-md border border-slate-200 shrink-0" style={{ backgroundColor: bg || "#f1f5f9" }} />
                          <span className="flex-1 truncate text-slate-700">{color}</span>
                          <span className="text-lg font-bold text-slate-900 leading-none tabular-nums">{finalVal}</span>
                          {lim > 0 && <span className="text-[10px] text-slate-400">→{lim}</span>}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-xs text-slate-400 text-center py-2">{t("scan.noColors")}</p>
                )}
              </div>
              <div className="bg-amber-50 rounded-xl p-2.5 border border-amber-100">
                <p className="text-xs font-semibold text-amber-700 mb-2">{t("scan.manualEntry")}</p>
                <div className="flex gap-1.5">
                  <input list="scan-color-list" type="text" value={manualColor} onChange={(e) => setManualColor(e.target.value)} placeholder={t("scan.colorName")} className="flex-1 border border-amber-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-amber-400 bg-white" />
                  <input type="number" min="0" value={manualQty} onChange={(e) => setManualQty(e.target.value)} placeholder={t("scan.yourEstimate")} className="w-20 border border-amber-200 rounded-lg px-2 py-1.5 text-xs focus:outline-none focus:border-amber-400 bg-white" />
                  <button onClick={handleAddManual} className="bg-amber-500 text-white rounded-lg px-2 py-1.5 text-xs font-medium hover:bg-amber-600"><Plus size={14} /></button>
                </div>
                <datalist id="scan-color-list">{colors.map((c) => <option key={c} value={c} />)}</datalist>
              </div>
              <button onClick={() => { setResult(null); setStep("preview"); }} className="flex items-center gap-1 text-xs text-slate-400 hover:text-slate-600 transition-colors">
                <RotateCcw size={12} /> {t("scan.rescan")}
              </button>
            </>
          )}
        </div>
        {step === "results" && result && identifiedColors.length > 0 && (
          <DialogFooter>
            <Button variant="outline" onClick={() => onOpenChange(false)}>{t("scan.cancel")}</Button>
            <Button onClick={handleApply}><Check className="w-4 h-4 ml-1" /> {t("scan.apply")}</Button>
          </DialogFooter>
        )}
      </DialogContent>
      <CanvasScanDialog
        open={showCanvasScan}
        onOpenChange={setShowCanvasScan}
        colors={colors}
        limits={limits}
        colorBgColors={colorBgColors}
        onApply={(entries) => { onApply(entries); handleReset(); onOpenChange(false); }}
      />
      <ReferenceScanDialog
        open={showReferenceScan}
        onOpenChange={setShowReferenceScan}
        colors={colors}
        limits={limits}
        colorBgColors={colorBgColors}
        item={item}
        onApply={(entries) => { onApply(entries); handleReset(); onOpenChange(false); }}
      />
    </Dialog>
  );
}