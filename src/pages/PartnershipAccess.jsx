import { useState, useEffect } from "react";
import { useParams, Link } from "react-router-dom";
import { motion } from "framer-motion";
import { ChevronLeft, Loader2, Plus, Trash2, Link2, Copy, Check, Eye, UserPlus, ShieldAlert, UserCheck } from "lucide-react";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { computeShares, fmtNum } from "@/lib/partnershipCalc";

const PARTNER_TYPES = [
  { value: "owner", label: "Owner" }, { value: "family", label: "Family" }, { value: "orphan", label: "Orphan" }, { value: "other", label: "Other" },
];
const EXPOSED_FIELDS = [
  { key: "capital", label: "Capital & share %" },
  { key: "partners", label: "Partner list (names + types)" },
  { key: "pl_pct", label: "Profit/loss percentage" },
  { key: "daily_pl", label: "Daily P/L amount" },
  { key: "monthly_pl", label: "Monthly P/L amount" },
];

export default function PartnershipAccess() {
  const { id } = useParams();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [business, setBusiness] = useState(null);
  const [partners, setPartners] = useState([]);
  const [links, setLinks] = useState([]);
  const [showAdd, setShowAdd] = useState(false);
  const [showLink, setShowLink] = useState(false);
  const [newPartner, setNewPartner] = useState({ partner_name: "", partner_type: "family", opening_capital: 0, user_id: "" });
  const [linkFields, setLinkFields] = useState({ capital: true, partners: true, pl_pct: true, daily_pl: false, monthly_pl: true });
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const biz = await base44.entities.PartnershipBusiness.get(id);
        if (!alive) return;
        setBusiness(biz);
        const [ps, ls] = await Promise.all([
          base44.entities.PartnerMembership.filter({ business_id: id }, { sort: "sort_order", limit: 50 }),
          base44.entities.ShareLink.filter({ business_id: id }, { sort: "-created_date", limit: 20 }),
        ]);
        if (!alive) return;
        setPartners(ps.items || []);
        setLinks(ls.items || []);
      } catch (e) {}
      if (alive) setLoading(false);
    })();
    return () => { alive = false; };
  }, [id]);

  const partnersWithShares = computeShares(partners);

  const addPartner = async () => {
    if (!newPartner.partner_name) { toast({ title: "Enter partner name", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const members = [...new Set([...(business.members || []), newPartner.user_id].filter(Boolean))];
      const created = await base44.entities.PartnerMembership.create({
        business_id: id, business_members: members, partner_name: newPartner.partner_name, partner_type: newPartner.partner_type,
        opening_capital: Number(newPartner.opening_capital) || 0, current_capital: Number(newPartner.opening_capital) || 0,
        share_pct: 0, user_id: newPartner.user_id || "", sort_order: partners.length,
      });
      if (members.length !== (business.members || []).length) await base44.entities.PartnershipBusiness.update(id, { members });
      setPartners((prev) => [...prev, created]);
      setBusiness((prev) => ({ ...prev, members }));
      setNewPartner({ partner_name: "", partner_type: "family", opening_capital: 0, user_id: "" });
      setShowAdd(false);
      toast({ title: "Partner added", duration: 1500 });
    } catch (e) {
      toast({ title: "Failed", description: String(e.message || e), variant: "destructive" });
    }
    setSaving(false);
  };

  const invitePartner = async (p) => {
    if (!p.user_id) {
      const email = prompt(`Partner "${p.partner_name}" ka email daalein (invite bhejne ke liye):`);
      if (!email) return;
      try {
        await base44.users.inviteUser(email, "user");
        toast({ title: `Invite bhej diya ${email} ko`, duration: 2000 });
      } catch (e) {
        toast({ title: "Invite failed", description: String(e.message || e), variant: "destructive" });
      }
      return;
    }
    toast({ title: "Partner already linked", duration: 1200 });
  };

  const createLink = async () => {
    setSaving(true);
    try {
      const token = crypto.randomUUID().replace(/-/g, "");
      const exposed = Object.keys(linkFields).filter((k) => linkFields[k]);
      const created = await base44.entities.ShareLink.create({ business_id: id, token, label: "Summary link", exposed_fields: exposed, is_revoked: false });
      setLinks((prev) => [created, ...prev]);
      setShowLink(false);
      toast({ title: "Share link created", duration: 1500 });
    } catch (e) {
      toast({ title: "Failed", description: String(e.message || e), variant: "destructive" });
    }
    setSaving(false);
  };

  const revokeLink = async (linkId) => {
    try { await base44.entities.ShareLink.update(linkId, { is_revoked: true }); setLinks((prev) => prev.map((l) => l.id === linkId ? { ...l, is_revoked: true } : l)); toast({ title: "Link revoked", duration: 1200 }); }
    catch (e) { toast({ title: "Failed", variant: "destructive" }); }
  };

  const copyLink = (l) => {
    const url = `${window.location.origin}/share/${l.token}`;
    navigator.clipboard?.writeText(url);
    setCopiedId(l.id); setTimeout(() => setCopiedId(null), 1500);
  };

  if (loading) return <div className="flex items-center justify-center h-64"><Loader2 className="w-7 h-7 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" /></div>;

  return (
    <div className="max-w-2xl mx-auto pb-6">
      <div className="flex items-center gap-2 mb-4">
        <Link to={`/partnership/${id}`} className="p-2 rounded-lg bg-card border border-border text-foreground"><ChevronLeft size={18} /></Link>
        <h1 className="text-lg font-bold font-heading text-foreground">Partner Access & Sharing</h1>
      </div>

      {/* Partners */}
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-sm font-semibold text-foreground">Partners ({partners.length})</h2>
        <button onClick={() => setShowAdd(true)} className="flex items-center gap-1 text-xs font-medium text-primary bg-primary/10 px-2.5 py-1.5 rounded-lg"><Plus size={14} /> Add</button>
      </div>
      <div className="space-y-2 mb-5">
        {partnersWithShares.map((p) => (
          <div key={p.id} className="rounded-2xl border border-border bg-card p-3">
            <div className="flex items-center gap-3">
              <div className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-bold ${p.partner_type === "orphan" ? "bg-green-100 text-green-700 dark:bg-green-950/40 dark:text-green-400" : p.partner_type === "owner" ? "bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-400" : "bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-400"}`}>{p.partner_name?.[0] || "?"}</div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-medium text-foreground truncate">{p.partner_name}</p>
                <p className="text-[11px] text-muted-foreground capitalize">{p.partner_type} · {fmtNum(p.current_capital)} · {p.share_pct.toFixed(2)}%</p>
              </div>
              <button onClick={() => invitePartner(p)} className={`flex items-center gap-1 text-[11px] px-2 py-1 rounded-lg ${p.user_id ? "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/30 dark:text-emerald-400" : "bg-primary/10 text-primary"}`}>
                {p.user_id ? <><UserCheck size={12} /> Linked</> : <><UserPlus size={12} /> Invite</>}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Privacy note */}
      <div className="rounded-2xl border border-amber-200 bg-amber-50 dark:bg-amber-950/30 dark:border-amber-900/50 px-4 py-3 mb-4 text-[11px] text-amber-700 dark:text-amber-300 flex gap-2">
        <ShieldAlert size={14} className="shrink-0 mt-0.5" />
        <span>Partners apne personal expenses tafseel se dekhte hain; doosre partners ko sirf capital, investment/withdrawal aur profit/loss % nazar aata hai. Share link sirf aap chuni hui fields dikhata hai.</span>
      </div>

      {/* Share links */}
      <div className="flex items-center justify-between mb-2 px-1">
        <h2 className="text-sm font-semibold text-foreground flex items-center gap-1.5"><Link2 size={14} /> Read-only summary links</h2>
        <button onClick={() => setShowLink(true)} className="flex items-center gap-1 text-xs font-medium text-primary bg-primary/10 px-2.5 py-1.5 rounded-lg"><Plus size={14} /> New link</button>
      </div>
      {links.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-border p-6 text-center text-sm text-muted-foreground">No share links yet.</div>
      ) : (
        <div className="space-y-2 mb-4">
          {links.map((l) => (
            <div key={l.id} className="rounded-2xl border border-border bg-card p-3">
              <div className="flex items-center gap-2">
                <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${l.is_revoked ? "bg-red-100 text-red-700 dark:bg-red-950/40 dark:text-red-400" : "bg-emerald-100 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400"}`}>{l.is_revoked ? "REVOKED" : "ACTIVE"}</span>
                <span className="text-[11px] text-muted-foreground truncate">{(l.exposed_fields || []).join(", ")}</span>
              </div>
              <div className="flex items-center gap-2 mt-2">
                <code className="flex-1 text-[10px] text-muted-foreground bg-muted rounded-lg px-2 py-1.5 truncate">{window.location.origin}/share/{l.token}</code>
                <button onClick={() => copyLink(l)} disabled={l.is_revoked} className="p-2 rounded-lg bg-primary/10 text-primary disabled:opacity-40">{copiedId === l.id ? <Check size={14} /> : <Copy size={14} />}</button>
                {!l.is_revoked && <button onClick={() => revokeLink(l.id)} className="p-2 rounded-lg bg-red-50 text-red-600 dark:bg-red-950/30 dark:text-red-400"><Trash2 size={14} /></button>}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add partner modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" onClick={() => setShowAdd(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ type: "spring", damping: 30, stiffness: 300 }} className="relative w-full sm:max-w-md bg-card rounded-t-3xl sm:rounded-3xl border border-border p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-heading font-semibold text-foreground mb-3">Add partner</h3>
            <div className="space-y-3">
              <input value={newPartner.partner_name} onChange={(e) => setNewPartner({ ...newPartner, partner_name: e.target.value })} placeholder="Partner name" className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
              <div className="grid grid-cols-2 gap-2">
                <select value={newPartner.partner_type} onChange={(e) => setNewPartner({ ...newPartner, partner_type: e.target.value })} className="rounded-xl border border-input bg-background px-3 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
                  {PARTNER_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}
                </select>
                <input type="number" value={newPartner.opening_capital} onChange={(e) => setNewPartner({ ...newPartner, opening_capital: Number(e.target.value) || 0 })} placeholder="Capital" className="rounded-xl border border-input bg-background px-3 py-2.5 text-sm tabular-nums focus:outline-none focus:ring-2 focus:ring-primary" />
              </div>
              <input value={newPartner.user_id} onChange={(e) => setNewPartner({ ...newPartner, user_id: e.target.value })} placeholder="Linked user id (اختیاری)" className="w-full rounded-xl border border-input bg-background px-3 py-2.5 text-xs focus:outline-none focus:ring-2 focus:ring-primary" />
              <div className="flex gap-2 pt-1">
                <button onClick={() => setShowAdd(false)} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground">Cancel</button>
                <button onClick={addPartner} disabled={saving} className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center gap-1.5">{saving ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />} Add</button>
              </div>
            </div>
          </motion.div>
        </div>
      )}

      {/* Create link modal */}
      {showLink && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center" onClick={() => setShowLink(false)}>
          <div className="absolute inset-0 bg-black/40" />
          <motion.div initial={{ y: "100%" }} animate={{ y: 0 }} transition={{ type: "spring", damping: 30, stiffness: 300 }} className="relative w-full sm:max-w-md bg-card rounded-t-3xl sm:rounded-3xl border border-border p-5" onClick={(e) => e.stopPropagation()}>
            <h3 className="font-heading font-semibold text-foreground mb-1">Create share link</h3>
            <p className="text-[11px] text-muted-foreground mb-3 flex items-center gap-1"><Eye size={12} /> Preview: sirf neeche selected fields link par dikhenge.</p>
            <div className="space-y-2 mb-4">
              {EXPOSED_FIELDS.map((f) => (
                <label key={f.key} className="flex items-center gap-2 cursor-pointer rounded-xl border border-border bg-background px-3 py-2">
                  <input type="checkbox" checked={!!linkFields[f.key]} onChange={(e) => setLinkFields((prev) => ({ ...prev, [f.key]: e.target.checked }))} className="w-4 h-4 accent-primary" />
                  <span className="text-sm text-foreground">{f.label}</span>
                </label>
              ))}
            </div>
            <div className="rounded-xl bg-muted/50 p-3 mb-3">
              <p className="text-[10px] uppercase text-muted-foreground font-medium mb-1.5">Preview of what's shared:</p>
              <ul className="text-[11px] text-foreground space-y-0.5">
                {Object.entries(linkFields).filter(([, v]) => v).map(([k]) => <li key={k}>• {EXPOSED_FIELDS.find((f) => f.key === k)?.label}</li>)}
              </ul>
              <p className="text-[10px] text-muted-foreground mt-1.5">Personal expenses aur transaction details kabhi share nahi hote.</p>
            </div>
            <div className="flex gap-2">
              <button onClick={() => setShowLink(false)} className="flex-1 py-2.5 rounded-xl border border-border text-sm font-medium text-muted-foreground">Cancel</button>
              <button onClick={createLink} disabled={saving} className="flex-1 py-2.5 rounded-xl bg-primary text-primary-foreground text-sm font-bold flex items-center justify-center gap-1.5">{saving ? <Loader2 size={16} className="animate-spin" /> : <Link2 size={16} />} Create</button>
            </div>
          </motion.div>
        </div>
      )}
    </div>
  );
}