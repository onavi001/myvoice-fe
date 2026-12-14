import type { SharePngResult } from "./sharePngBlob";

export type ShareFeedback = { message: string; tone: "success" | "error" };

/** Mensaje para el usuario después de compartir una imagen; null si canceló. */
export function shareFeedback(result: SharePngResult): ShareFeedback | null {
  if (result.ok) {
    return result.method === "download"
      ? { tone: "success", message: "Imagen guardada. Elige la app en tu galería o pega el texto copiado." }
      : { tone: "success", message: "Elige Instagram, TikTok, WhatsApp, Facebook u otra app." };
  }
  if (result.method === "cancelled") return null;
  return { tone: "error", message: result.message ?? "No se pudo compartir en este dispositivo." };
}
