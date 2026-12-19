/** Hingami (urgency) patti — surkh patti jo board ke upar chipki hui lage. */
export default function UrgencyRibbon({ text, fontSize = 30, rotate = 0, place = "top" }) {
  if (!text?.trim()) return null;

  const atBottom = place === "bottom";

  return (
    <div
      style={{
        position: "absolute",
        top: atBottom ? undefined : "3.5%",
        bottom: atBottom ? "3.5%" : undefined,
        left: "50%",
        transform: `translateX(-50%) rotate(${Number(rotate) || 0}deg)`,
        zIndex: 3,
        maxWidth: "88%",
        padding: `${Math.round(fontSize * 0.3)}px ${Math.round(fontSize * 0.9)}px`,
        borderRadius: 999,
        background: "linear-gradient(90deg, #8f1016, #df3a2f 55%, #8f1016)",
        color: "#fff7ed",
        fontFamily: "'Noto Naskh Arabic', 'Plus Jakarta Sans', sans-serif",
        fontSize,
        fontWeight: 700,
        lineHeight: 1.35,
        textAlign: "center",
        whiteSpace: "nowrap",
        overflow: "hidden",
        textOverflow: "ellipsis",
        border: `${Math.max(2, Math.round(fontSize * 0.08))}px solid rgba(255,255,255,0.6)`,
        boxShadow: "0 10px 26px rgba(0,0,0,0.45), inset 0 0 18px rgba(255,255,255,0.16)",
        direction: "rtl",
      }}
    >
      {text}
    </div>
  );
}