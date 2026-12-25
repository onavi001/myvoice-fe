import { SpeakerWaveIcon, SpeakerXMarkIcon } from "@heroicons/react/24/outline";
import { useVoiceCoachEnabled } from "../../hooks/useVoiceCoach";
import { isVoiceAvailable, speak } from "../../utils/voiceCoach";

type Props = { className?: string };

/** Activa o apaga la voz de Happy. No se muestra si el navegador no tiene voz. */
export default function VoiceToggle({ className = "" }: Props) {
  const [enabled, setEnabled] = useVoiceCoachEnabled();
  if (!isVoiceAvailable()) return null;

  const toggle = () => {
    const next = !enabled;
    setEnabled(next);
    if (next) speak("Voz activada.", { interrupt: true });
  };

  return (
    <button
      type="button"
      onClick={toggle}
      aria-pressed={enabled}
      aria-label={enabled ? "Voz de Happy activada. Toca para silenciar" : "Voz de Happy silenciada. Toca para activar"}
      title={enabled ? "Silenciar voz" : "Activar voz"}
      className={`p-2 rounded-xl border touch-manipulation ${
        enabled ? "bg-[#34C759]/15 border-[#34C759]/50 text-[#34C759]" : "bg-[#252525] border-[#3C3C3C] text-[#888]"
      } ${className}`}
    >
      {enabled ? <SpeakerWaveIcon className="w-6 h-6" /> : <SpeakerXMarkIcon className="w-6 h-6" />}
    </button>
  );
}
