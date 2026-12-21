import { RoutineData } from "../../models/Routine";
import ExerciseCard from "./ExerciseCard";
import Card from "../Card";
import ModelWorkoutModal from "../ModelWorkoutModal";
import { EyeIcon } from "@heroicons/react/16/solid";
import { useState } from "react";
import { IExercise } from "../../models/Exercise";
import { Link } from "react-router-dom";
import DayRestartCard from "./DayRestartCard";

export default function ExerciseList({
  day,
  routineId,
  dayId,
  onGenerateExercise,
  simple = false,
}: {
  day: RoutineData["days"][number];
  routineId: string;
  dayId: string;
  onGenerateExercise: (routineId: string, dayId: string, exerciseId: string) => void;
  /** Vista simple: sin músculos ni calentamiento del día, y con el siguiente ejercicio señalado. */
  simple?: boolean;
}) {
  const [openBodyModal, setOpenBodyModal] = useState(false);
  const [musclesToShow, setMusclesToShow] = useState<string[]>([]);

  const groupExercisesByCircuit = (exercises: IExercise[]) => {
    const circuits: { [key: string]: IExercise[] } = {};
    const standalone: IExercise[] = [];
    exercises.forEach((exercise) => {
      if (exercise.circuitId) {
        if (!circuits[exercise.circuitId]) circuits[exercise.circuitId] = [];
        circuits[exercise.circuitId].push(exercise);
      } else {
        standalone.push(exercise);
      }
    });
    return { circuits, standalone };
  };

  const normalizedExercises = (day.exercises || [])
    .map((exercise) => {
      if (!exercise || typeof exercise !== "object") return null;
      const exerciseObj = exercise as Partial<IExercise> & { _id?: unknown };
      if (!exerciseObj._id) return null;
      return exerciseObj as IExercise;
    })
    .filter((exercise): exercise is IExercise => exercise !== null);

  const { circuits, standalone } = groupExercisesByCircuit(normalizedExercises);
  const muscles = day.musclesWorked ?? [];
  const warmups = day.warmupOptions ?? [];
  // El primero sin hacer en el orden en que se muestran (primero los individuales, luego los circuitos).
  const nextExerciseId = [...standalone, ...Object.values(circuits).flat()].find((ex) => !ex.completed)?._id;
  const cardProps = (exercise: IExercise) => ({
    exercise,
    routineId,
    dayId,
    exerciseId: String(exercise._id),
    onGenerateExercise,
    simple,
    isNext: exercise._id === nextExerciseId,
  });

  return (
    <>
      {!simple && (muscles.length > 0 || warmups.length > 0) && (
        <Card className="mb-4 max-h-24 overflow-y-auto scrollbar-hidden">
          <div className="mx-5 grid grid-cols-2 gap-1">
            {muscles.length > 0 && (
              <div className="items-center">
                <button
                  type="button"
                  onClick={() => {
                    setOpenBodyModal(true);
                    setMusclesToShow(muscles);
                  }}
                  aria-haspopup="dialog"
                  aria-label="Ver músculos en el modelo"
                  className="flex text-[#B0B0B0] font-semibold text-xs min-w-[100px]"
                >
                  🏋️ Músculos: <EyeIcon className="w-4 h-4 ml-2" aria-hidden="true" />
                </button>
                <ul className="list-disc pl-3 text-[#FFFFFF] text-xs max-w-full">
                  <li>{muscles.join(", ")}</li>
                </ul>
              </div>
            )}
            {warmups.length > 0 && (
              <div className="items-center">
                <span className="text-[#B0B0B0] font-semibold text-xs min-w-[100px]">🔥 Calentamiento:</span>
                <ul className="list-disc pl-3 text-[#FFFFFF] text-xs max-w-full">
                  {warmups.map((option, index) => (
                    <li key={index}>{option}</li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </Card>
      )}
      {openBodyModal && (
        <ModelWorkoutModal
          musclesToShow={musclesToShow}
          isOpen={openBodyModal}
          onClose={() => setOpenBodyModal(false)}
        />
      )}

      {simple && normalizedExercises.length > 0 && !nextExerciseId && (
        <DayRestartCard routineId={routineId} dayId={dayId} />
      )}

      {normalizedExercises.length === 0 && (
        <Card className="mb-4 text-center space-y-2">
          <p className="text-sm text-[#B0B0B0]">Este día todavía no tiene ejercicios.</p>
          <Link
            to={`/routine-edit/${routineId}`}
            className="inline-block text-sm font-semibold text-[#5DD4F7] underline"
          >
            Editar rutina
          </Link>
        </Card>
      )}

      {standalone.length > 0 && (
        <div className="mb-4">
          <h3 className="text-sm font-semibold text-white mb-2">Ejercicios Individuales</h3>
          <ul className="space-y-2">
            {standalone.map((exercise) => (
              <ExerciseCard key={String(exercise._id)} {...cardProps(exercise)} />
            ))}
          </ul>
        </div>
      )}

      {Object.entries(circuits).map(([circuitId, exercises]) => (
        <div key={`circuit-${circuitId}`} className="mb-4">
          <h3 className="text-sm font-semibold text-[#34C759] mb-2">Circuito: {circuitId}</h3>
          <ul className="space-y-2">
            {exercises.map((exercise) => (
              <ExerciseCard key={String(exercise._id)} {...cardProps(exercise)} />
            ))}
          </ul>
        </div>
      ))}

      {day.explanation && (
        <p className="mt-3 text-[#B0B0B0] italic text-xs bg-[#2D2D2D] p-2 rounded shadow-sm">{day.explanation}</p>
      )}
    </>
  );
}
