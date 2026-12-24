import { useRef, useState } from "react";
import { base44 } from "@/api/base44Client";
import { Eye, Loader2, Paperclip, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useToast } from "@/components/ui/use-toast";

export default function DarkhwastAttachments({ attachments = [], onChange, title = "Documents" }) {
  const [busy, setBusy] = useState(false);
  const inputRef = useRef(null);
  const { toast } = useToast();

  const handleFiles = async (event) => {
    const files = Array.from(event.target.files || []);
    if (files.length === 0) return;
    setBusy(true);
    const added = [];
    try {
      for (const file of files) {
        const res = await base44.integrations.Core.UploadPrivateFile({ file });
        if (res?.file_uri) {
          added.push({
            name: file.name,
            file_uri: res.file_uri,
            added_date: new Date().toISOString().slice(0, 10),
          });
        }
      }
      if (added.length) {
        onChange([...attachments, ...added]);
        toast({ title: "Document attach ho gaya ✓", duration: 1500 });
      }
    } catch (error) {
      toast({ title: "Attach nahi ho saka — internet check karein", variant: "destructive", duration: 3000 });
    }
    setBusy(false);
    if (inputRef.current) inputRef.current.value = "";
  };

  const open = async (att) => {
    try {
      const res = await base44.integrations.Core.CreateFileSignedUrl({ file_uri: att.file_uri, expires_in: 600 });
      const url = res?.signed_url || res?.url;
      if (url) window.open(url, "_blank");
    } catch (error) {
      toast({ title: "File nahi khul saki", variant: "destructive", duration: 2500 });
    }
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-4">
      <div className="flex items-center justify-between mb-2">
        <p className="text-sm font-semibold text-foreground flex items-center gap-1.5">
          <Paperclip size={15} /> {title}
        </p>
        <Button type="button" size="sm" variant="outline" onClick={() => inputRef.current?.click()} disabled={busy}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Paperclip size={14} />}
          <span className="mr-1">{busy ? "Attach ho raha hai…" : "Attach"}</span>
        </Button>
      </div>
      <input ref={inputRef} type="file" multiple className="hidden" onChange={handleFiles} />
      {attachments.length === 0 ? (
        <p className="text-xs text-muted-foreground">
          Koi document attach nahi. Receipt, notice, photo ya agreement attach kar sakte hain.
        </p>
      ) : (
        <ul className="space-y-1.5">
          {attachments.map((att, i) => (
            <li key={`${att.file_uri}-${i}`} className="flex items-center gap-2 bg-muted/40 rounded-xl px-3 py-2">
              <span className="flex-1 text-xs font-medium text-foreground truncate">{att.name || "Document"}</span>
              {att.added_date && <span className="text-[10px] text-muted-foreground tabular-nums">{att.added_date}</span>}
              <button type="button" onClick={() => open(att)} className="p-1 text-muted-foreground hover:text-foreground">
                <Eye size={15} />
              </button>
              <button type="button" onClick={() => onChange(attachments.filter((_, idx) => idx !== i))} className="p-1 text-muted-foreground hover:text-destructive">
                <Trash2 size={15} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}