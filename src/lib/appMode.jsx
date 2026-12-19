import { createContext, useContext, useState, useEffect, useCallback } from "react";

const AppModeContext = createContext(null);

export function useAppMode() {
  return useContext(AppModeContext);
}

export function AppModeProvider({ children }) {
  const [mode, setModeState] = useState(() => {
    try { return localStorage.getItem("app_mode") || "shop"; } catch (e) { return "shop"; }
  });

  useEffect(() => {
    try { localStorage.setItem("app_mode", mode); } catch (e) {}
  }, [mode]);

  const setMode = useCallback((m) => setModeState(m), []);

  return (
    <AppModeContext.Provider value={{ mode, setMode }}>
      {children}
    </AppModeContext.Provider>
  );
}