import type { ReactNode } from "react";
import Input from "../Input";
import TrainingProfileFields from "../training/TrainingProfileFields";
import SessionPlanPreview from "./SessionPlanPreview";
import { TEXT_LIMITS } from "../../utils/textLimits";
import { autoRoutineName } from "../../utils/routineWizard";

export type BiologicalSex = "masculino" | "femenino";

export type RoutineAIFormData = {
  biologicalSex: BiologicalSex;
  heightCm: number;
  weightKg: number;
  sessionDurationMin: number;
  level: "principiante" | "intermedio" | "avanzado";
  goal: "fuerza" | "hipertrofia" | "resistencia";
  days: number;
  equipment: "gym" | "casa" | "pesas";
  /** Plan de inicio (principiantes): qué zona priorizar. */
  focus: "equilibrado" | "pierna_gluteo" | "tren_superior";
  name: string;
  notes: string;
};

const FIELD_CLASS =
  "w-full min-h-12 px-4 py-3 bg-[#2D2D2D] border border-[#4A4A4A] text-[#E0E0E0] placeholder-[#888] rounded-xl text-base focus:outline-none focus:ring-2 focus:ring-[#34C759] focus:ring-offset-2 focus:ring-offset-[#252525] transition-colors touch-manipulation";

const TEXTAREA_CLASS = `${FIELD_CLASS} min-h-[5.5rem] resize-y leading-relaxed`;

const LABEL_CLASS = "block text-[#E0E0E0] text-sm font-medium mb-2";

function FormField({
  label,
  htmlFor,
  hint,
  children,
}: {
  label: string;
  htmlFor?: string;
  hint?: string;
  children: ReactNode;
}) {
  return (
    <div className="space-y-2">
      <label htmlFor={htmlFor} className={LABEL_CLASS}>
        {label}
      </label>
      {children}
      {hint ? <p className="text-xs text-[#888] -mt-1">{hint}</p> : null}
    </div>
  );
}

type Props = {
  formData: RoutineAIFormData;
  onChange: (field: keyof RoutineAIFormData, value: string | number) => void;
};

/**
 * Opciones avanzadas del asistente: perfil físico, nombre y notas. Objetivo, nivel, equipo y días
 * se eligen en las preguntas del asistente.
 */
export default function RoutineAIFormFields({ formData, onChange }: Props) {
  return (
    <div className="space-y-5">
      <TrainingProfileFields
        value={{
          biologicalSex: formData.biologicalSex,
          heightCm: formData.heightCm,
          weightKg: formData.weightKg,
          sessionDurationMin: formData.sessionDurationMin,
        }}
        onChange={(field, value) => onChange(field, value)}
      />

      <FormField
        label="Nombre de la rutina"
        htmlFor="routine-ai-name"
        hint="Opcional: si lo dejas vacío usamos el nombre que aparece de ejemplo."
      >
        <Input
          name="name"
          maxLength={TEXT_LIMITS.aiName}
          id="routine-ai-name"
          type="text"
          value={formData.name}
          onChange={(e) => onChange("name", e.target.value)}
          placeholder={autoRoutineName(formData.goal, formData.days)}
          className={FIELD_CLASS}
          autoComplete="off"
        />
      </FormField>

      <FormField
        label="Notas para la IA"
        htmlFor="routine-ai-notes"
        hint="Opcional: lesiones, preferencias o ejercicios que quieras evitar."
      >
        <textarea
          id="routine-ai-notes"
          name="notes"
          maxLength={TEXT_LIMITS.aiNotes}
          value={formData.notes}
          onChange={(e) => onChange("notes", e.target.value)}
          placeholder="Ej: evitar press de hombro, priorizar pierna"
          rows={3}
          className={TEXTAREA_CLASS}
        />
      </FormField>

      <SessionPlanPreview formData={formData} />
    </div>
  );
}
