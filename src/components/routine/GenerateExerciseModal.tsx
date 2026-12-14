import Modal from "../Modal";
import Button from "../Button";
import { IExercise } from "../../models/Exercise";
import { useEffect, useId, useState } from "react";
import { isYouTubeUrl, toVideoUrl } from "../../utils/videoUrl";

type Alternative = Partial<IExercise & { videoUrl?: string }>;

/** Solo se incrustan videos de YouTube: la URL viene de la IA y no se mete cualquier cosa en un iframe. */
const embedUrl = (raw?: string) => (raw && isYouTubeUrl(raw) ? toVideoUrl(raw) : null);

export default function GenerateExerciseModal({
  isOpen,
  onClose,
  exercises,
  onSelect,
  replacingExerciseName,
}: {
  isOpen: boolean;
  onClose: () => void;
  exercises: Alternative[];
  /** Aplica la alternativa; si falla, la ventana sigue abierta con el motivo para reintentar sin volver a generar. */
  onSelect: (exercise: Alternative) => Promise<void>;
  replacingExerciseName?: string;
}) {
  const titleId = useId();
  const [expandedVideos, setExpandedVideos] = useState<Record<number, boolean>>({});
  const [applying, setApplying] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  // La ventana sigue montada al cerrarse: al reabrirla para otro ejercicio no debe arrastrar el error ni los videos
  // desplegados de la vez anterior.
  useEffect(() => {
    if (isOpen) return;
    setError(null);
    setExpandedVideos({});
  }, [isOpen]);

  // Mientras se aplica no se puede cerrar: si falla, el motivo tiene que verse.
  const close = () => {
    if (applying === null) onClose();
  };

  const toggleVideoExpansion = (index: number) => {
    setExpandedVideos((prev) => ({
      ...prev,
      [index]: !prev[index],
    }));
  };

  const apply = async (exercise: Alternative, index: number) => {
    if (applying !== null) return;
    setApplying(index);
    setError(null);
    try {
      await onSelect(exercise);
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "No se pudo aplicar el ejercicio");
    } finally {
      setApplying(null);
    }
  };

  return (
    <Modal isOpen={isOpen} onClose={close} labelledBy={titleId}>
      <h3 id={titleId} className="text-sm font-bold text-[#34C759] mb-1">
        Alternativas para reemplazar
      </h3>
      {replacingExerciseName && (
        <p className="text-xs text-[#B0B0B0] mb-3">
          En lugar de: <span className="text-white font-medium">{replacingExerciseName}</span>
        </p>
      )}
      {error && (
        <p role="alert" className="text-xs text-[#FF8A80] mb-2">
          {error}
        </p>
      )}
      <div className="max-h-[400px] overflow-y-auto scrollbar-hidden">
        <ul className="space-y-4">
          {exercises.length === 0 && <li className="text-sm text-[#B0B0B0] p-2">No hay alternativas disponibles.</li>}
          {exercises.map((exercise, index) => {
            const isExpanded = expandedVideos[index] || false;
            const video = embedUrl(exercise.videoUrl);
            return (
              <li key={index} className="p-2 bg-[#2D2D2D] rounded-md">
                <button
                  type="button"
                  aria-expanded={isExpanded}
                  className="w-full text-left hover:bg-[#3A3A3A] p-2 rounded-md flex justify-between items-center"
                  onClick={() => toggleVideoExpansion(index)}
                >
                  <span className="text-xs text-white">
                    {exercise.name} - {exercise.sets}x{exercise.reps}{" "}
                    {exercise.weight ? `(${exercise.weight} ${exercise.weightUnit})` : ""}
                  </span>
                  <span className="text-[#D1D1D1] text-xs" aria-hidden>
                    {isExpanded ? "▲" : "▼"}
                  </span>
                </button>
                {isExpanded && video && (
                  <div className="mt-2">
                    <iframe
                      width="100%"
                      height="150"
                      src={video}
                      title={exercise.name}
                      frameBorder="0"
                      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                      allowFullScreen
                      className="rounded-md"
                    />
                  </div>
                )}
                {isExpanded && exercise.muscleGroup?.length ? (
                  <p className="mt-2 text-xs text-[#B0B0B0]">Músculos: {exercise.muscleGroup.join(", ")}</p>
                ) : null}
                <Button
                  onClick={() => void apply(exercise, index)}
                  disabled={applying !== null}
                  aria-label={`Usar ${exercise.name}`}
                  className="mt-2 w-full bg-[#34C759] text-black px-2 py-1 rounded-md text-xs hover:bg-[#2ca44e] disabled:opacity-60"
                >
                  {applying === index ? "Aplicando…" : "Seleccionar"}
                </Button>
              </li>
            );
          })}
        </ul>
      </div>
    </Modal>
  );
}
