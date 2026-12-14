import { useEffect, useRef } from "react";

type EscapeHandler = { current: () => void };

// Diálogos abiertos, del más antiguo al más reciente. Escape solo cierra el último: si el modo entrenamiento tiene
// encima el diálogo de músculos, Escape cierra el diálogo y deja el modo entrenamiento abierto.
const openHandlers: EscapeHandler[] = [];

function handleKeyDown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  openHandlers[openHandlers.length - 1]?.current();
}

/**
 * Llama a `onEscape` al pulsar Escape mientras `active` sea true (para cerrar diálogos). Si hay varios activos, solo
 * responde el que se activó el último. Un diálogo hijo que se monta a la vez que su padre se activa antes que él, así
 * que los diálogos anidados deben abrirse después del que los contiene (lo normal: se abren con un botón).
 */
export function useEscapeKey(onEscape: () => void, active = true) {
  const handlerRef = useRef<EscapeHandler>({ current: onEscape });
  useEffect(() => {
    handlerRef.current.current = onEscape;
  });

  useEffect(() => {
    if (!active) return;
    const handler = handlerRef.current;
    openHandlers.push(handler);
    if (openHandlers.length === 1) document.addEventListener("keydown", handleKeyDown);
    return () => {
      const index = openHandlers.lastIndexOf(handler);
      if (index !== -1) openHandlers.splice(index, 1);
      if (openHandlers.length === 0) document.removeEventListener("keydown", handleKeyDown);
    };
  }, [active]);
}
