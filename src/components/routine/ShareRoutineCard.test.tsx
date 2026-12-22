// Compartir la rutina con un amigo: genera el enlace y lo comparte o lo copia.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { default: ShareRoutineCard } = await import("./ShareRoutineCard");

describe("compartir rutina", () => {
  beforeEach(() => {
    apiClient.mockReset();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("crea el enlace y lo copia si el navegador no puede compartir", async () => {
    const user = userEvent.setup();
    const writeText = vi.spyOn(navigator.clipboard, "writeText").mockResolvedValue();
    apiClient.mockResolvedValue({ shareCode: "abcDEF123_-x" });
    render(<ShareRoutineCard routineId="r1" routineName="Fuerza" />);
    await user.click(screen.getByRole("button", { name: "Compartir rutina" }));
    expect(apiClient).toHaveBeenCalledWith("/api/routines/r1/share", { method: "POST" });
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/r\/abcDEF123_-x$/));
  });

  it("si no se puede crear el enlace lo dice", async () => {
    apiClient.mockRejectedValue({ message: "Sin conexión", status: 0 });
    render(<ShareRoutineCard routineId="r1" routineName="Fuerza" />);
    await userEvent.click(screen.getByRole("button", { name: "Compartir rutina" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Sin conexión/);
  });
});
