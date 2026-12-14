import { useState } from "react";
import { ShareIcon } from "@heroicons/react/24/outline";
import type { ProgressAchievement } from "../../utils/progressAchievements";
import { shareMedalAchievement } from "../../utils/medalShare/shareMedalAchievement";
import { shareFeedback, type ShareFeedback } from "../../utils/shareImage/shareFeedback";
import ShareFeedbackMessage from "../ShareFeedbackMessage";

type Props = {
  achievement: ProgressAchievement;
  className?: string;
};

export default function MedalShareButton({ achievement, className = "" }: Props) {
  const [busy, setBusy] = useState(false);
  const [feedback, setFeedback] = useState<ShareFeedback | null>(null);

  if (!achievement.unlocked) return null;

  const handleShare = async () => {
    setBusy(true);
    setFeedback(null);
    try {
      const result = await shareMedalAchievement(achievement);
      setFeedback(shareFeedback(result));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className={className}>
      <button
        type="button"
        onClick={() => void handleShare()}
        disabled={busy}
        className="w-full min-h-11 rounded-lg border border-[#5DD4F7]/50 bg-gradient-to-r from-[#34C759]/15 to-[#5DD4F7]/15 text-xs font-semibold text-[#E0E0E0] touch-manipulation flex items-center justify-center gap-2 disabled:opacity-60"
        aria-label={`Compartir medalla ${achievement.title}`}
      >
        <ShareIcon className="w-4 h-4 text-[#5DD4F7]" aria-hidden />
        {busy ? "Preparando imagen…" : "Compartir medalla"}
      </button>
      <p className="text-[10px] text-[#666] mt-1.5 text-center leading-snug">
        Historia, publicación, estado o mensaje · Instagram, TikTok, WhatsApp, Facebook y más
      </p>
      <ShareFeedbackMessage feedback={feedback} className="mt-1" />
    </div>
  );
}
