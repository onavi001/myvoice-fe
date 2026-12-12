import type { IVideo } from "./Video";

export interface IExercise {
  _id: string;
  name: string;
  muscleGroup: string[];
  sets: number;
  reps: number;
  repsUnit: "count" | "seconds";
  weightUnit: "kg" | "lb";
  weight: number;
  rest: string;
  tips: string[];
  completed: boolean;
  videos: IVideo[] | string[];
  notes?: string;
  circuitId?: string;
}
