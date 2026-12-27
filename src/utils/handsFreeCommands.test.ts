import { describe, expect, it } from "vitest";
import { parseHandsFreeCommand } from "./handsFreeCommands";

describe("parseHandsFreeCommand", () => {
  it("entiende los comandos con y sin acentos, mayúsculas o signos", () => {
    expect(parseHandsFreeCommand(["Listo"])).toBe("done");
    expect(parseHandsFreeCommand(["¡ya terminé!"])).toBe("done");
    expect(parseHandsFreeCommand(["hecho"])).toBe("done");
    expect(parseHandsFreeCommand(["siguiente"])).toBe("next");
    expect(parseHandsFreeCommand(["Próximo ejercicio"])).toBe("next");
    expect(parseHandsFreeCommand(["anterior"])).toBe("previous");
    expect(parseHandsFreeCommand(["atrás"])).toBe("previous");
    expect(parseHandsFreeCommand(["repite"])).toBe("repeat");
    expect(parseHandsFreeCommand(["otra vez"])).toBe("repeat");
    expect(parseHandsFreeCommand(["Más tiempo"])).toBe("moreTime");
    expect(parseHandsFreeCommand(["dame más descanso"])).toBe("moreTime");
    expect(parseHandsFreeCommand(["espera"])).toBe("moreTime");
  });

  it("«ya» solo cuenta si es lo único que se dijo", () => {
    expect(parseHandsFreeCommand(["ya"])).toBe("done");
    expect(parseHandsFreeCommand(["ya mero"])).toBeNull();
  });

  it("ignora frases largas: conversación, la tele o la propia voz de Happy", () => {
    expect(parseHandsFreeCommand(["Siguiente: Fondos, 4 series de 8 repeticiones"])).toBeNull();
    expect(parseHandsFreeCommand(["oye ya está listo lo de la comida"])).toBeNull();
    expect(parseHandsFreeCommand(["hola"])).toBeNull();
  });

  it("revisa las alternativas del reconocedor en orden", () => {
    expect(parseHandsFreeCommand(["listón", "listo"])).toBe("done");
    expect(parseHandsFreeCommand(["", "siguiente"])).toBe("next");
    expect(parseHandsFreeCommand([])).toBeNull();
  });

  it("no confunde palabras que contienen un comando", () => {
    expect(parseHandsFreeCommand(["listón"])).toBeNull();
    expect(parseHandsFreeCommand(["deshecho"])).toBeNull();
  });
});
