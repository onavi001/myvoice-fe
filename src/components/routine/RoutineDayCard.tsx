import { m } from "framer-motion";
import { ChevronDownIcon, ChevronUpIcon, PlusIcon, ExclamationCircleIcon } from "@heroicons/react/20/solid";
import Card from "../Card";
import Input from "../Input";
import Button from "../Button";
import RoutineExerciseForm, { ExerciseFormData } from "./RoutineExerciseForm";
import { circuitCardStyle, ROUTINE_ACTION_BTN, ROUTINE_ACTION_ROW } from "./routineFormUi";
import { formatListField } from "../../utils/listFieldInput";
import { ROUTINE_LIMITS, TEXT_LIMITS } from "../../utils/textLimits";

interface DayLike {
  _id: string;
  dayName: string;
  musclesWorked: string[];
  warmupOptions: string[];
  explanation: string;
  exercises: ExerciseFormData[];
  isOpen: boolean;
}

interface Props {
  day: DayLike;
  dayIndex: number;
  /** Ausente al crear una rutina nueva (todavía no existe en el backend). */
  routineId?: string;
  isCoachRestricted?: boolean;
  errors?: string[];
  toggleDay: (dayIndex: number) => void;
  handleDayChange: (dayIndex: number, field: string, value: string) => void;
  handleExerciseChange: (dayIndex: number, exerciseId: string, field: string, value: string | number) => void;
  handleDeleteExercise: (dayIndex: number, exerciseId: string) => void;
  handleMoveExercise: (dayIndex: number, exerciseId: string, direction: -1 | 1) => void;
  toggleExercise: (dayIndex: number, exerciseId: string) => void;
  handleDeleteDay: (dayIndex: number) => void;
  handleAddExercise: (dayIndex: number) => void;
  groupExercisesByCircuit: (exercises: ExerciseFormData[]) => {
    circuits: { [key: string]: ExerciseFormData[] };
    standalone: ExerciseFormData[];
  };
  getCircuitIdsForDay: (dayIndex: number) => string[];
  totalDays: number;
}

export default function RoutineDayCard(props: Props) {
  const {
    day,
    dayIndex,
    routineId,
    isCoachRestricted = false,
    errors,
    toggleDay,
    handleDayChange,
    handleExerciseChange,
    handleDeleteExercise,
    handleMoveExercise,
    toggleExercise,
    handleDeleteDay,
    handleAddExercise,
    groupExercisesByCircuit,
    getCircuitIdsForDay,
    totalDays,
  } = props;

  const { circuits, standalone } = groupExercisesByCircuit(day.exercises);
  const circuitIds = getCircuitIdsForDay(dayIndex);
  const dayError = errors?.[dayIndex];
  /** Posición en `day.exercises`: la que usa la pantalla de videos (no la del grupo o circuito). */
  const indexInDay = (exerciseId: string) => day.exercises.findIndex((ex) => ex._id === exerciseId);
  const fieldId = (field: string) => `${field}-${day._id}`;

  return (
    <m.div
      key={day._id}
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: "auto", opacity: 1 }}
      exit={{ height: 0, opacity: 0 }}
      transition={{ duration: 0.3 }}
    >
      <Card
        className={`p-3 sm:p-6 bg-[#252525] border-2 border-[#4A4A4A] rounded-lg shadow-md transition-all duration-300 ${day.isOpen ? "shadow-lg" : "shadow-sm"}`}
      >
        <h2 className="mb-4">
          <m.button
            type="button"
            className="w-full flex justify-between items-center gap-2 text-left touch-manipulation"
            onClick={(e) => {
              e.stopPropagation();
              toggleDay(dayIndex);
            }}
            aria-expanded={day.isOpen}
            whileHover={{ scale: 1.02 }}
          >
            <span className="text-lg sm:text-xl font-bold text-[#34C759]">
              {day.dayName || `Día ${dayIndex + 1}`} ({day.exercises.length} ejercicios)
            </span>
            <span className="text-[#34C759] text-sm font-bold" aria-hidden>
              {day.isOpen ? <ChevronUpIcon className="w-5 h-5" /> : <ChevronDownIcon className="w-5 h-5" />}
            </span>
          </m.button>
        </h2>
        {dayError && (
          <p role="alert" className="text-[#EF5350] text-xs -mt-2 mb-4 flex items-center gap-1">
            <ExclamationCircleIcon className="w-4 h-4 shrink-0" aria-hidden /> {dayError}
          </p>
        )}

        {day.isOpen && (
          <m.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.3 }} className="space-y-6">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor={fieldId("dayName")} className="block text-[#E0E0E0] text-sm font-medium mb-1">
                  Nombre del Día
                  <span className="sr-only"> {dayIndex + 1}</span>
                </label>
                <Input
                  id={fieldId("dayName")}
                  name={`dayName-${dayIndex}`}
                  maxLength={TEXT_LIMITS.name}
                  value={day.dayName}
                  onChange={(e) => handleDayChange(dayIndex, "dayName", e.target.value)}
                  placeholder={`Día ${dayIndex + 1}`}
                  disabled={isCoachRestricted}
                  className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                />
              </div>
              <div>
                <label htmlFor={fieldId("musclesWorked")} className="block text-[#E0E0E0] text-sm font-medium mb-1">
                  Músculos Trabajados
                  <span className="sr-only"> {dayIndex + 1}</span>
                </label>
                <Input
                  id={fieldId("musclesWorked")}
                  name={`musclesWorked-${dayIndex}`}
                  value={formatListField(day.musclesWorked)}
                  onChange={(e) => handleDayChange(dayIndex, "musclesWorked", e.target.value)}
                  placeholder="Ej. Pecho, espalda baja"
                  disabled={isCoachRestricted}
                  className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                />
              </div>
              <div>
                <label htmlFor={fieldId("warmupOptions")} className="block text-[#E0E0E0] text-sm font-medium mb-1">
                  Opciones de Calentamiento
                  <span className="sr-only"> {dayIndex + 1}</span>
                </label>
                <Input
                  id={fieldId("warmupOptions")}
                  name={`warmupOptions-${dayIndex}`}
                  value={formatListField(day.warmupOptions)}
                  onChange={(e) => handleDayChange(dayIndex, "warmupOptions", e.target.value)}
                  placeholder="Ej. Caminadora, estiramientos dinámicos"
                  disabled={isCoachRestricted}
                  className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                />
              </div>
              <div>
                <label htmlFor={fieldId("explanation")} className="block text-[#E0E0E0] text-sm font-medium mb-1">
                  Explicación
                  <span className="sr-only"> {dayIndex + 1}</span>
                </label>
                <Input
                  id={fieldId("explanation")}
                  name={`explanation-${dayIndex}`}
                  maxLength={TEXT_LIMITS.long}
                  value={day.explanation}
                  onChange={(e) => handleDayChange(dayIndex, "explanation", e.target.value)}
                  placeholder="Notas sobre el día"
                  disabled={isCoachRestricted}
                  className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
                />
              </div>
            </div>

            {standalone.length > 0 && (
              <Card className="p-3 bg-[#303030] border border-[#4A4A4A] rounded-lg shadow-sm">
                <h3 className="text-sm font-semibold text-[#FFD700] mb-3">Ejercicios Individuales</h3>
                <div className="space-y-3 divide-y divide-[#4A4A4A]">
                  {standalone.map((exercise, exerciseIndex) => (
                    <RoutineExerciseForm
                      key={exercise._id}
                      dayIndex={dayIndex}
                      exercise={exercise}
                      exerciseIndex={exerciseIndex}
                      dayExerciseIndex={indexInDay(exercise._id)}
                      circuitIds={circuitIds}
                      onChange={handleExerciseChange}
                      onDelete={handleDeleteExercise}
                      onMove={(direction) => handleMoveExercise(dayIndex, exercise._id, direction)}
                      canMoveUp={exerciseIndex > 0}
                      canMoveDown={exerciseIndex < standalone.length - 1}
                      onToggle={() => toggleExercise(dayIndex, exercise._id)}
                      routineId={routineId}
                      isCoachRestricted={isCoachRestricted}
                    />
                  ))}
                </div>
              </Card>
            )}

            {Object.entries(circuits).map(([circuitId, exercises], circuitIndex) => (
              <Card
                key={circuitId}
                className="p-3 border-2 rounded-lg shadow-sm"
                style={circuitCardStyle(circuitIndex)}
              >
                <h3 className="text-sm font-semibold text-[#FFD700] mb-3">Circuito: {circuitId}</h3>
                <div className="space-y-3 divide-y divide-[#4A4A4A]">
                  {exercises.map((exercise, exerciseIndex) => (
                    <RoutineExerciseForm
                      key={exercise._id}
                      dayIndex={dayIndex}
                      exercise={exercise}
                      exerciseIndex={exerciseIndex}
                      dayExerciseIndex={indexInDay(exercise._id)}
                      circuitIds={circuitIds}
                      onChange={handleExerciseChange}
                      onDelete={handleDeleteExercise}
                      onMove={(direction) => handleMoveExercise(dayIndex, exercise._id, direction)}
                      canMoveUp={exerciseIndex > 0}
                      canMoveDown={exerciseIndex < exercises.length - 1}
                      onToggle={() => toggleExercise(dayIndex, exercise._id)}
                      routineId={routineId}
                      isCoachRestricted={isCoachRestricted}
                    />
                  ))}
                </div>
              </Card>
            ))}

            <div className={ROUTINE_ACTION_ROW}>
              <Button
                type="button"
                onClick={() => handleDeleteDay(dayIndex)}
                disabled={totalDays <= 1 || isCoachRestricted}
                className={`${ROUTINE_ACTION_BTN} bg-[#EF5350] text-[#E0E0E0] hover:bg-[#D32F2F] border border-[#D32F2F] disabled:bg-[#D32F2F]/80 disabled:opacity-75 disabled:cursor-not-allowed`}
              >
                Eliminar Día
              </Button>
              <Button
                variant="secondary"
                type="button"
                onClick={() => handleAddExercise(dayIndex)}
                disabled={isCoachRestricted || day.exercises.length >= ROUTINE_LIMITS.exercisesPerDay}
                title={
                  day.exercises.length >= ROUTINE_LIMITS.exercisesPerDay
                    ? `Máximo ${ROUTINE_LIMITS.exercisesPerDay} ejercicios por día`
                    : undefined
                }
                data-testid="add-exercise"
                className={`${ROUTINE_ACTION_BTN} bg-[#66BB6A] text-black hover:bg-[#4CAF50] border border-[#4CAF50] flex items-center justify-center gap-1.5 disabled:opacity-75`}
              >
                <PlusIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" /> Agregar ejercicio
              </Button>
            </div>
          </m.div>
        )}
      </Card>
    </m.div>
  );
}
