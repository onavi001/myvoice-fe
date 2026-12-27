import { useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../store";
import { fetchChallenge } from "../store/challengeSlice";
import { selectProgressEntries, selectSelectedRoutine } from "../store/selectors";
import { planChallengeNudges } from "../utils/challengeNudges";
import { applyFirstWeekNudges, planFirstWeekNudges } from "../utils/firstWeekNudges";
import type { ProgressData } from "../models/Progress";
import { resolveSuggestedDay } from "../utils/todayWorkout";
import { countWeeklyPlanSessions } from "../utils/planStreak";
import { planWeeklyGoalNudge } from "../utils/weeklyGoalNudge";
import { chosenReminderTime } from "./useWorkoutReminders";

/**
 * Reprograma los avisos de la primera semana, los de volver a entrenar, los del reto de 30 días y el de la meta
 * semanal cuando cambian la cuenta, la rutina, los entrenos o el reto. Espera a que rutinas y progreso hayan cargado:
 * con datos a medias cancelaría o programaría avisos que no tocan. Como mucho sale un aviso al día: el reto evita los
 * días de los generales y la meta semanal, los de ambos.
 */
export function useFirstWeekNudges() {
  const dispatch = useDispatch<AppDispatch>();
  const user = useSelector((state: RootState) => state.user.user);
  const routinesLoaded = useSelector((state: RootState) => state.routine.status === "succeeded");
  const progressLoaded = useSelector((state: RootState) => state.progress.status === "succeeded");
  const routine = useSelector(selectSelectedRoutine);
  const progress = useSelector(selectProgressEntries);
  const challenge = useSelector((state: RootState) => state.challenge.challenge);
  const challengeLoaded = useSelector((state: RootState) => state.challenge.loaded);

  const createdAt = user?.createdAt ? String(user.createdAt) : "";
  const firstDayName = routine?.days[0]?.dayName ?? "";
  const firstDayCount = routine?.days[0]?.exercises.length ?? 0;
  const next = routine ? resolveSuggestedDay(routine) : undefined;
  const nextDayName = next?.dayName ?? "";
  const nextDayCount = next?.exercises.length ?? 0;
  // Solo importan las fechas: una clave estable evita reprogramar en cada render.
  const workoutKey = useMemo(() => progress.map((entry) => String(entry.date)).join("|"), [progress]);
  // El reto solo cuenta ejercicios hechos: marcar o desmarcar cambia la clave.
  const doneKey = useMemo(
    () =>
      progress
        .filter((entry) => entry.completed)
        .map((entry) => String(entry.date))
        .join("|"),
    [progress]
  );
  const challengeStart = challenge?.startedAt ?? "";
  const challengeDays = challenge?.days ?? 0;
  const challengeGoal = challenge?.goal ?? 0;
  // La meta semanal sale del registro de sesiones del plan (el mismo que la tarjeta), que se guarda junto al progreso.
  const week = routine ? countWeeklyPlanSessions(routine) : { done: 0, total: 0 };

  useEffect(() => {
    if (user?.role === "user") void dispatch(fetchChallenge());
  }, [dispatch, user?.role]);

  const ready = user?.role === "user" && !!createdAt && routinesLoaded && progressLoaded;

  // Plan de los avisos generales; sus días los usa el reto para no coincidir.
  const plan = useMemo(
    () =>
      ready
        ? planFirstWeekNudges({
            now: new Date(),
            accountCreatedAt: new Date(createdAt),
            workoutDates: workoutKey ? workoutKey.split("|").map((d) => new Date(d)) : [],
            firstDay: firstDayName ? { dayName: firstDayName, exerciseCount: firstDayCount } : null,
            nextDay: nextDayName ? { dayName: nextDayName, exerciseCount: nextDayCount } : null,
            time: chosenReminderTime(),
          })
        : null,
    [ready, createdAt, workoutKey, firstDayName, firstDayCount, nextDayName, nextDayCount]
  );
  const busyKey = plan ? plan.schedule.map((n) => n.at.toISOString()).join("|") : "";

  useEffect(() => {
    if (!plan) return;
    applyFirstWeekNudges(plan).catch(() => {
      /* Se reintenta la próxima vez que cambien los datos o se abra la app. */
    });
  }, [plan]);

  // Hasta saber si hay reto no se tocan ni sus avisos ni el semanal: cancelaría avisos de un reto que solo falta cargar.
  const challengePlan = useMemo(
    () =>
      ready && challengeLoaded
        ? planChallengeNudges({
            now: new Date(),
            challenge: challengeStart ? { startedAt: challengeStart, days: challengeDays, goal: challengeGoal } : null,
            progress: doneKey
              ? doneKey.split("|").map((date, i) => ({ _id: `c${i}`, date, completed: true }) as ProgressData)
              : [],
            time: chosenReminderTime(),
            busyDays: busyKey ? busyKey.split("|").map((iso) => new Date(iso)) : [],
          })
        : null,
    [ready, challengeLoaded, challengeStart, challengeDays, challengeGoal, doneKey, busyKey]
  );
  const challengeBusyKey = challengePlan ? challengePlan.schedule.map((n) => n.at.toISOString()).join("|") : "";

  useEffect(() => {
    if (!challengePlan) return;
    applyFirstWeekNudges(challengePlan).catch(() => {
      /* Igual que arriba. */
    });
  }, [challengePlan]);

  useEffect(() => {
    if (!ready || !challengeLoaded) return;
    const busy = [busyKey, challengeBusyKey].filter(Boolean).join("|");
    const weeklyPlan = planWeeklyGoalNudge({
      now: new Date(),
      done: week.done,
      goal: week.total,
      time: chosenReminderTime(),
      busyDays: busy ? busy.split("|").map((iso) => new Date(iso)) : [],
    });
    applyFirstWeekNudges(weeklyPlan).catch(() => {
      /* Igual que arriba. */
    });
    // doneKey: al completar un día cambian el progreso y el registro de sesiones a la vez.
  }, [ready, challengeLoaded, week.done, week.total, busyKey, challengeBusyKey, doneKey]);
}
