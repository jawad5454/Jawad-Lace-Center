import { useState, useEffect, useMemo } from "react";
import { useNavigate, Link } from "react-router-dom";
import { db } from "@/lib/offlineDb";
import { Search, ScanLine, ShoppingBag, X, Store, Printer, ArrowRight } from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import { useToast } from "@/components/ui/use-toast";
import { todayISO, customerPrices } from "@/lib/orderHelpers";
import OnlineProductCard from "@/components/orders/OnlineProductCard";
import OnlineQuantityRow from "@/components/orders/OnlineQuantityRow";
import BarcodeScanner from "@/components/barcode/BarcodeScanner";
import { lookupByBarcode } from "@/lib/barcodeHelpers";
import BottomSheetSelect from "@/components/ui/BottomSheetSelect";
import InvoicePrintDialog from "@/components/orders/InvoicePrintDialog";
import { trackEvent } from "@/lib/analytics";

const WHOLESALE_THRESHOLD = 2000;

export default function CreateOrder() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [parties, setParties] = useState([]);
  const [stock, setStock] = useState([]);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState("party");
  const [partyId, setPartyId] = useState("");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [query, setQuery] = useState("");
  const [cat, setCat] = useState("ALL");
  const [cart, setCart] = useState([]);
  const [saving, setSaving] = useState(false);
  const [showScan, setShowScan] = useState(false);
  const [showCart, setShowCart] = useState(false);
  const [showInvoice, setShowInvoice] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const [p, s] = await Promise.all([
          db.KhataParty.list("-created_date", 500),
          db.StockItem.list("sort_order", 500),
        ]);
        setParties(p.filter((x) => x.type === "customer"));
        setStock(s);
      } catch {}
      setLoading(false);
    })();
  }, []);

  const categories = useMemo(() => {
    const set = new Set(["ALL"]);
    stock.forEach((s) => { if (s.category) set.add(s.category); });
    return Array.from(set);
  }, [stock]);

  const filteredStock = useMemo(() => {
    let list = stock.filter((s) => !s.master_item_id);
    if (cat !== "ALL") list = list.filter((s) => (s.category || "").toUpperCase() === cat);
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter((s) => (s.name || "").toLowerCase().includes(q) || (s.category || "").toLowerCase().includes(q));
    }
    return list;
  }, [stock, query, cat]);

  const retailTotal = useMemo(() => cart.reduce((s, c) => s + (Number(c.retail) || 0) * (Number(c.qty) || 0), 0), [cart]);
  const isWholesale = retailTotal >= WHOLESALE_THRESHOLD;
  const priceType = isWholesale ? "wholesale" : "retail";

  useEffect(() => {
    setCart((prev) => prev.map((c) => {
      const p = isWholesale ? (Number(c.wholesale) || 0) : (Number(c.retail) || 0);
      return { ...c, price: p, line_total: p * (Number(c.qty) || 0) };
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

  const handleScanCode = async (code) => {
    setShowScan(false);
    const res = await lookupByBarcode(code);
    if (!res) { toast({ title: "No item matches this barcode", variant: "destructive" }); return; }
    const item = res.item;
    const color = res.color || "";
    const existing = cart.find((c) => c.item_id === item.id && c.color === color);
    setColorQuantity(item, color, (existing?.qty || 0) + 1);
    toast({ title: `Added ${item.name}`, duration: 1000 });
  };

  const groupedCart = useMemo(() => {
    const map = new Map();
    cart.forEach((c) => {
      if (!map.has(c.item_id)) map.set(c.item_id, []);
      map.get(c.item_id).push(c);
    });
    return Array.from(map.entries());
  }, [cart]);

  const customerName = mode === "party" ? (parties.find((p) => p.id === partyId)?.name || "") : name.trim();
  const customerPhone = mode === "party" ? (parties.find((p) => p.id === partyId)?.phone || "") : phone.replace(/[^0-9]/g, "");

  const save = async () => {
    if (!customerName) { toast({ title: "Select or enter a customer", variant: "destructive" }); return; }
    if (cart.length === 0) { toast({ title: "Add at least one item", variant: "destructive" }); return; }
    setSaving(true);
    try {
      const order = await db.Order.create({
        customer_name: customerName,
        customer_phone: customerPhone,
        party_id: mode === "party" ? partyId : "",
        status: "pending", source: "owner", total, date: todayISO(), payment_status: "unpaid",
      });
      await db.OrderLineItem.bulkCreate(cart.map((c) => ({ ...c, order_id: order.id })));
      trackEvent("create_order_owner");
      toast({ title: "Order created", duration: 1200 });
      navigate(`/orders/${order.id}`);
    } catch (e) { toast({ title: "Could not create order", variant: "destructive" }); }
    setSaving(false);
  };

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-border border-t-primary rounded-full animate-spin" /></div>);

  return (
    <div className="pb-28">
      <div className="flex items-center gap-2 mb-4">
        <Link to="/orders" className="p-2 rounded-lg bg-secondary text-muted-foreground active:opacity-80"><ArrowRight size={18} /></Link>
        <h2 className="text-xl font-bold font-heading text-foreground">New Order · نیا آرڈر</h2>
      </div>

      {/* Customer selection card */}
      <div className="bg-card rounded-2xl border border-border p-4 mb-3 shadow-card">
        <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5 mb-3"><Store size={14} className="text-primary" /> Customer · گاہک</h3>
        <div className="flex gap-1 mb-3">
          <button onClick={() => setMode("party")} className={`flex-1 rounded-lg py-2 text-sm font-medium ${mode === "party" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>Select Party</button>
          <button onClick={() => setMode("walkin")} className={`flex-1 rounded-lg py-2 text-sm font-medium ${mode === "walkin" ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"}`}>Walk-in</button>
        </div>
        {mode === "party" ? (
          <BottomSheetSelect
            value={partyId}
            onChange={setPartyId}
            label="Select customer"
            placeholder="— Select customer —"
            options={[{ value: "", label: "— Select customer —" }, ...parties.map((p) => ({ value: p.id, label: p.name }))]}
          />
        ) : (
          <div className="space-y-2">
            <input value={name} onChange={(e) => setName(e.target.value)} placeholder="Customer name" className="w-full bg-secondary border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-primary" />
            <input value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone (optional)" inputMode="tel" dir="ltr" className="w-full bg-secondary border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-primary" />
          </div>
        )}
      </div>

      {/* Search + Scan */}
      <div className="flex gap-2 mb-3">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input value={query} onChange={(e) => setQuery(e.target.value)} data-role="name-search" placeholder="Search items…" className="w-full pl-9 bg-card border border-border rounded-xl px-3 py-2.5 text-sm focus:outline-none focus:border-primary shadow-card" />
        </div>
        <button onClick={() => setShowScan(true)} className="flex items-center gap-1.5 bg-secondary border border-border text-muted-foreground rounded-xl px-3 text-sm font-medium active:scale-95 transition-transform"><ScanLine size={16} /> Scan</button>
      </div>

      {/* Category tabs */}
      <div className="flex gap-1.5 mb-3 overflow-x-auto pb-1 no-scrollbar">
        {categories.map((c) => (
          <button key={c} onClick={() => setCat(c)} className={`shrink-0 px-4 py-2 rounded-full text-xs font-semibold transition-all ${cat === c ? "bg-primary text-primary-foreground shadow-soft" : "bg-card border border-border text-muted-foreground"}`}>
            {c === "ALL" ? "All · تمام" : c}
          </button>
        ))}
      </div>

      {/* Price type indicator */}
      <div className={`flex items-center justify-center gap-2 rounded-xl py-2 mb-3 text-xs font-bold ${isWholesale ? "bg-accent text-accent-foreground" : "bg-primary/10 text-primary"}`}>
        {isWholesale ? "تھوک قیمت · Wholesale Prices" : "پرچون قیمت · Retail Prices"}
      </div>

      {/* Product grid — same cards as Online Order */}
      {filteredStock.length === 0 ? (
        <div className="text-center text-muted-foreground text-sm py-10">No items found.</div>
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 items-start">
          {filteredStock.map((item) => (
            <OnlineProductCard key={item.id} item={item} priceType={priceType} lines={cart.filter((c) => c.item_id === item.id)} onQuantityChange={setColorQuantity} />
          ))}
        </div>
      )}

      {/* Floating cart bar */}
      <AnimatePresence>
        {cart.length > 0 && (
          <motion.div
            initial={{ y: 100, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-0 left-0 right-0 z-30 max-w-md mx-auto pb-[env(safe-area-inset-bottom)]"
          >
            <button onClick={() => setShowCart(true)} className="w-[calc(100%-1.5rem)] mx-3 my-3 flex items-center justify-between gap-3 bg-primary text-primary-foreground rounded-2xl px-4 py-3.5 shadow-premium">
              <div className="flex items-center gap-2">
                <div className="relative">
                  <ShoppingBag size={20} />
                  <span className="absolute -top-2 -right-2 bg-white text-primary text-[10px] font-bold rounded-full flex items-center justify-center" style={{ minWidth: 18, minHeight: 18 }}>{totalQty}</span>
                </div>
                <span className="font-bold text-sm">View Cart · کارٹ</span>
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
                <h3 className="font-bold text-lg text-foreground">Order Items · آرڈر</h3>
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
                            <OnlineQuantityRow key={`${c.item_id}-${c.color}`} color={c.color} item={filteredStock.find((item) => item.id === c.item_id)} qty={c.qty} onChange={(qty) => qty > 0 ? updateLine(idx, qty) : removeLine(idx)} />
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
              </div>
              <div className="sticky bottom-0 bg-card p-4 border-t border-border space-y-2">
                <button onClick={() => setShowInvoice(true)} className="w-full flex items-center justify-center gap-2 bg-card border-2 border-primary text-primary rounded-2xl py-2.5 font-bold text-sm active:scale-[0.98] transition-all">
                  <Printer size={16} /> Print Invoice
                </button>
                <button onClick={save} disabled={saving} className="w-full btn-cta rounded-2xl py-4 font-bold text-base active:scale-[0.98] transition-all disabled:opacity-50">
                  {saving ? "Saving…" : `Place Order · Rs ${total.toLocaleString()}`}
                </button>
              </div>
            </motion.div>
          </>
        )}
      </AnimatePresence>

      <BarcodeScanner open={showScan} onClose={() => setShowScan(false)} onScan={handleScanCode} />
      <InvoicePrintDialog
        open={showInvoice}
        onOpenChange={setShowInvoice}
        order={{ customer_name: customerName, customer_phone: customerPhone, date: todayISO(), id: "" }}
        lines={cart}
        total={total}
      />
    </div>
  );
}