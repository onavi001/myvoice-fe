import { describe, expect, it } from "vitest";
import { formatListField, normalizeDayListFields, normalizeListField, parseListFieldInput } from "./listFieldInput";

describe("parseListFieldInput", () => {
  it("devuelve [] con texto vacío", () => {
    expect(parseListFieldInput("")).toEqual([]);
  });

  it("conserva espacios internos mientras el usuario escribe", () => {
    expect(parseListFieldInput("press banca, remo con barra")).toEqual(["press banca", "remo con barra"]);
  });

  it("mantiene la entrada vacía final para poder seguir escribiendo después de la coma", () => {
    expect(parseListFieldInput("pecho, ")).toEqual(["pecho", ""]);
  });
});

describe("normalizeListField", () => {
  it("recorta y elimina entradas vacías", () => {
    expect(normalizeListField([" pecho ", "", "  ", "tríceps"])).toEqual(["pecho", "tríceps"]);
  });

  it("acepta null y undefined", () => {
    expect(normalizeListField(null)).toEqual([]);
    expect(normalizeListField(undefined)).toEqual([]);
  });
});

describe("formatListField", () => {
  it("une con coma y espacio", () => {
    expect(formatListField(["a", "b"])).toBe("a, b");
    expect(formatListField(undefined)).toBe("");
  });
});

describe("normalizeDayListFields", () => {
  it("normaliza los campos del día y de cada ejercicio", () => {
    const day = normalizeDayListFields({
      dayName: "Lunes",
      musclesWorked: ["pecho ", ""],
      warmupOptions: [" trote"],
      exercises: [{ name: "Press", muscleGroup: ["pecho", " "], tips: [" codos cerrados "] }],
    });
    expect(day).toEqual({
      dayName: "Lunes",
      musclesWorked: ["pecho"],
      warmupOptions: ["trote"],
      exercises: [{ name: "Press", muscleGroup: ["pecho"], tips: ["codos cerrados"] }],
    });
  });
});
