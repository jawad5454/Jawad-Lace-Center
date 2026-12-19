import { useAuth } from "@/lib/AuthContext";

export const ROLES = { ADMIN: "admin", STAFF: "staff", USER: "user" };

// Single hook for all role-based permission checks.
// admin  = full control (add/edit/delete everything, backdate entries)
// staff  = view everything + add quantities/entries (today only), NO edit/delete of existing records
// user   = customer (online store only — redirected at the route level)
export function usePermissions() {
  const { user } = useAuth();
  const role = user?.role || null;
  return {
    role,
    isAdmin: role === "admin",
    isStaff: role === "staff",
    isUser: role === "user",
    // Manage = structural changes (add/edit/delete items, prices, categories, accounts, settings)
    canManage: role === "admin",
    // Edit existing records
    canEdit: role === "admin",
    // Delete records
    canDelete: role === "admin",
    // Create entries (hisab, khata, orders, purchases) — admin only; staff just updates stock quantities
    canCreateEntries: role === "admin",
    // Add new stock items / parties / accounts / categories
    canCreateRecords: role === "admin",
  };
}