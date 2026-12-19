import { Link } from "react-router-dom";
import { Calendar, MessageSquare, Paperclip } from "lucide-react";
import { getStatus } from "@/lib/darkhwast/matterTypes";

export default function DarkhwastCard({ record }) {
  const st = getStatus(record.status);
  const attachments = record.attachments?.length || 0;
  const followUps = record.follow_ups?.length || 0;

  return (
    <Link to={`/darkhwast/${record.id}`} className="block bg-card border border-border rounded-2xl p-4 active:scale-[0.99] transition-transform">
      <div className="flex items-start justify-between gap-2 mb-1.5">
        <p className="flex-1 font-semibold text-sm text-foreground leading-snug">
          {record.title || record.matter_label || "Darkhwast"}
        </p>
        <span className={`shrink-0 text-[10px] font-semibold border rounded-full px-2 py-0.5 ${st.cls}`}>{st.label}</span>
      </div>
      <p className="text-xs text-muted-foreground truncate">
        {record.matter_label}
        {record.authority ? ` · ${record.authority}` : ""}
      </p>
      <div className="flex items-center gap-3 mt-2 text-[10px] text-muted-foreground">
        <span className="flex items-center gap-1"><Calendar size={11} /> {(record.created_date || "").slice(0, 10)}</span>
        {attachments > 0 && <span className="flex items-center gap-1"><Paperclip size={11} /> {attachments}</span>}
        {followUps > 0 && <span className="flex items-center gap-1"><MessageSquare size={11} /> {followUps}</span>}
      </div>
    </Link>
  );
}