import { useState, useEffect } from "react";
import { Printer, Palette, Layers, Split, Merge } from "lucide-react";

// Reusable bill generator: inline-editable customer info, item prices/quantities,
// With/Without Colors toggle, and a Print button. Used by OrderDetail (full page)
// and InvoicePrintDialog (modal). Editing is local — Print renders the current state.
export default function InvoiceBill({ order, lines }) {
  const [showColors, setShowColors] = useState(true);
  const [custName, setCustName] = useState("");
  const [custPhone, setCustPhone] = useState("");
  const [items, setItems] = useState([]);     // per-color rows
  const [groups, setGroups] = useState([]);    // grouped rows

  useEffect(() => {
    if (order) {
      setCustName(order.customer_name || "");
      setCustPhone(order.customer_phone || "");
      const perColor = (lines || []).map((l, i) => ({
        id: l.id || `l${i}`,
        item_name: l.item_name || "",
        color: l.color || "",
        qty: Number(l.qty) || 0,
        price: Number(l.price) || 0,
        line_total: Number(l.line_total) || (Number(l.qty) || 0) * (Number(l.price) || 0),
      }));
      setItems(perColor);
      const map = new Map();
      perColor.forEach((l) => {
        const key = l.item_name || l.id;
        if (!map.has(key)) map.set(key, { id: key, item_name: l.item_name, colors: [], qty: 0, price: l.price, line_total: 0, split: false });
        const g = map.get(key);
        g.colors.push({ color: l.color, qty: l.qty, price: l.price });
        g.qty += l.qty;
        g.line_total += l.line_total;
      });
      setGroups(Array.from(map.values()));
      setShowColors(true);
    }
  }, [order, lines]);

  // --- per-color editing ---
  const updateItem = (idx, patch) => setItems((prev) => prev.map((it, i) => {
    if (i !== idx) return it;
    const next = { ...it, ...patch };
    next.line_total = (Number(next.qty) || 0) * (Number(next.price) || 0);
    return next;
  }));
  // --- group editing ---
  const updateGroup = (idx, patch) => setGroups((prev) => prev.map((g, i) => {
    if (i !== idx) return g;
    const next = { ...g, ...patch };
    next.line_total = (Number(next.qty) || 0) * (Number(next.price) || 0);
    return next;
  }));

  const splitColor = (gIdx, colorIdx) => setGroups((prev) => {
    const next = [...prev];
    const g = { ...next[gIdx], colors: [...next[gIdx].colors] };
    const c = g.colors[colorIdx];
    if (!c) return prev;
    g.colors.splice(colorIdx, 1);
    g.qty = Math.max(0, (Number(g.qty) || 0) - (Number(c.qty) || 0));
    g.line_total = (Number(g.qty) || 0) * (Number(g.price) || 0);
    next[gIdx] = g;
    next.splice(gIdx + 1, 0, {
      id: `${g.id}-${c.color}-${Date.now()}`,
      item_name: `${g.item_name} (${c.color})`,
      colors: [c],
      qty: c.qty,
      price: c.price,
      line_total: c.qty * c.price,
      split: true,
      parentId: g.id,
    });
    return next;
  });

  const mergeBack = (idx) => setGroups((prev) => {
    const splitRow = prev[idx];
    if (!splitRow || !splitRow.parentId) return prev;
    const parentIdx = prev.findIndex((g) => g.id === splitRow.parentId);
    if (parentIdx === -1) return prev;
    const parent = { ...prev[parentIdx], colors: [...prev[parentIdx].colors, ...splitRow.colors] };
    parent.qty = (Number(parent.qty) || 0) + (Number(splitRow.qty) || 0);
    parent.line_total = (Number(parent.qty) || 0) * (Number(parent.price) || 0);
    const next = [...prev];
    next[parentIdx] = parent;
    next.splice(idx, 1);
    return next;
  });

  const itemsTotal = items.reduce((s, it) => s + (Number(it.line_total) || 0), 0);
  const groupsTotal = groups.reduce((s, g) => s + (Number(g.line_total) || 0), 0);
  const computedTotal = showColors ? itemsTotal : groupsTotal;

  const printInvoice = () => {
    const rows = (showColors ? items : groups).map((e, i) =>
      `<tr><td class="num qty">${e.qty}</td><td class="left">${e.item_name || ""}</td>${showColors ? `<td>${e.color || ""}</td>` : ""}<td class="num">Rs ${e.price}</td><td class="num">Rs ${e.line_total.toLocaleString()}</td></tr>`
    ).join("");
    const colorHeader = showColors ? `<th>Color</th>` : "";
    const html = `<html dir="ltr"><head><title>Invoice</title><style>*{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;}body{font-family:Tahoma,Arial,sans-serif;margin:0;color:#1e293b;}.inv{max-width:720px;margin:0 auto;padding:32px;}.hdr{display:flex;justify-content:space-between;border-bottom:3px solid #0f172a;padding-bottom:16px;margin-bottom:20px;}.shop{font-size:24px;font-weight:800;color:#0f172a;}.sub{font-size:12px;color:#64748b;margin-top:2px;}.staff{font-size:11px;color:#64748b;margin-top:6px;line-height:1.6;}.meta{display:flex;justify-content:space-between;margin-bottom:16px;font-size:13px;color:#475569;padding:10px 14px;background:#f8fafc;border-radius:8px;}table{width:100%;border-collapse:collapse;}th{background:#0f172a;color:#fff;padding:10px;font-size:11px;text-transform:uppercase;}td{padding:10px;border-bottom:1px solid #e2e8f0;font-size:14px;}td.num{text-align:center;}td.qty{font-weight:800;color:#7c3aed;font-size:15px;}td.left{text-align:left;font-weight:600;}tr:nth-child(even) td{background:#f8fafc;}.tot{display:flex;justify-content:flex-end;margin-top:18px;}.box{background:#0f172a;color:#fff;padding:14px 28px;border-radius:10px;text-align:right;}.box .l{font-size:11px;opacity:.7;}.box .a{font-size:26px;font-weight:800;margin-top:2px;}.ft{margin-top:34px;text-align:center;font-size:11px;color:#94a3b8;border-top:1px solid #e2e8f0;padding-top:14px;}</style></head><body><div class="inv"><div class="hdr"><div><div class="shop">Jawad Lace Center</div><div class="sub">Sale Invoice</div><div class="staff">Proprietor: JAWAD AHMAD · 03041919561<br>Sale Man: HAMAD AHMAD · 03265332643</div></div><div style="text-align:right;font-size:13px;color:#64748b;"><div style="font-size:18px;font-weight:700;color:#0f172a;">INVOICE</div><div>${order?.date || ""}</div></div></div><div class="meta"><div>Customer: ${custName || "Walk-in"}</div><div>${custPhone || ""}</div></div><table><thead><tr><th>Qty</th><th style="text-align:left">Item</th>${colorHeader}<th>Price (Rs)</th><th>Total (Rs)</th></tr></thead><tbody>${rows}</tbody></table><div class="tot"><div class="box"><div class="l">TOTAL</div><div class="a">Rs ${computedTotal.toLocaleString()}</div></div></div><div class="ft">Thank you for your business — Jawad Lace Center</div></div></body></html>`;
    const w = window.open("", "_blank");
    if (!w) return;
    w.document.write(html); w.document.close(); w.focus(); setTimeout(() => w.print(), 300);
  };

  // Inline-editable cell base class — borderless, blends into the invoice
  const cellInput = "w-full bg-transparent text-center tabular-nums focus:outline-none focus:bg-violet-50 rounded px-1 py-0.5";

  return (
    <div className="space-y-3">
      {/* Color toggle */}
      <div className="flex gap-2">
        <button onClick={() => setShowColors(true)}
          className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all ${showColors ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground border border-border"}`}>
          <Palette size={13} /> With Colors
        </button>
        <button onClick={() => setShowColors(false)}
          className={`flex-1 flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-bold transition-all ${!showColors ? "bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground border border-border"}`}>
          <Layers size={13} /> Without Colors
        </button>
      </div>

      {/* === Actual invoice preview === */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden shadow-sm">
        {/* Invoice header */}
        <div className="flex justify-between items-start px-4 py-3.5 border-b-[3px] border-slate-900">
          <div>
            <h3 className="text-lg font-extrabold text-slate-900 leading-tight">Jawad Lace Center</h3>
            <p className="text-[10px] text-slate-400 mt-0.5">Sale Invoice</p>
            <p className="text-[10px] text-slate-400 mt-1.5 leading-relaxed">
              Proprietor: JAWAD AHMAD · 03041919561<br />
              Sale Man: HAMAD AHMAD · 03265332643
            </p>
          </div>
          <div className="text-right">
            <p className="text-sm font-bold text-slate-900">INVOICE</p>
            <p className="text-[11px] text-slate-400">{order?.date || ""}</p>
          </div>
        </div>

        {/* Customer row — inline editable */}
        <div className="flex items-center justify-between gap-2 px-4 py-2.5 bg-slate-50 text-xs">
          <div className="flex items-center gap-1.5 min-w-0">
            <span className="text-slate-400 shrink-0">Customer:</span>
            <input value={custName} onChange={(e) => setCustName(e.target.value)} placeholder="Walk-in"
              className="flex-1 min-w-0 bg-transparent font-semibold text-slate-900 focus:outline-none focus:bg-violet-50 rounded px-1 py-0.5" />
          </div>
          <input value={custPhone} onChange={(e) => setCustPhone(e.target.value)} placeholder="Phone" inputMode="tel" dir="ltr"
            className="w-28 bg-transparent text-slate-500 text-right focus:outline-none focus:bg-violet-50 rounded px-1 py-0.5" />
        </div>

        {/* Items table */}
        <table className="w-full">
          <thead>
            <tr className="bg-slate-900 text-white text-[10px] uppercase tracking-wide">
              <th className="px-2 py-2 w-12 text-center">Qty</th>
              <th className="px-1 py-2 text-left">Item</th>
              {showColors && <th className="px-1 py-2 text-center">Color</th>}
              <th className="px-1 py-2 w-20 text-center">Price (Rs)</th>
              <th className="px-2 py-2 w-24 text-center">Total (Rs)</th>
            </tr>
          </thead>
          <tbody>
            {/* Per-color rows */}
            {showColors && items.map((it, i) => (
              <tr key={i} className={`border-b border-slate-100 ${i % 2 ? "bg-slate-50/60" : ""}`}>
                <td className="px-2 py-1.5">
                  <input type="number" min="1" value={it.qty} onChange={(e) => updateItem(i, { qty: Math.max(1, Number(e.target.value) || 1) })}
                    className={cellInput + " text-[13px] font-bold text-violet-700"} dir="ltr" />
                </td>
                <td className="px-1 py-1.5">
                  <input value={it.item_name} onChange={(e) => updateItem(i, { item_name: e.target.value })}
                    className="w-full bg-transparent text-[13px] font-semibold text-slate-900 focus:outline-none focus:bg-violet-50 rounded px-1 py-0.5" />
                </td>
                <td className="px-1 py-1.5 text-center text-[12px] text-slate-500">{it.color}</td>
                <td className="px-1 py-1.5">
                  <div className="flex items-center justify-center gap-0.5">
                    <span className="text-[11px] text-slate-400 font-medium">Rs</span>
                    <input type="number" min="0" value={it.price} onChange={(e) => updateItem(i, { price: Math.max(0, Number(e.target.value) || 0) })}
                      className={cellInput + " text-[13px] w-16"} dir="ltr" />
                  </div>
                </td>
                <td className="px-2 py-1.5 text-right text-[13px] font-bold tabular-nums text-slate-900">Rs {Number(it.line_total).toLocaleString()}</td>
              </tr>
            ))}

            {/* Grouped rows */}
            {!showColors && groups.map((g, i) => (
              <GroupRow key={g.id || i} g={g} i={i}
                updateGroup={updateGroup}
                splitColor={splitColor} mergeBack={mergeBack} cellInput={cellInput} />
            ))}
          </tbody>
        </table>

        {/* Total */}
        <div className="flex justify-end px-4 py-3 bg-slate-900">
          <div className="text-right">
            <p className="text-[10px] text-white/60 uppercase tracking-wide">Total</p>
            <p className="text-xl font-extrabold text-white tabular-nums">Rs {computedTotal.toLocaleString()}</p>
          </div>
        </div>
        <p className="text-center text-[10px] text-slate-400 py-2.5 border-t border-slate-100">Thank you for your business — Jawad Lace Center</p>
      </div>

      {/* Print */}
      <button onClick={printInvoice}
        className="w-full flex items-center justify-center gap-2 bg-primary text-primary-foreground rounded-2xl py-3.5 font-bold text-sm active:scale-[0.98] transition-all">
        <Printer size={18} /> Print Invoice
      </button>
    </div>
  );
}

// Grouped row with color chip management (split / merge back)
function GroupRow({ g, i, updateGroup, splitColor, mergeBack, cellInput }) {
  return (
    <tr className={`border-b border-slate-100 ${i % 2 ? "bg-slate-50/60" : ""}`}>
      <td className="px-2 py-1.5 align-top">
        <input type="number" min="1" value={g.qty} onChange={(e) => updateGroup(i, { qty: Math.max(1, Number(e.target.value) || 1) })}
          className={cellInput + " text-[13px] font-bold text-violet-700"} dir="ltr" />
      </td>
      <td className="px-1 py-1.5 align-top">
        <input value={g.item_name} onChange={(e) => updateGroup(i, { item_name: e.target.value })}
          className="w-full bg-transparent text-[13px] font-semibold text-slate-900 focus:outline-none focus:bg-violet-50 rounded px-1 py-0.5" />
        {/* Color chips */}
        {g.colors.length > 0 && (
          <div className="flex flex-wrap gap-1 mt-1 pl-0.5">
            {g.colors.map((c, ci) => (
              <button key={ci} onClick={() => splitColor(i, ci)} title="Split this color out"
                className="flex items-center gap-1 bg-white border border-slate-200 rounded-full pl-2 pr-1 py-0.5 text-[10px] font-medium text-slate-500 active:scale-95 transition-transform">
                {c.color} <span className="text-slate-700 tabular-nums">×{c.qty}</span>
                <span className="w-3.5 h-3.5 rounded-full bg-red-100 flex items-center justify-center text-red-500"><Split size={8} /></span>
              </button>
            ))}
          </div>
        )}
        {g.split && (
          <button onClick={() => mergeBack(i)} className="text-[10px] text-violet-600 font-semibold mt-1 flex items-center gap-1 pl-0.5">
            <Merge size={10} /> Merge back
          </button>
        )}
      </td>
      <td className="px-1 py-1.5 align-top">
        <div className="flex items-center justify-center gap-0.5">
          <span className="text-[11px] text-slate-400 font-medium">Rs</span>
          <input type="number" min="0" value={g.price} onChange={(e) => updateGroup(i, { price: Math.max(0, Number(e.target.value) || 0) })}
            className={cellInput + " text-[13px] w-16"} dir="ltr" />
        </div>
      </td>
      <td className="px-2 py-1.5 text-right text-[13px] font-bold tabular-nums text-slate-900 align-top">Rs {Number(g.line_total).toLocaleString()}</td>
    </tr>
  );
}