export type PreparedRoutineImport = {
  extractedText: string;
  fileNames: string[];
};

export const MAX_IMPORT_FILES = 4;
const MAX_PDF_PAGES = 10;
/**
 * El servidor solo usa los primeros 50 000 caracteres (ver myvoice-be, routineAiService). Mandar más solo gasta
 * datos móviles, y por encima de 4,5 MB Vercel rechaza la petición entera.
 */
export const MAX_IMPORT_TEXT_LENGTH = 50_000;

function readFileAsText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error(`No se pudo leer ${file.name}`));
    reader.readAsText(file);
  });
}

async function loadPdfDocument(file: File) {
  const pdfjs = await import("pdfjs-dist");
  pdfjs.GlobalWorkerOptions.workerSrc = new URL("pdfjs-dist/build/pdf.worker.min.mjs", import.meta.url).toString();
  const data = new Uint8Array(await file.arrayBuffer());
  return pdfjs.getDocument({ data }).promise;
}

export async function extractPdfText(file: File): Promise<string> {
  const pdf = await loadPdfDocument(file);
  const pageCount = Math.min(pdf.numPages, MAX_PDF_PAGES);
  const chunks: string[] = [];

  for (let pageNum = 1; pageNum <= pageCount; pageNum += 1) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();
    const pageText = content.items
      .map((item) => ("str" in item && typeof item.str === "string" ? item.str : ""))
      .join(" ")
      .replace(/\s+/g, " ")
      .trim();
    if (pageText) chunks.push(pageText);
  }

  return chunks.join("\n\n");
}

/** Tipo de archivo por MIME o por extensión (sin distinguir mayúsculas: Android a veces no da el MIME). */
export function importFileKind(file: File): "pdf" | "txt" | null {
  const name = file.name.toLowerCase();
  if (file.type === "application/pdf" || name.endsWith(".pdf")) return "pdf";
  if (file.type === "text/plain" || name.endsWith(".txt")) return "txt";
  return null;
}

/** Error de un archivo suelto (tipo o tamaño), o null si se puede importar. */
export function validateImportFile(file: File): string | null {
  const kind = importFileKind(file);
  if (kind === "pdf" && file.size > 15 * 1024 * 1024) return `"${file.name}" supera 15 MB.`;
  if (kind === "txt" && file.size > 2 * 1024 * 1024) return `"${file.name}" supera 2 MB.`;
  if (!kind) return `"${file.name}" no es compatible. Usa PDF o TXT.`;
  return null;
}

export function validateImportFiles(files: File[]): string | null {
  if (files.length === 0) return "Selecciona al menos un archivo.";
  if (files.length > MAX_IMPORT_FILES) return `Máximo ${MAX_IMPORT_FILES} archivos por importación.`;
  for (const file of files) {
    const error = validateImportFile(file);
    if (error) return error;
  }
  return null;
}

export async function prepareRoutineImportFiles(files: File[]): Promise<PreparedRoutineImport> {
  const validationError = validateImportFiles(files);
  if (validationError) throw new Error(validationError);

  const textParts: string[] = [];
  const fileNames: string[] = [];

  for (const file of files) {
    fileNames.push(file.name);

    if (importFileKind(file) === "pdf") {
      const pdfText = await extractPdfText(file);
      if (pdfText.trim()) textParts.push(`--- ${file.name} ---\n${pdfText}`);
    } else {
      const txt = (await readFileAsText(file)).trim();
      if (txt) textParts.push(`--- ${file.name} ---\n${txt}`);
    }
  }

  const extractedText = textParts.join("\n\n").trim().slice(0, MAX_IMPORT_TEXT_LENGTH);

  if (!extractedText) {
    throw new Error("No se detectó contenido útil. Prueba otro PDF o un documento con texto.");
  }

  return { extractedText, fileNames };
}
