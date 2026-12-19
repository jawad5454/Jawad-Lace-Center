import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Public catalog endpoint — returns only customer-safe fields (name, prices, image, colors).
// Buying price (cost), stock quantities, and cost totals are NEVER exposed.
// Uses service role to bypass RLS since the online order page is public (no login required).
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { branch_id, category, search, cursor, limit, distinct } = body;

    if (!branch_id) return Response.json({ error: 'branch_id is required' }, { status: 400 });

    const query = { branch_id };
    if (category && category !== "ALL") query.category = category;
    if (search) query.name = { $regex: search.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };

    // Distinct categories query (for filter tabs)
    if (distinct) {
      const result = await base44.asServiceRole.entities.StockItem.filter(query, { distinct, limit: 100 });
      return Response.json({ items: result.items || [] });
    }

    // Paginated catalog query
    const result = await base44.asServiceRole.entities.StockItem.filter(query, {
      sort: "sort_order",
      limit: limit || 50,
      cursor: cursor || undefined,
    });

    // Strip sensitive fields — only return what customers need to see and order
    const safeItems = (result.items || []).map(item => ({
      id: item.id,
      name: item.name,
      category: item.category,
      retail_price: item.retail_price,
      wholesale_price: item.wholesale_price,
      image_url: item.image_url,
      color_bg_colors: item.color_bg_colors,
      custom_colors: item.custom_colors,
      removed_colors: item.removed_colors,
      sort_order: item.sort_order,
    }));

    return Response.json({
      items: safeItems,
      next_cursor: result.next_cursor,
      has_more: result.has_more,
    });
  } catch (error) {
    return Response.json({ error: error.message }, { status: 500 });
  }
}