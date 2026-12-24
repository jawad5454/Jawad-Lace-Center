import { useEffect, useState } from "react";
import { useInfiniteQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import { base44 } from "@/api/base44Client";

const BRANCH_NO_1_NAME = "Branch No 1";

// Fetch Branch No 1 dynamically — never hardcode the id, since branches can be
// deleted and recreated with new ids (which would silently break the catalogue).
export default function useOnlineCatalogue(search, category) {
  const client = useQueryClient();
  const [term, setTerm] = useState(search);
  useEffect(() => { const timer = setTimeout(() => setTerm(search.trim()), 250); return () => clearTimeout(timer); }, [search]);

  const branchQuery = useQuery({
    queryKey: ["branch-no-1"],
    queryFn: async () => {
      const res = await base44.entities.Branch.filter({ name: BRANCH_NO_1_NAME }, "-created_date", 1);
      const branches = Array.isArray(res) ? res : (res && res.items) || [];
      return branches[0] || null;
    },
    staleTime: 5 * 60 * 1000,
  });
  const branchId = branchQuery.data?.id || "";

  // Catalog items via backend function (service role) — RLS-locked StockItem is not
  // directly readable by anonymous users; the function returns only safe fields.
  const catalogue = useInfiniteQuery({
    queryKey: ["online-catalogue", term, category, branchId],
    initialPageParam: undefined,
    enabled: !!branchId,
    queryFn: async ({ pageParam }) => {
      const res = await base44.functions.invoke("getOnlineCatalog", {
        branch_id: branchId,
        category,
        search: term,
        cursor: pageParam,
        limit: 50,
      });
      return res.data;
    },
    getNextPageParam: (page) => page?.has_more ? page.next_cursor : undefined,
  });

  const categories = useQuery({
    queryKey: ["online-categories", branchId],
    enabled: !!branchId,
    queryFn: async () => {
      const res = await base44.functions.invoke("getOnlineCatalog", {
        branch_id: branchId,
        distinct: "category",
      });
      return { items: res.data?.items || [] };
    },
  });

  // Best-effort realtime refresh — subscription may not fire for anonymous users
  // (StockItem read is RLS-locked). That's fine; the page refreshes on next visit.
  useEffect(() => {
    if (!branchId) return;
    try {
      return base44.entities.StockItem.subscribe((event) => {
        if (!event.data?.branch_id || event.data.branch_id === branchId) {
          client.invalidateQueries({ queryKey: ["online-catalogue"] });
          client.invalidateQueries({ queryKey: ["online-categories"] });
        }
      });
    } catch (e) { return; }
  }, [client, branchId]);

  return {
    ...catalogue,
    items: catalogue.data?.pages.flatMap((page) => page?.items || []) || [],
    categories: ["ALL", ...(categories.data?.items || []).filter(Boolean).sort()],
  };
}