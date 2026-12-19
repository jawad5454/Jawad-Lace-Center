import { useState, useRef, useMemo } from "react";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Upload, ImageIcon, Loader2, CheckCircle2, X, ImagePlus, ArrowRight, Crown, Copy } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { base44 } from "@/api/base44Client";
import { uploadFile } from "@/lib/fileUpload";
import { updateCachedItem } from "@/lib/offlineCache";
import { propagateItemToBranches } from "@/lib/branchSync";

let _pid = 0;

export default function BulkPhotoUpload({ open, onOpenChange, items }) {
  const [photos, setPhotos] = useState([]); // { id, file, previewUrl, assignedTo }
  const [skipExisting, setSkipExisting] = useState(true);
  const [masterOnly, setMasterOnly] = useState(true);
  const [selectedId, setSelectedId] = useState(null);
  const [uploading, setUploading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [done, setDone] = useState(false);
  const inputRef = useRef(null);
  const { toast } = useToast();

  const orderedItems = useMemo(
    () => [...items].sort((a, b) => (a.sort_order ?? 0) - (b.sort_order ?? 0)),
    [items]
  );
  // Master items = Branch No 1 originals (no master_item_id). Copies inherit
  // their photo from the master, so by default we only show masters here to
  // avoid duplicate names. If no masters exist in the current view (e.g. a
  // non-master branch is selected), fall back to showing everything.
  const masters = useMemo(
    () => orderedItems.filter((i) => !i.master_item_id),
    [orderedItems]
  );
  const baseList = masterOnly && masters.length > 0 ? masters : orderedItems;
  const visibleItems = useMemo(
    () => (skipExisting ? baseList.filter((i) => !i.image_url) : baseList),
    [baseList, skipExisting]
  );

  const tray = photos.filter((p) => !p.assignedTo);
  const assigned = photos.filter((p) => p.assignedTo);
  const pairs = assigned
    .map((p) => ({ photo: p, item: visibleItems.find((i) => i.id === p.assignedTo) }))
    .filter((p) => p.item);

  const handleSelect = (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const withPreviews = files.map((file) => ({
      id: ++_pid,
      file,
      previewUrl: URL.createObjectURL(file),
      assignedTo: null,
    }));
    setPhotos((prev) => [...prev, ...withPreviews]);
    setSelectedId(withPreviews[0].id);
    setDone(false);
    e.target.value = "";
  };

  const assignTo = (itemId) => {
    if (!selectedId) return;
    setPhotos((prev) => prev.map((p) => {
      if (p.assignedTo === itemId) return { ...p, assignedTo: null };
      if (p.id === selectedId) return { ...p, assignedTo: itemId };
      return p;
    }));
    setSelectedId(null);
    setDone(false);
  };

  const unassign = (photoId) => {
    setPhotos((prev) => prev.map((p) => (p.id === photoId ? { ...p, assignedTo: null } : p)));
    setDone(false);
  };

  const removePhoto = (photoId) => {
    setPhotos((prev) => {
      const target = prev.find((p) => p.id === photoId);
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((p) => p.id !== photoId);
    });
    if (selectedId === photoId) setSelectedId(null);
  };

  const reset = () => {
    photos.forEach((p) => URL.revokeObjectURL(p.previewUrl));
    setPhotos([]);
    setSelectedId(null);
    setProgress(0);
    setDone(false);
    setUploading(false);
  };

  const handleClose = (open) => {
    if (!open && !uploading) reset();
    onOpenChange(open);
  };

  const handleUpload = async () => {
    if (!pairs.length || uploading) return;
    setUploading(true);
    setProgress(0);
    let ok = 0, fail = 0;
    for (let i = 0; i < pairs.length; i++) {
      const { photo, item } = pairs[i];
      try {
        const { file_url } = await uploadFile(photo.file);
        await base44.entities.StockItem.update(item.id, { image_url: file_url });
        updateCachedItem(item.id, { image_url: file_url });
        // Master (Branch No 1) item — propagate the photo to all branch copies.
        if (!item.master_item_id) {
          await propagateItemToBranches(item.id, { image_url: file_url });
        }
        ok++;
      } catch (err) {
        fail++;
      }
      setProgress(i + 1);
    }
    setUploading(false);
    setDone(true);
    toast({
      title: fail === 0 ? `تصاویر اپ لوڈ ہو گئیں ✓ (${ok})` : `${ok} کامیاب، ${fail} ناکام`,
      variant: fail > 0 && ok === 0 ? "destructive" : "default",
    });
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent className="max-w-md max-h-[90vh] flex flex-col">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2">
            <ImageIcon size={18} /> Bulk Photo Upload
          </DialogTitle>
        </DialogHeader>

        <p className="text-xs text-slate-500 -mt-1">
          پہلے تصویر منتخب کریں، پھر آئٹم پر ٹیپ کریں — جس آئٹم کو جو تصویر چاہیے وہ لگا دیں۔
        </p>

        <div className="flex flex-col gap-1.5">
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
            <Checkbox checked={skipExisting} onCheckedChange={(v) => setSkipExisting(!!v)} />
            صرف وہ آئٹم دکھائیں جن کی تصویر نہیں ہے
          </label>
          <label className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer select-none">
            <Checkbox checked={masterOnly} onCheckedChange={(v) => setMasterOnly(!!v)} />
            صرف ماسٹر آئٹم (برانچ 1) دکھائیں
          </label>
        </div>
        <p className="text-[11px] text-slate-500 -mt-1 leading-relaxed">
          ماسٹر آئٹم (برانچ 1) پر تصویر لگانے سے وہ خودکار طور پر تمام برانچز میں چلی جائے گی۔
        </p>

        <input ref={inputRef} type="file" accept="image/*" multiple onChange={handleSelect} className="hidden" />

        {/* Photo tray */}
        <div className="border-2 border-dashed border-slate-200 rounded-xl p-2">
          {tray.length === 0 ? (
            <button
              onClick={() => inputRef.current?.click()}
              disabled={uploading}
              className="w-full flex flex-col items-center justify-center py-5 hover:bg-slate-50 transition-colors"
            >
              <Upload size={22} className="text-slate-400 mb-1" />
              <span className="text-sm font-medium text-slate-600">تصاویر منتخب کریں</span>
              <span className="text-[11px] text-slate-400 mt-0.5">{visibleItems.length} آئٹم دستیاب</span>
            </button>
          ) : (
            <>
              <div className="flex items-center justify-between mb-1.5 px-0.5">
                <span className="text-[11px] font-semibold text-slate-500">
                  ٹری ({tray.length}) — ایک کو منتخب کریں
                </span>
                <button onClick={() => inputRef.current?.click()} disabled={uploading} className="text-[11px] text-primary font-semibold flex items-center gap-1 disabled:opacity-50">
                  <ImagePlus size={12} /> مزید
                </button>
              </div>
              <div className="flex gap-2 overflow-x-auto pb-1 no-scrollbar">
                {tray.map((p) => (
                  <div key={p.id} className="relative shrink-0">
                    <button
                      onClick={() => setSelectedId(p.id)}
                      disabled={uploading}
                      className={`block rounded-lg overflow-hidden border-2 transition-all ${selectedId === p.id ? "border-primary ring-2 ring-primary/30 scale-95" : "border-slate-200"}`}
                    >
                      <img src={p.previewUrl} alt="" className="w-16 h-16 object-cover" />
                    </button>
                    {!uploading && (
                      <button
                        onClick={() => removePhoto(p.id)}
                        className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-700 text-white flex items-center justify-center shadow"
                      >
                        <X size={11} />
                      </button>
                    )}
                    {selectedId === p.id && (
                      <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 bg-primary text-primary-foreground text-[9px] font-bold px-1.5 py-0.5 rounded-full whitespace-nowrap flex items-center gap-0.5 shadow">
                        <ArrowRight size={9} /> آئٹم
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Item list */}
        <div className="flex-1 min-h-0 overflow-y-auto space-y-1.5 pr-1 -mr-1">
          {visibleItems.map((item) => {
            const ap = photos.find((p) => p.assignedTo === item.id);
            const isTarget = !!selectedId;
            return (
              <div
                key={item.id}
                onClick={() => isTarget && assignTo(item.id)}
                className={`w-full flex items-center gap-2.5 rounded-lg border p-2 text-left transition-all ${
                  ap ? "bg-emerald-50 border-emerald-300"
                  : isTarget ? "bg-slate-50 border-slate-200 hover:border-primary hover:bg-primary/5 cursor-pointer"
                  : "bg-white border-slate-100"
                } ${!isTarget && !ap ? "opacity-60" : ""}`}
              >
                <div className="w-11 h-11 rounded-md border border-slate-200 overflow-hidden shrink-0 bg-slate-100 flex items-center justify-center">
                  {ap ? (
                    <img src={ap.previewUrl} alt="" className="w-full h-full object-cover" />
                  ) : item.image_url ? (
                    <img src={item.image_url} alt="" className="w-full h-full object-cover" />
                  ) : (
                    <ImageIcon size={16} className="text-slate-300" />
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <p className="text-sm font-bold text-slate-800 truncate">{item.name}</p>
                    {item.master_item_id ? (
                      <span className="shrink-0 inline-flex items-center gap-0.5 text-[9px] font-bold text-slate-500 bg-slate-100 border border-slate-200 px-1 py-0.5 rounded-full">
                        <Copy size={8} /> کاپی
                      </span>
                    ) : (
                      <span className="shrink-0 inline-flex items-center gap-0.5 text-[9px] font-bold text-amber-700 bg-amber-50 border border-amber-200 px-1 py-0.5 rounded-full">
                        <Crown size={9} /> ماسٹر
                      </span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-400 truncate">
                    {ap ? "تصویر لگ گئی ✓" : item.image_url ? "پہلے سے تصویر ہے" : "تصویر نہیں"}
                  </p>
                </div>
                {ap && !uploading && (
                  <button
                    onClick={(e) => { e.stopPropagation(); unassign(ap.id); }}
                    className="shrink-0 w-6 h-6 rounded-full bg-white border border-slate-300 flex items-center justify-center text-slate-500 hover:text-destructive"
                  >
                    <X size={12} />
                  </button>
                )}
                {uploading && ap && (
                  <span className="shrink-0">
                    {progress > pairs.findIndex((pp) => pp.photo.id === ap.id) ? (
                      <CheckCircle2 size={16} className="text-emerald-500" />
                    ) : progress === pairs.findIndex((pp) => pp.photo.id === ap.id) ? (
                      <Loader2 size={16} className="animate-spin text-slate-400" />
                    ) : null}
                  </span>
                )}
              </div>
            );
          })}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 mt-2">
          <Button variant="ghost" size="sm" onClick={reset} disabled={uploading || !photos.length}>
            <X size={14} className="ml-1" /> صاف کریں
          </Button>
          {uploading ? (
            <span className="text-sm font-semibold text-slate-600">
              اپ لوڈ ہو رہا ہے {progress}/{pairs.length}…
            </span>
          ) : done ? (
            <span className="text-sm font-semibold text-emerald-600">مکمل ✓</span>
          ) : (
            <Button onClick={handleUpload} disabled={!pairs.length}>
              <Upload size={16} className="ml-1" /> اپ لوڈ کریں ({pairs.length})
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}