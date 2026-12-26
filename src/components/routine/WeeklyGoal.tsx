import { weeklyGoalCopy } from "../../utils/weeklyGoal";

type Props = {
  /** Días del plan completados esta semana. */
  done: number;
  /** Entrenos por semana del plan. */
  goal: number;
  /** Semanas seguidas con al menos un entreno. */
  weekStreak: number;
};

/** Meta de la semana con un punto por entreno del plan y las semanas seguidas. */
export default function WeeklyGoal({ done, goal, weekStreak }: Props) {
  const { title, detail, met } = weeklyGoalCopy(done, goal);
  return (
    <div className="min-w-0">
      <p className={`text-sm font-semibold ${met ? "text-[#34C759]" : "text-white"}`}>{title}</p>
      <div className="mt-1.5 flex items-center gap-1.5" aria-hidden>
        {Array.from({ length: goal }, (_, i) => (
          <span
            key={i}
            data-goal-dot={i < done ? "done" : "pending"}
            className={`h-2.5 w-2.5 rounded-full ${i < done ? "bg-[#34C759]" : "bg-[#4A4A4A]"}`}
          />
        ))}
      </div>
      <p className="mt-1.5 text-xs text-[#AAA]">{detail}</p>
      {weekStreak > 0 && (
        <p className="mt-0.5 text-xs text-[#9ED7A7]">
          {weekStreak} {weekStreak === 1 ? "semana seguida" : "semanas seguidas"}
        </p>
      )}
    </div>
  );
}
