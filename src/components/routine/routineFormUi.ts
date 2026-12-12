/** Clases compartidas para acciones en crear/editar rutina (móvil más compacto). */
export const ROUTINE_ACTION_BTN =
  "w-full rounded-lg py-2 px-3 text-xs sm:text-sm font-semibold shadow-md transition-colors min-h-10 sm:min-h-11 touch-manipulation";

export const ROUTINE_ACTION_ROW = "grid grid-cols-2 gap-2 sm:flex sm:flex-row sm:gap-3";

export const ROUTINE_FORM_FOOTER =
  "sticky bottom-0 z-20 mt-4 -mx-3 border-t border-[#3A3A3A] bg-[#1A1A1A]/95 px-3 py-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] backdrop-blur sm:static sm:mx-0 sm:mt-6 sm:border-t-0 sm:bg-transparent sm:px-0 sm:py-0";

export const ROUTINE_FORM_FOOTER_INNER = "max-w-3xl mx-auto grid grid-cols-2 gap-2 sm:gap-3";

/** Colores para distinguir circuitos dentro de un día (borde sólido + tinte de fondo). */
export const CIRCUIT_COLORS = ["#4CAF50", "#AB47BC", "#42A5F5", "#FFCA28", "#EF5350"];

/** Estilo inline: Tailwind no puede generar clases armadas en runtime como `bg-[${color}]`. */
export function circuitCardStyle(circuitIndex: number) {
  const color = CIRCUIT_COLORS[circuitIndex % CIRCUIT_COLORS.length];
  return { borderColor: color, backgroundColor: `${color}1F` };
}
