/**
 * Único punto de lectura/escritura del JWT de sesión.
 *
 * Se guarda en localStorage (persiste en web y en el WebView de Capacitor). Antes se
 * duplicaba en una cookie no-httpOnly, que no aportaba seguridad extra; esa cookie se
 * migra y se elimina la primera vez que se lee.
 */
const TOKEN_KEY = "token";
const LEGACY_COOKIE_NAME = "token";

function readLegacyCookie(): string | null {
  if (typeof document === "undefined") return null;
  const prefix = `${LEGACY_COOKIE_NAME}=`;
  const entry = document.cookie.split("; ").find((part) => part.startsWith(prefix));
  if (!entry) return null;
  const value = decodeURIComponent(entry.slice(prefix.length));
  return value || null;
}

function clearLegacyCookie(): void {
  if (typeof document === "undefined" || !readLegacyCookie()) return;
  document.cookie = `${LEGACY_COOKIE_NAME}=; Max-Age=0; path=/`;
}

export function readAuthToken(): string | null {
  const stored = localStorage.getItem(TOKEN_KEY);
  if (stored) {
    clearLegacyCookie();
    return stored;
  }
  const legacy = readLegacyCookie();
  if (legacy) {
    localStorage.setItem(TOKEN_KEY, legacy);
    clearLegacyCookie();
  }
  return legacy;
}

export function saveAuthToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
  clearLegacyCookie();
}

export function clearAuthToken(): void {
  localStorage.removeItem(TOKEN_KEY);
  clearLegacyCookie();
}
