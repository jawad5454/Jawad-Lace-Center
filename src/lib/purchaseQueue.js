import { base44 } from "@/api/base44Client";

/**
 * Offline layer for kharidari (purchases) and the generated bill.
 * Whatever the shop does without internet — new purchases, "received" ticks,
 * clearing a bill — is kept on the phone and pushed to the server the moment
 * the internet is back, so the purchase list / bill always shows the truth.
 */
const QUEUE_KEY = "stockMaster_pending_purchases"; // purchases not sent yet
const OPS_KEY = "stockMaster_purchase_ops"; // updates / deletes not sent yet
const CACHE_KEY = "stockMaster_purchases_cache"; // server records kept on the phone
const SYNC_INTERVAL = 10000;

let started = false;
const listeners = new Set();

function readJSON(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch (e) {
    return fallback;
  }
}

function writeJSON(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch (e) {}
}

const isPendingId = (id) => typeof id === "string" && id.startsWith("pending_");
const newId = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

function readQueue() { return readJSON(QUEUE_KEY, []); }
function writeQueue(list) { writeJSON(QUEUE_KEY, list); notifyLocalPurchases(); }
function readOps() { return readJSON(OPS_KEY, []); }
function writeOps(list) { writeJSON(OPS_KEY, list); }
function readCache() { return readJSON(CACHE_KEY, []); }
function writeCache(list) { writeJSON(CACHE_KEY, list); }

export function notifyLocalPurchases() {
  const list = readPurchaseEntries();
  listeners.forEach((listener) => listener(list));
}

export function subscribeLocalPurchases(listener) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

/** Phone copy of the purchase list: cached server records + offline ones + offline edits. */
export function readPurchaseEntries() {
  const patches = {};
  const deletes = new Set();
  readOps().forEach((op) => {
    if (op.op === "delete") deletes.add(op.id);
    else patches[op.id] = { ...(patches[op.id] || {}), ...(op.data || {}) };
  });
  const pending = readQueue().map((entry) => ({
    ...entry,
    id: entry.local_id,
    created_date: entry.queued_at,
    pending: true,
  }));
  return [...pending, ...readCache()]
    .map((entry) => (patches[entry.id] ? { ...entry, ...patches[entry.id] } : entry))
    .filter((entry) => !deletes.has(entry.id))
    .sort((a, b) => String(b.created_date || "").localeCompare(String(a.created_date || "")));
}

/** Remember the server list on the phone so the bill opens without internet. */
export function cachePurchaseEntries(list) {
  if (!Array.isArray(list)) return;
  writeCache(list);
  notifyLocalPurchases();
}

/** Keep the phone copy in step with live changes made on other devices. */
export function applyServerPurchaseEvent(event) {
  if (!event || !event.data) return;
  const list = readCache();
  if (event.type === "create") writeCache([event.data, ...list.filter((e) => e.id !== event.data.id)]);
  else if (event.type === "update") writeCache(list.map((e) => (e.id === event.data.id ? { ...e, ...event.data } : e)));
  else if (event.type === "delete") writeCache(list.filter((e) => e.id !== event.data.id));
  notifyLocalPurchases();
}

function upsertCache(record) {
  if (!record || !record.id) return;
  const list = readCache();
  if (list.some((e) => e.id === record.id)) writeCache(list.map((e) => (e.id === record.id ? { ...e, ...record } : e)));
  else writeCache([record, ...list]);
}

function addOp(next) {
  let list = readOps();
  if (next.op === "update") {
    const idx = list.findIndex((o) => o.op === "update" && o.id === next.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], data: { ...list[idx].data, ...next.data } };
      writeOps(list);
      return;
    }
  } else {
    list = list.filter((o) => o.id !== next.id);
  }
  list.push(next);
  writeOps(list);
}

function dropOpIds(opIds) {
  writeOps(readOps().filter((o) => !opIds.includes(o.op_id)));
}

function dropOpsForIds(ids) {
  writeOps(readOps().filter((o) => !ids.includes(o.id)));
}

/** Kharidari marked in Item Details — saved on the phone if there is no network. */
export async function queuePurchase(entry) {
  try {
    const created = await base44.entities.PurchaseEntry.create(entry);
    upsertCache(created);
    notifyLocalPurchases();
    return created;
  } catch (error) {
    const queued = { ...entry, local_id: newId("pending"), queued_at: new Date().toISOString() };
    writeQueue([...readQueue(), queued]);
    return queued;
  }
}

/** "Received at shop" ticks — work offline, sync later. */
export async function patchPurchaseEntries(ids, data) {
  if (!ids || ids.length === 0) return;
  const pendingIds = ids.filter(isPendingId);
  if (pendingIds.length) {
    writeQueue(readQueue().map((entry) => (pendingIds.includes(entry.local_id) ? { ...entry, ...data } : entry)));
  }
  const serverIds = ids.filter((id) => !isPendingId(id));
  if (serverIds.length === 0) return;
  writeCache(readCache().map((e) => (serverIds.includes(e.id) ? { ...e, ...data } : e)));
  const ops = serverIds.map((id) => ({ op_id: newId("op"), op: "update", id, data }));
  ops.forEach(addOp);
  notifyLocalPurchases();
  try {
    await base44.entities.PurchaseEntry.bulkUpdate(serverIds.map((id) => ({ id, ...data })));
    dropOpIds(ops.map((o) => o.op_id));
  } catch (error) {}
}

/** Clear bill — works offline, sync later. */
export async function removePurchaseEntries(ids) {
  if (!ids || ids.length === 0) return;
  const pendingIds = ids.filter(isPendingId);
  if (pendingIds.length) {
    writeQueue(readQueue().filter((entry) => !pendingIds.includes(entry.local_id)));
  }
  const serverIds = ids.filter((id) => !isPendingId(id));
  if (serverIds.length === 0) return;
  writeCache(readCache().filter((e) => !serverIds.includes(e.id)));
  serverIds.forEach((id) => addOp({ op_id: newId("op"), op: "delete", id, data: null }));
  notifyLocalPurchases();
  await Promise.all(serverIds.map(async (id) => {
    try {
      await base44.entities.PurchaseEntry.delete(id);
      dropOpsForIds([id]);
    } catch (error) {}
  }));
}

/** Send everything the phone has been holding. */
export async function syncPurchaseQueue() {
  if (!navigator.onLine) return { synced: 0, remaining: readQueue().length + readOps().length };
  let synced = 0;
  const queue = readQueue();
  if (queue.length) {
    const remaining = [];
    for (const entry of queue) {
      const { local_id, queued_at, ...payload } = entry;
      try {
        const created = await base44.entities.PurchaseEntry.create(payload);
        upsertCache(created);
        synced++;
      } catch (error) {
        remaining.push(entry);
      }
    }
    writeQueue(remaining);
  }
  for (const op of readOps()) {
    try {
      if (op.op === "update") await base44.entities.PurchaseEntry.update(op.id, op.data);
      else await base44.entities.PurchaseEntry.delete(op.id);
      dropOpIds([op.op_id]);
      synced++;
    } catch (error) {}
  }
  notifyLocalPurchases();
  return { synced, remaining: readQueue().length + readOps().length };
}

/** Retries the moment internet returns (and periodically as a safety net). */
export function startPurchaseSync() {
  if (started) return;
  started = true;
  const run = () => {
    if (navigator.onLine && (readQueue().length > 0 || readOps().length > 0)) syncPurchaseQueue();
  };
  window.addEventListener("online", run);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) run(); });
  setInterval(run, SYNC_INTERVAL);
  run();
}