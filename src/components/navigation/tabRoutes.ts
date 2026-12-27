export type AppTab = "routine" | "progress" | "more";

/** Pantallas que se abren desde «Más»: mientras se ven, la pestaña «Más» sigue marcada. */
const MORE_PREFIXES = ["/mas", "/profile", "/tu-opinion", "/my-coach", "/become-coach", "/coach", "/admin"];

const matches = (pathname: string, prefix: string) => pathname === prefix || pathname.startsWith(`${prefix}/`);

/** Pestaña que corresponde a la pantalla, o null si ninguna. */
export function activeTab(pathname: string): AppTab | null {
  if (matches(pathname, "/routine") || matches(pathname, "/home")) return "routine";
  if (matches(pathname, "/progress")) return "progress";
  if (MORE_PREFIXES.some((prefix) => matches(pathname, prefix))) return "more";
  return null;
}

/** Crear o editar una rutina tiene sus propios botones fijos abajo: ahí las pestañas estorbarían. */
const FLOW_PREFIXES = ["/routine-AI", "/routine-form", "/routine-edit"];

export function showTabBar(pathname: string): boolean {
  return !FLOW_PREFIXES.some((prefix) => matches(pathname, prefix));
}

/** Nombre de la pantalla en el encabezado, para saber dónde se está (en el móvil ya no hay menú que lo diga). */
const TITLES: Array<[string, string]> = [
  ["/routine-AI", "Rutina con IA"],
  ["/routine-form", "Nueva rutina"],
  ["/routine-edit", "Editar rutina"],
  ["/routine", "Mi rutina"],
  ["/home", "Mi rutina"],
  ["/progress", "Progreso"],
  ["/mas", "Más"],
  ["/profile/edit", "Editar perfil"],
  ["/tu-opinion", "Tu opinión"],
  ["/my-coach", "Mi coach"],
  ["/become-coach", "Ser coach"],
  ["/coach", "Mis clientes"],
  ["/admin", "Admin"],
];

export function screenTitle(pathname: string): string {
  const found = TITLES.find(([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`));
  return found ? found[1] : "MyVoice";
}
