/**
 * Raaste ke qadam — teer ke peeche se aage tak, taake gahak bina soche nishan ke peeche chale
 * (footpath / following effect). Teer ke saath hi ghumta hai.
 */
export default function ArrowTrail({ size, color, rotate = 0, count = 5 }) {
  const n = Math.max(2, Math.min(8, Number(count) || 5));
  const W = 200;
  const H = 80;
  const step = (W - 34) / n;

  const feet = Array.from({ length: n }, (_, i) => {
    const t = i / (n - 1 || 1); // 0 = door (chhota), 1 = teer ke paas (bara)
    return {
      x: 24 + i * step,
      y: i % 2 === 0 ? 57 : 23,
      s: 0.55 + 0.45 * t,
      flip: i % 2 === 0,
      o: 0.38 + 0.55 * t,
    };
  });

  return (
    <div
      style={{
        position: "absolute",
        left: 0,
        top: "50%",
        width: size * 1.15,
        height: size * 0.46,
        transform: `rotate(${rotate}deg) translate(-100%, -50%)`,
        transformOrigin: "right center",
        pointerEvents: "none",
      }}
    >
      <svg width="100%" height="100%" viewBox={`0 0 ${W} ${H}`}>
        <line
          x1="14"
          y1="40"
          x2={W - 6}
          y2="40"
          stroke={color}
          strokeOpacity="0.32"
          strokeWidth="1.8"
          strokeDasharray="9 11"
        />
        {feet.map((f, i) => (
          <g
            key={i}
            transform={`translate(${f.x} ${f.y}) scale(${f.flip ? -f.s : f.s} ${f.s})`}
            opacity={f.o}
          >
            <ellipse cx="7" cy="0" rx="9.5" ry="6" fill={color} />
            <ellipse cx="-8" cy="0" rx="5.6" ry="4.6" fill={color} opacity="0.8" />
          </g>
        ))}
      </svg>
    </div>
  );
}