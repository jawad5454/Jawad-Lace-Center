const star = (n, R, r) => {
  const pts = [];
  for (let i = 0; i < n * 2; i++) {
    const a = (Math.PI * i) / n - Math.PI / 2;
    const rad = i % 2 === 0 ? R : r;
    pts.push(`${100 + rad * Math.cos(a)},${100 + rad * Math.sin(a)}`);
  }
  return pts.join(" ");
};

const wrap = (text) => {
  const words = String(text).trim().split(/\s+/);
  if (words.length <= 3) return [words.join(" ")];
  const mid = Math.ceil(words.length / 2);
  return [words.slice(0, mid).join(" "), words.slice(mid).join(" ")];
};

/** Aafar (offer) ka seal — sitare jaisa badge, jo board par chipka hua lage. */
export default function OfferSeal({ text, size = 200 }) {
  if (!text?.trim()) return null;

  const parts = String(text).split("/").map((s) => s.trim()).filter(Boolean);
  const lines = parts.length > 1 ? parts.slice(0, 3) : wrap(text);
  const fs = lines.length === 1 ? 27 : lines.length === 2 ? 22 : 17;
  const gap = fs * 1.22;
  const y0 = 100 - ((lines.length - 1) * gap) / 2;

  return (
    <svg width={size} height={size} viewBox="0 0 200 200" style={{ display: "block" }}>
      <defs>
        <radialGradient id="sealFill" cx="0.35" cy="0.28" r="0.9">
          <stop offset="0" stopColor="#ffe9a8" />
          <stop offset="0.55" stopColor="#f4c95d" />
          <stop offset="1" stopColor="#c9921f" />
        </radialGradient>
      </defs>
      <polygon points={star(26, 98, 79)} fill="url(#sealFill)" stroke="#fff8e1" strokeWidth="2.5" strokeOpacity="0.85" />
      <circle cx="100" cy="100" r="72" fill="none" stroke="#7a4d08" strokeWidth="2" strokeOpacity="0.5" strokeDasharray="7 6" />
      <text
        x="100"
        y={y0}
        textAnchor="middle"
        dominantBaseline="middle"
        fill="#241503"
        fontFamily="'Noto Naskh Arabic', 'Plus Jakarta Sans', sans-serif"
        fontWeight="800"
        fontSize={fs}
        direction="rtl"
      >
        {lines.map((ln, i) => (
          <tspan key={i} x="100" dy={i === 0 ? 0 : gap}>
            {ln}
          </tspan>
        ))}
      </text>
    </svg>
  );
}