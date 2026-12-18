import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = { value: false };
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => native.value } }));
const writeFile = vi.fn();
const share = vi.fn();
vi.mock("@capacitor/filesystem", () => ({
  Filesystem: { writeFile: (...a: unknown[]) => writeFile(...a) },
  Directory: { Cache: "CACHE" },
}));
vi.mock("@capacitor/share", () => ({ Share: { share: (...a: unknown[]) => share(...a) } }));

const { saveOrShareFile } = await import("./files");

const blob = () => new Blob(["fecha,ejercicio\n"], { type: "text/csv" });

describe("saveOrShareFile", () => {
  let click: ReturnType<typeof vi.spyOn>;
  let revoke: ReturnType<typeof vi.fn<(url: string) => void>>;

  beforeEach(() => {
    vi.useFakeTimers();
    native.value = false;
    writeFile.mockReset().mockResolvedValue({ uri: "file:///cache/progreso.csv" });
    share.mockReset().mockResolvedValue(undefined);
    click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    revoke = vi.fn<(url: string) => void>();
    URL.createObjectURL = vi.fn(() => "blob:x");
    URL.revokeObjectURL = revoke;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
  });

  it("en la app de Android guarda el archivo y abre el menú de compartir (un enlace de descarga no hace nada ahí)", async () => {
    native.value = true;

    expect(await saveOrShareFile(blob(), "progreso.csv", "Progreso")).toBe("shared");

    expect(writeFile).toHaveBeenCalledWith(expect.objectContaining({ path: "progreso.csv", directory: "CACHE" }));
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ url: "file:///cache/progreso.csv" }));
    expect(click).not.toHaveBeenCalled();
  });

  it("cerrar el menú de compartir no es un error", async () => {
    native.value = true;
    share.mockRejectedValue(new Error("Share canceled"));

    expect(await saveOrShareFile(blob(), "progreso.csv", "Progreso")).toBe("cancelled");
  });

  it("otros fallos de la app sí se informan", async () => {
    native.value = true;
    writeFile.mockRejectedValue(new Error("disco lleno"));

    await expect(saveOrShareFile(blob(), "progreso.csv", "Progreso")).rejects.toThrow("disco lleno");
  });

  it("en el navegador descarga el archivo y no lo libera hasta después", async () => {
    expect(await saveOrShareFile(blob(), "progreso.csv", "Progreso")).toBe("downloaded");

    expect(click).toHaveBeenCalledTimes(1);
    expect(revoke).not.toHaveBeenCalled();
    vi.advanceTimersByTime(60_000);
    expect(revoke).toHaveBeenCalledWith("blob:x");
  });
});
