import { Capacitor } from "@capacitor/core";
import { APP_NAME } from "./format";

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  // Revocar en el mismo momento puede cancelar la descarga en algunos navegadores.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/** Cerrar el menú de compartir rechaza la promesa ("Share canceled"). */
export const isShareCancel = (err: unknown) => {
  const error = err as { name?: string; message?: string } | null;
  return error?.name === "AbortError" || /cancel/i.test(error?.message ?? "");
};

export type SaveFileResult = "shared" | "downloaded" | "cancelled";

/**
 * Entrega un archivo al usuario. En la app (Android/iOS) un enlace de descarga no hace nada dentro del WebView:
 * se guarda en caché y se abre el menú de compartir, donde puede guardarlo o enviarlo. En el navegador se descarga.
 * Cerrar el menú de compartir devuelve "cancelled"; los demás fallos se lanzan.
 */
export async function saveOrShareFile(blob: Blob, filename: string, title: string): Promise<SaveFileResult> {
  if (!Capacitor.isNativePlatform()) {
    downloadBlob(blob, filename);
    return "downloaded";
  }
  try {
    await saveAndShareNativeFile(new Uint8Array(await blob.arrayBuffer()), filename, title);
    return "shared";
  } catch (err) {
    if (isShareCancel(err)) return "cancelled";
    throw err;
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function saveAndShareNativeFile(bytes: Uint8Array, filename: string, title: string): Promise<boolean> {
  if (!Capacitor.isNativePlatform()) return false;

  const [{ Filesystem, Directory }, { Share }] = await Promise.all([
    import("@capacitor/filesystem"),
    import("@capacitor/share"),
  ]);

  const { uri } = await Filesystem.writeFile({
    path: filename,
    data: toBase64(bytes),
    directory: Directory.Cache,
    recursive: true,
  });

  await Share.share({
    title,
    text: `${APP_NAME} · ${title}`,
    url: uri,
    dialogTitle: "Guardar o compartir archivo",
  });

  return true;
}
