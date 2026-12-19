import { useState } from "react";
import { ChevronDown, Check } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

// Native <select> ka jagah — mobile par bottom sheet, desktop par bhi same sheet.
// Token-based styling taake dark mode mein bhi sahi dikhe.
export default function BottomSheetSelect({ value, onChange, options = [], placeholder = "Select", label, disabled = false, className = "" }) {
  const [open, setOpen] = useState(false);
  const selected = options.find((o) => o.value === value);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => setOpen(true)}
        className={`w-full flex items-center justify-between gap-2 bg-card border border-border rounded-lg px-3 py-2.5 text-sm text-left transition-colors active:bg-accent ${disabled ? "opacity-50" : ""} ${className}`}
      >
        <span className={selected ? "text-foreground truncate" : "text-muted-foreground truncate"}>{selected ? selected.label : placeholder}</span>
        <ChevronDown size={16} className="text-muted-foreground shrink-0" />
      </button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="bottom" className="rounded-t-2xl p-0 gap-0 pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
          {label && (
            <SheetHeader className="px-4 pt-4 pb-2 text-left">
              <SheetTitle className="text-sm font-heading">{label}</SheetTitle>
            </SheetHeader>
          )}
          <div className="max-h-[60vh] overflow-y-auto px-2 py-1">
            {options.length === 0 ? (
              <p className="text-center text-muted-foreground text-sm py-6">No options</p>
            ) : options.map((opt) => {
              const active = opt.value === value;
              return (
                <button
                  key={String(opt.value)}
                  type="button"
                  onClick={() => { onChange?.(opt.value); setOpen(false); }}
                  className={`w-full flex items-center justify-between gap-2 rounded-lg px-3 py-3 text-sm text-left transition-colors ${active ? "bg-primary/10 text-primary font-semibold" : "text-foreground active:bg-accent"}`}
                >
                  <span className="truncate">{opt.label}</span>
                  {active && <Check size={16} className="text-primary shrink-0" />}
                </button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}