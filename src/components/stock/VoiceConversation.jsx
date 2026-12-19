import { useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Volume2, Square } from "lucide-react";

export default function VoiceConversation({ messages, isListening, isSpeaking, isThinking, onToggleListen, currentItem, currentColor, itemIndex, totalItems, qty }) {
  const scrollRef = useRef(null);

  useEffect(() => {
    if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
  }, [messages]);

  return (
    <div className="flex flex-col h-full">
      {/* Context card */}
      <div className="px-4 pt-3 pb-2">
        <div className="bg-white rounded-2xl border border-slate-200 p-3 shadow-card">
          <div className="flex items-center justify-between">
            <div className="min-w-0">
              <p className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">{itemIndex + 1} / {totalItems}</p>
              <p className="font-bold text-lg text-slate-900 truncate">{currentItem?.name || "—"}</p>
              <p className="text-sm text-primary font-medium">{currentColor || "—"}</p>
            </div>
            <div className="text-right shrink-0">
              <p className="text-[10px] text-slate-400">Qty</p>
              <p className="text-2xl font-bold tabular-nums text-slate-900">{qty}</p>
            </div>
          </div>
        </div>
      </div>

      {/* Conversation transcript */}
      <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-2 space-y-2 no-scrollbar">
        <AnimatePresence>
          {messages.map((msg, i) => (
            <motion.div
              key={i}
              initial={{ opacity: 0, y: 10, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              className={`flex ${msg.role === "user" ? "justify-end" : "justify-start"}`}
            >
              <div className={`max-w-[80%] rounded-2xl px-3.5 py-2.5 text-sm ${msg.role === "user" ? "bg-primary text-primary-foreground rounded-br-md" : "bg-white border border-slate-200 text-slate-700 rounded-bl-md shadow-card"}`}>
                {msg.role === "app" && <Volume2 size={12} className="inline mr-1 text-primary" />}
                {msg.text}
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {isThinking && (
          <div className="flex justify-start">
            <div className="bg-white border border-slate-200 rounded-2xl rounded-bl-md px-3.5 py-2.5 shadow-card">
              <div className="flex gap-1">
                <span className="w-2 h-2 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: "0ms" }} />
                <span className="w-2 h-2 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: "150ms" }} />
                <span className="w-2 h-2 bg-slate-300 rounded-full animate-bounce" style={{ animationDelay: "300ms" }} />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Mic button */}
      <div className="px-4 pb-4 pt-2">
        <div className="flex items-center justify-center gap-4">
          <button
            onClick={onToggleListen}
            className={`relative w-20 h-20 rounded-full flex items-center justify-center transition-all active:scale-95 ${isListening ? "bg-red-500 text-white" : "bg-primary text-primary-foreground"}`}
          >
            {isListening && (
              <span className="absolute inset-0 rounded-full bg-red-500 animate-ping opacity-20" />
            )}
            {isSpeaking ? <Square size={28} /> : isListening ? <MicOff size={32} /> : <Mic size={32} />}
          </button>
        </div>
        <p className="text-center text-xs text-slate-400 mt-2">
          {isSpeaking ? "بول رہا ہوں..." : isListening ? "سن رہا ہوں... بولیں" : "بولنے کے لیے دبائیں"}
        </p>
      </div>
    </div>
  );
}