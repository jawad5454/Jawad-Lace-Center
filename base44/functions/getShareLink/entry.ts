import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Public share link endpoint — returns partnership summary data for a valid token.
// Token is the access check (long random string). No login required.
// Enforces revocation and expiry before returning any data.
// Always returns 200 so the frontend can read error messages without catching.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);
    const body = await req.json().catch(() => ({}));
    const { token } = body;

    if (!token) return Response.json({ error: 'token is required' });

    const links = await base44.asServiceRole.entities.ShareLink.filter({ token }, { limit: 1 });
    const link = (links.items || [])[0];

    if (!link) return Response.json({ error: 'Link not found' });
    if (link.is_revoked) return Response.json({ error: 'This link has been revoked' });

    if (link.expires_date) {
      if (new Date(link.expires_date) < new Date()) {
        return Response.json({ error: 'This link has expired' });
      }
    }

    const [business, partners, periods] = await Promise.all([
      base44.asServiceRole.entities.PartnershipBusiness.get(link.business_id).catch(() => null),
      base44.asServiceRole.entities.PartnerMembership.filter({ business_id: link.business_id }, { sort: "sort_order", limit: 50 }),
      base44.asServiceRole.entities.ProfitPeriod.filter({ business_id: link.business_id, status: "finalized" }, { sort: "-period_date", limit: 12 }),
    ]);

    const exposed = link.exposed_fields || [];
    const summary = { business_name: business?.name || "", label: link.label || "" };

    if (exposed.includes("capital")) summary.total_capital = business?.total_capital || 0;
    if (exposed.includes("partners")) {
      summary.partners = (partners.items || []).map(p => ({
        name: p.partner_name, type: p.partner_type, share_pct: p.share_pct, current_capital: p.current_capital,
      }));
    }

    const allPeriods = periods.items || [];
    if (exposed.includes("pl_pct")) {
      const totalCapital = business?.total_capital || 1;
      const latest = allPeriods[0];
      summary.pl_pct = latest ? (latest.net_profit / totalCapital * 100) : 0;
    }
    if (exposed.includes("daily_pl")) {
      const daily = allPeriods.filter(p => p.period_type === "daily");
      summary.daily_pl = daily[0]?.net_profit || 0;
    }
    if (exposed.includes("monthly_pl")) {
      const monthly = allPeriods.filter(p => p.period_type === "monthly");
      summary.monthly_pl = monthly[0]?.net_profit || 0;
    }

    return Response.json({ summary, exposed_fields: exposed });
  } catch (error) {
    return Response.json({ error: 'Something went wrong' });
  }
}