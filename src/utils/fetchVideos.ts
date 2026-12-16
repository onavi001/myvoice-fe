import { IVideo } from "../models/Video";
import { apiClient } from "./apiClient";
import { toThunkError } from "./apiErrors";

/**
 * Busca videos de un ejercicio. Si la búsqueda falla (sin conexión, cuota de YouTube agotada...) rechaza con un
 * error para mostrar: antes devolvía una lista vacía y la app decía que no había videos.
 */
export async function fetchVideos(exerciseName: string): Promise<IVideo[]> {
  try {
    return await apiClient<IVideo[]>(`/api/videos?exerciseName=${encodeURIComponent(exerciseName)}`, {
      method: "GET",
      auth: true,
    });
  } catch (error) {
    throw toThunkError(error, "No se pudieron buscar videos. Inténtalo de nuevo.");
  }
}
