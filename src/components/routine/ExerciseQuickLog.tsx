import type { ReactNode } from "react";
import Input from "../Input";
import Textarea from "../Textarea";
import Button from "../Button";
import Loader from "../Loader";
import type { ExerciseEditData } from "../../hooks/useExerciseActions";
import { numberFieldValue } from "../../utils/exerciseFields";
import { TEXT_LIMITS } from "../../utils/textLimits";

type Props = {
  fieldId: (name: string) => string;
  weight: number | string | undefined;
  weightUnit: string | undefined;
  notes: string | undefined;
  /** Sugerencia de progresión ya montada. */
  hint: ReactNode;
  onChange: (field: keyof ExerciseEditData, value: string) => void;
  onSave: () => void;
  canSave: boolean;
  isSaving: boolean;
  saveError: string | null;
};

/** Cuerpo de la tarjeta en la vista simple: solo anotar el peso y las notas del ejercicio. */
export default function ExerciseQuickLog({
  fieldId,
  weight,
  weightUnit,
  notes,
  hint,
  onChange,
  onSave,
  canSave,
  isSaving,
  saveError,
}: Props) {
  return (
    <div className="p-3 bg-[#333] text-sm space-y-3">
      {hint}
      <div className="grid grid-cols-2 gap-2">
        <div>
          <label htmlFor={fieldId("weight")} className="text-[#B0B0B0] text-xs block mb-1">
            Peso
          </label>
          <Input
            name="weight"
            id={fieldId("weight")}
            type="number"
            inputMode="decimal"
            value={numberFieldValue(weight)}
            onChange={(e) => onChange("weight", e.target.value)}
          />
        </div>
        <div>
          <label htmlFor={fieldId("weightUnit")} className="text-[#B0B0B0] text-xs block mb-1">
            Unidad peso
          </label>
          <select
            name="weightUnit"
            id={fieldId("weightUnit")}
            value={weightUnit || "kg"}
            onChange={(e) => onChange("weightUnit", e.target.value)}
            className="w-full min-h-11 bg-[#2D2D2D] border border-[#4A4A4A] text-white p-2 rounded-xl text-sm"
          >
            <option value="kg">Kilos (kg)</option>
            <option value="lb">Libras (lb)</option>
          </select>
        </div>
      </div>
      <div>
        <label htmlFor={fieldId("notes")} className="text-[#B0B0B0] text-xs block mb-1">
          Notas
        </label>
        <Textarea
          name="notes"
          maxLength={TEXT_LIMITS.long}
          id={fieldId("notes")}
          value={notes ?? ""}
          onChange={(e) => onChange("notes", e.target.value)}
          placeholder="Cómo te fue, qué ajustar la próxima vez…"
          className="min-h-[3.5rem] resize-y text-base"
        />
      </div>
      {saveError && (
        <p role="alert" className="text-xs text-[#FF8A80]">
          {saveError}
        </p>
      )}
      <Button
        onClick={onSave}
        className="w-full min-h-11 rounded-xl disabled:opacity-50"
        disabled={!canSave || isSaving}
      >
        {isSaving ? (
          <>
            <Loader />
            Guardar
          </>
        ) : (
          "Guardar"
        )}
      </Button>
    </div>
  );
}
