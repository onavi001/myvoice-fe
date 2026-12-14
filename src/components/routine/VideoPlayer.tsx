import { useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { AppDispatch, RootState } from "../../store";
import { setExerciseVideos } from "../../store/routineSlice";
import { IExercise } from "../../models/Exercise";
import { IVideo } from "../../models/Video";
import Button from "../Button";
import { SmallLoader } from "../Loader";
import { m } from "framer-motion";
import { toVideoUrl } from "../../utils/videoUrl";

interface VideoPlayerProps {
  exercise: IExercise;
  routineId: string;
  dayId: string;
  exerciseId: string;
}

// Variantes para animaciones
const containerVariants = {
  hidden: { opacity: 0, y: 10 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.3 } },
};

const iframeVariants = {
  hidden: { opacity: 0, scale: 0.95 },
  visible: { opacity: 1, scale: 1, transition: { duration: 0.3 } },
};

export default function VideoPlayer({ exercise, routineId, dayId, exerciseId }: VideoPlayerProps) {
  const dispatch = useDispatch<AppDispatch>();
  const [areVideosVisible, setAreVideosVisible] = useState(true);
  const [isSwitching, setIsSwitching] = useState(false);
  const [switchError, setSwitchError] = useState<string | null>(null);
  // Solo la búsqueda de videos de este ejercicio: el `loading` general de la rutina también se activa al
  // guardar o marcar otros ejercicios y quitaba el reproductor, reiniciando el video.
  // Al cambiar de video aquí también se marca la clave; en ese caso el botón ya muestra su propio indicador.
  const savingVideos = useSelector(
    (state: RootState) => state.routine.loadingVideos[`${routineId}-${dayId}-${exerciseId}`] ?? false
  );
  const searching = savingVideos && !isSwitching;

  const videos = (exercise.videos ?? []).filter((v): v is IVideo => typeof v === "object" && v !== null);
  // Si ninguno está marcado como actual se muestra el primero: es el punto de partida para cambiar.
  const currentIndex = Math.max(
    0,
    videos.findIndex((v) => v.isCurrent)
  );
  const currentVideo = videos[currentIndex];
  const embedUrl = currentVideo ? toVideoUrl(currentVideo.url) : null;

  const switchVideo = async (direction: "next" | "prev") => {
    if (videos.length <= 1 || isSwitching) return;
    setIsSwitching(true);
    setSwitchError(null);
    try {
      const newIndex = (currentIndex + (direction === "next" ? 1 : -1) + videos.length) % videos.length;
      await dispatch(
        setExerciseVideos({
          routineId,
          dayId,
          exerciseId,
          videos: videos.map((v, idx) => ({ ...v, isCurrent: idx === newIndex })),
        })
      ).unwrap();
    } catch {
      setSwitchError("No se pudo cambiar de video. Inténtalo de nuevo.");
    } finally {
      setIsSwitching(false);
    }
  };

  const toggleVideosVisibility = () => {
    setAreVideosVisible((prev) => !prev);
  };

  return (
    <m.div className="space-y-2" variants={containerVariants} initial="hidden" animate="visible">
      {/* Estado de carga o sin videos */}
      {searching ? (
        <div className="text-center space-y-2">
          <SmallLoader />
          <p className="text-[#B0B0B0] text-sm italic">Buscando videos...</p>
        </div>
      ) : !embedUrl ? (
        <p className="text-[#B0B0B0] text-sm italic text-center">Video no disponible</p>
      ) : (
        <>
          {/* Reproductor de video */}
          {areVideosVisible && (
            <m.div variants={iframeVariants}>
              <iframe
                src={embedUrl}
                title={`Demostración de ${exercise.name}`}
                className="w-full h-48 rounded-md border border-[#4A4A4A] shadow-sm"
                frameBorder="0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
              />
            </m.div>
          )}

          {/* Controles */}
          <div className="flex justify-center gap-2">
            {videos.length > 1 && areVideosVisible && (
              <Button
                onClick={() => switchVideo("prev")}
                disabled={isSwitching}
                aria-label="Video anterior"
                className="bg-[#252525] text-white hover:bg-[#4A4A4A] rounded-md py-1 px-3 text-sm font-semibold border border-[#4A4A4A] shadow-sm disabled:opacity-50 flex items-center gap-1"
              >
                {isSwitching ? <SmallLoader /> : "◄ Anterior"}
              </Button>
            )}

            <Button
              onClick={toggleVideosVisibility}
              className="bg-[#252525] text-white hover:bg-[#4A4A4A] rounded-md py-1 px-3 text-sm font-semibold border border-[#4A4A4A] shadow-sm"
            >
              {areVideosVisible ? "Ocultar video" : "Mostrar video"}
            </Button>

            {videos.length > 1 && areVideosVisible && (
              <Button
                onClick={() => switchVideo("next")}
                disabled={isSwitching}
                aria-label="Siguiente video"
                className="bg-[#252525] text-white hover:bg-[#4A4A4A] rounded-md py-1 px-3 text-sm font-semibold border border-[#4A4A4A] shadow-sm disabled:opacity-50 flex items-center gap-1"
              >
                {isSwitching ? <SmallLoader /> : "Siguiente ►"}
              </Button>
            )}
          </div>
          {switchError && (
            <p role="alert" className="text-[#FF8A80] text-xs text-center">
              {switchError}
            </p>
          )}
        </>
      )}
    </m.div>
  );
}
