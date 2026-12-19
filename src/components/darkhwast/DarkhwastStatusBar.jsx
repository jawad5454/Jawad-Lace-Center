import { useEffect, useState } from "react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { STATUSES, getStatus } from "@/lib/darkhwast/matterTypes";

const today = () => new Date().toISOString().slice(0, 10);

export default function DarkhwastStatusBar({ status = "draft", referenceNo = "", submittedDate = "", onStatus, onReference }) {
  const [ref, setRef] = useState(referenceNo || "");

  useEffect(() => { setRef(referenceNo || ""); }, [referenceNo]);

  return (
    <div className="bg-card border border-border rounded-2xl p-4 space-y-3">
      <div>
        <p className="text-sm font-semibold text-foreground mb-2">Halat · Status</p>
        <div className="flex flex-wrap gap-1.5">
          {STATUSES.map((s) => {
            const active = s.key === status;
            return (
              <button
                key={s.key}
                type="button"
                onClick={() => onStatus(s.key)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold border transition-colors ${
                  active ? s.cls : "bg-card text-muted-foreground border-border hover:text-foreground"
                }`}
              >
                {s.label} · {s.urdu}
              </button>
            );
          })}
        </div>
        {getStatus(status).key === "submitted" && (
          <p className="text-[11px] text-muted-foreground mt-2">Jama karne ki tareekh: {submittedDate || today()}</p>
        )}
      </div>
      <div>
        <Label className="text-xs">Diary / complaint number</Label>
        <Input
          value={ref}
          onChange={(e) => setRef(e.target.value)}
          onBlur={() => { if (ref !== (referenceNo || "")) onReference(ref.trim()); }}
          placeholder="portal se mila number yahan likhein"
        />
      </div>
    </div>
  );
}