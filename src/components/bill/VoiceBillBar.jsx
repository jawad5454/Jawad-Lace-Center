import { useEffect, useRef, useState } from "react";
import { Mic, MicOff } from "lucide-react";
import { matchItemsByName, parseBillLine, parseSpokenDigits } from "@/lib/billVoice";

const HELP = "نام، تعداد اور قیمت بولیں۔ جیسے: جالی پانچ دو سو۔ گاہک کا نام یا نمبر بھی۔ جیسے: گاہک کا نام احمد، گاہک کا نمبر 03001234567۔ کل کتنا، منسوخ، یا بند کرو بھی کہہ سکتے ہیں۔";

// "گاہک کا نام احمد" / "کسٹمر احمد" / "customer ka naam Ahmad"
const CUSTOMER_CMD = /^(?:گاہک|کسٹمر|gahak|grahak|customer)\s*(?:کا\s*نام|ka\s*naam|naam|کا|نام|ka)?\s*[:\-،]?\s*(.*)$/i;
// "گاہک کا نمبر 03001234567" / "نمبر صفر تین صفر …"
const PHONE_CMD = /^(?:(?:گاہک|کسٹمر|gahak|customer)\s*(?:کا\s*)?)?(?:نمبر|فون|موبائل|phone|number|mobile)\s*[:\-،]?\s*(.*)$/i;

// Assistant "bill" ko "ball" na kahe — Latin lafz urdu mein badal kar bolta hai
const SPOKEN_FIX = [[/\bbill\b/gi, "بل"], [/\btotal\b/gi, "ٹوٹل"], [/\bqty\b/gi, "تعداد"], [/\bprice\b/gi, "قیمت"]];

// Assistant ki apni awaz (speaker se mic tak) dohrai na jaye,
// magar user ki baat — chahe assistant abhi sawal poochh raha ho — foran suni jaye.
function isOwnVoice(text, spoken) {
  const said = parseBillLine(spoken);
  if (!said.name && !said.groups.length) return false;
  const heard = parseBillLine(text);
  if (!heard.name && !heard.groups.length) return false;
  const saidWords = new Set(said.name.split(" ").filter(Boolean));
  const heardWords = heard.name.split(" ").filter(Boolean);
  const sameNumbers = heard.groups.join("|") === said.groups.join("|");
  if (heardWords.length && heardWords.every((w) => saidWords.has(w)) && (sameNumbers || !heard.groups.length)) return true;
  if (!heardWords.length && sameNumbers && said.name) return true;
  return false;
}

export default function VoiceBillBar({
  stockItems = [], onAddLine, onPrefill,
  billTotal = 0, billCount = 0,
  customerName = "", customerPhone = "",
  onSetCustomer, onSetPhone,
}) {
  const [listening, setListening] = useState(false);
  const [supported, setSupported] = useState(true);
  const [heard, setHeard] = useState("");
  const [status, setStatus] = useState("");
  const [pending, setPending] = useState(null);

  const recRef = useRef(null);
  const listeningRef = useRef(false);
  const spokenRef = useRef("");
  const pendingRef = useRef(null);
  const stockRef = useRef(stockItems);
  const onAddRef = useRef(onAddLine);
  const onPrefillRef = useRef(onPrefill);
  const totalRef = useRef(billTotal);
  const countRef = useRef(billCount);
  const customerRef = useRef(customerName);
  const phoneRef = useRef(customerPhone);
  const onSetCustomerRef = useRef(onSetCustomer);
  const onSetPhoneRef = useRef(onSetPhone);
  const lastItemRef = useRef(null);
  const handlerRef = useRef(() => {});

  stockRef.current = stockItems;
  onAddRef.current = onAddLine;
  onPrefillRef.current = onPrefill;
  totalRef.current = billTotal;
  countRef.current = billCount;
  customerRef.current = customerName;
  phoneRef.current = customerPhone;
  onSetCustomerRef.current = onSetCustomer;
  onSetPhoneRef.current = onSetPhone;

  const say = (text) => {
    if (!window.speechSynthesis) return;
    const spoken = SPOKEN_FIX.reduce((acc, [re, rep]) => acc.replace(re, rep), String(text));
    window.speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(spoken);
    u.lang = "ur-PK";
    u.rate = 1.45;
    u.pitch = 1;
    const voices = window.speechSynthesis.getVoices() || [];
    const v = voices.find((x) => x.lang?.startsWith("ur")) || voices.find((x) => x.lang?.startsWith("hi"));
    if (v) u.voice = v;
    spokenRef.current = spoken;
    window.speechSynthesis.speak(u);
  };

  const clearPending = () => { pendingRef.current = null; setPending(null); };

  const addLine = (item, name, qty, price) => {
    const label = (item?.name || name || "").trim();
    if (!label || !qty || !price) { say("معاف کیجیے، دوبارہ بتائیں۔"); return; }
    onAddRef.current?.({ item, name: label, qty, price });
    lastItemRef.current = null;
    clearPending();
    setStatus(`${label} — ${qty} × ${price} = ${(qty * price).toLocaleString()}`);
    say(`${label} ${qty} ${price}۔ شامل۔`);
  };

  const handleTranscript = (raw) => {
    const text = raw.trim();
    if (!text) return;
    setHeard(text);
    const t = text.toLowerCase().replace(/بال/g, "بل"); // STT kabhi "بال" likh deta hai

    if (/(مدد|help|کیا کر سکتے|command)/.test(t)) { say(HELP); return; }

    // Gaahak ka number: "گاہک کا نمبر 03001234567"
    const phoneCmd = text.match(PHONE_CMD);
    if (phoneCmd) {
      const digits = parseSpokenDigits(phoneCmd[1] || "");
      if (digits.length < 7) { say("گاہک کا نمبر بتائیں۔"); return; }
      onSetPhoneRef.current?.(digits);
      setStatus(`گاہک نمبر: ${digits}`);
      say("گاہک کا نمبر لکھ دیا۔");
      return;
    }

    // Gaahak ka naam: "گاہک کا نام احمد"
    const custCmd = text.match(CUSTOMER_CMD);
    if (custCmd) {
      const nm = (custCmd[1] || "").trim();
      if (!nm) { say("گاہک کا نام بتائیں۔"); return; }
      onSetCustomerRef.current?.(nm);
      setStatus(`گاہک: ${nm}`);
      say(`گاہک کا نام ${nm} لکھ دیا۔`);
      return;
    }

    if (/(کل کتنا|کل رقم|کل بل|کتنے کا بل|total|kul kitna|kitna hua)/.test(t) || /^کل\s*[؟?]?$/.test(t)) {
      const cust = (customerRef.current || "").trim();
      say(`${cust ? `${cust}: ` : ""}${countRef.current} آئٹم، ${totalRef.current.toLocaleString()} روپے۔`);
      return;
    }
    if (/(منسوخ|cancel|غلط|رہنے دو|چھوڑ دو|chhod do|chhor do|nahi chahiye|rad)/.test(t)) {
      clearPending();
      setStatus("");
      say("منسوخ۔");
      return;
    }
    if (/(بند کرو|بند|رک جاؤ|رکو|بس|stop|bas|band karo|khatam)/.test(t)) {
      listeningRef.current = false;
      setListening(false);
      try { recRef.current?.stop(); } catch (e) {}
      say("بند کر دیا۔");
      return;
    }

    const { name, groups } = parseBillLine(text);

    // Adhoora line: sirf price ya sirf tadaad ka intezar
    const pend = pendingRef.current;
    if (pend) {
      if (!groups.length) {
        // Sawal ke doran naya naam bhi aa sakta hai
        if (name) {
          const hit = matchItemsByName(name, stockRef.current)[0] || null;
          pendingRef.current = { ...pend, item: hit ? hit.item : null, name: hit ? hit.item.name : name };
          setPending(pendingRef.current);
        }
        say("تعداد اور قیمت؟");
        return;
      }
      if (pend.qty == null) {
        if (groups.length >= 2) addLine(pend.item, pend.name, groups[groups.length - 2], groups[groups.length - 1]);
        else {
          pendingRef.current = { ...pend, qty: groups[0] };
          setPending(pendingRef.current);
          say(`${groups[0]} عدد۔ قیمت؟`);
        }
      } else {
        addLine(pend.item, pend.name, pend.qty, groups[groups.length - 1]);
      }
      return;
    }

    if (!name && !groups.length) { say("معاف کیجیے، دوبارہ بتائیں۔"); return; }

    const results = name ? matchItemsByName(name, stockRef.current) : [];
    const top = results[0];
    const second = results[1];
    const sure = top && top.score >= 70 && (!second || top.score - second.score >= 10);
    const item = sure ? top.item : null;
    // Naam ke bagair bola gayi tadaad/qeemat pichhle chune hue item ki hoti hai
    const chosen = item || (name ? null : lastItemRef.current);

    // Naam hi bola (number nahi) — ye search hai, bill mein khud se add nahi
    if (!groups.length) {
      if (item) {
        lastItemRef.current = item;
        onPrefillRef.current?.({ item, name: item.name, qty: null, price: Number(item.price) || 0 });
        setStatus(`${item.name} — Rs ${item.price}`);
        say(`${item.name} ${item.price}۔ تعداد؟`);
      } else if (results.length) {
        onPrefillRef.current?.({ name });
        say(`${results.length} آئٹم ملے۔ ٹائپ کر کے چنیں۔`);
      } else {
        pendingRef.current = { item: null, name, qty: null };
        setPending(pendingRef.current);
        say(`${name}? تعداد، قیمت؟`);
      }
      return;
    }

    let qty;
    let price;
    if (groups.length >= 2) {
      qty = groups[groups.length - 2];
      price = groups[groups.length - 1];
    } else if (chosen && Number(chosen.price) === groups[0]) {
      qty = 1;
      price = groups[0];
    } else if (chosen) {
      qty = groups[0];
      price = Number(chosen.price) || 0;
    } else {
      qty = groups[0];
      price = null;
    }

    if (!price) {
      pendingRef.current = { item: chosen, name: (name || chosen?.name || "").trim(), qty };
      setPending(pendingRef.current);
      say(`${name || chosen?.name || "آئٹم"} ${qty}۔ قیمت؟`);
      return;
    }
    addLine(chosen, name, qty, price);
  };

  handlerRef.current = handleTranscript;

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setSupported(false); return; }
    const rec = new SR();
    rec.lang = "ur-PK";
    rec.continuous = true;
    rec.interimResults = false;
    rec.maxAlternatives = 1;

    rec.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (!event.results[i].isFinal) continue;
        const txt = event.results[i][0].transcript;
        if (isOwnVoice(txt, spokenRef.current)) continue; // assistant ki apni awaz
        handlerRef.current(txt);
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        listeningRef.current = false;
        setListening(false);
        setStatus("مائیک کی اجازت نہیں ملی");
      }
    };
    rec.onend = () => {
      if (listeningRef.current) { try { rec.start(); } catch (e) {} }
    };

    recRef.current = rec;
    return () => {
      listeningRef.current = false;
      try { rec.stop(); } catch (e) {}
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, []);

  const toggle = () => {
    if (listeningRef.current) {
      listeningRef.current = false;
      setListening(false);
      try { recRef.current?.stop(); } catch (e) {}
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      clearPending();
      setStatus("");
      return;
    }
    if (!recRef.current) { setStatus("اس براؤزر میں آواز نہیں چلتی"); return; }
    setHeard("");
    setStatus("");
    clearPending();
    lastItemRef.current = null;
    listeningRef.current = true;
    setListening(true);
    try { recRef.current.start(); } catch (e) {}
    say("جی، بتائیں۔");
  };

  if (!supported) {
    return (
      <div className="flex items-center gap-2 bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 mb-3">
        <MicOff size={15} className="text-slate-400" />
        <span className="text-[11px] text-slate-400">اس براؤزر میں آواز نہیں چلتی · Voice not available here</span>
      </div>
    );
  }

  const cust = customerName.trim();
  const phone = customerPhone.trim();

  return (
    <div className={`rounded-xl border-2 p-2 mb-3 transition-colors ${listening ? "border-blue-300 bg-blue-50" : "border-slate-200 bg-white"}`}>
      <div className="flex items-center gap-2">
        <button
          onClick={toggle}
          className={`flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-bold shrink-0 transition-colors ${listening ? "bg-red-500 text-white animate-pulse" : "bg-slate-900 text-white"}`}
        >
          {listening ? <MicOff size={14} /> : <Mic size={14} />}
          {listening ? "سن رہا ہوں" : "آواز سے بل"}
        </button>
        <div className="flex-1 min-w-0" dir="rtl">
          {heard ? (
            <p className="text-[11px] text-slate-600 truncate">"{heard}"</p>
          ) : (
            <p className="text-[11px] text-slate-400 truncate">{listening ? "نام، تعداد، قیمت بولیں…" : "بول کر آئٹم بل میں شامل کریں"}</p>
          )}
        </div>
      </div>
      {(cust || phone) && (
        <p className="text-[11px] text-slate-600 mt-1" dir="rtl">
          گاہک: <b>{cust || "—"}</b>{phone ? <span dir="ltr"> · {phone}</span> : null}
        </p>
      )}
      {status && <p className="text-[11px] font-bold text-emerald-700 mt-1.5 truncate" dir="rtl">{status}</p>}
      {pending && (
        <p className="text-[11px] text-amber-600 mt-1" dir="rtl">
          {pending.qty == null ? `${pending.name}: تعداد اور قیمت کا انتظار…` : `${pending.name}: قیمت کا انتظار…`}
        </p>
      )}
      {listening && <p className="text-[10px] text-slate-400 mt-1" dir="rtl">مثال: «جالی پانچ دو سو» · بولتے رہیں، سنتا رہے گا · بند کرو = رک جاؤ</p>}
    </div>
  );
}