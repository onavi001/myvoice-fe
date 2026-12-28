import { useState } from "react";
import { useNavigate } from "react-router-dom";
import Button from "../Button";
import Card from "../Card";
import { m } from "framer-motion";
import RoutineTemplatesModal from "./RoutineTemplatesModal";
import HappyCoach from "../mascot/HappyCoach";

export default function RoutineEmpty() {
  const navigate = useNavigate();
  const [showTemplates, setShowTemplates] = useState(false);

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: { staggerChildren: 0.12, delayChildren: 0.05 },
    },
  };

  const itemVariants = {
    hidden: { opacity: 0, y: 12 },
    visible: { opacity: 1, y: 0, transition: { duration: 0.4, ease: "easeOut" as const } },
  };

  return (
    <div className="min-h-screen bg-[#1A1A1A] text-white flex flex-col p-4 sm:p-6 sm:justify-center">
      <m.div
        className="max-w-lg w-full mx-auto sm:max-w-xl"
        variants={containerVariants}
        initial="hidden"
        animate="visible"
      >
        <Card className="bg-[#252525] border-2 border-[#4A4A4A] p-4 sm:p-5 rounded-xl shadow-lg">
          <m.div variants={itemVariants} className="flex flex-col sm:flex-row items-center gap-3 sm:gap-4 mb-4 sm:mb-5">
            <div className="w-[min(100%,200px)] sm:w-36 shrink-0">
              <HappyCoach variant="idle" size="fluid" illustrationOnly animated />
            </div>
            <div className="flex-1 text-center sm:text-left min-w-0">
              <p className="text-xs font-semibold uppercase tracking-wide text-[#34C759]">Happy</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#34C759] mt-0.5 leading-tight">Tu Rutina</h2>
              <p className="text-sm text-[#D1D1D1] mt-2 leading-snug">
                Aún no tienes rutina. Creemos una y empezamos con el pie derecho.
              </p>
            </div>
          </m.div>

          <div className="space-y-2.5">
            <m.div variants={itemVariants}>
              <Button
                id="onboarding-empty-ai-cta"
                onClick={() => navigate("/routine-AI")}
                className="w-full bg-[#34C759] text-black hover:bg-[#2DAF47] rounded-xl py-3.5 px-4 text-base font-semibold border border-[#2DAF47]"
              >
                Crear mi rutina
              </Button>
              <p className="text-xs text-[#AAA] text-center mt-2">
                Responde unas preguntas rápidas y te armamos un plan.
              </p>
            </m.div>

            <m.div variants={itemVariants} className="flex flex-col items-center gap-1 pt-2">
              <p className="text-xs text-[#888]">¿Ya sabes lo que quieres?</p>
              <div className="flex flex-wrap justify-center gap-x-4">
                <button
                  type="button"
                  onClick={() => setShowTemplates(true)}
                  className="min-h-11 px-2 text-sm font-medium text-[#90CAF9] underline-offset-4 hover:underline"
                >
                  Usar una plantilla
                </button>
                <button
                  type="button"
                  onClick={() => navigate("/routine-form")}
                  className="min-h-11 px-2 text-sm font-medium text-[#90CAF9] underline-offset-4 hover:underline"
                >
                  Crear manualmente
                </button>
              </div>
            </m.div>

            <m.div variants={itemVariants}>
              <Button
                onClick={() => navigate("/home")}
                variant="outlineDanger"
                className="w-full min-h-11 rounded-xl py-3 px-4 text-base font-semibold"
              >
                Volver
              </Button>
            </m.div>
          </div>
        </Card>
      </m.div>
      {showTemplates && <RoutineTemplatesModal onClose={() => setShowTemplates(false)} />}
    </div>
  );
}
