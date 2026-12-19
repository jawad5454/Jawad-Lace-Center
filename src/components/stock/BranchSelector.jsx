import { useState } from "react";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { AlertDialog, AlertDialogContent, AlertDialogHeader, AlertDialogTitle, AlertDialogDescription, AlertDialogFooter, AlertDialogCancel, AlertDialogAction } from "@/components/ui/alert-dialog";
import { MapPin, Check, ChevronDown, Layers } from "lucide-react";
import { useBranch } from "@/lib/branchContext";
import { useLanguage } from "@/lib/i18n";

export default function BranchSelector({ branches }) {
  const { t } = useLanguage();
  const { selectedBranches, setSelectedBranches } = useBranch();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState(null);

  const isAllBranches = selectedBranches.length === 0;

  const label = isAllBranches
    ? t("nav.allBranches")
    : selectedBranches.length === 1
      ? branches.find((b) => b.id === selectedBranches[0])?.name || t("nav.allBranches")
      : `${selectedBranches.length} ${t("dashboard.branches")}`;

  const requestSwitch = (name, action) => {
    setPending({ name, action });
    setOpen(false);
  };

  return (
    <>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button className="flex items-center gap-1.5 text-sm font-medium text-slate-700 bg-slate-100 rounded-lg px-3 py-1.5 border border-slate-200 hover:bg-slate-200 transition-colors max-w-[180px]">
            <MapPin size={16} className="text-slate-500 shrink-0" />
            <span className="truncate">{label}</span>
            <ChevronDown size={14} className="text-slate-400 shrink-0" />
          </button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-56 p-1.5">
          <button
            onClick={() => requestSwitch(t("nav.allBranches"), () => setSelectedBranches([]))}
            className={`w-full flex items-center justify-between gap-2 text-left px-3 py-2.5 rounded-lg text-[15px] font-medium transition-colors ${isAllBranches ? "bg-slate-900 text-white" : "hover:bg-slate-100 text-slate-700"}`}
          >
            <span className="flex items-center gap-2"><Layers size={15} /> {t("nav.allBranches")}</span>
            {isAllBranches && <Check size={16} />}
          </button>
          {branches.length > 0 && <div className="h-px bg-slate-100 my-1.5" />}
          {branches.map((b) => {
            const active = selectedBranches.length === 1 && selectedBranches[0] === b.id;
            return (
              <button
                key={b.id}
                onClick={() => requestSwitch(b.name, () => setSelectedBranches([b.id]))}
                className={`w-full flex items-center justify-between gap-2 text-left px-3 py-2.5 rounded-lg text-[15px] font-medium transition-colors ${active ? "bg-slate-100 text-slate-900" : "hover:bg-slate-50 text-slate-700"}`}
              >
                <span className="truncate">{b.name}</span>
                {active && <Check size={16} className="text-slate-900 shrink-0" />}
              </button>
            );
          })}
          {branches.length === 0 && (
            <p className="text-xs text-slate-400 text-center py-3">{t("settings.noBranches")}</p>
          )}
        </PopoverContent>
      </Popover>
      <AlertDialog open={!!pending} onOpenChange={(v) => { if (!v) setPending(null); }}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">{t("branch.switchTitle")}</AlertDialogTitle>
            <AlertDialogDescription>{t("branch.switchConfirm", { name: pending?.name })}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>{t("common.cancel")}</AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (pending?.action) pending.action(); setPending(null); }} className="bg-slate-900 text-white hover:bg-slate-800">
              {t("branch.confirmSwitch")}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
}