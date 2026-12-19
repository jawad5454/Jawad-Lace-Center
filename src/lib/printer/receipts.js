// Receipt content builders — one place for every printable paper in the shop.
export const SHOP_NAME = "Jawad Lace Center";

const SHOP_CONTACT = [
  "Proprietor: JAWAD AHMAD · 03041919561",
  "Sale Man: HAMAD AHMAD · 03265332643",
];

const money = (value) => `Rs ${(Number(value) || 0).toLocaleString()}`;
const todayLabel = () => new Date().toLocaleDateString("en-GB");
const amountOf = (row) =>
  Number(row.total_amount != null ? row.total_amount : row.total != null ? row.total : (Number(row.qty) || 0) * (Number(row.price) || 0)) || 0;

/** Raw OrderLineItem rows -> printable bill rows. */
export function linesToBillItems(lines = []) {
  return lines.map((l) => ({
    name: `${l.item_name || ""}${l.color ? ` — ${l.color}` : ""}`,
    qty: Number(l.qty) || 0,
    price: Number(l.price) || 0,
    total_amount: (Number(l.qty) || 0) * (Number(l.price) || 0),
  }));
}

function billSpec({ subtitle, meta, items, subtotal, totalQty }) {
  return {
    title: SHOP_NAME,
    subtitle,
    contact: SHOP_CONTACT,
    meta: [...meta, ["Items", String(items.length)], ["Total Qty", String(totalQty)]],
    blocks: [
      {
        heading: "Items",
        rows: items.map((row, i) => [
          `${i + 1}. ${row.name}`,
          `${row.qty} × ${row.price} = ${money(amountOf(row))}`,
        ]),
      },
    ],
    totals: [["SUBTOTAL", money(subtotal)]],
    footer: ["Thank you for your business", SHOP_NAME],
  };
}

export function purchaseBillReceipt({ items = [], subtotal = 0, totalQty = 0, dateLabel, supplierName, customerName, customerPhone }) {
  return billSpec({
    subtitle: "Purchase Bill",
    meta: [
      ["Date", dateLabel || todayLabel()],
      ...(customerName ? [["Customer", customerName]] : []),
      ...(customerPhone ? [["Phone", String(customerPhone)]] : []),
      ...(supplierName ? [["Supplier", supplierName]] : []),
    ],
    items,
    subtotal,
    totalQty,
  });
}

export function orderBillReceipt({ items = [], subtotal = 0, totalQty = 0, dateLabel, customer, phone }) {
  return billSpec({
    subtitle: "Order Bill",
    meta: [
      ["Date", dateLabel || todayLabel()],
      ["Customer", customer || "Walk-in"],
      ...(phone ? [["Phone", String(phone)]] : []),
    ],
    items,
    subtotal,
    totalQty,
  });
}

export function itemReceipt({ name, categoryLabel, price, totalQty, totalAmount, colors = [] }) {
  // Compact: colors comma-separated ("Red 5, Blue 3") instead of one line per color.
  const colorLine = colors.map(([color, qty]) => `${color} ${qty}`).join(", ");
  return {
    title: SHOP_NAME,
    subtitle: categoryLabel || "Item",
    meta: [["Date", todayLabel()], ["Price", String(price == null ? "" : price)]],
    blocks: [
      {
        heading: name, // bold item name
        rows: colorLine ? [[colorLine, ""]] : [],
        dividerAfter: true, // dotted line after the item's colors
        gapAfter: 6, // compact — no big gap after the item dotted line
      },
    ],
    totals: [["TOTAL QTY", String(totalQty)], ["TOTAL AMOUNT", money(totalAmount)]],
    footer: [SHOP_NAME],
  };
}

export function categoryListReceipt({ categoryLabel, items = [], withColors = true }) {
  const totalQty = items.reduce((sum, item) => sum + (Number(item.total_quantity) || 0), 0);
  const totalAmount = items.reduce((sum, item) => sum + (Number(item.total_amount) || 0), 0);
  return {
    title: SHOP_NAME,
    subtitle: `${categoryLabel} — List`,
    subtitleBold: true, // category name as a bold heading
    skipTotalsDivider: true, // category-end dotted line + 1" gap already leads into totals
    meta: [["Date", todayLabel()], ["Items", String(items.length)]],
    blocks: items.map((item, i) => {
      const qty = Number(item.total_quantity) || 0;
      const colorLine = withColors
        ? Object.entries(item.color_quantities || {})
            .filter(([, q]) => Number(q) > 0)
            .map(([color, q]) => `${color} ${q}`)
            .join(", ")
        : "";
      const isLast = i === items.length - 1;
      return {
        heading: item.name, // bold item name
        rows: [[colorLine, `${qty} qty`]], // compact comma-separated colors + total qty
        dividerAfter: true, // dotted line after this item's colors
        gapAfter: isLast ? 210 : 6, // 1" gap only at category end (after last item)
      };
    }),
    totals: [["TOTAL QTY", String(totalQty)], ["TOTAL AMOUNT", money(totalAmount)]],
    footer: [SHOP_NAME],
  };
}

export function shoppingListReceipt({ groups = [] }) {
  const totalQty = groups.reduce(
    (sum, group) => sum + group.itemGroups.reduce((s, g) => s + g.colorEntries.reduce((q, e) => q + (Number(e.qty) || 0), 0), 0),
    0
  );
  return {
    title: SHOP_NAME,
    subtitle: "Shopping List",
    meta: [["Date", todayLabel()]],
    blocks: groups.map((group) => ({
      heading: group.label,
      rows: group.itemGroups.flatMap((itemGroup) => [
        [itemGroup.item.name, String(itemGroup.colorEntries.reduce((s, e) => s + (Number(e.qty) || 0), 0))],
        ...itemGroup.colorEntries.map((entry) => [`   ${entry.color}`, String(entry.qty)]),
      ]),
    })),
    totals: [["TOTAL QTY", String(totalQty)]],
    footer: [SHOP_NAME],
  };
}

export function printerTestReceipt() {
  return {
    title: SHOP_NAME,
    subtitle: "Printer Test",
    meta: [["Time", new Date().toLocaleString()]],
    blocks: [
      { heading: "Test lines", rows: [["Lace — Red", "10"], ["دھاگہ — نیلا", "5"]] },
    ],
    totals: [["TOTAL", "15"]],
    footer: ["Printer theek chal raha hai", SHOP_NAME],
  };
}

/** Taqseem (distribution): what was bought and how much goes to each shop. */
export function distributionReceipt({ dateLabel, groups = [] }) {
  const totalPieces = groups.reduce(
    (sum, group) => sum + group.colors.reduce((s, colorRow) => s + (Number(colorRow.total) || 0), 0),
    0
  );
  return {
    title: SHOP_NAME,
    subtitle: "Taqseem — Distribution",
    meta: [["Date", dateLabel || todayLabel()], ["Items", String(groups.length)]],
    blocks: groups.map((group) => ({
      heading: group.name,
      rows: group.colors.flatMap((colorRow) => [
        [colorRow.color || "—", String(Number(colorRow.total) || 0)],
        ...(colorRow.branches.length > 1
          ? [[`   ${colorRow.branches.map((b) => `${b.label} ${Number(b.qty) || 0}`).join("  ·  ")}`, ""]]
          : []),
      ]),
    })),
    totals: [["TOTAL PIECES", String(totalPieces)]],
    footer: [SHOP_NAME],
  };
}