import { base44 } from "@/api/base44Client";
import { db } from "@/lib/offlineDb";

// NOTE: Customer orders (Online/New) are intentionally decoupled from stock.
// Confirming, cancelling, or deleting an order does NOT change StockItem
// quantities or stock value — stock is managed manually via inventory only.

// Create a Hisab income transaction when an order is marked paid.
// Returns the created transaction id (or null).
export async function createOrderPayment(order, accounts) {
  // Prefer "Alburaq" account, else first asset account.
  const toAccount =
    accounts.find((a) => a.kind === "shop" || a.name === "Alburaq") ||
    accounts.find((a) => a.role === "asset");
  if (!toAccount) return null;
  try {
    const tx = await base44.entities.HisabTransaction.create({
      type: "income",
      to_account_id: toAccount.id,
      to_account_name: toAccount.name,
      amount: Number(order.total) || 0,
      category: "Order Sale",
      note: `Order: ${order.customer_name || ""}`,
      date: order.date,
    });
    return tx.id;
  } catch (e) {
    return null;
  }
}

// Reverse the hisab income created for an order (on cancel after payment).
export async function reverseOrderPayment(order) {
  if (!order.linked_hisab_tx_id) return;
  try { await base44.entities.HisabTransaction.delete(order.linked_hisab_tx_id); } catch (e) {}
}

export const todayISO = () => new Date().toISOString().slice(0, 10);

// Customer-facing prices: retail (parchoon) and wholesale.
// Buying price (item.price) is owner-only and never shown to customers.
// Only explicitly set retail/wholesale prices are used — no buying-price fallback.
export const customerPrices = (item) => {
  return {
    retail: Number(item?.retail_price) || 0,
    wholesale: Number(item?.wholesale_price) || 0,
  };
};

export const STATUS_META = {
  pending: { label: "Pending", labelUr: "زیرِ التواء", color: "#f59e0b", bg: "#fffbeb" },
  confirmed: { label: "Confirmed", labelUr: "تصدیق شدہ", color: "#3b82f6", bg: "#eff6ff" },
  dispatched: { label: "Dispatched", labelUr: "روانہ", color: "#8b5cf6", bg: "#f5f3ff" },
  delivered: { label: "Delivered", labelUr: "تسلیم", color: "#10b981", bg: "#ecfdf5" },
  cancelled: { label: "Cancelled", labelUr: "منسوخ", color: "#ef4444", bg: "#fef2f2" },
};

export const ORDER_STATUSES = ["pending", "confirmed", "dispatched", "delivered", "cancelled"];

// Staff contacts for WhatsApp order alerts
export const STAFF_CONTACTS = {
  proprietor: { name: "Jawad Ahmad", phone: "03041919561" },
  salesman: { name: "Hamad Ahmad", phone: "03265332643" },
};

// Normalize a Pakistani phone number to international format (92XXXXXXXXX)
export const normalizePhone = (phone) => {
  let num = (phone || "").replace(/[^0-9]/g, "");
  if (num.startsWith("00")) num = num.slice(2);
  if (num.startsWith("92")) return num;
  if (num.startsWith("0")) return "92" + num.slice(1);
  return "92" + num;
};

// Build a WhatsApp click-to-chat URL with a prefilled message
export const buildWhatsAppLink = (phone, message) => {
  const num = normalizePhone(phone);
  return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
};

// Build an order alert message for WhatsApp
export const buildOrderAlertMessage = (order, lines = []) => {
  const orderNum = (order.id || "").slice(-8).toUpperCase();
  let msg = `*Jawad Lace Center — Order*\n\n`;
  msg += `Customer: ${order.customer_name || "—"}\n`;
  msg += `Phone: ${order.customer_phone || "—"}\n`;
  msg += `Order #: ${orderNum}\n`;
  msg += `Date: ${order.date || ""}\n\n`;
  msg += `*Items:*\n`;
  lines.forEach((c, i) => {
    const color = c.color ? ` (${c.color})` : "";
    msg += `${i + 1}. ${c.item_name}${color} ×${c.qty} = Rs ${Number(c.line_total || 0).toLocaleString()}\n`;
  });
  msg += `\n*Total: Rs ${Number(order.total || 0).toLocaleString()}*\n\n`;
  msg += `View: ${window.location.origin}/orders/${order.id}`;
  return msg;
};

// Build a WhatsApp link to notify a staff member about an order
export const buildStaffAlertLink = (order, lines, recipientKey) => {
  const contact = STAFF_CONTACTS[recipientKey];
  if (!contact) return null;
  return buildWhatsAppLink(contact.phone, buildOrderAlertMessage(order, lines));
};

// Reserve stock when an order is confirmed — reduces StockItem color quantities.
export async function reserveStock(lines) {
  for (const line of lines) {
    if (!line.item_id) continue;
    try {
      const item = await db.StockItem.get(line.item_id);
      if (!item || !item.color_quantities) continue;
      const color = line.color || "";
      const currentQty = Number(item.color_quantities[color]) || 0;
      const newColorQuantities = { ...item.color_quantities, [color]: Math.max(0, currentQty - (Number(line.qty) || 0)) };
      const totalQty = Object.values(newColorQuantities).reduce((s, q) => s + (Number(q) || 0), 0);
      await db.StockItem.update(line.item_id, {
        color_quantities: newColorQuantities,
        total_quantity: totalQty,
        total_amount: totalQty * (Number(item.price) || 0),
      });
    } catch (e) {}
  }
}

// Release stock back when a confirmed order is cancelled or deleted.
export async function releaseStock(lines) {
  for (const line of lines) {
    if (!line.item_id) continue;
    try {
      const item = await db.StockItem.get(line.item_id);
      if (!item || !item.color_quantities) continue;
      const color = line.color || "";
      const currentQty = Number(item.color_quantities[color]) || 0;
      const newColorQuantities = { ...item.color_quantities, [color]: currentQty + (Number(line.qty) || 0) };
      const totalQty = Object.values(newColorQuantities).reduce((s, q) => s + (Number(q) || 0), 0);
      await db.StockItem.update(line.item_id, {
        color_quantities: newColorQuantities,
        total_quantity: totalQty,
        total_amount: totalQty * (Number(item.price) || 0),
      });
    } catch (e) {}
  }
}