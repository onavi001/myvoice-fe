import { useId, useState } from "react";
import { useDispatch } from "react-redux";
import { ArrowUturnLeftIcon, SparklesIcon, XMarkIcon } from "@heroicons/react/24/outline";
import type { AppDispatch } from "../../store";
import { applyDayAdjustment, restoreDayAdjustment } from "../../store/routineSlice";
import type { RoutineData } from "../../models/Routine";
import Button from "../Button";
import Input from "../Input";
import Textarea from "../Textarea";
import HappyCoach from "../mascot/HappyCoach";
import { useEscapeKey } from "../../hooks/useEscapeKey";
import { canUseFeature, freemiumBlockedMessage } from "../../utils/freemium";
import {
  EQUIPMENT_OPTIONS,
  PAIN_AREAS,
  endOfLocalDay,
  isAdjustmentActive,
  requestSessionAdjustment,
  type AdjustedExercise,
  type EquipmentOption,
  type PainArea,
  type SessionAdjustInput,
  type SessionProposal,
} from "../../services/sessionAdjustApi";

type Day = RoutineData["days"][number];

type Props = {
  routine: RoutineData;
  day: Day;
  dayId: string;
};

const MINUTE_OPTIONS = [20, 30, 45, 60];
const EQUIPMENT_LABELS: Record<EquipmentOption, string> = {
  casa: "En casa",
  mancuernas: "Solo mancuernas",
  "sin equipo": "Sin equipo",
};

const chipClass = (active: boolean) =>
  `min-h-10 px-3 rounded-full border text-sm touch-manipulation ${
    active ? "bg-[#34C759]/20 border-[#34C759] text-[#E0E0E0]" : "bg-[#1A1A1A] border-[#3C3C3C] text-[#B0B0B0]"
  }`;

const errorMessage = (err: unknown, fallback: string) => {
  const message = (err as { message?: unknown })?.message;
  return typeof message === "string" && message ? message : fallback;
};

function prescription(ex: AdjustedExercise): string {
  const reps = ex.repsUnit === "seconds" ? `${ex.reps} s` : `${ex.reps}`;
  const weight = ex.weight > 0 ? ` · ${String(ex.weight).replace(".", ",")} ${ex.weightUnit}` : "";
  const rest = ex.rest ? ` · desc. ${ex.rest} s` : "";
  return `${ex.sets}×${reps}${weight}${rest}`;
}

/** Botón y ventana de "Ajusta mi sesión de hoy", o el aviso del ajuste vigente. */
export default function AdjustSessionCard({ routine, day, dayId }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const [open, setOpen] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [restoreError, setRestoreError] = useState<string | null>(null);

  // El plan que diseñó un coach no lo cambia el cliente (el backend también lo impide).
  const coachRoutine = Boolean(routine.couchId && String(routine.couchId) !== String(routine.userId));
  if (coachRoutine || day.exercises.length === 0) return null;

  const routineId = String(routine._id);

  if (isAdjustmentActive(day.adjustment)) {
    const restore = async () => {
      setRestoring(true);
      setRestoreError(null);
      try {
        await dispatch(restoreDayAdjustment({ routineId, dayId })).unwrap();
      } catch (err) {
        setRestoreError(errorMessage(err, "No se pudo volver a la sesión original. Inténtalo de nuevo."));
      } finally {
        setRestoring(false);
      }
    };
    return (
      <section className="mb-3 rounded-xl border border-[#5DD4F7]/40 bg-[#5DD4F7]/10 p-3">
        <div role="status" className="text-sm">
          <p className="font-semibold text-[#5DD4F7] flex items-center gap-1.5">
            <SparklesIcon className="w-4 h-4 shrink-0" aria-hidden />
            Sesión ajustada para hoy
          </p>
          {day.adjustment?.summary && <p className="text-[#E0E0E0] mt-1">{day.adjustment.summary}</p>}
          <p className="text-xs text-[#888] mt-1">Mañana vuelve tu rutina de siempre.</p>
        </div>
        <button
          type="button"
          onClick={() => void restore()}
          disabled={restoring}
          className="mt-2 min-h-10 px-3 rounded-lg border border-[#5DD4F7]/50 text-[#5DD4F7] text-sm font-semibold flex items-center gap-1.5 touch-manipulation disabled:opacity-60"
        >
          <ArrowUturnLeftIcon className="w-4 h-4" aria-hidden />
          {restoring ? "Volviendo…" : "Volver a la original"}
        </button>
        {restoreError && (
          <p role="alert" className="mt-2 text-xs text-[#FF8A80]">
            {restoreError}
          </p>
        )}
      </section>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="mb-3 w-full min-h-12 rounded-xl border border-[#5DD4F7]/40 bg-[#252525] text-sm font-semibold text-[#E0E0E0] flex items-center justify-center gap-2 touch-manipulation hover:bg-[#2D2D2D]"
      >
        <SparklesIcon className="w-5 h-5 text-[#5DD4F7]" aria-hidden />
        Ajustar sesión de hoy
        <span className="text-xs font-normal text-[#888]">· poco tiempo, dolor o sin equipo</span>
      </button>
      {open && (
        <AdjustSessionDialog
          day={day}
          onClose={() => setOpen(false)}
          onApply={async (proposal) => {
            await dispatch(
              applyDayAdjustment({
                routineId,
                dayId,
                summary: proposal.summary,
                expiresAt: endOfLocalDay(),
                changes: proposal.changes.map(({ exerciseId, action, after }) => ({ exerciseId, action, after })),
              })
            ).unwrap();
            setOpen(false);
          }}
          dayId={dayId}
        />
      )}
    </>
  );
}

type DialogProps = {
  day: Day;
  dayId: string;
  onClose: () => void;
  onApply: (proposal: SessionProposal) => Promise<void>;
};

function AdjustSessionDialog({ day, dayId, onClose, onApply }: DialogProps) {
  const titleId = useId();
  const busyId = useId();
  const noteId = useId();
  const [minutes, setMinutes] = useState<number | null>(null);
  const [pain, setPain] = useState<PainArea[]>([]);
  const [equipment, setEquipment] = useState<EquipmentOption | null>(null);
  const [busy, setBusy] = useState("");
  const [note, setNote] = useState("");
  const [loading, setLoading] = useState(false);
  const [applying, setApplying] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [proposal, setProposal] = useState<SessionProposal | null>(null);
  useEscapeKey(onClose);

  const hasReason = Boolean(minutes || pain.length || equipment || busy.trim() || note.trim());

  const togglePain = (area: PainArea) =>
    setPain((prev) => (prev.includes(area) ? prev.filter((a) => a !== area) : [...prev, area]));

  const submit = async () => {
    if (!hasReason || loading) return;
    if (!canUseFeature("aiAdjustSession")) {
      setError(freemiumBlockedMessage("aiAdjustSession"));
      return;
    }
    const input: SessionAdjustInput = {};
    if (minutes) input.minutes = minutes;
    if (pain.length) input.pain = pain;
    if (equipment) input.equipment = equipment;
    if (busy.trim()) input.busy = busy.trim();
    if (note.trim()) input.note = note.trim();
    setLoading(true);
    setError(null);
    try {
      setProposal(await requestSessionAdjustment(dayId, input));
    } catch (err) {
      setError(errorMessage(err, "No pudimos ajustar la sesión. Inténtalo de nuevo."));
    } finally {
      setLoading(false);
    }
  };

  const apply = async () => {
    if (!proposal) return;
    setApplying(true);
    setError(null);
    try {
      await onApply(proposal);
    } catch (err) {
      setError(errorMessage(err, "No se pudo aplicar el ajuste. Inténtalo de nuevo."));
      setApplying(false);
    }
  };

  const nameOf = (exerciseId: string) => day.exercises.find((e) => String(e._id) === exerciseId)?.name;

  return (
    <div
      className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/75 p-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div className="w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#3C3C3C] bg-[#252525] p-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h2 id={titleId} className="text-lg font-bold text-[#E0E0E0]">
              Ajustar sesión de hoy
            </h2>
            <p className="text-xs text-[#888]">{day.dayName} · Happy adapta los ejercicios solo por hoy</p>
          </div>
          <button type="button" onClick={onClose} className="p-2 text-[#B0B0B0]" aria-label="Cerrar">
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        {loading ? (
          <div role="status" className="py-6">
            <HappyCoach variant="encourage" size="md" layout="stacked" message="Ajustando tu sesión…" />
          </div>
        ) : proposal ? (
          <div className="mt-3 space-y-3">
            <p className="text-sm font-semibold text-[#E0E0E0]">{proposal.summary}</p>
            {proposal.changes.length > 0 ? (
              <>
                <ul className="space-y-2">
                  {proposal.changes.map((change) => (
                    <li key={change.exerciseId} className="rounded-xl border border-[#3C3C3C] bg-[#1A1A1A] p-3 text-sm">
                      {change.action === "replace" ? (
                        <>
                          <p className="text-xs text-[#888] line-through">
                            {nameOf(change.exerciseId) ?? change.before.name}
                          </p>
                          <p className="font-semibold text-[#34C759]">{change.after.name}</p>
                        </>
                      ) : (
                        <p className="font-semibold text-[#E0E0E0]">{change.after.name}</p>
                      )}
                      <p className="text-xs text-[#B0B0B0] tabular-nums mt-0.5">
                        <span className="text-[#888]">{prescription(change.before)}</span>
                        {" → "}
                        <span className="text-[#E0E0E0]">{prescription(change.after)}</span>
                      </p>
                      {change.why && <p className="text-xs text-[#B0B0B0] mt-1">{change.why}</p>}
                    </li>
                  ))}
                </ul>
                <p className="text-xs text-[#888]">
                  Solo por hoy: mañana vuelve tu rutina original, y puedes volver antes cuando quieras.
                </p>
                <div className="flex flex-col sm:flex-row gap-2">
                  <Button
                    onClick={() => void apply()}
                    disabled={applying}
                    className="flex-1 min-h-12 rounded-xl font-semibold"
                  >
                    {applying ? "Aplicando…" : "Aplicar a hoy"}
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => setProposal(null)}
                    disabled={applying}
                    className="flex-1 min-h-12 rounded-xl"
                  >
                    Cambiar motivos
                  </Button>
                </div>
              </>
            ) : (
              <Button onClick={onClose} className="w-full min-h-12 rounded-xl">
                Entendido
              </Button>
            )}
          </div>
        ) : (
          <form
            className="mt-3 space-y-4"
            onSubmit={(e) => {
              e.preventDefault();
              void submit();
            }}
          >
            <fieldset>
              <legend className="text-sm font-semibold text-[#E0E0E0] mb-2">¿Cuánto tiempo tienes?</legend>
              <div className="flex flex-wrap gap-2">
                {MINUTE_OPTIONS.map((m) => (
                  <button
                    key={m}
                    type="button"
                    aria-pressed={minutes === m}
                    onClick={() => setMinutes(minutes === m ? null : m)}
                    className={chipClass(minutes === m)}
                  >
                    {m} min
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-semibold text-[#E0E0E0] mb-2">¿Te duele algo?</legend>
              <div className="flex flex-wrap gap-2">
                {PAIN_AREAS.map((area) => (
                  <button
                    key={area}
                    type="button"
                    aria-pressed={pain.includes(area)}
                    onClick={() => togglePain(area)}
                    className={`${chipClass(pain.includes(area))} capitalize`}
                  >
                    {area}
                  </button>
                ))}
              </div>
            </fieldset>
            <fieldset>
              <legend className="text-sm font-semibold text-[#E0E0E0] mb-2">¿Dónde entrenas hoy?</legend>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  aria-pressed={equipment === null}
                  onClick={() => setEquipment(null)}
                  className={chipClass(equipment === null)}
                >
                  Gimnasio
                </button>
                {EQUIPMENT_OPTIONS.map((option) => (
                  <button
                    key={option}
                    type="button"
                    aria-pressed={equipment === option}
                    onClick={() => setEquipment(option)}
                    className={chipClass(equipment === option)}
                  >
                    {EQUIPMENT_LABELS[option]}
                  </button>
                ))}
              </div>
            </fieldset>
            <div>
              <label htmlFor={busyId} className="text-sm font-semibold text-[#E0E0E0] block mb-1">
                ¿Alguna máquina ocupada?
              </label>
              <Input
                id={busyId}
                name="busy"
                value={busy}
                maxLength={80}
                placeholder="Ej. rack de sentadilla"
                onChange={(e) => setBusy(e.target.value)}
              />
            </div>
            <div>
              <label htmlFor={noteId} className="text-sm font-semibold text-[#E0E0E0] block mb-1">
                Algo más (opcional)
              </label>
              <Textarea
                id={noteId}
                name="note"
                value={note}
                maxLength={200}
                placeholder="Ej. dormí poco, quiero algo más suave"
                onChange={(e) => setNote(e.target.value)}
              />
            </div>
            {error && (
              <p role="alert" className="text-sm text-[#FF8A80]">
                {error}
              </p>
            )}
            <Button type="submit" disabled={!hasReason} className="w-full min-h-12 rounded-xl font-semibold">
              Proponer ajuste
            </Button>
          </form>
        )}
        {proposal && error && (
          <p role="alert" className="mt-2 text-sm text-[#FF8A80]">
            {error}
          </p>
        )}
      </div>
    </div>
  );
}
