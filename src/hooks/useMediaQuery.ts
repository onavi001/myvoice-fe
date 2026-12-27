import { useEffect, useState } from "react";

const matchesNow = (query: string) =>
  typeof window !== "undefined" && typeof window.matchMedia === "function" && window.matchMedia(query).matches;

/** Si la consulta de medios se cumple, y se actualiza al cambiar (girar el teléfono, redimensionar la ventana). */
export function useMediaQuery(query: string): boolean {
  const [matches, setMatches] = useState(() => matchesNow(query));
  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const list = window.matchMedia(query);
    const update = () => setMatches(list.matches);
    update();
    list.addEventListener("change", update);
    return () => list.removeEventListener("change", update);
  }, [query]);
  return matches;
}

/** Desde este ancho las pestañas van en el encabezado; por debajo, en una barra abajo. */
export const WIDE_SCREEN_QUERY = "(min-width: 640px)";
