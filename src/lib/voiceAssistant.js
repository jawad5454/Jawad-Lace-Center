// Voice assistant: speech-to-text (browser API), intent parsing (local + LLM fallback), text-to-speech (browser API)
// The local parser is comprehensive and works WITHOUT any credits or integration.
// The LLM fallback is only used for complex queries the local parser can't handle.
import { base44 } from "@/api/base44Client";

// --- Urdu numeral conversion ---
const urduNumerals = { '۰': '0', '۱': '1', '۲': '2', '۳': '3', '۴': '4', '۵': '5', '۶': '6', '۷': '7', '۸': '8', '۹': '9', '٠': '0', '١': '1', '٢': '2', '٣': '3', '٤': '4', '٥': '5', '٦': '6', '٧': '7', '٨': '8', '٩': '9' };
function convertNumerals(text) {
  let result = text;
  for (const [ur, en] of Object.entries(urduNumerals)) { result = result.split(ur).join(en); }
  return result;
}

// --- Speech-to-Text (browser API, no credits needed) ---
let recognition = null;
let isListening = false;

export function getRecognition() {
  if (recognition) return recognition;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) return null;
  recognition = new SpeechRecognition();
  recognition.continuous = false;
  recognition.interimResults = true;
  recognition.lang = "ur-PK";
  return recognition;
}

export function isSpeechRecognitionSupported() {
  return !!(window.SpeechRecognition || window.webkitSpeechRecognition);
}

export function startListening(onResult, onEnd) {
  const rec = getRecognition();
  if (!rec || isListening) return;
  isListening = true;
  rec.onresult = (event) => {
    let transcript = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      transcript += event.results[i][0].transcript;
    }
    onResult(transcript, event.results[event.results.length - 1]?.isFinal);
  };
  rec.onend = () => { isListening = false; onEnd?.(); };
  rec.onerror = () => { isListening = false; onEnd?.(); };
  try { rec.start(); } catch (e) { isListening = false; }
}

export function stopListening() {
  const rec = getRecognition();
  if (rec && isListening) { try { rec.stop(); } catch (e) {} }
  isListening = false;
}

// --- Text-to-Speech (browser API, no credits needed) ---
let speechSynthesisVoices = [];
if (typeof window !== "undefined" && window.speechSynthesis) {
  window.speechSynthesis.onvoiceschanged = () => { speechSynthesisVoices = window.speechSynthesis.getVoices(); };
  speechSynthesisVoices = window.speechSynthesis.getVoices();
}

// speakId guard: jab speech cancel/interrupt hoti hai to purane utterance ka
// onend fire ho sakta hai. Sirf latest id ka onEnd chalna chahiye — warna voice
// off karne par pending action (next_item waghera) dobara chal jata hai.
let speakId = 0;
export function speak(text, onEnd) {
  if (!window.speechSynthesis) { onEnd?.(); return; }
  const id = ++speakId;
  window.speechSynthesis.cancel();
  const utter = new SpeechSynthesisUtterance(text);
  utter.lang = "ur-PK";
  utter.rate = 0.95;
  const urduVoice = speechSynthesisVoices.find((v) => v.lang?.startsWith("ur"));
  const hindiVoice = speechSynthesisVoices.find((v) => v.lang?.startsWith("hi"));
  if (urduVoice) utter.voice = urduVoice;
  else if (hindiVoice) utter.voice = hindiVoice;
  utter.onend = () => { if (id === speakId) onEnd?.(); };
  window.speechSynthesis.speak(utter);
}

export function stopSpeaking() {
  speakId++; // kisi bhi pending onEnd ko invalidate kar do
  if (window.speechSynthesis) window.speechSynthesis.cancel();
}

// --- Local intent parser (100% free, no credits needed) ---
// Comprehensive parser for Roman Urdu / Urdu / English commands
export function parseLocalIntent(transcript, context) {
  const text = convertNumerals(transcript.toLowerCase().trim());
  const { currentItem, currentColor, quantities, itemIndex, totalItems, colors, allItems } = context;

  // --- Help ---
  if (/\b(help|madad|kya kar sakte|kya karte ho|commands|kaise|kaise use)\b/.test(text)) {
    return { action: "none", reply: `میں آپ کی مدد کر سکتا ہوں: اگلے آئٹم پر جانے کے لیے "next" کہیں، رنگ کی مقدار سیٹ کرنے کے لیے "red ka 5" کہیں، قیمت جاننے کے لیے "price" کہیں، کل جاننے کے لیے "total" کہیں، یا رکنے کے لیے "stop" کہیں۔` };
  }

  // --- Navigation ---
  if (/\b(next|agla|aagla|aglay|aage|barha|barho|next item|agle|aage jao|agay)\b/.test(text)) {
    return { action: "next_item", reply: `ٹھیک ہے، اگلے آئٹم پر چلتے ہیں۔` };
  }
  if (/\b(previous|pichla|pichle|pichli|waps|wapas|back|peeche|pichhe|pichay)\b/.test(text)) {
    return { action: "prev_item", reply: `ٹھیک ہے، پچھلے آئٹم پر واپس۔` };
  }
  if (/\b(skip|chhodo|chhor do|skip karo|chhod|hatao isko)\b/.test(text)) {
    return { action: "skip", reply: `اسے چھوڑ کر اگلے پر چلتے ہیں۔` };
  }
  if (/\b(next color|agla rang|aagla rang|next rang|agla color)\b/.test(text)) {
    return { action: "next_color", reply: `اگلا رنگ۔` };
  }

  // Go to specific item by name
  if (/\b(go to|jao|open|kholo|dikhao|show|chalo)\b/.test(text) && allItems) {
    for (const item of allItems) {
      if (text.includes(item.name.toLowerCase())) {
        return { action: "go_to_item", itemId: item.id, reply: `ٹھیک ہے، ${item.name} پر چلتے ہیں۔` };
      }
    }
  }

  // --- Quantity commands ---
  const colorNames = colors || [];
  for (const color of colorNames) {
    const colorLower = color.toLowerCase();
    const patterns = [
      new RegExp(`${colorLower}\\s*(?:ka|ke|ki|mein|main|color|colour|ko)?\\s*(\\d+)`, "i"),
      new RegExp(`(\\d+)\\s*(?:${colorLower})`, "i"),
      new RegExp(`${colorLower}.*?(\\d+)`, "i"),
    ];
    for (const p of patterns) {
      const m = text.match(p);
      if (m) {
        const qty = Number(m[1]);
        return { action: "set_quantity", color, qty, reply: `${color} کی مقدار ${qty} سیٹ ہو گئی۔` };
      }
    }
  }

  // Clear/zero current color
  if (/\b(clear|zero|saaf|saf karo|zero karo|delete|mita do|hatao|khali)\b/.test(text) && currentColor) {
    return { action: "set_quantity", color: currentColor, qty: 0, reply: `${currentColor} کی مقدار صفر کر دی گئی۔` };
  }

  // Just a number — set for current color
  const numMatch = text.match(/(?:set|rakho|karo|daal|enter|put|lagao)?\s*(\d+)/);
  if (numMatch && currentColor) {
    const qty = Number(numMatch[1]);
    return { action: "set_quantity", color: currentColor, qty, reply: `${currentColor} کی مقدار ${qty}۔` };
  }

  // --- Query commands ---
  // Total amount / total value
  if (/\b(total amount|total|kitna total|total kitna|kul|majmool|value|qemat|kimat|qimat|total price)\b/.test(text)) {
    if (currentItem) {
      const total = Object.values(quantities || {}).reduce((s, v) => s + (Number(v) || 0), 0);
      const amount = total * (currentItem.price || 0);
      return { action: "none", reply: `${currentItem.name} کی کل مقدار ${total} اور کل قیمت ${amount} روپے ہے۔` };
    }
  }

  // Price query
  if (/\b(price|qimat|kimat|qemat|rate|kitne ka|kitne ki|kya price|kya qemat)\b/.test(text) && currentItem) {
    return { action: "none", reply: `${currentItem.name} کی قیمت ${currentItem.price || 0} روپے ہے۔` };
  }

  // Category query
  if (/\b(category|konsi category|kis category|type|kis type|kis kisam)\b/.test(text) && currentItem) {
    return { action: "none", reply: `یہ ${currentItem.category} کی کیٹگری میں ہے۔` };
  }

  // How many colors
  if (/\b(kitne rang|how many colors|colors kitne|rang kitne|kitne color|kitne rang hain)\b/.test(text) && colors) {
    return { action: "none", reply: `اس آئٹم میں ${colors.length} رنگ ہیں۔` };
  }

  // Color-specific quantity query
  if (/\b(kitna|kitni|how much|quantity|stock|kaisa|kya)\b/.test(text)) {
    for (const color of colorNames) {
      if (text.includes(color.toLowerCase())) {
        const qty = quantities?.[color] || 0;
        return { action: "none", reply: `${color} کی موجودہ مقدار ${qty} ہے۔` };
      }
    }
    if (currentItem) {
      const total = Object.values(quantities || {}).reduce((s, v) => s + (Number(v) || 0), 0);
      return { action: "none", reply: `${currentItem.name} کی کل مقدار ${total} ہے۔` };
    }
  }

  // What is this / current item info
  if (/\b(yeh kya|what is|naam|name|item|konsa|kya hai|konsa item|yeh konsa|ye kya)\b/.test(text) && currentItem) {
    return { action: "none", reply: `یہ ${currentItem.name} ہے، ${itemIndex + 1} از ${totalItems}۔` };
  }

  // Progress / how many left
  if (/\b(progress|kitne bache|kitne remaining|how many left|kuch bache|baqi|bacha|kuch left)\b/.test(text)) {
    const remaining = totalItems - itemIndex - 1;
    return { action: "none", reply: `آپ ${itemIndex + 1} نمبر آئٹم پر ہیں، کل ${totalItems} آئٹم ہیں۔ ${remaining} ابھی باقی ہیں۔` };
  }

  // List colors
  if (/\b(list colors|rang batao|colors batao|konsa konsa rang|kaun se rang)\b/.test(text) && colors) {
    return { action: "none", reply: `اس آئٹم کے رنگ ہیں: ${colors.join("، ")}۔` };
  }

  // Repeat / say again
  if (/\b(repeat|phir|dobar|again|phir bolo|phir se)\b/.test(text)) {
    return { action: "repeat", reply: `براہ کرم دوبارہ بتائیں۔` };
  }

  // Stop / done / finish
  if (/\b(stop|bas|khatam|done|finish|ruk|ruko|bas karo)\b/.test(text)) {
    return { action: "stop", reply: `ٹھیک ہے، رک جاتا ہوں۔` };
  }

  return null; // couldn't parse locally — try LLM
}

// --- LLM-based intent (needs credits - only used as fallback) ---
export async function parseLLMIntent(transcript, context) {
  const { currentItem, currentColor, quantities, itemIndex, totalItems, colors } = context;
  const prompt = `You are a voice assistant for an inventory management app (Jawad Lace Center). 
The user is counting stock. Respond in Roman Urdu / Urdu.

Current context:
- Current item: ${currentItem?.name || "none"} (item ${itemIndex + 1} of ${totalItems})
- Current color: ${currentColor || "none"}
- Available colors: ${colors?.join(", ") || "none"}
- Current quantities: ${JSON.stringify(quantities || {})}

User said: "${transcript}"

Determine the intent and respond. Valid actions: next_item, prev_item, next_color, skip, set_quantity (with color + qty), stop, none (just answer a question).

Respond as JSON: {"action": "...", "color": "...", "qty": 0, "reply": "آپ کا جواب یہاں"}`;

  try {
    const res = await base44.integrations.Core.InvokeLLM({
      prompt,
      response_json_schema: {
        type: "object",
        properties: {
          action: { type: "string", enum: ["next_item", "prev_item", "next_color", "skip", "set_quantity", "stop", "none"] },
          color: { type: "string" },
          qty: { type: "number" },
          reply: { type: "string" },
        },
      },
    });
    return res;
  } catch (e) {
    return null;
  }
}