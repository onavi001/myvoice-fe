// Dibuja las medallas con el mismo componente de la app y las guarda como PNG para los videos.
// Lo ejecuta prepare_assets.py (esbuild + node); recibe la carpeta de salida como argumento.
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import sharp from "sharp";
import MedalSvg from "../../src/components/progress/medals/MedalSvg";
import type { AchievementTier } from "../../src/utils/progressAchievements";

const MEDALS: [string, AchievementTier][] = [
  ["first_routine", "starter"],
  ["first_ai_routine", "starter"],
  ["first_session", "bronze"],
  ["first_perfect_week", "bronze"],
  ["week_streak_2", "silver"],
  ["week_streak_4", "silver"],
  ["day_streak_7", "silver"],
  ["week_streak_8", "gold"],
  ["week_streak_16", "gold"],
  ["days_30", "gold"],
  ["perfect_weeks_4", "gold"],
  ["week_streak_26", "platinum"],
  ["plan_streak_10", "platinum"],
];

const outDir = process.argv[2];
if (!outDir) throw new Error("Falta la carpeta de salida");

for (const [id, tier] of MEDALS) {
  const svg = renderToStaticMarkup(
    createElement(MedalSvg, { achievementId: id, tier, unlocked: true, width: 400, height: 480, idSuffix: "video" })
  );
  await sharp(Buffer.from(svg), { density: 400 }).resize(400, 480).png().toFile(`${outDir}/medal-${id}.png`);
}
console.log(`${MEDALS.length} medallas en ${outDir}`);
