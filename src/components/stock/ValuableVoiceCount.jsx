import { useState, useRef, useEffect, useCallback } from "react";
import { Mic, MicOff, Volume2 } from "lucide-react";
import { getColorBg } from "@/lib/colors";

// Voice count for Valuable mode: system speaks each color name + quantity,
// user says "bal" (next color), "next" (next item), "kam colour" (speak all quantities).
// When colors end, says "The End" + next item name, waits for "next" to shift.
export default function ValuableVoiceCount({ colors, quantities, nextItemName, onNextItem, onClearColor, isActive, onToggle, startIdx = 0 }) {
  const [currentIdx, setCurrentIdx] = useState(0);
  const [status, setStatus] = useState("");
  const [srSupported, setSrSupported] = useState(true);
  const [atEnd, setAtEnd] = useState(false);
  const [lastHeard, setLastHeard] = useState("");
  const [micOn, setMicOn] = useState(false);

  const recognitionRef = useRef(null);
  const isSpeakingRef = useRef(false);
  const idxRef = useRef(0);
  const colorsRef = useRef(colors);
  const quantitiesRef = useRef(quantities);
  const nextItemNameRef = useRef(nextItemName);
  const onNextItemRef = useRef(onNextItem);
  const onClearColorRef = useRef(onClearColor);
  const isActiveRef = useRef(isActive);
  const atEndRef = useRef(false);
  const startIdxRef = useRef(startIdx);
  startIdxRef.current = startIdx;

  colorsRef.current = colors;
  quantitiesRef.current = quantities;
  nextItemNameRef.current = nextItemName;
  onNextItemRef.current = onNextItem;
  onClearColorRef.current = onClearColor;
  isActiveRef.current = isActive;
  atEndRef.current = atEnd;

  const speak = (text, onEnd) => {
    if (!window.speechSynthesis) { onEnd?.(); return; }
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = "ur-PK";
    utter.rate = 1.0;
    isSpeakingRef.current = true;
    try { recognitionRef.current?.stop(); } catch (e) {}
    utter.onend = () => {
      isSpeakingRef.current = false;
      onEnd?.();
      if (isActiveRef.current && !isSpeakingRef.current) {
        setTimeout(() => {
          if (isActiveRef.current && !isSpeakingRef.current) {
            try { recognitionRef.current?.start(); } catch (e) {}
          }
        }, 300);
      }
    };
    window.speechSynthesis.speak(utter);
  };

  const speakCurrentColor = useCallback(() => {
    const cols = colorsRef.current;
    const qty = quantitiesRef.current;
    const idx = idxRef.current;
    if (idx >= cols.length) {
      setAtEnd(true);
      atEndRef.current = true;
      setStatus("The End");
      const nextName = nextItemNameRef.current || "اگلا آئٹم";
      speak(`ختم۔ اگلا آئٹم، ${nextName}`, () => {
        setStatus("Say 'next' to continue");
      });
      return;
    }
    setAtEnd(false);
    atEndRef.current = false;
    const color = cols[idx];
    const q = Number(qty[color]) || 0;
    setStatus(`${color}: ${q}`);
    speak(`${color}، ${q}`);
  }, []);

  const speakAllQuantities = useCallback(() => {
    const cols = colorsRef.current;
    const qty = quantitiesRef.current;
    if (cols.length === 0) { speak("کوئی رنگ نہیں"); return; }
    const parts = cols.map(c => `${c}، ${Number(qty[c]) || 0}`);
    speak(parts.join("۔ "));
  }, []);

  const advanceToNext = useCallback(() => {
    idxRef.current += 1;
    setCurrentIdx(idxRef.current);
    speakCurrentColor();
  }, [speakCurrentColor]);

  const hasWord = (text, words) => words.some(w => new RegExp(`\\b${w}\\b`, "i").test(text));

  const handleCommand = useCallback((transcript) => {
    const text = transcript.toLowerCase().trim();
    // "No" → next color WITHOUT clearing
    if (hasWord(text, ["no", "nope", "nahi", "nahin", "نہیں", "نہی", "نو"])) {
      if (atEndRef.current) {
        speak("اگلا آئٹم", () => onNextItemRef.current?.());
        return;
      }
      advanceToNext();
      return;
    }
    // "Done" → clear current color quantity + next color
    if (hasWord(text, ["done", "bas", "بس", "ہوگیا", "ہو گیا", "hogya", "ho gaya", "ڈون"])) {
      if (atEndRef.current) {
        speak("اگلا آئٹم", () => onNextItemRef.current?.());
        return;
      }
      const color = colorsRef.current[idxRef.current];
      if (color && onClearColorRef.current) onClearColorRef.current(color);
      advanceToNext();
      return;
    }
    // "next" → next item
    if (hasWord(text, ["next", "agla", "aage", "نیکسٹ", "اگلا", "آگے"])) {
      speak("اگلا آئٹم", () => onNextItemRef.current?.());
      return;
    }
    // "kam colour" / "sab rang" → speak all quantities
    if (hasWord(text, ["kam", "colour", "color", "sab", "rang", "کم", "کلر", "سب", "رنگ"])) {
      speakAllQuantities();
      return;
    }
    // Unknown → repeat current
    speakCurrentColor();
  }, [speakCurrentColor, speakAllQuantities, advanceToNext]);

  // Setup speech recognition
  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setSrSupported(false); return; }
    const recognition = new SR();
    recognition.lang = "en-US";
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 5;

    recognition.onstart = () => { setMicOn(true); };
    recognition.onresult = (event) => {
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          const transcript = event.results[i][0].transcript.trim();
          setLastHeard(transcript);
          handleCommand(transcript);
        }
      }
    };
    recognition.onerror = (e) => {
      if (e.error === "no-speech" || e.error === "aborted") return;
    };
    recognition.onend = () => {
      setMicOn(false);
      if (isActiveRef.current && !isSpeakingRef.current) {
        try { recognition.start(); } catch (e) {}
      }
    };
    recognitionRef.current = recognition;
    return () => {
      try { recognition.stop(); } catch (e) {}
      if (window.speechSynthesis) window.speechSynthesis.cancel();
    };
  }, [handleCommand]);

  // Start/stop when toggled
  useEffect(() => {
    if (isActive) {
      const start = Math.min(Math.max(0, Number(startIdxRef.current) || 0), Math.max(0, colorsRef.current.length - 1));
      idxRef.current = start;
      setCurrentIdx(start);
      setAtEnd(false);
      atEndRef.current = false;
      setTimeout(() => speakCurrentColor(), 300);
    } else {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      isSpeakingRef.current = false;
      try { recognitionRef.current?.abort(); } catch (e) {}
      setStatus(""); setLastHeard(""); setMicOn(false);
    }
  }, [isActive]);

  // Reset when colors change (new item loaded)
  useEffect(() => {
    if (isActive) {
      idxRef.current = 0;
      setCurrentIdx(0);
      setAtEnd(false);
      atEndRef.current = false;
      setTimeout(() => speakCurrentColor(), 300);
    }
  }, [colors]);

  if (!srSupported) {
    return (
      <div className="flex items-center gap-2 bg-slate-50 rounded-lg border border-slate-200 px-3 py-2 mb-3">
        <MicOff size={16} className="text-slate-400" />
        <span className="text-xs text-slate-400">Voice not available in this browser</span>
      </div>
    );
  }

  const currentColor = colors[currentIdx];

  return (
    <div className={`rounded-xl border-2 p-3 mb-3 transition-colors ${isActive ? "border-purple-300 bg-purple-50" : "border-slate-200 bg-white"}`}>
      <div className="flex items-center gap-2">
        <button
          onClick={onToggle}
          className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold transition-colors shrink-0 ${
            isActive ? "bg-purple-600 text-white animate-pulse" : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {isActive ? <MicOff size={16} /> : <Mic size={16} />}
          {isActive ? "Stop" : "Voice Count"}
        </button>
        <div className="flex-1 min-w-0 flex items-center gap-2 flex-wrap">
          {isActive && currentColor && !atEnd && (
            <span className="flex items-center gap-1.5 text-xs font-bold text-purple-700 bg-purple-100 rounded-md px-2 py-1 shrink-0 animate-pulse">
              <span className="w-3.5 h-3.5 rounded-sm border border-purple-300 shrink-0" style={{ backgroundColor: getColorBg(currentColor) || "#cbd5e1" }} />
              🗣️ {currentColor}: {Number(quantities[currentColor]) || 0}
            </span>
          )}
          {isActive && atEnd && (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-100 rounded-md px-2 py-1 shrink-0">
              ✓ The End — say "next"
            </span>
          )}
          {isActive && (
            <div className="flex flex-col gap-0.5 w-full">
              <span className="text-[10px] text-slate-400 shrink-0">
                {currentIdx + 1}/{colors.length} · Done=clear+next · No=next · next=item · kam colour=all
              </span>
              <span className={`text-[10px] shrink-0 ${micOn ? "text-emerald-600 font-bold" : "text-slate-400"}`}>
                {micOn ? "🎤 Mic ON" : "⏳ Mic off"} {lastHeard && `· heard: "${lastHeard}"`}
              </span>
            </div>
          )}
          {!isActive && (
            <span className="text-xs text-slate-400 flex items-center gap-1">
              <Volume2 size={14} /> System speaks each color name + quantity
            </span>
          )}
        </div>
      </div>
    </div>
  );
}