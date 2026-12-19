import { useState, useEffect, useMemo, useRef } from "react";
import { Link } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { base44 } from "@/api/base44Client";
import { useToast } from "@/components/ui/use-toast";
import { ArrowRight, Receipt, Send, Plus, Trash2, Loader2, Printer, CheckCircle2, Circle, Calendar } from "lucide-react";
import AddSupplierDialog from "@/components/stock/AddSupplierDialog";
import ConfirmDialog from "@/components/stock/ConfirmDialog";
import AddStockItemSheet from "@/components/stock/AddStockItemSheet";
import { trackEvent } from "@/lib/analytics";
import { useBranch } from "@/lib/branchContext";
import { getColorBg, getContrastTextColor } from "@/lib/colors";
import BranchSwitcher from "@/components/stock/BranchSwitcher";
import BluetoothPrintButton from "@/components/printer/BluetoothPrintButton";
import { purchaseBillReceipt } from "@/lib/printer/receipts";
import { purchaseInvoiceHtml } from "@/lib/printer/purchaseInvoiceHtml";
import { readPurchaseEntries, cachePurchaseEntries, subscribeLocalPurchases, applyServerPurchaseEvent, patchPurchaseEntries, removePurchaseEntries } from "@/lib/purchaseQueue";
import { db } from "@/lib/offlineDb";
import BillCalculator from "@/components/bill/BillCalculator";
import CustomerNameField from "@/components/bill/CustomerNameField";

const dateKey = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const todayKey = () => dateKey(new Date());

const formatDateShort = (key) => {
  if (!key) return "";
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const dayName = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getDay()];
  const monthName = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
  return `${dayName}, ${d} ${monthName}`;
};

export default function BillGenerator() {
  const { toast } = useToast();
  const { selectedBranches } = useBranch();
  const [entries, setEntries] = useState(() => readPurchaseEntries());
  const [suppliers, setSuppliers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selectedDate, setSelectedDate] = useState(todayKey());
  const [selectedSupplier, setSelectedSupplier] = useState("");
  const [showAddSupplier, setShowAddSupplier] = useState(false);
  const [showClearConfirm, setShowClearConfirm] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [manualItems, setManualItems] = useState([]);
  const [priceOverrides, setPriceOverrides] = useState({});
  const [qtyOverrides, setQtyOverrides] = useState({});
  const [printWithColours, setPrintWithColours] = useState(false);
  const [showAddItem, setShowAddItem] = useState(false);
  const [togglingReceived, setTogglingReceived] = useState({});
  const [stockMap, setStockMap] = useState({});
  const [stockItems, setStockItems] = useState([]);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [customerNames, setCustomerNames] = useState([]);
  const savedSignRef = useRef(null);

  // Har generated bill ko History (Orders) mein archive karte hain —
  // same bill dobara print/send hone par duplicate na ho.
  const billSignature = () => [selectedDate, customerName.trim(), customerPhone.trim(), selectedBillItems.map((b) => `${b.key}:${b.qty}:${b.price}`).join("|"), subtotal].join("::");

  const saveInvoiceToHistory = async () => {
    const sig = billSignature();
    if (sig === savedSignRef.current || selectedBillItems.length === 0) return;
    try {
      const supplierName = (suppliers.find((s) => s.id === selectedSupplier) || {}).name || "";
      const order = await db.Order.create({
        customer_name: customerName.trim() || "Bill",
        customer_phone: customerPhone.trim(),
        status: "confirmed",
        source: "owner",
        total: subtotal,
        date: selectedDate,
        note: supplierName ? `Purchase bill — ${supplierName}` : "Purchase bill",
      });
      if (order && order.id) {
        const lines = selectedBillItems.map((b) => ({
          order_id: order.id,
          item_id: b.item_id || "",
          item_name: b.name,
          item_image_url: stockMap[b.item_id]?.image_url || "",
          color: b.color || "",
          qty: b.qty,
          price: b.price,
          line_total: b.total_amount,
        }));
        await db.OrderLineItem.bulkCreate(lines).catch(() => {});
      }
      savedSignRef.current = sig;
      trackEvent("invoice_saved_history");
    } catch (e) {}
  };

  useEffect(() => {
    trackEvent("page_view_bill");
    const refresh = (list) => setEntries(list || readPurchaseEntries());
    const unsubLocal = subscribeLocalPurchases(refresh);
    base44.entities.PurchaseEntry.list("-created_date", 2000).then((data) => { cachePurchaseEntries(data); refresh(); setLoading(false); }).catch(() => setLoading(false));
    db.Supplier.list("-created_date", 100).then(setSuppliers).catch(() => {});
    db.StockItem.list("sort_order", 1000).then((items) => { const list = items || []; setStockItems(list); const map = {}; list.forEach((it) => { map[it.id] = it; }); setStockMap(map); }).catch(() => {});
    Promise.all([db.Customer.list("-created_date", 200).catch(() => []), db.KhataParty.list("sort_order", 300).catch(() => [])])
      .then(([customers, parties]) => {
        const names = [];
        (customers || []).forEach((c) => { if (c.name) names.push(c.name); });
        (parties || []).forEach((p) => { if (p.type === "customer" && p.name) names.push(p.name); });
        setCustomerNames(Array.from(new Set(names)));
      })
      .catch(() => {});
    const unsub = base44.entities.PurchaseEntry.subscribe((event) => { applyServerPurchaseEvent(event); refresh(); });
    return () => { unsubLocal(); unsub(); };
  }, []);

  // All mode shows every purchase; single-branch mode shows that branch's
  // purchases (including legacy ones with no branch_id, attributed via the item's branch).
  const branchEntries = useMemo(() => {
    if (selectedBranches.length === 0) return entries;
    return entries.filter((e) => {
      if (selectedBranches.includes(e.branch_id)) return true;
      if (!e.branch_id && e.item_id) {
        const stock = stockMap[e.item_id];
        return stock && selectedBranches.includes(stock.branch_id);
      }
      return false;
    });
  }, [entries, selectedBranches, stockMap]);

  // Unique dates that have purchases (most recent first), always include today
  const dates = useMemo(() => {
    const set = new Set(branchEntries.map((e) => dateKey(e.created_date)));
    set.add(todayKey());
    return Array.from(set).sort((a, b) => b.localeCompare(a));
  }, [branchEntries]);

  const filtered = useMemo(() => branchEntries.filter((e) => dateKey(e.created_date) === selectedDate), [branchEntries, selectedDate]);

  const billItems = useMemo(() => {
    const map = new Map();
    filtered.forEach((e) => {
      const key = printWithColours ? `${e.item_id || e.item_name}__${e.color || ""}` : (e.item_id || e.item_name);
      const displayName = printWithColours ? `${e.item_name}${e.color ? ` — ${e.color}` : ""}` : e.item_name;
      const cur = map.get(key);
      const qty = Number(e.qty) || 0;
      const amt = Number(e.total_amount) || 0;
      const received = !!(e.received);
      if (cur) { cur.qty += qty; cur.total_amount += amt; cur.entryIds.push(e.id); cur.received = cur.received && received; }
      else map.set(key, { key, name: displayName, qty, price: Number(e.price) || 0, total_amount: amt, entryIds: [e.id], received, item_id: e.item_id || "", color: e.color || "" });
    });
    return Array.from(map.values());
  }, [filtered, printWithColours]);

  const allBillItems = useMemo(() => {
    const overridden = billItems.map((b) => {
      const qty = qtyOverrides[b.key] ?? b.qty;
      const price = priceOverrides[b.key] ?? b.price;
      return { ...b, qty, price, total_amount: qty * price };
    });
    const manual = manualItems.map((m) => ({ ...m, price: priceOverrides[m.key] ?? m.price, total_amount: m.qty * (priceOverrides[m.key] ?? m.price) }));
    return [...overridden, ...manual];
  }, [billItems, manualItems, priceOverrides, qtyOverrides]);

  const [excludedKeys, setExcludedKeys] = useState(new Set());
  const selectedBillItems = useMemo(() => allBillItems.filter((b) => !excludedKeys.has(b.key)), [allBillItems, excludedKeys]);
  const allSelected = selectedBillItems.length === allBillItems.length;
  const toggleItem = (key) => setExcludedKeys((prev) => { const n = new Set(prev); if (n.has(key)) n.delete(key); else n.add(key); return n; });
  const toggleAll = () => setExcludedKeys(allSelected ? new Set(allBillItems.map((b) => b.key)) : new Set());

  const getColorFill = (itemId, color) => {
    const stock = stockMap[itemId];
    const bg = stock?.color_bg_colors?.[color] || getColorBg(color) || "#ffffff";
    const txt = stock?.color_text_colors?.[color] || getContrastTextColor(bg);
    return { bg, txt };
  };

  const subtotal = selectedBillItems.reduce((s, e) => s + e.total_amount, 0);
  const totalQty = selectedBillItems.reduce((s, e) => s + e.qty, 0);
  const receivedCount = billItems.filter((b) => b.received).length;

  const toggleReceived = async (item) => {
    if (!item.entryIds || item.entryIds.length === 0) return;
    const nextVal = !item.received;
    setTogglingReceived((prev) => ({ ...prev, [item.key]: true }));
    await patchPurchaseEntries(item.entryIds, { received: nextVal });
    setTogglingReceived((prev) => { const n = { ...prev }; delete n[item.key]; return n; });
  };

  const billText = useMemo(() => {
    const cust = customerName.trim();
    const phone = customerPhone.trim();
    let msg = `*Purchase Bill*\nDate: ${formatDateShort(selectedDate)}\n${cust || phone ? `Customer: ${cust}${phone ? ` (${phone})` : ""}\n` : ""}\n`;
    selectedBillItems.forEach((e, i) => {
      msg += `${i + 1}. ${e.name} — Qty: ${e.qty} · Price: ${e.price} · Total: ${e.total_amount}\n`;
    });
    msg += `\n*Subtotal: Rs ${subtotal.toLocaleString()}*`;
    return msg;
  }, [selectedBillItems, subtotal, selectedDate, customerName, customerPhone]);

  const handleSend = () => {
    if (!selectedSupplier) { toast({ title: "Select a supplier", variant: "destructive" }); return; }
    const s = suppliers.find((x) => x.id === selectedSupplier);
    if (!s) return;
    const num = (s.whatsapp_number || "").replace(/[^0-9]/g, "");
    if (!num) { toast({ title: "Invalid WhatsApp number", variant: "destructive" }); return; }
    trackEvent("bill_send_whatsapp");
    saveInvoiceToHistory();
    window.open(`https://wa.me/${num}?text=${encodeURIComponent(billText)}`, "_blank");
  };

  const handlePrint = () => {
    trackEvent("bill_print");
    saveInvoiceToHistory();
    const cust = customerName.trim();
    const phone = customerPhone.trim();
    const custLine = [cust, phone].filter(Boolean).join(" · ");
    const dateStr = formatDateShort(selectedDate);
    const invNo = "INV-" + selectedDate.replace(/-/g, "");
    const items = selectedBillItems.map((e) => {
      const fill = printWithColours && e.color ? getColorFill(e.item_id, e.color) : null;
      return { name: e.name, qty: e.qty, price: e.price, total: e.total_amount, fill };
    });
    const html = purchaseInvoiceHtml({
      invNo,
      dateStr,
      customerLine: custLine,
      itemCount: selectedBillItems.length,
      totalQty,
      subtotal,
      items,
    });
    const w = window.open("", "_blank");
    if (!w) { toast({ title: "Allow pop-ups to print", variant: "destructive" }); return; }
    w.document.write(html);
    w.document.close();
    w.focus();
    setTimeout(() => w.print(), 300);
  };

  const handleCalcAddLine = ({ item, name, qty, price }) => {
    const label = (item?.name || name || "").trim();
    const existing = manualItems.find((m) => (item ? m.itemId === item.id : !m.itemId && (m.name || "").trim().toLowerCase() === label.toLowerCase()));
    if (existing) {
      setManualItems((prev) => prev.map((m) => (m.key === existing.key ? { ...m, qty: (m.qty || 0) + qty, total_amount: ((m.qty || 0) + qty) * price } : m)));
      toast({ title: `${label} ki qty barh gayi`, duration: 1500 });
      return;
    }
    setManualItems((prev) => [...prev, {
      key: `manual_${item?.id || "custom"}_${Date.now()}`,
      name: label,
      qty,
      price,
      total_amount: qty * price,
      itemId: item?.id,
      manual: true,
    }]);
    toast({ title: `${label} added to bill`, duration: 1500 });
  };

  const handleClear = async () => {
    setClearing(true);
    try {
      const ids = filtered.map((e) => e.id);
      await removePurchaseEntries(ids);
      toast({ title: "Purchases cleared", duration: 1500 });
    } catch {}
    setClearing(false);
  };

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 min-w-0">
        <BackButton className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 shrink-0" />
        <h2 className="text-xl font-bold font-heading text-slate-900 truncate">Generate Bill</h2>
        <div className="ml-auto shrink-0"><BranchSwitcher compact /></div>
      </div>

      <CustomerNameField value={customerName} onChange={setCustomerName} phone={customerPhone} onPhoneChange={setCustomerPhone} suggestions={customerNames} />

      {/* Date selector */}
      <div className="mb-3">
        <div className="flex items-center gap-2 mb-2">
          <Calendar size={15} className="text-slate-400" />
          <span className="text-xs font-semibold text-slate-500">Select date · تاریخ منتخب کریں</span>
          <label className="ml-auto flex items-center gap-1 text-xs text-slate-500 cursor-pointer">
            <input type="date" value={selectedDate} max={todayKey()} onChange={(e) => { if (e.target.value) setSelectedDate(e.target.value); }} className="text-xs border border-slate-200 rounded-lg px-2 py-1 focus:outline-none focus:border-slate-900" />
          </label>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          {dates.map((d) => {
            const count = branchEntries.filter((e) => dateKey(e.created_date) === d).length;
            const isToday = d === todayKey();
            return (
              <button key={d} onClick={() => setSelectedDate(d)} className={`shrink-0 rounded-xl px-3.5 py-2 text-left transition-colors ${selectedDate === d ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>
                <div className="text-xs font-bold">{formatDateShort(d)}</div>
                <div className={`text-[10px] ${selectedDate === d ? "text-slate-300" : "text-slate-400"}`}>{isToday ? "Today" : `${count} items`}</div>
              </button>
            );
          })}
        </div>
      </div>

      <button onClick={() => setShowAddItem(true)} className="w-full flex items-center justify-center gap-2 bg-white border-2 border-slate-200 text-slate-900 rounded-xl py-3 font-bold text-sm active:scale-[0.98] transition-all mb-4">
        <Plus size={16} /> Add Item from Stock
      </button>

      {allBillItems.length === 0 ? (
        <div className="text-center py-16 px-4">
          <Receipt size={48} className="text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 mb-1">No purchases for {formatDateShort(selectedDate)}</p>
          <p className="text-sm text-slate-400">Mark colors as purchased (clear them) on item pages — they appear here for billing.</p>
        </div>
      ) : (
        <>
          {receivedCount > 0 && (
            <div className="flex items-center gap-2 bg-emerald-50 border border-emerald-200 rounded-xl px-3 py-2 mb-3 text-xs text-emerald-700 font-medium">
              <CheckCircle2 size={14} /> {receivedCount} of {billItems.length} items received at shop · دکان میں آ گیا
            </div>
          )}

          <div className="flex items-center gap-2 mb-3">
            <span className="text-xs font-semibold text-slate-500">Print:</span>
            <button onClick={() => setPrintWithColours(false)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${!printWithColours ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>Without colours</button>
            <button onClick={() => setPrintWithColours(true)} className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${printWithColours ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>With colours</button>
          </div>
          <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden mb-4">
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50">
                    <th className="p-2.5 w-10"><input type="checkbox" checked={allSelected} onChange={toggleAll} className="w-4 h-4 cursor-pointer accent-slate-900" /></th>
                    <th className="text-left p-2.5 font-medium text-xs text-slate-600">Item</th>
                    <th className="text-center p-2.5 font-medium text-xs text-slate-600" title="Received at shop">Recv</th>
                    <th className="text-center p-2.5 font-medium text-xs text-slate-600">Qty</th>
                    <th className="text-center p-2.5 font-medium text-xs text-slate-600">Price</th>
                    <th className="text-center p-2.5 font-medium text-xs text-slate-600">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {allBillItems.map((e) => {
                    const checked = !excludedKeys.has(e.key);
                    const isReceived = !!e.received;
                    const busy = !!togglingReceived[e.key];
                    const fill = printWithColours && e.color ? getColorFill(e.item_id, e.color) : null;
                    return (
                    <tr key={e.key} className={`border-b border-slate-100 ${checked ? "" : "opacity-40"} ${isReceived ? "bg-emerald-50/40" : ""}`}>
                      <td className="p-2.5"><input type="checkbox" checked={checked} onChange={() => toggleItem(e.key)} className="w-4 h-4 cursor-pointer accent-slate-900" /></td>
                      <td className={`p-2.5 font-medium ${fill ? "" : "text-slate-900"}`} style={fill ? { backgroundColor: fill.bg, color: fill.txt } : undefined}>
                        <div className="flex items-center gap-1.5">
                          <span className={`truncate ${isReceived ? "line-through opacity-60" : ""}`}>{e.name}</span>
                          {e.manual && <button onClick={() => setManualItems((prev) => prev.filter((m) => m.key !== e.key))} className="text-red-400 hover:text-red-600 shrink-0"><Trash2 size={13} /></button>}
                        </div>
                      </td>
                      <td className="p-2 text-center">
                        {e.entryIds && e.entryIds.length > 0 ? (
                          <button onClick={() => toggleReceived(e)} disabled={busy} className={`inline-flex items-center justify-center transition-colors ${isReceived ? "text-emerald-600" : "text-slate-300 hover:text-slate-500"} ${busy ? "opacity-50" : ""}`} title={isReceived ? "Received — tap to unmark" : "Mark as received at shop"}>
                            {isReceived ? <CheckCircle2 size={18} /> : <Circle size={18} />}
                          </button>
                        ) : (
                          <span className="text-slate-200">—</span>
                        )}
                      </td>
                      <td className="p-2 text-center">
                        {e.manual ? (
                          <input type="number" min="1" value={e.qty} onChange={(ev) => setManualItems((prev) => prev.map((m) => m.key === e.key ? { ...m, qty: Number(ev.target.value) || 1 } : m))} className="w-14 text-center text-sm tabular-nums border border-slate-200 rounded-lg px-1 py-1 focus:outline-none focus:border-slate-900" />
                        ) : (
                          <input type="number" min="0" value={e.qty} onChange={(ev) => setQtyOverrides((prev) => ({ ...prev, [e.key]: Number(ev.target.value) || 0 }))} className="w-14 text-center text-sm tabular-nums border border-slate-200 rounded-lg px-1 py-1 focus:outline-none focus:border-slate-900" />
                        )}
                      </td>
                      <td className="p-2 text-center">
                        <input type="number" min="0" value={e.price} onChange={(ev) => setPriceOverrides((prev) => ({ ...prev, [e.key]: Number(ev.target.value) || 0 }))} className="w-20 text-center text-sm tabular-nums border border-slate-200 rounded-lg px-1 py-1 focus:outline-none focus:border-slate-900" />
                      </td>
                      <td className="p-2 text-center tabular-nums font-medium text-slate-900">{e.total_amount.toLocaleString()}</td>
                    </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold">
                    <td className="p-2.5"></td>
                    <td className="p-2.5 text-slate-900">Subtotal ({selectedBillItems.length} of {allBillItems.length} · {totalQty} qty)</td>
                    <td></td>
                    <td colSpan={1}></td>
                    <td className="p-2.5 text-center tabular-nums text-slate-900">Rs {subtotal.toLocaleString()}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <button onClick={handlePrint} className="w-full flex items-center justify-center gap-2 bg-white border-2 border-slate-200 text-slate-900 rounded-xl py-3 font-bold text-sm active:scale-[0.98] transition-all mb-4">
            <Printer size={16} /> Print Bill — {formatDateShort(selectedDate)}
          </button>
          <BluetoothPrintButton
            className="w-full mb-4"
            label="Bluetooth se direct print"
            spec={purchaseBillReceipt({
              items: selectedBillItems,
              subtotal,
              totalQty,
              dateLabel: formatDateShort(selectedDate),
              supplierName: (suppliers.find((s) => s.id === selectedSupplier) || {}).name || "",
              customerName: customerName.trim(),
              customerPhone: customerPhone.trim(),
            })}
          />

          <div className="bg-white rounded-2xl border border-slate-200 p-4 mb-4">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-sm font-bold text-slate-700">Send to supplier</h3>
              <button onClick={() => setShowAddSupplier(true)} className="flex items-center gap-1 text-xs text-slate-600 bg-slate-100 rounded-lg px-2 py-1"><Plus size={12} /> Add</button>
            </div>
            {suppliers.length === 0 ? (
              <p className="text-xs text-slate-400">No suppliers added yet. Tap "Add" to enter a supplier's name and WhatsApp number.</p>
            ) : (
              <div className="flex flex-col gap-1.5">
                {suppliers.map((s) => (
                  <label key={s.id} className={`flex items-center gap-2 rounded-lg border-2 px-3 py-2 cursor-pointer transition-colors ${selectedSupplier === s.id ? "border-slate-900 bg-slate-50" : "border-slate-200"}`}>
                    <input type="radio" checked={selectedSupplier === s.id} onChange={() => setSelectedSupplier(s.id)} />
                    <div className="flex-1">
                      <p className="text-sm font-medium text-slate-900">{s.name}</p>
                      <p className="text-xs text-slate-400" dir="ltr">{s.whatsapp_number}</p>
                    </div>
                  </label>
                ))}
              </div>
            )}
            {suppliers.length > 0 && (
              <button onClick={handleSend} className="mt-3 w-full flex items-center justify-center gap-2 bg-emerald-500 text-white rounded-xl py-3 font-bold text-sm active:scale-[0.98] transition-all">
                <Send size={16} /> Send via WhatsApp
              </button>
            )}
          </div>

          <button onClick={() => setShowClearConfirm(true)} disabled={clearing} className="w-full flex items-center justify-center gap-2 text-red-600 bg-white border border-red-200 rounded-xl py-2.5 text-sm font-medium active:scale-[0.98] transition-all disabled:opacity-50">
            {clearing ? <Loader2 size={16} className="animate-spin" /> : <Trash2 size={16} />} Clear {formatDateShort(selectedDate)} purchases
          </button>
        </>
      )}

      <BillCalculator stockItems={stockItems} onAddLine={handleCalcAddLine} billTotal={subtotal} billCount={selectedBillItems.length} customerName={customerName} customerPhone={customerPhone} onSetCustomer={setCustomerName} onSetPhone={setCustomerPhone} />

      <AddSupplierDialog open={showAddSupplier} onOpenChange={setShowAddSupplier} onCreated={(s) => setSuppliers((prev) => [s, ...prev])} />
      <ConfirmDialog open={showClearConfirm} onOpenChange={setShowClearConfirm} title="Clear purchases" message={`Delete all ${filtered.length} purchase entries for ${formatDateShort(selectedDate)}? This cannot be undone.`} confirmLabel="Clear" onConfirm={handleClear} />
      <AddStockItemSheet open={showAddItem} onOpenChange={setShowAddItem} onAdd={(item) => setManualItems((prev) => [...prev, item])} />
    </div>
  );
}