import { base44 } from "@/api/base44Client";

const BRANCH_NO_1_NAME = "Branch No 1";

/**
 * One-time migration: assign all StockItems with EMPTY branch_id to a
 * newly created (or existing) "Branch No 1" branch. Guarded by an
 * AppSettings flag so it only runs once per workspace.
 *
 * NOTE: Items from DELETED branches (orphaned branch_id pointing to a
 * non-existent branch) are intentionally NOT reassigned — they are copies
 * and reassigning them would create duplicates on Branch No 1.
 *
 * Returns the Branch No 1 record (or null on failure).
 */
export async function runBranchMigration() {
  try {
    const settings = await base44.entities.AppSettings.filter({}, "-created_date", 1);
    const existing = settings[0];
    if (existing?.branch_migration_done) return null;

    const branches = await base44.entities.Branch.list("-created_date", 50);
    let branchNo1 = branches.find((b) => b.name === BRANCH_NO_1_NAME);
    if (!branchNo1) {
      branchNo1 = await base44.entities.Branch.create({ name: BRANCH_NO_1_NAME });
    }

    // Only assign items with truly EMPTY branch_id (never assigned to any branch).
    // Do NOT touch items whose branch_id points to a deleted/orphaned branch.
    const rawAll = await base44.entities.StockItem.list("-created_date", 500);
    const allItems = Array.isArray(rawAll) ? rawAll : (rawAll && rawAll.items) || [];
    const unassigned = allItems.filter((i) => !i.branch_id);
    if (unassigned.length > 0) {
      for (let i = 0; i < unassigned.length; i += 100) {
        const batch = unassigned.slice(i, i + 100);
        await base44.entities.StockItem.bulkUpdate(
          batch.map((item) => ({ id: item.id, branch_id: branchNo1.id }))
        );
      }
    }

    if (existing) {
      await base44.entities.AppSettings.update(existing.id, { ...existing, branch_migration_done: true });
    } else {
      await base44.entities.AppSettings.create({ language: "english", branch_migration_done: true });
    }

    return branchNo1;
  } catch (e) {
    return null;
  }
}