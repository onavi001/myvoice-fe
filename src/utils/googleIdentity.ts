import { isNativeAndroid, isWebPlatform } from "./platform";

/** Lo que usamos de Google Identity Services (https://accounts.google.com/gsi/client). */
export type GoogleIdentityServices = {
  accounts: {
    id: {
      initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
      renderButton: (element: HTMLElement, options: Record<string, unknown>) => void;
    };
  };
};

type WindowWithGoogle = Window & { google?: GoogleIdentityServices };

const GIS_SRC = "https://accounts.google.com/gsi/client";

function configuredClientId(): string | null {
  return import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID?.trim() || null;
}

/** Client ID de OAuth para el botón web de Google (solo en el navegador). */
export function googleWebClientId(): string | null {
  const id = configuredClientId();
  return id && isWebPlatform() ? id : null;
}

/** El mismo client ID web, para el selector de cuentas nativo de la app Android. */
export function googleNativeClientId(): string | null {
  const id = configuredClientId();
  return id && isNativeAndroid() ? id : null;
}

/** Si se ofrece "Continuar con Google" (web o Android). Sin client ID no se muestra. */
export function googleSignInAvailable(): boolean {
  return Boolean(googleWebClientId() || googleNativeClientId());
}

let loading: Promise<GoogleIdentityServices> | null = null;

/** Carga el script de Google una sola vez, solo cuando hace falta el botón. */
export function loadGoogleIdentity(): Promise<GoogleIdentityServices> {
  const existing = (window as WindowWithGoogle).google;
  if (existing?.accounts?.id) return Promise.resolve(existing);
  if (loading) return loading;
  loading = new Promise<GoogleIdentityServices>((resolve, reject) => {
    const script = document.createElement("script");
    script.src = GIS_SRC;
    script.async = true;
    script.onload = () => {
      const google = (window as WindowWithGoogle).google;
      if (google?.accounts?.id) resolve(google);
      else reject(new Error("Google Identity Services no disponible"));
    };
    script.onerror = () => {
      loading = null;
      reject(new Error("No se pudo cargar Google"));
    };
    document.head.appendChild(script);
  });
  return loading;
}
