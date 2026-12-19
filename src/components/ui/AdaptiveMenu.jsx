import React, { useState } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import { DropdownMenu, DropdownMenuTrigger, DropdownMenuContent, DropdownMenuItem } from "@/components/ui/dropdown-menu";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";

// Desktop par Radix dropdown, mobile (<768px) par full-width bottom sheet.
// items: [{ icon, label, onClick, disabled, danger }] (null entries skip ho jaate hain)
export default function AdaptiveMenu({ trigger, items, align = "start", title = "Options", contentClassName = "w-48" }) {
  const isMobile = useIsMobile();
  const [open, setOpen] = useState(false);
  const visible = items.filter(Boolean);

  if (isMobile) {
    return (
      <>
        {React.cloneElement(trigger, { onClick: () => setOpen(true), type: "button" })}
        <Sheet open={open} onOpenChange={setOpen}>
          <SheetContent side="bottom" className="rounded-t-2xl pb-[env(safe-area-inset-bottom)]">
            <SheetHeader className="pb-2 border-b border-border text-left">
              <SheetTitle>{title}</SheetTitle>
            </SheetHeader>
            <div className="py-2">
              {visible.map((it, i) => (
                <button key={i} type="button" disabled={it.disabled}
                  onClick={() => { setOpen(false); it.onClick?.(); }}
                  className={`w-full flex items-center gap-3 px-2 py-3 text-sm text-left rounded-lg active:bg-accent transition-colors disabled:opacity-40 ${it.danger ? "text-destructive" : "text-foreground"}`}>
                  {it.icon ? <it.icon size={18} className="shrink-0" /> : <span className="w-[18px] shrink-0" />}
                  <span className="flex-1">{it.label}</span>
                </button>
              ))}
            </div>
          </SheetContent>
        </Sheet>
      </>
    );
  }

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>{trigger}</DropdownMenuTrigger>
      <DropdownMenuContent align={align} className={contentClassName}>
        {visible.map((it, i) => (
          <DropdownMenuItem key={i} onClick={it.onClick} disabled={it.disabled} className={`cursor-pointer ${it.danger ? "text-red-600" : ""}`}>
            {it.icon ? <it.icon size={14} className="ml-2" /> : null}{it.label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}