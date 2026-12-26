import { useEffect, useId, useRef, useState } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";
import Button from "../Button";
import RoutineAIFormFields, { type RoutineAIFormData } from "./RoutineAIFormFields";
import GenerationProgress from "./GenerationProgress";
import { GENERATE_MESSAGES } from "./generationMessages";
import { useApplyRoutineTemplate } from "../../hooks/useApplyRoutineTemplate";
import {
  DAY_OPTIONS,
  EQUIPMENT_OPTIONS,
  FOCUS_OPTIONS,
  GOAL_OPTIONS,
  LEVEL_OPTIONS,
  RECOMMENDED_DAYS,
  suggestTemplate,
  type WizardOption,
} from "../../utils/routineWizard";

type ChoiceField = "goal" | "level" | "equipment" | "focus";

type ChoiceStep = {
  field: ChoiceField;
  question: string;
  options: WizardOption<string>[];
};

const CHOICE_STEPS: ChoiceStep[] = [
  { field: "goal", question: "¿Qué quieres lograr?", options: GOAL_OPTIONS },
  { field: "level", question: "¿Cuánta experiencia tienes entrenando?", options: LEVEL_OPTIONS },
  { field: "equipment", question: "¿Dónde vas a entrenar?", options: EQUIPMENT_OPTIONS },
];

/** Solo a quien empieza: el plan de inicio reparte el trabajo según lo que quiera priorizar. */
const FOCUS_STEP: ChoiceStep = { field: "focus", question: "¿Qué quieres priorizar?", options: FOCUS_OPTIONS };

const choiceStepsFor = (level: RoutineAIFormData["level"]): ChoiceStep[] =>
  level === "principiante" ? [...CHOICE_STEPS, FOCUS_STEP] : CHOICE_STEPS;

function OptionButton({
  option,
  selected,
  onSelect,
}: {
  option: WizardOption<string>;
  selected: boolean;
  onSelect: () => void;
}) {
  const descriptionId = useId();
  return (
    <button
      type="button"
      onClick={onSelect}
      aria-pressed={selected}
      aria-label={option.label}
      aria-describedby={descriptionId}
      className={`w-full min-h-16 rounded-xl border px-4 py-3 text-left transition-colors touch-manipulation ${
        selected
          ? "bg-[#34C759]/15 border-[#34C759] text-white"
          : "bg-[#2D2D2D] border-[#4A4A4A] text-[#E0E0E0] active:bg-[#383838]"
      }`}
    >
      <span className="block text-base font-semibold">{option.label}</span>
      <span id={descriptionId} className="block text-xs text-[#AAA] mt-0.5">
        {option.description}
      </span>
    </button>
  );
}

type Props = {
  formData: RoutineAIFormData;
  onChange: (field: keyof RoutineAIFormData, value: string | number) => void;
  onGenerate: () => void;
  generating: boolean;
  /** Las plantillas se guardan al instante en la cuenta: sin sesión no se ofrecen. */
  allowTemplates?: boolean;
};

/** Crear rutina con IA en pocas preguntas de un toque; lo demás queda en "Opciones avanzadas". */
export default function RoutineAIWizard({ formData, onChange, onGenerate, generating, allowTemplates = true }: Props) {
  const [step, setStep] = useState(0);
  const [showAdvanced, setShowAdvanced] = useState(false);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const previousStep = useRef(step);
  const advancedId = useId();
  const { applyTemplate, loadingId, error: templateError } = useApplyRoutineTemplate();

  // Al cambiar de pregunta, el foco va al título para que los lectores de pantalla la anuncien.
  useEffect(() => {
    if (previousStep.current === step) return;
    previousStep.current = step;
    headingRef.current?.focus();
  }, [step]);

  if (generating) {
    return <GenerationProgress messages={GENERATE_MESSAGES} />;
  }

  const choiceSteps = choiceStepsFor(formData.level);
  const totalSteps = choiceSteps.length + 1;
  const choiceStep = choiceSteps[step];
  const template = choiceStep || !allowTemplates ? null : suggestTemplate(formData);
  const busy = loadingId !== null;

  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#34C759]">
          Paso {step + 1} de {totalSteps}
        </p>
        <div className="flex gap-1.5" aria-hidden>
          {Array.from({ length: totalSteps }, (_, i) => (
            <span key={i} className={`h-1.5 flex-1 rounded-full ${i <= step ? "bg-[#34C759]" : "bg-[#3C3C3C]"}`} />
          ))}
        </div>
        <h2 ref={headingRef} tabIndex={-1} className="text-xl font-bold text-white outline-none">
          {choiceStep ? choiceStep.question : "¿Cuántos días a la semana puedes entrenar?"}
        </h2>
      </div>

      {choiceStep ? (
        <div className="space-y-2.5" role="group" aria-label={choiceStep.question}>
          {choiceStep.options.map((option) => (
            <OptionButton
              key={option.value}
              option={option}
              selected={formData[choiceStep.field] === option.value}
              onSelect={() => {
                onChange(choiceStep.field, option.value);
                setStep(step + 1);
              }}
            />
          ))}
        </div>
      ) : (
        <>
          <div className="space-y-2">
            <div className="grid grid-cols-7 gap-2" role="group" aria-label="Días por semana">
              {DAY_OPTIONS.map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => onChange("days", days)}
                  aria-pressed={formData.days === days}
                  className={`min-h-12 rounded-xl text-base font-semibold border transition-colors touch-manipulation ${
                    formData.days === days
                      ? "bg-[#34C759] text-black border-[#34C759]"
                      : "bg-[#2D2D2D] text-[#E0E0E0] border-[#4A4A4A] active:bg-[#383838]"
                  }`}
                >
                  {days}
                </button>
              ))}
            </div>
            <p className="text-xs text-[#888]">
              Para empezar recomendamos {RECOMMENDED_DAYS} días con descanso entre ellos.
            </p>
          </div>

          <Button
            id="onboarding-ai-generate"
            onClick={onGenerate}
            disabled={busy}
            className="w-full min-h-14 text-base font-semibold bg-[#34C759] text-black rounded-xl hover:bg-[#2ca44e] border border-[#34C759] shadow-md disabled:opacity-50 touch-manipulation"
          >
            Generar mi rutina
          </Button>

          {template && (
            <div className="rounded-xl border border-[#42A5F5]/40 bg-[#42A5F5]/10 p-4 space-y-2">
              <p className="text-sm font-semibold text-[#90CAF9]">¿Prefieres no esperar?</p>
              <p className="text-sm text-[#D1D1D1]">
                La plantilla «{template.name}» encaja con tus respuestas y está lista al instante.
              </p>
              <Button
                onClick={() => void applyTemplate(template)}
                disabled={busy}
                aria-label={`Usar plantilla ${template.name}`}
                variant="outline"
                className="w-full min-h-11 rounded-xl text-sm"
              >
                {loadingId === template.id ? "Creando…" : "Usar esta plantilla"}
              </Button>
              {templateError && (
                <p role="alert" className="text-sm text-[#FF8A80]">
                  {templateError}
                </p>
              )}
            </div>
          )}

          <div>
            <button
              type="button"
              onClick={() => setShowAdvanced((open) => !open)}
              aria-expanded={showAdvanced}
              aria-controls={advancedId}
              className="flex w-full items-center justify-between rounded-xl px-1 py-2 text-sm font-medium text-[#BDBDBD] hover:text-white"
            >
              Opciones avanzadas
              <ChevronDownIcon
                className={`h-4 w-4 transition-transform ${showAdvanced ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>
            {showAdvanced && (
              <div id={advancedId} className="pt-3">
                <p className="text-xs text-[#888] mb-4">
                  Opcional: con tu altura, peso y tiempo por sesión ajustamos mejor tu rutina.
                </p>
                <RoutineAIFormFields formData={formData} onChange={onChange} />
              </div>
            )}
          </div>
        </>
      )}

      {step > 0 && (
        <button
          type="button"
          onClick={() => setStep(step - 1)}
          disabled={busy}
          className="text-sm text-[#9E9E9E] hover:text-white py-2"
        >
          Atrás
        </button>
      )}
    </div>
  );
}
