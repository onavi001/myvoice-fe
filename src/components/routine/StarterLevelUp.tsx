import type { RoutineData } from "../../models/Routine";
import { useRoutineSessionsDone } from "../../hooks/useRoutineSessionsDone";
import { isReadyToGraduate } from "../../utils/starterGraduation";
import StarterGraduationCard from "./StarterGraduationCard";
import StarterLevelUpCard from "./StarterLevelUpCard";

/** Solo los planes de inicio cuentan entrenos para subir de nivel o graduarse. */
function StarterLevelUpWithSessions({ routine }: { routine: RoutineData }) {
  const sessionsDone = useRoutineSessionsDone(routine);
  // key: al cambiar de rutina, la tarjeta vuelve a leer si se pospuso y olvida el «¡Listo!» de la otra.
  const key = routine._id.toString();
  // Quien ya puede graduarse ve esa propuesta en lugar de la siguiente etapa.
  if (isReadyToGraduate(routine, sessionsDone)) {
    return <StarterGraduationCard key={key} routine={routine} sessionsDone={sessionsDone} />;
  }
  return <StarterLevelUpCard key={key} routine={routine} sessionsDone={sessionsDone} />;
}

export default function StarterLevelUp({ routine }: { routine: RoutineData }) {
  if (!routine.starterPlan) return null;
  return <StarterLevelUpWithSessions routine={routine} />;
}
