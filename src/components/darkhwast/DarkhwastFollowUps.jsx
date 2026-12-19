import { useState } from "react";
import { MessageSquarePlus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";

const today = () => new Date().toISOString().slice(0, 10);

export default function DarkhwastFollowUps({ followUps = [], onChange }) {
  const [note, setNote] = useState("");

  const add = () => {
    const text = note.trim();
    if (!text) return;
    onChange([{ date: today(), note: text }, ...followUps]);
    setNote("");
  };

  return (
    <div className="bg-card border border-border rounded-2xl p-4">
      <p className="text-sm font-semibold text-foreground mb-2">Follow-up notes</p>
      <Textarea
        rows={2}
        value={note}
        onChange={(e) => setNote(e.target.value)}
        placeholder="misal: 5 din baad daftar gaya, jawab nahi mila…"
      />
      <Button type="button" size="sm" className="mt-2" onClick={add} disabled={!note.trim()}>
        <MessageSquarePlus size={14} /> <span className="mr-1">Note add karein</span>
      </Button>
      {followUps.length > 0 && (
        <ul className="mt-3 space-y-1.5">
          {followUps.map((item, i) => (
            <li key={`${item.date}-${i}`} className="flex items-start gap-2 bg-muted/40 rounded-xl px-3 py-2">
              <span className="flex-1 text-xs text-foreground whitespace-pre-wrap">{item.note}</span>
              <span className="text-[10px] text-muted-foreground tabular-nums shrink-0">{item.date}</span>
              <button type="button" onClick={() => onChange(followUps.filter((_, idx) => idx !== i))} className="p-0.5 text-muted-foreground hover:text-destructive">
                <Trash2 size={13} />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}