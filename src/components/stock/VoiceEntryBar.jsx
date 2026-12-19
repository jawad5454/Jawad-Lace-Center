import { useState, useRef, useEffect, forwardRef, useImperativeHandle } from "react";
import { Mic, MicOff, Keyboard } from "lucide-react";
import { useLanguage } from "@/lib/i18n";
import { getColorBg } from "@/lib/colors";

const URDU_NUMBERS = {
  'صفر': 0, 'ایک': 1, 'دو': 2, 'تین': 3, 'چار': 4, 'پانچ': 5,
  'چھ': 6, 'چھے': 6, 'سات': 7, 'آٹھ': 8, 'نو': 9, 'دس': 10,
  'گیارہ': 11, 'بارہ': 12, 'تیرہ': 13, 'چودہ': 14, 'پندرہ': 15,
  'سولہ': 16, 'سترہ': 17, 'اٹھارہ': 18, 'انیس': 19, 'بیس': 20,
  'اکبیس': 21, 'بائیس': 22, 'تیئیس': 23, 'چوبیس': 24, 'پچیس': 25,
  'چھبیس': 26, 'ستائیس': 27, 'اٹھائیس': 28, 'انتالیس': 29, 'تیس': 30,
  'اکتیس': 31, 'بتیس': 32, 'تینتیس': 33, 'چونتیس': 34, 'پینتیس': 35,
  'چھتیس': 36, 'سینتیس': 37, 'اڑتیس': 38, 'انتالیس': 39, 'چالیس': 40,
  'اکتالیس': 41, 'بیالیس': 42, 'تینتالیس': 43, 'چوالیس': 44, 'پینتالیس': 45,
  'چھیالیس': 46, 'سینتالیس': 47, 'اڑتالیس': 48, 'انچاس': 49, 'پچاس': 50,
  'ساٹھ': 60, 'ستر': 70, 'اسی': 80, 'نوے': 90, 'سو': 100,
  'دو سو': 200, 'تین سو': 300, 'پانچ سو': 500,
};

// Takes the LAST number mentioned in the text (so self-corrections like
// "paanch... nahi das" resolve to 10). Handles overlaps so a longer word
// (e.g. اکبیس=21) is preferred over a shorter one inside it (بیس=20).
function parseNumber(text) {
  text = text.trim();
  const matches = [];
  let re;
  while ((re = /\d+/g.exec(text)) !== null) matches.push({ pos: re.index, len: re[0].length, num: parseInt(re[0]) });
  while ((re = /[۰-۹]+/g.exec(text)) !== null) {
    const val = re[0].replace(/[۰-۹]/g, d => '۰۱۲۳۴۵۶۷۸۹'.indexOf(d));
    matches.push({ pos: re.index, len: re[0].length, num: parseInt(val) });
  }
  for (const [word, num] of Object.entries(URDU_NUMBERS)) {
    let from = 0;
    let at;
    while ((at = text.indexOf(word, from)) !== -1) { matches.push({ pos: at, len: word.length, num }); from = at + 1; }
  }
  if (!matches.length) return null;
  matches.sort((a, b) => a.pos - b.pos || b.len - a.len);
  const picked = [];
  let lastEnd = -1;
  for (const m of matches) {
    if (m.pos >= lastEnd) { picked.push(m); lastEnd = m.pos + m.len; }
  }
  return picked.length ? picked[picked.length - 1].num : null;
}

// Question words (Urdu/English) that signal a query, not a set command
const QUESTION_WORDS = ['کيا', 'کتنا', 'کتني', 'کتنے', 'کيا ہے', 'کتنا ہے', 'کیٹن', 'quantity', 'qty', 'how much', 'how many', 'کیا qty', 'کتنی ہے'];
function isQuestion(text) {
  const t = text.toLowerCase();
  return QUESTION_WORDS.some(w => t.includes(w.toLowerCase()));
}

const VoiceEntryBar = forwardRef(function VoiceEntryBar({ colors, quantities = {}, isListening, onToggleListening, onVoiceEntry, onCurrentColorChange, onAdvanceItem, autoAdvanceDelay = 800, waitingDelay = 5000, startColorIndex = 0, hideToggleButton = false }, ref) {
  const { t } = useLanguage();
  const [lastHeard, setLastHeard] = useState("");
  const [currentIdx, setCurrentIdx] = useState(0);
  const [srSupported, setSrSupported] = useState(true);
  const [complete, setComplete] = useState(false);
  const [isOnline, setIsOnline] = useState(navigator.onLine);
  const [manualValue, setManualValue] = useState("");
  const recognitionRef = useRef(null);
  const isListeningRef = useRef(isListening);
  const idxRef = useRef(0);
  const colorsRef = useRef(colors);
  const isSpeakingRef = useRef(false);
  const echoCooldownRef = useRef(false);
  const onVoiceEntryRef = useRef(onVoiceEntry);
  const onCurrentColorChangeRef = useRef(onCurrentColorChange);
  const onAdvanceItemRef = useRef(onAdvanceItem);
  const quantitiesRef = useRef(quantities);
  const waitingTimerRef = useRef(null);
  const advanceTimerRef = useRef(null);
  const advanceDelayRef = useRef(autoAdvanceDelay);
  const waitingDelayRef = useRef(waitingDelay);
  const manualInputRef = useRef(null);

  colorsRef.current = colors;
  isListeningRef.current = isListening;
  onVoiceEntryRef.current = onVoiceEntry;
  onCurrentColorChangeRef.current = onCurrentColorChange;
  onAdvanceItemRef.current = onAdvanceItem;
  quantitiesRef.current = quantities;
  advanceDelayRef.current = autoAdvanceDelay;
  waitingDelayRef.current = waitingDelay;

  const canUseSpeech = srSupported;
  const useManualMode = isListening && !canUseSpeech;

  const speak = (text) => {
    if (!window.speechSynthesis) return;
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(text);
    utter.lang = 'ur-PK';
    utter.rate = 1.25;
    isSpeakingRef.current = true;
    echoCooldownRef.current = true;
    utter.onend = () => {
      isSpeakingRef.current = false;
      // Brief cooldown so the mic does not pick up the system's own echo
      setTimeout(() => {
        echoCooldownRef.current = false;
        // Start the waiting window now — user has the full delay to answer
        startWaitingTimer();
        // Recognition may have stopped (timeout) while we were speaking — restart it
        if (isListeningRef.current && recognitionRef.current) {
          try { recognitionRef.current.start(); } catch (e) {}
        }
      }, 300);
      if (useManualMode && manualInputRef.current) {
        setTimeout(() => manualInputRef.current?.focus(), 100);
      }
    };
    window.speechSynthesis.speak(utter);
  };

  const clearWaitingTimer = () => {
    if (waitingTimerRef.current) { clearTimeout(waitingTimerRef.current); waitingTimerRef.current = null; }
  };

  const startWaitingTimer = () => {
    clearWaitingTimer();
    const delay = waitingDelayRef.current;
    if (delay > 0) {
      waitingTimerRef.current = setTimeout(() => {
        // No answer came — do NOT advance. Re-ask the SAME color so the user
        // is reminded what color they're on, but the system waits for them.
        askCurrentColor();
      }, delay);
    }
  };

  const askCurrentColor = () => {
    const cols = colorsRef.current;
    const idx = idxRef.current;
    if (idx >= cols.length) {
      setComplete(true);
      clearWaitingTimer();
      speak(t("voice.allDone") || "All colors done");
      onCurrentColorChangeRef.current?.(null, idx);
      return;
    }
    setComplete(false);
    onCurrentColorChangeRef.current?.(cols[idx], idx);
    speak(cols[idx] + "؟");
  };

  const processAnswer = (num) => {
    clearWaitingTimer();
    const color = colorsRef.current[idxRef.current];
    if (color) onVoiceEntryRef.current(color, num);
    idxRef.current += 1;
    setCurrentIdx(idxRef.current);
    setTimeout(() => askCurrentColor(), 250);
  };

  // Handle a spoken command that names a specific color, e.g.
  // "flan colour par x kardo"  → set that color's qty to x
  // "flan colour mein kya qty hai" → speak the current qty of that color
  // Returns true if the transcript was handled as a command.
  const processCommand = (transcript) => {
    const cols = colorsRef.current;
    const mentionedColors = cols.filter(c => transcript.includes(c));
    if (mentionedColors.length === 0) return false;
    // Use the last mentioned color (in case the user named several)
    const targetColor = mentionedColors[mentionedColors.length - 1];
    const num = parseNumber(transcript);
    if (num !== null) {
      // "set <color> to <num>" — record it and jump to that color, then continue
      clearWaitingTimer();
      onVoiceEntryRef.current(targetColor, num);
      const newIdx = cols.indexOf(targetColor);
      idxRef.current = newIdx;
      setCurrentIdx(newIdx);
      setComplete(false);
      onCurrentColorChangeRef.current?.(targetColor, newIdx);
      speak(targetColor + " " + num);
      setTimeout(() => {
        // Continue asking from the next color
        idxRef.current = newIdx + 1;
        setCurrentIdx(idxRef.current);
        askCurrentColor();
      }, 900);
      return true;
    }
    if (isQuestion(transcript)) {
      // "what qty is in <color>?" — speak the current qty
      const cur = Number(quantitiesRef.current[targetColor]) || 0;
      speak(targetColor + " " + cur);
      startWaitingTimer();
      return true;
    }
    // Only a color name was said — jump to it (no number, no question)
    clearWaitingTimer();
    const newIdx = cols.indexOf(targetColor);
    idxRef.current = newIdx;
    setCurrentIdx(newIdx);
    setComplete(false);
    askCurrentColor();
    return true;
  };

  // Expose imperative handle so the parent can feed a manual entry into the voice flow
  useImperativeHandle(ref, () => ({
    processManualAnswer: (color, num) => {
      const cols = colorsRef.current;
      const idx = cols.indexOf(color);
      // Only advance if the manual entry is for the color currently being asked
      if (idx >= 0 && idx === idxRef.current) {
        clearWaitingTimer();
        idxRef.current += 1;
        setCurrentIdx(idxRef.current);
        setTimeout(() => askCurrentColor(), 250);
      }
    }
  }));

  useEffect(() => {
    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) { setSrSupported(false); return; }

    const recognition = new SR();
    recognition.lang = 'ur-PK';
    // Continuous = mic stays on the whole time → no repeated on/off tones
    recognition.continuous = true;
    recognition.interimResults = false;
    recognition.maxAlternatives = 3;

    // Digit-only grammar to focus recognition on numbers
    const SGL = window.SpeechGrammarList || window.webkitSpeechGrammarList;
    if (SGL) {
      try {
        const digits = [0,1,2,3,4,5,6,7,8,9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,60,70,80,90,100,200,300,500];
        const urduWords = ['صفر','ایک','دو','تین','چار','پانچ','چھ','چھے','سات','آٹھ','نو','دس','گیارہ','بارہ','تیرہ','چودہ','پندرہ','سولہ','سترہ','اٹھارہ','انیس','بیس','اکبیس','بائیس','تیئیس','چوبیس','پچیس','چھبیس','ستائیس','اٹھائیس','انتالیس','تیس','اکتیس','بتیس','تینتیس','چونتیس','پینتیس','چھتیس','سینتیس','اڑتیس','انتالیس','چالیس','اکتالیس','بیالیس','تینتالیس','چوالیس','پینتالیس','چھیالیس','سینتالیس','اڑتالیس','انچاس','پچاس','ساٹھ','ستر','اسی','نوے','سو'];
        const numStr = [...digits.map(String), ...urduWords].join(' | ');
        const grammar = `#JSGF V1.0; grammar digits; public <digit> = ${numStr} ;`;
        const list = new SGL();
        list.addFromString(grammar, 1);
        recognition.grammars = list;
      } catch (e) {}
    }

    recognition.onresult = (event) => {
      // Ignore everything the mic hears while the system is speaking (anti-echo)
      if (isSpeakingRef.current || echoCooldownRef.current) return;
      for (let i = event.resultIndex; i < event.results.length; i++) {
        if (event.results[i].isFinal) {
          const resultItem = event.results[i];
          // Gather the best transcript + the last number across all alternatives
          let num = null; let transcript = "";
          for (let a = 0; a < resultItem.length; a++) {
            const tr = resultItem[a].transcript.trim();
            if (tr && !transcript) transcript = tr;
            const parsed = parseNumber(tr);
            if (parsed !== null) num = parsed; // keep the last one found
          }
          setLastHeard(transcript);
          // First try to interpret it as a named-color command
          if (processCommand(transcript)) return;
          if (num !== null) {
            processAnswer(num);
          } else {
            // Reset the waiting window — user is talking, give them more time
            startWaitingTimer();
          }
        }
      }
    };

    recognition.onerror = (e) => {
      if (e.error === 'no-speech' || e.error === 'aborted') return;
    };

    recognition.onend = () => {
      // Auto-restart only if truly ended (timeout) — not on every speak cycle
      if (isListeningRef.current && !isSpeakingRef.current) {
        try { recognition.start(); } catch (e) {}
      }
    };

    recognitionRef.current = recognition;
    return () => {
      try { recognition.stop(); } catch (e) {}
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      clearWaitingTimer();
    };
  }, []);

  // Track online/offline status
  useEffect(() => {
    const handleOnline = () => setIsOnline(true);
    const handleOffline = () => setIsOnline(false);
    window.addEventListener("online", handleOnline);
    window.addEventListener("offline", handleOffline);
    return () => {
      window.removeEventListener("online", handleOnline);
      window.removeEventListener("offline", handleOffline);
    };
  }, []);

  useEffect(() => {
    if (isListening) {
      const startIdx = (typeof startColorIndex === "number" && startColorIndex >= 0 && startColorIndex < colorsRef.current.length) ? startColorIndex : 0;
      idxRef.current = startIdx;
      setCurrentIdx(startIdx);
      setComplete(false);
      setManualValue("");
      setTimeout(() => {
        if (colorsRef.current.length > 0) askCurrentColor();
      }, 150);
    } else {
      if (window.speechSynthesis) window.speechSynthesis.cancel();
      isSpeakingRef.current = false;
      echoCooldownRef.current = false;
      setComplete(false);
      clearWaitingTimer();
      try { recognitionRef.current?.abort(); } catch (e) {}
    }
  }, [isListening]);

  useEffect(() => {
    if (complete && isListening) {
      const timer = setTimeout(() => {
        onAdvanceItemRef.current?.();
      }, 700);
      return () => clearTimeout(timer);
    }
  }, [complete, isListening]);

  const handleManualSubmit = (e) => {
    e?.preventDefault();
    const val = manualValue.trim();
    if (val === "") return;
    const num = parseNumber(val);
    if (num !== null) {
      setManualValue("");
      processAnswer(num);
    } else {
      setManualValue("");
    }
  };

  if (!srSupported && isOnline) {
    return (
      <div className="flex items-center gap-2 bg-slate-50 rounded-lg border border-slate-200 px-3 py-2 mb-3">
        <MicOff size={16} className="text-slate-400" />
        <span className="text-xs text-slate-400">Voice input is not available in this browser</span>
      </div>
    );
  }

  const currentColor = colors[currentIdx];

  return (
    <div className={`rounded-xl border-2 p-2 mb-3 transition-colors ${isListening ? (useManualMode ? "border-amber-300 bg-amber-50" : "border-blue-300 bg-blue-50") : "border-slate-200 bg-white"}`}>
      <div className="flex items-center gap-2">
        {!hideToggleButton && (
        <button
          onClick={onToggleListening}
          className={`flex items-center gap-1.5 rounded-lg px-4 py-2 text-sm font-bold transition-colors shrink-0 ${
            isListening
              ? (useManualMode ? "bg-amber-500 text-white" : "bg-red-500 text-white animate-pulse")
              : "bg-slate-900 text-white hover:bg-slate-800"
          }`}
        >
          {isListening ? (useManualMode ? <Keyboard size={16} /> : <MicOff size={16} />) : <Mic size={16} />}
          {isListening ? (useManualMode ? (t("voice.offlineMode") || "Offline") : t("voice.listening") || "Listening") : t("voice.title") || "Voice"}
        </button>
        )}
        <div className="flex-1 min-w-0 flex items-center gap-2">
          {isListening && currentColor && !complete && (
            <span className="flex items-center gap-1.5 text-xs font-bold text-blue-700 bg-blue-100 rounded-md px-2 py-1 shrink-0 animate-pulse">
              <span className="w-3.5 h-3.5 rounded-sm border border-blue-300 shrink-0" style={{ backgroundColor: getColorBg(currentColor) || "#cbd5e1" }} />
              🗣️ {currentColor}؟
            </span>
          )}
          {isListening && complete && (
            <span className="text-xs font-bold text-emerald-700 bg-emerald-100 rounded-md px-2 py-1 shrink-0">
              ✓ {t("voice.allDone") || "All colors done"}
            </span>
          )}
          {isListening && (
            <span className="text-xs text-slate-400 shrink-0">{currentIdx}/{colors.length}</span>
          )}
          {lastHeard && (
            <span className="text-xs text-slate-500 truncate">"{lastHeard}"</span>
          )}
          {!isListening && (
            <span className="text-xs text-slate-400">{t("voice.hint") || "Say each color's quantity by voice — asks in order"}</span>
          )}
        </div>
      </div>
      {isListening && useManualMode && !complete && (
        <form onSubmit={handleManualSubmit} className="mt-2 flex items-center gap-2">
          <span className="text-[10px] text-amber-600 shrink-0">{t("voice.manualHint") || "Type number + Enter"}</span>
          <input
            ref={manualInputRef}
            type="text"
            inputMode="numeric"
            value={manualValue}
            onChange={(e) => setManualValue(e.target.value)}
            placeholder="0"
            className="flex-1 h-9 px-3 text-sm border-2 border-amber-200 rounded-lg focus:outline-none focus:border-amber-500 bg-white"
          />
          <button type="submit" className="bg-amber-500 text-white rounded-lg px-3 py-2 text-sm font-medium hover:bg-amber-600 transition-colors shrink-0">
            Enter
          </button>
        </form>
      )}
    </div>
  );
});

export default VoiceEntryBar;