import { AnimatePresence, m } from "framer-motion";
import { MinusIcon, PlusIcon, CheckIcon, XMarkIcon } from "@heroicons/react/24/outline";
import { useId } from "react";
import DatePicker from "../datePicker/LazyDatePicker";
import Button from "../Button";
import Input from "../Input";
import Loader from "../Loader";
import { numberFieldValue } from "../../utils/exerciseFields";
import type { ProgressFormData, ProgressFormErrors } from "../../utils/progressViewData";
import { TEXT_LIMITS } from "../../utils/textLimits";

interface ProgressAddFormProps {
  showAddForm: boolean;
  onToggleShowAddForm: () => void;
  onCloseForm: () => void;
  onSubmit: (e: React.FormEvent) => void;
  newProgress: ProgressFormData;
  formErrors: ProgressFormErrors;
  exercises: string[];
  addingProgress: boolean;
  onChange: (field: keyof ProgressFormData, value: string | number | Date) => void;
}

export default function ProgressAddForm({
  showAddForm,
  onToggleShowAddForm,
  onCloseForm,
  onSubmit,
  newProgress,
  formErrors,
  exercises,
  addingProgress,
  onChange,
}: ProgressAddFormProps) {
  const baseId = useId();
  const dateId = `${baseId}-date`;
  const fieldId = (name: string) => `${baseId}-${name}`;
  return (
    <div className="mt-4">
      <button
        type="button"
        className="w-full text-left p-2 sm:p-3 cursor-pointer hover:bg-[#2D2D2D] transition-colors rounded-lg"
        onClick={onToggleShowAddForm}
        aria-expanded={showAddForm}
      >
        <span className="text-base text-[#E0E0E0] flex items-center gap-2">
          {showAddForm ? (
            <MinusIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          ) : (
            <PlusIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
          )}
          {showAddForm ? "Ocultar Formulario" : "Agregar Progreso"}
        </span>
      </button>
      <AnimatePresence>
        {showAddForm && (
          <m.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="p-2 sm:p-3 bg-[#2D2D2D] rounded-lg space-y-2 sm:space-y-3"
          >
            <form onSubmit={onSubmit} className="space-y-2 sm:space-y-3">
              <div>
                <label htmlFor={fieldId("exerciseName")} className="block text-xs sm:text-sm text-[#E0E0E0]">
                  Ejercicio
                </label>
                <select
                  name="exerciseName"
                  id={fieldId("exerciseName")}
                  value={newProgress.exerciseName}
                  onChange={(e) => onChange("exerciseName", e.target.value)}
                  className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                >
                  <option value="">Seleccionar ejercicio</option>
                  {exercises
                    .filter((exercise) => exercise)
                    .map((exercise) => (
                      <option key={exercise} value={exercise}>
                        {exercise}
                      </option>
                    ))}
                </select>
                {formErrors.exerciseName && (
                  <p role="alert" className="text-[#FF8A80] text-xs mt-1">
                    {formErrors.exerciseName}
                  </p>
                )}
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 sm:gap-3">
                <div>
                  <label htmlFor={fieldId("sets")} className="block text-xs sm:text-sm text-[#E0E0E0]">
                    Series
                  </label>
                  <Input
                    name="sets"
                    id={fieldId("sets")}
                    type="number"
                    value={numberFieldValue(newProgress.sets)}
                    onChange={(e) => onChange("sets", e.target.value)}
                    className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                    min="0"
                  />
                  {formErrors.sets && (
                    <p role="alert" className="text-[#FF8A80] text-xs mt-1">
                      {formErrors.sets}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor={fieldId("reps")} className="block text-xs sm:text-sm text-[#E0E0E0]">
                    Reps
                  </label>
                  <Input
                    name="reps"
                    id={fieldId("reps")}
                    type="number"
                    value={numberFieldValue(newProgress.reps)}
                    onChange={(e) => onChange("reps", e.target.value)}
                    className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                    min="0"
                  />
                  {formErrors.reps && (
                    <p role="alert" className="text-[#FF8A80] text-xs mt-1">
                      {formErrors.reps}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor={fieldId("repsUnit")} className="block text-xs sm:text-sm text-[#E0E0E0]">
                    Unidad Reps
                  </label>
                  <select
                    name="repsUnit"
                    id={fieldId("repsUnit")}
                    value={newProgress.repsUnit}
                    onChange={(e) => onChange("repsUnit", e.target.value)}
                    className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                  >
                    <option value="count">Unidades (U)</option>
                    <option value="seconds">Segundos (S)</option>
                  </select>
                </div>
                <div>
                  <label htmlFor={fieldId("weight")} className="block text-xs sm:text-sm text-[#E0E0E0]">
                    Peso
                  </label>
                  <Input
                    name="weight"
                    id={fieldId("weight")}
                    type="number"
                    value={numberFieldValue(newProgress.weight)}
                    onChange={(e) => onChange("weight", e.target.value)}
                    className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                    min="0"
                    step="0.1"
                  />
                  {formErrors.weight && (
                    <p role="alert" className="text-[#FF8A80] text-xs mt-1">
                      {formErrors.weight}
                    </p>
                  )}
                </div>
                <div>
                  <label htmlFor={fieldId("weightUnit")} className="block text-xs sm:text-sm text-[#E0E0E0]">
                    Unidad Peso
                  </label>
                  <select
                    name="weightUnit"
                    id={fieldId("weightUnit")}
                    value={newProgress.weightUnit}
                    onChange={(e) => onChange("weightUnit", e.target.value)}
                    className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                  >
                    <option value="kg">Kilos (kg)</option>
                    <option value="lb">Libras (lb)</option>
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor={fieldId("notes")} className="block text-xs sm:text-sm text-[#E0E0E0]">
                  Notas
                </label>
                <textarea
                  id={fieldId("notes")}
                  value={newProgress.notes}
                  maxLength={TEXT_LIMITS.long}
                  onChange={(e) => onChange("notes", e.target.value)}
                  className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-16 resize-none focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                />
              </div>
              <div>
                <label htmlFor={dateId} className="block text-xs sm:text-sm text-[#E0E0E0]">
                  Fecha
                </label>
                <DatePicker
                  id={dateId}
                  selected={newProgress.date instanceof Date ? newProgress.date : new Date()}
                  onChange={(date: Date | null) => onChange("date", date || new Date())}
                  maxDate={new Date()}
                  className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                  dateFormat="yyyy-MM-dd"
                />
                {formErrors.date && (
                  <p role="alert" className="text-[#FF8A80] text-xs mt-1">
                    {formErrors.date}
                  </p>
                )}
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <Button
                  type="submit"
                  disabled={addingProgress}
                  className="flex-1 bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] hover:bg-[#3A3A3A] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm min-h-10 sm:min-h-12 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  aria-label="Guardar progreso"
                >
                  {addingProgress ? (
                    <Loader />
                  ) : (
                    <>
                      <CheckIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Guardar
                    </>
                  )}
                </Button>
                {/* type="button": sin él, cancelar también enviaba el formulario y guardaba el registro. */}
                <Button
                  type="button"
                  onClick={onCloseForm}
                  disabled={addingProgress}
                  className="flex-1 bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] hover:bg-[#3A3A3A] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm min-h-10 sm:min-h-12 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  aria-label="Cancelar"
                >
                  <XMarkIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Cancelar
                </Button>
              </div>
            </form>
          </m.div>
        )}
      </AnimatePresence>
    </div>
  );
}
