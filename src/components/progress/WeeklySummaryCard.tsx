import { useId } from "react";
import { weeklySummaryMessage, type WeeklySummary } from "../../utils/weeklySummary";

type Props = { summary: WeeklySummary };

const plural = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** «Tu semana»: días entrenados, ejercicios hechos y récords, comparados con la semana pasada. */
export default function WeeklySummaryCard({ summary }: Props) {
  const headingId = useId();
  if (!summary.hasHistory) return null;
  const { thisWeek, lastWeek, records } = summary;

  return (
    <section aria-labelledby={headingId} className="rounded-xl border border-[#3C3C3C] bg-[#252525] p-3">
      <h3 id={headingId} className="text-sm font-semibold text-[#E0E0E0]">
        Tu semana
      </h3>
      <div className="mt-2 grid grid-cols-2 gap-2">
        <p className="rounded-lg bg-[#1E1E1E] p-2">
          <span className="block text-xl font-bold text-[#34C759] tabular-nums">{thisWeek.trainedDays}</span>
          <span className="text-xs text-[#B0B0B0]">
            {plural(thisWeek.trainedDays, "día entrenado", "días entrenados")}
          </span>
        </p>
        <p className="rounded-lg bg-[#1E1E1E] p-2">
          <span className="block text-xl font-bold text-white tabular-nums">{thisWeek.exercisesDone}</span>
          <span className="text-xs text-[#B0B0B0]">
            {plural(thisWeek.exercisesDone, "ejercicio hecho", "ejercicios hechos")}
          </span>
        </p>
      </div>
      <p className="mt-2 text-sm text-[#E0E0E0]">{weeklySummaryMessage(summary)}</p>
      <p className="mt-1 text-xs text-[#888]">
        Semana pasada: {lastWeek.trainedDays} {plural(lastWeek.trainedDays, "día", "días")} · {lastWeek.exercisesDone}{" "}
        {plural(lastWeek.exercisesDone, "ejercicio", "ejercicios")}
      </p>
      {records.length > 0 && (
        <div className="mt-2">
          <p className="text-xs font-semibold text-[#FFD700]">
            {records.length === 1 ? "Récord de la semana" : `${records.length} récords esta semana`}
          </p>
          <ul className="mt-1 space-y-0.5 text-xs text-[#CCCCCC]">
            {records.map((r) => (
              <li key={r.exerciseName}>
                {r.exerciseName}: {r.value} (antes {r.previous})
              </li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
