import { Outlet, Link, useLocation } from "react-router-dom";
import { motion } from "framer-motion";
import { LayoutDashboard, Scissors, CircleDot, Gem, LogOut, Menu, X, Settings, WifiOff, CloudUpload, Receipt, Wallet, Users, ShoppingBag, FileText, Megaphone, History, Briefcase, Info, Phone, PackageCheck, Mic, ClipboardCheck } from "lucide-react";

import { useState, useEffect } from "react";
import { base44 } from "@/api/base44Client";
import { useLanguage } from "@/lib/i18n";
import BranchSelector from "@/components/stock/BranchSelector";
import { useBranch } from "@/lib/branchContext";
import { runBranchMigration } from "@/lib/branchMigration";
import { loadSettings } from "@/lib/settings";
import { useAppMode } from "@/lib/appMode";
import { syncDirtyItems, getDirtyIds } from "@/lib/offlineCache";
import { startPurchaseSync } from "@/lib/purchaseQueue";
import { db, startOfflineSync, getPendingTaskCount, syncOfflineTasks } from "@/lib/offlineDb";
import BottomNav from "@/components/BottomNav";
export default function Layout() {
  const location = useLocation();
  const { t } = useLanguage();
  const isDashboard = location.pathname === "/";
  const [mobileOpen, setMobileOpen] = useState(false);
  const [branches, setBranches] = useState([]);
  const { mode, setMode } = useAppMode();
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [dirtyCount, setDirtyCount] = useState(0);
  const [offlineTaskCount, setOfflineTaskCount] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [headerText, setHeaderText] = useState("Jawad Lace");
  const [headerSub, setHeaderSub] = useState("Lace Center");
  const [showHeader, setShowHeader] = useState(true);
  const totalPending = dirtyCount + offlineTaskCount;

  useEffect(() => {
    setDirtyCount(getDirtyIds().length);
    setOfflineTaskCount(getPendingTaskCount());
  }, [location.pathname]);

  // Sync whenever dirtyCount changes or route changes (debounced)
  useEffect(() => {
    if (!navigator.onLine || syncing || (dirtyCount === 0 && offlineTaskCount === 0)) return;
    const timer = setTimeout(async () => {
      setSyncing(true);
      if (dirtyCount > 0) { const r = await syncDirtyItems(); setDirtyCount(r.remaining); }
      if (offlineTaskCount > 0) { await syncOfflineTasks(); setOfflineTaskCount(getPendingTaskCount()); }
      setSyncing(false);
    }, 2000);
    return () => clearTimeout(timer);
  }, [dirtyCount, offlineTaskCount, location.pathname, syncing]);

  // Also retry periodically in case dirtyCount state is stale
  useEffect(() => {
    const interval = setInterval(async () => {
      if (!navigator.onLine || syncing) return;
      const count = getDirtyIds().length;
      const taskCount = getPendingTaskCount();
      if (count > 0 || taskCount > 0) {
        setSyncing(true);
        if (count > 0) { const r = await syncDirtyItems(); setDirtyCount(r.remaining); }
        if (taskCount > 0) { await syncOfflineTasks(); setOfflineTaskCount(getPendingTaskCount()); }
        setSyncing(false);
      }
    }, 10000);
    return () => clearInterval(interval);
  }, [syncing]);

  useEffect(() => {
    const handleOnline = async () => {
      setIsOnline(true);
      setDirtyCount(getDirtyIds().length);
      setOfflineTaskCount(getPendingTaskCount());
    };
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  const { selectedBranches, setSelectedBranches } = useBranch();

  useEffect(() => { loadSettings().then(s => { if (s.header_text) setHeaderText(s.header_text); if (s.header_subtext) setHeaderSub(s.header_subtext); setShowHeader(s.show_header_text !== false); }); }, []);

  useEffect(() => {
    let mounted = true;
    startPurchaseSync();
    startOfflineSync();
    (async () => {
      const branchNo1 = await runBranchMigration();
      if (mounted && branchNo1 && selectedBranches.length === 0) {
        setSelectedBranches([branchNo1.id]);
      }
      const list = await db.Branch.list("-created_date", 50);
      if (mounted) setBranches(list);
    })();
    const unsub = db.Branch.subscribe((event) => {
      setBranches((prev) => {
        if (event.type === "create") return [...prev, event.data];
        if (event.type === "update") return prev.map((b) => (b.id === event.data.id ? { ...b, ...event.data } : b));
        if (event.type === "delete") return prev.filter((b) => b.id !== event.data.id);
        return prev;
      });
    });
    return () => { mounted = false; unsub(); };
  }, []);

  const navItems = [
    { label: t("nav.dashboard"), path: "/", icon: LayoutDashboard },
    { label: t("nav.lace"), path: "/lace", icon: Scissors },
    { label: t("nav.dahga"), path: "/dahga", icon: CircleDot },
    { label: t("nav.pearl"), path: "/pearl", icon: Gem },
  ];

  const utilityItems = [
    { label: t("nav.khata"), path: "/khata", icon: Users },
    { label: t("nav.orders"), path: "/orders", icon: ShoppingBag },
    { label: t("nav.hisab"), path: "/hisab", icon: Wallet },
    { label: "Invoice", path: "/bill", icon: Receipt },
    { label: "Distribution · تقسیم", path: "/distribution", icon: PackageCheck },
    { label: "Counting · گنتی", path: "/count", icon: Mic },
    { label: "Shopping List", path: "/shopping", icon: ClipboardCheck },
    { label: "Darkhwast · درخواست", path: "/darkhwast", icon: FileText },
    { label: "Board · بورڈ", path: "/board", icon: Megaphone },
    { label: "History · تاریخ", path: "/history", icon: History },
    { label: "Partnership · شراکت", path: "/partnership", icon: Briefcase },
    { label: "About", path: "/about", icon: Info },
    { label: "Contact", path: "/contact", icon: Phone },
    { label: t("nav.settings"), path: "/settings", icon: Settings },
  ];

  const handleLogout = () => { base44.auth.logout("/login"); };

  const renderNav = (items, onClick) => items.map((item) => {
    const active = location.pathname === item.path;
    return (
      <Link key={item.path} to={item.path} onClick={onClick}
        className={`flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${active ? "bg-primary text-primary-foreground shadow-soft" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground"}`}>
        <item.icon size={18} />{item.label}
      </Link>
    );
  });

  return (
    <div data-scroll-root className="h-[100dvh] overflow-y-auto overflow-x-hidden overscroll-none bg-background">
      {isDashboard ? (
        <header className="sticky top-0 z-30 bg-card/80 backdrop-blur-xl border-b border-border pt-[env(safe-area-inset-top)]">
          <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-primary/40 to-transparent" />
          <div className="max-w-7xl mx-auto px-3 h-14 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <button className="lg:hidden p-1 -ml-1 text-foreground shrink-0" onClick={() => setMobileOpen(!mobileOpen)}>
                {mobileOpen ? <X size={20} /> : <Menu size={20} />}
              </button>
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-glow shrink-0">
                  <Gem size={15} className="text-primary-foreground" />
                </div>
                {showHeader && (
                  <div className="leading-none min-w-0">
                    <h1 className="font-display text-[17px] font-semibold tracking-tight text-foreground truncate">{headerText}</h1>
                    <p className="text-[10px] tracking-[0.22em] uppercase text-primary/80 font-medium mt-0.5 hidden min-[390px]:block">{headerSub}</p>
                  </div>
                )}
              </div>
            </div>
            <div className="flex items-center gap-1.5 shrink-0">
              <BranchSelector branches={branches} />

            </div>
          </div>
          {(!isOnline || syncing || totalPending > 0) && (
            <div className={`px-4 py-1.5 text-xs font-medium flex items-center justify-center gap-1.5 ${
              !isOnline ? "bg-amber-50 text-amber-700" : syncing ? "bg-blue-50 text-blue-700" : "bg-emerald-50 text-emerald-700"
            }`}>
              {!isOnline ? (
                <><WifiOff size={12} /> Offline — changes saved, will sync when online</>
              ) : syncing ? (
                <><CloudUpload size={12} className="animate-pulse" /> Syncing...</>
              ) : (
                <><CloudUpload size={12} /> {totalPending} changes waiting to sync</>
              )}
            </div>
          )}
        </header>
      ) : (
        <>
          {(!isOnline || syncing || totalPending > 0) && (
            <div className={`px-4 py-1 text-xs font-medium flex items-center justify-center gap-1.5 ${
              !isOnline ? "bg-amber-50 text-amber-700" : syncing ? "bg-blue-50 text-blue-700" : "bg-emerald-50 text-emerald-700"
            }`}>
              {!isOnline ? (
                <><WifiOff size={12} /> Offline</>
              ) : syncing ? (
                <><CloudUpload size={12} className="animate-pulse" /> Syncing...</>
              ) : (
                <><CloudUpload size={12} /> {totalPending} changes</>
              )}
            </div>
          )}
        </>
      )}

      <div className="max-w-7xl mx-auto flex">
        <aside className={`hidden lg:flex flex-col w-52 ${isDashboard ? 'min-h-[calc(100vh-3.5rem)]' : 'min-h-screen'} border-l border-border bg-card py-4 px-2 shrink-0`}>
          <nav className="flex flex-col gap-1 flex-1">{renderNav(navItems)}</nav>
          <nav className="flex flex-col gap-1 pt-3 border-t border-border">{renderNav(utilityItems)}</nav>
          <button onClick={handleLogout} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors mt-4">
            <LogOut size={18} />{t("nav.logout")}
          </button>
        </aside>

        {mobileOpen && (
          <div className="fixed inset-0 z-40 lg:hidden" onClick={() => setMobileOpen(false)}>
            <div className="absolute inset-0 bg-black/30" />
            <aside className={`absolute right-0 ${isDashboard ? 'top-14 h-[calc(100vh-3.5rem)]' : 'top-0 h-screen'} w-56 bg-card border-l border-border py-4 px-2 shadow-premium`} onClick={(e) => e.stopPropagation()}>
              <nav className="flex flex-col gap-1">{renderNav(navItems, () => setMobileOpen(false))}</nav>
              <nav className="flex flex-col gap-1 pt-3 border-t border-border">{renderNav(utilityItems, () => setMobileOpen(false))}</nav>
              <button onClick={handleLogout} className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg text-sm font-medium text-muted-foreground hover:text-destructive hover:bg-destructive/5 transition-colors mt-6">
                <LogOut size={18} />{t("nav.logout")}
              </button>
            </aside>
          </div>
        )}

        <main className="flex-1 px-3 py-4 pb-[calc(5rem+env(safe-area-inset-bottom))] md:px-6 md:py-6 lg:pb-6 overflow-x-hidden min-w-0">
          {!isDashboard && <div className="h-[env(safe-area-inset-top)]" />}
          <motion.div
            key={location.pathname}
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
          >
            <Outlet />
          </motion.div>
        </main>
      </div>
      <BottomNav />
    </div>
  );
}