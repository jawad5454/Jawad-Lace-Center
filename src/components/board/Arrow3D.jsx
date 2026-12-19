import React, { useId } from "react";

const PATH = "M8 34 L62 34 L62 15 L108 48 L62 81 L62 62 L8 62 Z";
const BOX_W = 120;
const BOX_H = 96;
// Extrusion ki simt (viewBox units) — neeche-dahin, taake samna upar-bayan roshan rahe
const UX = 0.78;
const UY = 0.62;

const rgb = (hex) => {
  const h = String(hex || "#f4c95d").replace("#", "");
  const v = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
  return [0, 2, 4].map((i) => parseInt(v.slice(i, i + 2), 16) || 0);
};

const mix = (hex, target, t) => {
  const a = rgb(hex);
  const b = rgb(target);
  return `rgb(${a.map((c, i) => Math.round(c + (b[i] - c) * t)).join(",")})`;
};

const withAlpha = (hex, a) => {
  const [r, g, b] = rgb(hex);
  return `rgba(${r},${g},${b},${a})`;
};

/**
 * Asli 3D block teer — solid extrusion, roshni/saya aur kaghaz se bahar ubhaar (tilt).
 * depth = 3D motai (0-30), pop = kaghaz se bahar nikalne ka zavia (0-60 deg).
 */
export default function Arrow3D({
  size,
  color,
  rotate = 0,
  depth = 12,
  pop = 18,
  out = 0,
  beam = 0,
  beamAngle = 0,
  beamLength = 100,
}) {
  const gid = `a3d${useId().replace(/:/g, "")}`;
  const d = Math.max(0, Math.min(30, Number(depth) || 0));
  const tilt = Math.max(0, Math.min(60, Number(pop) || 0));
  // "Padhne wale ki taraf" — teer kaghaz se bahar nikal kar samne khare shakhs ki taraf jhukta hai
  const outTilt = Math.max(0, Math.min(80, Number(out) || 0));

  // Poora solid hamesha ek hi dabbe mein fit rahe — is liye naap khud adjust karte hain
  const bw = 100 + d * UX;
  const bh = 66 + d * UY;
  const m = 3;
  const s = Math.min((BOX_W - m * 2) / bw, (BOX_H - m * 2) / bh);
  const tx = m + ((BOX_W - m * 2) - bw * s) / 2 - 8 * s;
  const ty = m + ((BOX_H - m * 2) - bh * s) / 2 - 15 * s;

  const sideNear = mix(color, "#000000", 0.34);
  const sideFar = mix(color, "#000000", 0.72);
  const edge = mix(color, "#ffffff", 0.55);

  const layers = [];
  for (let i = d; i >= 1; i--) layers.push(i);

  const h = size * 0.62;
  const power = Math.max(0, Math.min(100, Number(beam) || 0)) / 100;
  const len = Math.max(0.4, Math.min(2.2, (Number(beamLength) || 100) / 100));

  return (
    <div
      style={{
        position: "relative",
        width: size,
        height: h,
        flex: "0 0 auto",
        transform:
          outTilt > 0
            ? `perspective(${Math.round(size * 3)}px) rotateX(${outTilt}deg) rotate(${rotate}deg)`
            : `rotate(${rotate}deg) perspective(${Math.round(size * 3)}px) rotateX(${tilt}deg)`,
        filter: `drop-shadow(${Math.round(size * 0.035)}px ${Math.round(size * 0.055)}px ${Math.round(
          size * 0.05
        )}px rgba(0,0,0,0.5))`,
      }}
    >
      {power > 0 && (
        <div
          style={{
            position: "absolute",
            left: "50%",
            top: "50%",
            width: size,
            height: size,
            transform: `translate(-50%, -50%) rotate(${Number(beamAngle) || 0}deg)`,
            pointerEvents: "none",
          }}
        >
          {/* Teer ke peeche roshni ka halo */}
          <div
            style={{
              position: "absolute",
              left: "50%",
              top: "50%",
              width: size * 1.7,
              height: size * 1.7,
              transform: "translate(-50%, -50%)",
              borderRadius: "50%",
              background: `radial-gradient(circle, ${withAlpha(color, 0.45)} 0%, ${withAlpha(color, 0.15)} 42%, transparent 72%)`,
              filter: `blur(${size * 0.03}px)`,
              opacity: power,
            }}
          />
          {/* Nok se aage nikalne wali chamakti lakeer */}
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: size * 0.78,
              width: size * 1.15 * len,
              height: size * (0.08 + 0.1 * power),
              transform: "translateY(-50%)",
              clipPath: "polygon(0 50%, 7% 0, 100% 32%, 100% 68%, 7% 100%)",
              background: `linear-gradient(90deg, ${withAlpha(color, 0.9)}, ${withAlpha(color, 0.32)} 60%, transparent)`,
              filter: `blur(${size * 0.014}px)`,
              opacity: 0.35 + 0.65 * power,
            }}
          />
          {/* Laser core */}
          <div
            style={{
              position: "absolute",
              top: "50%",
              left: size * 0.8,
              width: size * 1.05 * len,
              height: Math.max(2, size * 0.018),
              transform: "translateY(-50%)",
              background: `linear-gradient(90deg, #ffffff, ${withAlpha(color, 0.7)} 55%, transparent)`,
              filter: `blur(${size * 0.007}px)`,
              opacity: 0.55 + 0.45 * power,
            }}
          />
        </div>
      )}
      <svg
        width={size}
        height={h}
        viewBox={`0 0 ${BOX_W} ${BOX_H}`}
        style={{ display: "block", overflow: "visible" }}
      >
        <defs>
          {/* Samne wale rukh ki roshni: upar-bayan chamak, neeche saya */}
          <linearGradient id={`${gid}f`} x1="0" y1="0" x2="0.4" y2="1">
            <stop offset="0" stopColor="#ffffff" stopOpacity="0.5" />
            <stop offset="0.4" stopColor="#ffffff" stopOpacity="0.1" />
            <stop offset="1" stopColor="#000000" stopOpacity="0.32" />
          </linearGradient>
        </defs>

        <g transform={`translate(${tx} ${ty}) scale(${s})`}>
          {/* Solid kinare — peeche se aage tak, gehri se roshan */}
          {layers.map((i) => (
            <path
              key={i}
              d={PATH}
              transform={`translate(${i * UX} ${i * UY})`}
              fill={mix(sideNear, sideFar, i / Math.max(1, d))}
            />
          ))}
          {/* Samna + bevel + chamak */}
          <path d={PATH} fill={color} stroke={edge} strokeWidth="1.3" strokeOpacity="0.65" strokeLinejoin="round" />
          <path d={PATH} fill={`url(#${gid}f)`} />
        </g>
      </svg>
    </div>
  );
}