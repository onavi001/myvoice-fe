import { useSyncExternalStore } from "react";
import { isVoiceEnabled, setVoiceEnabled, subscribeVoiceEnabled } from "../utils/voiceCoach";

/** Preferencia de la voz de Happy, compartida entre el modo entrenamiento y el temporizador. */
export function useVoiceCoachEnabled(): [boolean, (enabled: boolean) => void] {
  const enabled = useSyncExternalStore(subscribeVoiceEnabled, isVoiceEnabled, () => true);
  return [enabled, setVoiceEnabled];
}
