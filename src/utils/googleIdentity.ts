import { isWebPlatform } from "./platform";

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

/** Client ID de OAuth para la web. Sin él (o en la app nativa) no se ofrece entrar con Google. */
export function googleWebClientId(): string | null {
  const id = import.meta.env.VITE_GOOGLE_WEB_CLIENT_ID?.trim();
  return id && isWebPlatform() ? id : null;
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
