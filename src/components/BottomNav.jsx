import { Link, useLocation, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { LayoutDashboard, Wallet, Users, ShoppingBag } from "lucide-react";
import { getCachedItems } from "@/lib/offlineCache";
import { trackEvent } from "@/lib/analytics";
import { useLanguage } from "@/lib/i18n";
import { useTabHistory, getTab, TAB_ROOTS } from "@/lib/tabHistory";

const items = [
  { id: "home", labelKey: "nav.dashboard", path: "/", icon: LayoutDashboard },
  { id: "khata", labelKey: "nav.khata", path: "/khata", icon: Users },
  { id: "orders", labelKey: "nav.orders", path: "/orders", icon: ShoppingBag },
  { id: "hisab", labelKey: "nav.hisab", path: "/hisab", icon: Wallet },
];

export default function BottomNav() {
  const location = useLocation();
  const navigate = useNavigate();
  const { t } = useLanguage();
  const { lastPaths } = useTabHistory();
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onChange = () => setKeyboardOpen(vv.height < window.innerHeight * 0.7);
    onChange();
    vv.addEventListener("resize", onChange);
    vv.addEventListener("scroll", onChange);
    return () => {
      vv.removeEventListener("resize", onChange);
      vv.removeEventListener("scroll", onChange);
    };
  }, []);

  // Hide on item detail (deep inventory work) and when keyboard is open
  const isItemDetail = location.pathname.startsWith("/item/");
  if (keyboardOpen || isItemDetail) return null;

  return (
    <nav className="lg:hidden fixed bottom-0 inset-x-0 z-30 px-4 pb-[calc(env(safe-area-inset-bottom)+0.6rem)] pointer-events-none">
      <div className="pointer-events-auto mx-auto max-w-sm glass rounded-2xl shadow-premium flex items-center justify-around h-14 px-1.5">
        {items.map((item) => {
          const active = getTab(location.pathname) === item.id;
          const target = active ? TAB_ROOTS[item.id] : (lastPaths[item.id] || TAB_ROOTS[item.id]);
          const Icon = item.icon;
          return (
            <Link key={item.id} to={target}
              className={`relative flex-1 flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 transition-all ${active ? "" : "text-muted-foreground hover:text-foreground"}`}>
              {active && <span className="absolute inset-0.5 rounded-[0.7rem] bg-primary shadow-soft" />}
              <Icon size={20} className={`relative transition-transform ${active ? "scale-110 text-primary-foreground" : ""}`} />
              <span className={`relative text-[10px] font-semibold leading-none ${active ? "text-primary-foreground" : ""}`}>{t(item.labelKey)}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}