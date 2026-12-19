import { useState, useEffect, useRef } from "react";
import { X, ScanLine, Keyboard } from "lucide-react";
import { isBarcodeDetectorSupported } from "@/lib/barcodeHelpers";

export default function BarcodeScanner({ open, onClose, onScan }) {
  const videoRef = useRef(null);
  const detectorRef = useRef(null);
  const rafRef = useRef(null);
  const streamRef = useRef(null);
  const [error, setError] = useState("");
  const [manual, setManual] = useState("");
  const [manualMode, setManualMode] = useState(!isBarcodeDetectorSupported());
  const [lastCode, setLastCode] = useState("");

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setError("");

    const startCamera = async () => {
      if (manualMode || !isBarcodeDetectorSupported()) return;
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        const formats = await window.BarcodeDetector.getSupportedFormats().catch(() => []);
        detectorRef.current = new window.BarcodeDetector({ formats });
        detectLoop();
      } catch (e) {
        setError("Camera not available. Use manual entry below.");
        setManualMode(true);
      }
    };

    const detectLoop = async () => {
      if (cancelled || !detectorRef.current || !videoRef.current) return;
      try {
        const codes = await detectorRef.current.detect(videoRef.current);
        if (codes && codes.length > 0) {
          const value = codes[0].rawValue || "";
          if (value && value !== lastCode) {
            setLastCode(value);
            if (navigator.vibrate) navigator.vibrate(80);
            onScan(value);
          }
        }
      } catch (e) { /* frame not ready */ }
      rafRef.current = setTimeout(detectLoop, 250);
    };

    startCamera();
    return () => {
      cancelled = true;
      if (rafRef.current) clearTimeout(rafRef.current);
      if (streamRef.current) streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [open, manualMode]);

  if (!open) return null;

  const submitManual = () => {
    const v = manual.trim();
    if (!v) return;
    onScan(v);
    setManual("");
  };

  return (
    <div className="fixed inset-0 z-50 bg-black flex flex-col">
      <div className="flex items-center justify-between px-4 py-3 text-white">
        <span className="text-sm font-semibold flex items-center gap-2"><ScanLine size={18} /> Scan Barcode</span>
        <button onClick={onClose} className="p-2 rounded-lg bg-white/10 active:bg-white/20"><X size={20} /></button>
      </div>

      <div className="flex-1 relative overflow-hidden">
        {!manualMode && (
          <video ref={videoRef} playsInline muted className="absolute inset-0 w-full h-full object-cover" />
        )}
        {/* Scan frame overlay */}
        {!manualMode && (
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <div className="w-64 h-40 border-2 border-white/80 rounded-2xl relative">
              <div className="absolute inset-x-4 top-1/2 h-0.5 bg-emerald-400 animate-pulse" />
              <div className="absolute -top-px -left-px w-6 h-6 border-t-4 border-l-4 border-emerald-400 rounded-tl-lg" />
              <div className="absolute -top-px -right-px w-6 h-6 border-t-4 border-r-4 border-emerald-400 rounded-tr-lg" />
              <div className="absolute -bottom-px -left-px w-6 h-6 border-b-4 border-l-4 border-emerald-400 rounded-bl-lg" />
              <div className="absolute -bottom-px -right-px w-6 h-6 border-b-4 border-r-4 border-emerald-400 rounded-br-lg" />
            </div>
          </div>
        )}
        {error && !manualMode && (
          <p className="absolute bottom-24 left-0 right-0 text-center text-amber-300 text-sm px-6">{error}</p>
        )}
      </div>

      {/* Manual entry */}
      <div className="bg-white p-4 rounded-t-2xl">
        <div className="flex items-center justify-between mb-2">
          <span className="text-xs text-slate-500 flex items-center gap-1.5"><Keyboard size={13} /> Manual entry</span>
          {isBarcodeDetectorSupported() && (
            <button onClick={() => setManualMode((m) => !m)} className="text-xs text-slate-600 bg-slate-100 rounded-lg px-2.5 py-1">
              {manualMode ? "Use Camera" : "Type Code"}
            </button>
          )}
        </div>
        <div className="flex gap-2">
          <input value={manual} onChange={(e) => setManual(e.target.value)} onKeyDown={(e) => e.key === "Enter" && submitManual()} placeholder="Enter code (e.g. ALB-AB3)" className="flex-1 border border-slate-200 rounded-xl px-3 py-2.5 text-sm font-mono focus:outline-none focus:border-slate-900" dir="ltr" />
          <button onClick={submitManual} className="bg-slate-900 text-white rounded-xl px-4 py-2.5 text-sm font-bold active:scale-95 transition-transform">Add</button>
        </div>
      </div>
    </div>
  );
}