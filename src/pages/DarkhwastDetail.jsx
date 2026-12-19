import { useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowRight, Copy, Loader2, MapPin, Phone, Printer, Save, Trash2, User } from "lucide-react";
import { db } from "@/lib/offlineDb";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { useToast } from "@/components/ui/use-toast";
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent,
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { getStatus } from "@/lib/darkhwast/matterTypes";
import DarkhwastAttachments from "@/components/darkhwast/DarkhwastAttachments";
import DarkhwastFollowUps from "@/components/darkhwast/DarkhwastFollowUps";
import DarkhwastStatusBar from "@/components/darkhwast/DarkhwastStatusBar";
import DarkhwastDoc, { printDarkhwast } from "@/components/darkhwast/DarkhwastDoc";

const today = () => new Date().toISOString().slice(0, 10);

export default function DarkhwastDetail() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { toast } = useToast();
  const [rec, setRec] = useState(null);
  const [loading, setLoading] = useState(true);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let cancelled = false;
    db.Darkhwast.get(id)
      .then((r) => {
        if (cancelled) return;
        setRec(r || null);
        setTitle(r?.title || "");
        setBody(r?.body || "");
      })
      .catch(() => {})
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [id]);

  const patch = async (data) => {
    setRec((prev) => ({ ...prev, ...data }));
    await db.Darkhwast.update(id, data);
  };

  const saveText = async () => {
    setSaving(true);
    await patch({ title: title.trim() || rec.matter_label, body });
    setSaving(false);
    toast({ title: "Tabdeeli mehfooz ho gayi ✓", duration: 1500 });
  };

  const remove = async () => {
    setConfirmDelete(false);
    await db.Darkhwast.delete(id);
    toast({ title: "Record delete ho gaya", duration: 1500 });
    navigate("/darkhwast");
  };

  const copyText = async () => {
    try {
      await navigator.clipboard.writeText(body);
      toast({ title: "Matn copy ho gaya ✓", duration: 1200 });
    } catch (error) {
      toast({ title: "Copy nahi ho saka", variant: "destructive", duration: 2000 });
    }
  };

  const setStatus = (status) =>
    patch({ status, submitted_date: status === "submitted" ? (rec.submitted_date || today()) : rec.submitted_date });

  if (loading) {
    return (
      <div className="flex items-center justify-center h-64">
        <div className="w-7 h-7 border-[3px] border-primary/20 border-t-primary rounded-full animate-spin" />
      </div>
    );
  }

  if (!rec) {
    return (
      <div className="bg-card border border-border rounded-2xl p-8 text-center">
        <p className="text-sm text-muted-foreground mb-3">Yeh record nahi mila.</p>
        <Link to="/darkhwast" className="text-sm font-medium text-primary">← Sab records</Link>
      </div>
    );
  }

  const st = getStatus(rec.status);
  const dirty = body !== (rec.body || "") || title !== (rec.title || "");

  return (
    <div className="pb-4">
      <div className="flex items-center justify-between mb-3 gap-2">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <Link to="/darkhwast" className="p-2 rounded-lg bg-muted text-foreground shrink-0"><ArrowRight size={18} /></Link>
          <h2 className="font-heading text-lg font-bold text-foreground truncate">{rec.title || "Darkhwast"}</h2>
        </div>
        <button onClick={() => setConfirmDelete(true)} className="p-2 rounded-lg bg-destructive/10 text-destructive shrink-0">
          <Trash2 size={17} />
        </button>
      </div>

      <div className="bg-card border border-border rounded-2xl p-4 mb-3">
        <div className="flex items-center gap-2 flex-wrap mb-2">
          <span className={`text-[10px] font-semibold border rounded-full px-2 py-0.5 ${st.cls}`}>{st.label} · {st.urdu}</span>
          <span className="text-[11px] text-muted-foreground">{rec.matter_label}</span>
          <span className="text-[11px] text-muted-foreground">· {(rec.created_date || "").slice(0, 10)}</span>
          {rec.reference_no && <span className="text-[11px] text-muted-foreground">· No. {rec.reference_no}</span>}
        </div>
        {rec.authority && <p className="text-xs text-foreground mb-1.5">Bakhidmat: {rec.authority}</p>}
        <div className="space-y-1 text-xs text-muted-foreground">
          {rec.applicant_name && <p className="flex items-center gap-1.5"><User size={12} /> {rec.applicant_name}</p>}
          {rec.applicant_phone && <p className="flex items-center gap-1.5"><Phone size={12} /> {rec.applicant_phone}</p>}
          {rec.applicant_address && <p className="flex items-center gap-1.5"><MapPin size={12} /> {rec.applicant_address}</p>}
        </div>
      </div>

      {(rec.details || (rec.requests || []).length > 0) && (
        <div className="bg-card border border-border rounded-2xl p-4 mb-3">
          <p className="text-sm font-semibold text-foreground mb-1.5">Di hui tafseel</p>
          {rec.details && <p className="text-xs text-muted-foreground whitespace-pre-wrap">{rec.details}</p>}
          {(rec.requests || []).length > 0 && (
            <ol className="mt-2 space-y-1 text-xs text-muted-foreground list-decimal pl-4">
              {rec.requests.map((r, i) => <li key={i}>{r}</li>)}
            </ol>
          )}
        </div>
      )}

      <div className="bg-card border border-border rounded-2xl p-4 mb-3 space-y-3">
        <div>
          <Label className="text-xs">Mauzoo (title)</Label>
          <Input value={title} onChange={(e) => setTitle(e.target.value)} />
        </div>
        <div>
          <Label className="text-xs">Darkhwast ka matn</Label>
          <Textarea
            rows={16}
            value={body}
            onChange={(e) => setBody(e.target.value)}
            dir={rec.language === "roman" ? "ltr" : "rtl"}
            className={rec.language === "roman" ? "text-sm leading-7" : "urdu-text text-sm leading-8"}
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <Button variant="outline" onClick={copyText} disabled={!body}>
            <Copy size={15} /> <span className="mr-1">Copy</span>
          </Button>
          <Button variant="outline" onClick={printDarkhwast} disabled={!body}>
            <Printer size={15} /> <span className="mr-1">Print</span>
          </Button>
        </div>
        <Button className="w-full" onClick={saveText} disabled={saving || !dirty}>
          {saving ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          <span className="mr-1">{dirty ? "Tabdeeli mehfooz karein" : "Mehfooz hai ✓"}</span>
        </Button>
      </div>

      <div className="mb-3">
        <DarkhwastStatusBar
          status={rec.status || "draft"}
          referenceNo={rec.reference_no || ""}
          submittedDate={rec.submitted_date || ""}
          onStatus={setStatus}
          onReference={(value) => patch({ reference_no: value })}
        />
      </div>

      <div className="mb-3">
        <DarkhwastAttachments
          attachments={rec.attachments || []}
          onChange={(list) => patch({ attachments: list })}
        />
      </div>

      <DarkhwastFollowUps
        followUps={rec.follow_ups || []}
        onChange={(list) => patch({ follow_ups: list })}
      />

      <DarkhwastDoc text={body} language={rec.language} />

      <AlertDialog open={confirmDelete} onOpenChange={setConfirmDelete}>
        <AlertDialogContent className="max-w-sm">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-base">Record delete karein?</AlertDialogTitle>
            <AlertDialogDescription>Yeh darkhwast aur iske notes hamesha ke liye hat jayenge.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Nahi</AlertDialogCancel>
            <AlertDialogAction onClick={remove} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Delete
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}