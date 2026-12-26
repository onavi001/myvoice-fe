import { memo, useId, useRef, useState } from "react";
import { m } from "framer-motion";
import { useNavigate } from "react-router-dom";
import { ArrowDownIcon, ArrowUpIcon, ChevronDownIcon, ChevronUpIcon } from "@heroicons/react/20/solid";
import Button from "../Button";
import Card from "../Card";
import Input from "../Input";
import Textarea from "../Textarea";
import { formatListField } from "../../utils/listFieldInput";
import ExerciseNameCombobox from "./ExerciseNameCombobox";
import { autofillChanges, type AutofillValues, type ExerciseSuggestion } from "../../utils/exerciseSuggestions";

import type { ExerciseFormData } from "../../utils/routineFormData";
import { TEXT_LIMITS } from "../../utils/textLimits";

export type { ExerciseFormData };

/** Vacío se queda vacío para poder borrar y volver a escribir; la validación del formulario avisa antes de guardar. */
const wholeNumberInput = (raw: string): string | number => (raw.trim() === "" ? "" : Number(raw));

interface RoutineExerciseFormProps {
  dayIndex: number;
  exercise: ExerciseFormData;
  /** Posición dentro del grupo (individuales o circuito): solo cambia el color de fondo. */
  exerciseIndex: number;
  /** Posición en `day.exercises`, la que espera la pantalla de videos. */
  dayExerciseIndex: number;
  circuitIds: string[];
  onChange: (dayIndex: number, exerciseId: string, field: string, value: string | number) => void;
  onDelete: (dayIndex: number, exerciseId: string) => void;
  onToggle: () => void;
  /** Sube (-1) o baja (1) el ejercicio dentro de su grupo. */
  onMove: (direction: -1 | 1) => void;
  canMoveUp: boolean;
  canMoveDown: boolean;
  /** Solo en rutinas guardadas: habilita el botón de videos. */
  routineId?: string;
  isCoachRestricted?: boolean;
}

const RoutineExerciseForm = memo(
  ({
    dayIndex,
    exercise,
    exerciseIndex,
    dayExerciseIndex,
    circuitIds,
    onChange,
    onDelete,
    onToggle,
    onMove,
    canMoveUp,
    canMoveDown,
    routineId,
    isCoachRestricted = false,
  }: RoutineExerciseFormProps) => {
    const navigate = useNavigate();
    const moreId = useId();
    // Abierto de entrada si ya hay algo ahí que el usuario deba ver (circuito o notas).
    const [showMore, setShowMore] = useState(() => Boolean(exercise.circuitId || exercise.notes));
    const [autofillMessage, setAutofillMessage] = useState<string | null>(null);
    /** Valores que puso la última sugerencia: otra sugerencia puede reemplazarlos; lo escrito a mano, no. */
    const autofilled = useRef<AutofillValues>({});

    const applySuggestion = (suggestion: ExerciseSuggestion, picked: boolean) => {
      if (picked) onChange(dayIndex, exercise._id, "name", suggestion.name);
      const changes = autofillChanges(exercise, suggestion, autofilled.current);
      const fields = Object.keys(changes) as (keyof AutofillValues)[];
      for (const field of fields) onChange(dayIndex, exercise._id, field, changes[field] as string | number);
      autofilled.current = { ...autofilled.current, ...changes };
      if (fields.length > 0) {
        setAutofillMessage("Completamos el resto con valores sugeridos. Puedes cambiar cualquiera.");
      }
    };

    return (
      <m.div
        data-exercise-id={exercise._id}
        className="pt-3 first:pt-0"
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
      >
        <Card
          className={`p-3 ${exerciseIndex % 2 === 0 ? "bg-[#252525]" : "bg-[#282828]"} border border-[#4A4A4A] rounded-lg transition-all duration-300 ${exercise.isOpen ? "shadow-md" : "shadow-sm"}`}
        >
          <div className="mb-2 flex items-center gap-1">
            <h4 className="flex-1 min-w-0">
              <m.button
                type="button"
                className="w-full flex justify-between items-center gap-2 text-left touch-manipulation"
                onClick={(e) => {
                  e.stopPropagation();
                  onToggle();
                }}
                aria-expanded={exercise.isOpen}
                whileHover={{ scale: 1.02 }}
              >
                <span className="text-sm font-semibold text-[#42A5F5]">
                  {exercise.name || `Ejercicio ${exerciseIndex + 1}`}
                </span>
                <span className="text-[#34C759] text-sm font-bold" aria-hidden>
                  {exercise.isOpen ? <ChevronUpIcon className="w-5 h-5" /> : <ChevronDownIcon className="w-5 h-5" />}
                </span>
              </m.button>
            </h4>
            {[
              { direction: -1 as const, enabled: canMoveUp, verb: "Subir", Icon: ArrowUpIcon },
              { direction: 1 as const, enabled: canMoveDown, verb: "Bajar", Icon: ArrowDownIcon },
            ].map(({ direction, enabled, verb, Icon }) => (
              <button
                key={verb}
                type="button"
                onClick={() => onMove(direction)}
                disabled={!enabled || isCoachRestricted}
                aria-label={`${verb} ${exercise.name || `ejercicio ${exerciseIndex + 1}`}`}
                title={`${verb} ejercicio`}
                className="shrink-0 w-10 h-10 flex items-center justify-center rounded-lg text-[#B0B0B0] hover:text-[#E0E0E0] hover:bg-[#333333] disabled:opacity-30 disabled:cursor-not-allowed touch-manipulation focus:outline-none focus:ring-2 focus:ring-[#34C759]"
              >
                <Icon className="w-4 h-4" aria-hidden />
              </button>
            ))}
          </div>
          {exercise.isOpen && (
            <m.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3 }}
              className="mt-3 space-y-3"
            >
              <div>
                <label
                  htmlFor={`exerciseName-${exercise._id}`}
                  className="block text-[#E0E0E0] text-sm font-medium mb-1"
                >
                  Nombre del Ejercicio
                </label>
                <ExerciseNameCombobox
                  id={`exerciseName-${exercise._id}`}
                  name={`exerciseName-${exercise._id}`}
                  maxLength={TEXT_LIMITS.name}
                  value={exercise.name}
                  onChange={(value) => onChange(dayIndex, exercise._id, "name", value)}
                  onPick={(suggestion) => applySuggestion(suggestion, true)}
                  onExactMatch={(suggestion) => applySuggestion(suggestion, false)}
                  placeholder="Escribe y elige: p. ej. Sentadilla"
                  disabled={isCoachRestricted}
                  className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                />
                {autofillMessage && (
                  <p role="status" className="text-xs text-[#9ED7A7] mt-1">
                    {autofillMessage}
                  </p>
                )}
                {!showMore && exercise.muscleGroup.some((muscle) => muscle.trim()) && (
                  <p className="text-xs text-[#999] mt-1">Músculos: {formatListField(exercise.muscleGroup)}</p>
                )}
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div>
                  <label htmlFor={`sets-${exercise._id}`} className="block text-[#E0E0E0] text-sm font-medium mb-1">
                    Series
                  </label>
                  <Input
                    id={`sets-${exercise._id}`}
                    name={`sets-${exercise._id}`}
                    type="number"
                    value={exercise.sets}
                    onChange={(e) => onChange(dayIndex, exercise._id, "sets", wholeNumberInput(e.target.value))}
                    disabled={isCoachRestricted}
                    className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                  />
                </div>
                <div>
                  <label htmlFor={`reps-${exercise._id}`} className="block text-[#E0E0E0] text-sm font-medium mb-1">
                    Repeticiones
                  </label>
                  <Input
                    id={`reps-${exercise._id}`}
                    name={`reps-${exercise._id}`}
                    type="number"
                    value={exercise.reps}
                    onChange={(e) => onChange(dayIndex, exercise._id, "reps", wholeNumberInput(e.target.value))}
                    disabled={isCoachRestricted}
                    className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                  />
                </div>
                <div>
                  <label htmlFor={`repsUnit-${exercise._id}`} className="block text-[#E0E0E0] text-sm font-medium mb-1">
                    Unidad Reps
                  </label>
                  <select
                    id={`repsUnit-${exercise._id}`}
                    name={`repsUnit-${exercise._id}`}
                    value={exercise.repsUnit || "count"}
                    onChange={(e) => onChange(dayIndex, exercise._id, "repsUnit", e.target.value)}
                    disabled={isCoachRestricted}
                    className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                  >
                    <option value="count">Unidades (U)</option>
                    <option value="seconds">Segundos (S)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor={`rest-${exercise._id}`} className="block text-[#E0E0E0] text-sm font-medium mb-1">
                    Descanso (s)
                  </label>
                  <Input
                    id={`rest-${exercise._id}`}
                    name={`rest-${exercise._id}`}
                    maxLength={TEXT_LIMITS.short}
                    type="number"
                    value={exercise.rest}
                    onChange={(e) => onChange(dayIndex, exercise._id, "rest", e.target.value)}
                    disabled={isCoachRestricted}
                    className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                  />
                </div>
              </div>
              <div>
                <button
                  type="button"
                  onClick={() => setShowMore((open) => !open)}
                  aria-expanded={showMore}
                  aria-controls={moreId}
                  className="flex w-full items-center justify-between rounded-lg py-2 text-sm font-medium text-[#BDBDBD] hover:text-white"
                >
                  Más opciones
                  {showMore ? (
                    <ChevronUpIcon className="w-4 h-4" aria-hidden />
                  ) : (
                    <ChevronDownIcon className="w-4 h-4" aria-hidden />
                  )}
                </button>
                {showMore && (
                  <div id={moreId} className="grid grid-cols-1 gap-3 pt-2">
                    <div>
                      <label
                        htmlFor={`muscleGroup-${exercise._id}`}
                        className="block text-[#E0E0E0] text-sm font-medium mb-1"
                      >
                        Músculos Trabajados
                      </label>
                      <Input
                        id={`muscleGroup-${exercise._id}`}
                        name={`muscleGroup-${exercise._id}`}
                        value={formatListField(exercise.muscleGroup)}
                        onChange={(e) => onChange(dayIndex, exercise._id, "muscleGroup", e.target.value)}
                        placeholder="Ej. Pecho, espalda baja"
                        disabled={isCoachRestricted}
                        className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                      />
                    </div>
                    <div>
                      <label htmlFor={`tips-${exercise._id}`} className="block text-[#E0E0E0] text-sm font-medium mb-1">
                        Consejos
                      </label>
                      <Input
                        id={`tips-${exercise._id}`}
                        name={`tips-${exercise._id}`}
                        value={formatListField(exercise.tips)}
                        onChange={(e) => onChange(dayIndex, exercise._id, "tips", e.target.value)}
                        placeholder="Ej. Mantén la espalda recta, baja despacio"
                        disabled={isCoachRestricted}
                        className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor={`circuitId-${exercise._id}`}
                        className="block text-[#E0E0E0] text-sm font-medium mb-1"
                      >
                        Circuito (opcional)
                      </label>
                      <select
                        id={`circuitId-${exercise._id}`}
                        name={`circuitId-${exercise._id}`}
                        value={exercise.circuitId || ""}
                        onChange={(e) => onChange(dayIndex, exercise._id, "circuitId", e.target.value)}
                        disabled={isCoachRestricted}
                        className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                      >
                        <option value="">Sin Circuito</option>
                        {circuitIds.map((id) => (
                          <option key={id} value={id}>
                            {id}
                          </option>
                        ))}
                        <option value={`C${circuitIds.length + 1}`}>Nuevo: C{circuitIds.length + 1}</option>
                      </select>
                    </div>
                    <div>
                      <label
                        htmlFor={`notes-${exercise._id}`}
                        className="block text-[#E0E0E0] text-sm font-medium mb-1"
                      >
                        Notas
                      </label>
                      <Textarea
                        id={`notes-${exercise._id}`}
                        name={`notes-${exercise._id}`}
                        maxLength={TEXT_LIMITS.long}
                        value={exercise.notes || ""}
                        onChange={(e) => onChange(dayIndex, exercise._id, "notes", e.target.value)}
                        disabled={isCoachRestricted}
                        className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors h-20 resize-none"
                      />
                    </div>
                  </div>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-3">
                <Button
                  type="button"
                  onClick={() => onDelete(dayIndex, exercise._id)}
                  disabled={isCoachRestricted}
                  className="w-full bg-[#EF5350] text-[#E0E0E0] hover:bg-[#D32F2F] rounded-lg py-1.5 px-3 text-xs sm:text-sm font-semibold border border-[#D32F2F] shadow-md disabled:bg-[#D32F2F]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-10 sm:min-h-11"
                >
                  Eliminar
                </Button>
                {routineId && (
                  <Button
                    type="button"
                    onClick={() => navigate(`/routine-edit/${routineId}/videos/${dayIndex}/${dayExerciseIndex}`)}
                    disabled={isCoachRestricted}
                    className="w-full bg-[#42A5F5] text-black hover:bg-[#1E88E5] rounded-lg py-1.5 px-3 text-xs sm:text-sm font-semibold border border-[#1E88E5] shadow-md disabled:bg-[#1E88E5]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-10 sm:min-h-11"
                  >
                    Videos
                  </Button>
                )}
              </div>
            </m.div>
          )}
        </Card>
      </m.div>
    );
  },
  (prevProps, nextProps) =>
    prevProps.dayIndex === nextProps.dayIndex &&
    prevProps.exerciseIndex === nextProps.exerciseIndex &&
    prevProps.dayExerciseIndex === nextProps.dayExerciseIndex &&
    prevProps.circuitIds.join(",") === nextProps.circuitIds.join(",") &&
    prevProps.exercise._id === nextProps.exercise._id &&
    prevProps.exercise.isOpen === nextProps.exercise.isOpen &&
    prevProps.exercise.name === nextProps.exercise.name &&
    prevProps.exercise.circuitId === nextProps.exercise.circuitId &&
    prevProps.exercise.muscleGroup.join(",") === nextProps.exercise.muscleGroup.join(",") &&
    prevProps.exercise.tips.join(",") === nextProps.exercise.tips.join(",") &&
    prevProps.exercise.sets === nextProps.exercise.sets &&
    prevProps.exercise.reps === nextProps.exercise.reps &&
    prevProps.exercise.repsUnit === nextProps.exercise.repsUnit &&
    prevProps.exercise.rest === nextProps.exercise.rest &&
    prevProps.exercise.notes === nextProps.exercise.notes &&
    prevProps.routineId === nextProps.routineId &&
    prevProps.isCoachRestricted === nextProps.isCoachRestricted &&
    prevProps.onToggle === nextProps.onToggle
);

export default RoutineExerciseForm;
