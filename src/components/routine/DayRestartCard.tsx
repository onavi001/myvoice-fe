import { useState } from "react";
import { useDispatch } from "react-redux";
import type { AppDispatch } from "../../store";
import { resetDayProgress } from "../../store/routineSlice";
import Button from "../Button";

type Props = {
  routineId: string;
  dayId: string;
};

/**
 * Vista simple con el día terminado: los ejercicios siguen marcados hasta reiniciarlos y el reinicio está en el
 * resumen de progreso (solo en la vista completa). Sin esto no había cómo volver a entrenar el día.
 */
export default function DayRestartCard({ routineId, dayId }: Props) {
  const dispatch = useDispatch<AppDispatch>();
  const [busy, setBusy] = useState(false);

  const handleRestart = async () => {
    setBusy(true);
    try {
      await dispatch(resetDayProgress({ routineId, dayId })).unwrap();
    } catch {
      // El motivo lo muestra la página (error de rutinas); el día sigue marcado.
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="mb-4 rounded-xl border border-[#34C759]/40 bg-[#1a2e1f] p-4 text-center space-y-2">
      <p className="text-base font-semibold text-[#34C759]">¡Día completado!</p>
      <p className="text-sm text-[#B0B0B0]">Cuando vuelvas a entrenar este día, empieza de nuevo para marcarlo.</p>
      <Button
        variant="outline"
        onClick={() => void handleRestart()}
        disabled={busy}
        className="w-full min-h-11 rounded-xl text-sm"
      >
        {busy ? "Reiniciando..." : "Empezar de nuevo este día"}
      </Button>
    </section>
  );
}
