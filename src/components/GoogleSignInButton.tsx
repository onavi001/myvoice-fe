import { useEffect, useRef, useState } from "react";
import { googleWebClientId, loadGoogleIdentity } from "../utils/googleIdentity";

type Props = {
  /** Recibe el ID token de Google para mandarlo al backend. */
  onCredential: (idToken: string) => void;
};

/**
 * "Continuar con Google" en la web, con el botón oficial de Google. No se muestra sin
 * VITE_GOOGLE_WEB_CLIENT_ID, en la app nativa ni si el script de Google no carga.
 */
export default function GoogleSignInButton({ onCredential }: Props) {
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
