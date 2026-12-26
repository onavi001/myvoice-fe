import type { RoutineData } from "../../models/Routine";
import { useRoutineSessionsDone } from "../../hooks/useRoutineSessionsDone";
import StarterLevelUpCard from "./StarterLevelUpCard";

/** Solo los planes de inicio cuentan entrenos para subir de nivel. */
function StarterLevelUpWithSessions({ routine }: { routine: RoutineData }) {
  const sessionsDone = useRoutineSessionsDone(routine);
  // key: al cambiar de rutina, la tarjeta vuelve a leer si se pospuso y olvida el «¡Listo!» de la otra.
  return <StarterLevelUpCard key={routine._id.toString()} routine={routine} sessionsDone={sessionsDone} />;
}

export default function StarterLevelUp({ routine }: { routine: RoutineData }) {
  if (!routine.starterPlan) return null;
  return <StarterLevelUpWithSessions routine={routine} />;
}
