import { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, Link, useNavigate } from "react-router-dom";
import { db } from "@/lib/offlineDb";
import { ArrowRight, Plus, Trash2, Pencil, MessageCircle } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { computePartyBalance, partyTypeMeta, fmtRs } from "@/lib/khataHelpers";
import AddKhataEntryDialog from "@/components/khata/AddKhataEntryDialog";
import AddPartyDialog from "@/components/khata/AddPartyDialog";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export default function KhataPartyDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [party, setParty] = useState(null);
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [editing, setEditing] = useState(null); // entry being edited
  const [showEditParty, setShowEditParty] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [p, e] = await Promise.all([
        db.KhataParty.get(id),
        db.KhataEntry.filter({ party_id: id }, "-date", 2000),
      ]);
      setParty(p); setEntries(e);
    } catch (err) { toast({ title: "Party not found", variant: "destructive" }); }
    setLoading(false);
  }, [id, toast]);

  useEffect(() => { load(); const unsub = db.KhataEntry.subscribe((ev) => {
    if (ev.type === "create" && ev.data.party_id === id) setEntries((prev) => [ev.data, ...prev]);
    if (ev.type === "delete") setEntries((prev) => prev.filter((x) => x.id !== ev.data.id));
    if (ev.type === "update") setEntries((prev) => prev.map((x) => x.id === ev.data.id ? ev.data : x));
  }); return unsub; }, [id]);

  const balance = useMemo(() => party ? computePartyBalance(party, entries) : 0, [party, entries]);
  const meta = party ? partyTypeMeta(party.type) : null;
  const owesYou = balance > 0;

  const sendReminder = () => {
    if (!party) return;
    let num = (party.phone || "").replace(/[^0-9]/g, "");
    if (!num) { toast({ title: "No phone number on this party", variant: "destructive" }); return; }
    const msg = `Assalam o Alaikum ${party.name},\nAap ka total hisaab: Rs ${Math.abs(balance).toLocaleString()} (${owesYou ? "dain — ada karen" : "ada — lena"}).\n— Jawad Lace Center`;
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(msg)}`, "_blank");
  };

  const deleteEntry = async (entryId) => {
    try { await db.KhataEntry.delete(entryId); setEntries((prev) => prev.filter((x) => x.id !== entryId)); toast({ title: "Entry deleted", duration: 1200 }); }
    catch { toast({ title: "Could not delete", variant: "destructive" }); }
  };

  const saveEdit = async () => {
    if (!editing) return;
    try {
      await db.KhataEntry.update(editing.id, { type: editing.type, amount: Number(editing.amount) || 0, note: editing.note, date: editing.date });
      setEntries((prev) => prev.map((x) => x.id === editing.id ? { ...x, type: editing.type, amount: Number(editing.amount) || 0, note: editing.note, date: editing.date } : x));
      setEditing(null);
      toast({ title: "Entry updated", duration: 1200 });
    } catch { toast({ title: "Could not update", variant: "destructive" }); }
  };

  const deleteParty = async () => {
    try {
      await db.KhataEntry.deleteMany({ party_id: id });
      await db.KhataParty.delete(id);
      toast({ title: "Party deleted", duration: 1200 });
      navigate("/khata");
    } catch { toast({ title: "Could not delete party", variant: "destructive" }); }
  };

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);
  if (!party) return <p className="text-center text-slate-400 py-20">Party not found.</p>;

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Link to="/khata" className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200"><ArrowRight size={18} /></Link>
          <div>
            <h2 className="text-lg font-bold font-heading text-slate-900 leading-tight">{party.name}</h2>
            <span className="text-[11px] px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: meta.color + "1a", color: meta.color }}>{meta.labelUr}</span>
          </div>
        </div>
        <div className="flex items-center gap-1.5">
          <button onClick={() => setShowEditParty(true)} className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200"><Pencil size={16} /></button>
          <button onClick={() => setConfirmDelete(true)} className="p-2 rounded-lg bg-red-50 text-red-500 active:bg-red-100"><Trash2 size={16} /></button>
          <button onClick={sendReminder} className="flex items-center gap-1 bg-emerald-500 text-white rounded-lg px-3 py-2 text-sm font-medium active:scale-95 transition-transform">
            <MessageCircle size={16} /> Reminder
          </button>
        </div>
      </div>

      {/* Balance card */}
      <div className={`rounded-2xl p-5 mb-4 text-white ${owesYou ? "bg-gradient-to-l from-emerald-600 to-emerald-500" : balance < 0 ? "bg-gradient-to-l from-red-500 to-rose-500" : "bg-gradient-to-l from-slate-700 to-slate-600"}`}>
        <p className="text-sm opacity-80 mb-1">{owesYou ? "Aap ko milna hai · وصول" : balance < 0 ? "Aap ko daina hai · ادائیگی" : "Hisab barabar · صاف"}</p>
        <p className="text-3xl font-bold font-heading tabular-nums">{fmtRs(Math.abs(balance))}</p>
        {party.phone && <p className="text-xs opacity-70 mt-2" dir="ltr">{party.phone}</p>}
      </div>

      <button onClick={() => setShowAdd(true)} className="w-full flex items-center justify-center gap-2 bg-slate-900 text-white rounded-2xl py-3.5 font-bold text-sm mb-4 active:scale-[0.98] transition-all">
        <Plus size={18} /> Add Entry · اندراج
      </button>

      {/* History */}
      <h3 className="text-sm font-bold text-slate-500 mb-3">History · تاریخ</h3>
      {entries.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-sm text-slate-400">No entries yet.</div>
      ) : (
        <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
          {entries.map((e) => {
            const isGive = e.type === "give";
            return (
              <div key={e.id} className="flex items-center justify-between px-3.5 py-3 border-b border-slate-100 last:border-0">
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-medium text-slate-900">{isGive ? "Udhaar diya" : "Wasool kiya"} <span className="text-slate-400 text-xs">· {e.date}</span></p>
                  {e.note && <p className="text-[11px] text-slate-400 truncate">{e.note}</p>}
                </div>
                <span className={`text-sm font-bold tabular-nums mr-2 ${isGive ? "text-orange-500" : "text-emerald-600"}`}>
                  {isGive ? "+" : "−"}{fmtRs(Number(e.amount) || 0)}
                </span>
                <div className="flex gap-1">
                  <button onClick={() => setEditing({ ...e })} className="p-1.5 rounded-lg text-slate-400 active:bg-slate-100"><Pencil size={14} /></button>
                  <button onClick={() => deleteEntry(e.id)} className="p-1.5 rounded-lg text-red-400 active:bg-red-50"><Trash2 size={14} /></button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <AddKhataEntryDialog open={showAdd} onOpenChange={setShowAdd} party={party} onSaved={(e) => setEntries((prev) => [e, ...prev])} />

      <Dialog open={!!editing} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Edit Entry</DialogTitle></DialogHeader>
          {editing && (
            <div className="space-y-3">
              <div className="grid grid-cols-2 gap-2">
                <button type="button" onClick={() => setEditing({ ...editing, type: "give" })} className={`rounded-xl py-2.5 text-sm font-bold border-2 ${editing.type === "give" ? "bg-orange-500 text-white border-orange-500" : "bg-white border-slate-200 text-slate-600"}`}>Udhaar Dena</button>
                <button type="button" onClick={() => setEditing({ ...editing, type: "receive" })} className={`rounded-xl py-2.5 text-sm font-bold border-2 ${editing.type === "receive" ? "bg-emerald-500 text-white border-emerald-500" : "bg-white border-slate-200 text-slate-600"}`}>Wasool Karna</button>
              </div>
              <div><Label>Amount</Label><Input type="number" value={editing.amount} onChange={(e) => setEditing({ ...editing, amount: e.target.value })} dir="ltr" /></div>
              <div><Label>Date</Label><Input type="date" value={editing.date} onChange={(e) => setEditing({ ...editing, date: e.target.value })} dir="ltr" /></div>
              <div><Label>Note</Label><Input value={editing.note || ""} onChange={(e) => setEditing({ ...editing, note: e.target.value })} /></div>
            </div>
          )}
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditing(null)}>Cancel</Button>
            <Button onClick={saveEdit}>Save</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <AddPartyDialog open={showEditParty} onOpenChange={setShowEditParty} party={party} onSaved={(updated) => { setParty(updated); setShowEditParty(false); }} />

      <Dialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <DialogContent className="max-w-md">
          <DialogHeader><DialogTitle>Delete Party? · پارٹی ڈیلیٹ</DialogTitle></DialogHeader>
          <p className="text-sm text-slate-500">"{party.name}" aur is ki tamam entries delete ho jayengi. Yeh wapas theek nahi hoga.</p>
          <DialogFooter>
            <Button variant="outline" onClick={() => setConfirmDelete(false)}>Cancel</Button>
            <Button variant="destructive" onClick={deleteParty}>Delete</Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}