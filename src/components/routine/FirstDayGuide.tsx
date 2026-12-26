import { useId, useState } from "react";
import { ChevronDownIcon } from "@heroicons/react/24/outline";

/** Lo que más frena a quien empieza no es la rutina: es no saber qué hacer al llegar ni cuánto peso usar. */
const TIPS = [
  "Calienta 5 minutos: camina o pedalea suave, y haz una serie ligera del primer ejercicio.",
  "Elige un peso con el que te sobren 2 o 3 repeticiones. Hoy es para aprender la técnica, no para acabar agotado.",
  "Cada ejercicio trae una clave de técnica; Happy te la dice en voz alta en el modo entrenamiento.",
  "Si no sabes usar una máquina, pregunta en el gimnasio: a todos nos pasó la primera vez.",
  "Descansa lo que marca la app entre series; el temporizador te avisa cuándo seguir.",
  "Si sientes dolor agudo (no cansancio), para y cambia ese ejercicio por otro.",
  "Marca cada ejercicio al terminarlo: así la app sabe cuándo sugerirte subir.",
];

/** Guía de un minuto para el primer entreno, plegada para no estorbar a quien ya sabe. */
export default function FirstDayGuide() {
  const [open, setOpen] = useState(false);
  const listId = useId();
  const titleId = useId();
  return (
    <div className="mt-3">
      <button
        type="button"
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-controls={listId}
        className="flex w-full items-center justify-between gap-2 rounded-lg px-1 py-2 text-left text-sm font-medium text-[#9ED7A7] touch-manipulation"
      >
        ¿Primera vez entrenando? Lee esto (1 min)
        <ChevronDownIcon className={`h-4 w-4 shrink-0 transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
      </button>
      {open && (
        <div id={listId} className="rounded-xl border border-[#34C759]/30 bg-[#1A1A1A] p-3">
          <p id={titleId} className="mb-2 text-sm font-semibold text-white">
            Tu primer día
          </p>
          <ul aria-labelledby={titleId} className="list-disc space-y-1.5 pl-5 text-sm text-[#D1D1D1]">
            {TIPS.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
