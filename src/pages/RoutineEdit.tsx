import React from "react";
import { AnimatePresence } from "framer-motion";
import Button from "../components/Button";
import Input from "../components/Input";
import Card from "../components/Card";
import Loader, { SmallLoader } from "../components/Loader";
import { PlusIcon, ChevronUpIcon, ChevronDownIcon, ExclamationCircleIcon } from "@heroicons/react/20/solid";
import RoutineDayCard from "../components/routine/RoutineDayCard";
import RoutineDayChips from "../components/routine/RoutineDayChips";
import {
  ROUTINE_ACTION_BTN,
  ROUTINE_FORM_FOOTER,
  ROUTINE_FORM_FOOTER_INNER,
} from "../components/routine/routineFormUi";
import RetryButton from "../components/RetryButton";
import { useRoutineEditController } from "../hooks/useRoutineEditController";
import { ROUTINE_LIMITS, TEXT_LIMITS } from "../utils/textLimits";

const RoutineEdit: React.FC = () => {
  const {
    routineId,
    routineName,
    setRoutineName,
    savingRoutine,
    deletingRoutine,
    days,
    errors,
    allExpanded,
    fetchingRoutine,
    loadFailed,
    retryLoad,
    initialRoutine,
    routinesLoading,
    userLoading,
    isCoachRestricted,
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
    handleDelete,
    navigate,
  } = useRoutineEditController();

  if (userLoading || routinesLoading || fetchingRoutine) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col items-center justify-center space-y-4">
        <Loader />
        <p className="text-[#E0E0E0] text-sm">Cargando rutina...</p>
      </div>
    );
  }

  if (!initialRoutine && loadFailed) {
    return (
      <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col items-center justify-center space-y-4 p-4">
        <p role="alert" className="text-[#FF8A80] text-sm text-center">
          No se pudo cargar la rutina.
        </p>
        <RetryButton onClick={retryLoad} />
        <Button
          onClick={() => navigate("/routine")}
          className="bg-[#34C759] text-black hover:bg-[#4CAF50] rounded-lg px-4 py-2 text-sm font-semibold border border-[#4CAF50] shadow-md transition-colors"
        >
          Volver a Rutinas
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-[#E0E0E0] flex flex-col">
      <div className="p-3 sm:p-6 w-full max-w-4xl mx-auto flex-1">
        <div className="flex flex-col sm:flex-row sm:justify-between sm:items-center gap-3 mb-4 sm:mb-6">
          <h1 className="text-xl sm:text-3xl font-bold text-[#FFD700]">Editar Rutina: {routineName || "Sin nombre"}</h1>
          <Button
            variant="secondary"
            onClick={toggleAll}
            disabled={isCoachRestricted}
            className="w-full sm:w-auto !bg-[#2563EB] !text-white hover:!bg-[#1D4ED8] rounded-lg px-3 py-1.5 text-xs sm:text-sm font-semibold !border-[#1D4ED8] shadow-md disabled:!bg-[#1D4ED8]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors flex items-center justify-center gap-2 min-h-10 sm:min-h-11"
          >
            {allExpanded ? <ChevronUpIcon className="w-5 h-5" /> : <ChevronDownIcon className="w-5 h-5" />}
            {allExpanded ? "Colapsar Todo" : "Expandir Todo"}
          </Button>
        </div>

        {isCoachRestricted && (
          <Card className="p-3 sm:p-6 bg-[#252525] border-2 border-[#4A4A4A] rounded-lg shadow-md mb-6">
            <p className="text-[#EF5350] text-sm flex items-center gap-1">
              <ExclamationCircleIcon className="w-5 h-5" />
              Esta rutina solo puede ser editada por el coach asignado.
            </p>
          </Card>
        )}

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
              disabled={isCoachRestricted}
              className="w-full bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#CCCCCC] rounded-lg p-3 text-sm focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#1A1A1A] disabled:bg-[#2D2D2D]/80 disabled:opacity-75 disabled:cursor-not-allowed transition-colors min-h-12"
            />
            {errors.routineName && (
              <p role="alert" className="text-[#EF5350] text-xs mt-1 flex items-center gap-1">
                <ExclamationCircleIcon className="w-4 h-4" aria-hidden /> {errors.routineName}
              </p>
            )}
          </Card>

          <RoutineDayChips days={days} onToggleDay={toggleDay} />

          <AnimatePresence>
            {days.map((day, dayIndex) => {
              return (
                <RoutineDayCard
                  key={day._id}
                  day={day}
                  dayIndex={dayIndex}
                  routineId={routineId!}
                  isCoachRestricted={isCoachRestricted}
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
              );
            })}
          </AnimatePresence>

          <Button
            variant="secondary"
            type="button"
            onClick={handleAddDay}
            disabled={isCoachRestricted || days.length >= ROUTINE_LIMITS.days}
            className={`${ROUTINE_ACTION_BTN} bg-[#42A5F5] text-black hover:bg-[#1E88E5] border border-[#1E88E5] flex items-center justify-center gap-1.5 disabled:opacity-75`}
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
                disabled={savingRoutine || deletingRoutine || isCoachRestricted}
                className={`${ROUTINE_ACTION_BTN} bg-[#66BB6A] text-black hover:bg-[#4CAF50] border border-[#4CAF50] disabled:opacity-75`}
              >
                {savingRoutine ? <SmallLoader /> : "Guardar rutina"}
              </Button>
              <Button
                type="button"
                onClick={handleDelete}
                disabled={savingRoutine || deletingRoutine || isCoachRestricted}
                className={`${ROUTINE_ACTION_BTN} bg-[#EF5350] text-[#E0E0E0] hover:bg-[#D32F2F] border border-[#D32F2F] disabled:opacity-75`}
              >
                {deletingRoutine ? <SmallLoader /> : "Eliminar rutina"}
              </Button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default RoutineEdit;
