import { createContext, useContext, useEffect, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";

export const TAB_ROOTS = { home: "/", khata: "/khata", orders: "/orders", hisab: "/hisab" };

export function getTab(pathname) {
  if (pathname.startsWith("/khata")) return "khata";
  if (pathname.startsWith("/orders")) return "orders";
  if (pathname.startsWith("/hisab")) return "hisab";
  return "home";
}

const TabHistoryContext = createContext(null);

// Har primary tab ka aakhri visited path yaad rakhta hai. Tab switch karne par
// wahi sub-route restore hota hai; active tab dobara tap karne par root par jata hai.
export function TabHistoryProvider({ children }) {
  const location = useLocation();
  const navigate = useNavigate();
  const [lastPaths, setLastPaths] = useState({ ...TAB_ROOTS });

  useEffect(() => {
    const tab = getTab(location.pathname);
    setLastPaths((prev) => (prev[tab] === location.pathname ? prev : { ...prev, [tab]: location.pathname }));
  }, [location.pathname]);

  const goToTab = (tab) => navigate(lastPaths[tab] || TAB_ROOTS[tab]);
  const popToRoot = (tab) => navigate(TAB_ROOTS[tab]);

  return (
    <TabHistoryContext.Provider value={{ lastPaths, goToTab, popToRoot }}>
      {children}
    </TabHistoryContext.Provider>
  );
}

export const useTabHistory = () => useContext(TabHistoryContext);