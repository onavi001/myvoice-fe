import { useEffect, useRef, useState } from "react";
import { googleNativeClientId, googleWebClientId, loadGoogleIdentity } from "../utils/googleIdentity";

type Props = {
  /** Recibe el ID token de Google para mandarlo al backend. */
  onCredential: (idToken: string) => void;
};

/**
 * "Continuar con Google". En la web usa el botón oficial de Google; en la app Android, un botón propio
 * que abre el selector de cuentas nativo. No se muestra sin VITE_GOOGLE_WEB_CLIENT_ID.
 */
export default function GoogleSignInButton({ onCredential }: Props) {
  const nativeClientId = googleNativeClientId();
  if (nativeClientId) return <NativeGoogleButton clientId={nativeClientId} onCredential={onCredential} />;
  return <WebGoogleButton onCredential={onCredential} />;
}

function WebGoogleButton({ onCredential }: Props) {
  const clientId = googleWebClientId();
  const container = useRef<HTMLDivElement>(null);
  const callback = useRef(onCredential);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    callback.current = onCredential;
  }, [onCredential]);

  useEffect(() => {
    if (!clientId) return;
    let cancelled = false;
    loadGoogleIdentity()
      .then((google) => {
        if (cancelled || !container.current) return;
        google.accounts.id.initialize({
          client_id: clientId,
          callback: (response) => callback.current(response.credential),
        });
        google.accounts.id.renderButton(container.current, {
          theme: "filled_black",
          size: "large",
          shape: "pill",
          text: "continue_with",
          locale: "es",
          width: 300,
        });
      })
      .catch(() => {
        if (!cancelled) setFailed(true);
      });
    return () => {
      cancelled = true;
    };
  }, [clientId]);

  if (!clientId || failed) return null;
  return <div ref={container} className="flex min-h-11 justify-center" />;
}

function NativeGoogleButton({ clientId, onCredential }: Props & { clientId: string }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const signIn = async () => {
    setBusy(true);
    setError(null);
    try {
      // Import diferido: el plugin solo hace falta en la app, no en el bundle web.
      const { signInWithGoogleNative } = await import("../utils/googleNativeSignIn");
      const idToken = await signInWithGoogleNative(clientId);
      onCredential(idToken);
    } catch (err) {
      if (!(err instanceof Error && err.name === "GoogleSignInCancelledError")) {
        setError("No se pudo abrir Google. Revisa tu conexión e inténtalo de nuevo, o entra con tu correo.");
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="flex flex-col items-center gap-2">
      <button
        type="button"
        onClick={() => void signIn()}
        disabled={busy}
        aria-busy={busy}
        className="flex h-11 w-[300px] max-w-full items-center justify-center gap-3 rounded-full border border-[#8E918F] bg-[#131314] px-4 text-sm font-medium text-[#E3E3E3] transition-colors hover:bg-[#1F1F1F] disabled:opacity-60"
      >
        <GoogleLogo />
        <span>Continuar con Google</span>
      </button>
      {error && (
        <p role="alert" className="max-w-[300px] text-center text-xs text-[#EF5350]">
          {error}
        </p>
      )}
    </div>
  );
}

function GoogleLogo() {
  return (
    <svg aria-hidden="true" width="18" height="18" viewBox="0 0 48 48">
      <path
        fill="#EA4335"
        d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
      />
      <path
        fill="#4285F4"
        d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
      />
      <path
        fill="#FBBC05"
        d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
      />
      <path
        fill="#34A853"
        d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
      />
    </svg>
  );
}
