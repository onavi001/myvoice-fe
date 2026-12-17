import { describe, expect, it } from "vitest";
import { normalizeApiErrorMessage } from "./apiErrors";

const GENERIC = "Demasiadas solicitudes. Espera unos minutos e inténtalo de nuevo.";

describe("normalizeApiErrorMessage con 429", () => {
  it("muestra el motivo del servidor: límite mensual, búsquedas del día o mensajes al asistente", () => {
    for (const message of [
      "Alcanzaste el límite mensual del plan gratis para regenerar ejercicios con IA.",
      "Has hecho muchas búsquedas de videos hoy. Inténtalo de nuevo mañana.",
      "Has enviado muchos mensajes al asistente. Espera un rato e inténtalo de nuevo.",
    ]) {
      expect(normalizeApiErrorMessage({ message, status: 429 }, "x")).toBe(message);
    }
  });

  it("sin un mensaje útil usa el aviso genérico", () => {
    for (const message of ["", "Too Many Requests", "RATE_LIMIT_EXCEEDED", "Request failed"]) {
      expect(normalizeApiErrorMessage({ message, status: 429 }, "x")).toBe(GENERIC);
    }
  });
});
