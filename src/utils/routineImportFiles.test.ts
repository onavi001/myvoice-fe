import { describe, expect, it } from "vitest";
import { MAX_IMPORT_TEXT_LENGTH, prepareRoutineImportFiles } from "./routineImportFiles";

const txt = (name: string, size: number) => new File(["a".repeat(size)], name, { type: "text/plain" });

describe("prepareRoutineImportFiles", () => {
  it("manda como mucho el texto que el servidor usa, aunque los archivos sean grandes", async () => {
    const { extractedText, fileNames } = await prepareRoutineImportFiles([
      txt("uno.txt", 1_500_000),
      txt("dos.txt", 1_500_000),
    ]);
    expect(MAX_IMPORT_TEXT_LENGTH).toBe(50_000);
    expect(extractedText.length).toBe(MAX_IMPORT_TEXT_LENGTH);
    expect(extractedText.startsWith("--- uno.txt ---\naaa")).toBe(true);
    expect(fileNames).toEqual(["uno.txt", "dos.txt"]);
  });

  it("un texto corto se manda completo", async () => {
    const { extractedText } = await prepareRoutineImportFiles([txt("rutina.txt", 120)]);
    expect(extractedText).toBe(`--- rutina.txt ---\n${"a".repeat(120)}`);
  });
});
