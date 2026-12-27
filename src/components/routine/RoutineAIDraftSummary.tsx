import type { RoutineData } from "../../models/Routine";

type DraftExercise = RoutineData["days"][number]["exercises"][number];

function prescription(exercise: DraftExercise): string | null {
  if (!(exercise.sets > 0) || !(exercise.reps > 0)) return null;
  const reps = exercise.repsUnit === "seconds" ? `${exercise.reps} s` : String(exercise.reps);
  return `${exercise.sets} × ${reps}`;
}

/** La respuesta de la IA puede traer listas o textos ausentes: el resumen no debe romperse por eso. */
const listOf = <T,>(value: T[] | undefined): T[] => (Array.isArray(value) ? value : []);
const textOf = (value: string | undefined): string => (typeof value === "string" ? value.trim() : "");

/** «Día 1», «Dia 1»: el nombre solo repite el número del día. */
const isGenericDayName = (name: string) => /^d[ií]a\s*\d+$/i.test(name);

const plural = (count: number, singular: string, pluralWord: string) =>
  `${count} ${count === 1 ? singular : pluralWord}`;

type Props = {
  routine: RoutineData;
};

/** Vista rápida del borrador: qué se entrena cada día, sin campos que rellenar. */
export default function RoutineAIDraftSummary({ routine }: Props) {
  const totalExercises = routine.days.reduce((sum, day) => sum + listOf(day.exercises).length, 0);

  return (
    <div className="space-y-4">
      <div>
        <p className="text-xs font-semibold uppercase tracking-wide text-[#34C759]">Tu rutina está lista</p>
        <h2 className="text-xl font-bold text-white mt-1">{textOf(routine.name)}</h2>
        <p className="text-sm text-[#AAA] mt-1">
          {plural(routine.days.length, "día", "días")} · {plural(totalExercises, "ejercicio", "ejercicios")}
        </p>
        {routine.aiFallback && (
          <p className="mt-3 rounded-xl border border-[#FFD700]/30 bg-[#FFD700]/10 p-3 text-sm text-[#D1D1D1]">
            <span className="font-semibold text-[#FFD700]">La IA está muy solicitada:</span> te armamos una rutina base
            con tus datos. No se descontó de tus generaciones del mes; si quieres una más personalizada, vuelve a
            generarla en unos minutos.
          </p>
        )}
        {routine.starterPlan && (
          <p className="mt-3 rounded-xl border border-[#34C759]/30 bg-[#34C759]/10 p-3 text-sm text-[#D1D1D1]">
            <span className="font-semibold text-[#34C759]">Plan de inicio:</span> pensado para quien empieza, con los
            movimientos básicos y una clave de técnica en cada ejercicio. Cuando completes las series con facilidad, la
            app te sugerirá subir.
          </p>
        )}
      </div>

      <ol className="space-y-3">
        {routine.days.map((day, index) => {
          const muscles = listOf(day.musclesWorked).map(textOf).filter(Boolean).join(", ");
          const dayName = textOf(day.dayName);
          const dayLabel = `Día ${index + 1}`;
          const showOwnName = dayName !== "" && !isGenericDayName(dayName);
          const exercises = listOf(day.exercises);
          return (
            <li key={day._id} className="rounded-xl border border-[#3C3C3C] bg-[#252525] p-4">
              {showOwnName && <p className="text-xs font-semibold text-[#888]">{dayLabel}</p>}
              <h3 className="text-base font-semibold text-white">{showOwnName ? dayName : dayLabel}</h3>
              {muscles && <p className="text-xs text-[#9ED7A7] mt-0.5">{muscles}</p>}
              {exercises.length > 0 ? (
                <ul className="mt-3 space-y-1.5">
                  {exercises.map((exercise) => {
                    const detail = prescription(exercise);
                    return (
                      <li key={exercise._id} className="flex items-baseline justify-between gap-3 text-sm">
                        <span className="text-[#E0E0E0]">{textOf(exercise.name) || "Ejercicio sin nombre"}</span>
                        {detail && <span className="shrink-0 text-xs text-[#888]">{detail}</span>}
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-[#888]">Sin ejercicios: podrás añadirlos después.</p>
              )}
            </li>
          );
        })}
      </ol>
    </div>
  );
}
