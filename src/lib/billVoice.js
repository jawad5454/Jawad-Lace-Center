// Bill voice helper: spoken line "جالی پانچ دو سو" → { name: "جالی", groups: [5, 200] }
// Sab kuch local — koi credit nahi, koi internet API nahi.

const NUMBER_WORDS = {
  // Urdu
  "صفر": 0, "ایک": 1, "دو": 2, "تین": 3, "چار": 4, "پانچ": 5, "چھ": 6, "چھے": 6, "چھہ": 6, "سات": 7, "آٹھ": 8, "اٹھ": 8, "نو": 9,
  "دس": 10, "گیارہ": 11, "بارہ": 12, "تیرہ": 13, "چودہ": 14, "پندرہ": 15, "سولہ": 16, "سترہ": 17, "اٹھارہ": 18, "انیس": 19,
  "بیس": 20, "اکیس": 21, "اکائیس": 21, "بائیس": 22, "تئیس": 23, "تیئیس": 23, "چوبیس": 24, "پچیس": 25, "چھبیس": 26, "ستائیس": 27,
  "اٹھائیس": 28, "انتیس": 29, "تیس": 30, "اکتیس": 31, "بتیس": 32, "تینتیس": 33, "چونتیس": 34, "پینتیس": 35, "چھتیس": 36,
  "سینتیس": 37, "اڑتیس": 38, "انتالیس": 39, "چالیس": 40, "اکتالیس": 41, "بیالیس": 42, "تینتالیس": 43, "چوالیس": 44,
  "پینتالیس": 45, "چھیالیس": 46, "سینتالیس": 47, "اڑتالیس": 48, "انچاس": 49, "پچاس": 50, "ساٹھ": 60, "ستر": 70, "اسی": 80,
  "نوے": 90, "سو": 100, "ہزار": 1000, "لاکھ": 100000,
  // Roman Urdu
  "ek": 1, "ik": 1, "do": 2, "teen": 3, "tin": 3, "char": 4, "chaar": 4, "panch": 5, "paanch": 5, "punch": 5, "che": 6,
  "chhe": 6, "chhay": 6, "sat": 7, "saat": 7, "aath": 8, "ath": 8, "nau": 9, "das": 10, "bees": 20, "bis": 20,
  "pachas": 50, "pachash": 50, "sau": 100, "hazar": 1000, "hazaar": 1000, "lakh": 100000,
  // English
  "zero": 0, "one": 1, "two": 2, "three": 3, "four": 4, "five": 5, "six": 6, "seven": 7, "eight": 8, "nine": 9,
  "ten": 10, "eleven": 11, "twelve": 12, "thirteen": 13, "fourteen": 14, "fifteen": 15, "sixteen": 16, "seventeen": 17,
  "eighteen": 18, "nineteen": 19, "twenty": 20, "thirty": 30, "forty": 40, "fifty": 50, "sixty": 60, "seventy": 70,
  "eighty": 80, "ninety": 90, "hundred": 100, "thousand": 1000,
};

// Ye lafz naam se hata diye jate hain (number ke beech aayen to number bhi nahi tootta)
const FILLERS = new Set([
  "کا", "کے", "کی", "کو", "میں", "سے", "پر", "اور", "نمبر", "نام", "تعداد", "گنتی", "عدد", "قیمت", "ریٹ",
  "روپے", "روپی", "ٹوٹل", "کل", "کرو", "لکھو", "جی", "پلیز", "ہے", "کیا", "کتنے", "کتنا", "کتنی", "والا", "والے",
  "ka", "ke", "ki", "ko", "kay", "of", "the", "is", "for", "and", "or", "plus", "item", "items", "no", "number",
  "naam", "name", "qty", "quantity", "taydad", "tadaad", "price", "rate", "rupee", "rupees", "roopay", "total",
  "kitna", "kitne", "karo", "likho", "please", "add", "daal", "daalo", "rakho", "sirf",
]);

const urduDigits = { "۰": "0", "۱": "1", "۲": "2", "۳": "3", "۴": "4", "۵": "5", "۶": "6", "۷": "7", "۸": "8", "۹": "9", "٠": "0", "١": "1", "٢": "2", "٣": "3", "٤": "4", "٥": "5", "٦": "6", "٧": "7", "٨": "8", "٩": "9" };

const toEnglishDigits = (s) => String(s).replace(/[۰-۹٠-٩]/g, (d) => urduDigits[d] ?? d);

const cleanToken = (t) => t.toLowerCase().replace(/[؟?!,،۔:;"'()\[\]{}\-]/g, "").trim();

function tokenValue(token) {
  if (!token) return null;
  if (/^\d+(\.\d+)?$/.test(token)) return Number(token);
  if (token in NUMBER_WORDS) return NUMBER_WORDS[token];
  return null;
}

// Consecutive number lafz ek hi number banate hain ("دو سو پچاس" = 250),
// lekin do chhote number alag alag hote hain ("پانچ دو سو" = 5 aur 200).
function collectGroups(tokens) {
  const groups = [];
  let total = 0;
  let cur = 0;
  let hundred = false;

  const flush = () => {
    if (total || cur) groups.push(total + cur);
    total = 0;
    cur = 0;
    hundred = false;
  };

  tokens.forEach((tok) => {
    if (tok.kind === "word") { flush(); return; }
    if (tok.kind === "filler") return;
    const v = tok.value;
    if (tok.digit) {
      // Likhi hui raqam apne aap mukammal number hai — "5 250" do number hain
      if (cur || total) flush();
      cur = v;
      return;
    }
    if (v >= 1000) {
      total += (cur || 1) * v;
      cur = 0;
      hundred = false;
    } else if (v >= 100) {
      cur = (cur || 1) * v;
      hundred = true;
    } else if (cur > 0 && !hundred) {
      // naya number shuru (tadaad ke baad qeemat)
      flush();
      cur = v;
    } else {
      cur += v;
    }
  });
  flush();
  return groups;
}

export function parseBillLine(transcript) {
  const text = toEnglishDigits(String(transcript || ""));
  const raw = text.split(/\s+/).map(cleanToken).filter(Boolean);
  const tokens = raw.map((t) => {
    const value = tokenValue(t);
    if (value !== null) return { kind: "number", value, digit: /^\d/.test(t), text: t };
    if (FILLERS.has(t)) return { kind: "filler", text: t };
    return { kind: "word", text: t };
  });
  const name = tokens.filter((t) => t.kind === "word").map((t) => t.text).join(" ").trim();
  return { name, groups: collectGroups(tokens) };
}

// Phone number: lafz digit ba digit → "صفر تین صفر..." = "030..." · "03001234567" bhi chalta hai
export function parseSpokenDigits(transcript) {
  const text = toEnglishDigits(String(transcript || ""));
  const out = [];
  text.split(/\s+/).forEach((tok) => {
    const t = cleanToken(tok);
    if (!t) return;
    if (/^\d+$/.test(t)) { out.push(t); return; }
    if (t in NUMBER_WORDS && NUMBER_WORDS[t] < 10) out.push(String(NUMBER_WORDS[t]));
  });
  return out.join("");
}

// --- Naam milana (Urdu likhai ke chhote farq aur ghaltiyan bhi chal jati hain) ---
export const normName = (s) =>
  toEnglishDigits(String(s || ""))
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

function lev(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

export function matchItemsByName(query, items = [], limit = 6) {
  const q = normName(query);
  if (q.length < 2) return [];
  const qTokens = q.split(" ");
  const scored = [];

  for (const it of items) {
    const n = normName(it.name);
    if (!n) continue;
    let score = 0;
    if (n === q) score = 100;
    else if (n.startsWith(q) || q.startsWith(n)) score = 85;
    else if (q.length >= 3 && (n.includes(q) || q.includes(n))) score = 70;
    else {
      const nTokens = n.split(" ");
      const hits = qTokens.filter((qt) => nTokens.some((nt) => nt === qt || (qt.length >= 3 && (nt.includes(qt) || qt.includes(nt))))).length;
      if (hits) score = 50 + (hits / qTokens.length) * 25;
      else {
        // Ek do harf ka farq (STT ki likhai) bhi chal jaye
        const sim = 1 - lev(q, n) / Math.max(q.length, n.length);
        if (sim >= 0.6) score = 45 + sim * 50;
      }
    }
    if (score > 0) scored.push({ item: it, score });
  }

  scored.sort((a, b) => b.score - a.score);
  return scored.slice(0, limit);
}

// --- T9 numeric search (keypad se naam ke hurufon ke numbers) ---
// 2=ABC 3=DEF 4=GHI 5=JKL 6=MNO 7=PQRS 8=TUV 9=WXYZ
// "Silk" → 7455, "Piping" → 747464. Space/urdu skip ho jate hain.
const T9_MAP = { a: "2", b: "2", c: "2", d: "3", e: "3", f: "3", g: "4", h: "4", i: "4", j: "5", k: "5", l: "5", m: "6", n: "6", o: "6", p: "7", q: "7", r: "7", s: "7", t: "8", u: "8", v: "8", w: "9", x: "9", y: "9", z: "9" };

export function t9Of(name) {
  return toEnglishDigits(String(name || "")).toLowerCase().split("").reduce((acc, ch) => {
    if (T9_MAP[ch]) return acc + T9_MAP[ch];
    if (/[0-9]/.test(ch)) return acc + ch;
    return acc;
  }, "");
}

// Partial prefix se match: "7455" se "Silk..." wale saare items mil jate hain
export function matchByT9(digits, items = [], limit = 120) {
  const d = String(digits || "").replace(/\D/g, "");
  if (!d) return items.slice(0, limit);
  return items.filter((it) => {
    const t = t9Of(it.name);
    return t && t.startsWith(d);
  }).slice(0, limit);
}

// --- Reverse T9: physical calculator keypad (7,8,9 upar) ko phone (1,2,3 upar) ki tarah ---
// Calculator grid:  7 8 9 (top)    Phone grid: 1 2 3 (top)
//                   4 5 6          4 5 6
//                   1 2 3 (bot)              7 8 9 (bot)
// Isliye calc digit ko phone digit mein badalne ka map:
export const CALC_TO_PHONE = { "1": "7", "2": "8", "3": "9", "4": "4", "5": "5", "6": "6", "7": "1", "8": "2", "9": "3", "0": "0" };
export function calcDigitToPhone(d) { return CALC_TO_PHONE[String(d)] ?? String(d); }

// --- Dono branch ke duplicate items chhupayein — sirf ek (master) item rakhein ---
// master_item_id nahi wala item = Branch No 1 ka original. Copies par master_item_id hota hai.
export function dedupeByName(items = []) {
  const map = new Map();
  for (const it of items) {
    const key = normName(it.name);
    if (!key) continue;
    const ex = map.get(key);
    if (!ex) { map.set(key, it); continue; }
    if (!it.master_item_id && ex.master_item_id) map.set(key, it);
  }
  return Array.from(map.values());
}