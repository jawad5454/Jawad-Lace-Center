import { useState, useEffect, useMemo, useCallback } from "react";
import { useParams, Link } from "react-router-dom";
import { db } from "@/lib/offlineDb";
import { useToast } from "@/components/ui/use-toast";
import { ArrowRight, Receipt, Send, Plus, Trash2, Printer, Calendar, RotateCcw } from "lucide-react";
import AddStockItemSheet from "@/components/stock/AddStockItemSheet";
import { useBranch } from "@/lib/branchContext";
import { getColorBg, getContrastTextColor } from "@/lib/colors";
import BranchSwitcher from "@/components/stock/BranchSwitcher";
import BluetoothPrintButton from "@/components/printer/BluetoothPrintButton";
import { orderBillReceipt } from "@/lib/printer/receipts";

const dateKey = (d) => {
  if (!d) return "";
  const dt = new Date(d);
  const y = dt.getFullYear();
  const m = String(dt.getMonth() + 1).padStart(2, "0");
  const day = String(dt.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
};

const formatDateShort = (key) => {
  if (!key) return "";
  const [y, m, d] = key.split("-").map(Number);
  const dt = new Date(y, m - 1, d);
  const dayName = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"][dt.getDay()];
  const monthName = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"][m - 1];
  return `${dayName}, ${d} ${monthName}`;
};

// Order Detail — mirrors the Generate Bill page design: date card, Add Item from Stock,
// Without/With colours print toggle, color-filled item table with editable qty/price,
// subtotal, Print Bill, and Send to customer via WhatsApp.
export default function OrderDetail() {
  const { id } = useParams();
  const { toast } = useToast();
  const { selectedBranches } = useBranch();
  const [order, setOrder] = useState(null);
  const [lines, setLines] = useState([]);
  const [stockMap, setStockMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [printWithColours, setPrintWithColours] = useState(false);
  const [showAddItem, setShowAddItem] = useState(false);
  const [priceOverrides, setPriceOverrides] = useState({});
  const [qtyOverrides, setQtyOverrides] = useState({});
  const [excludedKeys, setExcludedKeys] = useState(new Set());

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [o, li, stock] = await Promise.all([
        db.Order.get(id),
        db.OrderLineItem.filter({ order_id: id }, "-created_date", 200),
        db.StockItem.list("sort_order", 1000),
      ]);
      setOrder(o); setLines(li);
      const map = {};
      stock.forEach((it) => { map[it.id] = it; });
      setStockMap(map);
    } catch { toast({ title: "Order not found", variant: "destructive" }); }
    setLoading(false);
  }, [id, toast]);

  useEffect(() => { load(); }, [load]);

  // Group line items — per-color when "With colours", by item otherwise
  const billItems = useMemo(() => {
    // Price depends on the item, not the colour — one price per item across all colours.
    const itemPrice = new Map();
    lines.forEach((l) => {
      const ik = l.item_id || l.item_name;
      if (!itemPrice.has(ik)) itemPrice.set(ik, Number(l.price) || 0);
    });
    const map = new Map();
    lines.forEach((l) => {
      const ik = l.item_id || l.item_name;
      const key = printWithColours ? `${ik}__${l.color || ""}` : ik;
      const displayName = printWithColours ? `${l.item_name}${l.color ? ` — ${l.color}` : ""}` : l.item_name;
      const price = itemPrice.get(ik) || 0;
      const qty = Number(l.qty) || 0;
      const cur = map.get(key);
      if (cur) { cur.qty += qty; cur.total += qty * price; cur.lineIds.push(l.id); }
      else map.set(key, { key, name: displayName, qty, price, total: qty * price, lineIds: [l.id], item_id: l.item_id || "", color: l.color || "" });
    });
    return Array.from(map.values());
  }, [lines, printWithColours]);

  const allBillItems = useMemo(() => billItems.map((b) => {
    const qty = qtyOverrides[b.key] ?? b.qty;
    const price = priceOverrides[b.key] ?? b.price;
    return { ...b, qty, price, total: qty * price };
  }), [billItems, priceOverrides, qtyOverrides]);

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

  const subtotal = selectedBillItems.reduce((s, e) => s + e.total, 0);
  const totalQty = selectedBillItems.reduce((s, e) => s + e.qty, 0);

  const orderDateKey = order ? dateKey(order.date) : "";
  const isToday = orderDateKey === dateKey(new Date());

  const handleAddItem = async (item) => {
    try {
      const price = Number(item.price) || 0;
      const created = await db.OrderLineItem.create({
        order_id: id,
        item_id: item.itemId || "",
        item_name: item.name,
        color: "",
        qty: 1,
        price,
        line_total: price,
      });
      setLines((prev) => [created, ...prev]);
      toast({ title: "Item added", duration: 1200 });
    } catch { toast({ title: "Could not add item", variant: "destructive" }); }
  };

  const handleRemoveLine = async (b) => {
    try {
      await db.OrderLineItem.deleteMany({ id: { $in: b.lineIds } });
      setLines((prev) => prev.filter((l) => !b.lineIds.includes(l.id)));
      toast({ title: "Item removed", duration: 1200 });
    } catch { toast({ title: "Could not remove", variant: "destructive" }); }
  };

  const billText = useMemo(() => {
    let msg = `*Jawad Lace Center*\nOrder: ${order?.customer_name || "Walk-in"}\nDate: ${formatDateShort(orderDateKey)}\n\n`;
    selectedBillItems.forEach((e, i) => { msg += `${i + 1}. ${e.name} — Qty: ${e.qty} · Price: ${e.price} · Total: ${e.total}\n`; });
    msg += `\n*Subtotal: Rs ${subtotal.toLocaleString()}*`;
    return msg;
  }, [selectedBillItems, subtotal, orderDateKey, order]);

  const handleSendCustomer = () => {
    const num = (order?.customer_phone || "").replace(/[^0-9]/g, "");
    const url = num ? `https://wa.me/${num}?text=${encodeURIComponent(billText)}` : `https://wa.me/?text=${encodeURIComponent(billText)}`;
    window.open(url, "_blank");
  };

  const handlePrint = () => {
    const dateStr = formatDateShort(orderDateKey);
    const rows = selectedBillItems.map((e, i) => {
      const fill = printWithColours && e.color ? getColorFill(e.item_id, e.color) : null;
      const nameCell = fill ? `<td class="left" style="background-color:${fill.bg};color:${fill.txt};font-weight:bold;">${e.name}</td>` : `<td class="left">${e.name}</td>`;
      return `<tr><td>${i + 1}</td>${nameCell}<td>${e.qty}</td><td>${e.price}</td><td>${e.total.toLocaleString()}</td></tr>`;
    }).join("");
    const html = `<html dir="ltr"><head><title>Order Bill</title><style>
*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}
body{font-family:Tahoma,Arial,sans-serif;margin:0;color:#1e293b;}
.invoice{max-width:720px;margin:0 auto;padding:32px;}
.header{display:flex;justify-content:space-between;align-items:flex-start;border-bottom:3px solid #0f172a;padding-bottom:16px;margin-bottom:20px;}
.shop{font-size:22px;font-weight:800;color:#0f172a;}
.shop-sub{font-size:12px;color:#64748b;margin-top:2px;}
.contact{font-size:11px;color:#64748b;margin-top:6px;line-height:1.6;}
.inv-title{text-align:right;font-size:13px;color:#64748b;}
.inv-no{font-size:20px;font-weight:700;color:#0f172a;}
.meta{display:flex;justify-content:space-between;margin-bottom:16px;font-size:13px;color:#475569;padding:10px 14px;background:#f8fafc;border-radius:8px;}
table{width:100%;border-collapse:collapse;margin-top:8px;}
th{background:#0f172a!important;color:#fff!important;padding:10px;font-size:11px;text-transform:uppercase;letter-spacing:.5px;}
td{padding:10px;border-bottom:1px solid #e2e8f0;font-size:14px;text-align:center;}
td.left{text-align:left;font-weight:600;}
tr:nth-child(even) td{background:#f8fafc;}
.subtotal{display:flex;justify-content:flex-end;margin-top:18px;}
.subtotal-box{background:#0f172a;color:#fff;padding:14px 28px;border-radius:10px;text-align:right;}
.subtotal-box .label{font-size:11px;opacity:.7;letter-spacing:1px;}
.subtotal-box .amount{font-size:26px;font-weight:800;margin-top:2px;}
.footer{margin-top:34px;text-align:center;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:14px;}
@media print{.invoice{padding:0;}}
</style></head><body><div class="invoice">
<div class="header"><div><div class="shop">Jawad Lace Center</div><div class="shop-sub">Order Bill</div><div class="contact">Proprietor: JAWAD AHMAD · 03041919561<br>Sale Man: HAMAD AHMAD · 03265332643</div></div>
<div class="inv-title"><div class="inv-no">ORDER</div><div>Date: ${dateStr}</div></div></div>
<div class="meta"><div>Customer: ${order?.customer_name || "Walk-in"}</div><div>${order?.customer_phone || ""}</div></div>
<table><thead><tr><th>#</th><th style="text-align:left">Item</th><th>Qty</th><th>Price</th><th>Total</th></tr></thead><tbody>${rows}</tbody></table>
<div class="subtotal"><div class="subtotal-box"><div class="label">SUBTOTAL</div><div class="amount">Rs ${subtotal.toLocaleString()}</div></div></div>
<div class="footer">Thank you for your business — Jawad Lace Center</div>
</div></body></html>`;
    const w = window.open("", "_blank");
    if (!w) { toast({ title: "Allow pop-ups to print", variant: "destructive" }); return; }
    w.document.write(html); w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
  };

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);
  if (!order) return <p className="text-center text-slate-400 py-20">Order not found.</p>;

  return (
    <div>
      <div className="flex items-center gap-2 mb-4 min-w-0">
        <Link to="/orders" className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 shrink-0"><ArrowRight size={18} /></Link>
        <h2 className="text-xl font-bold font-heading text-slate-900 truncate">Order Detail</h2>
        <div className="ml-auto shrink-0"><BranchSwitcher compact /></div>
      </div>

      {/* Date card (mirrors Generate Bill date selector) */}
      <div className="mb-3">
        <div className="flex items-center gap-2 mb-2">
          <Calendar size={15} className="text-slate-400" />
          <span className="text-xs font-semibold text-slate-500">Order date · تاریخ منتخب کریں</span>
        </div>
        <div className="flex gap-1.5 overflow-x-auto pb-1 no-scrollbar">
          <div className={`shrink-0 rounded-xl px-3.5 py-2 text-left bg-slate-900 text-white`}>
            <div className="text-xs font-bold">{formatDateShort(orderDateKey)}</div>
            <div className="text-[10px] text-slate-300">{isToday ? "Today" : `${lines.length} items`}</div>
          </div>
        </div>
      </div>

      <button onClick={() => setShowAddItem(true)} className="w-full flex items-center justify-center gap-2 bg-white border-2 border-slate-200 text-slate-900 rounded-xl py-3 font-bold text-sm active:scale-[0.98] transition-all mb-4">
        <Plus size={16} /> Add Item from Stock
      </button>

      {allBillItems.length === 0 ? (
        <div className="text-center py-16 px-4">
          <Receipt size={48} className="text-slate-300 mx-auto mb-3" />
          <p className="text-slate-500 mb-1">No items in this order</p>
          <p className="text-sm text-slate-400">Tap "Add Item from Stock" to add items to this order.</p>
        </div>
      ) : (
        <>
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
                    <th className="text-center p-2.5 font-medium text-xs text-slate-600">Qty</th>
                    <th className="text-center p-2.5 font-medium text-xs text-slate-600">Price</th>
                    <th className="text-center p-2.5 font-medium text-xs text-slate-600">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {allBillItems.map((e) => {
                    const checked = !excludedKeys.has(e.key);
                    const fill = printWithColours && e.color ? getColorFill(e.item_id, e.color) : null;
                    return (
                      <tr key={e.key} className={`border-b border-slate-100 ${checked ? "" : "opacity-40"}`}>
                        <td className="p-2.5"><input type="checkbox" checked={checked} onChange={() => toggleItem(e.key)} className="w-4 h-4 cursor-pointer accent-slate-900" /></td>
                        <td className={`p-2.5 font-medium ${fill ? "" : "text-slate-900"}`} style={fill ? { backgroundColor: fill.bg, color: fill.txt } : undefined}>
                          <div className="flex items-center gap-1.5">
                            <span className="truncate">{e.name}</span>
                            <button onClick={() => handleRemoveLine(e)} className="text-red-400 hover:text-red-600 shrink-0"><Trash2 size={13} /></button>
                          </div>
                        </td>
                        <td className="p-2 text-center">
                          <input type="number" min="0" value={e.qty} onChange={(ev) => setQtyOverrides((prev) => ({ ...prev, [e.key]: Number(ev.target.value) || 0 }))} className="w-14 text-center text-sm tabular-nums border border-slate-200 rounded-lg px-1 py-1 focus:outline-none focus:border-slate-900" />
                        </td>
                        <td className="p-2 text-center">
                          <input type="number" min="0" value={e.price} onChange={(ev) => setPriceOverrides((prev) => ({ ...prev, [e.key]: Number(ev.target.value) || 0 }))} className="w-20 text-center text-sm tabular-nums border border-slate-200 rounded-lg px-1 py-1 focus:outline-none focus:border-slate-900" />
                        </td>
                        <td className="p-2 text-center tabular-nums font-medium text-slate-900">{e.total.toLocaleString()}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-200 bg-slate-50 font-bold">
                    <td className="p-2.5"></td>
                    <td className="p-2.5 text-slate-900">Subtotal ({selectedBillItems.length} of {allBillItems.length} · {totalQty} qty)</td>
                    <td></td>
                    <td></td>
                    <td className="p-2.5 text-center tabular-nums text-slate-900">Rs {subtotal.toLocaleString()}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
          </div>

          <button onClick={load} className="w-full flex items-center justify-center gap-2 bg-slate-50 border border-slate-200 text-slate-500 rounded-xl py-2.5 font-medium text-xs active:scale-[0.98] transition-all mb-3">
            <RotateCcw size={14} /> Refresh data before printing
          </button>
          <button onClick={handlePrint} className="w-full flex items-center justify-center gap-2 bg-white border-2 border-slate-200 text-slate-900 rounded-xl py-3 font-bold text-sm active:scale-[0.98] transition-all mb-4">
            <Printer size={16} /> Print Bill — {formatDateShort(orderDateKey)}
          </button>
          <BluetoothPrintButton
            className="w-full mb-4"
            label="Bluetooth se direct print"
            spec={orderBillReceipt({
              items: selectedBillItems,
              subtotal,
              totalQty,
              dateLabel: formatDateShort(orderDateKey),
              customer: order?.customer_name || "Walk-in",
              phone: order?.customer_phone || "",
            })}
          />

          <button onClick={handleSendCustomer} className="w-full flex items-center justify-center gap-2 bg-emerald-500 text-white rounded-xl py-3 font-bold text-sm active:scale-[0.98] transition-all mb-4">
            <Send size={16} /> Send to Customer
          </button>
        </>
      )}

      <AddStockItemSheet open={showAddItem} onOpenChange={setShowAddItem} onAdd={handleAddItem} />
    </div>
  );
}