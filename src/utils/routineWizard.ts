import type { RoutineAIFormData } from "../components/routine/RoutineAIFormFields";
import { ROUTINE_TEMPLATES, type RoutineTemplate } from "../data/routineTemplates";

export type WizardOption<T extends string> = { value: T; label: string; description: string };

/** Etiquetas en lenguaje sencillo; el valor es el que espera el servidor. */
export const GOAL_OPTIONS: WizardOption<RoutineAIFormData["goal"]>[] = [
  { value: "hipertrofia", label: "Ganar músculo", description: "Aumentar masa muscular y verte más tonificado." },
  { value: "fuerza", label: "Ponerme más fuerte", description: "Levantar más peso con menos repeticiones." },
  {
    value: "resistencia",
    label: "Mejorar condición física",
    description: "Aguantar más, sentirte con energía y quemar grasa.",
  },
];

export const LEVEL_OPTIONS: WizardOption<RoutineAIFormData["level"]>[] = [
  { value: "principiante", label: "Estoy empezando", description: "Nunca entrené o hace mucho que no lo hago." },
  { value: "intermedio", label: "Ya entreno", description: "Entreno con cierta regularidad desde hace meses." },
  { value: "avanzado", label: "Tengo mucha experiencia", description: "Llevo años entrenando y domino la técnica." },
];

export const EQUIPMENT_OPTIONS: WizardOption<RoutineAIFormData["equipment"]>[] = [
  { value: "gym", label: "Gimnasio", description: "Máquinas, barras y mancuernas." },
  { value: "casa", label: "Casa sin equipo", description: "Solo con tu peso corporal." },
  { value: "pesas", label: "Casa con pesas", description: "Mancuernas, bandas o algo de equipo." },
];

export const FOCUS_OPTIONS: WizardOption<RoutineAIFormData["focus"]>[] = [
  { value: "equilibrado", label: "Equilibrado", description: "Todo el cuerpo por igual." },
  { value: "pierna_gluteo", label: "Pierna y glúteo", description: "Más trabajo de piernas y glúteos." },
  { value: "tren_superior", label: "Tren superior", description: "Más pecho, espalda, hombros y brazos." },
];

export const DAY_OPTIONS = [1, 2, 3, 4, 5, 6, 7];

export const RECOMMENDED_DAYS = 3;

/** Nombre automático, p. ej. "Ganar músculo · 3 días". */
export function autoRoutineName(goal: RoutineAIFormData["goal"], days: number): string {
  const goalLabel = GOAL_OPTIONS.find((option) => option.value === goal)?.label ?? "Mi rutina";
  return `${goalLabel} · ${days} ${days === 1 ? "día" : "días"}`;
}

/** El nombre que escribió el usuario o, si lo dejó vacío, el automático. */
export function routineNameFor(formData: Pick<RoutineAIFormData, "name" | "goal" | "days">): string {
  return formData.name.trim() || autoRoutineName(formData.goal, formData.days);
}

const templateById = (id: string): RoutineTemplate | null =>
  ROUTINE_TEMPLATES.find((template) => template.id === id) ?? null;

/**
 * Plantilla lista al instante para estas respuestas. Las plantillas usan equipo de gimnasio:
 * en casa no se sugiere ninguna. A quien empieza tampoco: el servidor le arma el plan de inicio al instante.
 */
export function suggestTemplate(
  answers: Pick<RoutineAIFormData, "equipment" | "level" | "days">
): RoutineTemplate | null {
  if (answers.equipment !== "gym" || answers.level === "principiante") return null;
  if (answers.days >= 4) return templateById("upper-lower");
  if (answers.days === 3) return templateById("ppl-3");
  return templateById("full-body-3");
}
