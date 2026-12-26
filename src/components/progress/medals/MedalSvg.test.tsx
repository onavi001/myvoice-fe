import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { AchievementTier } from "../../../utils/progressAchievements";
import MedalSvg from "./MedalSvg";

function render(achievementId: string, tier: AchievementTier, unlocked = true) {
  const markup = renderToStaticMarkup(
    <MedalSvg achievementId={achievementId} tier={tier} unlocked={unlocked} width={80} height={96} idSuffix="t" />
  );
  const doc = new DOMParser().parseFromString(markup, "image/svg+xml");
  return { markup, svg: doc.documentElement };
}

function glyphOf(svg: Element) {
  return svg.querySelector("[data-medal-glyph]")?.getAttribute("data-medal-glyph");
}

function labelOf(svg: Element) {
  return svg.querySelector("[data-medal-label]")?.textContent ?? null;
}

describe("MedalSvg", () => {
  it("tells streak medals apart with their count", () => {
    expect(labelOf(render("week_streak_2", "silver").svg)).toBe("2");
    expect(labelOf(render("week_streak_4", "silver").svg)).toBe("4");
    expect(labelOf(render("week_streak_8", "gold").svg)).toBe("8");
    expect(labelOf(render("week_streak_16", "gold").svg)).toBe("16");
    expect(labelOf(render("week_streak_26", "platinum").svg)).toBe("26");
    expect(labelOf(render("perfect_weeks_4", "gold").svg)).toBe("×4");
    expect(labelOf(render("plan_streak_10", "platinum").svg)).toBe("×10");
    expect(labelOf(render("prs_10", "gold").svg)).toBe("×10");
  });

  it("uses a recognizable glyph for each kind of achievement", () => {
    expect(glyphOf(render("first_routine", "starter").svg)).toBe("clipboard");
    expect(glyphOf(render("first_ai_routine", "starter").svg)).toBe("sparkles");
    expect(glyphOf(render("first_session", "bronze").svg)).toBe("dumbbell");
    expect(glyphOf(render("first_perfect_week", "bronze").svg)).toBe("calendar-check");
    expect(glyphOf(render("week_streak_2", "silver").svg)).toBe("flame");
    expect(glyphOf(render("day_streak_7", "silver").svg)).toBe("calendar-7");
    expect(glyphOf(render("days_30", "gold").svg)).toBe("calendar-30");
    expect(glyphOf(render("plan_streak_10", "platinum").svg)).toBe("target");
    expect(glyphOf(render("first_pr", "bronze").svg)).toBe("trophy");
    expect(glyphOf(render("prs_10", "gold").svg)).toBe("trophy");
    expect(glyphOf(render("days_3", "bronze").svg)).toBe("dumbbell");
    expect(glyphOf(render("days_10", "silver").svg)).toBe("dumbbell");
  });

  it("shows a padlock on locked medals and none on unlocked ones", () => {
    expect(render("days_30", "gold", false).svg.querySelector("[data-medal-lock]")).toBeTruthy();
    expect(render("days_30", "gold", true).svg.querySelector("[data-medal-lock]")).toBeNull();
  });

  it("scopes gradient ids so several medals can share a page", () => {
    const { markup } = render("first_session", "bronze");
    const ids = [...markup.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
    expect(ids.length).toBeGreaterThan(0);
    for (const id of ids) expect(id).toContain("first_session-bronze-t");
  });
});
