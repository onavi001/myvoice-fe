import { RoutineData } from "../models/Routine";
import { Capacitor } from "@capacitor/core";
import { slugify, buildRoutinePlainText } from "./routineExport/format";
import { isShareCancel, saveAndShareNativeFile, saveOrShareFile, type SaveFileResult } from "./routineExport/files";
import { buildRoutinePdfBlob } from "./routineExport/pdf";

export { buildRoutinePlainText } from "./routineExport/format";
export { buildRoutinePdfBlob } from "./routineExport/pdf";

export function downloadRoutineAsText(routine: RoutineData): Promise<SaveFileResult> {
  const text = buildRoutinePlainText(routine);
  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });
  return saveOrShareFile(blob, `${slugify(routine.name)}.txt`, `Rutina ${routine.name}`);
}

export async function downloadRoutineAsPdf(routine: RoutineData): Promise<SaveFileResult> {
  const blob = await buildRoutinePdfBlob(routine);
  return saveOrShareFile(blob, `${slugify(routine.name)}.pdf`, `Rutina ${routine.name}`);
}

export type ShareRoutineResult =
  { ok: true; method: "file" | "text" | "clipboard" } | { ok: false; method: "cancelled" | "unsupported" };

export async function shareRoutine(routine: RoutineData): Promise<ShareRoutineResult> {
  const text = buildRoutinePlainText(routine);
  const title = `Rutina: ${routine.name}`;

  if (Capacitor.isNativePlatform()) {
    try {
      const pdfBlob = await buildRoutinePdfBlob(routine);
      const bytes = new Uint8Array(await pdfBlob.arrayBuffer());
      const filename = `${slugify(routine.name)}.pdf`;
      await saveAndShareNativeFile(bytes, filename, title);
      return { ok: true, method: "file" };
    } catch (err) {
      // Cerrar el menú no debe acabar copiando la rutina al portapapeles.
      if (isShareCancel(err)) return { ok: false, method: "cancelled" };
      // Otros fallos: se comparte como texto más abajo.
    }
  }

  if (typeof navigator !== "undefined" && navigator.share) {
    try {
      const pdfBlob = await buildRoutinePdfBlob(routine);
      const file = new File([pdfBlob], `${slugify(routine.name)}.pdf`, {
        type: "application/pdf",
      });
      const canShareFile = typeof navigator.canShare === "function" && navigator.canShare({ files: [file] });

      if (canShareFile) {
        await navigator.share({ title, text: `${routine.name}\n\n(adjunto PDF)`, files: [file] });
        return { ok: true, method: "file" };
      }

      await navigator.share({ title, text });
      return { ok: true, method: "text" };
    } catch (err) {
      const error = err as Error;
      if (error.name === "AbortError") return { ok: false, method: "cancelled" };
    }
  }

  if (typeof navigator !== "undefined" && navigator.clipboard?.writeText) {
    await navigator.clipboard.writeText(text);
    return { ok: true, method: "clipboard" };
  }

  return { ok: false, method: "unsupported" };
}
