import { useEffect, useState } from "react";

/** Tiempo característico de la barra: a los ~20 s va por la mitad y nunca llega al 100 % sola. */
const PROGRESS_TIME_CONSTANT_MS = 20_000;
const MESSAGE_INTERVAL_MS = 4_000;
const TICK_MS = 500;

type Props = {
  messages: string[];
};

/**
 * Avance aproximado mientras la IA responde: no conocemos el progreso real, así que la barra
 * se acerca poco a poco al final y los mensajes cuentan lo que está pasando.
 */
export default function GenerationProgress({ messages }: Props) {
  const [elapsedMs, setElapsedMs] = useState(0);

  useEffect(() => {
    const startedAt = Date.now();
    const timer = window.setInterval(() => setElapsedMs(Date.now() - startedAt), TICK_MS);
    return () => window.clearInterval(timer);
  }, []);

  const messageIndex = Math.min(messages.length - 1, Math.floor(elapsedMs / MESSAGE_INTERVAL_MS));
  const percent = Math.round(95 * (1 - Math.exp(-elapsedMs / PROGRESS_TIME_CONSTANT_MS)));

  return (
    <div role="status" aria-label="Generando tu rutina" className="py-6 space-y-4 text-center">
      <p className="text-base font-semibold text-[#E0E0E0]" aria-live="polite">
        {messages[messageIndex]}
      </p>
      <div className="h-2 w-full rounded-full bg-[#2D2D2D] overflow-hidden" aria-hidden>
        <div
          className="h-full rounded-full bg-[#34C759] transition-[width] duration-500 ease-out"
          style={{ width: `${Math.max(4, percent)}%` }}
        />
      </div>
      <p className="text-xs text-[#888]">Puede tardar hasta un minuto. No cierres esta pantalla.</p>
    </div>
  );
}
