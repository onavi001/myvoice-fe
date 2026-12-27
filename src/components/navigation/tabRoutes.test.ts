import { describe, expect, it } from "vitest";
import { activeTab, showTabBar } from "./tabRoutes";

describe("pestañas", () => {
  it("marca la pestaña de cada pantalla", () => {
    expect(activeTab("/routine")).toBe("routine");
    expect(activeTab("/home")).toBe("routine");
    expect(activeTab("/progress")).toBe("progress");
    expect(activeTab("/mas")).toBe("more");
    // Lo que se abre desde «Más» sigue marcando «Más».
    for (const path of [
      "/profile/edit",
      "/tu-opinion",
      "/my-coach",
      "/become-coach",
      "/coach",
      "/coach/client/1",
      "/admin",
    ]) {
      expect(activeTab(path)).toBe("more");
    }
  });

  it("se oculta en los flujos con botones propios abajo (crear o editar rutina)", () => {
    expect(showTabBar("/routine")).toBe(true);
    expect(showTabBar("/mas")).toBe(true);
    expect(showTabBar("/routine-AI")).toBe(false);
    expect(showTabBar("/routine-form")).toBe(false);
    expect(showTabBar("/routine-edit/r1")).toBe(false);
    expect(showTabBar("/routine-edit/r1/videos/0/1")).toBe(false);
  });
});
