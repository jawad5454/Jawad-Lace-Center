import { base44 } from "@/api/base44Client";

export const DEFAULT_SETTINGS = {
  language: "english",
  volume_step: 1,
  long_press_action: "navigate",
  long_press_step: 10,
  auto_advance_delay: 800,
  voice_waiting_delay: 5000,
  color_steps: {},
  swipe_threshold: 120,
  volume_button_action: "navigate",
  sort_mode: "default",
  show_splash_ad: false,
  splash_duration_sec: 4,
  header_text: "Jawad Lace",
  header_subtext: "Lace Center",
  show_header_text: true,
};

export async function loadSettings() {
  try {
    const records = await base44.entities.AppSettings.filter({}, "-created_date", 1);
    if (records.length > 0) {
      const settings = { ...DEFAULT_SETTINGS, ...records[0] };
      try { localStorage.setItem("swipe_threshold", String(settings.swipe_threshold || 120)); } catch (e) {}
      try { localStorage.setItem("sort_mode", settings.sort_mode || "default"); } catch (e) {}
      return settings;
    }
  } catch (e) {}
  return { ...DEFAULT_SETTINGS };
}

export async function saveSettings(settings) {
  try {
    const records = await base44.entities.AppSettings.filter({}, "-created_date", 1);
    const data = { ...DEFAULT_SETTINGS, ...settings };
    if (records.length > 0) {
      return await base44.entities.AppSettings.update(records[0].id, data);
    } else {
      return await base44.entities.AppSettings.create(data);
    }
  } catch (e) {}
}