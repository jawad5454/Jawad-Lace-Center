// Behtareen, professional purchase bill invoice (print-friendly A4).
// Qty, naam aur qeemat saaf saaf nazar aate hain.
export function purchaseInvoiceHtml({ invNo, dateStr, customerLine, itemCount, totalQty, subtotal, items = [] }) {
  const rows = items.map((e, i) => {
    const fill = e.fill || null;
    const nameStyle = fill ? `style="background:${fill.bg};color:${fill.txt};"` : "";
    return `<tr>
      <td class="qty">${e.qty}</td>
      <td class="name" ${nameStyle}><span dir="rtl">${e.name}</span></td>
      <td class="price">Rs ${Number(e.price).toLocaleString()}</td>
      <td class="tot">Rs ${Number(e.total).toLocaleString()}</td>
    </tr>`;
  }).join("");

  return `<!doctype html><html dir="ltr"><head><meta charset="utf-8"><title>${invNo}</title><style>
  *{-webkit-print-color-adjust:exact!important;print-color-adjust:exact!important;box-sizing:border-box;}
  body{font-family:Tahoma,'Noto Naskh Arabic',Arial,sans-serif;margin:0;background:#eef2f7;color:#0f172a;}
  .page{max-width:780px;margin:0 auto;background:#fff;padding:42px 46px;position:relative;overflow:hidden;}
  .accent{position:absolute;top:0;left:0;right:0;height:6px;background:linear-gradient(90deg,#7c3aed,#a855f7,#c026d3);}
  header{display:flex;justify-content:space-between;align-items:flex-start;padding-top:14px;margin-bottom:22px;gap:16px;}
  .brand .shop{font-size:26px;font-weight:800;letter-spacing:.5px;color:#0f172a;}
  .brand .sub{font-size:13px;color:#64748b;margin:3px 0 8px;font-weight:600;}
  .brand .contact{font-size:11px;color:#64748b;line-height:1.75;}
  .invcard{background:#0f172a;color:#fff;border-radius:14px;padding:14px 22px;text-align:right;min-width:180px;}
  .invcard .lbl{font-size:10px;letter-spacing:1.6px;opacity:.6;text-transform:uppercase;}
  .invcard .no{font-size:20px;font-weight:800;margin:3px 0 6px;}
  .invcard .dt{font-size:12px;opacity:.85;}
  .meta{display:flex;justify-content:space-between;gap:12px;background:#f8fafc;border:1px solid #e2e8f0;border-radius:14px;padding:14px 18px;margin-bottom:18px;font-size:13px;color:#334155;}
  .meta .cust{font-weight:700;color:#0f172a;}
  .meta .stats{text-align:right;color:#64748b;}
  .meta .stats b{color:#0f172a;}
  table{width:100%;border-collapse:collapse;}
  thead th{background:#0f172a;color:#fff;padding:12px 10px;font-size:11px;text-transform:uppercase;letter-spacing:.6px;}
  thead th.l{text-align:left;}
  tbody td{padding:12px 10px;border-bottom:1px solid #eef2f7;font-size:14px;text-align:center;}
  tbody td.name{text-align:left;font-weight:700;font-size:15px;}
  tbody td.num{color:#94a3b8;font-weight:700;width:38px;}
  tbody td.qty{font-weight:800;width:70px;font-size:15px;color:#7c3aed;}
  tbody td.price{width:96px;}
  tbody td.tot{font-weight:800;width:116px;}
  tbody tr:nth-child(even) td{background:#fafbfd;}
  .totals{display:flex;justify-content:space-between;align-items:flex-end;margin-top:22px;gap:16px;}
  .totals .note{font-size:11px;color:#94a3b8;max-width:50%;line-height:1.7;}
  .grand{background:linear-gradient(135deg,#0f172a,#1e293b);color:#fff;border-radius:16px;padding:16px 32px;text-align:right;}
  .grand .lbl{font-size:11px;letter-spacing:1.6px;opacity:.65;}
  .grand .amt{font-size:30px;font-weight:800;margin-top:3px;}
  footer{margin-top:30px;border-top:1px solid #e2e8f0;padding-top:14px;text-align:center;font-size:11px;color:#94a3b8;}
  footer b{color:#475569;}
  @media print{body{background:#fff;} .page{padding:0;max-width:100%;}}
  </style></head><body><div class="page">
  <div class="accent"></div>
  <header>
    <div class="brand">
      <div class="shop">Jawad Lace Center</div>
      <div class="sub">Purchase Bill · خرید بل</div>
      <div class="contact">Proprietor: JAWAD AHMAD · 03041919561<br>Sale Man: HAMAD AHMAD · 03265332643</div>
    </div>
    <div class="invcard">
      <div class="lbl">Invoice</div>
      <div class="no">${invNo}</div>
      <div class="dt">${dateStr}</div>
    </div>
  </header>
  <section class="meta">
    <div class="cust">${customerLine ? `Customer: ${customerLine}` : "Walk-in sale"}</div>
    <div class="stats">Items: <b>${itemCount}</b> · Total Qty: <b>${totalQty}</b></div>
  </section>
  <table>
    <thead><tr><th>Qty · تعداد</th><th class="l">Item · آئٹم</th><th>Price (Rs) · قیمت</th><th>Total (Rs)</th></tr></thead>
    <tbody>${rows}</tbody>
  </table>
  <div class="totals">
    <div class="note">Goods once sold are returnable with this invoice. · اشیاء کی واپسی اس بل کے ساتھ ہے۔</div>
    <div class="grand"><div class="lbl">SUBTOTAL</div><div class="amt">Rs ${Number(subtotal).toLocaleString()}</div></div>
  </div>
  <footer><b>Thank you for your business</b> — Jawad Lace Center</footer>
  </div></body></html>`;
}