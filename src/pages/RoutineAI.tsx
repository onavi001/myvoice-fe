import { useState } from "react";
import { useSelector } from "react-redux";
import { RootState } from "../store";
import RoutineAIImportSection from "../components/routine/RoutineAIImportSection";
import Button from "../components/Button";
import Card from "../components/Card";
import RoutineAIFormFields from "../components/routine/RoutineAIFormFields";
import RoutineAIDraftEditor from "../components/routine/RoutineAIDraftEditor";
import RoutineAICreateModeTabs, { type RoutineAICreateMode } from "../components/routine/RoutineAICreateModeTabs";
import Toast from "../components/Toast";
import { FuturisticLoader } from "../components/Loader";
import FreemiumGateModal from "../components/FreemiumGateModal";
import WebAdBanner from "../components/ads/WebAdBanner";
import { isWebPlatform } from "../services/ads/admobConfig";
import { useRoutineAiForm } from "../hooks/useRoutineAiForm";
import { useRoutineAiDraft } from "../hooks/useRoutineAiDraft";

export default function RoutineAI() {
  const { loading } = useSelector((state: RootState) => state.routine);
  const [createMode, setCreateMode] = useState<RoutineAICreateMode>("generate");
  const { formData, handleChange, resetForm } = useRoutineAiForm();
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
  };

  if (loading) {
    return <FuturisticLoader />;
  }

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white px-4 pt-4 pb-[max(2rem,env(safe-area-inset-bottom))]">
      <div>
        <link rel="icon" href="/favicon.ico" />
        <title>Generar Rutina - Tu Aplicación</title>
      </div>

      <h1 className="text-xl font-bold text-[#34C759] mb-4 max-w-lg mx-auto">Crear rutina con IA</h1>

      {isGenerating ? (
        <div className="max-w-lg mx-auto space-y-4">
          <RoutineAICreateModeTabs mode={createMode} onChange={setCreateMode} />

          <Card className="bg-[#252525] border-2 border-[#4A4A4A] p-4 sm:p-5 rounded-xl shadow-md">
            {createMode === "generate" ? (
              <>
                <div id="onboarding-ai-form">
                  <RoutineAIFormFields formData={formData} onChange={handleChange} />
                </div>
                <Button
                  id="onboarding-ai-generate"
                  onClick={handleGenerate}
                  disabled={loadingState.generating}
                  className="w-full mt-6 min-h-14 text-base font-semibold bg-[#34C759] text-black rounded-xl hover:bg-[#2ca44e] border border-[#34C759] shadow-md disabled:opacity-50 touch-manipulation"
                >
                  {loadingState.generating ? (
                    <>
                      <FuturisticLoader />
                      Generando...
                    </>
                  ) : (
                    "Generar Rutina"
                  )}
                </Button>
              </>
            ) : (
              <RoutineAIImportSection disabled={loadingState.generating} onImport={handleImport} />
            )}
            {loadingState.generating && createMode === "import" && (
              <p className="mt-4 text-center text-sm text-[#9ED7A7] flex items-center justify-center gap-2">
                <FuturisticLoader />
                Analizando archivos con IA...
              </p>
            )}
          </Card>
        </div>
      ) : (
        currentRoutine && (
          <div className="max-w-lg mx-auto pb-36">
            <RoutineAIDraftEditor routine={currentRoutine} onChange={setCurrentRoutine} />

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
                    "Guardar rutina"
                  )}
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
