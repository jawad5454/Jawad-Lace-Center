import { useState, useEffect, useRef } from "react";
import { db } from "@/lib/offlineDb";
import { base44 } from "@/api/base44Client";
import { loadSettings, saveSettings, DEFAULT_SETTINGS } from "@/lib/settings";
import { useLanguage } from "@/lib/i18n";
import { useBranch } from "@/lib/branchContext";
import { useToast } from "@/components/ui/use-toast";
import { useNavigate } from "react-router-dom";
import { Gauge, RotateCcw, Check, Database, Plus, Eraser, MapPin, Package, Trash2, ChevronDown, ChevronUp, UserX, ArrowRight, Megaphone, Sparkles } from "lucide-react";
import NewCategoryDialog from "@/components/stock/NewCategoryDialog";
import NewBranchDialog from "@/components/stock/NewBranchDialog";
import ConfirmDialog from "@/components/stock/ConfirmDialog";
import StrongConfirmDialog from "@/components/stock/StrongConfirmDialog";
import { trackEvent } from "@/lib/analytics";
import PrinterCard from "@/components/printer/PrinterCard";
import KeyMapper from "@/components/KeyMapper";
import DataExportButton from "@/components/settings/DataExportButton";
import QuickPriceAdjust from "@/components/settings/QuickPriceAdjust";
import QuickColorManage from "@/components/settings/QuickColorManage";

export default function Settings() {
  const { t, lang, setLang } = useLanguage();
  const { getBranchQuery, matchesBranch, selectedBranches } = useBranch();
  const { toast } = useToast();
  const navigate = useNavigate();
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [flashSaved, setFlashSaved] = useState(false);
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [showNewBranch, setShowNewBranch] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [showDeleteAllItemsConfirm, setShowDeleteAllItemsConfirm] = useState(false);
  const [branches, setBranches] = useState([]);
  const [customCats, setCustomCats] = useState([]);
  const [deleteBranch, setDeleteBranch] = useState(null);
  const [deleteCat, setDeleteCat] = useState(null);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [showDeleteAccountConfirm, setShowDeleteAccountConfirm] = useState(false);
  const flashTimerRef = useRef(null);

  useEffect(() => {
    trackEvent("page_view_settings");
    loadSettings().then((s) => { setSettings(s); setLoading(false); });
    db.Branch.list("-created_date", 50).then(setBranches).catch(() => {});
    db.Category.list("sort_order", 100).then(setCustomCats).catch(() => {});
  }, []);

  const handleClearAll = async () => {
    try {
      if (selectedBranches.length > 1) {
        const allItems = await db.StockItem.filter({}, "-created_date", 500);
        const targetIds = allItems.filter(matchesBranch).map((i) => i.id);
        if (targetIds.length > 0) await db.StockItem.bulkUpdate(targetIds.map((id) => ({ id, color_quantities: {}, total_quantity: 0, total_amount: 0 })));
      } else {
        await db.StockItem.updateMany(getBranchQuery(), { $set: { color_quantities: {}, total_quantity: 0, total_amount: 0 } });
      }
      toast({ title: t("dashboard.allCleared"), duration: 1500 });
    } catch (e) {}
  };

  const handleDeleteAllItems = async () => {
    try {
      if (selectedBranches.length > 1) {
        const allItems = await db.StockItem.filter({}, "-created_date", 500);
        const targetIds = allItems.filter(matchesBranch).map((i) => i.id);
        if (targetIds.length > 0) await db.StockItem.deleteMany({ id: { $in: targetIds } });
      } else {
        await db.StockItem.deleteMany(getBranchQuery());
      }
      toast({ title: "All items deleted", duration: 1500 });
    } catch (e) {}
  };

  const handleDeleteBranch = async () => {
    if (!deleteBranch) return;
    try {
      await db.StockItem.deleteMany({ branch_id: deleteBranch.id });
      await db.Branch.delete(deleteBranch.id);
      toast({ title: t("settings.branchDeleted"), duration: 1500 });
      setBranches((prev) => prev.filter((b) => b.id !== deleteBranch.id));
    } catch (e) {}
    setDeleteBranch(null);
  };

  const handleDeleteCategory = async () => {
    if (!deleteCat) return;
    try {
      await db.StockItem.deleteMany({ category: deleteCat.name });
      await db.Category.delete(deleteCat.id);
      toast({ title: t("settings.categoryDeleted"), duration: 1500 });
      setCustomCats((prev) => prev.filter((c) => c.id !== deleteCat.id));
    } catch (e) {}
    setDeleteCat(null);
  };

  const showFlash = () => {
    setFlashSaved(true);
    if (flashTimerRef.current) clearTimeout(flashTimerRef.current);
    flashTimerRef.current = setTimeout(() => setFlashSaved(false), 1500);
  };

  const updateSetting = async (key, value) => {
    const next = { ...settings, [key]: value };
    setSettings(next);
    await saveSettings(next);
    if (key === "swipe_threshold") { try { localStorage.setItem("swipe_threshold", String(value)); } catch (e) {} }
    showFlash();
  };

  const handleLanguageChange = async (newLang) => {
    setLang(newLang);
    showFlash();
  };

  const resetSettings = async () => {
    setLoading(true);
    await saveSettings({ ...DEFAULT_SETTINGS });
    setSettings({ ...DEFAULT_SETTINGS });
    try { localStorage.setItem("swipe_threshold", "120"); } catch (e) {}
    setLang("en");
    setLoading(false);
    showFlash();
  };

  const handleDeleteAccount = async () => {
    trackEvent("account_delete_requested");
    let removed = false;
    try {
      const me = await base44.auth.me();
      if (me?.id) {
        try { await base44.entities.User.delete(me.id); removed = true; }
        catch (e) { removed = false; }
      }
    } catch {}
    try { localStorage.clear(); } catch {}
    toast({ title: removed ? "Account deleted · اکاؤنٹ حذف ہو گیا" : "Server deletion blocked — signed out", duration: 1600 });
    base44.auth.logout("/login");
  };

  if (loading) {
    return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-3">
        <button onClick={() => navigate(-1)} className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 active:scale-95 transition-all" title="Back">
          <ArrowRight size={18} />
        </button>
      </div>
      <div className="bg-gradient-to-br from-slate-900 to-slate-700 rounded-2xl p-5 mb-4 text-white relative overflow-hidden">
        <div className="absolute -top-6 -left-6 w-24 h-24 bg-white/5 rounded-full" />
        <div className="absolute -bottom-8 -right-4 w-32 h-32 bg-white/5 rounded-full" />
        <div className="relative flex items-center justify-between">
          <div>
            <h2 className="text-lg font-bold font-heading">{t("settings.title")}</h2>
            <p className="text-xs text-slate-300 mt-0.5">{t("settings.subtitle")}</p>
          </div>
          <div className="flex items-center gap-2">
            <span className={`flex items-center gap-1 text-xs transition-all ${flashSaved ? "text-emerald-400 opacity-100 scale-100" : "text-slate-400 opacity-0 scale-95"}`}>
              <Check size={14} /> {t("settings.saved")}
            </span>
            <button onClick={resetSettings} className="flex items-center gap-1 text-xs bg-white/10 hover:bg-white/20 rounded-lg px-2.5 py-1.5 transition-colors">
              <RotateCcw size={12} /> {t("settings.default")}
            </button>
          </div>
        </div>
      </div>


      {/* Auto-advance */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
        <div className="flex items-center gap-2 mb-3"><Gauge size={18} className="text-slate-400" /><h3 className="font-medium text-slate-900 text-sm">{t("settings.autoAdvance")}</h3></div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-slate-600">{t("settings.autoAdvanceDesc")}</p>
            <span className="text-sm font-bold tabular-nums text-slate-900">{settings.auto_advance_delay}ms</span>
          </div>
          <input type="range" min="200" max="3000" step="100" value={settings.auto_advance_delay} onChange={(e) => updateSetting("auto_advance_delay", Number(e.target.value))} className="w-full accent-slate-900" />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1"><span>{t("settings.fast")} (200ms)</span><span>{t("settings.slow")} (3000ms)</span></div>
        </div>
      </div>

      {/* Voice waiting delay */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
        <div className="flex items-center gap-2 mb-3"><Gauge size={18} className="text-slate-400" /><h3 className="font-medium text-slate-900 text-sm">{t("settings.voiceWaiting")}</h3></div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-slate-600">{t("settings.voiceWaitingDesc")}</p>
            <span className="text-sm font-bold tabular-nums text-slate-900">{settings.voice_waiting_delay || 5000}ms</span>
          </div>
          <input type="range" min="2000" max="15000" step="1000" value={settings.voice_waiting_delay || 5000} onChange={(e) => updateSetting("voice_waiting_delay", Number(e.target.value))} className="w-full accent-slate-900" />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1"><span>2s</span><span>15s</span></div>
        </div>
      </div>

      {/* Swipe sensitivity */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
        <div className="flex items-center gap-2 mb-3"><Gauge size={18} className="text-slate-400" /><h3 className="font-medium text-slate-900 text-sm">{t("settings.swipeThreshold")}</h3></div>
        <div>
          <div className="flex items-center justify-between mb-2">
            <p className="text-sm text-slate-600">{t("settings.swipeThresholdDesc")}</p>
            <span className="text-sm font-bold tabular-nums text-slate-900">{settings.swipe_threshold || 120}px</span>
          </div>
          <input type="range" min="60" max="250" step="10" value={settings.swipe_threshold || 120} onChange={(e) => updateSetting("swipe_threshold", Number(e.target.value))} className="w-full accent-slate-900" />
          <div className="flex justify-between text-[10px] text-slate-400 mt-1"><span>{t("settings.fast")}</span><span>{t("settings.slow")}</span></div>
        </div>
      </div>

      <PrinterCard />

      <KeyMapper />

      {/* App Display */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
        <div className="flex items-center gap-2 mb-3"><Sparkles size={18} className="text-slate-400" /><h3 className="font-medium text-slate-900 text-sm">App Display · ظاہری شکل</h3></div>
        <div className="space-y-3">
          <label className="flex items-center justify-between">
            <span className="text-sm text-slate-700">Show splash ad on app open</span>
            <input type="checkbox" checked={settings.show_splash_ad || false} onChange={(e) => updateSetting("show_splash_ad", e.target.checked)} className="w-5 h-5 accent-slate-900" />
          </label>
          <div>
            <label className="text-xs text-slate-500">Splash ad duration (seconds)</label>
            <input type="number" min={2} max={15} value={settings.splash_duration_sec || 4} onChange={(e) => updateSetting("splash_duration_sec", Number(e.target.value) || 4)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs text-slate-500">Dashboard header text</label>
            <input value={settings.header_text || "Jawad Lace"} onChange={(e) => updateSetting("header_text", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="text-xs text-slate-500">Dashboard header subtext</label>
            <input value={settings.header_subtext || "Lace Center"} onChange={(e) => updateSetting("header_subtext", e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
          </div>
          <label className="flex items-center justify-between">
            <span className="text-sm text-slate-700">Show header text on dashboard</span>
            <input type="checkbox" checked={settings.show_header_text !== false} onChange={(e) => updateSetting("show_header_text", e.target.checked)} className="w-5 h-5 accent-slate-900" />
          </label>
        </div>
      </div>

      {/* Advertisement Manager */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
        <div className="flex items-center gap-2 mb-2"><Megaphone size={18} className="text-slate-400" /><h3 className="font-medium text-slate-900 text-sm">Advertisement · اشتہار</h3></div>
        <p className="text-xs text-slate-500 mb-3 leading-relaxed">Create promotional ads with photos or videos, choose where they appear (dashboard, online order page, or both), or let the system auto-generate beautiful designs from your stock and services.</p>
        <button onClick={() => navigate("/ads")} className="w-full flex items-center justify-center gap-2 bg-gradient-to-r from-primary to-primary/80 text-primary-foreground rounded-lg px-3 py-2.5 text-sm font-semibold transition-all active:scale-95">
          <Megaphone size={16} /> Manage Advertisements
        </button>
      </div>

      {/* Quick Price Adjust — bulk edit buying/retail/wholesale prices */}
      <QuickPriceAdjust />

      {/* Quick Color Manage — bulk hide/restore colors across all items */}
      <QuickColorManage />

      {/* Data Management */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 mb-3">
        <div className="flex items-center gap-2 mb-3"><Database size={18} className="text-slate-400" /><h3 className="font-medium text-slate-900 text-sm">{t("settings.manageData")}</h3></div>
        <div className="flex flex-col gap-2">
          <button onClick={() => setShowNewCategory(true)} className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors text-left">
            <Plus size={16} className="text-slate-400" />{t("dashboard.newCategory")}
          </button>
          <button onClick={() => setShowClearConfirm(true)} className="flex items-center gap-2 bg-red-50 hover:bg-red-100 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition-colors text-left">
            <Eraser size={16} />{t("settings.clearAllData")}
          </button>
          <button onClick={() => setShowDeleteAllItemsConfirm(true)} className="flex items-center gap-2 bg-red-50 hover:bg-red-100 rounded-lg px-3 py-2.5 text-sm font-medium text-red-600 transition-colors text-left">
            <Trash2 size={16} />Delete All Items
          </button>
        </div>
        {customCats.length > 0 && (
          <div className="mt-3 pt-3 border-t border-slate-100">
            <p className="text-xs font-semibold text-slate-500 mb-2">{t("dashboard.newCategory")}</p>
            <div className="flex flex-wrap gap-1.5">
              {customCats.map((c) => (
                <div key={c.id} className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs">
                  <Package size={12} style={{ color: c.color || "#64748b" }} />
                  <span className="font-medium text-slate-700">{c.name_urdu || c.name}</span>
                  <button onClick={() => setDeleteCat(c)} className="text-slate-300 hover:text-red-500 transition-colors mr-auto shrink-0"><Trash2 size={13} /></button>
                </div>
              ))}
            </div>
          </div>
        )}
        {/* Advanced / Branch Management (collapsed) */}
        <button onClick={() => setShowAdvanced(!showAdvanced)} className="w-full flex items-center justify-between mt-3 pt-3 border-t border-slate-100 text-xs text-slate-400 hover:text-slate-600 transition-colors">
          <span>Advanced (Branch Management)</span>
          {showAdvanced ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
        </button>
        {showAdvanced && (
          <div className="mt-2">
            <button onClick={() => setShowNewBranch(true)} className="flex items-center gap-2 bg-slate-50 hover:bg-slate-100 rounded-lg px-3 py-2.5 text-sm font-medium text-slate-700 transition-colors text-left w-full">
              <Plus size={16} className="text-slate-400" />{t("dashboard.newBranch")}
            </button>
            {branches.length > 0 && (
              <div className="mt-2 flex flex-wrap gap-1.5">
                {branches.map((b) => (
                  <div key={b.id} className="flex items-center gap-1.5 bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs">
                    <MapPin size={12} className="text-slate-400" />
                    <span className="font-medium text-slate-700">{b.name}</span>
                    {b.address && <span className="text-slate-400">· {b.address}</span>}
                    <button onClick={() => setDeleteBranch(b)} className="text-slate-300 hover:text-red-500 transition-colors mr-auto shrink-0"><Trash2 size={13} /></button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
      <div className="mb-3">
        <DataExportButton />
      </div>

      {/* Account · Delete Account */}
      <div className="bg-white rounded-xl border border-red-200 p-4 mb-3">
        <div className="flex items-center gap-2 mb-2"><UserX size={18} className="text-red-500" /><h3 className="font-medium text-slate-900 text-sm">Delete Account · اکاؤنٹ حذف کریں</h3></div>
        <p className="text-xs text-slate-500 mb-3">Sign out aur is device se sab local data hata dein. Account record server par rahega — permanently delete karne ke liye workspace admin se rabta karein.</p>
        <button onClick={() => setShowDeleteAccountConfirm(true)} className="w-full flex items-center justify-center gap-2 bg-red-50 hover:bg-red-100 text-red-600 border border-red-200 rounded-lg px-3 py-2.5 text-sm font-semibold transition-colors">
          <Trash2 size={16} /> Delete Account
        </button>
      </div>

      <NewCategoryDialog open={showNewCategory} onOpenChange={setShowNewCategory} />
      <NewBranchDialog open={showNewBranch} onOpenChange={setShowNewBranch} onCreated={() => db.Branch.list("-created_date", 50).then(setBranches)} />
      <ConfirmDialog open={showClearConfirm} onOpenChange={setShowClearConfirm} title={t("settings.clearAllData")} message={t("dashboard.clearAllConfirm")} confirmLabel={t("common.confirm")} onConfirm={handleClearAll} />
      <StrongConfirmDialog open={showDeleteAllItemsConfirm} onOpenChange={setShowDeleteAllItemsConfirm} title="Delete All Items" warning="This will permanently delete all stock items." targetName="" confirmLabel={t("common.delete")} onConfirm={handleDeleteAllItems} />
      <StrongConfirmDialog open={!!deleteBranch} onOpenChange={(o) => !o && setDeleteBranch(null)} title={t("settings.deleteBranch")} warning={t("settings.deleteBranchItems")} targetName={deleteBranch?.name || ""} confirmLabel={t("common.delete")} onConfirm={handleDeleteBranch} />
      <StrongConfirmDialog open={!!deleteCat} onOpenChange={(o) => !o && setDeleteCat(null)} title={t("settings.deleteCategory")} warning={t("settings.deleteCategoryItems")} targetName={deleteCat?.name || ""} confirmLabel={t("common.delete")} onConfirm={handleDeleteCategory} />
      <StrongConfirmDialog open={showDeleteAccountConfirm} onOpenChange={setShowDeleteAccountConfirm} title="Delete Account" warning="This permanently deletes your account via the Base44 API and clears local data, then signs you out. This cannot be undone." targetName="DELETE" confirmLabel="Delete Account" onConfirm={handleDeleteAccount} />
    </div>
  );
}