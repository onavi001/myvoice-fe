import type { AchievementTier } from "../../../utils/progressAchievements";

/**
 * Colores por nivel. `rim`, `core`, `circuit` y `glow` los usan también otras pantallas
 * (texto del nivel, halo); el resto es solo para el dibujo de la medalla.
 */
export type MedalPalette = {
  /** Borde metálico: claro arriba, oscuro abajo. */
  rimTop: string;
  rimBottom: string;
  /** Cara interior, más profunda para que el dibujo resalte. */
  faceTop: string;
  faceBottom: string;
  /** Relleno del dibujo central y su sombra. */
  glyph: string;
  glyphShade: string;
  ribbon: string;
  ribbonStripe: string;
  rim: string;
  circuit: string;
  core: string;
  glow: string;
};

export const MEDAL_PALETTES: Record<AchievementTier, MedalPalette> = {
  starter: {
    rimTop: "#F6E3C8",
    rimBottom: "#8D6E63",
    faceTop: "#7A5546",
    faceBottom: "#3E2723",
    glyph: "#FFEBD2",
    glyphShade: "#D7B896",
    ribbon: "#4E342E",
    ribbonStripe: "#D7B896",
    rim: "#FFE0B2",
    circuit: "#8D6E63",
    core: "#FFF8E1",
    glow: "rgba(215, 184, 150, 0.55)",
  },
  bronze: {
    rimTop: "#F7BE86",
    rimBottom: "#7A4A1F",
    faceTop: "#A8652C",
    faceBottom: "#552F0F",
    glyph: "#FFE3BF",
    glyphShade: "#E8A86B",
    ribbon: "#7A3E12",
    ribbonStripe: "#E8A86B",
    rim: "#E8A86B",
    circuit: "#A67C52",
    core: "#FFE0B2",
    glow: "rgba(205, 127, 50, 0.55)",
  },
  silver: {
    rimTop: "#FFFFFF",
    rimBottom: "#78909C",
    faceTop: "#5E7A88",
    faceBottom: "#22323A",
    glyph: "#F2F6F8",
    glyphShade: "#B0BEC5",
    ribbon: "#37474F",
    ribbonStripe: "#5DD4F7",
    rim: "#ECEFF1",
    circuit: "#5DD4F7",
    core: "#FFFFFF",
    glow: "rgba(93, 212, 247, 0.45)",
  },
  gold: {
    rimTop: "#FFF7B0",
    rimBottom: "#D97900",
    faceTop: "#C27400",
    faceBottom: "#5E3300",
    glyph: "#FFE97F",
    glyphShade: "#FFB300",
    ribbon: "#1B5E20",
    ribbonStripe: "#34C759",
    rim: "#FFF59D",
    circuit: "#34C759",
    core: "#FFFDE7",
    glow: "rgba(255, 196, 0, 0.5)",
  },
  platinum: {
    rimTop: "#F0FBFF",
    rimBottom: "#3FA9D6",
    faceTop: "#0B7F8C",
    faceBottom: "#0B2545",
    glyph: "#E6FBFF",
    glyphShade: "#5DD4F7",
    ribbon: "#0D47A1",
    ribbonStripe: "#5DD4F7",
    rim: "#E1F5FE",
    circuit: "#5DD4F7",
    core: "#FFFFFF",
    glow: "rgba(93, 212, 247, 0.65)",
  },
};

/** Paleta gris para medallas bloqueadas. */
export const LOCKED_PALETTE: MedalPalette = {
  rimTop: "#5A5A5A",
  rimBottom: "#2A2A2A",
  faceTop: "#333333",
  faceBottom: "#1C1C1C",
  glyph: "#5C5C5C",
  glyphShade: "#444444",
  ribbon: "#2A2A2A",
  ribbonStripe: "#3A3A3A",
  rim: "#555555",
  circuit: "#444444",
  core: "#5C5C5C",
  glow: "rgba(0, 0, 0, 0)",
};

export type MedalGlyph =
  | "clipboard"
  | "sparkles"
  | "dumbbell"
  | "calendar-check"
  | "calendar-7"
  | "calendar-30"
  | "flame"
  | "target"
  | "trophy";

export type MedalArtSpec = {
  glyph: MedalGlyph;
  /** Cifra corta bajo el dibujo para distinguir medallas del mismo tipo. */
  label?: string;
};

const WEEK_STREAK = /^week_streak_(\d+)$/;

export function medalArtForAchievementId(id: string): MedalArtSpec {
  const week = WEEK_STREAK.exec(id);
  if (week) return { glyph: "flame", label: week[1] };

  switch (id) {
    case "first_routine":
      return { glyph: "clipboard" };
    case "first_ai_routine":
      return { glyph: "sparkles" };
    case "first_session":
      return { glyph: "dumbbell" };
    case "days_3":
      return { glyph: "dumbbell", label: "3" };
    case "days_10":
      return { glyph: "dumbbell", label: "10" };
    case "first_perfect_week":
      return { glyph: "calendar-check" };
    case "perfect_weeks_4":
      return { glyph: "calendar-check", label: "×4" };
    case "day_streak_7":
      return { glyph: "calendar-7" };
    case "days_30":
      return { glyph: "calendar-30" };
    case "plan_streak_10":
      return { glyph: "target", label: "×10" };
    case "first_pr":
      return { glyph: "trophy" };
    case "prs_10":
      return { glyph: "trophy", label: "×10" };
    case "challenge_30":
      return { glyph: "calendar-check", label: "30" };
    default:
      return { glyph: "sparkles" };
  }
}

/** Escudo hexagonal (viewBox 0 0 80 96). */
export const MEDAL_SHAPES = {
  outer: "M40 4 L69 20.5 L69 53.5 L40 70 L11 53.5 L11 20.5 Z",
  inner: "M40 10.5 L63.5 24 L63.5 50 L40 63.5 L16.5 50 L16.5 24 Z",
  sheen: "M16.5 24 L40 10.5 L63.5 24 L63.5 31 Q40 21 16.5 35 Z",
  ribbonLeft: "M27 56 L19 91 L26.5 86 L32.5 92 L38 62 Z",
  ribbonRight: "M53 56 L61 91 L53.5 86 L47.5 92 L42 62 Z",
} as const;
