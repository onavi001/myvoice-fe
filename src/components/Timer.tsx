import { StopCircleIcon } from "@heroicons/react/16/solid";
import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { playTimerCue, primeTimerAudio } from "../utils/shortBeep";
import { useEscapeKey } from "../hooks/useEscapeKey";
import { useWakeLock } from "../hooks/useWakeLock";
import HappyCoach from "./mascot/HappyCoach";
import VoiceToggle from "./training/VoiceToggle";
import { restLine, setStartLine, speak, stopSpeaking } from "../utils/voiceCoach";
import { registerRestExtender } from "../utils/restTimerControl";

const PREP_SECONDS = 10;
/** Pitido cada segundo en los últimos N s (prep, serie, descanso). */
const FINAL_SECONDS_BEEP = 5;
/** Happy avisa cuando quedan estos segundos de descanso (solo en descansos largos). */
const REST_HEADS_UP_SECONDS = 10;
/** Lo que suma «+30 s» (o «más tiempo» por voz) al descanso en curso. */
const REST_EXTENSION_SECONDS = 30;
/** Igual que el servidor. Un número mal escrito (100000) no debe construir millones de fases y colgar la app. */
const MAX_SETS = 100;

/** Series enteras entre 1 y MAX_SETS: el valor llega del campo que se está editando, sin validar. */
function toSetCount(sets: number): number {
  return Number.isFinite(sets) ? Math.min(MAX_SETS, Math.max(1, Math.floor(sets))) : 1;
}

type Segment = {
  phase: "prep" | "work" | "rest";
  seconds: number;
  /** Serie en curso, o la siguiente en un descanso. */ set: number;
};

const COUNTDOWN_CUE = { prep: "prep-countdown", work: "work-countdown", rest: "rest-countdown" } as const;

function buildSegments(sets: number, rest: number, workSeconds: number): Segment[] {
  const segments: Segment[] = [{ phase: "prep", seconds: PREP_SECONDS, set: 1 }];
  for (let set = 1; set <= sets; set += 1) {
    segments.push({ phase: "work", seconds: workSeconds, set });
    if (set < sets) segments.push({ phase: "rest", seconds: rest, set: set + 1 });
  }
  return segments;
}

/** Fase y segundos restantes (redondeados hacia arriba) tras `elapsedMs`; null cuando ya terminó todo. */
function timerStateAt(segments: Segment[], elapsedMs: number) {
  let segmentStart = 0;
  for (let index = 0; index < segments.length; index += 1) {
    const segmentEnd = segmentStart + segments[index].seconds * 1000;
    if (elapsedMs < segmentEnd) {
      return { index, segment: segments[index], remaining: Math.ceil((segmentEnd - elapsedMs) / 1000) };
    }
    segmentStart = segmentEnd;
  }
  return null;
}

interface TimerProps {
  sets: number;
  restTime: number;
  /** Duración de cada serie en segundos. Si no se envía, se usan 30 s (reps por unidad). */
  setDurationSeconds?: number;
  onComplete: () => void;
  onStop: () => void;
  isActive: boolean;
  /** Lo que dice Happy al empezar, por ejemplo «Press banca, 4 series de 10 repeticiones.». */
  announcement?: string;
}

export default function Timer({
  sets: rawSets,
  restTime,
  setDurationSeconds,
  onComplete,
  onStop,
  isActive,
  announcement,
}: TimerProps) {
  const [timer, setTimer] = useState<number | null>(null);
  const [totalTime, setTotalTime] = useState<number | null>(null);
  const [phase, setPhase] = useState<"prep" | "work" | "rest" | null>(null);
  const [currentSet, setCurrentSet] = useState(1);
  const [alertMessage, setAlertMessage] = useState<string | null>(null);
  const [showCongrats, setShowCongrats] = useState(false);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  /** Alarga el descanso en curso; solo existe mientras el temporizador corre. */
  const extendRestRef = useRef<((seconds: number) => boolean) | null>(null);
  /** Pausa de la felicitación antes de onComplete; se cancela al detener o desmontar. */
  const completeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);

  const sets = toSetCount(rawSets);
  const perSetSeconds = setDurationSeconds != null && setDurationSeconds > 0 ? setDurationSeconds : 30;

  const clearTick = () => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (completeTimeoutRef.current) {
      clearTimeout(completeTimeoutRef.current);
      completeTimeoutRef.current = null;
    }
  };

  const resetUi = () => {
    clearTick();
    setTimer(null);
    setTotalTime(null);
    setPhase(null);
    setCurrentSet(1);
    setAlertMessage(null);
    setShowCongrats(false);
  };

  /** Último estado mostrado: para detectar cambios de fase y no repetir pitidos. */
  const lastRef = useRef<{ index: number; remaining: number } | null>(null);

  useEffect(() => {
    mountedRef.current = true;
    resetUi();
    lastRef.current = null;
    if (!isActive) {
      return () => {
        mountedRef.current = false;
        clearTick();
      };
    }

    void primeTimerAudio();
    const segments = buildSegments(sets, restTime, perSetSeconds);
    // Todo se calcula desde la hora de inicio: en segundo plano el sistema frena o congela los intervalos, y contar
    // ticks retrasaba el temporizador (un descanso de 90 s podía seguir a la mitad al volver).
    const startedAt = Date.now();

    const finish = () => {
      clearTick();
      setPhase(null);
      setTimer(null);
      setTotalTime(null);
      playTimerCue("set-complete");
      playTimerCue("workout-complete");
      speak("¡Ejercicio terminado! Buen trabajo.", { interrupt: true });
      setAlertMessage("¡Ejercicio terminado!");
      setShowCongrats(true);
      completeTimeoutRef.current = setTimeout(() => {
        completeTimeoutRef.current = null;
        if (!mountedRef.current) return;
        setShowCongrats(false);
        onComplete();
      }, 3000);
    };

    const tick = () => {
      const state = timerStateAt(segments, Date.now() - startedAt);
      if (!state) {
        finish();
        return;
      }
      const { index, segment, remaining } = state;
      const last = lastRef.current;
      lastRef.current = { index, remaining };

      if (!last || last.index !== index) {
        // Al volver de segundo plano pueden haberse saltado varias fases: solo suena el aviso de la última que terminó.
        if (last) playTimerCue(segments[index - 1].phase === "work" ? "set-complete" : "rest-complete");
        setPhase(segment.phase);
        setCurrentSet(segment.set);
        setTotalTime(segment.seconds);
        setAlertMessage(segment.phase === "prep" ? `Empieza en ${segment.seconds}s` : null);
        // Tras un salto de segundo plano solo se anuncia la fase actual.
        if (segment.phase === "prep") speak(`Prepárate. ${announcement ?? ""}`, { interrupt: true });
        else if (segment.phase === "work") speak(setStartLine(segment.set, sets), { interrupt: true });
        else speak(restLine(segment.seconds, segment.set, sets), { interrupt: true });
      }
      setTimer(remaining);
      if (
        segment.phase === "rest" &&
        remaining === REST_HEADS_UP_SECONDS &&
        segment.seconds >= REST_HEADS_UP_SECONDS * 2 &&
        last?.index === index &&
        last.remaining === remaining + 1
      ) {
        speak(`${REST_HEADS_UP_SECONDS} segundos.`);
      }

      if (remaining > FINAL_SECONDS_BEEP) return;
      setAlertMessage(
        segment.phase === "prep"
          ? `Empieza en ${remaining}s`
          : segment.phase === "work"
            ? `Quedan ${remaining}s de serie`
            : `Descanso: ${remaining}s para la siguiente serie`
      );
      // Un pitido por segundo en vivo; tras un salto (segundo plano) no se repiten los perdidos.
      const liveStep = last?.index === index && last.remaining - remaining === 1;
      if (liveStep) playTimerCue(COUNTDOWN_CUE[segment.phase]);
    };

    // Alargar el descanso suma segundos a su fase: como todo se calcula desde el inicio, lo que sigue se corre solo.
    const extendRest = (seconds: number) => {
      const state = timerStateAt(segments, Date.now() - startedAt);
      if (!state || state.segment.phase !== "rest") return false;
      segments[state.index] = { ...state.segment, seconds: state.segment.seconds + seconds };
      setTotalTime(segments[state.index].seconds);
      speak(`${seconds} segundos más.`, { interrupt: true });
      tick();
      return true;
    };
    extendRestRef.current = extendRest;
    const unregister = registerRestExtender(extendRest);

    tick();
    intervalRef.current = setInterval(tick, 250);
    const onVisible = () => {
      if (document.visibilityState === "visible" && intervalRef.current) tick();
    };
    document.addEventListener("visibilitychange", onVisible);

    return () => {
      mountedRef.current = false;
      document.removeEventListener("visibilitychange", onVisible);
      extendRestRef.current = null;
      unregister();
      clearTick();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isActive, sets, restTime, perSetSeconds]);

  const handleStop = () => {
    stopSpeaking();
    resetUi();
    onStop();
  };
  useEscapeKey(handleStop, isActive);
  useWakeLock(isActive);

  const radius = 50;
  const circumference = 2 * Math.PI * radius;
  const progress = timer !== null && totalTime !== null ? (timer / totalTime) * circumference : circumference;
  const strokeDashoffset = circumference - progress;

  if (!isActive) return null;

  const phaseLabel =
    phase === "prep"
      ? "Preparación"
      : phase === "work"
        ? `Serie ${currentSet} de ${sets}`
        : phase === "rest"
          ? `Descanso · siguiente: serie ${currentSet} de ${sets}`
          : "";

  const phaseColor = phase === "prep" ? "#FF9800" : phase === "work" ? "#FFD700" : "#34C759";

  const overlay = (
    <div
      className="fixed inset-0 z-[100] flex items-center justify-center bg-black/85 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Temporizador de ejercicio"
    >
      <div className="text-center text-white max-w-sm w-full">
        {timer !== null && totalTime !== null && phase && (
          <div className="flex flex-col items-center">
            <svg width="120" height="120" className="relative" aria-hidden>
              <circle cx="60" cy="60" r={radius} stroke="#2D2D2D" strokeWidth="6" fill="none" />
              <circle
                cx="60"
                cy="60"
                r={radius}
                stroke={phaseColor}
                strokeWidth="6"
                fill="none"
                strokeDasharray={circumference}
                strokeDashoffset={strokeDashoffset}
                transform="rotate(-90 60 60)"
                className="transition-all duration-1000 ease-linear"
              />
              <text x="50%" y="50%" textAnchor="middle" dy=".3em" className="text-2xl font-semibold" fill="white">
                {timer} s
              </text>
            </svg>
            <p className="mt-4 text-xl font-bold" style={{ color: phaseColor }}>
              {phaseLabel}
            </p>
          </div>
        )}
        {alertMessage && (
          <div role="status" className="text-[#FFD700] bg-[#2D2D2D] p-4 rounded-xl mt-4 text-lg font-medium">
            {alertMessage}
          </div>
        )}
        {showCongrats && (
          <div className="bg-[#2D2D2D] p-4 rounded-xl mt-4">
            <HappyCoach
              variant="celebrate"
              size="lg"
              layout="stacked"
              messageKey="timerComplete"
              showName
              animated={false}
            />
          </div>
        )}
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {phase === "rest" && (
            <button
              type="button"
              onClick={() => extendRestRef.current?.(REST_EXTENSION_SECONDS)}
              aria-label={`Alargar el descanso ${REST_EXTENSION_SECONDS} segundos`}
              className="rounded-full border border-[#34C759]/60 px-4 py-2 text-lg text-[#34C759] min-h-12 touch-manipulation"
            >
              +{REST_EXTENSION_SECONDS} s
            </button>
          )}
          <VoiceToggle />
          <button
            type="button"
            onClick={handleStop}
            className="flex items-center bg-[#EF5350] text-white rounded-full px-4 py-2 text-lg hover:bg-[#D32F2F] min-h-12 touch-manipulation"
          >
            <span>Detener</span>
            <StopCircleIcon className="w-6 h-6 ml-2" />
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(overlay, document.body);
}
