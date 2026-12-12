import { afterEach, describe, expect, it, vi } from "vitest";
import { apiClient } from "./apiClient";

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

  it("no inventa código si error no es string", async () => {
    respond(400, { message: "Datos inválidos", data: null, error: [{ path: "name" }] });
    await expect(apiClient("/api/routines", { method: "POST", auth: false })).rejects.toMatchObject({
      status: 400,
      code: undefined,
    });
  });
});
