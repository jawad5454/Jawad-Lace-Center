import Arrow3D from "@/components/board/Arrow3D";
import ArrowTrail from "@/components/board/ArrowTrail";
import UrgencyRibbon from "@/components/board/UrgencyRibbon";
import OfferSeal from "@/components/board/OfferSeal";
import { getBoardSize, getBoardTheme } from "@/lib/board/presets";

const URDU = "'Noto Naskh Arabic', 'Plus Jakarta Sans', sans-serif";
const LATIN = "'Sora', 'Plus Jakarta Sans', sans-serif";

/** Har size ke liye alag naap taake board har shakal mein khubsurat lage. */
const TYPE = {
  banner: { pad: 54, shop: 36, head: 112, line: 44, meta: 38, arrow: 250 },
  poster: { pad: 60, shop: 38, head: 96, line: 46, meta: 42, arrow: 190 },
  square: { pad: 56, shop: 36, head: 88, line: 42, meta: 38, arrow: 180 },
  strip: { pad: 34, shop: 32, head: 86, line: 34, meta: 30, arrow: 240 },
  flyer: { pad: 46, shop: 30, head: 74, line: 36, meta: 32, arrow: 150 },
};

/** Bara 3D teer (nishan) — kis taraf jana hai. */
function DirArrow({
  dir,
  size,
  color,
  angle = 0,
  depth = 12,
  pop = 18,
  beam = 0,
  beamAngle = 0,
  beamLength = 100,
  steps = 0,
  trailAngle = 0,
  out = 0,
}) {
  const rot = { right: 0, left: 180, up: -90, down: 90, reader: 90 }[dir] ?? 0;
  return (
    <div style={{ position: "relative", flex: "0 0 auto" }}>
      {steps > 0 && (
        <ArrowTrail size={size} color={color} rotate={rot + angle + trailAngle} count={steps} />
      )}
      <Arrow3D
        size={size}
        color={color}
        rotate={rot + angle}
        depth={depth}
        pop={pop}
        beam={beam}
        beamAngle={beamAngle}
        beamLength={beamLength}
        out={out}
      />
    </div>
  );
}

export default function ShopBoard({ data }) {
  const size = getBoardSize(data.size);
  const theme = getBoardTheme(data.theme);
  const t = TYPE[size.key] || TYPE.banner;
  const isStrip = (size.layout || "hero") === "strip";
  const arrowAngle = Number(data.arrow_angle) || 0;
  const arrowDepth = Number(data.arrow_depth ?? 12);
  const arrowPop = Number(data.arrow_pop ?? 18);
  const arrowOut = data.arrow === "reader" ? Number(data.arrow_out ?? 0) : 0;
  const beam = Number(data.beam ?? 0);
  const beamAngle = Number(data.beam_angle ?? 0);
  const beamLength = Number(data.beam_length ?? 100);
  const steps = Number(data.footsteps ?? 0);
  const trailAngle = Number(data.trail_angle ?? 0);
  const seal = Math.round(
    Math.min(size.w, size.h) * 0.22 * (Number(data.seal_scale ?? 100) / 100)
  );
  const sideArrow = isStrip || (size.key === "banner" && (data.arrow === "right" || data.arrow === "left"));
  const bottomArrow = data.arrow !== "none" && !sideArrow;

  const shopName = data.shop?.trim() ? (
    <p
      style={{
        margin: 0,
        zIndex: 1,
        fontFamily: LATIN,
        fontSize: t.shop,
        letterSpacing: 3,
        fontWeight: 600,
        color: theme.accent,
        textAlign: "center",
      }}
    >
      {data.shop}
    </p>
  ) : null;

  const headline = (
    <h1
      style={{
        margin: 0,
        fontFamily: URDU,
        fontSize: t.head,
        lineHeight: 1.35,
        fontWeight: 700,
        color: theme.text,
        textAlign: "center",
      }}
    >
      {data.headline?.trim() || "بڑی سطر یہاں لکھیں"}
    </h1>
  );

  const contactFilled = !!(data.address?.trim() || data.phone?.trim());

  const contact = (
    <div
      style={{
        display: "flex",
        flexWrap: "wrap",
        justifyContent: "center",
        gap: t.pad * 0.4,
        fontSize: t.meta,
        lineHeight: 1.6,
        color: theme.accent,
      }}
    >
      {data.address?.trim() && <span>{data.address}</span>}
      {data.phone?.trim() && <span style={{ opacity: 0.75 }}>رابطہ: {data.phone}</span>}
      {!contactFilled && <span>پتہ: ______</span>}
      {!contactFilled && <span style={{ opacity: 0.75 }}>رابطہ: ______</span>}
    </div>
  );

  return (
    <div
      style={{
        width: size.w,
        height: size.h,
        background: `linear-gradient(140deg, ${theme.bg[0]}, ${theme.bg[1]})`,
        color: theme.text,
        fontFamily: URDU,
        direction: "rtl",
        position: "relative",
        overflow: "hidden",
        boxSizing: "border-box",
        padding: t.pad * 1.4,
        display: "flex",
        flexDirection: isStrip ? "row" : "column",
        alignItems: "center",
        justifyContent: "center",
        gap: isStrip ? t.pad : t.pad * 0.45,
      }}
    >
      <div
        style={{
          position: "absolute",
          inset: t.pad * 0.45,
          border: `5px double ${theme.accent}`,
          borderRadius: 22,
          opacity: 0.45,
        }}
      />
      <div
        style={{
          position: "absolute",
          top: -size.h * 0.28,
          left: "50%",
          marginLeft: -size.w * 0.35,
          width: size.w * 0.7,
          height: size.w * 0.7,
          borderRadius: "50%",
          background: `radial-gradient(circle, ${theme.accent}22, transparent 68%)`,
        }}
      />

      <UrgencyRibbon
        text={data.urgency_on ? data.urgency_text : ""}
        fontSize={t.meta * 0.85 * (Number(data.ribbon_scale ?? 100) / 100)}
        rotate={Number(data.ribbon_angle ?? 358)}
        place={data.ribbon_place || "top"}
      />

      {data.offer_on && data.offer_text?.trim() && (
        <div
          style={{
            position: "absolute",
            left: t.pad * 0.5,
            bottom: t.pad * 0.5,
            zIndex: 3,
            transform: `rotate(${Number(data.seal_angle ?? 350)}deg)`,
            filter: "drop-shadow(0 10px 20px rgba(0,0,0,0.45))",
          }}
        >
          <OfferSeal text={data.offer_text} size={seal} />
        </div>
      )}

      {isStrip ? (
        <>
          {data.arrow === "left" && <DirArrow dir="left" size={t.arrow} color={theme.accent} angle={arrowAngle} depth={arrowDepth} pop={arrowPop} beam={beam} beamAngle={beamAngle} beamLength={beamLength} steps={steps} trailAngle={trailAngle} out={arrowOut} />}
          {shopName}
          <div style={{ zIndex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: t.pad * 0.2, minWidth: 0 }}>
            {headline}
            {contactFilled && contact}
          </div>
          {data.arrow !== "left" && data.arrow !== "none" && (
            <DirArrow dir={data.arrow} size={t.arrow} color={theme.accent} angle={arrowAngle} depth={arrowDepth} pop={arrowPop} beam={beam} beamAngle={beamAngle} beamLength={beamLength} steps={steps} trailAngle={trailAngle} out={arrowOut} />
          )}
        </>
      ) : (
        <>
          {shopName}
          <div
            style={{
              zIndex: 1,
              display: "flex",
              direction: "ltr",
              alignItems: "center",
              justifyContent: "center",
              gap: t.pad,
            }}
          >
            {sideArrow && data.arrow === "left" && <DirArrow dir="left" size={t.arrow} color={theme.accent} angle={arrowAngle} depth={arrowDepth} pop={arrowPop} beam={beam} beamAngle={beamAngle} beamLength={beamLength} steps={steps} trailAngle={trailAngle} out={arrowOut} />}
            {headline}
            {sideArrow && data.arrow === "right" && <DirArrow dir="right" size={t.arrow} color={theme.accent} angle={arrowAngle} depth={arrowDepth} pop={arrowPop} beam={beam} beamAngle={beamAngle} beamLength={beamLength} steps={steps} trailAngle={trailAngle} out={arrowOut} />}
          </div>
          {bottomArrow && <DirArrow dir={data.arrow} size={t.arrow} color={theme.accent} angle={arrowAngle} depth={arrowDepth} pop={arrowPop} beam={beam} beamAngle={beamAngle} beamLength={beamLength} steps={steps} trailAngle={trailAngle} out={arrowOut} />}
          {data.line?.trim() && (
            <p style={{ margin: 0, zIndex: 1, fontSize: t.line, lineHeight: 1.6, color: theme.soft, textAlign: "center" }}>
              {data.line}
            </p>
          )}
          <div style={{ zIndex: 1 }}>{contact}</div>
        </>
      )}
    </div>
  );
}