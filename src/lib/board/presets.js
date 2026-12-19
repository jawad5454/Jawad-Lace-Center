/** Dukan ke board (print) ke size, rang aur default matn. */

export const BOARD_SIZES = [
  { key: "banner", label: "بینر (چوڑا)", w: 1400, h: 900, landscape: true, layout: "hero" },
  { key: "poster", label: "پوسٹر (A4)", w: 1000, h: 1414, landscape: false, layout: "hero" },
  { key: "square", label: "مربع (واٹس ایپ)", w: 1080, h: 1080, landscape: false, layout: "hero" },
  { key: "strip", label: "تیر سٹرپ (دیوار/دروازہ)", w: 1600, h: 420, landscape: true, layout: "strip" },
  { key: "flyer", label: "پرچہ (ہاتھ میں)", w: 800, h: 1130, landscape: false, layout: "flyer" },
];

export const BOARD_THEMES = [
  { key: "royal", label: "شاہی سبز", bg: ["#052e21", "#0b5138"], accent: "#f4c95d", text: "#fdf8ec", soft: "#d5e4dc" },
  { key: "maroon", label: "لعل و سونا", bg: ["#3d0a12", "#7d1424"], accent: "#ffd166", text: "#fff6ee", soft: "#f2d3cb" },
  { key: "night", label: "سیاہ و سونا", bg: ["#0a0a0f", "#20202b"], accent: "#e9c45f", text: "#f8f5eb", soft: "#cbc8bd" },
];

export const BOARD_ARROWS = [
  { key: "right", label: "دائیں" },
  { key: "left", label: "بائیں" },
  { key: "up", label: "اوپر" },
  { key: "down", label: "نیچے" },
  { key: "reader", label: "پڑھنے والے کی طرف" },
  { key: "none", label: "بغیر نشان" },
];

/**
 * Raste ka kit — purani dukan se nayi dukan tak (وپس → دائیں موڑ → چند قدم آگے → بائیں ہاتھ پر).
 * Har piece ki apni jagah aur apna تیر hai.
 */
export const ROUTE_KIT = [
  {
    key: "old_shop",
    label: "1 · پرانی دکان",
    where: "پرانی دکان کے دروازے پر یا ساتھ والی دیوار پر، آنکھ کی سطح (تقریباً 5 فٹ)۔ یہاں واپس/بائیں طرف 3D تیر — گاہک کو پیچھے (مشرق) جانے کا اشارہ ملے گا۔",
    patch: {
      kit: "old_shop",
      size: "flyer",
      arrow: "left",
      headline: "جواد لیس سینٹر یہیں سے مشرق کی طرف منتقل ہو گیا",
      line: "چند قدم واپس (مشرق) جا کر دائیں مڑیں، پھر چند قدم آگے بائیں ہاتھ (مشرق) پر",
    },
  },
  {
    key: "turn",
    label: "2 · دائیں موڑ (اصل تیر)",
    where: "موڑ سے 2–3 قدم پہلے والی دیوار پر اور بالکل موڑ پر (ستون/دیوار) — دونوں جگہ، آنکھ کی سطح۔ گاہک مشرق کی طرف (واپس) چل رہا ہوتا ہے، اُس کے دائیں = جنوب — اسی لیے یہ تیر دائیں طرف ہے۔",
    patch: {
      kit: "turn",
      size: "strip",
      arrow: "right",
      headline: "یہاں سے دائیں (جنوب) مڑیں",
      line: "جنوب کی طرف چند قدم آگے، بائیں ہاتھ (مشرق) پر جواد لیس سینٹر",
    },
  },
  {
    key: "last_stretch",
    label: "3 · آخری چند قدم",
    where: "دائیں موڑ کے بعد سیدھی گلی (جنوب) میں، دکان سے 20–30 قدم پہلے، سامنے والی دیوار پر۔ گاہک جنوب کی طرف چل رہا ہے، اُس کا بایاں ہاتھ = مشرق — دکان وہیں ہے۔",
    patch: {
      kit: "last_stretch",
      size: "strip",
      arrow: "left",
      headline: "بائیں ہاتھ (مشرق) پر — جواد لیس سینٹر",
      line: "بس چند قدم آگے",
    },
  },
  {
    key: "new_shop",
    label: "4 · نئی دکان کا بورڈ",
    where: "نئی دکان کے دروازے کے اوپر یا سامنے، دور سے نظر آنے والی جگہ — گاہک یقین کر لے کہ یہی دکان ہے۔",
    patch: {
      kit: "new_shop",
      size: "banner",
      arrow: "up",
      headline: "یہی ہے جواد لیس سینٹر",
      line: "دائیں موڑ (جنوب) سے چند قدم آگے، بائیں ہاتھ (مشرق) پر",
    },
  },
];

export const BOARD_DEFAULT = {
  shop: "جواد لیس سینٹر",
  headline: "ہماری نئی دکان اِسی طرف کچھ قدم آگے ہے",
  line: "مہربانی فرما کر نئی دکان پر تشریف لائیں",
  address: "",
  phone: "",
  size: "banner",
  theme: "royal",
  arrow: "right",
  arrow_angle: 0,
  arrow_depth: 12,
  arrow_pop: 18,
  arrow_out: 0,
  beam: 55,
  beam_angle: 0,
  beam_length: 100,
  footsteps: 5,
  trail_angle: 0,
  ribbon_angle: 358,
  ribbon_place: "top",
  ribbon_scale: 100,
  seal_angle: 350,
  seal_scale: 100,
  urgency_on: true,
  urgency_text: "پرانی جگہ بند — اب صرف نئی دکان پر",
  offer_on: false,
  offer_text: "یہ پرچہ دکھائیں / 5% رعایت",
};

const KEY = "jawad_board_v1";

export function loadBoard() {
  try {
    return { ...BOARD_DEFAULT, ...JSON.parse(localStorage.getItem(KEY) || "{}") };
  } catch (error) {
    return BOARD_DEFAULT;
  }
}

export function saveBoard(data) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (error) {
    // storage band ho to koi harj nahi, matn sirf is session mein rehta hai
  }
}

export const getBoardSize = (key) => BOARD_SIZES.find((s) => s.key === key) || BOARD_SIZES[0];
export const getBoardTheme = (key) => BOARD_THEMES.find((t) => t.key === key) || BOARD_THEMES[0];