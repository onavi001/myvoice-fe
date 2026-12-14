import { useEffect, useRef } from "react";

/** Llama a `onEscape` al pulsar Escape mientras `active` sea true (para cerrar diálogos). */
export function useEscapeKey(onEscape: () => void, active = true) {
  const onEscapeRef = useRef(onEscape);
  useEffect(() => {
    onEscapeRef.current = onEscape;
  });

  useEffect(() => {
    if (!active) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") onEscapeRef.current();
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => document.removeEventListener("keydown", handleKeyDown);
  }, [active]);
}
