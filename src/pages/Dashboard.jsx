import MMFloatingBackupMenu from "@/components/mm/MMFloatingBackupMenu";
import { useState, useEffect, useLayoutEffect } from "react";
import { db } from "@/lib/offlineDb";
import { Link } from "react-router-dom";
import { Scissors, CircleDot, Gem, Package, Search, Sparkles } from "lucide-react";
import AdShowcaseArea from "@/components/ads/AdShowcaseArea";
import { useLanguage } from "@/lib/i18n";
import { useBranch } from "@/lib/branchContext";
import { useViewMode } from "@/lib/viewMode";
import { cacheItems, getCachedItems, getCachedCategories, cacheCategories } from "@/lib/offlineCache";
import { useSwipe } from "@/lib/useSwipe";
import DashboardQuickActions from "@/components/dashboard/DashboardQuickActions";
import { groupItemsAcrossBranches } from "@/lib/combinedPurchase";
import DashboardFilter from "@/components/dashboard/DashboardFilter";
import PullToRefresh from "@/components/PullToRefresh";
import { trackEvent } from "@/lib/analytics";
import { useToast } from "@/components/ui/use-toast";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";

const categoryConfig = {
  LACE: { icon: Scissors, path: "/lace", gradient: "linear-gradient(135deg,#0D9488,#10b981)" },
  DAHGA: { icon: CircleDot, path: "/dahga", gradient: "linear-gradient(135deg,#4F46E5,#6366f1)" },
  PEARL: { icon: Gem, path: "/pearl", gradient: "linear-gradient(135deg,#d97706,#f59e0b)" },
};

export default function Dashboard() {
  const { t } = useLanguage();
  const { getBranchQuery, matchesBranch, selectedBranches, setSelectedBranches } = useBranch();
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [customCats, setCustomCats] = useState([]);
  const [branches, setBranches] = useState([]);
  const [pending, setPending] = useState(null);
  const [showFilter, setShowFilter] = useState(false);
  const { toast } = useToast();
  const { mode, toggle } = useViewMode();
  const valuableOnly = mode === "valuable";
  useEffect(() => { trackEvent("page_view_dashboard"); }, []);

  useLayoutEffect(() => {
    let cancelled = false;
    const cached = getCachedItems();
    if (cached.length > 0) { setItems(cached.filter(matchesBranch)); setLoading(false); }
    const query = getBranchQuery();
    db.StockItem.filter(query, "-created_date", 500).then((raw) => {
      if (cancelled) return;
      const data = Array.isArray(raw) ? raw : (raw && raw.items) || [];
      setItems(data.filter(matchesBranch)); cacheItems(data); setLoading(false);
    }).catch(() => { if (cancelled) return; if (cached.length === 0) setLoading(false); });
    return () => { cancelled = true; };
  }, [selectedBranches]);

  useEffect(() => {
    db.Branch.list("-created_date", 50).then(setBranches).catch(() => {});
    const cachedCats = getCachedCategories();
    if (cachedCats) setCustomCats(cachedCats);
    db.Category.list("sort_order", 100).then((data) => { setCustomCats(data); cacheCategories(data); }).catch(() => {});
  }, []);

  const branchList = [{ id: "__no1", name: t("nav.branchNo1") }, ...branches];
  const currentBranchIdx = selectedBranches.length === 1
    ? Math.max(0, branchList.findIndex((b, i) => i > 0 && b.id === selectedBranches[0]))
    : 0;

  const swipeHandlers = useSwipe({
    onSwipeLeft: () => {
      if (branches.length === 0) return;
      const nextIdx = currentBranchIdx < branchList.length - 1 ? currentBranchIdx + 1 : 0;
      const next = branchList[nextIdx];
      setPending({ name: next.name, action: () => setSelectedBranches(next.id === "__no1" ? [] : [next.id]) });
    },
    onSwipeRight: () => {
      if (branches.length === 0) return;
      const prevIdx = currentBranchIdx > 0 ? currentBranchIdx - 1 : branchList.length - 1;
      const prev = branchList[prevIdx];
      setPending({ name: prev.name, action: () => setSelectedBranches(prev.id === "__no1" ? [] : [prev.id]) });
    },
    threshold: (() => { try { return Number(localStorage.getItem("swipe_threshold")) || 120; } catch { return 120; } })(),
  });

  const refreshData = async () => {
    try {
      const raw = await db.StockItem.filter(getBranchQuery(), "-created_date", 500);
      const data = Array.isArray(raw) ? raw : (raw && raw.items) || [];
      setItems(data.filter(matchesBranch)); cacheItems(data);
    } catch {}
  };

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-8 h-8 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" /></div>);

  const visibleItems = valuableOnly ? items.filter((i) => (i.total_quantity || 0) > 0) : items;
  // All Branches mode: one product counts once, not once per shop.
  const allBranchesView = selectedBranches.length === 0 && branches.length > 1;
  const countOf = (list) => (allBranchesView ? groupItemsAcrossBranches(list).length : list.length);
  const totals = {};
  let grandTotal = 0;
  for (const cat of ["LACE", "DAHGA", "PEARL"]) {
    const catItems = visibleItems.filter((i) => i.category === cat);
    totals[cat] = { sum: catItems.reduce((s, i) => s + (i.total_amount || 0), 0), count: countOf(catItems) };
    grandTotal += totals[cat].sum;
  }

  const renderCard = (key, to, Icon, gradient, name, sum, count, index) => (
    <Link key={key} to={to}
      className="block rounded-[20px] border border-border bg-card p-[18px] shadow-[0_1px_2px_rgba(15,23,42,0.04),0_14px_30px_-18px_rgba(15,23,42,0.22)] transition-[box-shadow,border-color] duration-[250ms] hover:shadow-[0_2px_4px_rgba(15,23,42,0.05),0_20px_36px_-16px_rgba(79,70,229,0.35)] hover:border-[#c7d2fe] focus-visible:outline-2 focus-visible:outline-[#4F46E5] focus-visible:outline-offset-2 active:scale-[0.98] animate-card-up"
      style={{ animationDelay: `${0.15 * (index + 1)}s` }}>
      <div className="flex items-center gap-3 mb-2.5">
        <div className="w-12 h-12 rounded-[14px] flex items-center justify-center text-white shadow-[0_8px_16px_-8px_rgba(15,23,42,0.45)] shrink-0" style={{ background: gradient }}>
          <Icon size={24} />
        </div>
        <h3 className="font-display text-[24px] font-bold tracking-[-0.025em] leading-[1.2] text-foreground">{name}</h3>
      </div>
      <div className="flex items-center justify-between pl-[60px]">
        <p className="text-xs text-muted-foreground leading-[1.5]">{count} {t("dashboard.items")}</p>
        <p className="text-sm font-semibold tabular-nums text-muted-foreground"><span className="opacity-60">Rs </span>{sum.toLocaleString()}</p>
      </div>
    </Link>
  );

  return (
    <div {...swipeHandlers}>
      <PullToRefresh onRefresh={refreshData} />

      <div className="-mx-3 -mt-4 md:-mx-6 md:-mt-6">
        {/* Ad + stock showcase area — manual ads play big, then shrink to text strip; stock marquee scrolls below */}
        <AdShowcaseArea placement="dashboard" items={items} linkBase="/item" />

        {/* Total stock bar */}
        <div className="px-4 py-3 bg-card border-b border-border">
          <p className="text-[10px] uppercase tracking-[0.14em] text-muted-foreground font-semibold leading-tight">Total Stock</p>
          <p className="text-2xl font-extrabold tracking-[-0.025em] text-foreground leading-[1.1] tabular-nums"><span className="text-sm font-medium text-primary">Rs </span>{grandTotal.toLocaleString()}</p>
        </div>

        {/* Ribbon */}
        <div className="h-[5px] animate-ribbon-shift" style={{ background: "linear-gradient(90deg,#4F46E5,#7c3aed,#0D9488)", backgroundSize: "200% 100%" }} />

        {/* Sticky filter bar */}
        <div className="sticky top-[calc(3.5rem+env(safe-area-inset-top))] z-20 flex gap-2 p-3 bg-background/92 border-b border-border backdrop-blur">
          <button onClick={toggle}
            className={`flex-1 flex items-center justify-center gap-[7px] h-[42px] rounded-[14px] border transition-[background,box-shadow,color,border-color] duration-200 active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#0D9488] focus-visible:outline-offset-2 ${valuableOnly ? "bg-[#4F46E5] text-white border-[#4F46E5] shadow-[0_8px_18px_-8px_rgba(79,70,229,0.6)] hover:bg-[#4338ca]" : "bg-card text-muted-foreground border-border hover:border-[#c7d2fe] hover:text-[#4F46E5] hover:shadow-[0_6px_16px_-8px_rgba(79,70,229,0.4)]"}`}>
            <Sparkles size={16} /> <span>{valuableOnly ? "Valuable" : "All"}</span>
          </button>
          <button onClick={() => setShowFilter(true)}
            className="flex-1 flex items-center justify-center gap-[7px] h-[42px] rounded-[14px] border border-border bg-card text-muted-foreground transition-[background,box-shadow,color,border-color] duration-200 hover:border-[#c7d2fe] hover:text-[#4F46E5] hover:shadow-[0_6px_16px_-8px_rgba(79,70,229,0.4)] active:scale-[0.97] focus-visible:outline-2 focus-visible:outline-[#0D9488] focus-visible:outline-offset-2">
            <Search size={16} /> <span>Filter</span>
          </button>
        </div>

        {/* Category cards */}
        <div className="flex flex-col gap-3 p-4">
          {["LACE", "DAHGA", "PEARL"].map((cat, i) => {
            const conf = categoryConfig[cat];
            const { sum, count } = totals[cat];
            return renderCard(cat, conf.path, conf.icon, conf.gradient, t("nav." + cat.toLowerCase()), sum, count, i);
          })}
          {customCats.map((cat, i) => {
            const idx = 3 + i;
            const catItems = visibleItems.filter((it) => it.category === cat.name);
            const sum = catItems.reduce((s, it) => s + (it.total_amount || 0), 0);
            const grad = `linear-gradient(135deg, ${cat.color || "#64748b"}, ${cat.color || "#64748b"})`;
            return renderCard(cat.id, "/category/" + cat.name, Package, grad, cat.name_urdu || cat.name, sum, countOf(catItems), idx);
          })}
        </div>
      </div>

      <DashboardQuickActions items={visibleItems} />

      <DashboardFilter open={showFilter} onOpenChange={setShowFilter} items={items} />

      <AlertDialog open={!!pending} onOpenChange={(v) => { if (!v) setPending(null); }}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">{t("branch.switchTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("branch.switchConfirm", { name: pending?.name })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (pending?.action) pending.action(); setPending(null); }} className="bg-primary text-primary-foreground hover:bg-primary/90">
              {t("branch.confirmSwitch")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

    
      <MMFloatingBackupMenu />
</div>
  );
}