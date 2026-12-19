import { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { Gem, MailX, CheckCircle2, AlertCircle, Loader2, RotateCw } from "lucide-react";

export default function Unsubscribe() {
  const [status, setStatus] = useState("loading"); // loading | done | invalid | error
  const [isPreview, setIsPreview] = useState(false);

  useEffect(() => {
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    const inPreview = window.self !== window.top || /^preview(-sandbox)?--/.test(location.hostname);

    if (!token) {
      if (inPreview) { setIsPreview(true); setStatus("done"); return; }
      setStatus("invalid");
      return;
    }

    fetch("/api/app-emails/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        if (res.ok) setStatus("done");
        else if (res.status === 400) setStatus("invalid");
        else setStatus("error");
      })
      .catch(() => setStatus("error"));
  }, []);

  const retry = () => {
    setStatus("loading");
    const token = new URLSearchParams(window.location.hash.slice(1)).get("token");
    if (!token) { setStatus("invalid"); return; }
    fetch("/api/app-emails/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
    })
      .then((res) => {
        if (res.ok) setStatus("done");
        else if (res.status === 400) setStatus("invalid");
        else setStatus("error");
      })
      .catch(() => setStatus("error"));
  };

  return (
    <div className="min-h-[100dvh] bg-background flex flex-col">
      <header className="sticky top-0 z-20 bg-card/80 backdrop-blur-xl border-b border-border pt-[env(safe-area-inset-top)]">
        <div className="max-w-md mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-glow">
              <Gem size={15} className="text-primary-foreground" />
            </div>
            <span className="font-display font-semibold text-foreground">Jawad Lace Center</span>
          </Link>
        </div>
      </header>

      <main className="flex-1 flex items-center justify-center px-4 py-10">
        <div className="w-full max-w-md">
          <div className="relative rounded-[28px] border border-border bg-card p-8 text-center shadow-[0_2px_4px_rgba(15,23,42,0.04),0_24px_48px_-24px_rgba(79,70,229,0.22)] overflow-hidden">
            <div className="absolute inset-x-0 top-0 h-[5px] animate-ribbon-shift" style={{ background: "linear-gradient(90deg,#4F46E5,#7c3aed,#0D9488)", backgroundSize: "200% 100%" }} />

            {status === "loading" && (
              <div className="py-6">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-primary/10 flex items-center justify-center mb-5">
                  <Loader2 size={28} className="text-primary animate-spin" />
                </div>
                <h1 className="text-xl font-display font-bold text-foreground mb-1.5">Unsubscribing…</h1>
                <p className="text-sm text-muted-foreground leading-relaxed">Please wait a moment while we update your preferences.</p>
              </div>
            )}

            {status === "done" && (
              <div className="py-6">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 dark:bg-emerald-950/40 flex items-center justify-center mb-5">
                  <CheckCircle2 size={30} className="text-emerald-500" />
                </div>
                {isPreview && (
                  <span className="inline-block text-[10px] uppercase tracking-[0.14em] font-semibold text-primary bg-primary/10 px-2.5 py-1 rounded-full mb-3">Preview</span>
                )}
                <h1 className="text-xl font-display font-bold text-foreground mb-1.5">You're unsubscribed</h1>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto">
                  You won't receive marketing emails from Jawad Lace Center anymore. Transactional emails like receipts, password resets, and account notices will still arrive.
                </p>
              </div>
            )}

            {status === "invalid" && (
              <div className="py-6">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 dark:bg-amber-950/40 flex items-center justify-center mb-5">
                  <AlertCircle size={30} className="text-amber-500" />
                </div>
                <h1 className="text-xl font-display font-bold text-foreground mb-1.5">This link is invalid</h1>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto">
                  The unsubscribe link may be expired or incomplete. If you'd still like to stop receiving marketing emails, contact us and we'll take care of it.
                </p>
              </div>
            )}

            {status === "error" && (
              <div className="py-6">
                <div className="w-16 h-16 mx-auto rounded-2xl bg-red-50 dark:bg-red-950/40 flex items-center justify-center mb-5">
                  <MailX size={30} className="text-red-500" />
                </div>
                <h1 className="text-xl font-display font-bold text-foreground mb-1.5">Something went wrong</h1>
                <p className="text-sm text-muted-foreground leading-relaxed max-w-xs mx-auto mb-5">
                  We couldn't complete your request right now. Please try again.
                </p>
                <button onClick={retry} className="inline-flex items-center gap-2 btn-cta rounded-xl px-5 py-2.5 text-sm font-semibold">
                  <RotateCw size={15} /> Try again
                </button>
              </div>
            )}
          </div>

          <div className="flex items-center justify-center gap-4 mt-6 text-xs">
            <Link to="/" className="font-medium text-muted-foreground hover:text-foreground transition-colors">Go to app</Link>
            <Link to="/contact" className="font-medium text-muted-foreground hover:text-foreground transition-colors">Contact us</Link>
          </div>
        </div>
      </main>
    </div>
  );
}