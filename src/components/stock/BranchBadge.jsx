import { useMemo } from "react";

const PALETTE = [
  "bg-blue-500",
  "bg-violet-500",
  "bg-emerald-500",
  "bg-amber-500",
  "bg-rose-500",
  "bg-cyan-500",
];

/**
 * Small colored circle showing the branch number (extracted from the branch name).
 * Helps distinguish which shop an item belongs to when viewing multiple branches.
 */
export default function BranchBadge({ branchId, branches, size = "sm" }) {
  const { num, color } = useMemo(() => {
    const idx = branches.findIndex((b) => b.id === branchId);
    if (idx < 0) return { num: "?", color: "bg-slate-400" };
    const name = String(branches[idx].name || "");
    const match = name.match(/(\d+)/);
    return { num: match ? match[1] : name.charAt(0).toUpperCase(), color: PALETTE[idx % PALETTE.length] };
  }, [branchId, branches]);

  const sizeClass = size === "md" ? "w-6 h-6 text-xs" : "w-5 h-5 text-[10px]";

  return (
    <span
      className={`inline-flex items-center justify-center ${sizeClass} ${color} text-white rounded-full font-bold shrink-0 leading-none`}
      title={branches.find((b) => b.id === branchId)?.name || ""}
    >
      {num}
    </span>
  );
}