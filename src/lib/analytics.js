import { base44 } from "@/api/base44Client";

const STORAGE_KEY = "stockmaster_analytics";
const MAX_EVENTS = 500;

export function trackEvent(eventName, properties = {}) {
  const event = { name: eventName, properties, timestamp: Date.now() };
  try {
    const events = JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]");
    events.push(event);
    if (events.length > MAX_EVENTS) events.splice(0, events.length - MAX_EVENTS);
    localStorage.setItem(STORAGE_KEY, JSON.stringify(events));
  } catch (e) {}
  try { base44.analytics.track({ eventName, properties }); } catch (e) {}
}

export function getEvents() {
  try { return JSON.parse(localStorage.getItem(STORAGE_KEY) || "[]"); } catch (e) { return []; }
}

export function getUsageSummary() {
  const events = getEvents();
  if (events.length === 0) return null;
  const counts = {};
  events.forEach((e) => { counts[e.name] = (counts[e.name] || 0) + 1; });
  const featureCounts = Object.entries(counts).filter(([k]) => !k.startsWith("page_view")).sort((a, b) => b[1] - a[1]);
  const pageViews = Object.entries(counts).filter(([k]) => k.startsWith("page_view")).sort((a, b) => b[1] - a[1]);
  return { totalEvents: events.length, featureCounts, pageViews };
}

export function clearAnalytics() {
  try { localStorage.removeItem(STORAGE_KEY); } catch (e) {}
}