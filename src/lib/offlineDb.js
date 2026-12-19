import { base44 } from "@/api/base44Client";

/**
 * App-wide offline layer.
 * Reads — the result of every list / filter / get is kept on the phone, so
 *   pages open and work without internet.
 * Writes — if the server can't be reached the change is kept on the phone and
 *   pushed the moment internet returns; records that point at each other
 *   (order + its lines, party + its entries) are linked up automatically.
 * StockItem and PurchaseEntry keep their own, more precise offline handling
 * (quantity sync + purchase queue), so they are passed straight through.
 */
const LISTS_PREFIX = "stockMaster_offline_lists_";
const TASK_KEY = "stockMaster_offline_tasks";
const SYNC_INTERVAL = 10000;
const RAW_ENTITIES = new Set(["StockItem", "PurchaseEntry", "User"]);

// When true, write operations skip activity logging (used by undo/redo).
let suppressLogging = false;
export function setSuppressLogging(v) { suppressLogging = v; }

let started = false;
const listeners = new Map();
const apiCache = new Map();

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

const newId = (prefix) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
const isLocalId = (id) => typeof id === "string" && id.startsWith("pending_");
const callKey = (kind, args) => `${kind}:${JSON.stringify(args)}`;

function readTasks() { return readJSON(TASK_KEY, []); }
function writeTasks(list) { writeJSON(TASK_KEY, list); }
function readLists(entity) { return readJSON(LISTS_PREFIX + entity, {}); }
function writeLists(entity, map) { writeJSON(LISTS_PREFIX + entity, map); }

/** Cache entry = { q: the query it came from, records: [...] }. */
function normalizeEntry(entry) {
  if (Array.isArray(entry)) return { q: null, records: entry };
  return { q: entry?.q || null, records: entry?.records || [] };
}

function patchLists(entity, patch) {
  const map = readLists(entity);
  Object.keys(map).forEach((key) => {
    const { q, records } = normalizeEntry(map[key]);
    map[key] = { q, records: patch(records, q) };
  });
  writeLists(entity, map);
}

const addRecord = (records, record, q) => (
  q && !matchesQuery(record, q) ? records : [record, ...records.filter((r) => r.id !== record.id)]
);

export function subscribeLocal(entity, listener) {
  if (!listeners.has(entity)) listeners.set(entity, new Set());
  listeners.get(entity).add(listener);
  return () => { listeners.get(entity)?.delete(listener); };
}

function notify(entity) {
  const set = listeners.get(entity);
  if (set) set.forEach((listener) => listener());
}

function notifyAll() {
  listeners.forEach((set) => set.forEach((listener) => listener()));
}

/** Simple local query match (equality, $in, $ne) used for offline records. */
function matchesQuery(record, query) {
  if (!query) return true;
  return Object.entries(query).every(([key, value]) => {
    if (value && typeof value === "object" && !Array.isArray(value)) {
      if (Array.isArray(value.$in)) return value.$in.includes(record[key]);
      if (value.$ne !== undefined) return record[key] !== value.$ne;
      return true;
    }
    return record[key] === value;
  });
}

/** Local records = what the server last gave us + everything done offline since. */
function readWithLocal(entity, records, query) {
  const patches = {};
  const deletes = new Set();
  const creates = [];
  readTasks().forEach((task) => {
    if (task.entity !== entity) return;
    if (task.op === "create") {
      if (matchesQuery(task.data, query)) creates.push({ ...task.data, id: task.local_id, created_date: task.queued_at, pending: true });
    } else if (task.op === "delete") {
      deletes.add(task.id);
    } else if (task.op === "update") {
      patches[task.id] = { ...(patches[task.id] || {}), ...task.data };
    }
  });
  return [...creates, ...records]
    .map((record) => (patches[record.id] ? { ...record, ...patches[record.id] } : record))
    .filter((record) => !deletes.has(record.id));
}

function mapIds(value, idMap) {
  if (typeof value === "string") return idMap[value] ?? value;
  if (Array.isArray(value)) return value.map((item) => mapIds(item, idMap));
  if (value && typeof value === "object") {
    const out = {};
    Object.keys(value).forEach((key) => { out[key] = mapIds(value[key], idMap); });
    return out;
  }
  return value;
}

function hasUnmappedId(value, idMap) {
  if (typeof value === "string") return isLocalId(value) && !idMap[value];
  if (Array.isArray(value)) return value.some((item) => hasUnmappedId(item, idMap));
  if (value && typeof value === "object") return Object.values(value).some((item) => hasUnmappedId(item, idMap));
  return false;
}

/** Is this id used anywhere inside a record (e.g. order_id)? */
function referencesId(value, id) {
  if (typeof value === "string") return value === id;
  if (Array.isArray(value)) return value.some((item) => referencesId(item, id));
  if (value && typeof value === "object") return Object.values(value).some((item) => referencesId(item, id));
  return false;
}

function addTask(task) {
  let list = readTasks();
  if (task.op === "update") {
    const idx = list.findIndex((t) => t.op === "update" && t.entity === task.entity && t.id === task.id);
    if (idx >= 0) {
      list[idx] = { ...list[idx], data: { ...list[idx].data, ...task.data } };
      writeTasks(list);
      return;
    }
  } else if (task.op === "delete") {
    list = list.filter((t) => !(t.op === "update" && t.entity === task.entity && t.id === task.id));
  }
  list.push(task);
  writeTasks(list);
}

function patchQueuedCreate(entity, localId, data) {
  writeTasks(readTasks().map((task) => (
    task.entity === entity && task.local_id === localId ? { ...task, data: { ...task.data, ...data } } : task
  )));
}

// ---------------------------------------------------------------- reads
async function withCache(entity, key, query, fetcher) {
  try {
    const result = await fetcher();
    const records = Array.isArray(result) ? result : (result && result.items) || [];
    const map = readLists(entity);
    map[key] = { q: query || null, records };
    writeLists(entity, map);
    return readWithLocal(entity, records, query);
  } catch (error) {
    const cached = readLists(entity)[key];
    if (!cached) throw error;
    return readWithLocal(entity, normalizeEntry(cached).records, query);
  }
}

async function dbList(entity, sort, limit) {
  return withCache(entity, callKey("list", [sort, limit]), null, () => base44.entities[entity].list(sort, limit));
}

async function dbFilter(entity, query, sort, limit) {
  return withCache(entity, callKey("filter", [query, sort, limit]), query, () => base44.entities[entity].filter(query, sort, limit));
}

async function dbGet(entity, id) {
  if (isLocalId(id)) {
    const task = readTasks().find((t) => t.entity === entity && t.local_id === id);
    return task ? { ...task.data, id, created_date: task.queued_at, pending: true } : null;
  }
  try {
    const record = await base44.entities[entity].get(id);
    if (record && record.id) {
      patchLists(entity, (list) => (list.some((r) => r.id === record.id) ? list.map((r) => (r.id === record.id ? { ...r, ...record } : r)) : list));
    }
    return record;
  } catch (error) {
    const found = Object.values(readLists(entity)).flatMap((entry) => normalizeEntry(entry).records).find((r) => r.id === id);
    if (found) return found;
    throw error;
  }
}

// ---------------------------------------------------------------- activity log
const SKIP_LOG = new Set(["ActivityLog"]);

// Map: pending_ local ID -> real server ID (populated by syncOfflineTasks).
// Lets writeLog replace local IDs with permanent ones so undo works post-sync.
const idRemap = new Map();
export function rememberIdMap(localId, realId) { if (localId && realId) idRemap.set(localId, realId); }
function resolveId(id) { return (typeof id === "string" && idRemap.has(id)) ? idRemap.get(id) : id; }

// Fetch the FULL record before update/delete (fresh from server) so undo has accurate snapshot.
async function fetchFullRecord(entity, id) {
  if (!id || isLocalId(id)) return null;
  try { return await base44.entities[entity].get(id); }
  catch (e) { return findCachedRecord(entity, id); }
}

function findCachedRecord(entity, id) {
  const map = readLists(entity);
  for (const key of Object.keys(map)) {
    const { records } = normalizeEntry(map[key]);
    const found = records.find((r) => r.id === id);
    if (found) return found;
  }
  return null;
}

function describeAction(entity, action, record) {
  if (!record) return `${action} ${entity}`;
  const name = record.name || record.customer_name || record.party_name || record.item_name || record.title || record.to_account_name || record.from_account_name || (record.id ? `#${String(record.id).slice(-6).toUpperCase()}` : entity);
  const verbs = { create: "Created", update: "Updated", delete: "Deleted" };
  return `${verbs[action] || action} ${entity}: ${name}`;
}

async function writeLog(entity, action, recordId, before, after) {
  if (SKIP_LOG.has(entity) || suppressLogging) return;
  try {
    // Fire-and-forget but swallow ALL errors so it never blocks the main operation.
    base44.entities.ActivityLog.create({
      entity_type: entity,
      record_id: resolveId(recordId) || "",
      action,
      summary: describeAction(entity, action, after || before),
      snapshot_before: before || null,
      snapshot_after: after || null,
    }).catch(() => {});
  } catch (e) {}
}

// ---------------------------------------------------------------- writes
async function dbCreate(entity, data) {
  try {
    const record = await base44.entities[entity].create(data);
    patchLists(entity, (records, q) => addRecord(records, record, q));
    notify(entity);
    writeLog(entity, "create", record.id, null, record);
    return record;
  } catch (error) {
    const task = { task_id: newId("task"), entity, op: "create", local_id: newId("pending"), data, queued_at: new Date().toISOString() };
    writeTasks([...readTasks(), task]);
    notify(entity);
    return { ...data, id: task.local_id, created_date: task.queued_at, pending: true };
  }
}

async function dbCreateMany(entity, dataList) {
  if (!Array.isArray(dataList) || dataList.length === 0) return [];
  try {
    const records = await base44.entities[entity].bulkCreate(dataList);
    const created = Array.isArray(records) ? records : [];
    patchLists(entity, (list, q) => created.reduce((acc, record) => addRecord(acc, record, q), list));
    notify(entity);
    // Log each created record individually so undo covers bulk creates (#4).
    created.forEach((r) => writeLog(entity, "create", r.id, null, r));
    return records;
  } catch (error) {
    const tasks = dataList.map((data) => ({ task_id: newId("task"), entity, op: "create", local_id: newId("pending"), data, queued_at: new Date().toISOString() }));
    writeTasks([...readTasks(), ...tasks]);
    notify(entity);
    return tasks.map((task) => ({ ...task.data, id: task.local_id, created_date: task.queued_at, pending: true }));
  }
}

async function dbUpdate(entity, id, data) {
  let before = findCachedRecord(entity, id);
  if (isLocalId(id)) {
    patchQueuedCreate(entity, id, data);
    notify(entity);
    writeLog(entity, "update", id, before, { ...before, ...data });
    return { id, ...data };
  }
  // Fetch fresh full record BEFORE updating — ensures undo has accurate snapshot (#1).
  // Run in parallel with the patch for speed; only await if cache was missing.
  if (!before) before = await fetchFullRecord(entity, id);
  patchLists(entity, (list) => list.map((r) => (r.id === id ? { ...r, ...data } : r)));
  notify(entity);
  try {
    const result = await base44.entities[entity].update(id, data);
    writeLog(entity, "update", id, before, { ...before, ...data });
    return result;
  } catch (error) {
    addTask({ task_id: newId("task"), entity, op: "update", id, data });
    notify(entity);
    writeLog(entity, "update", id, before, { ...before, ...data });
    return { id, ...data };
  }
}

async function dbBulkUpdate(entity, updates) {
  if (!Array.isArray(updates) || updates.length === 0) return [];
  const byId = {};
  updates.forEach((u) => { byId[u.id] = u; });
  // Capture BEFORE snapshots before patching, so undo works (#4).
  const befores = await Promise.all(updates.map((u) => fetchFullRecord(entity, u.id)));
  patchLists(entity, (list) => list.map((r) => (byId[r.id] ? { ...r, ...byId[r.id] } : r)));
  notify(entity);
  try {
    const result = await base44.entities[entity].bulkUpdate(updates);
    updates.forEach((u, i) => writeLog(entity, "update", u.id, befores[i], { ...(befores[i] || {}), ...u }));
    return result;
  } catch (error) {
    updates.forEach(({ id, ...data }) => addTask({ task_id: newId("task"), entity, op: "update", id, data }));
    notify(entity);
    updates.forEach((u, i) => writeLog(entity, "update", u.id, befores[i], { ...(befores[i] || {}), ...u }));
    return updates;
  }
}

async function dbDelete(entity, id) {
  let before = findCachedRecord(entity, id);
  if (isLocalId(id)) {
    writeTasks(readTasks().filter((task) => (
      task.local_id !== id && !referencesId(task.data, id) && !referencesId(task.query, id)
    )));
    notify(entity);
    writeLog(entity, "delete", id, before, null);
    return;
  }
  // Fetch fresh full record BEFORE deleting — undo needs it to recreate (#1).
  if (!before) before = await fetchFullRecord(entity, id);
  else {
    // Even if cached, do a fresh fetch to capture latest server state (avoid stale snapshot).
    const fresh = await fetchFullRecord(entity, id);
    if (fresh) before = fresh;
  }
  patchLists(entity, (list) => list.filter((r) => r.id !== id));
  notify(entity);
  try {
    await base44.entities[entity].delete(id);
  } catch (error) {
    addTask({ task_id: newId("task"), entity, op: "delete", id });
    notify(entity);
  }
  writeLog(entity, "delete", id, before, null);
}

async function dbDeleteMany(entity, query) {
  // Fetch matching records BEFORE deleting so undo can recreate them (#4).
  let toDelete = [];
  try {
    const res = await base44.entities[entity].filter(query);
    toDelete = Array.isArray(res) ? res : (res && res.items) || [];
  } catch (e) {
    // Fallback: use cached records that match the query.
    toDelete = Object.values(readLists(entity)).flatMap((e) => normalizeEntry(e).records).filter((r) => matchesQuery(r, query));
  }
  patchLists(entity, (list) => list.filter((r) => !matchesQuery(r, query)));
  notify(entity);
  try {
    await base44.entities[entity].deleteMany(query);
    toDelete.forEach((r) => writeLog(entity, "delete", r.id, r, null));
  } catch (error) {
    addTask({ task_id: newId("task"), entity, op: "deleteMany", query });
    notify(entity);
    toDelete.forEach((r) => writeLog(entity, "delete", r.id, r, null));
  }
}

async function dbUpdateMany(entity, query, update) {
  const set = (update && update.$set) || update || {};
  // Fetch matching records BEFORE updating so undo has snapshots (#4).
  let toUpdate = [];
  try {
    const res = await base44.entities[entity].filter(query);
    toUpdate = Array.isArray(res) ? res : (res && res.items) || [];
  } catch (e) {
    toUpdate = Object.values(readLists(entity)).flatMap((e) => normalizeEntry(e).records).filter((r) => matchesQuery(r, query));
  }
  patchLists(entity, (list) => list.map((r) => (matchesQuery(r, query) ? { ...r, ...set } : r)));
  notify(entity);
  try {
    const result = await base44.entities[entity].updateMany(query, update);
    toUpdate.forEach((r) => writeLog(entity, "update", r.id, r, { ...r, ...set }));
    return result;
  } catch (error) {
    addTask({ task_id: newId("task"), entity, op: "updateMany", query, update });
    notify(entity);
    toUpdate.forEach((r) => writeLog(entity, "update", r.id, r, { ...r, ...set }));
  }
}

// ---------------------------------------------------------------- sync
export async function syncOfflineTasks() {
  if (!navigator.onLine) return { synced: 0, remaining: readTasks().length };
  const tasks = readTasks();
  if (tasks.length === 0) return { synced: 0, remaining: 0 };
  const remaining = [];
  const idMap = {};
  const touched = new Set();
  let synced = 0;

  for (const task of tasks) {
    const api = base44.entities[task.entity];
    const targetId = task.id ? idMap[task.id] || task.id : null;
    const payload = task.op === "updateMany"
      ? mapIds(task.update, idMap)
      : task.op === "deleteMany"
        ? mapIds(task.query, idMap)
        : task.op === "update" || task.op === "create"
          ? mapIds(task.data, idMap)
          : null;
    if (hasUnmappedId(payload, idMap) || (targetId && isLocalId(targetId))) {
      remaining.push(task);
      continue;
    }
    try {
      if (task.op === "create") {
        const record = await api.create(payload);
        if (record && record.id) {
          idMap[task.local_id] = record.id;
          rememberIdMap(task.local_id, record.id);
          patchLists(task.entity, (list, q) => addRecord(list.filter((r) => r.id !== task.local_id), record, q));
        }
      } else if (task.op === "update") {
        // Conflict detection (#6): if the server record was modified after our
        // offline edit was queued, skip this update to prevent silently overwriting
        // another user's changes. The task stays in the queue for manual review.
        let conflict = false;
        try {
          const serverRecord = await api.get(targetId);
          if (serverRecord?.updated_date && task.queued_at &&
              new Date(serverRecord.updated_date) > new Date(task.queued_at)) {
            conflict = true;
          }
        } catch (e) { /* record deleted or fetch failed — proceed optimistically */ }
        if (conflict) {
          remaining.push({ ...task, conflict: true });
          touched.add(task.entity);
          continue;
        }
        await api.update(targetId, payload);
      } else if (task.op === "delete") {
        await api.delete(targetId);
        patchLists(task.entity, (list) => list.filter((r) => r.id !== targetId));
      } else if (task.op === "deleteMany") {
        await api.deleteMany(payload);
      } else if (task.op === "updateMany") {
        await api.updateMany(mapIds(task.query, idMap), payload);
      }
      touched.add(task.entity);
      synced++;
    } catch (error) {
      remaining.push(task);
    }
  }

  writeTasks(remaining.map((task) => ({
    ...task,
    id: task.id ? idMap[task.id] || task.id : task.id,
    data: task.data ? mapIds(task.data, idMap) : task.data,
    query: task.query ? mapIds(task.query, idMap) : task.query,
    update: task.update ? mapIds(task.update, idMap) : task.update,
  })));
  touched.forEach(notify);
  if (synced > 0) notifyAll();
  return { synced, remaining: remaining.length };
}

/** Retries the moment internet returns (and periodically as a safety net). */
export function startOfflineSync() {
  if (started) return;
  started = true;
  const run = () => { if (navigator.onLine && readTasks().length > 0) syncOfflineTasks(); };
  window.addEventListener("online", run);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) run(); });
  setInterval(run, SYNC_INTERVAL);
  run();
}

// ---------------------------------------------------------------- db client
const OFFLINE_METHODS = {
  list: dbList,
  filter: dbFilter,
  get: dbGet,
  create: dbCreate,
  bulkCreate: dbCreateMany,
  update: dbUpdate,
  bulkUpdate: dbBulkUpdate,
  delete: dbDelete,
  deleteMany: dbDeleteMany,
  updateMany: dbUpdateMany,
};

// Normalize SDK filter/list results: positional-arg calls may return either
// a plain array (legacy) or a page object {items,...} (newer SDK). Always
// return an array so every call site can use .map/.filter directly.
function normalizeListResult(result) {
  return Array.isArray(result) ? result : (result && result.items) || [];
}

function entityApi(entity) {
  const raw = base44.entities[entity];
  if (RAW_ENTITIES.has(entity)) {
    // RAW entities pass straight through, but wrap filter/list so the return
    // type is always a plain array regardless of SDK version.
    return new Proxy({}, {
      get(_target, method) {
        if (typeof method !== "string") return undefined;
        if (method === "filter" || method === "list") {
          return async (...args) => normalizeListResult(await raw[method](...args));
        }
        const rawMember = raw[method];
        return typeof rawMember === "function" ? rawMember.bind(raw) : rawMember;
      },
    });
  }
  return new Proxy({}, {
    get(_target, method) {
      if (typeof method !== "string") return undefined;
      const handler = OFFLINE_METHODS[method];
      if (handler) return (...args) => handler(entity, ...args);
      const rawMember = raw[method];
      return typeof rawMember === "function" ? rawMember.bind(raw) : rawMember;
    },
  });
}

/** Number of queued writes still waiting for the server. */
export function getPendingTaskCount() {
  return readTasks().length;
}

/** Drop-in for base44.entities with offline reads and writes. */
export const db = new Proxy({}, {
  get(_target, entity) {
    if (typeof entity !== "string") return undefined;
    if (!apiCache.has(entity)) apiCache.set(entity, entityApi(entity));
    return apiCache.get(entity);
  },
});