import React from "react";
import { AnimatePresence } from "framer-motion";
import { PlusIcon, ChevronUpIcon, ChevronDownIcon, ExclamationCircleIcon } from "@heroicons/react/20/solid";
import Button from "../components/Button";
import Input from "../components/Input";
import Card from "../components/Card";
import { SmallLoader } from "../components/Loader";
import RoutineDayCard from "../components/routine/RoutineDayCard";
import RoutineDayChips from "../components/routine/RoutineDayChips";
import {
  ROUTINE_ACTION_BTN,
  ROUTINE_FORM_FOOTER,
  ROUTINE_FORM_FOOTER_INNER,
} from "../components/routine/routineFormUi";
import { useRoutineFormController } from "../hooks/useRoutineFormController";
import { ROUTINE_LIMITS, TEXT_LIMITS } from "../utils/textLimits";

const RoutineForm: React.FC = () => {
  const {
    routineName,
    setRoutineName,
    creatingRoutine,
    errors,
    days,
    allExpanded,
    handleAddDay,
    handleAddExercise,
    handleDeleteExercise,
    handleMoveExercise,
    handleDeleteDay,
    handleDayChange,
    handleExerciseChange,
    toggleDay,
    toggleExercise,
    toggleAll,
    getCircuitIdsForDay,
    groupExercisesByCircuit,
    handleSubmit,
    navigate,
  } = useRoutineFormController();

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col">
      <div className="p-3 sm:p-6 max-w-3xl mx-auto flex-1">
        <div className="flex justify-between items-center mb-6">
          <h1 className="text-2xl sm:text-3xl font-bold text-[#FFD700]">Crear Nueva Rutina</h1>
          <Button
            variant="secondary"
            onClick={toggleAll}
            className="bg-[#FFD700] text-black hover:bg-[#FFC107] rounded-lg px-3 py-2 text-xs sm:text-sm font-semibold border border-[#FFC107] shadow-md flex items-center gap-1.5 min-h-10 sm:min-h-11 shrink-0"
          >
            {allExpanded ? <ChevronUpIcon className="w-4 h-4" /> : <ChevronDownIcon className="w-4 h-4" />}
            <span className="hidden sm:inline">{allExpanded ? "Colapsar todo" : "Expandir todo"}</span>
          </Button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-6">
          <Card className="p-3 sm:p-6 bg-[#252525] border-2 border-[#4A4A4A] rounded-lg shadow-md">
            <label htmlFor="routineName" className="block text-[#E0E0E0] text-sm font-medium mb-2">
              Nombre de la Rutina
            </label>
            <Input
              id="routineName"
              name="routineName"
              maxLength={TEXT_LIMITS.name}
              value={routineName}
              onChange={(e) => setRoutineName(e.target.value)}
              placeholder="Ejemplo: Rutina de Fuerza"
              className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] transition-colors min-h-12"
            />
            {errors.routineName && (
              <p role="alert" className="text-[#EF5350] text-xs mt-1 flex items-center gap-1">
                <ExclamationCircleIcon className="w-4 h-4" aria-hidden /> {errors.routineName}
              </p>
            )}
          </Card>

          <RoutineDayChips days={days} onToggleDay={toggleDay} />

          <AnimatePresence>
            {days.map((day, dayIndex) => (
              <RoutineDayCard
                key={day._id}
                day={day}
                dayIndex={dayIndex}
                errors={errors.days}
                toggleDay={toggleDay}
                handleDayChange={handleDayChange}
                handleExerciseChange={handleExerciseChange}
                handleDeleteExercise={handleDeleteExercise}
                handleMoveExercise={handleMoveExercise}
                toggleExercise={toggleExercise}
                handleDeleteDay={handleDeleteDay}
                handleAddExercise={handleAddExercise}
                groupExercisesByCircuit={groupExercisesByCircuit}
                getCircuitIdsForDay={getCircuitIdsForDay}
                totalDays={days.length}
              />
            ))}
          </AnimatePresence>

          <Button
            variant="secondary"
            type="button"
            onClick={handleAddDay}
            disabled={days.length >= ROUTINE_LIMITS.days}
            className={`${ROUTINE_ACTION_BTN} bg-[#42A5F5] text-black hover:bg-[#1E88E5] border border-[#1E88E5] flex items-center justify-center gap-1.5 disabled:opacity-75`}
            data-testid="add-day"
          >
            <PlusIcon className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" /> Agregar día
          </Button>
          {days.length >= ROUTINE_LIMITS.days && (
            <p className="text-xs text-[#B0B0B0] text-center">Máximo {ROUTINE_LIMITS.days} días por rutina</p>
          )}

          <div className={ROUTINE_FORM_FOOTER}>
            <div className={ROUTINE_FORM_FOOTER_INNER}>
              <Button
                type="submit"
                disabled={creatingRoutine}
                className={`${ROUTINE_ACTION_BTN} bg-[#66BB6A] text-black hover:bg-[#4CAF50] border border-[#4CAF50] disabled:opacity-75`}
              >
                {creatingRoutine ? <SmallLoader /> : "Crear rutina"}
              </Button>
              <Button
                type="button"
                onClick={() => navigate("/routine")}
                className={`${ROUTINE_ACTION_BTN} bg-[#2D2D2D] text-[#E0E0E0] hover:bg-[#383838] border border-[#5A5A5A]`}
              >
                Cancelar
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RoutineForm;
