import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Camera, Loader2, MapPin, X, Settings2, ChevronDown, ChevronUp, ArrowLeft } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { uploadFile } from "@/lib/fileUpload";
import { useToast } from "@/components/ui/use-toast";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";

const categoryLabels = { LACE: "Lace", DAHGA: "Thread", PEARL: "Pearl" };

export default function ItemInfoBar({ item, totalQty, totalAmount, prevItem, nextItem, onPrev, onNext, currentItemIndex, siblingItems, onJumpToItem, saveStatus, imageUrl, onImageChange, onImageMarker, markerCount, currentColor, currentLimit, onLimitChange, controlsCollapsed, onToggleControls, onBack }) {
  const { t } = useLanguage();
  const { toast } = useToast();
  const [uploading, setUploading] = useState(false);
  const imageInputRef = useRef(null);

  const sNo = currentItemIndex >= 0 ? currentItemIndex + 1 : "—";
  const totalItems = siblingItems?.length || 0;

  const handleImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const { file_url } = await uploadFile(file);
      onImageChange(file_url);
    } catch (err) {
      toast({ title: "تصویر اپ لوڈ نہیں ہوئی", variant: "destructive" });
    }
    setUploading(false);
    if (imageInputRef.current) imageInputRef.current.value = "";
  };

  return (
    <div className="mb-3" dir="ltr">
      <div className="flex items-center gap-1.5 min-w-0">
        <button onClick={onBack} className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 active:scale-95 transition-all shrink-0" title="Back">
          <ArrowLeft size={20} />
        </button>
        <button onClick={onPrev} disabled={!prevItem} className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 active:scale-95 transition-all disabled:opacity-30 shrink-0">
          <ChevronLeft size={20} />
        </button>
        <div className="flex-1 min-w-0 text-center">
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button className="inline-flex items-center gap-1">
                <span className="font-bold text-lg text-slate-900 tabular-nums">{sNo}</span>
                <span className="text-xs text-slate-400 tabular-nums">/ {totalItems}</span>
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="center" className="max-h-72 overflow-y-auto w-56">
              {siblingItems?.map((si, idx) => (
                <DropdownMenuItem key={si.id} onClick={() => onJumpToItem(si.id)} className={`cursor-pointer ${si.id === item.id ? "bg-slate-900 text-white" : ""}`}>
                  <span className="text-xs tabular-nums ml-1 w-6 text-center">{idx + 1}</span>
                  <span className="text-xs font-medium truncate flex-1">{si.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
          <p className="font-bold text-xl text-slate-900 truncate px-2">{item.name}</p>
          <div className="flex items-center justify-center gap-1.5 text-[10px] text-slate-500 mt-0.5 flex-wrap">
            <span>{categoryLabels[item.category]}</span>
            <span className="text-slate-300">·</span>
            <span>{t("item.price")}: <b className="tabular-nums text-slate-700">{item.price?.toLocaleString()}</b></span>
            <span className="text-slate-300">·</span>
            <span>{t("item.quantity")}: <b className="tabular-nums text-slate-700">{totalQty}</b></span>
            <span className="text-slate-300">·</span>
            <span className="text-emerald-600">{t("item.totalAmount")}: <b className="tabular-nums">{totalAmount.toLocaleString()}</b></span>
          </div>
          {currentColor && (
            <div className="flex items-center justify-center gap-1.5 mt-1">
              <Settings2 size={12} className="text-slate-400" />
              <span className="text-[10px] text-slate-500">Limit</span>
              <input type="number" min="0" value={currentLimit ?? ""} onChange={(e) => onLimitChange(currentColor, e.target.value)} placeholder="—" className="w-16 text-center border border-slate-200 rounded-md px-1.5 py-0.5 text-xs tabular-nums focus:outline-none focus:border-slate-900" />
            </div>
          )}
        </div>
        <button onClick={onNext} disabled={!nextItem} className="p-2 rounded-lg bg-slate-900 text-white active:bg-slate-700 active:scale-95 transition-all disabled:opacity-30 shrink-0">
          <ChevronRight size={20} />
        </button>
        <button onClick={onToggleControls} className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 active:scale-95 transition-all shrink-0" title={controlsCollapsed ? "Show controls" : "Hide controls"}>
          {controlsCollapsed ? <ChevronDown size={20} /> : <ChevronUp size={20} />}
        </button>
      </div>

      <div className="flex justify-center h-4 mt-0.5">
        {saveStatus === "saving" && <span className="text-[10px] text-slate-400">{t("common.saving")}</span>}
        {saveStatus === "saved" && <span className="text-[10px] text-emerald-500">{t("common.saved")}</span>}
        {saveStatus === "pending" && <span className="text-[10px] text-amber-500">{t("common.editing")}</span>}
      </div>

      <div className="mt-1.5 flex items-center justify-center">
        <div className="flex items-center gap-2 shrink-0">
          {imageUrl ? (
            <div className="relative">
              <button onClick={onImageMarker} className="relative w-12 h-12 rounded-xl overflow-hidden border border-slate-200 active:scale-95 transition-transform">
                <img src={imageUrl} alt="item" className="w-full h-full object-cover" />
                {markerCount > 0 && (
                  <span className="absolute bottom-0 right-0 bg-indigo-500 text-white text-[8px] font-bold px-1 rounded-tl-md leading-none py-0.5 flex items-center gap-0.5">
                    <MapPin size={7} />{markerCount}
                  </span>
                )}
              </button>
              <button onClick={() => onImageChange("")} className="absolute -top-1.5 -right-1.5 bg-red-500 text-white rounded-full p-0.5 shadow-sm hover:bg-red-600 transition-colors z-10">
                <X size={11} />
              </button>
            </div>
          ) : (
            <label className="w-12 h-12 rounded-xl border-2 border-dashed border-slate-300 flex flex-col items-center justify-center gap-0.5 hover:border-indigo-400 hover:bg-indigo-50/40 transition-colors text-slate-400 hover:text-indigo-500 cursor-pointer">
              {uploading ? <Loader2 size={16} className="animate-spin" /> : <Camera size={16} />}
              <span className="text-[8px] font-medium leading-none">Photo</span>
              <input ref={imageInputRef} type="file" accept="image/*" onChange={handleImageUpload} className="absolute opacity-0 pointer-events-none w-0 h-0" disabled={uploading} />
            </label>
          )}
        </div>
      </div>
    </div>
  );
}