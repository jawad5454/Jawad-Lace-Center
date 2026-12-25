import React from "react";
import MMEveningSettlementCard from "./MMEveningSettlementCard";
import MMShopSetupView from "./MMShopSetupView";

export default function MMMoneyManagerModal({ onClose, showSetup, onToggleSetup }) {
  return (
    <div className="fixed inset-0 z-50 bg-background overflow-y-auto p-3 space-y-3 pb-24">
      <div className="flex items-center justify-between bg-card border border-border rounded-xl p-3 sticky top-0 z-10">
        <div>
          <strong className="text-sm block">Money Manager</strong>
          <span className="text-[11px] text-muted-foreground">Hisab se alag settlement aur dukan setup</span>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={onToggleSetup}
            className="px-2.5 py-1 rounded-lg border border-border bg-background text-xs font-bold"
          >
            {showSetup ? "Settlement" : "Shop Setup"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="px-3 py-1 rounded-lg bg-slate-900 text-white text-xs font-bold"
          >
            Band
          </button>
        </div>
      </div>
      {showSetup ? (
        <MMShopSetupView onClose={onToggleSetup} />
      ) : (
        <MMEveningSettlementCard />
      )}
    </div>
  );
}
