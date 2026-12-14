import { apiClient } from "../utils/apiClient";

export type AppVersionPayload = {
  platform: "android" | "ios";
  minVersion: string;
  latestVersion: string;
  minVersionCode?: number;
  latestVersionCode?: number;
  storeUrl: string;
};

export async function fetchAppVersionConfig(platform: "android" | "ios"): Promise<AppVersionPayload> {
  return apiClient<AppVersionPayload>(`/api/app/version?platform=${platform}`, {
    auth: false,
  });
}

const ANDROID_PACKAGE = "com.onavi001.myvoicefit";
const PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${ANDROID_PACKAGE}`;

const httpsUrl = (raw: string) => {
  try {
    return new URL(raw.trim()).protocol === "https:" ? raw.trim() : null;
  } catch {
    return null;
  }
};

/**
 * Abre la ficha de la app una sola vez. En la app de Android el WebView abre cualquier navegación externa
 * como intent, y Android lleva los enlaces de play.google.com a la app de Google Play. Antes también se
 * cargaba `market://` en un iframe, así que la tienda se abría dos veces.
 */
export function openAppStore(storeUrl: string): void {
  window.open(httpsUrl(storeUrl) ?? PLAY_STORE_URL, "_blank", "noopener,noreferrer");
}

const DISMISS_KEY_PREFIX = "mv_app_update_dismissed_";

export function wasUpdateDismissed(latestVersion: string): boolean {
  try {
    return localStorage.getItem(`${DISMISS_KEY_PREFIX}${latestVersion}`) === "1";
  } catch {
    return false;
  }
}

export function dismissUpdatePrompt(latestVersion: string): void {
  try {
    localStorage.setItem(`${DISMISS_KEY_PREFIX}${latestVersion}`, "1");
  } catch {
    /* ignore */
  }
}
