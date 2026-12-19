import { STATUS_META } from "@/lib/orderHelpers";

export default function OrderStatusChip({ status }) {
  const m = STATUS_META[status] || STATUS_META.pending;
  return (
    <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold" style={{ backgroundColor: m.bg, color: m.color }}>
      <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: m.color }} />
      {m.label} · {m.labelUr}
    </span>
  );
}