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
});
