import { beforeEach, describe, expect, it } from "vitest";
import { clearAuthToken, readAuthToken, saveAuthToken } from "./tokenStorage";

const setLegacyCookie = (value: string) => {
  document.cookie = `token=${encodeURIComponent(value)}; path=/`;
};
const hasLegacyCookie = () => document.cookie.split("; ").some((c) => c.startsWith("token="));

describe("tokenStorage", () => {
  beforeEach(() => {
    localStorage.clear();
    document.cookie = "token=; Max-Age=0; path=/";
  });

  it("devuelve null sin token", () => {
    expect(readAuthToken()).toBeNull();
  });

  it("guarda y lee el token desde localStorage", () => {
    saveAuthToken("abc.def.ghi");
    expect(readAuthToken()).toBe("abc.def.ghi");
    expect(localStorage.getItem("token")).toBe("abc.def.ghi");
  });

  it("migra el token de la cookie legacy a localStorage y borra la cookie", () => {
    setLegacyCookie("legacy.jwt.token");
    expect(readAuthToken()).toBe("legacy.jwt.token");
    expect(localStorage.getItem("token")).toBe("legacy.jwt.token");
    expect(hasLegacyCookie()).toBe(false);
  });

  it("prefiere localStorage sobre la cookie legacy y limpia la cookie", () => {
    localStorage.setItem("token", "nuevo");
    setLegacyCookie("viejo");
    expect(readAuthToken()).toBe("nuevo");
    expect(hasLegacyCookie()).toBe(false);
  });

  it("al guardar un token renovado reemplaza el anterior", () => {
    saveAuthToken("viejo");
    saveAuthToken("renovado");
    expect(readAuthToken()).toBe("renovado");
  });

  it("clearAuthToken borra localStorage y la cookie legacy", () => {
    saveAuthToken("abc");
    setLegacyCookie("abc");
    clearAuthToken();
    expect(readAuthToken()).toBeNull();
    expect(hasLegacyCookie()).toBe(false);
  });
});
