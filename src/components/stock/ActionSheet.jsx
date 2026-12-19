import { motion, AnimatePresence } from "framer-motion";
import { X } from "lucide-react";

function Row({ icon: Icon, label, onClick, danger }) {
  return (
    <button type="button" onClick={onClick}
      className={`w-full flex items-center gap-3 px-4 py-3.5 rounded-2xl text-left transition-colors active:scale-[0.99] ${danger ? "bg-red-50 text-red-600" : "bg-white dark:bg-zinc-950 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-zinc-900"}`}>
      <Icon size={18} /><span className="text-base font-medium">{label}</span>
    </button>
  );
}

export default function ActionSheet({ open, onClose, title, subtitle, items = [] }) {
  return (
    <AnimatePresence>
      {open && (
        <>
          <motion.div className="fixed inset-0 z-40 bg-black/40"
            initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
            onClick={onClose} />
          <motion.div className="fixed left-0 right-0 bottom-0 z-50 bg-white dark:bg-zinc-950 rounded-t-3xl shadow-premium"
            initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
            transition={{ type: "spring", stiffness: 320, damping: 32 }}>
            <div className="h-1.5 w-12 bg-slate-200 rounded-full mx-auto mt-2.5 mb-1" />
            <div className="flex items-center justify-between px-4 pb-1 gap-2">
              <div className="min-w-0">
                <p className="text-lg font-bold truncate">{title}</p>
                {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
              </div>
              <button onClick={onClose} className="p-2 rounded-xl bg-slate-100 text-slate-500 active:scale-90 transition shrink-0"><X size={18} /></button>
            </div>
            <div className="grid grid-cols-1 gap-1.5 px-3 pb-8 pt-1">
              {items.map((it, i) => <Row key={i} {...it} />)}
            </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
}