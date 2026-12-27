import { useEffect, useMemo } from "react";
import { useSelector } from "react-redux";
import type { RootState } from "../store";
import { selectProgressEntries, selectSelectedRoutine } from "../store/selectors";
import { applyFirstWeekNudges, planFirstWeekNudges } from "../utils/firstWeekNudges";
import { resolveSuggestedDay } from "../utils/todayWorkout";
import { chosenReminderTime } from "./useWorkoutReminders";

/**
 * Reprograma los avisos de la primera semana y los de volver a entrenar cuando cambian la cuenta, la rutina o los entrenos. Espera a que
 * rutinas y progreso hayan cargado: con datos a medias cancelaría o programaría avisos que no tocan.
 */
export function useFirstWeekNudges() {
  const user = useSelector((state: RootState) => state.user.user);
  const routinesLoaded = useSelector((state: RootState) => state.routine.status === "succeeded");
  const progressLoaded = useSelector((state: RootState) => state.progress.status === "succeeded");
  const routine = useSelector(selectSelectedRoutine);
  const progress = useSelector(selectProgressEntries);

  const createdAt = user?.createdAt ? String(user.createdAt) : "";
  const firstDayName = routine?.days[0]?.dayName ?? "";
  const firstDayCount = routine?.days[0]?.exercises.length ?? 0;
  const next = routine ? resolveSuggestedDay(routine) : undefined;
  const nextDayName = next?.dayName ?? "";
  const nextDayCount = next?.exercises.length ?? 0;
  // Solo importan las fechas: una clave estable evita reprogramar en cada render.
  const workoutKey = useMemo(() => progress.map((entry) => String(entry.date)).join("|"), [progress]);

  useEffect(() => {
    if (user?.role !== "user" || !createdAt || !routinesLoaded || !progressLoaded) return;
    const plan = planFirstWeekNudges({
      now: new Date(),
      accountCreatedAt: new Date(createdAt),
      workoutDates: workoutKey ? workoutKey.split("|").map((d) => new Date(d)) : [],
      firstDay: firstDayName ? { dayName: firstDayName, exerciseCount: firstDayCount } : null,
      nextDay: nextDayName ? { dayName: nextDayName, exerciseCount: nextDayCount } : null,
      time: chosenReminderTime(),
    });
    applyFirstWeekNudges(plan).catch(() => {
      /* Se reintenta la próxima vez que cambien los datos o se abra la app. */
    });
  }, [
    user?.role,
    createdAt,
    routinesLoaded,
    progressLoaded,
    workoutKey,
    firstDayName,
    firstDayCount,
    nextDayName,
    nextDayCount,
  ]);
}
