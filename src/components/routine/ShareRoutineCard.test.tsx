// Compartir la rutina con un amigo: genera el enlace y lo comparte o lo copia.
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../../models/Routine";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...a: unknown[]) => apiClient(...a),
  setUnauthorizedHandler: () => {},
}));

const { default: ShareRoutineCard } = await import("./ShareRoutineCard");
const { setupStore } = await import("../../store");

const routine = (shareCode?: string) =>
  ({ _id: "r1", userId: "u1", name: "Fuerza", days: [], shareCode }) as unknown as RoutineData;

/** La tarjeta toma el estado de compartir de la rutina en el store, como en la página. */
function renderCard(shareCode?: string) {
  const store = setupStore();
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [routine(shareCode)] });
  const view = () => {
    const current = store.getState().routine.routines[0];
    return <ShareRoutineCard routineId="r1" routineName="Fuerza" shareCode={current.shareCode} />;
  };
  const utils = render(<Provider store={store}>{view()}</Provider>);
  store.subscribe(() => utils.rerender(<Provider store={store}>{view()}</Provider>));
  return store;
}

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
    const store = renderCard();
    expect(screen.queryByRole("button", { name: "Dejar de compartir" })).toBeNull();
    await user.click(screen.getByRole("button", { name: "Compartir rutina" }));
    expect(apiClient).toHaveBeenCalledWith("/api/routines/r1/share", { method: "POST" });
    expect(await screen.findByRole("status")).toBeTruthy();
    expect(writeText).toHaveBeenCalledWith(expect.stringMatching(/\/r\/abcDEF123_-x$/));
    expect(store.getState().routine.routines[0].shareCode).toBe("abcDEF123_-x");
    expect(screen.getByRole("button", { name: "Dejar de compartir" })).toBeTruthy();
  });

  it("si no se puede crear el enlace lo dice", async () => {
    apiClient.mockRejectedValue({ message: "Sin conexión", status: 0 });
    renderCard();
    await userEvent.click(screen.getByRole("button", { name: "Compartir rutina" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Sin conexión/);
  });

  it("deja de compartir tras confirmar, y el enlace anterior deja de valer", async () => {
    const user = userEvent.setup();
    apiClient.mockResolvedValue({ shared: false });
    const store = renderCard("abcDEF123_-x");

    await user.click(screen.getByRole("button", { name: "Dejar de compartir" }));
    expect(apiClient).not.toHaveBeenCalled();
    expect(screen.getByText(/dejará de funcionar/)).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.queryByText(/dejará de funcionar/)).toBeNull();

    await user.click(screen.getByRole("button", { name: "Dejar de compartir" }));
    await user.click(screen.getByRole("button", { name: "Sí, dejar de compartir" }));
    expect(apiClient).toHaveBeenCalledWith("/api/routines/r1/share", { method: "DELETE" });
    expect((await screen.findByRole("status")).textContent).toMatch(/ya no funciona/);
    expect(store.getState().routine.routines[0].shareCode).toBeUndefined();
    expect(screen.queryByRole("button", { name: "Dejar de compartir" })).toBeNull();
  });

  it("si no se puede dejar de compartir lo dice y sigue compartida", async () => {
    const user = userEvent.setup();
    apiClient.mockRejectedValue({ message: "Sin conexión", status: 0 });
    const store = renderCard("abcDEF123_-x");

    await user.click(screen.getByRole("button", { name: "Dejar de compartir" }));
    await user.click(screen.getByRole("button", { name: "Sí, dejar de compartir" }));
    expect((await screen.findByRole("alert")).textContent).toMatch(/Sin conexión/);
    expect(store.getState().routine.routines[0].shareCode).toBe("abcDEF123_-x");
    expect(screen.getByRole("button", { name: "Dejar de compartir" })).toBeTruthy();
  });
});
