import { createContext, useContext, useState, useEffect, useCallback } from "react";

const ViewModeContext = createContext(null);
const STORAGE_KEY = "stock_view_mode";

export function useViewMode() {
  return useContext(ViewModeContext);
}

export function ViewModeProvider({ children }) {
  const [mode, setModeState] = useState(() => {
    try { return localStorage.getItem(STORAGE_KEY) || "all"; } catch (e) { return "all"; }
  });

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, mode); } catch (e) {}
  }, [mode]);

  const setMode = useCallback((m) => setModeState(m), []);
  const toggle = useCallback(() => setModeState((m) => (m === "all" ? "valuable" : "all")), []);

  return (
    <ViewModeContext.Provider value={{ mode, setMode, toggle }}>
      {children}
    </ViewModeContext.Provider>
  );
}