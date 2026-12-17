import React, { useId } from "react";
import { m } from "framer-motion";
import DatePicker from "../datePicker/LazyDatePicker";
import { ChevronUpIcon, ChevronDownIcon, TrashIcon, CheckIcon } from "@heroicons/react/24/outline";
import Button from "../Button";
import Input from "../Input";
import Loader from "../Loader";
import { numberFieldValue } from "../../utils/exerciseFields";
import { ProgressData } from "../../models/Progress";
import type { ProgressEditData } from "../../utils/progressViewData";
import { TEXT_LIMITS } from "../../utils/textLimits";

interface ProgressCardProps {
  entry: ProgressData;
  index: number;
  expandedCardKey: string | null;
  editData: Record<string, ProgressEditData>;
  savingProgress: Record<string, boolean>;
  deletingProgress: Record<string, boolean>;
  toggleExpandCard: (key: string) => void;
  handleEditChange: (cardKey: string, field: keyof ProgressData, value: string | number | Date) => void;
  handleSaveEdit: (progressId: string) => void;
  handleDelete: (progressId: string) => void;
}

const ProgressCard = React.memo(
  ({
    entry,
    index,
    expandedCardKey,
    editData,
    savingProgress,
    deletingProgress,
    toggleExpandCard,
    handleEditChange,
    handleSaveEdit,
    handleDelete,
  }: ProgressCardProps) => {
    const baseId = useId();
    const dateId = `${baseId}-date`;
    const fieldId = (name: string) => `${baseId}-${name}`;
    const cardKey = entry._id;
    const isExpanded = expandedCardKey === cardKey;
    const edited = editData[cardKey] || {};
    const currentEntry = { ...entry, ...edited };
    const isSaving = savingProgress[cardKey] || false;
    const isDeleting = deletingProgress[cardKey] || false;

    return (
      <m.div
        layout
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.4, delay: index * 0.1 }}
      >
        <div className="bg-[#252525] border border-[#3A3A3A] rounded-lg p-2 sm:p-3 overflow-hidden">
          <button
            type="button"
            className="w-full text-left flex justify-between items-center cursor-pointer hover:bg-[#2D2D2D] transition-colors"
            onClick={() => toggleExpandCard(cardKey)}
            aria-expanded={isExpanded}
          >
            <span className="flex-1 truncate">
              <span className="block text-base text-[#E0E0E0]">{currentEntry.exerciseName}</span>
              <span className="block text-xs sm:text-sm text-[#B0B0B0]">
                {new Date(currentEntry.date).toLocaleDateString()}
              </span>
            </span>
            <span className="text-[#E0E0E0]">
              {isExpanded ? (
                <ChevronUpIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              ) : (
                <ChevronDownIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
              )}
            </span>
          </button>
          {isExpanded && (
            <m.div
              layout
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: "auto", opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              transition={{ duration: 0.3 }}
              className="mt-2 sm:mt-3 space-y-2 sm:space-y-3"
            >
              <div>
                <label htmlFor={dateId} className="block text-xs sm:text-sm text-[#E0E0E0]">
                  Fecha
                </label>
                <DatePicker
                  id={dateId}
                  selected={new Date(currentEntry.date)}
                  onChange={(date: Date | null) => {
                    if (date) handleEditChange(cardKey, "date", date);
                  }}
                  maxDate={new Date()}
                  className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                  dateFormat="yyyy-MM-dd"
                />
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
                    value={numberFieldValue(currentEntry.sets)}
                    onChange={(e) => handleEditChange(cardKey, "sets", e.target.value)}
                    className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                    min="0"
                  />
                </div>
                <div>
                  <label htmlFor={fieldId("reps")} className="block text-xs sm:text-sm text-[#E0E0E0]">
                    Reps
                  </label>
                  <Input
                    name="reps"
                    id={fieldId("reps")}
                    type="number"
                    value={numberFieldValue(currentEntry.reps)}
                    onChange={(e) => handleEditChange(cardKey, "reps", e.target.value)}
                    className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                    min="0"
                  />
                </div>
                <div>
                  <label htmlFor={fieldId("repsUnit")} className="block text-xs sm:text-sm text-[#E0E0E0]">
                    Unidad Reps
                  </label>
                  <select
                    name="repsUnit"
                    id={fieldId("repsUnit")}
                    value={currentEntry.repsUnit || "count"}
                    onChange={(e) => handleEditChange(cardKey, "repsUnit", e.target.value)}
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
                    value={numberFieldValue(currentEntry.weight)}
                    onChange={(e) => handleEditChange(cardKey, "weight", e.target.value)}
                    className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-8 sm:h-auto focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                    min="0"
                    step="0.1"
                  />
                </div>
                <div>
                  <label htmlFor={fieldId("weightUnit")} className="block text-xs sm:text-sm text-[#E0E0E0]">
                    Unidad Peso
                  </label>
                  <select
                    name="weightUnit"
                    id={fieldId("weightUnit")}
                    value={currentEntry.weightUnit || "kg"}
                    onChange={(e) => handleEditChange(cardKey, "weightUnit", e.target.value)}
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
                  value={currentEntry.notes || ""}
                  maxLength={TEXT_LIMITS.long}
                  onChange={(e) => handleEditChange(cardKey, "notes", e.target.value)}
                  className="w-full bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm h-16 resize-none focus:ring-2 focus:ring-[#E0E0E0] transition-all"
                />
              </div>
              <div className="flex gap-2">
                <Button
                  onClick={() => handleSaveEdit(cardKey)}
                  disabled={isSaving || isDeleting}
                  className="flex-1 bg-[#2D2D2D] border border-[#3A3A3A] text-[#E0E0E0] hover:bg-[#3A3A3A] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm min-h-10 sm:min-h-12 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  aria-label={`Guardar cambios de ${currentEntry.exerciseName}`}
                >
                  {isSaving ? (
                    <Loader />
                  ) : (
                    <>
                      <CheckIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Guardar
                    </>
                  )}
                </Button>
                <Button
                  onClick={() => handleDelete(cardKey)}
                  disabled={isSaving || isDeleting}
                  className="flex-1 border border-[#3A3A3A] bg-[#EF5350] text-[#E0E0E0] hover:bg-[#D32F2F] rounded-lg p-1.5 sm:p-2 text-xs sm:text-sm min-h-10 sm:min-h-12 disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                  aria-label={`Eliminar registro de ${currentEntry.exerciseName}`}
                >
                  {isDeleting ? (
                    <Loader />
                  ) : (
                    <>
                      <TrashIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4" /> Eliminar
                    </>
                  )}
                </Button>
              </div>
            </m.div>
          )}
        </div>
      </m.div>
    );
  },
  (prev, next) =>
    prev.entry._id === next.entry._id &&
    prev.expandedCardKey === next.expandedCardKey &&
    prev.editData[next.entry._id] === next.editData[next.entry._id] &&
    prev.savingProgress[next.entry._id] === next.savingProgress[next.entry._id] &&
    prev.deletingProgress[next.entry._id] === next.deletingProgress[next.entry._id]
);

export default ProgressCard;
