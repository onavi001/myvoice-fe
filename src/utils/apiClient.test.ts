import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./apiClient";
import { normalizeApiErrorMessage } from "./apiErrors";

const respond = (status: number, body: unknown) =>
  vi
    .spyOn(globalThis, "fetch")
    .mockResolvedValue(new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } }));

describe("apiClient", () => {
  afterEach(() => vi.restoreAllMocks());

  it("desenvuelve data del formato estándar", async () => {
    respond(200, { message: "ok", data: { content: "hola" }, error: null });
    expect(await apiClient("/api/chatBot", { auth: false })).toEqual({ content: "hola" });
  });

  it("en error expone message, status y el código del backend", async () => {
    respond(429, { message: "Límite mensual gratis alcanzado", data: null, error: "AI_QUOTA_EXCEEDED" });
    await expect(apiClient("/api/routines/generate", { method: "POST", auth: false })).rejects.toEqual({
      message: "Límite mensual gratis alcanzado",
      status: 429,
      code: "AI_QUOTA_EXCEEDED",
    });
  });

  it("sin conexión rechaza con un mensaje en español que se puede mostrar tal cual", async () => {
    vi.spyOn(globalThis, "fetch").mockRejectedValue(new TypeError("Failed to fetch"));
    const error = await apiClient("/api/feedback", { method: "POST", auth: false }).catch((e: unknown) => e);
    expect(error).toEqual({
      message: "No hay conexión con el servidor. Comprueba tu internet.",
      status: undefined,
      code: "NETWORK_ERROR",
    });
    // Las operaciones largas de IA siguen explicando el fallo a su manera.
    expect(normalizeApiErrorMessage(error, "x", { aiLongRunning: true })).toBe(
      "No se pudo completar la solicitud. Comprueba tu conexión e inténtalo de nuevo."
    );
  });

  it("no inventa código si error no es string", async () => {
    respond(400, { message: "Datos inválidos", data: null, error: [{ path: "name" }] });
    await expect(apiClient("/api/routines", { method: "POST", auth: false })).rejects.toMatchObject({
      status: 400,
      code: undefined,
    });
  });
  it("si la respuesta llega cortada, rechaza con el aviso de conexión y no con un error de JSON", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response('{"message":"ok","data":{"cont', { status: 200, headers: { "content-type": "application/json" } })
    );
    await expect(apiClient("/api/routines", { auth: false })).rejects.toEqual({
      message: "No hay conexión con el servidor. Comprueba tu internet.",
      status: undefined,
      code: "NETWORK_ERROR",
    });
  });

  it("un error del servidor con cuerpo ilegible conserva su estado", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(
      new Response("<html>", {
        status: 502,
        statusText: "Bad Gateway",
        headers: { "content-type": "application/json" },
      })
    );
    await expect(apiClient("/api/routines", { auth: false })).rejects.toMatchObject({
      message: "Bad Gateway",
      status: 502,
    });
  });

  it("el tiempo límite también cuenta mientras llega el cuerpo", async () => {
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_url, init) => {
      const signal = (init as RequestInit).signal;
      const body = new ReadableStream({
        start(controller) {
          controller.enqueue(new TextEncoder().encode('{"data":'));
          signal?.addEventListener("abort", () => controller.error(new DOMException("aborted", "AbortError")));
        },
      });
      return new Response(body, { status: 200, headers: { "content-type": "application/json" } });
    });
    await expect(apiClient("/api/routines/generate", { auth: false, timeoutMs: 20 })).rejects.toEqual({
      message: "La solicitud tardó demasiado tiempo",
      status: 408,
    });
  });

  /** fetch que no responde hasta que se aborta, como con mala señal. */
  const hangUntilAborted = () =>
    vi.spyOn(globalThis, "fetch").mockImplementation(
      (_url, init) =>
        new Promise((_resolve, reject) => {
          (init as RequestInit).signal?.addEventListener("abort", () =>
            reject(new DOMException("aborted", "AbortError"))
          );
        })
    );

  it("sin tiempo límite propio, una petición colgada termina con el aviso de que tardó demasiado", async () => {
    vi.useFakeTimers();
    try {
      hangUntilAborted();
      const result = apiClient("/api/routines", { auth: false });
      const outcome = expect(result).rejects.toEqual({ message: "La solicitud tardó demasiado tiempo", status: 408 });
      await vi.advanceTimersByTimeAsync(60_000);
      await outcome;
    } finally {
      vi.useRealTimers();
    }
  });

  it("la señal del que llama sigue cancelando la petición", async () => {
    hangUntilAborted();
    const controller = new AbortController();
    const result = apiClient("/api/routines/session-plan", { auth: false, signal: controller.signal });
    controller.abort();
    await expect(result).rejects.toMatchObject({ status: 408 });
  });

  it("con tiempo límite propio, la señal del que llama también cancela", async () => {
    hangUntilAborted();
    const controller = new AbortController();
    const result = apiClient("/api/routines/generate", { auth: false, timeoutMs: 90_000, signal: controller.signal });
    controller.abort();
    await expect(result).rejects.toMatchObject({ status: 408 });
  });
});
