import type { ShareFeedback } from "../utils/shareImage/shareFeedback";

/** Resultado de compartir: los errores se anuncian como alerta y en rojo. */
export default function ShareFeedbackMessage({
  feedback,
  className = "",
}: {
  feedback: ShareFeedback | null;
  className?: string;
}) {
  if (!feedback) return null;
  const isError = feedback.tone === "error";
  return (
    <p
      className={`text-[10px] text-center leading-snug ${isError ? "text-[#FF8A80]" : "text-[#34C759]"} ${className}`}
      role={isError ? "alert" : "status"}
    >
      {feedback.message}
    </p>
  );
}
