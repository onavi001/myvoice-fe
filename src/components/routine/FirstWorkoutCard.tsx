import { useId, useState } from "react";
import { PlayIcon } from "@heroicons/react/24/outline";
import Button from "../Button";
import HappyCoach from "../mascot/HappyCoach";
import FirstDayGuide from "./FirstDayGuide";
import type { RoutineData } from "../../models/Routine";
import { FIRST_WORKOUT_REMINDER_HOUR, scheduleFirstWorkoutReminder } from "../../utils/firstWorkoutReminder";
import { requestNudgePermission } from "../../utils/firstWeekNudges";
import { isWebPlatform } from "../../utils/platform";

type Day = RoutineData["days"][number];

type Props = {
  day: Day;
  onStart: () => void;
  onDismiss: () => void;
};

const TITLE = "¡Tu rutina está lista!";

/** Justo después de guardar la primera rutina: empezar el Día 1 ya, o un aviso para mañana. */
export default function FirstWorkoutCard({ day, onStart, onDismiss }: Props) {
  const titleId = useId();
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; message: string } | null>(null);
  const count = day.exercises.length;

  const remindTomorrow = async () => {
    setBusy(true);
    const problem = await scheduleFirstWorkoutReminder(day.dayName);
    setBusy(false);
    setResult(
      problem
        ? { ok: false, message: problem }
        : { ok: true, message: `Te avisamos mañana a las ${FIRST_WORKOUT_REMINDER_HOUR}:00. ¡Nos vemos!` }
    );
  };

  return (
    <section aria-labelledby={titleId} className="mb-4 rounded-xl border border-[#34C759]/50 bg-[#1a2e1f] p-4">
      <div className="flex items-center gap-3">
        <HappyCoach variant="celebrate" size="md" animated illustrationOnly />
        <div className="min-w-0 flex-1">
          <h2 id={titleId} className="text-lg font-bold text-white">
            {TITLE}
          </h2>
          <p className="mt-1 text-sm text-[#D1D1D1]">
            Empieza hoy con el Día 1: <strong className="text-white">{day.dayName}</strong>, {count}{" "}
            {count === 1 ? "ejercicio" : "ejercicios"}. Te guiamos serie por serie.
          </p>
        </div>
      </div>

      <FirstDayGuide />

      {result ? (
        <div className="mt-3 space-y-2">
          <p
            role={result.ok ? "status" : "alert"}
            className={result.ok ? "text-sm text-[#9ED7A7]" : "text-sm text-[#FF8A80]"}
          >
            {result.message}
          </p>
          <Button variant="outline" onClick={onDismiss} className="w-full min-h-11 rounded-xl text-sm">
            Entendido
          </Button>
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-2">
          <Button
            onClick={() => {
              // Para poder avisarle si deja de entrenar. Android pregunta una sola vez; no frena el entreno.
              requestNudgePermission().catch(() => {});
              onStart();
            }}
            className="w-full min-h-14 rounded-xl flex items-center justify-center gap-2 text-base font-semibold"
          >
            <PlayIcon className="h-5 w-5" aria-hidden />
            Empezar el Día 1
          </Button>
          {isWebPlatform() ? (
            <Button variant="outline" onClick={onDismiss} className="w-full min-h-11 rounded-xl text-sm">
              Hoy no
            </Button>
          ) : (
            <Button
              variant="outline"
              onClick={() => void remindTomorrow()}
              disabled={busy}
              className="w-full min-h-11 rounded-xl text-sm"
            >
              Hoy no, recuérdamelo mañana
            </Button>
          )}
        </div>
      )}
    </section>
  );
}
