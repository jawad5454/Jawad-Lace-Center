import { createClientFromRequest } from 'npm:@base44/sdk@0.8.54';

// Public splash ad endpoint — returns splash settings + active splash ad.
// Uses service role so it works for ALL users (logged-out, regular, admin).
// AppSettings read is admin/staff-only, so direct client queries fail for
// non-admin users — this function bypasses that safely.
export default async function(req) {
  try {
    const base44 = createClientFromRequest(req);

    const settingsRecs = await base44.asServiceRole.entities.AppSettings.filter({}, { sort: "-created_date", limit: 1 });
    const settings = (settingsRecs.items || [])[0];
    if (!settings?.show_splash_ad) return Response.json({ show: false });

    const res = await base44.asServiceRole.entities.Advertisement.filter(
      { is_active: true, placement: "splash" },
      { sort: "sort_order", limit: 1 }
    );
    const ad = (res.items || [])[0];
    if (!ad) return Response.json({ show: false });

    return Response.json({
      show: true,
      duration_sec: settings.splash_duration_sec || 4,
      ad: {
        title: ad.title,
        subtitle: ad.subtitle,
        cta_text: ad.cta_text,
        cta_url: ad.cta_url,
        media_type: ad.media_type,
        media_url: ad.media_url,
        bg_overlay: ad.bg_overlay,
      },
    });
  } catch (error) {
    return Response.json({ show: false });
  }
}