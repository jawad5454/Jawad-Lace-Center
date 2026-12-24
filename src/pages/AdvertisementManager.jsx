import { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronLeft, Plus, Sparkles, Trash2, Loader2, Megaphone, Power, Pencil, Monitor, ShoppingBag, Layers } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import AdEditorSheet from "@/components/ads/AdEditorSheet";
import GenerateAdsDialog from "@/components/ads/GenerateAdsDialog";

const PLACEMENT_META = {
  dashboard: { label: "Dashboard", icon: Monitor, color: "text-blue-600 bg-blue-50" },
  online_order: { label: "Online Order", icon: ShoppingBag, color: "text-emerald-600 bg-emerald-50" },
  both: { label: "Both", icon: Layers, color: "text-purple-600 bg-purple-50" },
};

export default function AdvertisementManager() {
  const navigate = useNavigate();
  const { toast } = useToast();
  const [ads, setAds] = useState([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingAd, setEditingAd] = useState(null);
  const [genOpen, setGenOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const res = await base44.entities.Advertisement.filter({}, { sort: "sort_order", limit: 100 });
        if (alive) setAds(res.items || []);
      } catch {}
      if (alive) setLoading(false);
    })();
    const unsub = base44.entities.Advertisement.subscribe((ev) => {
      setAds((prev) => {
        let next;
        if (ev.type === "create") next = [...prev, ev.data];
        else if (ev.type === "update") next = prev.map((a) => (a.id === ev.data.id ? ev.data : a));
        else if (ev.type === "delete") next = prev.filter((a) => a.id !== ev.data.id);
        else next = prev;
        return next.sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
      });
    });
    return () => { alive = false; unsub(); };
  }, []);

  const toggleActive = async (ad) => {
    try { await base44.entities.Advertisement.update(ad.id, { is_active: !ad.is_active }); }
    catch (e) { toast({ title: "Failed to toggle", variant: "destructive" }); }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    try { await base44.entities.Advertisement.delete(deleteTarget.id); toast({ title: "Ad deleted", duration: 1500 }); }
    catch (e) { toast({ title: "Delete failed", variant: "destructive" }); }
    setDeleteTarget(null);
  };

  const openNew = () => { setEditingAd(null); setEditorOpen(true); };
  const openEdit = (ad) => { setEditingAd(ad); setEditorOpen(true); };
  const applyVariant = (variant) => {
    setGenOpen(false);
    setEditingAd(variant);
    setEditorOpen(true);
  };
  const onSaved = () => { setEditorOpen(false); setEditingAd(null); };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="w-7 h-7 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  return (
    <div className="max-w-2xl mx-auto pb-6">
      {/* Header */}
      <div className="flex items-center gap-2 mb-3">
        <button onClick={() => navigate("/settings")} className="p-2 rounded-lg bg-card border border-border text-foreground"><ChevronLeft size={18} /></button>
        <h1 className="text-lg font-bold font-heading text-foreground flex items-center gap-2"><Megaphone size={18} className="text-primary" /> Advertisements</h1>
      </div>

      {/* Action buttons */}
      <div className="flex gap-2 mb-4">
        <button onClick={openNew} className="flex-1 flex items-center justify-center gap-1.5 bg-primary text-primary-foreground rounded-xl py-3 text-sm font-bold active:scale-95 transition-transform">
          <Plus size={16} /> Create New Ad
        </button>
        <button onClick={() => setGenOpen(true)} className="flex-1 flex items-center justify-center gap-1.5 btn-cta rounded-xl py-3 text-sm font-bold active:scale-95 transition-transform">
          <Sparkles size={16} /> Auto-Generate
        </button>
      </div>

      {/* Ad list */}
      {ads.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-10 text-center">
          <Megaphone size={32} className="text-muted-foreground/30 mx-auto mb-2" />
          <p className="text-sm text-muted-foreground">No ads yet. Create one or auto-generate beautiful designs above.</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {ads.map((ad) => {
            const pm = PLACEMENT_META[ad.placement] || PLACEMENT_META.both;
            return (
              <div key={ad.id} className={`rounded-2xl border bg-card overflow-hidden transition-opacity ${ad.is_active ? "border-border" : "border-border opacity-60"}`}>
                <div className="flex gap-3 p-3">
                  {/* Thumbnail */}
                  <div className="w-20 h-20 rounded-xl overflow-hidden shrink-0 bg-muted">
                    {ad.media_url ? (
                      ad.media_type === "video" ? (
                        <video src={ad.media_url} muted className="w-full h-full object-cover" />
                      ) : (
                        <img src={ad.media_url} alt="" className="w-full h-full object-cover" />
                      )
                    ) : (
                      <div className="w-full h-full flex items-center justify-center"><Megaphone size={20} className="text-muted-foreground/40" /></div>
                    )}
                  </div>
                  {/* Info */}
                  <div className="flex-1 min-w-0">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-foreground truncate">{ad.title}</p>
                        {ad.subtitle && <p className="text-xs text-muted-foreground truncate">{ad.subtitle}</p>}
                      </div>
                      <span className={`shrink-0 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold ${pm.color}`}>
                        <pm.icon size={10} /> {pm.label}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-2">
                      <button onClick={() => toggleActive(ad)} className={`flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium transition-colors ${ad.is_active ? "bg-emerald-50 text-emerald-600" : "bg-secondary text-muted-foreground"}`}>
                        <Power size={12} /> {ad.is_active ? "Active" : "Off"}
                      </button>
                      <button onClick={() => openEdit(ad)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-secondary transition-colors">
                        <Pencil size={12} /> Edit
                      </button>
                      <button onClick={() => setDeleteTarget(ad)} className="flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-muted-foreground hover:bg-destructive/10 hover:text-destructive transition-colors">
                        <Trash2 size={12} /> Delete
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Delete confirm */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center" onClick={() => setDeleteTarget(null)}>
          <div className="absolute inset-0 bg-black/40" />
          <div className="relative bg-card rounded-2xl border border-border p-5 max-w-xs mx-4" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-bold text-foreground mb-1">Delete this ad?</h3>
            <p className="text-sm text-muted-foreground mb-4">"{deleteTarget.title}" will be permanently removed.</p>
            <div className="flex gap-2">
              <button onClick={() => setDeleteTarget(null)} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground">Cancel</button>
              <button onClick={handleDelete} className="flex-1 py-2.5 rounded-xl bg-destructive text-destructive-foreground text-sm font-bold">Delete</button>
            </div>
          </div>
        </div>
      )}

      <AdEditorSheet open={editorOpen} ad={editingAd} onClose={() => { setEditorOpen(false); setEditingAd(null); }} onSaved={onSaved} />
      <GenerateAdsDialog open={genOpen} onClose={() => setGenOpen(false)} onApply={applyVariant} />
    </div>
  );
}