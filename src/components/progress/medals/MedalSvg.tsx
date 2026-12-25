import type { AchievementTier } from "../../../utils/progressAchievements";
import {
  LOCKED_PALETTE,
  MEDAL_PALETTES,
  MEDAL_SHAPES,
  medalArtForAchievementId,
  type MedalGlyph,
  type MedalPalette,
} from "./medalArt";

export type MedalSvgProps = {
  achievementId: string;
  tier: AchievementTier;
  unlocked: boolean;
  width: number;
  height: number;
  /** Sufijo único para ids de gradiente (evita colisiones al exportar) */
  idSuffix?: string;
};

const INK = "#0D0D0D";
const FONT = "system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif";

function CalendarBody({ p }: { p: MedalPalette }) {
  return (
    <>
      <rect x="-11" y="-9" width="22" height="21" rx="3.5" fill={p.glyph} stroke={INK} strokeWidth="1.4" />
      <path d="M-11 -2.5 V-5.5 A3.5 3.5 0 0 1 -7.5 -9 H7.5 A3.5 3.5 0 0 1 11 -5.5 V-2.5 Z" fill={p.glyphShade} />
      <path d="M-11 -2.5 H11" stroke={INK} strokeWidth="1.2" />
      <rect x="-6.5" y="-12.5" width="3" height="6" rx="1.5" fill={p.glyph} stroke={INK} strokeWidth="1.2" />
      <rect x="3.5" y="-12.5" width="3" height="6" rx="1.5" fill={p.glyph} stroke={INK} strokeWidth="1.2" />
    </>
  );
}

function GlyphShape({ kind, p }: { kind: MedalGlyph; p: MedalPalette }) {
  switch (kind) {
    case "clipboard":
      return (
        <>
          <rect x="-9" y="-10" width="18" height="23" rx="3" fill={p.glyph} stroke={INK} strokeWidth="1.4" />
          <rect x="-5" y="-13" width="10" height="5.5" rx="2" fill={p.glyphShade} stroke={INK} strokeWidth="1.2" />
          <path d="M0 -1.5 V8.5 M-5 3.5 H5" stroke={p.faceBottom} strokeWidth="3" strokeLinecap="round" />
        </>
      );
    case "sparkles":
      return (
        <>
          <path
            d="M-3 -12 L0.2 -3.2 L9 0 L0.2 3.2 L-3 12 L-6.2 3.2 L-15 0 L-6.2 -3.2 Z"
            fill={p.glyph}
            stroke={INK}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M9 -13 L10.6 -9.6 L14 -8 L10.6 -6.4 L9 -3 L7.4 -6.4 L4 -8 L7.4 -9.6 Z"
            fill={p.glyphShade}
            stroke={INK}
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
          <circle cx="9.5" cy="8" r="2.2" fill={p.glyphShade} stroke={INK} strokeWidth="1" />
        </>
      );
    case "dumbbell":
      return (
        <g transform="rotate(-30)">
          <rect x="-8" y="-2" width="16" height="4" rx="1.5" fill={p.glyphShade} stroke={INK} strokeWidth="1.2" />
          <rect x="-13" y="-8.5" width="5.5" height="17" rx="2" fill={p.glyph} stroke={INK} strokeWidth="1.4" />
          <rect x="7.5" y="-8.5" width="5.5" height="17" rx="2" fill={p.glyph} stroke={INK} strokeWidth="1.4" />
          <rect x="-16.5" y="-5" width="4" height="10" rx="1.5" fill={p.glyphShade} stroke={INK} strokeWidth="1.2" />
          <rect x="12.5" y="-5" width="4" height="10" rx="1.5" fill={p.glyphShade} stroke={INK} strokeWidth="1.2" />
        </g>
      );
    case "calendar-check":
      return (
        <>
          <CalendarBody p={p} />
          <path
            d="M-5 4.5 L-1.5 8 L5.5 1"
            fill="none"
            stroke={p.faceBottom}
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
        </>
      );
    case "calendar-7":
    case "calendar-30":
      return (
        <>
          <CalendarBody p={p} />
          <text
            x="0"
            y="9.6"
            textAnchor="middle"
            fontFamily={FONT}
            fontWeight="800"
            fontSize={kind === "calendar-7" ? 11.5 : 10}
            fill={p.faceBottom}
          >
            {kind === "calendar-7" ? "7" : "30"}
          </text>
        </>
      );
    case "flame":
      return (
        <>
          <path
            d="M0 -14 C2 -9 9 -5 9.5 3 C10 9.5 5.5 13 0 13 C-5.5 13 -10 9.5 -9.5 3.5 C-9 -1 -6.5 -3 -5.5 -7.5 C-3.5 -4.5 -2.5 -2.5 -1.5 -1 C-0.5 -5 -2 -9 0 -14 Z"
            fill={p.glyph}
            stroke={INK}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path
            d="M0.5 1 C3 4 5 6 4.6 9 C4.3 11.3 2.4 12.6 0 12.6 C-2.6 12.6 -4.6 11 -4.6 8.4 C-4.6 6 -3 4.6 -2.2 3 C-1.2 4.4 -0.4 5 0 5.4 C0.6 4 0.6 2.6 0.5 1 Z"
            fill={p.glyphShade}
          />
        </>
      );
    case "target":
      return (
        <>
          <circle r="12.5" fill={p.glyph} stroke={INK} strokeWidth="1.4" />
          <circle r="8.5" fill={p.faceBottom} />
          <circle r="5" fill={p.glyph} />
          <circle r="2" fill={p.faceBottom} />
          <path d="M2 -2 L11 -11 M8 -12.5 L11 -11 L12.5 -8" stroke={INK} strokeWidth="2.2" strokeLinecap="round" />
          <path d="M2 -2 L11 -11" stroke={p.glyphShade} strokeWidth="1" strokeLinecap="round" />
        </>
      );
    case "trophy":
      return (
        <>
          <path
            d="M-7.5 -9 H-12.5 V-6 C-12.5 -1.5 -9.5 1 -6 1.2 M7.5 -9 H12.5 V-6 C12.5 -1.5 9.5 1 6 1.2"
            fill="none"
            stroke={INK}
            strokeWidth="3.4"
            strokeLinecap="round"
          />
          <path
            d="M-7.5 -9 H-12.5 V-6 C-12.5 -1.5 -9.5 1 -6 1.2 M7.5 -9 H12.5 V-6 C12.5 -1.5 9.5 1 6 1.2"
            fill="none"
            stroke={p.glyphShade}
            strokeWidth="1.6"
            strokeLinecap="round"
          />
          <path
            d="M-8.5 -12 H8.5 V-3 C8.5 2.5 5 5.5 0 5.5 C-5 5.5 -8.5 2.5 -8.5 -3 Z"
            fill={p.glyph}
            stroke={INK}
            strokeWidth="1.4"
            strokeLinejoin="round"
          />
          <path d="M-2.2 5.5 H2.2 L2.8 9 H-2.8 Z" fill={p.glyphShade} stroke={INK} strokeWidth="1.2" />
          <rect x="-7" y="9" width="14" height="4.5" rx="1.5" fill={p.glyph} stroke={INK} strokeWidth="1.4" />
          <path
            d="M0 -9 L1.3 -6.4 L4.1 -6 L2 -4 L2.5 -1.2 L0 -2.5 L-2.5 -1.2 L-2 -4 L-4.1 -6 L-1.3 -6.4 Z"
            fill={p.glyphShade}
          />
        </>
      );
    default:
      return null;
  }
}

function Padlock() {
  return (
    <g data-medal-lock="" transform="translate(40 58)">
      <circle r="8.5" fill="#1A1A1A" stroke="#4A4A4A" strokeWidth="1.2" />
      <path d="M-2.8 -1 V-3 A2.8 2.8 0 0 1 2.8 -3 V-1" fill="none" stroke="#9A9A9A" strokeWidth="1.5" />
      <rect x="-4" y="-1.2" width="8" height="6" rx="1.4" fill="#9A9A9A" />
    </g>
  );
}

function Sparkle({ x, y, s, color }: { x: number; y: number; s: number; color: string }) {
  return (
    <path
      d={`M${x} ${y - s} L${x + s * 0.3} ${y - s * 0.3} L${x + s} ${y} L${x + s * 0.3} ${y + s * 0.3} L${x} ${y + s} L${x - s * 0.3} ${y + s * 0.3} L${x - s} ${y} L${x - s * 0.3} ${y - s * 0.3} Z`}
      fill={color}
    />
  );
}

export default function MedalSvg({
  achievementId,
  tier,
  unlocked,
  width,
  height,
  idSuffix = "default",
}: MedalSvgProps) {
  const p = unlocked ? MEDAL_PALETTES[tier] : LOCKED_PALETTE;
  const { glyph, label } = medalArtForAchievementId(achievementId);
  const pill = unlocked && label ? label : null;
  const glyphY = pill ? 34 : 37;

  const key = `${achievementId}-${tier}-${idSuffix}`;
  const rimId = `medal-rim-${key}`;
  const faceId = `medal-face-${key}`;
  const clipId = `medal-clip-${key}`;

  return (
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 96" width={width} height={height} aria-hidden>
      <defs>
        <linearGradient id={rimId} x1="20%" y1="0%" x2="80%" y2="100%">
          <stop offset="0%" stopColor={p.rimTop} />
          <stop offset="55%" stopColor={p.rimBottom} />
          <stop offset="100%" stopColor={p.rimTop} stopOpacity={0.85} />
        </linearGradient>
        <radialGradient id={faceId} cx="50%" cy="28%" r="75%">
          <stop offset="0%" stopColor={p.faceTop} />
          <stop offset="100%" stopColor={p.faceBottom} />
        </radialGradient>
        <clipPath id={clipId}>
          <path d={MEDAL_SHAPES.inner} />
        </clipPath>
      </defs>

      <path d={MEDAL_SHAPES.ribbonLeft} fill={p.ribbon} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d={MEDAL_SHAPES.ribbonRight} fill={p.ribbon} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d="M31 60 L24.5 87 M49 60 L55.5 87" stroke={p.ribbonStripe} strokeWidth="2" opacity={0.9} />

      <path d={MEDAL_SHAPES.outer} fill={`url(#${rimId})`} stroke={INK} strokeWidth="1.2" strokeLinejoin="round" />
      <path d={MEDAL_SHAPES.inner} fill={`url(#${faceId})`} stroke={INK} strokeWidth="1" strokeLinejoin="round" />
      <path d={MEDAL_SHAPES.sheen} fill="#FFFFFF" opacity={unlocked ? 0.13 : 0.05} clipPath={`url(#${clipId})`} />
      <path
        d="M16.5 24 L40 10.5 L63.5 24"
        fill="none"
        stroke="#FFFFFF"
        strokeWidth="0.8"
        opacity={unlocked ? 0.35 : 0.1}
      />

      {unlocked && (tier === "gold" || tier === "platinum") && (
        <>
          <Sparkle x={24} y={16} s={3.2} color={p.rimTop} />
          <Sparkle x={58} y={14} s={2.4} color={p.rimTop} />
        </>
      )}

      <g data-medal-glyph={glyph} transform={`translate(40 ${glyphY})`} opacity={unlocked ? 1 : 0.55}>
        <g transform="translate(0 1.4)" opacity={0.35}>
          <GlyphShape kind={glyph} p={{ ...p, glyph: INK, glyphShade: INK, faceBottom: INK }} />
        </g>
        <GlyphShape kind={glyph} p={p} />
      </g>

      {pill && (
        <g transform="translate(40 55.5)">
          <rect
            x={-(pill.length * 3.4 + 5)}
            y="-6"
            width={pill.length * 6.8 + 10}
            height="12"
            rx="6"
            fill={p.faceBottom}
            stroke={p.rimTop}
            strokeWidth="1.2"
          />
          <text
            data-medal-label=""
            x="0"
            y="3.4"
            textAnchor="middle"
            fontFamily={FONT}
            fontWeight="800"
            fontSize="9.5"
            fill={p.glyph}
          >
            {pill}
          </text>
        </g>
      )}

      {!unlocked && <Padlock />}
    </svg>
  );
}
