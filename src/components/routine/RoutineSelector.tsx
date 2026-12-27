import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import { PencilSquareIcon } from "@heroicons/react/24/outline";
import { AppDispatch } from "../../store";
import { selectRoutine } from "../../store/routineSlice";
import { RootState } from "../../store";
import { RoutineData } from "../../models/Routine";
import { selectPersonalRoutines } from "../../store/selectors";

const asId = (value: unknown) => String(value ?? "");

export default function RoutineSelector({
  selectedDayId,
  setSelectedDayId,
  setSelectedDay,
}: {
  selectedDayId: string | null;
  setSelectedDayId: (id: string | null) => void;
  setSelectedDay: (day: RoutineData["days"][number]) => void;
}) {
  const dispatch = useDispatch<AppDispatch>();
  const navigate = useNavigate();
  const routines = useSelector(selectPersonalRoutines);
  const { selectedRoutineId } = useSelector((state: RootState) => state.routine);
  const { user } = useSelector((state: RootState) => state.user);
  const coachId = user?.coachId;
  const selectedRoutine = routines.find((routine) => asId(routine._id) === asId(selectedRoutineId));

  return (
    <>
      <div role="group" aria-label="Rutinas" className="flex overflow-x-auto space-x-2 mb-4 scrollbar-hidden">
        {routines.map((routine) => {
          const routineId = asId(routine._id);
          const isCoachRoutine = Boolean(coachId && routine.couchId && routine.couchId === coachId);
          return (
            <button
              key={routineId}
              type="button"
              aria-pressed={asId(selectedRoutineId) === routineId}
              // Solo se elige la rutina: useRoutinePageController pasa a su primer día cuando el día actual no es suyo.
              // Antes también se fijaba aquí el día, pero la rutina se aplica de forma asíncrona; mientras tanto el
              // día nuevo no pertenecía a la rutina vigente, el controlador lo "corregía" y ambos se pisaban sin fin.
              onClick={() => void dispatch(selectRoutine(routineId))}
              className={`px-2 py-1 rounded-full text-xs font-medium transition-colors shadow-sm truncate max-w-[140px] flex items-center gap-1 ${
                asId(selectedRoutineId) === routineId
                  ? "bg-white text-black"
                  : "bg-[#2D2D2D] text-[#B0B0B0] hover:bg-[#4A4A4A]"
              }`}
            >
              {isCoachRoutine && <span className="shrink-0 w-1.5 h-1.5 rounded-full bg-[#34C759]" aria-hidden />}
              <span className="truncate">{routine.name}</span>
              {isCoachRoutine && (
                <>
                  {" "}
                  <span className="sr-only">(de tu coach)</span>
                </>
              )}
            </button>
          );
        })}
        {/* Editar y crear rutinas estaban en el menú de tres rayas; ahora están junto a las rutinas. */}
        {selectedRoutine && (
          <button
            type="button"
            onClick={() => navigate(`/routine-edit/${asId(selectedRoutine._id)}`)}
            aria-label={`Editar rutina ${selectedRoutine.name}`}
            className="px-2 py-1 rounded-full text-xs font-medium shrink-0 border border-[#4A4A4A] text-[#E0E0E0] hover:bg-[#2D2D2D] flex items-center gap-1"
          >
            <PencilSquareIcon className="w-3.5 h-3.5" aria-hidden />
            Editar
          </button>
        )}
        <button
          type="button"
          onClick={() => navigate("/routine-form")}
          aria-label="Nueva rutina"
          className="px-2 py-1 rounded-full text-xs font-medium shrink-0 border border-dashed border-[#4A4A4A] text-[#B0B0B0] hover:bg-[#2D2D2D]"
        >
          + Nueva
        </button>
      </div>
      {selectedRoutineId && (
        <div role="group" aria-label="Días" className="flex overflow-x-auto space-x-2 mb-4 scrollbar-hidden">
          {routines
            .find((r) => asId(r._id) === asId(selectedRoutineId))
            ?.days.map((day) => (
              <button
                key={day._id.toString()}
                type="button"
                aria-pressed={selectedDayId === day._id.toString()}
                onClick={() => {
                  setSelectedDayId(day._id.toString());
                  setSelectedDay(day);
                }}
                className={`px-2 py-1 rounded-full text-xs font-medium transition-colors shadow-sm truncate max-w-[120px] ${
                  selectedDayId === day._id.toString()
                    ? "bg-white text-black"
                    : "bg-[#2D2D2D] text-[#B0B0B0] hover:bg-[#4A4A4A]"
                }`}
              >
                {day.dayName}
              </button>
            ))}
        </div>
      )}
    </>
  );
}
