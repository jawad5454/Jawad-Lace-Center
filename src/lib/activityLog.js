import { db, setSuppressLogging } from "@/lib/offlineDb";

// Built-in fields that the server owns — strip them when recreating a deleted record.
const STRIP_FIELDS = new Set(["id", "created_date", "updated_date", "created_by_id"]);

function cleanRecord(record) {
  if (!record || typeof record !== "object") return {};
  const out = {};
  for (const [k, v] of Object.entries(record)) {
    if (!STRIP_FIELDS.has(k)) out[k] = v;
  }
  return out;
}

// Undo a single activity — reverses the original action.
export async function undoActivity(activity) {
  const { entity_type, action, record_id, snapshot_before, snapshot_after } = activity;
  setSuppressLogging(true);
  try {
    if (action === "create") {
      const id = snapshot_after?.id || record_id;
      if (id) await db[entity_type].delete(id);
    } else if (action === "update") {
      // Restore the exact fields that were present before the update (#1).
      // snapshot_before holds the full pre-update record; strip server fields and overwrite.
      if (snapshot_before && Object.keys(snapshot_before).length > 0) {
        await db[entity_type].update(record_id, cleanRecord(snapshot_before));
      } else {
        return { success: false, error: "No snapshot of the previous state — cannot safely undo this update" };
      }
    } else if (action === "delete") {
      // Recreate with the SAME id so child records (OrderLineItem etc.) still link (#2).
      if (snapshot_before) {
        const restored = cleanRecord(snapshot_before);
        try {
          await db[entity_type].create({ ...restored, id: record_id });
        } catch (e) {
          // If server rejects the fixed id, create without it and warn.
          await db[entity_type].create(restored);
          return { success: true, warning: "Record recreated with a new ID — linked child records may need manual reattachment" };
        }
      }
    }
    await db.ActivityLog.update(activity.id, { is_undone: true });
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message || String(e) };
  } finally {
    setSuppressLogging(false);
  }
}

// Redo an activity that was previously undone — re-applies the original action.
export async function redoActivity(activity) {
  const { entity_type, action, record_id, snapshot_before, snapshot_after } = activity;
  setSuppressLogging(true);
  try {
    if (action === "create") {
      if (snapshot_after) await db[entity_type].create(cleanRecord(snapshot_after));
    } else if (action === "update") {
      if (snapshot_after) await db[entity_type].update(record_id, cleanRecord(snapshot_after));
    } else if (action === "delete") {
      // For redo of a delete, try the original id first; it may have been recreated by undo.
      if (record_id) await db[entity_type].delete(record_id);
    }
    await db.ActivityLog.update(activity.id, { is_undone: false });
    return { success: true };
  } catch (e) {
    return { success: false, error: e.message || String(e) };
  } finally {
    setSuppressLogging(false);
  }
}

// Human-readable label for an activity, used in the History page.
export function activityLabel(activity) {
  const { action, entity_type, snapshot_after, snapshot_before } = activity;
  const record = snapshot_after || snapshot_before || {};
  const name =
    record.name ||
    record.customer_name ||
    record.party_name ||
    record.item_name ||
    record.title ||
    record.to_account_name ||
    record.from_account_name ||
    (record.id ? `#${String(record.id).slice(-6).toUpperCase()}` : entity_type);
  const verbs = { create: "Created", update: "Updated", delete: "Deleted" };
  return `${verbs[action] || action} ${entity_type}: ${name}`;
}