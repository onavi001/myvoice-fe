import type { TrainingProfileFormValues } from "../components/training/TrainingProfileFields";

export function formatTrainingProfileSummary(profile: TrainingProfileFormValues): string {
  const sex = profile.biologicalSex === "femenino" ? "Femenino" : "Masculino";
  return `${sex} · ${profile.heightCm} cm · ${profile.weightKg} kg · ${profile.sessionDurationMin} min/sesión`;
}
