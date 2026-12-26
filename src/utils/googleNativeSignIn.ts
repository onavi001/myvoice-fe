import { SocialLogin } from "@capgo/capacitor-social-login";

/** El usuario cerró el selector de cuentas: no es un error que haya que mostrar. */
export class GoogleSignInCancelledError extends Error {
  constructor() {
    super("Inicio con Google cancelado");
    this.name = "GoogleSignInCancelledError";
  }
}

let initializedFor: string | null = null;

function isCancellation(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const { code, message } = error as { code?: unknown; message?: unknown };
  return code === "USER_CANCELLED" || (typeof message === "string" && /cancel/i.test(message));
}

/**
 * Abre el selector de cuentas de Google de Android (Credential Manager) y devuelve el ID token.
 * Se usa el client ID web: el token sale con ese destinatario, el mismo que ya acepta el backend.
 * Google reconoce la app por el paquete y la huella SHA-1 de los clientes OAuth de Android.
 */
export async function signInWithGoogleNative(webClientId: string): Promise<string> {
  try {
    if (initializedFor !== webClientId) {
      // Solo pedimos identidad: sin el paso de autorización extra, que se puede colgar en BridgeActivity.
      await SocialLogin.initialize({
        google: { webClientId, mode: "online", skipAuthOnlyAuthorizationAfterSignIn: true },
      });
      initializedFor = webClientId;
    }
    const { result } = await SocialLogin.login({ provider: "google", options: {} });
    const idToken = "idToken" in result ? result.idToken : null;
    if (!idToken) throw new Error("Google no devolvió el ID token");
    return idToken;
  } catch (error) {
    if (isCancellation(error)) throw new GoogleSignInCancelledError();
    throw error;
  }
}

export function resetGoogleNativeSignInForTests(): void {
  initializedFor = null;
}
