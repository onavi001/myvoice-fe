import { apiClient } from "../utils/apiClient";
import type { Challenge } from "../utils/challenge";

type ChallengeResponse = { challenge: Challenge | null };

export async function fetchMyChallenge(): Promise<Challenge | null> {
  return (await apiClient<ChallengeResponse>("/api/challenge")).challenge;
}

/** Apuntarse o volver a empezar: el servidor pone la fecha de inicio. */
export async function startMyChallenge(): Promise<Challenge> {
  const { challenge } = await apiClient<ChallengeResponse>("/api/challenge/start", { method: "POST" });
  if (!challenge) throw { message: "No se pudo empezar el reto" };
  return challenge;
}

export async function leaveMyChallenge(): Promise<void> {
  await apiClient("/api/challenge", { method: "DELETE" });
}
