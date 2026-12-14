import { Capacitor } from "@capacitor/core";

export type SharePngResult =
  | { ok: true; method: "native" | "file" | "download" | "clipboard" }
  | { ok: false; method: "cancelled" | "unsupported" | "error"; message?: string };

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  // Revocar en el mismo momento puede cancelar la descarga en algunos navegadores.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

const isCancel = (err: unknown) => {
  const error = err as { name?: string; message?: string } | null;
  return error?.name === "AbortError" || /cancel/i.test(error?.message ?? "");
};

async function shareNativeImage(
  bytes: Uint8Array,
  filename: string,
  text: string,
  dialogTitle: string
): Promise<SharePngResult> {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import("@capacitor/filesystem"),
    import("@capacitor/share"),
  ]);

  try {
    const { uri } = await Filesystem.writeFile({
      path: filename,
      data: toBase64(bytes),
      directory: Directory.Cache,
      recursive: true,
    });
    await Share.share({ title: dialogTitle, text, url: uri, files: [uri], dialogTitle });
    return { ok: true, method: "native" };
  } catch (err) {
    // Cerrar el menú de compartir rechaza la promesa ("Share canceled"): no es un error para el usuario.
    if (isCancel(err)) return { ok: false, method: "cancelled" };
    const detail = err instanceof Error && err.message ? `: ${err.message}` : "";
    return { ok: false, method: "error", message: `No se pudo compartir la imagen${detail}` };
  }
}

/**
 * Comparte una imagen PNG: menú nativo en la app, Web Share con el archivo en el navegador y, si no se puede,
 * descarga la imagen y copia el texto. Nunca rechaza: los fallos vuelven como resultado.
 */
export async function sharePngBlob(options: {
  blob: Blob;
  filename: string;
  title: string;
  shareText: string;
  dialogTitle: string;
}): Promise<SharePngResult> {
  const { blob, filename, title, shareText, dialogTitle } = options;

  if (Capacitor.isNativePlatform()) {
    const bytes = new Uint8Array(await blob.arrayBuffer());
    return shareNativeImage(bytes, filename, shareText, dialogTitle);
  }

  if (typeof navigator !== "undefined" && navigator.share) {
    const file = new File([blob], filename, { type: "image/png" });
    const canShareFile = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });
    // Sin soporte de archivos, compartir solo el texto dejaba fuera la imagen: se descarga más abajo.
    if (canShareFile) {
      try {
        await navigator.share({ title, text: shareText, files: [file] });
        return { ok: true, method: "file" };
      } catch (err) {
        if (isCancel(err)) return { ok: false, method: "cancelled" };
        // Otros fallos (p. ej. NotAllowedError) caen a la descarga.
      }
    }
  }

  downloadBlob(blob, filename);
  try {
    await navigator.clipboard?.writeText(shareText);
  } catch {
    // Sin permiso de portapapeles la imagen ya está descargada.
  }
  return { ok: true, method: "download" };
}
