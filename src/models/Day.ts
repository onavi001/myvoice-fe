import type { IExercise } from "./Exercise";

export interface IDay {
  _id: string;
  dayName: string;
  musclesWorked: string[];
  warmupOptions: string[];
  explanation: string;
  exercises: string[] | IExercise[];
}
