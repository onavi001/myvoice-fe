export type UsageFeature = "aiGenerate" | "aiImport" | "aiRegenerateExercise" | "aiAdjustSession";

const LIMITS: Record<UsageFeature, number> = {
  aiGenerate: 5,
  aiImport: 3,
  aiRegenerateExercise: 15,
  aiAdjustSession: 10,
};

const PRO_KEY = "mv_pro_enabled";
/** El backend marca a los admins como ilimitados (ver GET /api/profile/ai-usage). */
const SERVER_UNLIMITED_KEY = "mv_ai_unlimited";

/** Código que devuelve el backend (429) al pasar el límite mensual. */
export const AI_QUOTA_EXCEEDED = "AI_QUOTA_EXCEEDED";

type UsageMonth = Partial<Record<UsageFeature, number>>;

function monthKey(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

function usageStorageKey(): string {
  return `mv_usage_${monthKey()}`;
}

function readUsage(): UsageMonth {
  try {
    const raw = localStorage.getItem(usageStorageKey());
    return raw ? (JSON.parse(raw) as UsageMonth) : {};
  } catch {
    return {};
  }
}

function writeUsage(usage: UsageMonth) {
  localStorage.setItem(usageStorageKey(), JSON.stringify(usage));
}

export function isProUser(): boolean {
  return localStorage.getItem(PRO_KEY) === "true" || localStorage.getItem(SERVER_UNLIMITED_KEY) === "true";
}

/** Solo desarrollo / pruebas — activar Pro sin pago */
export function setProEnabled(enabled: boolean) {
  if (enabled) localStorage.setItem(PRO_KEY, "true");
  else localStorage.removeItem(PRO_KEY);
}

export function getUsageCount(feature: UsageFeature): number {
  return readUsage()[feature] ?? 0;
}

export function getUsageLimit(feature: UsageFeature): number {
  return LIMITS[feature];
}

export function canUseFeature(feature: UsageFeature): boolean {
  if (isProUser()) return true;
  return getUsageCount(feature) < LIMITS[feature];
}

export function recordFeatureUsage(feature: UsageFeature): void {
  if (isProUser()) return;
  const usage = readUsage();
  usage[feature] = (usage[feature] ?? 0) + 1;
  writeUsage(usage);
}

export function freemiumBlockedMessage(feature: UsageFeature): string {
  const labels: Record<UsageFeature, string> = {
    aiGenerate: "generar rutinas con IA",
    aiImport: "importar rutinas con IA",
    aiRegenerateExercise: "regenerar ejercicios con IA",
    aiAdjustSession: "ajustar sesiones con IA",
  };
  return `Límite mensual gratis alcanzado para ${labels[feature]} (${LIMITS[feature]}/mes). My Voice Pro próximamente sin límites.`;
}

export function usageSummary(): string {
  if (isProUser()) return "My Voice Pro activo";
  return `IA este mes: ${getUsageCount("aiGenerate")}/${LIMITS.aiGenerate} generar · ${getUsageCount("aiImport")}/${LIMITS.aiImport} importar`;
}

export type ServerAiUsage = {
  unlimited: boolean;
  counts: Partial<Record<UsageFeature, number>>;
  /** Si la cuenta generó o importó una rutina con IA alguna vez. Los backends anteriores no lo envían. */
  hasCreatedAiRoutine?: boolean;
};

/**
 * El servidor es la fuente de verdad: reemplaza el contador local del mes con el del backend.
 * El contador local se mantiene para mostrar el modal sin esperar a la red.
 */
export function applyServerAiUsage(usage: ServerAiUsage): void {
  if (usage.unlimited) localStorage.setItem(SERVER_UNLIMITED_KEY, "true");
  else localStorage.removeItem(SERVER_UNLIMITED_KEY);

  const next: UsageMonth = {};
  for (const feature of Object.keys(LIMITS) as UsageFeature[]) {
    next[feature] = usage.counts[feature] ?? 0;
  }
  writeUsage(next);
}

/** Uso de IA y modo ilimitado son de la cuenta: se borran al cerrar sesión (ver accountStorage). */
export function clearAccountAiUsage(): void {
  localStorage.removeItem(SERVER_UNLIMITED_KEY);
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith("mv_usage_")) localStorage.removeItem(key);
  }
}

/** El servidor rechazó la petición por límite: marcar la función como agotada este mes. */
export function markFeatureExhausted(feature: UsageFeature): void {
  const usage = readUsage();
  usage[feature] = LIMITS[feature];
  writeUsage(usage);
}
