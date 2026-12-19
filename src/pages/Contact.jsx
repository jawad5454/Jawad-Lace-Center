import { useState } from "react";
import { Link } from "react-router-dom";
import { Gem, Phone, MessageCircle } from "lucide-react";

const PROPRIETOR = { name: "Jawad Ahmad", phone: "03041919561", role: "Proprietor" };
const SALESMAN = { name: "Hamad Ahmad", phone: "03265332643", role: "Sale Man" };

export default function Contact() {
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");

  const sendWhatsApp = () => {
    const text = encodeURIComponent(`${name ? name + ":\n" : ""}${message || "Hello, I have an enquiry about your lace products."}`);
    window.open(`https://wa.me/92${PROPRIETOR.phone.replace(/^0/, "")}?text=${text}`, "_blank");
  };

  return (
    <div className="min-h-[100dvh] bg-background">
      <header className="sticky top-0 z-20 bg-card/80 backdrop-blur-xl border-b border-border pt-[env(safe-area-inset-top)]">
        <div className="max-w-3xl mx-auto px-4 h-14 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary to-primary/70 flex items-center justify-center shadow-glow">
              <Gem size={15} className="text-primary-foreground" />
            </div>
            <span className="font-display font-semibold text-foreground">Jawad Lace Center</span>
          </Link>
          <nav className="flex items-center gap-4 text-sm">
            <Link to="/about" className="font-medium text-muted-foreground hover:text-foreground">About</Link>
            <Link to="/contact" className="font-medium text-primary">Contact</Link>
          </nav>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-10">
        <h1 className="text-3xl font-display font-bold text-foreground mb-5">Contact Us</h1>
        <p className="text-muted-foreground mb-6">Reach the Jawad Lace Center team directly — we're happy to help with orders, wholesale pricing, and product enquiries.</p>

        <div className="grid sm:grid-cols-2 gap-4 mb-8">
          {[PROPRIETOR, SALESMAN].map((p) => (
            <a key={p.phone} href={`tel:${p.phone}`} className="flex items-center gap-3 bg-card rounded-2xl border border-border p-4 active:scale-[0.98] transition-transform">
              <div className="w-11 h-11 rounded-full bg-primary/15 flex items-center justify-center shrink-0">
                <Phone size={18} className="text-primary" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">{p.role}</p>
                <p className="text-sm font-bold text-foreground truncate">{p.name}</p>
                <p className="text-sm font-bold text-primary tabular-nums" dir="ltr">{p.phone}</p>
              </div>
            </a>
          ))}
        </div>

        <div className="bg-card rounded-2xl border border-border p-5">
          <h2 className="text-lg font-heading font-semibold text-foreground mb-3">Send a message</h2>
          <div className="space-y-3">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Your name" className="w-full border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-primary" />
            <textarea value={message} onChange={(e) => setMessage(e.target.value)} placeholder="Your message" rows={4} className="w-full border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-primary resize-none" />
            <button onClick={sendWhatsApp} className="w-full inline-flex items-center justify-center gap-2 btn-cta rounded-xl px-5 py-3 text-sm font-bold active:scale-[0.98] transition-transform">
              <MessageCircle size={16} /> Send via WhatsApp
            </button>
          </div>
        </div>
      </main>
    </div>
  );
}