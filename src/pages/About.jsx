import { Link } from "react-router-dom";
import { Gem, Phone } from "lucide-react";

export default function About() {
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
            <Link to="/about" className="font-medium text-primary">About</Link>
            <Link to="/contact" className="font-medium text-muted-foreground hover:text-foreground">Contact</Link>
          </nav>
        </div>
      </header>
      <main className="max-w-3xl mx-auto px-4 py-10">
        <h1 className="text-3xl font-display font-bold text-foreground mb-5">About Jawad Lace Center</h1>
        <article className="prose prose-slate max-w-none text-foreground/90 leading-relaxed space-y-4 font-body">
          <p>
            Jawad Lace Center is a family-run lace, dahga, and pearl trimming business based in Peshawar, Pakistan, serving retail customers and wholesale buyers across the region for over a decade. This app is the shop's own digital counter — a purpose-built inventory and accounting system that tracks every color and quantity of lace, dahga, and pearl stock across multiple branches, generates printed bills and invoices, manages customer khata (credit accounts), records daily hisab (income and expense), and keeps a transparent partnership ledger for the owners and their family partners, including provision for orphan shares in line with Islamic finance principles.
          </p>
          <p>
            The app is built for the shop's proprietor, staff, and partners — so the right people see the right information while customers get a clean ordering experience. It also helps the team prepare official applications (darkhwast), print shop boards, and reconcile daily sales into savings and income profit.
          </p>
          <p>
            It is built and maintained by Jawad Ahmad, the proprietor of Jawad Lace Center, with the support of his team, to bring transparency, accuracy, and trust to the business and its partners.
          </p>
        </article>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link to="/contact" className="inline-flex items-center gap-2 btn-cta rounded-xl px-5 py-2.5 text-sm font-semibold">
            <Phone size={16} /> Contact us
          </Link>
          <Link to="/" className="inline-flex items-center gap-2 rounded-xl px-5 py-2.5 text-sm font-semibold border border-border text-foreground hover:bg-accent">
            Go to app
          </Link>
        </div>
      </main>
    </div>
  );
}