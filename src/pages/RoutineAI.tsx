import { useState } from "react";
import { useLocation } from "react-router-dom";
import RoutineAIImportSection from "../components/routine/RoutineAIImportSection";
import Button from "../components/Button";
import Card from "../components/Card";
import RoutineAIWizard from "../components/routine/RoutineAIWizard";
import RoutineAIDraftSummary from "../components/routine/RoutineAIDraftSummary";
import GenerationProgress from "../components/routine/GenerationProgress";
import { IMPORT_MESSAGES } from "../components/routine/generationMessages";
import RoutineAIDraftEditor from "../components/routine/RoutineAIDraftEditor";
import RoutineAICreateModeTabs, { type RoutineAICreateMode } from "../components/routine/RoutineAICreateModeTabs";
import Toast from "../components/Toast";
import { FuturisticLoader } from "../components/Loader";
import FreemiumGateModal from "../components/FreemiumGateModal";
import WebAdBanner from "../components/ads/WebAdBanner";
import { isWebPlatform } from "../utils/platform";
import { useRoutineAiForm, type RoutineAiPrefill } from "../hooks/useRoutineAiForm";
import { useRoutineAiDraft } from "../hooks/useRoutineAiDraft";

const LEVELS = ["principiante", "intermedio", "avanzado"];

/** Solo acepta del estado de navegación los campos y valores que conoce el formulario. */
function prefillFrom(state: unknown): RoutineAiPrefill | undefined {
  const raw = (state as { prefill?: Record<string, unknown> } | null)?.prefill;
  if (!raw || typeof raw !== "object") return undefined;
  const prefill: RoutineAiPrefill = {};
  if (typeof raw.level === "string" && LEVELS.includes(raw.level)) {
    prefill.level = raw.level as RoutineAiPrefill["level"];
  }
  if (typeof raw.notes === "string") prefill.notes = raw.notes.slice(0, 1000);
  return prefill;
}

export default function RoutineAI() {
  const location = useLocation();
  const [createMode, setCreateMode] = useState<RoutineAICreateMode>("generate");
  // Tras generar se ve un resumen; el editor completo solo si el usuario lo pide.
  const [editingDraft, setEditingDraft] = useState(false);
  const { formData, handleChange, resetForm } = useRoutineAiForm(prefillFrom(location.state));
  const {
    currentRoutine,
    setCurrentRoutine,
    isGenerating,
    loadingState,
    toast,
    setToast,
    freemiumFeature,
    setFreemiumFeature,
    handleGenerate,
    handleImport,
    handleSaveRoutine,
    discardDraft,
  } = useRoutineAiDraft(formData);

  const handleReset = () => {
    resetForm();
    discardDraft();
    setEditingDraft(false);
  };

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div>
        <link rel="icon" href="/favicon.ico" />
        <title>Generar Rutina - Tu Aplicación</title>
      </div>

      <h1 className="text-xl font-bold text-[#34C759] mb-4 max-w-lg mx-auto">Crear rutina con IA</h1>

      {isGenerating ? (
        <div className="max-w-lg mx-auto space-y-4">
          <RoutineAICreateModeTabs mode={createMode} onChange={setCreateMode} disabled={loadingState.generating} />

          <Card className="bg-[#252525] border-2 border-[#4A4A4A] p-4 sm:p-5 rounded-xl shadow-md">
            {/* Las dos vistas siguen montadas: cambiar de pestaña no pierde respuestas ni el archivo elegido. */}
            <div id="onboarding-ai-form" hidden={createMode !== "generate"}>
              <RoutineAIWizard
                formData={formData}
                onChange={handleChange}
                onGenerate={handleGenerate}
                generating={loadingState.generating && createMode === "generate"}
              />
            </div>
            <div hidden={createMode !== "import"}>
              <RoutineAIImportSection disabled={loadingState.generating} onImport={handleImport} />
              {loadingState.generating && createMode === "import" && <GenerationProgress messages={IMPORT_MESSAGES} />}
            </div>
          </Card>
        </div>
      ) : (
        currentRoutine && (
          <div className="max-w-lg mx-auto pb-52">
            {editingDraft ? (
              <RoutineAIDraftEditor routine={currentRoutine} onChange={setCurrentRoutine} />
            ) : (
              <RoutineAIDraftSummary routine={currentRoutine} />
            )}

            <div className="fixed bottom-0 left-0 right-0 z-20 px-4 pt-3 pb-[max(1rem,env(safe-area-inset-bottom))] bg-[#1A1A1A]/95 border-t border-[#3C3C3C] backdrop-blur-sm">
              <div className="max-w-lg mx-auto flex flex-col gap-2">
                <Button
                  id="onboarding-ai-save"
                  onClick={handleSaveRoutine}
                  disabled={loadingState.saving || !currentRoutine.name.trim()}
                  className="w-full min-h-14 text-base font-semibold bg-[#34C759] text-black rounded-xl hover:bg-[#2ca44e] border border-[#34C759] shadow-md disabled:opacity-50 touch-manipulation"
                >
                  {loadingState.saving ? (
                    <>
                      <FuturisticLoader />
                      Guardando...
                    </>
                  ) : (
                    "Guardar y empezar"
                  )}
                </Button>
                <Button
                  variant="outline"
                  onClick={() => setEditingDraft((open) => !open)}
                  aria-expanded={editingDraft}
                  disabled={loadingState.saving}
                  className="w-full min-h-12 text-sm rounded-xl"
                >
                  Editar detalles
                </Button>
                <Button
                  variant="outlineDanger"
                  onClick={handleReset}
                  disabled={loadingState.saving}
                  className="w-full min-h-12 text-sm rounded-xl"
                >
                  Descartar y crear otra
                </Button>
              </div>
            </div>
          </div>
        )
      )}

      {toast && <Toast message={toast.message} type={toast.type} onClose={() => setToast(null)} />}
      {freemiumFeature && <FreemiumGateModal feature={freemiumFeature} onClose={() => setFreemiumFeature(null)} />}
      {isWebPlatform() && <WebAdBanner />}
    </div>
  );
}
