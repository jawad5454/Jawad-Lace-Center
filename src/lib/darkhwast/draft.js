import { base44 } from "@/api/base44Client";

/** Saaf satair: khali lines aur extra spaces hatata hai. */
const clean = (text) => String(text || "").replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();

const points = (requests) => (requests || []).map((r) => String(r || "").trim()).filter(Boolean);

const extraRows = (extraDetails) =>
  (extraDetails || []).filter((e) => String(e.value || "").trim() && String(e.label || "").trim());

export function buildDraftPrompt({
  matter,
  authority,
  applicantName,
  applicantPhone,
  applicantAddress,
  details,
  requests,
  extraDetails,
  language,
  dateLabel,
}) {
  const reqs = points(requests);
  const extras = extraRows(extraDetails);
  return `Aap Pakistan ke sarkari daftar ke liye darkhwast (application) likhne mein mahir hain.

Neeche di gayi maloomat se ek mukammal, rasmi aur moaddab darkhwast ka matn tayyar karein.

QISAM-E-MAAMLA: ${matter?.label || "Aam darkhwast"}
JISKO LIKHA JA RAHA HAI: ${authority || "______"}
DAR-KHWASTGUZAR: ${applicantName || "______"}
PHONE: ${applicantPhone || "______"}
PATA: ${applicantAddress || "______"}
TAFSEEL (user ke apne alfaaz): ${details || "______"}
${extras.length ? "MAZEED MALOOMAT:\n" + extras.map((e) => `- ${e.label}: ${e.value}`).join("\n") : ""}
MATLOOBAT (in points ko moaddab alfaaz mein rakhein):
${reqs.length ? reqs.map((r, i) => `${i + 1}. ${r}`).join("\n") : "1. Masla qanoon ke mutabiq hal karwaya jaye"}

HIDAYAT (in par pura utrein):
- Poori darkhwast ${language === "roman" ? "ROMAN URDU mein likhein" : "URDU script mein likhein"}.
- Standard sarkari darkhwast ka dhanga: sab se pehle bulane wali satair (misal "Bakhidmat Janab ..." / "بخدمت جناب ..."), phir moaddab salam, phir masla, phir numbered matloobat, phir ikhtatam, phir naam, phone, pata, tareekh aur dastakhat ki jagah.
- Sirf wohi maloomat istemal karein jo upar di gayi hain. Koi tafseel, tareekh, number ya dawa khud se na banayein; jo maloom na ho wahan ______ likhein.
- Lehja narm, moaddab aur ghair-tanqeedi ho. Kisi shakhs ya idare par ilzaam na lagayein; "guzarish hai ke..." jaisi ibarat istemal karein.
- Aakhir mein yeh satair zaroor shamil karein taake daftar ka number likha ja sake: "Darkhwast ka diary/complaint number: ______".
- Koi markdown (**, #, stars) istemal na karein. Sada matn, chhoti chhoti lines.
- Sirf darkhwast ka matn wapas dein, koi izafi baat ya tafseel na likhein.
Tareekh: ${dateLabel}`;
}

/** Internet na ho ya AI na chale to yeh sada format istemal hota hai. */
export function composeLocalDraft({
  matter,
  authority,
  applicantName,
  applicantPhone,
  applicantAddress,
  details,
  requests,
  extraDetails,
  language,
  dateLabel,
}) {
  const reqs = points(requests);
  const list = reqs.length ? reqs : ["Masla qanoon ke mutabiq hal karwaya jaye"];
  const extras = extraRows(extraDetails);

  if (language === "roman") {
    return clean([
      `Bakhidmat: ${authority || "______"}`,
      "",
      `Mauzoo: ${matter?.label || "Darkhwast"}`,
      "",
      "Assalam-o-Alaikum,",
      "",
      `Arz hai ke main ${applicantName || "______"}${applicantAddress ? `, sakin ${applicantAddress}` : ""}${applicantPhone ? `, phone number ${applicantPhone}` : ""} hoon. Meri guzarish aap ki tavajjuh ki talab hai.`,
      "",
      "Tafseel:",
      details || "______",
      ...(extras.length ? ["", ...extras.map((e) => `${e.label}: ${e.value}`)] : []),
      "",
      "Lihaza janab se guzarish hai ke:",
      ...list.map((r, i) => `${i + 1}. ${r}`),
      "",
      "Bara-e-karam is darkhwast par qanoon ke mutabiq, ghair-janibdari se karwai farmai jaye. Darkhwast ka diary/complaint number: ______",
      "",
      "Shukriya,",
      `Naam: ${applicantName || "______"}`,
      `Phone: ${applicantPhone || "______"}`,
      `Pata: ${applicantAddress || "______"}`,
      `Tareekh: ${dateLabel}`,
      "Dastakhat: ______",
    ].join("\n"));
  }

  return clean([
    `بخدمت جناب ${authority || "______"}`,
    "",
    `موضوع: ${matter?.urdu || matter?.label || "درخواست"}`,
    "",
    "السلام علیکم ورحمۃ اللہ وبرکاتہ،",
    "",
    `عرض ہے کہ میں ${applicantName || "______"}${applicantAddress ? `، ساکن ${applicantAddress}` : ""}${applicantPhone ? `، فون نمبر ${applicantPhone}` : ""} ہوں۔`,
    "",
    "تفصیل:",
    details || "______",
    ...(extras.length ? ["", ...extras.map((e) => `${e.label}: ${e.value}`)] : []),
    "",
    "لہٰذا جناب سے گزارش ہے کہ:",
    ...list.map((r, i) => `${i + 1}. ${r}`),
    "",
    "براہِ کرم اس درخواست پر قانون کے مطابق، غیر جانبدارانہ کارروائی فرمائی جائے۔ درخواست کا ڈائری/کمپلینٹ نمبر: ______",
    "",
    "شکریہ،",
    `نام: ${applicantName || "______"}`,
    `فون: ${applicantPhone || "______"}`,
    `پتہ: ${applicantAddress || "______"}`,
    `تاریخ: ${dateLabel}`,
    "دستخط: ______",
  ].join("\n"));
}

/**
 * AI se draft banata hai. Internet na ho to wahi matn sada format mein
 * tayyar kar deta hai taake kaam kabhi ruke na.
 */
export async function generateDraft(input) {
  try {
    const res = await base44.integrations.Core.InvokeLLM({ prompt: buildDraftPrompt(input) });
    const text = typeof res === "string" ? res : res?.text || res?.result || "";
    if (String(text).trim()) return { text: clean(text), source: "ai" };
  } catch (error) {
    // Offline ya AI na chale — neeche sada format bana diya jata hai.
  }
  return { text: composeLocalDraft(input), source: "local" };
}