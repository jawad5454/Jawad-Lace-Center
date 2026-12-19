import { useState, useEffect, useMemo, useRef } from "react";
import { db } from "@/lib/offlineDb";
import { Search, ShoppingBag, CheckCircle2, X, Plus, Minus, ChevronDown, Store, Sparkles, Phone, Send } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { customerPrices, todayISO, buildStaffAlertLink, normalizePhone } from "@/lib/orderHelpers";
import OnlineProductCard from "@/components/orders/OnlineProductCard";
import OnlineQuantityRow from "@/components/orders/OnlineQuantityRow";
import useOnlineCatalogue from "@/components/orders/useOnlineCatalogue";
import { trackEvent } from "@/lib/analytics";
import AdShowcaseArea from "@/components/ads/AdShowcaseArea";

const WHOLESALE_THRESHOLD = 2000;

export default function OnlineOrder() {

  const [query, setQuery] = useState("");
  const [cart, setCart] = useState([]);
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [customer, setCustomer] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [done, setDone] = useState(null);
  const [cat, setCat] = useState("ALL");
  const [showCart, setShowCart] = useState(false);
  const scrollRef = useRef(null);

  const { items: filtered, categories, isPending: loading, isError, refetch, hasNextPage, fetchNextPage, isFetchingNextPage } = useOnlineCatalogue(query, cat);

  // Lookup customer by phone for wholesale recognition (normalized to 92XXXXXXXXX)
  useEffect(() => {
    const cleaned = normalizePhone(phone);
    if (cleaned.length < 10) { setCustomer(null); return; }
    let cancelled = false;
    const timer = setTimeout(async () => {
      try {
        const results = await db.Customer.filter({ phone: cleaned }, "-created_date", 1);
        if (!cancelled) setCustomer(results[0] || null);
      } catch (e) { if (!cancelled) setCustomer(null); }
    }, 400);
    return () => { cancelled = true; clearTimeout(timer); };
  }, [phone]);



  // Retail total for threshold check (stable regardless of current price type)
  const retailTotal = useMemo(() => {
    return cart.reduce((s, c) => s + (Number(c.retail) || 0) * (Number(c.qty) || 0), 0);
  }, [cart]);

  // Auto price type: wholesale if customer is wholesale OR retail total >= 2000
  const isWholesale = !!(customer?.is_wholesale) || retailTotal >= WHOLESALE_THRESHOLD;
  const priceType = isWholesale ? "wholesale" : "retail";

  // Recalculate cart line totals when price type changes
  useEffect(() => {
    setCart((prev) => prev.map((c) => {
      const price = isWholesale ? (Number(c.wholesale) || 0) : (Number(c.retail) || 0);
      return { ...c, price, line_total: price * (Number(c.qty) || 0) };
    }));
  }, [isWholesale]);

  const total = cart.reduce((s, c) => s + (Number(c.line_total) || 0), 0);
  const totalQty = cart.reduce((s, c) => s + (Number(c.qty) || 0), 0);

  const setColorQuantity = (item, color, qty) => {
    const q = Math.max(0, Math.floor(Number(qty) || 0));
    const { retail, wholesale } = customerPrices(item);
    const price = isWholesale ? wholesale : retail;
    setCart((prev) => {
      const existing = prev.find((c) => c.item_id === item.id && c.color === color);
      if (!q) return prev.filter((c) => !(c.item_id === item.id && c.color === color));
      if (existing) return prev.map((c) => c === existing ? { ...c, qty: q, price, line_total: q * price } : c);
      return [...prev, { item_id: item.id, item_name: item.name, item_image_url: item.image_url || "", color, qty: q, retail, wholesale, price, line_total: price * q }];
    });
  };

  const updateLine = (idx, qty) => setCart((prev) => prev.map((c, i) => {
    if (i !== idx) return c;
    const price = isWholesale ? (Number(c.wholesale) || 0) : (Number(c.retail) || 0);
    return { ...c, qty: Math.max(1, qty), price, line_total: Math.max(1, qty) * price };
  }));
  const removeLine = (idx) => setCart((prev) => prev.filter((_, i) => i !== idx));

  const groupedCart = useMemo(() => {
    const map = new Map();
    cart.forEach((c) => {
      if (!map.has(c.item_id)) map.set(c.item_id, []);
      map.get(c.item_id).push(c);
    });
    return Array.from(map.entries());
  }, [cart]);

  const submit = async () => {
    if (!name.trim() || !phone.trim()) { alert("Please enter your name and phone number."); return; }
    if (cart.length === 0) { alert("Please add at least one item."); return; }
    if (total <= 0) { alert("Order total must be greater than zero."); return; }
    setSubmitting(true);
    try {
      const cleanedPhone = normalizePhone(phone);
      // Create or update customer record for wholesale recognition
      try {
        if (customer) {
          if (!customer.is_wholesale && total >= WHOLESALE_THRESHOLD) {
            await db.Customer.update(customer.id, { is_wholesale: true, first_wholesale_order_date: todayISO() });
          }
        } else {
          await db.Customer.create({
            name: name.trim(),
            phone: cleanedPhone,
            is_wholesale: total >= WHOLESALE_THRESHOLD,
            first_wholesale_order_date: total >= WHOLESALE_THRESHOLD ? todayISO() : "",
          });
        }
      } catch (e) {}

      const order = await db.Order.create({
        customer_name: name.trim(),
        customer_phone: cleanedPhone,
        status: "pending",
        source: "online",
        total,
        date: todayISO(),
        payment_status: "unpaid",
      });
      await db.OrderLineItem.bulkCreate(cart.map((c) => ({ ...c, order_id: order.id })));
      trackEvent("online_order_submitted");
      setDone({ order, cart: [...cart], total });
      setCart([]); setName(""); setPhone(""); setCustomer(null);
    } catch (e) { alert("Could not submit order. Please try again."); }
    setSubmitting(false);
  };

  if (done) {
    return (
      <div className="max-w-md mx-auto min-h-[100dvh] flex flex-col items-center justify-center px-4 py-10">
        <motion.div initial={{ scale: 0, rotate: -20 }} animate={{ scale: 1, rotate: 0 }} transition={{ type: "spring", duration: 0.6 }}>
          <div className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mb-4">
            <CheckCircle2 size={48} className="text-primary" />
          </div>
        </motion.div>
        <h2 className="text-2xl font-bold mb-2 text-foreground text-center">Order Received! ✓</h2>
        <p className="text-muted-foreground text-center mb-6 text-sm">Jawad Lace Center has received your order.<br />We will confirm it shortly.</p>
        <div className="w-full bg-card rounded-2xl border border-border p-4 mb-6">
          <div className="flex items-center justify-between mb-3">
            <span className="text-sm font-medium text-muted-foreground">Order #</span>
            <span className="text-sm font-bold text-foreground tabular-nums">{done.order.id.slice(-8).toUpperCase()}</span>
          </div>
          <div className="space-y-1.5 mb-3">
            {done.cart.map((c, i) => (
              <div key={i} className="flex justify-between text-sm">
                <span className="text-muted-foreground">{c.item_name} · {c.color} ×{c.qty}</span>
                <span className="tabular-nums text-foreground font-medium">Rs {(c.line_total).toLocaleString()}</span>
              </div>
            ))}
          </div>
          <div className="flex justify-between pt-3 border-t border-border">
            <span className="font-bold text-foreground">Total</span>
            <span className="font-bold text-primary tabular-nums">Rs {done.total.toLocaleString()}</span>
          </div>
        </div>

        {/* WhatsApp notify staff */}
        <div className="w-full space-y-2 mb-4">
          <p className="text-xs text-muted-foreground text-center font-medium">Notify shop staff via WhatsApp</p>
          <a href={buildStaffAlertLink(done.order, done.cart, "proprietor")} target="_blank" rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 bg-emerald-500 text-white rounded-2xl py-3 font-bold text-sm active:scale-[0.98] transition-all">
            <Send size={16} /> Notify Proprietor
          </a>
          <a href={buildStaffAlertLink(done.order, done.cart, "salesman")} target="_blank" rel="noopener noreferrer"
            className="w-full flex items-center justify-center gap-2 bg-emerald-600 text-white rounded-2xl py-3 font-bold text-sm active:scale-[0.98] transition-all">
            <Send size={16} /> Notify Sale Man
          </a>
        </div>

        <button onClick={() => setDone(null)} className="w-full btn-cta rounded-2xl py-3.5 font-bold text-base active:scale-[0.98] transition-all">
          Place Another Order
        </button>
      </div>
    );
  }

  return (
    <div ref={scrollRef} className="h-[100dvh] overflow-y-auto overscroll-none pt-[env(safe-area-inset-top)]">
      <div className="max-w-3xl mx-auto pb-[calc(7rem+env(safe-area-inset-bottom))]">
        <header className="bg-card border-b border-border px-5 py-6 mb-4 relative">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary mb-2">Online Store · آن لائن آرڈر</p>
          <h1 className="text-2xl font-heading font-bold text-foreground">Jawad Lace Center</h1>
          <p className="text-sm text-muted-foreground mt-2" dir="rtl">آئٹم منتخب کریں، رنگ کی مقدار لکھیں، پھر آرڈر بھیج دیں۔</p>
        </header>

        {/* Ad + stock showcase — manual ads play big, then shrink to text strip; stock marquee scrolls below */}
        <div className="px-4 mb-3">
          <AdShowcaseArea placement="online_order" items={filtered} />
        </div>

        {/* Contact info */}
        <div className="px-4 mb-3">
          <div className="rounded-2xl overflow-hidden shadow-card border border-primary/20">
            <div className="bg-gradient-to-br from-primary/10 to-accent p-4">
              <p className="text-[10px] uppercase tracking-widest text-primary font-bold mb-3 text-center">Contact Us · رابطہ کریں</p>
              <div className="grid grid-cols-2 gap-3">
                <a href="tel:03041919561" className="flex flex-col items-center text-center bg-card rounded-xl p-3 border border-border active:scale-95 transition-transform">
                  <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center mb-2">
                    <Phone size={18} className="text-primary" />
                  </div>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">Proprietor</p>
                  <p className="text-sm font-bold text-foreground mt-0.5">Jawad Ahmad</p>
                  <p className="text-sm font-bold text-primary tabular-nums mt-0.5" dir="ltr">03041919561</p>
                </a>
                <a href="tel:03265332643" className="flex flex-col items-center text-center bg-card rounded-xl p-3 border border-border active:scale-95 transition-transform">
                  <div className="w-10 h-10 rounded-full bg-primary/15 flex items-center justify-center mb-2">
                    <Phone size={18} className="text-primary" />
                  </div>
                  <p className="text-[10px] uppercase tracking-wide text-muted-foreground font-semibold">Sale Man</p>
                  <p className="text-sm font-bold text-foreground mt-0.5">Hamad Ahmad</p>
                  <p className="text-sm font-bold text-primary tabular-nums mt-0.5" dir="ltr">03265332643</p>
                </a>
              </div>
            </div>
          </div>
        </div>

        {/* Customer details */}
        <div className="px-4 mb-3">
          <div className="bg-card rounded-2xl border border-border p-4 space-y-2 shadow-card">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5"><Store size={14} className="text-primary" /> Your Details · آپ کی معلومات</h3>
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="آپ کا نام · Your name" className="w-full bg-secondary border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-primary" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="فون نمبر · Phone" inputMode="tel" dir="ltr" className="w-full bg-secondary border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-primary" />
            {customer?.is_wholesale && (
              <p className="text-[11px] text-primary font-medium flex items-center gap-1">✓ Wholesale customer — تھوک قیمت لاگو</p>
            )}
          </div>
        </div>

        {/* Search */}
        <div className="px-4 mb-3">
          <div className="relative">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search items… · تلاش کریں" className="w-full pl-9 bg-card border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-primary shadow-card" />
          </div>
        </div>

        {/* Category tabs */}
        <div className="px-4 mb-3">
          <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
            {categories.map((c) => (
              <button key={c} onClick={() => setCat(c)} className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all ${cat === c ? "bg-primary text-primary-foreground shadow-soft" : "bg-card border border-border text-muted-foreground"}`}>
                {c === "ALL" ? "All · تمام" : c}
              </button>
            ))}
          </div>
        </div>

        {/* Auto price-type indicator */}
        <div className="px-4 mb-3">
          <div className={`flex items-center justify-center gap-2 rounded-xl py-2 text-xs font-bold ${isWholesale ? "bg-accent text-accent-foreground" : "bg-primary/10 text-primary"}`}>
            {isWholesale ? "تھوک قیمت · Wholesale Prices" : "پرچون قیمت · Retail Prices"}
          </div>
        </div>

        {/* Product grid */}
        <div className="px-4">
          {loading ? (
            <div className="flex justify-center py-12"><div className="w-7 h-7 border-3 border-border border-t-primary rounded-full animate-spin" /></div>
          ) : isError ? (
            <div className="py-10 text-center text-muted-foreground"><p>Items could not load · آئٹم لوڈ نہیں ہوئے</p><button onClick={() => refetch()} className="mt-3 text-primary font-semibold">Try again · دوبارہ کوشش کریں</button></div>
          ) : filtered.length === 0 ? (
            <div className="text-center text-muted-foreground text-sm py-10">No items found.</div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-start">
              {filtered.map((item) => (
                <OnlineProductCard key={item.id} item={item} priceType={priceType} lines={cart.filter((c) => c.item_id === item.id)} onQuantityChange={setColorQuantity} />
              ))}
            </div>
          )}
          {hasNextPage && <button disabled={isFetchingNextPage} onClick={() => fetchNextPage()} className="w-full mt-4 py-3 rounded-xl border border-border bg-card text-primary font-semibold disabled:opacity-50">{isFetchingNextPage ? "Loading…" : "مزید آئٹم · Load more"}</button>}
        </div>
      </div>

      {/* Floating cart bar */}
      <AnimatePresence>
        {cart.length > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-0 left-0 right-0 z-30 max-w-md mx-auto pb-[env(safe-area-inset-bottom)]"
          >
            <button onClick={() => setShowCart(true)} className="w-[calc(100%-1.5rem)] mx-3 my-3 flex items-center justify-between gap-3 bg-primary text-primary-foreground rounded-2xl px-4 py-3.5 shadow-premium">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <ShoppingBag size={20} />
                  <span className="absolute -top-2 -right-2 bg-white text-primary text-[10px] font-bold w-4.5 h-4.5 rounded-full flex items-center justify-center" style={{ minWidth: 18, minHeight: 18 }}>{totalQty}</span>
                </div>
                <span className="font-bold text-sm">View Cart · کارٹ دیکھیں</span>
              </div>
              <span className="font-bold text-base tabular-nums">Rs {total.toLocaleString()}</span>
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Cart sheet */}
      <AnimatePresence>
        {showCart && (
          <>
            <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onClick={() => setShowCart(false)} className="fixed inset-0 bg-black/40 z-40" />
            <motion.div
              initial={{ y: "100%" }} animate={{ y: 0 }} exit={{ y: "100%" }}
              transition={{ type: "spring", damping: 30, stiffness: 300 }}
              className="fixed bottom-0 left-0 right-0 z-50 max-w-md mx-auto bg-card rounded-t-3xl max-h-[85vh] overflow-y-auto"
            >
              <div className="sticky top-0 bg-card px-4 pt-4 pb-3 border-b border-border flex items-center justify-between">
                <h3 className="font-bold text-lg text-foreground">Your Order · آپ کا آرڈر</h3>
                <button onClick={() => setShowCart(false)} className="p-2 rounded-lg bg-secondary"><X size={18} /></button>
              </div>
              <div className="p-4 space-y-3">
                {groupedCart.map(([itemId, lines]) => {
                  const gQty = lines.reduce((s, l) => s + l.qty, 0);
                  const gTotal = lines.reduce((s, l) => s + (Number(l.line_total) || 0), 0);
                  return (
                    <div key={itemId} className="bg-secondary rounded-xl p-3">
                      <div className="flex items-center gap-2.5 mb-2">
                        <div className="w-12 h-12 rounded-lg overflow-hidden shrink-0 bg-muted">
                          {lines[0].item_image_url
                            ? <img src={lines[0].item_image_url} alt="" className="w-full h-full object-cover" />
                            : <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-primary to-primary/70 text-primary-foreground font-bold">{(lines[0].item_name || "?").charAt(0)}</div>}
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="font-semibold text-foreground truncate">{lines[0].item_name}</p>
                          <p className="text-[11px] text-muted-foreground">{gQty} pcs · Rs {lines[0].price} each</p>
                        </div>
                        <span className="font-bold tabular-nums text-foreground">{gTotal.toLocaleString()}</span>
                      </div>
                      <div className="space-y-2">
                        {lines.map((c) => {
                          const idx = cart.indexOf(c);
                          return (
                            <OnlineQuantityRow key={`${c.item_id}-${c.color}`} color={c.color} item={filtered.find((item) => item.id === c.item_id)} qty={c.qty} onChange={(qty) => qty > 0 ? updateLine(idx, qty) : removeLine(idx)} />
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
                <div className="flex items-center justify-between pt-2 border-t border-border">
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-foreground">Total</span>
                    <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${isWholesale ? "bg-accent text-accent-foreground" : "bg-primary/10 text-primary"}`}>
                      {isWholesale ? "Wholesale" : "Retail"}
                    </span>
                  </div>
                  <span className="text-xl font-bold tabular-nums text-primary">Rs {total.toLocaleString()}</span>
                </div>
                {!isWholesale && (
                  <p className="text-[11px] text-muted-foreground text-center">Wholesale prices available on orders above Rs 2,000</p>
                )}
              </div>
              <div className="sticky bottom-0 bg-card p-4 border-t border-border">
                <button onClick={submit} disabled={submitting} className="w-full btn-cta rounded-2xl py-4 font-bold text-base active:scale-[0.98] transition-all disabled:opacity-50">
                  {submitting ? "Submitting…" : `Submit Order · Rs ${total.toLocaleString()}`}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}