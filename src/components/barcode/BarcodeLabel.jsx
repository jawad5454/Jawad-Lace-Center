import { useState, useEffect, useRef } from "react";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer, Save } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { generateCodeValue, renderBarcodeLabel, saveBarcode } from "@/lib/barcodeHelpers";

export default function BarcodeLabel({ open, onOpenChange, item, color = "" }) {
  const { toast } = useToast();
  const canvasRef = useRef(null);
  const [codeValue, setCodeValue] = useState("");
  const [imageUrl, setImageUrl] = useState("");

  useEffect(() => {
    if (!open || !item) return;
    const code = generateCodeValue(item.id, color);
    setCodeValue(code);
    // render after canvas mounts
    setTimeout(() => {
      if (canvasRef.current) {
        const url = renderBarcodeLabel(canvasRef.current, code, `${item.name}${color ? ` · ${color}` : ""}`);
        setImageUrl(url);
      }
    }, 50);
  }, [open, item, color]);

  const handleSave = async () => {
    try {
      await saveBarcode(item, color, codeValue, imageUrl);
      toast({ title: "Barcode saved", duration: 1500 });
      onOpenChange(false);
    } catch { toast({ title: "Could not save", variant: "destructive" }); }
  };

  const handlePrint = () => {
    const w = window.open("", "_blank");
    if (!w) { toast({ title: "Allow pop-ups to print", variant: "destructive" }); return; }
    w.document.write(`<html><head><title>Barcode ${codeValue}</title><style>*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}body{margin:0;display:flex;justify-content:center;align-items:center;}img{width:220px;height:110px;}</style></head><body><img src="${imageUrl}" /></body></html>`);
    w.document.close(); w.focus(); setTimeout(() => w.print(), 200);
  };

  if (!item) return null;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-sm">
        <DialogHeader><DialogTitle>Barcode</DialogTitle></DialogHeader>
        <div className="flex flex-col items-center gap-3">
          <div className="bg-white border border-slate-200 rounded-xl p-3">
            <canvas ref={canvasRef} width={300} height={110} className="w-full" />
          </div>
          <div className="text-center">
            <p className="text-sm font-medium text-slate-900">{item.name}</p>
            {color && <p className="text-xs text-slate-500">Color: {color}</p>}
            <p className="text-xs text-slate-400 font-mono mt-1">{codeValue}</p>
          </div>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={handlePrint}><Printer size={16} /> Print</Button>
          <Button onClick={handleSave}><Save size={16} /> Save</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}