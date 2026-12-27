import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("./apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

let native = false;
vi.mock("@capacitor/core", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@capacitor/core")>();
  return {
    ...actual,
    Capacitor: {
      ...actual.Capacitor,
      isNativePlatform: () => native,
      getPlatform: () => (native ? "android" : "web"),
    },
  };
});
vi.mock("@capacitor/app", () => ({ App: { getInfo: async () => ({ version: "1.1.36" }) } }));

const { reportClientError, installGlobalErrorReporting, resetErrorReporterForTests, MAX_REPORTS_PER_SESSION } =
  await import("./errorReporter");

const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

const sentBodies = () =>
  apiClient.mock.calls.map(([, options]) => JSON.parse((options as { body: string }).body) as Record<string, unknown>);

beforeEach(() => {
  apiClient.mockReset();
  apiClient.mockResolvedValue(null);
  native = false;
  resetErrorReporterForTests();
  window.history.replaceState(null, "", "/routine/abc");
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe("reportClientError", () => {
  it("envía el error sin sesión, con la ruta y la plataforma web", async () => {
    const error = new TypeError("Cannot read properties of undefined (reading 'sets')");

    await reportClientError(error, "render");

    expect(apiClient).toHaveBeenCalledTimes(1);
    const [url, options] = apiClient.mock.calls[0];
    expect(url).toBe("/api/client-errors");
    expect(options).toMatchObject({ method: "POST", auth: false });
    expect(sentBodies()[0]).toMatchObject({
      message: "TypeError: Cannot read properties of undefined (reading 'sets')",
      source: "render",
      page: "/routine/abc",
      platform: "web",
    });
    expect(sentBodies()[0].stack).toContain("errorReporter.test");
    expect(sentBodies()[0]).not.toHaveProperty("appVersion");
  });

  it("en Android manda la versión de la app", async () => {
    native = true;

    await reportClientError(new Error("boom"), "error");

    expect(sentBodies()[0]).toMatchObject({ message: "Error: boom", platform: "android", appVersion: "1.1.36" });
  });

  it("acepta textos y objetos raros sin romperse", async () => {
    await reportClientError("algo falló", "promise");
    await reportClientError({ foo: 1 }, "promise");
    await reportClientError(undefined, "promise");

    expect(sentBodies().map((b) => b.message)).toEqual(["algo falló", '{"foo":1}', "Error desconocido"]);
  });

  it("no repite el mismo error en la sesión y para después del tope", async () => {
    await reportClientError(new Error("igual"), "error");
    await reportClientError(new Error("igual"), "error");
    expect(apiClient).toHaveBeenCalledTimes(1);

    for (let i = 0; i < MAX_REPORTS_PER_SESSION + 5; i += 1) await reportClientError(new Error(`e${i}`), "error");
    expect(apiClient).toHaveBeenCalledTimes(MAX_REPORTS_PER_SESSION);
  });

  it("ignora el ruido: errores de la API ya manejados, cancelaciones y avisos del navegador", async () => {
    await reportClientError({ message: "Sin conexión", status: 0 }, "promise");
    await reportClientError(new DOMException("The user aborted a request.", "AbortError"), "promise");
    await reportClientError(new Error("ResizeObserver loop completed with undelivered notifications."), "error");
    await reportClientError("Script error.", "error");

    expect(apiClient).not.toHaveBeenCalled();
  });

  it("si el envío falla no lanza nada", async () => {
    apiClient.mockRejectedValueOnce(new Error("offline"));

    await expect(reportClientError(new Error("x"), "error")).resolves.toBeUndefined();
  });
});

describe("installGlobalErrorReporting", () => {
  it("envía los errores sin capturar y las promesas rechazadas, pero no los de scripts de terceros", async () => {
    const uninstall = installGlobalErrorReporting();

    window.dispatchEvent(new ErrorEvent("error", { error: new Error("sin capturar"), message: "sin capturar" }));
    const rejection = new Event("unhandledrejection") as Event & { reason?: unknown };
    rejection.reason = new Error("promesa");
    window.dispatchEvent(rejection);
    window.dispatchEvent(
      new ErrorEvent("error", {
        message: "adsbygoogle.push() error",
        filename: "https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js",
      })
    );
    await flush();
    uninstall();
    window.dispatchEvent(new ErrorEvent("error", { message: "ya desinstalado" }));
    await flush();

    expect(sentBodies().map((b) => [b.message, b.source])).toEqual([
      ["Error: sin capturar", "error"],
      ["Error: promesa", "promise"],
    ]);
  });
});
