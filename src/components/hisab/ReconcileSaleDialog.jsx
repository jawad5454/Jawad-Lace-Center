import { useState, useEffect } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useToast } from "@/components/ui/use-toast";
import { Loader2 } from "lucide-react";
import { db } from "@/lib/offlineDb";
import { getDefaultProfitPercent, setDefaultProfitPercent, todayISO, formatRs } from "@/lib/hisabDefaults";
import BottomSheetSelect from "@/components/ui/BottomSheetSelect";

export default function ReconcileSaleDialog({ open, onOpenChange, accounts, onSaved }) {
  const { toast } = useToast();
  const [saleAmount, setSaleAmount] = useState("");
  const [mix, setMix] = useState("mostly retail");
  const [percent, setPercent] = useState(getDefaultProfitPercent());
  const [saveDefault, setSaveDefault] = useState(true);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (open) { setSaleAmount(""); setMix("mostly retail"); setPercent(getDefaultProfitPercent()); setSaveDefault(true); }
  }, [open]);

  const amt = Number(saleAmount) || 0;
  const realProfit = Math.round(amt * percent / 100);
  const incomeProfit = amt - realProfit;

  const handleSubmit = async () => {
    if (amt <= 0) { toast({ title: "Enter sale amount", variant: "destructive" }); return; }
    const alburaq = accounts.find((a) => a.kind === "shop");
    const saving = accounts.find((a) => a.kind === "saving");
    if (!alburaq) { toast({ title: "Alburaq account missing", variant: "destructive" }); return; }
    if (!saving) { toast({ title: "Saving account missing", variant: "destructive" }); return; }
    setSaving(true);
    try {
      // 1) Whole sale recorded as shop income
      await db.HisabTransaction.create({
        type: "income", to_account_id: alburaq.id, to_account_name: alburaq.name,
        amount: amt, category: "Sale", note: mix, date: todayISO(),
      });
      // 2) Real profit portion moved to Saving
      if (realProfit > 0) {
        await db.HisabTransaction.create({
          type: "transfer", from_account_id: alburaq.id, from_account_name: alburaq.name,
          to_account_id: saving.id, to_account_name: saving.name,
          amount: realProfit, category: "Real profit to saving", date: todayISO(),
        });
      }
      await db.SaleReconciliation.create({
        date: todayISO(), sale_amount: amt, retail_wholesale_mix: mix,
        profit_percent: percent, real_profit: realProfit, income_profit: incomeProfit,
      });
      if (saveDefault) setDefaultProfitPercent(percent);
      toast({ title: "Sale reconciled", description: `${formatRs(realProfit)} → Saving` });
      onSaved?.();
      onOpenChange(false);
    } catch (e) {
      toast({ title: "Could not reconcile", variant: "destructive" });
    }
    setSaving(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Reconcile Sale · فروخت حساب</DialogTitle></DialogHeader>
        <div className="space-y-3 py-1">
          <div>
            <Label className="mb-1 block text-xs">Today's total sale · آج کی فروخت</Label>
            <Input type="number" inputMode="decimal" value={saleAmount} onChange={(e) => setSaleAmount(e.target.value)} placeholder="0" className="text-lg font-bold tabular-nums" autoFocus />
          </div>
          <div>
            <Label className="mb-1 block text-xs">Retail / wholesale mix · فروخت کی نوعیت</Label>
            <BottomSheetSelect
              value={mix}
              onChange={setMix}
              label="Retail / wholesale mix · فروخت کی نوعیت"
              placeholder="Select mix"
              options={[
                { value: "mostly retail", label: "Mostly retail (parchoon)" },
                { value: "mixed", label: "Mixed" },
                { value: "mostly wholesale", label: "Mostly wholesale" },
                { value: "all wholesale", label: "All wholesale" },
                { value: "all retail", label: "All retail" },
              ]}
            />
          </div>
          <div>
            <Label className="mb-1 block text-xs">Profit % · منافع فیصد</Label>
            <div className="flex items-center gap-2">
              <Input type="number" inputMode="decimal" value={percent} onChange={(e) => setPercent(Number(e.target.value) || 0)} className="tabular-nums" />
              <span className="text-slate-500 font-bold">%</span>
            </div>
            <label className="flex items-center gap-2 mt-2 text-xs text-slate-600">
              <input type="checkbox" checked={saveDefault} onChange={(e) => setSaveDefault(e.target.checked)} className="accent-slate-900" />
              Save as default for next time
            </label>
          </div>
          {amt > 0 && (
            <div className="bg-slate-50 rounded-xl p-3 space-y-1.5 border border-slate-200">
              <div className="flex justify-between text-sm"><span className="text-slate-500">Real profit → Saving</span><span className="font-bold text-amber-600 tabular-nums">{formatRs(realProfit)}</span></div>
              <div className="flex justify-between text-sm"><span className="text-slate-500">Income profit → Alburaq</span><span className="font-bold text-emerald-600 tabular-nums">{formatRs(incomeProfit)}</span></div>
              <div className="flex justify-between text-sm pt-1 border-t border-slate-200"><span className="text-slate-500">Total sale</span><span className="font-bold text-slate-900 tabular-nums">{formatRs(amt)}</span></div>
            </div>
          )}
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={() => onOpenChange(false)}>Cancel</Button>
          <Button onClick={handleSubmit} disabled={saving} className="bg-slate-900 text-white hover:bg-slate-800">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "Reconcile · حساب کریں"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}