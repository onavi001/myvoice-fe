import { useEffect, useLayoutEffect, useRef } from "react";

type EscapeHandler = { current: () => void };

// Diálogos abiertos, del más antiguo al más reciente. Escape solo cierra el último: si el modo entrenamiento tiene
// encima el diálogo de músculos, Escape cierra el diálogo y deja el modo entrenamiento abierto.
const openHandlers: EscapeHandler[] = [];

/** Cierra el diálogo abierto más reciente, como Escape. Devuelve false si no había ninguno. */
export function closeTopDialog(): boolean {
  const top = openHandlers[openHandlers.length - 1];
  if (!top) return false;
  top.current();
  return true;
}

function handleKeyDown(event: KeyboardEvent) {
  if (event.key !== "Escape") return;
  closeTopDialog();
}

/**
 * Llama a `onEscape` al pulsar Escape mientras `active` sea true (para cerrar diálogos). Si hay varios activos, solo
 * responde el que se activó el último. Un diálogo hijo que se monta a la vez que su padre se activa antes que él, así
 * que los diálogos anidados deben abrirse después del que los contiene (lo normal: se abren con un botón).
 */
export function useEscapeKey(onEscape: () => void, active = true) {
  const handlerRef = useRef<EscapeHandler>({ current: onEscape });
  // En la fase de layout, no en un efecto normal: si Escape llega justo después de un render (antes de los efectos
  // pasivos), debe usar el manejador nuevo, no uno que aún cree que el diálogo está ocupado.
  useLayoutEffect(() => {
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
