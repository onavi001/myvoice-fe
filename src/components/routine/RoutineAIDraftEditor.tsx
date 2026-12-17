import { useState, type InputHTMLAttributes } from "react";
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, TrashIcon } from "@heroicons/react/20/solid";
import { RoutineData } from "../../models/Routine";
import Input from "../Input";
import { newTempId } from "../../utils/nativeMediaPicker";
import { formatListField, parseListFieldInput } from "../../utils/listFieldInput";
import { ROUTINE_LIMITS, TEXT_LIMITS } from "../../utils/textLimits";

const FIELD =
  "w-full min-h-11 px-3 py-2.5 bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#888] rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#252525] touch-manipulation";

const LABEL = "block text-[#B0B0B0] text-xs font-medium mb-1";

type Day = RoutineData["days"][number];
type Exercise = Day["exercises"][number];

const isWholeNumber = (raw: string, min: number) => /^\d+$/.test(raw.trim()) && Number(raw) >= min;
const isNonNegativeNumber = (raw: string) => raw.trim() !== "" && Number.isFinite(Number(raw)) && Number(raw) >= 0;

type DraftNumberFieldProps = {
  id: string;
  value: string;
  isValid: (raw: string) => boolean;
  onCommit: (raw: string) => void;
  inputMode: InputHTMLAttributes<HTMLInputElement>["inputMode"];
  /** Nombre accesible más claro que la etiqueta corta ("Reps / seg"). */
  ariaLabel?: string;
};

/**
 * Campo numérico del borrador: guarda lo que se escribe mientras se edita (se puede borrar y
 * reescribir) y solo pasa al borrador los valores válidos. Al salir del campo muestra el último válido.
 */
function DraftNumberField({ id, value, isValid, onCommit, inputMode, ariaLabel }: DraftNumberFieldProps) {
  const [text, setText] = useState(value);
  return (
    <input
      id={id}
      name={id}
      type="text"
      inputMode={inputMode}
      aria-label={ariaLabel}
      value={text}
      onChange={(e) => {
        const raw = e.target.value;
        setText(raw);
        if (isValid(raw)) onCommit(raw);
      }}
      onBlur={() => setText(value)}
      className={FIELD}
    />
  );
}

type Props = {
  routine: RoutineData;
  onChange: (routine: RoutineData) => void;
};

export default function RoutineAIDraftEditor({ routine, onChange }: Props) {
  const totalExercises = routine.days.reduce((n, d) => n + (d.exercises?.length ?? 0), 0);

  const [openDays, setOpenDays] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    routine.days.forEach((d, i) => {
      initial[d._id] = i === 0;
    });
    return initial;
  });

  const updateRoutine = (patch: Partial<RoutineData>) => {
    onChange({ ...routine, ...patch });
  };

  const updateDay = (dayId: string, patch: Partial<Day>) => {
    onChange({
      ...routine,
      days: routine.days.map((d) => (d._id === dayId ? { ...d, ...patch } : d)),
    });
  };

  const updateExercise = (dayId: string, exerciseId: string, patch: Partial<Exercise>) => {
    onChange({
      ...routine,
      days: routine.days.map((d) =>
        d._id !== dayId
          ? d
          : {
              ...d,
              exercises: d.exercises.map((ex) => (ex._id === exerciseId ? { ...ex, ...patch } : ex)),
            }
      ),
    });
  };

  const addExercise = (dayId: string) => {
    const day = routine.days.find((d) => d._id === dayId);
    if (!day || day.exercises.length >= ROUTINE_LIMITS.exercisesPerDay) return;
    const exercise: Exercise = {
      _id: newTempId(),
      name: "Nuevo ejercicio",
      muscleGroup: [],
      sets: 3,
      reps: 10,
      repsUnit: "count",
      weightUnit: "kg",
      weight: 0,
      rest: "60",
      tips: [],
      completed: false,
      videos: [],
      notes: "",
      circuitId: "",
    };
    updateDay(dayId, { exercises: [...day.exercises, exercise] });
    setOpenDays((prev) => ({ ...prev, [dayId]: true }));
  };

  const removeExercise = (dayId: string, exerciseId: string) => {
    const day = routine.days.find((d) => d._id === dayId);
    if (!day || day.exercises.length <= 1) return;
    updateDay(dayId, {
      exercises: day.exercises.filter((ex) => ex._id !== exerciseId),
    });
  };

  const toggleDay = (dayId: string) => {
    setOpenDays((prev) => ({ ...prev, [dayId]: !prev[dayId] }));
  };

  const splitCsv = parseListFieldInput;

  return (
    <div className="space-y-4">
      <p className="text-sm text-[#9ED7A7] leading-relaxed">
        Revisa y corrige la rutina antes de guardar:{" "}
        <strong className="text-white">
          {routine.days.length} días · {totalExercises} ejercicios
        </strong>
        . Los cambios se aplican al pulsar Guardar.
      </p>

      <div>
        <label htmlFor="draft-routine-name" className={LABEL}>
          Nombre de la rutina
        </label>
        <Input
          id="draft-routine-name"
          name="draftRoutineName"
          maxLength={TEXT_LIMITS.name}
          type="text"
          value={routine.name}
          onChange={(e) => updateRoutine({ name: e.target.value })}
          className={FIELD}
        />
        {!routine.name.trim() && (
          <p role="alert" className="text-xs text-[#EF5350] mt-1">
            Ponle un nombre a la rutina antes de guardar
          </p>
        )}
      </div>

      {routine.days.map((day, dayIndex) => {
        const isOpen = openDays[day._id] ?? false;
        return (
          <section key={day._id} className="rounded-xl border border-[#4A4A4A] bg-[#252525] overflow-hidden">
            <button
              type="button"
              onClick={() => toggleDay(day._id)}
              aria-expanded={isOpen}
              className="w-full flex items-center justify-between gap-2 min-h-14 px-4 py-3 text-left touch-manipulation active:bg-[#2D2D2D]"
            >
              <span className="font-semibold text-[#34C759] text-base truncate">
                {day.dayName || `Día ${dayIndex + 1}`}
              </span>
              <span className="text-xs text-[#B0B0B0] shrink-0">{day.exercises.length} ejercicios</span>
              {isOpen ? (
                <ChevronUpIcon className="w-5 h-5 text-[#34C759] shrink-0" aria-hidden />
              ) : (
                <ChevronDownIcon className="w-5 h-5 text-[#34C759] shrink-0" aria-hidden />
              )}
            </button>

            {isOpen && (
              <div className="px-4 pb-4 space-y-4 border-t border-[#3C3C3C] pt-4">
                <div>
                  <label htmlFor={`dayName-${day._id}`} className={LABEL}>
                    Nombre del día
                  </label>
                  <Input
                    id={`dayName-${day._id}`}
                    name={`dayName-${day._id}`}
                    maxLength={TEXT_LIMITS.name}
                    type="text"
                    value={day.dayName}
                    onChange={(e) => updateDay(day._id, { dayName: e.target.value })}
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor={`muscles-${day._id}`} className={LABEL}>
                    Músculos (separados por coma)
                  </label>
                  <Input
                    id={`muscles-${day._id}`}
                    name={`muscles-${day._id}`}
                    type="text"
                    value={formatListField(day.musclesWorked)}
                    onChange={(e) => updateDay(day._id, { musclesWorked: splitCsv(e.target.value) })}
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor={`warmup-${day._id}`} className={LABEL}>
                    Calentamiento (separado por coma)
                  </label>
                  <Input
                    id={`warmup-${day._id}`}
                    name={`warmup-${day._id}`}
                    type="text"
                    value={formatListField(day.warmupOptions)}
                    onChange={(e) => updateDay(day._id, { warmupOptions: splitCsv(e.target.value) })}
                    className={FIELD}
                  />
                </div>
                <div>
                  <label htmlFor={`notes-${day._id}`} className={LABEL}>
                    Notas del día
                  </label>
                  <textarea
                    id={`notes-${day._id}`}
                    maxLength={TEXT_LIMITS.long}
                    value={day.explanation}
                    onChange={(e) => updateDay(day._id, { explanation: e.target.value })}
                    rows={2}
                    className={`${FIELD} min-h-[4rem] resize-y`}
                  />
                </div>

                <div className="space-y-3">
                  <h4 className="text-sm font-semibold text-[#E0E0E0]">Ejercicios</h4>
                  {day.exercises.map((ex, exIndex) => (
                    <div key={ex._id} className="rounded-xl border border-[#3C3C3C] bg-[#222] p-3 space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs text-[#888]">#{exIndex + 1}</span>
                        {day.exercises.length > 1 && (
                          <button
                            type="button"
                            onClick={() => removeExercise(day._id, ex._id)}
                            className="p-2 rounded-lg text-[#EF5350] active:bg-[#383838] touch-manipulation"
                            aria-label={`Eliminar ${ex.name.trim() || `ejercicio ${exIndex + 1}`}`}
                          >
                            <TrashIcon className="w-4 h-4" aria-hidden />
                          </button>
                        )}
                      </div>
                      <div>
                        <label htmlFor={`ex-name-${ex._id}`} className={LABEL}>
                          Nombre<span className="sr-only"> del ejercicio {exIndex + 1}</span>
                        </label>
                        <Input
                          id={`ex-name-${ex._id}`}
                          name={`ex-name-${ex._id}`}
                          maxLength={TEXT_LIMITS.name}
                          type="text"
                          value={ex.name}
                          onChange={(e) => updateExercise(day._id, ex._id, { name: e.target.value })}
                          className={FIELD}
                        />
                      </div>
                      <div className="grid grid-cols-2 gap-2">
                        {(
                          [
                            {
                              field: "sets",
                              label: "Series",
                              value: String(ex.sets),
                              isValid: (raw: string) => isWholeNumber(raw, 1),
                              patch: (raw: string) => ({ sets: Number(raw) }),
                              inputMode: "numeric",
                            },
                            {
                              field: "reps",
                              label: "Reps / seg",
                              srLabel: "Repeticiones o segundos",
                              value: String(ex.reps),
                              isValid: (raw: string) => isWholeNumber(raw, 1),
                              patch: (raw: string) => ({ reps: Number(raw) }),
                              inputMode: "numeric",
                            },
                            {
                              field: "weight",
                              label: "Peso",
                              value: String(ex.weight),
                              isValid: isNonNegativeNumber,
                              patch: (raw: string) => ({ weight: Number(raw) }),
                              inputMode: "decimal",
                            },
                            {
                              field: "rest",
                              label: "Descanso (seg)",
                              srLabel: "Descanso en segundos",
                              value: ex.rest ?? "",
                              isValid: (raw: string) => isWholeNumber(raw, 0),
                              patch: (raw: string) => ({ rest: String(Number(raw)) }),
                              inputMode: "numeric",
                            },
                          ] as const
                        ).map((f) => {
                          const id = `ex-${f.field}-${ex._id}`;
                          return (
                            <div key={f.field}>
                              <label htmlFor={id} className={LABEL}>
                                {f.label}
                                <span className="sr-only"> del ejercicio {exIndex + 1}</span>
                              </label>
                              <DraftNumberField
                                id={id}
                                ariaLabel={"srLabel" in f ? `${f.srLabel} del ejercicio ${exIndex + 1}` : undefined}
                                value={f.value}
                                isValid={f.isValid}
                                onCommit={(raw) => updateExercise(day._id, ex._id, f.patch(raw))}
                                inputMode={f.inputMode}
                              />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                  <button
                    type="button"
                    onClick={() => addExercise(day._id)}
                    disabled={day.exercises.length >= ROUTINE_LIMITS.exercisesPerDay}
                    className="w-full min-h-11 flex items-center justify-center gap-2 rounded-xl border border-dashed border-[#4A4A4A] text-sm text-[#34C759] font-medium active:bg-[#2A2A2A] touch-manipulation disabled:opacity-50"
                  >
                    <PlusIcon className="w-5 h-5" />
                    Agregar ejercicio
                  </button>
                </div>
              </div>
            )}
          </section>
        );
      })}
    </div>
  );
}
