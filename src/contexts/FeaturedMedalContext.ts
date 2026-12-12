import { createContext, useContext } from "react";
import type { ProgressAchievement } from "../utils/progressAchievements";

export type FeaturedMedalContextValue = {
  routineId: string | null;
  achievements: ProgressAchievement[];
  unlockedAchievements: ProgressAchievement[];
  featuredMedal: ProgressAchievement | null;
  setFeaturedMedalId: (achievementId: string) => void;
  isFeaturedInNavbar: (achievementId: string) => boolean;
};

export const FeaturedMedalContext = createContext<FeaturedMedalContextValue | null>(null);

export function useFeaturedMedal() {
  const ctx = useContext(FeaturedMedalContext);
  if (!ctx) {
    throw new Error("useFeaturedMedal must be used within FeaturedMedalProvider");
  }
  return ctx;
}

/** Safe en rutas sin provider (login). */
export function useFeaturedMedalOptional() {
  return useContext(FeaturedMedalContext);
}
