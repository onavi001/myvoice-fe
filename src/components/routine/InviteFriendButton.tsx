import { useState } from "react";
import { UserPlusIcon } from "@heroicons/react/24/outline";
import { shareableOrigin } from "../../utils/publicUrl";
import { shareLink } from "../../utils/shareLink";

const TITLE = "Entrena conmigo en My Voice";
const TEXT =
  "Empecé a entrenar con My Voice: rutinas gratis para empezar desde cero y Happy te guía serie por serie. " +
  "¿Te unes? Entrenar con alguien ayuda a no dejarlo.";

type Feedback = { tone: "success" | "error"; message: string };

/** Invita a alguien a empezar: con compañía es más fácil pasar de las primeras semanas. */
export default function InviteFriendButton() {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<Feedback | null>(null);

  const invite = async () => {
    setBusy(true);
    setFeedback(null);
    const result = await shareLink(`${shareableOrigin()}/empezar`, TITLE, TEXT);
    if (result === "copied") {
      setFeedback({ tone: "success", message: "Enlace copiado: pégalo en WhatsApp o donde quieras." });
    } else if (result === "failed") {
      setFeedback({ tone: "error", message: "No se pudo compartir. Inténtalo de nuevo." });
    }
    setBusy(false);
  };

  return (
    <div className="space-y-1">
      <button
        type="button"
        onClick={() => void invite()}
        disabled={busy}
        className="w-full min-h-11 rounded-xl border border-[#4A4A4A] bg-[#252525] text-sm font-medium text-[#E0E0E0] touch-manipulation flex items-center justify-center gap-2 disabled:opacity-60"
      >
        <UserPlusIcon className="h-5 w-5 text-[#34C759]" aria-hidden />
        Invitar a alguien a entrenar conmigo
      </button>
      {feedback && (
        <p
          role={feedback.tone === "error" ? "alert" : "status"}
          className={`text-center text-xs ${feedback.tone === "error" ? "text-[#FF8A80]" : "text-[#9ED7A7]"}`}
        >
          {feedback.message}
        </p>
      )}
    </div>
  );
}
