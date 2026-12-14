import type { TrainingProfile } from "./TrainingProfile";

export interface IUser {
  _id: string;
  username: string;
  email: string;
  role: "user" | "coach" | "admin";
  goals?: string[];
  notes?: string;
  /** Solo en la vista del coach: sus notas privadas sobre el cliente. */
  coachNotes?: string;
  coachId?: string; // Para usuarios: ID del coach asignado
  specialties?: string[]; // Para coaches: ej. ["Fuerza", "Cardio"]
  bio?: string; // Para coaches: descripción
  trainingProfile?: TrainingProfile;
  createdAt: Date;
}
