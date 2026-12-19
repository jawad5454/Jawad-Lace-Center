import { useState, useEffect, useMemo, useCallback } from "react";
import { Link, useNavigate } from "react-router-dom";
import BackButton from "@/components/BackButton";
import { db } from "@/lib/offlineDb";
import { ArrowRight, Plus, ShoppingBag, Share2, ClipboardCopy, Trash2, QrCode, ChevronRight } from "lucide-react";
import { useToast } from "@/components/ui/use-toast";
import { fmtRs } from "@/lib/khataHelpers";
import { STATUS_META, ORDER_STATUSES, reverseOrderPayment, reserveStock, releaseStock } from "@/lib/orderHelpers";
import OrderStatusChip from "@/components/orders/OrderStatusChip";
import ConfirmDialog from "@/components/stock/ConfirmDialog";
import PrintQRDialog from "@/components/orders/PrintQRDialog";
import { StaggerContainer, StaggerItem } from "@/components/ui/motion";
import PullToRefresh from "@/components/PullToRefresh";

function OrderThumb({ lines, stockMap }) {
  const items = lines.slice(0, 4);
  const getImg = (line) => {
    const item = line?.item_id ? stockMap[line.item_id] : null;
    return line?.item_image_url || item?.image_url;
  };
  const getLetter = (line) => (line?.item_name || "?").charAt(0).toUpperCase();

  if (items.length === 0) {
    return (
      <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-slate-100 flex items-center justify-center bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-bold">?</div>
    );
  }

  if (items.length === 1) {
    const img = getImg(items[0]);
    return (
      <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-slate-100">
        {img ? <img src={img} alt="" className="w-full h-full object-cover" loading="lazy" />
          : <div className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-500 to-violet-600 text-white font-bold">{getLetter(items[0])}</div>}
      </div>
    );
  }

  // Multiple items — 2x2 grid of thumbnails
  return (
    <div className="w-14 h-14 rounded-xl overflow-hidden shrink-0 bg-slate-100 grid grid-cols-2 grid-rows-2 gap-px">
      {items.map((line, i) => {
        const img = getImg(line);
        return img
          ? <img key={i} src={img} alt="" className="w-full h-full object-cover" loading="lazy" />
          : <div key={i} className="w-full h-full flex items-center justify-center bg-gradient-to-br from-indigo-500 to-violet-600 text-white text-[10px] font-bold">{getLetter(line)}</div>;
      })}
    </div>
  );
}

export default function Orders() {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [orders, setOrders] = useState([]);
  const [lineItems, setLineItems] = useState([]);
  const [stockMap, setStockMap] = useState({});
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showQR, setShowQR] = useState(false);

  useEffect(() => {
    (async () => {
      setLoading(true);
      try {
        const [o, li, s] = await Promise.all([
          db.Order.list("-created_date", 500),
          db.OrderLineItem.list("-created_date", 2000),
          db.StockItem.list("sort_order", 500),
        ]);
        setOrders(o); setLineItems(li);
        const map = {}; s.forEach((it) => { map[it.id] = it; }); setStockMap(map);
      } catch { toast({ title: "Could not load orders", variant: "destructive" }); }
      setLoading(false);
    })();
    const unsub = db.Order.subscribe((ev) => {
      if (ev.type === "create") setOrders((prev) => [ev.data, ...prev]);
      if (ev.type === "delete") setOrders((prev) => prev.filter((x) => x.id !== ev.data.id));
      if (ev.type === "update") setOrders((prev) => [ev.data, ...prev.filter((x) => x.id !== ev.data.id)]);
    });
    return unsub;
  }, []);

  const linesByOrder = useMemo(() => {
    const map = {};
    lineItems.forEach((li) => { (map[li.order_id] ||= []).push(li); });
    return map;
  }, [lineItems]);

  const itemQty = useCallback((orderId) => (linesByOrder[orderId] || []).reduce((s, li) => s + (Number(li.qty) || 0), 0), [linesByOrder]);

  const filtered = useMemo(() => {
    let list = orders;
    if (filter !== "all") list = list.filter((o) => o.status === filter);
    return list;
  }, [orders, filter]);

  const NEXT_STATUS = { pending: "confirmed", confirmed: "dispatched", dispatched: "delivered" };
  const NEXT_LABEL = { pending: "Confirm", confirmed: "Dispatch", dispatched: "Deliver" };

  const processOrder = async (o) => {
    const next = NEXT_STATUS[o.status];
    if (!next) return;
    try {
      await db.Order.update(o.id, { status: next });
      if (next === "confirmed") {
        const orderLines = linesByOrder[o.id] || [];
        if (orderLines.length > 0) await reserveStock(orderLines);
      }
      setOrders((prev) => prev.map((x) => (x.id === o.id ? { ...x, status: next } : x)));
      toast({ title: `Order ${STATUS_META[next].label}`, duration: 1200 });
    } catch { toast({ title: "Could not update order", variant: "destructive" }); }
  };

  const pendingCount = orders.filter((o) => o.status === "pending").length;
  const revenue = orders.filter((o) => o.payment_status === "paid").reduce((s, o) => s + (Number(o.total) || 0), 0);

  const shareOnlineLink = async () => {
    const url = `${window.location.origin}/order-online`;
    try { await navigator.clipboard.writeText(url); toast({ title: "Order link copied!", description: "Share it with customers.", duration: 2000 }); }
    catch { window.open(url, "_blank"); }
  };

  const deleteOrder = async () => {
    const o = deleteTarget;
    if (!o) return;
    try {
      if (["confirmed", "dispatched", "delivered"].includes(o.status)) {
        const orderLines = linesByOrder[o.id] || [];
        if (orderLines.length > 0) await releaseStock(orderLines);
      }
      if (o.payment_status === "paid") await reverseOrderPayment(o);
      await db.OrderLineItem.deleteMany({ order_id: o.id });
      await db.Order.delete(o.id);
      toast({ title: "Order deleted", duration: 1500 });
    } catch { toast({ title: "Could not delete order", variant: "destructive" }); }
    setDeleteTarget(null);
  };

  const cancelOrder = async (o) => {
    if (!confirm("Cancel this order? Stock will be released if reserved.")) return;
    try {
      if (o.status === "confirmed") {
        const orderLines = linesByOrder[o.id] || [];
        if (orderLines.length > 0) await releaseStock(orderLines);
      }
      await db.Order.update(o.id, { status: "cancelled" });
      setOrders((prev) => prev.map((x) => (x.id === o.id ? { ...x, status: "cancelled" } : x)));
      toast({ title: "Order cancelled", duration: 1200 });
    } catch { toast({ title: "Could not cancel", variant: "destructive" }); }
  };

  const refreshData = async () => {
    try {
      const [o, li, s] = await Promise.all([db.Order.list("-created_date", 500), db.OrderLineItem.list("-created_date", 2000), db.StockItem.list("sort_order", 500)]);
      setOrders(o); setLineItems(li);
      const map = {}; s.forEach((it) => { map[it.id] = it; }); setStockMap(map);
    } catch {}
  };

  if (loading) return (<div className="flex items-center justify-center h-64"><div className="w-7 h-7 border-3 border-slate-200 border-t-slate-800 rounded-full animate-spin" /></div>);

  return (
    <div>
      <PullToRefresh onRefresh={refreshData} />
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2 min-w-0 flex-1">
          <BackButton className="p-2 rounded-lg bg-slate-100 text-slate-700 active:bg-slate-200 shrink-0" />
          <h2 className="text-xl font-bold font-heading text-slate-900 truncate">Orders · آرڈر</h2>
        </div>
        <div className="flex gap-1.5">
          <button onClick={() => setShowQR(true)} className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 active:scale-95 transition-transform" title="Print QR Code"><QrCode size={16} /></button>
          <button onClick={shareOnlineLink} className="p-2 rounded-lg bg-white border border-slate-200 text-slate-600 active:scale-95 transition-transform"><Share2 size={16} /></button>
          <button onClick={() => navigate("/orders/new")} className="flex items-center gap-1 bg-slate-900 text-white rounded-lg px-3 py-2 text-sm font-medium active:scale-95 transition-transform"><Plus size={16} /> New</button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2.5 mb-4">
        <div className="bg-amber-50 rounded-2xl p-3.5 border border-amber-100">
          <p className="text-xs text-amber-700 font-medium mb-0.5">Pending · زیرِ التواء</p>
          <p className="text-xl font-bold text-amber-600 tabular-nums">{pendingCount}</p>
        </div>
        <div className="bg-emerald-50 rounded-2xl p-3.5 border border-emerald-100">
          <p className="text-xs text-emerald-700 font-medium mb-0.5">Revenue · آمدنی</p>
          <p className="text-xl font-bold text-emerald-600 tabular-nums">{fmtRs(revenue)}</p>
        </div>
      </div>

      <div className="flex gap-1 mb-3 overflow-x-auto pb-1">
        <button onClick={() => setFilter("all")} className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium ${filter === "all" ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>All</button>
        {ORDER_STATUSES.map((s) => (
          <button key={s} onClick={() => setFilter(s)} className={`shrink-0 px-3 py-1.5 rounded-full text-xs font-medium ${filter === s ? "bg-slate-900 text-white" : "bg-white border border-slate-200 text-slate-600"}`}>{STATUS_META[s].label}</button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center">
          <ShoppingBag size={36} className="text-slate-300 mx-auto mb-2" />
          <p className="text-slate-500 text-sm">No orders yet. Tap "New" or share the online link.</p>
          <button onClick={shareOnlineLink} className="mt-3 inline-flex items-center gap-1.5 text-xs text-slate-600 bg-slate-100 rounded-lg px-3 py-1.5"><ClipboardCopy size={13} /> Copy online order link</button>
        </div>
      ) : (
        <StaggerContainer className="space-y-2">
          {filtered.map((o) => (
            <StaggerItem key={o.id}>
              <Link to={`/orders/${o.id}`} className="flex items-center gap-3 glass border border-white/60 rounded-2xl p-3 active:scale-[0.98] transition-transform shadow-card cv-auto">
                <OrderThumb lines={linesByOrder[o.id] || []} stockMap={stockMap} />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between mb-0.5">
                    <p className="text-sm font-semibold text-foreground truncate">{o.customer_name || "Walk-in"}</p>
                    <span className="text-sm font-bold tabular-nums text-foreground shrink-0 ml-2">{fmtRs(Number(o.total) || 0)}</span>
                  </div>
                  <p className="text-[11px] text-muted-foreground truncate mb-0.5">
                    {(linesByOrder[o.id] || []).slice(0, 3).map((li) => li.item_name).join(" · ") || "—"}
                    {(linesByOrder[o.id] || []).length > 3 && ` +${(linesByOrder[o.id] || []).length - 3}`}
                  </p>
                  <div className="flex items-center justify-between">
                    <p className="text-[11px] text-muted-foreground">{o.source === "online" ? "Online" : "Counter"} · {itemQty(o.id)} pcs</p>
                    <div className="flex items-center gap-2">
                      {o.payment_status === "paid" && <span className="text-[10px] font-semibold text-emerald-600">Paid</span>}
                      {NEXT_STATUS[o.status] && (
                        <button onClick={(e) => { e.preventDefault(); processOrder(o); }} className="flex items-center gap-0.5 text-[10px] font-semibold rounded-full px-2 py-1 active:scale-95 transition-transform" style={{ color: STATUS_META[NEXT_STATUS[o.status]].color, backgroundColor: STATUS_META[NEXT_STATUS[o.status]].bg }} title={`Move to ${STATUS_META[NEXT_STATUS[o.status]].label}`}>
                          {NEXT_LABEL[o.status]} <ChevronRight size={11} />
                        </button>
                      )}
                      {(o.status === "pending" || o.status === "confirmed") && (
                        <button onClick={(e) => { e.preventDefault(); cancelOrder(o); }} className="text-[10px] font-semibold text-red-500 bg-red-50 dark:bg-red-950/30 dark:text-red-400 rounded-full px-2 py-1 active:scale-95 transition-transform">Cancel</button>
                      )}
                      <button onClick={(e) => { e.preventDefault(); setDeleteTarget(o); }} className="p-1 rounded-lg text-red-400 active:bg-red-50" title="Delete order"><Trash2 size={14} /></button>
                    </div>
                  </div>
                  <div className="mt-1.5"><OrderStatusChip status={o.status} /></div>
                </div>
              </Link>
            </StaggerItem>
          ))}
        </StaggerContainer>
      )}

      <ConfirmDialog open={!!deleteTarget} onOpenChange={(v) => { if (!v) setDeleteTarget(null); }} title="Delete order?" message={`This permanently deletes ${deleteTarget?.customer_name || "this"}'s order. Recorded payment will be reversed.`} confirmLabel="Delete" onConfirm={deleteOrder} />
      <PrintQRDialog open={showQR} onOpenChange={setShowQR} />
    </div>
  );
}