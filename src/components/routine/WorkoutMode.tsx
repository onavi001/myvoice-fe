import { useEffect, useId, useRef, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import type { AppDispatch, RootState } from "../../store";
import { clearRoutineError } from "../../store/routineSlice";
import { XMarkIcon, ChevronLeftIcon, ChevronRightIcon, MicrophoneIcon } from "@heroicons/react/24/outline";
import { RoutineData } from "../../models/Routine";
import ExerciseWorkoutDetail from "./ExerciseWorkoutDetail";
import Button from "../Button";
import useExerciseActions from "../../hooks/useExerciseActions";
import { useEscapeKey } from "../../hooks/useEscapeKey";
import { useWakeLock } from "../../hooks/useWakeLock";
import VoiceToggle from "../training/VoiceToggle";
import { describeExerciseForSpeech, speak, stopSpeaking, techniqueCueForSpeech } from "../../utils/voiceCoach";
import { useHandsFree } from "../../hooks/useHandsFree";
import { extendActiveRest } from "../../utils/restTimerControl";
import type { HandsFreeCommand } from "../../utils/handsFreeCommands";
import HandsFreeTip, { handsFreeTipSeen, markHandsFreeTipSeen } from "./HandsFreeTip";

type DayExercise = RoutineData["days"][number]["exercises"][number];

/** Siguiente ejercicio sin hacer después de `from` (y si no hay, el primero pendiente desde el principio). */
function nextPendingIndex(exercises: DayExercise[], from: number): number | null {
  const order = [...exercises.keys()].slice(from + 1).concat([...exercises.keys()].slice(0, from));
  const next = order.find((i) => !exercises[i].completed);
  return next ?? null;
}

type Props = {
  routine: RoutineData;
  day: RoutineData["days"][number];
  dayId: string;
  onClose: () => void;
  onGenerateExercise?: (routineId: string, dayId: string, exerciseId: string) => void;
  /** Vista simple: solo peso, notas, video y temporizador. */
  simple?: boolean;
};

/** Qué es el ejercicio y, si trae consejo, la clave de técnica. */
function announceExercise(exercise: Parameters<typeof describeExerciseForSpeech>[0] & { tips?: string[] }): string {
  const cue = techniqueCueForSpeech(exercise);
  return cue ? `${describeExerciseForSpeech(exercise)} ${cue}` : describeExerciseForSpeech(exercise);
}

export default function WorkoutMode({ routine, day, dayId, onClose, onGenerateExercise, simple = false }: Props) {
  const routineId = routine._id.toString();
  const exercises = day.exercises ?? [];
  const [index, setIndex] = useState(0);
  const [toggling, setToggling] = useState(false);
  /** Aviso tras marcar: el ejercicio cambia solo y el usuario debe saber por qué. */
  const [advanceMessage, setAdvanceMessage] = useState<string | null>(null);
  const { handleToggleCompleted } = useExerciseActions();
  const dispatch = useDispatch<AppDispatch>();
  // El modo entrenamiento cubre la página: sus avisos de error quedarían ocultos detrás, así que se muestran aquí.
  const routineError = useSelector((state: RootState) => state.routine.error);
  const titleId = useId();
  useEscapeKey(onClose);
  // Entre ejercicios el móvil no debe apagarse.
  useWakeLock(true);

  const current = exercises[index];

  // Al abrir, Happy presenta el día y el primer ejercicio pendiente; al salir se calla.
  const introExercise = useRef(current);
  useEffect(() => {
    const first = introExercise.current;
    if (first) {
      speak(`Empezamos ${day.dayName}. Primer ejercicio: ${announceExercise(first)}`, { interrupt: true });
    }
    return () => stopSpeaking();
  }, [day.dayName]);
  const completedCount = exercises.filter((e) => e.completed).length;
  const pct = exercises.length ? Math.round((completedCount / exercises.length) * 100) : 0;

  const goNext = () => {
    setAdvanceMessage(null);
    setIndex((i) => Math.min(i + 1, exercises.length - 1));
  };
  const goPrev = () => {
    setAdvanceMessage(null);
    setIndex((i) => Math.max(i - 1, 0));
  };

  const markDone = async () => {
    if (!current || current.completed || toggling) return;
    setToggling(true);
    try {
      await handleToggleCompleted(routineId, dayId, current._id.toString());
      // Solo se avanza si se guardó: si falla, el error se ve aquí y el botón sigue disponible.
      const next = nextPendingIndex(exercises, index);
      if (next !== null) {
        setIndex(next);
        setAdvanceMessage(`«${current.name}» hecho. Sigue con «${exercises[next].name}».`);
        speak(`Siguiente: ${announceExercise(exercises[next])}`);
      } else {
        speak("¡Terminaste el día! Excelente trabajo.");
      }
    } catch {
      // El motivo queda en el estado de rutinas y se muestra abajo; antes la promesa rechazada no se atendía.
    } finally {
      setToggling(false);
    }
  };

  const goTo = (target: number) => {
    if (target < 0 || target >= exercises.length || target === index) return;
    setAdvanceMessage(null);
    setIndex(target);
    speak(announceExercise(exercises[target]), { interrupt: true });
  };

  const handleCommand = (command: HandsFreeCommand) => {
    if (command === "done") void markDone();
    else if (command === "next") goTo(index + 1);
    else if (command === "previous") goTo(index - 1);
    else if (command === "moreTime") {
      // El temporizador dice «30 segundos más»; sin descanso en marcha se avisa para que no quede en silencio.
      if (!extendActiveRest(30)) speak("No hay un descanso en marcha.", { interrupt: true });
    } else if (current) speak(announceExercise(current), { interrupt: true });
  };
  const handsFree = useHandsFree(handleCommand);
  const [showTip, setShowTip] = useState(() => handsFree.supported && !handsFreeTipSeen());
  const hideTip = () => {
    markHandsFreeTipSeen();
    setShowTip(false);
  };
  const toggleHandsFree = () => {
    if (showTip) hideTip();
    handsFree.toggle();
  };

  if (!current) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        className="fixed inset-0 z-[60] bg-[#0A0A0A] flex flex-col items-center justify-center p-6"
      >
        <h1 id={titleId} className="text-lg font-bold text-[#E0E0E0] mb-2">
          {day.dayName}
        </h1>
        <p className="text-[#888]">No hay ejercicios en este día.</p>
        <Button onClick={onClose} className="mt-4">
          Cerrar
        </Button>
      </div>
    );
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      className="fixed inset-0 z-[60] bg-[#0A0A0A] text-[#E0E0E0] flex flex-col"
    >
      <header className="shrink-0 flex items-center justify-between p-4 border-b border-[#3C3C3C] bg-[#0A0A0A]">
        <div className="min-w-0">
          <p className="text-xs text-[#34C759] font-semibold uppercase tracking-wide">Modo entrenamiento</p>
          <h1 id={titleId} className="text-lg font-bold truncate">
            {day.dayName}
          </h1>
          <p className="text-xs text-[#888] tabular-nums">
            Ejercicio {index + 1}/{exercises.length} · {completedCount} hechos · {pct}%
          </p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {handsFree.supported && (
            <button
              type="button"
              onClick={toggleHandsFree}
              aria-pressed={handsFree.active}
              aria-label={handsFree.active ? "Desactivar manos libres" : "Activar manos libres"}
              title="Manos libres"
              className={`p-2 rounded-xl border touch-manipulation ${
                handsFree.active
                  ? "bg-[#34C759]/15 border-[#34C759]/50 text-[#34C759] animate-pulse"
                  : "bg-[#252525] border-[#3C3C3C] text-[#888]"
              }`}
            >
              <MicrophoneIcon className="w-6 h-6" />
            </button>
          )}
          <VoiceToggle />
          <button
            type="button"
            onClick={onClose}
            className="p-2 rounded-xl bg-[#252525] border border-[#3C3C3C] touch-manipulation"
            aria-label="Salir"
          >
            <XMarkIcon className="w-6 h-6" />
          </button>
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 pb-28">
        {routineError && (
          <div
            role="alert"
            className="mb-3 p-3 rounded-xl bg-[#3d2a2a] border border-[#EF5350] text-sm text-[#FF8A80] flex items-start justify-between gap-2"
          >
            <span>{routineError}</span>
            <button
              type="button"
              className="underline shrink-0"
              aria-label="Cerrar aviso"
              onClick={() => dispatch(clearRoutineError())}
            >
              Cerrar
            </button>
          </div>
        )}
        {showTip && (
          <HandsFreeTip
            onTry={() => {
              hideTip();
              handsFree.startFromTip();
            }}
            onDismiss={hideTip}
          />
        )}
        {handsFree.error && (
          <p role="alert" className="mb-3 p-3 rounded-xl bg-[#3d2a2a] border border-[#EF5350] text-sm text-[#FF8A80]">
            {handsFree.error}
          </p>
        )}
        {handsFree.active && (
          <div
            aria-live="polite"
            className="mb-3 rounded-xl bg-[#252525] border border-[#34C759]/40 p-3 text-sm text-[#E0E0E0]"
          >
            <p>
              <span className="font-semibold text-[#34C759]">Manos libres.</span> Di «listo», «siguiente», «anterior»,
              «repite» o «más tiempo».
            </p>
            {handsFree.heard && <p className="mt-1 text-xs text-[#888]">Entendí: «{handsFree.heard}»</p>}
          </div>
        )}
        {advanceMessage && (
          <p
            role="status"
            className="mb-3 rounded-xl bg-[#34C759]/10 border border-[#34C759]/30 p-3 text-sm text-[#9ED7A7]"
          >
            {advanceMessage}
          </p>
        )}
        <ExerciseWorkoutDetail
          key={current._id.toString()}
          exercise={current}
          routineId={routineId}
          dayId={dayId}
          day={day}
          onGenerateExercise={onGenerateExercise}
          simple={simple}
        />
      </main>

      <footer className="shrink-0 fixed bottom-0 left-0 right-0 z-[61] p-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#0A0A0A]/95 border-t border-[#3C3C3C] backdrop-blur-sm">
        <div className="max-w-lg mx-auto flex flex-col gap-2">
          {!current.completed && (
            <Button
              onClick={() => void markDone()}
              disabled={toggling}
              className="w-full min-h-14 text-base font-bold rounded-xl"
            >
              {toggling ? "Guardando…" : "Marcar como hecho"}
            </Button>
          )}
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={goPrev}
              disabled={index === 0}
              className="flex-1 min-h-12 rounded-xl flex items-center justify-center gap-1"
            >
              <ChevronLeftIcon className="w-5 h-5" />
              Anterior
            </Button>
            <Button
              variant="outline"
              onClick={goNext}
              disabled={index >= exercises.length - 1}
              className="flex-1 min-h-12 rounded-xl flex items-center justify-center gap-1"
            >
              Siguiente
              <ChevronRightIcon className="w-5 h-5" />
            </Button>
          </div>
        </div>
      </footer>
    </div>
  );
}
