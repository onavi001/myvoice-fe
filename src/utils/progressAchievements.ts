import { RoutineData } from "../models/Routine";
import { ProgressData } from "../models/Progress";
import { hasAiRoutineCreated } from "./achievementMilestones";
import {
  applyPlanSession,
  isoWeekKey,
  localDateKey,
  type PlanStreakCursor,
  type SessionCompletionEvent,
} from "./planStreak";
import {
  mergeSessionLogs,
  inferSessionEventsFromProgress,
  countPerfectPlanWeeksGlobal,
  buildGlobalSessionLog,
  filterProgressForRoutine,
  computePlanStreakFromProgress,
} from "./progressSessions";
import { loadPlanStreakState } from "./planStreak";
import { countPersonalRecords } from "./exerciseHistory";

export type AchievementTier = "starter" | "bronze" | "silver" | "gold" | "platinum";

export type AchievementAction =
  { kind: "navigate"; path: "/routine-AI" | "/routine-form" } | { kind: "progress-medals" };

export type AchievementStats = {
  totalTrainingDays: number;
  perfectWeeksCount: number;
  maxWeekStreak: number;
  maxDayStreak: number;
  maxPlanStreak: number;
  /** Veces que un ejercicio superó su mejor marca anterior (peso, reps o tiempo). */
  personalRecords: number;
  hasAnyRoutine: boolean;
  hasAiRoutine: boolean;
};

export type ProgressAchievement = {
  id: string;
  title: string;
  description: string;
  tier: AchievementTier;
  unlocked: boolean;
  action?: AchievementAction;
};

type AchievementDef = {
  id: string;
  title: string;
  description: string;
  tier: AchievementTier;
  action?: AchievementAction;
  isUnlocked: (stats: AchievementStats) => boolean;
};

const ACHIEVEMENT_DEFS: AchievementDef[] = [
  {
    id: "first_routine",
    title: "Mi primera rutina",
    description: "Creaste tu primera rutina en la app",
    tier: "starter",
    action: { kind: "navigate", path: "/routine-form" },
    isUnlocked: (s) => s.hasAnyRoutine,
  },
  {
    id: "first_ai_routine",
    title: "Rutina con IA",
    description: "Generaste o guardaste una rutina con inteligencia artificial",
    tier: "starter",
    action: { kind: "navigate", path: "/routine-AI" },
    isUnlocked: (s) => s.hasAiRoutine,
  },
  {
    id: "first_session",
    title: "Primer paso",
    description: "Registraste tu primer ejercicio",
    tier: "bronze",
    isUnlocked: (s) => s.totalTrainingDays >= 1,
  },
  {
    id: "first_pr",
    title: "Primer récord",
    description: "Superaste tu mejor marca en un ejercicio",
    tier: "bronze",
    isUnlocked: (s) => s.personalRecords >= 1,
  },
  {
    id: "days_3",
    title: "3 entrenos",
    description: "Entrenaste 3 días distintos: el hábito ya empezó",
    tier: "bronze",
    isUnlocked: (s) => s.totalTrainingDays >= 3,
  },
  {
    id: "first_perfect_week",
    title: "Primera semana",
    description: "Completaste todas las sesiones de tu plan en una misma semana calendario",
    tier: "bronze",
    isUnlocked: (s) => s.perfectWeeksCount >= 1,
  },
  {
    id: "week_streak_2",
    title: "2 semanas",
    description: "2 semanas seguidas con actividad",
    tier: "silver",
    isUnlocked: (s) => s.maxWeekStreak >= 2,
  },
  {
    id: "week_streak_4",
    title: "4 semanas",
    description: "1 mes de constancia (4 semanas seguidas)",
    tier: "silver",
    isUnlocked: (s) => s.maxWeekStreak >= 4,
  },
  {
    id: "week_streak_8",
    title: "2 meses",
    description: "8 semanas seguidas entrenando",
    tier: "gold",
    isUnlocked: (s) => s.maxWeekStreak >= 8,
  },
  {
    id: "week_streak_16",
    title: "4 meses",
    description: "16 semanas seguidas entrenando",
    tier: "gold",
    isUnlocked: (s) => s.maxWeekStreak >= 16,
  },
  {
    id: "week_streak_26",
    title: "6 meses",
    description: "26 semanas seguidas entrenando",
    tier: "platinum",
    isUnlocked: (s) => s.maxWeekStreak >= 26,
  },
  {
    id: "day_streak_7",
    title: "7 días",
    description: "7 días seguidos con actividad",
    tier: "silver",
    isUnlocked: (s) => s.maxDayStreak >= 7,
  },
  {
    id: "days_10",
    title: "10 entrenos",
    description: "10 días distintos con entreno registrado",
    tier: "silver",
    isUnlocked: (s) => s.totalTrainingDays >= 10,
  },
  {
    id: "days_30",
    title: "30 días",
    description: "30 días distintos con entreno registrado",
    tier: "gold",
    isUnlocked: (s) => s.totalTrainingDays >= 30,
  },
  {
    id: "perfect_weeks_4",
    title: "Plan x4",
    description: "4 semanas completando todo tu plan",
    tier: "gold",
    isUnlocked: (s) => s.perfectWeeksCount >= 4,
  },
  {
    id: "prs_10",
    title: "10 récords",
    description: "Superaste tu mejor marca 10 veces",
    tier: "gold",
    isUnlocked: (s) => s.personalRecords >= 10,
  },
  {
    id: "plan_streak_10",
    title: "Plan x10",
    description: "10 sesiones seguidas en orden del plan",
    tier: "platinum",
    isUnlocked: (s) => s.maxPlanStreak >= 10,
  },
];

function mondayOfWeek(date: Date): number {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  const day = d.getDay();
  const diff = day === 0 ? -6 : 1 - day;
  d.setDate(d.getDate() + diff);
  return d.getTime();
}

function weeksWithActivityFromLog(log: SessionCompletionEvent[]): { weekKey: string; monday: number }[] {
  const map = new Map<string, number>();
  for (const entry of log) {
    const at = new Date(entry.at);
    const wk = isoWeekKey(at);
    const monday = mondayOfWeek(at);
    const prev = map.get(wk);
    map.set(wk, prev == null ? monday : Math.min(prev, monday));
  }
  return [...map.entries()].map(([weekKey, monday]) => ({ weekKey, monday })).sort((a, b) => a.monday - b.monday);
}

/** Mayor racha histórica de semanas consecutivas con actividad. */
export function computeMaxCalendarWeekStreak(log: SessionCompletionEvent[]): number {
  const weeks = weeksWithActivityFromLog(log);
  if (weeks.length === 0) return 0;
  let max = 1;
  let current = 1;
  for (let i = 1; i < weeks.length; i++) {
    const gap = Math.round((weeks[i].monday - weeks[i - 1].monday) / (7 * 86400000));
    if (gap === 1) {
      current += 1;
      max = Math.max(max, current);
    } else {
      current = 1;
    }
  }
  return max;
}

/**
 * Mayor racha de semanas seguidas con actividad (cualquier ejercicio registrado), como la racha de días y el
 * resumen de la rutina. Antes solo contaban las semanas con una sesión completa y las medallas no salían.
 */
function maxWeekStreakFromDayKeys(dayKeys: Set<string>): number {
  return computeMaxCalendarWeekStreak(
    [...dayKeys].map((key) => ({ dayId: "", dayIndex: 0, at: new Date(`${key}T12:00:00`).toISOString() }))
  );
}

/** Mayor racha histórica de días consecutivos con actividad. */
export function computeMaxCalendarDayStreak(dayKeys: string[]): number {
  if (dayKeys.length === 0) return 0;
  const sorted = [...new Set(dayKeys)].map((k) => new Date(`${k}T12:00:00`).getTime()).sort((a, b) => a - b);
  let max = 1;
  let current = 1;
  for (let i = 1; i < sorted.length; i++) {
    const gap = Math.round((sorted[i] - sorted[i - 1]) / 86400000);
    if (gap === 1) {
      current += 1;
      max = Math.max(max, current);
    } else if (gap > 1) {
      current = 1;
    }
  }
  return max;
}

export function countPerfectPlanWeeks(routine: RoutineData, log: SessionCompletionEvent[]): number {
  const sessionsPerWeek = routine.days.length;
  if (sessionsPerWeek === 0) return 0;

  const byWeek = new Map<string, Set<string>>();
  for (const entry of log) {
    const wk = isoWeekKey(new Date(entry.at));
    if (!byWeek.has(wk)) byWeek.set(wk, new Set());
    byWeek.get(wk)!.add(entry.dayId);
  }

  let count = 0;
  for (const dayIds of byWeek.values()) {
    if (dayIds.size >= sessionsPerWeek) count += 1;
  }
  return count;
}

function replayMaxPlanStreak(routine: RoutineData, log: SessionCompletionEvent[]): number {
  const n = routine.days.length;
  if (n === 0 || log.length === 0) return 0;

  const sorted = [...log].sort((a, b) => new Date(a.at).getTime() - new Date(b.at).getTime());
  const seen = new Set<string>();
  const cursor: PlanStreakCursor = { streak: 0, nextDayIndex: 0, graceWeekKey: null };
  let max = 0;

  for (const event of sorted) {
    const key = `${event.dayId}|${localDateKey(new Date(event.at))}`;
    if (seen.has(key)) continue;
    seen.add(key);

    const { advanced } = applyPlanSession(cursor, n, event.dayIndex, isoWeekKey(new Date(event.at)));
    if (advanced) max = Math.max(max, cursor.streak);
  }

  const current = loadPlanStreakState(routine._id.toString()).streak;
  return Math.max(max, current);
}

export function buildAchievementStats(
  allProgress: ProgressData[],
  routines: RoutineData[] = [],
  options?: { totalRoutines?: number; selectedRoutine?: RoutineData }
): AchievementStats {
  const totalRoutines = options?.totalRoutines ?? routines.length;
  const selectedRoutine = options?.selectedRoutine;

  const globalLog = buildGlobalSessionLog(allProgress, routines);

  const dayKeys = new Set<string>();
  for (const entry of globalLog) {
    dayKeys.add(localDateKey(new Date(entry.at)));
  }
  for (const entry of allProgress) {
    if (entry.completed) dayKeys.add(localDateKey(new Date(entry.date)));
  }

  let maxPlanStreak = 0;
  if (selectedRoutine) {
    const routineId = selectedRoutine._id.toString();
    const local = loadPlanStreakState(routineId);
    const scoped = filterProgressForRoutine(allProgress, routineId);
    const inferred = inferSessionEventsFromProgress(scoped, selectedRoutine);
    const log = mergeSessionLogs(local.completionLog, inferred);
    maxPlanStreak = replayMaxPlanStreak(selectedRoutine, log);
  } else {
    for (const routine of routines) {
      const routineId = routine._id.toString();
      const local = loadPlanStreakState(routineId);
      const scoped = filterProgressForRoutine(allProgress, routineId);
      const inferred = inferSessionEventsFromProgress(scoped, routine);
      const log = mergeSessionLogs(local.completionLog, inferred);
      maxPlanStreak = Math.max(maxPlanStreak, replayMaxPlanStreak(routine, log));
    }
  }

  return {
    totalTrainingDays: dayKeys.size,
    perfectWeeksCount: countPerfectPlanWeeksGlobal(allProgress, routines),
    maxWeekStreak: maxWeekStreakFromDayKeys(dayKeys),
    maxDayStreak: computeMaxCalendarDayStreak([...dayKeys]),
    maxPlanStreak,
    personalRecords: countPersonalRecords(allProgress),
    hasAnyRoutine: totalRoutines >= 1,
    hasAiRoutine: hasAiRoutineCreated(),
  };
}

export function buildCoachAchievementStats(
  allProgress: ProgressData[],
  routines: RoutineData[] = []
): AchievementStats {
  const globalLog = buildGlobalSessionLog(allProgress, routines);

  const dayKeys = new Set<string>();
  for (const entry of globalLog) {
    dayKeys.add(localDateKey(new Date(entry.at)));
  }
  for (const entry of allProgress) {
    if (entry.completed) dayKeys.add(localDateKey(new Date(entry.date)));
  }

  let maxPlanStreak = 0;
  for (const routine of routines) {
    const streak = computePlanStreakFromProgress(routine, allProgress);
    maxPlanStreak = Math.max(maxPlanStreak, streak);
  }

  return {
    totalTrainingDays: dayKeys.size,
    perfectWeeksCount: countPerfectPlanWeeksGlobal(allProgress, routines),
    maxWeekStreak: maxWeekStreakFromDayKeys(dayKeys),
    maxDayStreak: computeMaxCalendarDayStreak([...dayKeys]),
    maxPlanStreak,
    personalRecords: countPersonalRecords(allProgress),
    hasAnyRoutine: routines.length >= 1,
    hasAiRoutine: false,
  };
}

export function buildProgressAchievements(stats: AchievementStats): ProgressAchievement[] {
  return ACHIEVEMENT_DEFS.map((def) => ({
    id: def.id,
    title: def.title,
    description: def.description,
    tier: def.tier,
    unlocked: def.isUnlocked(stats),
    action: def.action,
  }));
}
