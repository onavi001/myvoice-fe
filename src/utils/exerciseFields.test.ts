import { describe, expect, it } from "vitest";
import { formatRest, parseRestSeconds } from "./exerciseFields";

describe("parseRestSeconds", () => {
  it.each([
    ["90", 90],
    [" 90 ", 90],
    ["90s", 90],
    ["90 s", 90],
    ["90 seg", 90],
    ["90 segundos", 90],
    ["1 min", 60],
    ["2 minutos", 120],
    ["1.5 min", 90],
    ["1,5 min", 90],
    ["1:30", 90],
    ["0", 0],
    [120, 120],
  ])("%s → %s s", (input, seconds) => {
    expect(parseRestSeconds(input)).toBe(seconds);
  });

  it.each(["", "  ", "1-2 min", "un rato", "1:75", "-30", "90 horas", undefined, null])(
    "%s no es un descanso válido",
    (input) => {
      expect(parseRestSeconds(input)).toBeNull();
    }
  );
});

describe("formatRest", () => {
  it("muestra los segundos o el texto original si no se entiende", () => {
    expect(formatRest("1:30")).toBe("90 s");
    expect(formatRest("60")).toBe("60 s");
    expect(formatRest("1-2 min")).toBe("1-2 min");
  });
});
