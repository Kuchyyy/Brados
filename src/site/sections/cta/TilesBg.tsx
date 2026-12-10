import { useEffect, useState, type CSSProperties } from "react";
import { cn } from "@/lib/utils";
import { INK, ORANGE } from "../../constants";
import { useInView } from "../../hooks/useInView";
import { useReducedMotion } from "../../hooks/useReducedMotion";

type P2 = [number, number];

const W = 144;
const H = 164;
const R = 21;
const SLOPE = 0.27;
const DEPTH: P2 = [5.6, -2.5];
const STEP: P2 = [30, -13];
const RAISE = 124;
const RAISE_NEXT = 30;
const LOGO = 66;
const PAD = 12;
const FROM = -17;
const TO = 15;
const STAGGER_MS = 38;
const REPLAY_MS = 15000;
const SPREAD_MS = 55;
const BOB_DELAY: Record<number, string> = { [-1]: "-.9s", 0: "0s", 1: "-1.8s" };
const GLOW = [0, 1, 0.7, 0.45, 0.25, 0.1];

const glowAt = (k: number) => GLOW[Math.abs(k)] ?? 0;
const peakAt = (k: number) => Math.min(1, Math.max(glowAt(k) + 0.1, 0.7));

const n = (v: number) => v.toFixed(2);
const project = ([x, y]: P2): P2 => [x, y + x * SLOPE];
const toPath = (pts: P2[]) =>
  `M${pts.map(([x, y]) => `${n(x)} ${n(y)}`).join("L")}Z`;

const outline: P2[] = (
  [
    [W - R, R, -90],
    [W - R, H - R, 0],
    [R, H - R, 90],
    [R, R, 180],
  ] as const
).flatMap(([cx, cy, start]) =>
  Array.from({ length: 13 }, (_, i): P2 => {
    const a = ((start + i * 7.5) * Math.PI) / 180;
    return project([cx + R * Math.cos(a), cy + R * Math.sin(a)]);
  }),
);

const cross = (o: P2, a: P2, b: P2) =>
  (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]);

function hull(points: P2[]) {
  const sorted = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const half = (pts: P2[]) => {
    const out: P2[] = [];
    for (const p of pts) {
      while (
        out.length > 1 &&
        cross(out[out.length - 2], out[out.length - 1], p) <= 0
      )
        out.pop();
      out.push(p);
    }
    return out.slice(0, -1);
  };
  return [...half(sorted), ...half(sorted.reverse())];
}

const FACE = toPath(outline);
const BODY = toPath(
  hull([
    ...outline,
    ...outline.map(([x, y]): P2 => [x + DEPTH[0], y + DEPTH[1]]),
  ]),
);
const VIEW_W = W + PAD * 2;
const VIEW_H = H + W * SLOPE + PAD * 2;

type Skin = "light" | "mid" | "dark" | "brand" | "orange";

const SKINS: Record<
  Skin,
  { face: [string, string, string]; rim: string; glint: string; edge: string }
> = {
  light: {
    face: ["#D6D6D6", "#E9E9E9", "#FFFFFF"],
    rim: "#FFFFFF",
    glint: "#E6E6E6",
    edge: "#FFFFFF",
  },
  mid: {
    face: ["#C4C4C4", "#D8D8D8", "#FAFAFA"],
    rim: "#F8F8F8",
    glint: "#C0C0C0",
    edge: "#FFFFFF",
  },
  dark: {
    face: ["#ABABAB", "#BEBEBE", "#F6F6F6"],
    rim: "#E8E8E8",
    glint: "#9A9A9A",
    edge: "#FFFFFF",
  },
  brand: {
    face: ["#FFFFFF", "#FDFDFD", "#DADADA"],
    rim: "#E6E6E6",
    glint: "#CFCFCF",
    edge: "#FFFFFF",
  },
  orange: {
    face: ["#DB5A00", "#EE6A0A", "#FFB683"],
    rim: "#FFB887",
    glint: "#E2650F",
    edge: "#FFD3B3",
  },
};
const PATTERN: Skin[] = [
  "light",
  "dark",
  "light",
  "mid",
  "light",
  "light",
  "dark",
  "mid",
];
const skinOf = (k: number): Skin =>
  k === 0
    ? "brand"
    : Math.abs(k) < GLOW.length
      ? "light"
      : PATTERN[(((k + 1) % 8) + 8) % 8];

const TILES = Array.from({ length: TO - FROM + 1 }, (_, i) => {
  const k = TO - i;
  return { k, order: k - FROM };
});
const LAST = (TO - FROM) * STAGGER_MS;
const FLARE_MS = LAST * 0.8 + 550;

function Defs() {
  return (
    <svg className="absolute size-0">
      <defs>
        {(Object.keys(SKINS) as Skin[]).map((key) => {
          const { face, rim, glint } = SKINS[key];
          return (
            <g key={key}>
              <linearGradient
                id={`ns-face-${key}`}
                gradientUnits="userSpaceOnUse"
                x1={W * 0.4}
                y1="0"
                x2={W * 0.2}
                y2={H + W * SLOPE}
              >
                <stop offset="0" stopColor={face[0]} />
                <stop offset=".5" stopColor={face[1]} />
                <stop offset="1" stopColor={face[2]} />
              </linearGradient>
              <linearGradient
                id={`ns-rim-${key}`}
                gradientUnits="userSpaceOnUse"
                x1="0"
                y1="0"
                x2={(W + H) / 2}
                y2={(W + H) / 2}
              >
                <stop offset="0" stopColor={rim} />
                <stop offset=".46" stopColor={rim} />
                <stop offset=".56" stopColor={glint} />
                <stop offset=".64" stopColor={rim} />
                <stop offset="1" stopColor={glint} />
              </linearGradient>
            </g>
          );
        })}
        <linearGradient
          id="ns-face-shade"
          gradientUnits="userSpaceOnUse"
          x1={W * 0.35}
          y1="0"
          x2={W}
          y2="0"
        >
          <stop offset="0" stopColor="#000" stopOpacity=".1" />
          <stop offset="1" stopColor="#000" stopOpacity="0" />
        </linearGradient>
      </defs>
    </svg>
  );
}

function Tile({ skin }: { skin: Skin }) {
  return (
    <svg
      width={VIEW_W}
      height={VIEW_H}
      viewBox={`${-PAD} ${-PAD} ${VIEW_W} ${VIEW_H}`}
      className="block max-w-none"
    >
      <path d={BODY} fill={`url(#ns-rim-${skin})`} />
      <path d={FACE} fill={`url(#ns-face-${skin})`} />
      {skin !== "brand" && <path d={FACE} fill="url(#ns-face-shade)" />}
      <path
        d={FACE}
        fill="none"
        stroke={SKINS[skin].edge}
        strokeOpacity=".7"
        strokeWidth=".8"
      />
      {skin === "brand" && (
        <g
          transform={`matrix(1 ${SLOPE} 0 1 0 0) translate(${W / 2 - LOGO / 2} 25) scale(${LOGO / 364})`}
        >
          <polygon points="164,0 101,240 0,175 164,383" fill={INK} />
          <polygon points="200,0 263,240 364,175 200,383" fill={ORANGE} />
        </g>
      )}
    </svg>
  );
}

export function TilesBg({ play }: { play: boolean }) {
  const reduced = useReducedMotion();
  const [wrapRef, visible] = useInView<HTMLDivElement>("0px", 0);
  const [round, setRound] = useState(0);
  const live = play && !reduced;

  useEffect(() => {
    if (!live || !visible) return;
    const id = window.setInterval(() => {
      if (!document.hidden) setRound((r) => r + 1);
    }, REPLAY_MS);
    return () => clearInterval(id);
  }, [live, visible]);

  return (
    <div
      ref={wrapRef}
      aria-hidden="true"
      className="absolute inset-0 -z-10 overflow-hidden bg-gradient-to-b from-[#EBEBEB] to-[#F8F8F8]"
    >
      <Defs />
      <div className="absolute left-[52%] top-[82%] size-0 scale-[.8] sm:top-[80%] sm:scale-100 lg:left-[72%] lg:top-[71%]">
        {TILES.map(({ k, order }) => {
          const brand = k === 0;
          const spread = (TO - k) * SPREAD_MS;
          const glow = {
            className: cn(
              "pointer-events-none absolute",
              live && "ns-tile-glow",
              round % 2 === 1 && "ns-tile-glow-b",
            ),
            style: {
              "--a": round ? glowAt(k) : 0,
              "--g": glowAt(k),
              "--p": peakAt(k),
              opacity: glowAt(k),
              animationDelay: `${round ? spread : FLARE_MS + spread}ms`,
            } as CSSProperties,
          };
          return (
            <div
              key={k}
              className="absolute"
              style={{
                left: k * STEP[0] - VIEW_W / 2,
                top:
                  k * STEP[1] -
                  VIEW_H / 2 -
                  (brand ? RAISE : Math.abs(k) === 1 ? RAISE_NEXT : 0),
              }}
            >
              <div
                className={live ? "ns-tile-in" : undefined}
                style={
                  live
                    ? {
                        animationDelay: `${brand ? LAST * 0.8 : order * STAGGER_MS}ms`,
                      }
                    : { transform: reduced ? undefined : "translateY(560px)" }
                }
              >
                <div
                  className={cn(
                    round > 0 && "ns-swell",
                    round > 0 && round % 2 === 0 && "ns-swell-b",
                  )}
                  style={{ animationDelay: `${spread}ms` }}
                >
                  <div
                    className={k in BOB_DELAY && live ? "ns-bob" : undefined}
                    style={{
                      animationDelay: BOB_DELAY[k],
                      animationPlayState: visible ? "running" : "paused",
                    }}
                  >
                    <Tile skin={skinOf(k)} />
                    {!brand && (
                      <div
                        className={cn(glow.className, "inset-0")}
                        style={glow.style}
                      >
                        <Tile skin="orange" />
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
