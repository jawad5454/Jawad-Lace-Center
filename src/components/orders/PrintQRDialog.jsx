import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Printer } from "lucide-react";

export default function PrintQRDialog({ open, onOpenChange }) {
  const orderUrl = `${window.location.origin}/order-online`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=400x400&margin=12&color=1e1b4b&bgcolor=ffffff&data=${encodeURIComponent(orderUrl)}`;

  const handlePrint = () => {
    const win = window.open("", "_blank", "width=500,height=700");
    if (!win) return;
    win.document.write(`<!DOCTYPE html><html><head><meta charset="utf-8"><title>Jawad Lace Center — QR Code</title>
      <style>
        * { margin: 0; padding: 0; box-sizing: border-box; }
        body { display: flex; align-items: center; justify-content: center; min-height: 100vh; font-family: 'Segoe UI', system-ui, sans-serif; background: #fff; }
        .card { text-align: center; padding: 48px 40px; border: 3px solid #7c3aed; border-radius: 24px; }
        h1 { font-size: 30px; color: #6d28d9; margin-bottom: 4px; letter-spacing: -0.5px; }
        .sub { font-size: 15px; color: #64748b; margin-bottom: 24px; }
        .qr { width: 320px; height: 320px; border-radius: 12px; }
        .urdu { font-size: 18px; color: #1e293b; font-weight: 600; margin-top: 18px; }
        .contacts { margin-top: 14px; font-size: 13px; color: #475569; line-height: 1.7; }
        .contacts strong { color: #1e293b; }
        @media print { body { padding: 0; } .card { border: 2px solid #7c3aed; } }
      </style></head><body>
      <div class="card">
        <h1>Jawad Lace Center</h1>
        <p class="sub">Scan to order online</p>
        <img class="qr" src="${qrUrl}" alt="QR Code" />
        <p class="urdu">اپنا آرڈر آن لائن دیں</p>
        <div class="contacts">
          <p><strong>Proprietor:</strong> Jawad Ahmad · 03041919561</p>
          <p><strong>Sale Man:</strong> Hamad Ahmad · 03265332643</p>
        </div>
      </div>
      <script>window.onload = function() { setTimeout(function() { window.print(); }, 400); };</script>
    </html>`);
    win.document.close();
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-xs">
        <DialogHeader>
          <DialogTitle className="text-center">Online Order QR Code</DialogTitle>
        </DialogHeader>
        <div className="flex flex-col items-center text-center">
          <div className="bg-white rounded-2xl border-2 border-primary/20 p-3 mb-3">
            <img src={qrUrl} alt="QR Code" width="220" height="220" />
          </div>
          <p className="text-sm font-bold text-foreground mb-1">Jawad Lace Center</p>
          <p className="text-xs text-muted-foreground mb-2">Scan to open online order page</p>
          <p className="text-[11px] text-muted-foreground break-all mb-4 px-4">{orderUrl}</p>
          <Button onClick={handlePrint} className="w-full flex items-center gap-2">
            <Printer size={16} /> Print QR Code
          </Button>
          <p className="text-[11px] text-muted-foreground mt-3">Print and display at your shop front so customers can scan and order.</p>
        </div>
      </DialogContent>
    </Dialog>
  );
}