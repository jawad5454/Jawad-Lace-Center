import { createContext, useContext, useState, useEffect, useCallback } from "react";
import { base44 } from "@/api/base44Client";

const BRANCH_NO_1_NAME = "Branch No 1";

const BranchContext = createContext(null);

export function useBranch() {
  return useContext(BranchContext);
}

export function BranchProvider({ children }) {
  const [selectedBranches, setSelectedBranches] = useState(() => {
    try { const s = localStorage.getItem("selectedBranches"); return s ? JSON.parse(s) : []; } catch (e) { return []; }
  });
  const [masterBranchId, setMasterBranchId] = useState(() => {
    try { return localStorage.getItem("masterBranchId") || ""; } catch (e) { return ""; }
  });

  useEffect(() => {
    try {
      if (selectedBranches.length > 0) localStorage.setItem("selectedBranches", JSON.stringify(selectedBranches));
      else localStorage.removeItem("selectedBranches");
    } catch (e) {}
  }, [selectedBranches]);

  // Load / refresh master branch id
  useEffect(() => {
    base44.entities.Branch.list("-created_date", 50).then((branches) => {
      const master = branches.find((b) => b.name === BRANCH_NO_1_NAME);
      if (master?.id) {
        setMasterBranchId(master.id);
        try { localStorage.setItem("masterBranchId", master.id); } catch (e) {}
      }
    }).catch(() => {});
  }, []);

  const toggleBranch = useCallback((id) => {
    setSelectedBranches((prev) => (prev.includes(id) ? prev.filter((b) => b !== id) : [...prev, id]));
  }, []);

  const getBranchQuery = useCallback(() => {
    if (selectedBranches.length === 1) return { branch_id: selectedBranches[0] };
    return {};
  }, [selectedBranches]);

  const matchesBranch = useCallback((item) => {
    if (selectedBranches.length === 0) return true;
    return selectedBranches.includes(item.branch_id);
  }, [selectedBranches]);

  const getActiveBranchId = useCallback(() => {
    if (selectedBranches.length === 1) return selectedBranches[0];
    return "";
  }, [selectedBranches]);

  // True only when Branch No 1 is the single selected branch (master editing mode)
  const isMasterBranch = useCallback(() => {
    return selectedBranches.length === 1 && selectedBranches[0] === masterBranchId;
  }, [selectedBranches, masterBranchId]);

  return (
    <BranchContext.Provider value={{ selectedBranches, setSelectedBranches, toggleBranch, getBranchQuery, matchesBranch, getActiveBranchId, masterBranchId, isMasterBranch }}>
      {children}
    </BranchContext.Provider>
  );
}