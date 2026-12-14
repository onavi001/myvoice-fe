import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const native = { isNative: false };
vi.mock("@capacitor/core", () => ({ Capacitor: { isNativePlatform: () => native.isNative } }));
const shareSheet = vi.fn();
vi.mock("@capacitor/share", () => ({ Share: { share: (...a: unknown[]) => shareSheet(...a) } }));
vi.mock("@capacitor/filesystem", () => ({
  Directory: { Cache: "CACHE" },
  Filesystem: { writeFile: async () => ({ uri: "file:///cache/medalla.png" }) },
}));

const { sharePngBlob } = await import("./sharePngBlob");

const options = () => ({
  blob: new Blob(["png"], { type: "image/png" }),
  filename: "medalla.png",
  title: "Medalla",
  shareText: "¡Gané una medalla!",
  dialogTitle: "Compartir medalla",
});

type NavigatorPatch = {
  share?: (data: ShareData) => Promise<void>;
  canShare?: (data: ShareData) => boolean;
  clipboard?: { writeText: (text: string) => Promise<void> };
};

function patchNavigator(patch: NavigatorPatch) {
  for (const [key, value] of Object.entries(patch)) {
    Object.defineProperty(navigator, key, { value, configurable: true, writable: true });
  }
}

let downloads: string[];

beforeEach(() => {
  native.isNative = false;
  shareSheet.mockReset();
  downloads = [];
  URL.createObjectURL = vi.fn(() => "blob:medalla");
  URL.revokeObjectURL = vi.fn();
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (this: HTMLAnchorElement) {
    downloads.push(this.download);
  });
});

afterEach(() => {
  vi.restoreAllMocks();
  for (const key of ["share", "canShare", "clipboard"]) {
    delete (navigator as unknown as Record<string, unknown>)[key];
  }
});

describe("sharePngBlob", () => {
  it("si el navegador no comparte archivos, descarga la imagen en vez de compartir solo el texto", async () => {
    const share = vi.fn(async () => {});
    const writeText = vi.fn(async () => {});
    patchNavigator({ share, canShare: () => false, clipboard: { writeText } });

    const result = await sharePngBlob(options());

    expect(share).not.toHaveBeenCalled();
    expect(downloads).toEqual(["medalla.png"]);
    expect(writeText).toHaveBeenCalledWith("¡Gané una medalla!");
    expect(result).toEqual({ ok: true, method: "download" });
  });

  it("no revoca el enlace de descarga hasta que el navegador tuvo tiempo de usarlo", async () => {
    vi.useFakeTimers();
    try {
      await sharePngBlob(options());
      expect(downloads).toEqual(["medalla.png"]);
      await vi.advanceTimersByTimeAsync(1000);
      expect(URL.revokeObjectURL).not.toHaveBeenCalled();
      await vi.advanceTimersByTimeAsync(60_000);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith("blob:medalla");
    } finally {
      vi.useRealTimers();
    }
  });

  it("comparte el archivo cuando el navegador puede", async () => {
    const share = vi.fn(async () => {});
    patchNavigator({ share, canShare: () => true });

    expect(await sharePngBlob(options())).toEqual({ ok: true, method: "file" });
    expect(share).toHaveBeenCalledWith(expect.objectContaining({ files: [expect.any(File)] }));
    expect(downloads).toEqual([]);
  });

  it("si no se puede copiar el texto, la imagen descargada sigue contando como éxito", async () => {
    patchNavigator({ clipboard: { writeText: async () => Promise.reject(new Error("NotAllowedError")) } });
    expect(await sharePngBlob(options())).toEqual({ ok: true, method: "download" });
    expect(downloads).toEqual(["medalla.png"]);
  });

  it("en la app, cancelar el menú de compartir no es un error", async () => {
    native.isNative = true;
    shareSheet.mockRejectedValue(new Error("Share canceled"));
    expect(await sharePngBlob(options())).toEqual({ ok: false, method: "cancelled" });
  });

  it("en la app, un fallo al compartir se devuelve con su mensaje", async () => {
    native.isNative = true;
    shareSheet.mockRejectedValue(new Error("No hay apps para compartir"));
    expect(await sharePngBlob(options())).toEqual({
      ok: false,
      method: "error",
      message: "No se pudo compartir la imagen: No hay apps para compartir",
    });
  });
});
