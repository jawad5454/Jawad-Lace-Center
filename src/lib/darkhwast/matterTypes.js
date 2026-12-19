/**
 * Darkhwast (application) matter types.
 * Har qisam ke liye app khud daftar, chand zaroori sawal aur default
 * matloobat (requests) tay kar deta hai taake user ko sirf zaroori
 * maloomat bharni pare.
 */
export const MATTER_TYPES = [
  {
    key: "land",
    label: "Zameen / Milkiyat",
    urdu: "زمین و ملکیت",
    authority: "Deputy Commissioner / Revenue Department",
    fields: [
      { key: "plot", label: "Zameen ki tafseel (khasra/plot no., mauza)", placeholder: "misal: Khasra 123, Mauza Jamrud" },
      { key: "record_holder", label: "Record par kis ka naam hai", placeholder: "malik / patey dar ka naam" },
    ],
    requests: [
      "Zameen ke record ki likhit tasdeeq di jaye",
      "Hadbandi (site plan) ki copy di jaye",
      "Masla qanoon ke mutabiq hal karwaya jaye",
    ],
  },
  {
    key: "red_mark",
    label: "Red marking / Qabza",
    urdu: "ریڈ مارکنگ / قبضہ",
    authority: "Deputy Commissioner / Assistant Commissioner (Land)",
    fields: [
      { key: "place", label: "Kis jagah par red mark laga hai", placeholder: "dukaan / makan ka poora pata" },
      { key: "mark_date", label: "Red mark ya notice ki tareekh", placeholder: "misal: 15-10-2026" },
      { key: "advance", label: "Kiraya / advance ki tafseel (agar ho)", placeholder: "misal: 3 lakh advance diya" },
    ],
    requests: [
      "Zameen ki milkiyat aur hadbandi ki likhit tasdeeq di jaye",
      "Notice / order ki copy di jaye",
      "Jawab dene aur record pesh karne ka munasib mauqa diya jaye",
      "Karwai qanoon ke mutabiq, ghair-janibdari se ki jaye",
    ],
  },
  {
    key: "dept",
    label: "Sarkari idare ki shikayat",
    urdu: "سرکاری ادارے کی شکایت",
    authority: "Mutaliqa Secretary / Deputy Commissioner",
    fields: [
      { key: "office", label: "Mutaliqa daftar / office", placeholder: "misal: TMO Jamrud / WAPDA" },
      { key: "file_no", label: "File ya application number (agar ho)", placeholder: "file number" },
    ],
    requests: [
      "Darkhwast ka likhit jawab diya jaye",
      "Kaam mein taakheer ki wajah batayi jaye",
      "Haqeeqat ke mutabiq faisla kiya jaye",
    ],
  },
  {
    key: "rent",
    label: "Kiraya / Rent ka masla",
    urdu: "کرایہ کا معاملہ",
    authority: "Deputy Commissioner / Rent Controller",
    fields: [
      { key: "landlord", label: "Malik (landlord) ka naam", placeholder: "malik ka naam" },
      { key: "rent", label: "Kiraya / advance ki tafseel", placeholder: "misal: 25,000 mahana, 3 lakh advance" },
    ],
    requests: [
      "Kiraya aur advance ka record samne rakha jaye",
      "Masla qanoon ke mutabiq hal karwaya jaye",
    ],
  },
  {
    key: "utility",
    label: "Bijli / Pani / Gas",
    urdu: "بجلی / پانی / گیس",
    authority: "Mutaliqa WAPDA / WSSP / SNGPL office",
    fields: [
      { key: "connection", label: "Meter / connection number", placeholder: "connection no." },
    ],
    requests: [
      "Bil ya taqseem ki tasdeeq di jaye",
      "Zaroori kaam foran mukammal karwaya jaye",
    ],
  },
  {
    key: "tax",
    label: "Tax / Chunga / Municipal",
    urdu: "ٹیکس / چنگا / میونسپل",
    authority: "Municipal / TMO office",
    fields: [
      { key: "bill_no", label: "Bill / chalan number", placeholder: "bill no." },
      { key: "amount", label: "Mutalba amount", placeholder: "misal: 12,000" },
    ],
    requests: [
      "Bil ki tafseel aur calculation samne rakhi jaye",
      "Aitraaz ka qanooni taur par jayeza liya jaye",
    ],
  },
  {
    key: "police",
    label: "Police / FIR / Security",
    urdu: "پولیس / ایف آئی آر",
    authority: "District Police Officer (DPO)",
    fields: [
      { key: "station", label: "Thana / chowki", placeholder: "thane ka naam" },
      { key: "event_date", label: "Waqia ki tareekh", placeholder: "tareekh" },
    ],
    requests: [
      "Darkhwast par entry / FIR darj karne ki karwai ki jaye",
      "Jan-o-maal ki hifazat aur tahaffuz kiya jaye",
      "Tahqeeq mein taakheer na ki jaye",
    ],
  },
  {
    key: "bank",
    label: "Bank / Paisa / Paisa wapsi",
    urdu: "بینک / مالی معاملہ",
    authority: "Branch Manager / Banking Mohtasib",
    fields: [
      { key: "account", label: "Account / reference number", placeholder: "account no." },
      { key: "amount", label: "Raqam aur tafseel", placeholder: "misal: 50,000 transfer" },
    ],
    requests: [
      "Transaction ka record samne rakha jaye",
      "Raqam ki wapsi ya tasdeeq ka faisla kiya jaye",
    ],
  },
  {
    key: "license",
    label: "License / Registration",
    urdu: "لائسنس / رجسٹریشن",
    authority: "Mutaliqa licensing authority",
    fields: [
      { key: "license_no", label: "License / registration number", placeholder: "number" },
    ],
    requests: [
      "Darkhwast par qanoon ke mutabiq faisla kiya jaye",
      "Mukammal hone ki moattid tareekh batayi jaye",
    ],
  },
  {
    key: "other",
    label: "Doosra masla",
    urdu: "دیگر مسئلہ",
    authority: "",
    fields: [],
    requests: ["Masla qanoon ke mutabiq hal karwaya jaye"],
  },
];

export const getMatterType = (key) =>
  MATTER_TYPES.find((m) => m.key === key) || MATTER_TYPES[MATTER_TYPES.length - 1];

export const STATUSES = [
  { key: "draft", label: "Draft", urdu: "ڈرافٹ", cls: "bg-slate-100 text-slate-700 border-slate-200" },
  { key: "ready", label: "Tayyar", urdu: "تیار", cls: "bg-blue-50 text-blue-700 border-blue-200" },
  { key: "submitted", label: "Jama", urdu: "جمع", cls: "bg-amber-50 text-amber-700 border-amber-200" },
  { key: "resolved", label: "Hal", urdu: "حل", cls: "bg-emerald-50 text-emerald-700 border-emerald-200" },
];

export const getStatus = (key) => STATUSES.find((s) => s.key === key) || STATUSES[0];