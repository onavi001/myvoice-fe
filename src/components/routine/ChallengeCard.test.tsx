import { act, cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));
const shareMedalAchievement = vi.fn<(achievement: unknown) => Promise<{ ok: boolean; method: string }>>(async () => ({
  ok: true,
  method: "share",
}));
vi.mock("../../utils/medalShare/shareMedalAchievement", () => ({
  shareMedalAchievement: (achievement: unknown) => shareMedalAchievement(achievement),
}));

const requestNudgePermission = vi.fn(async () => {});
vi.mock("../../utils/firstWeekNudges", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../../utils/firstWeekNudges")>()),
  requestNudgePermission: () => requestNudgePermission(),
}));

const { setupStore } = await import("../../store");
const { default: ChallengeCard } = await import("./ChallengeCard");

const DAY = 24 * 60 * 60 * 1000;
const daysAgo = (n: number) => new Date(Date.now() - n * DAY);
const enrolled = (startedDaysAgo: number) => ({
  challenge: { startedAt: daysAgo(startedDaysAgo).toISOString(), days: 30, goal: 12 },
});

let seq = 0;
const doneOn = (date: Date) => ({
  _id: `p${++seq}`,
  routineId: "r1",
  dayId: "d1",
  exerciseId: `e${seq}`,
  date: date.toISOString(),
  completed: true,
});

/** Backend falso: GET devuelve `current`; POST /start y DELETE lo cambian, como el real. */
let current: { challenge: unknown } = { challenge: null };
let failStart = false;
function fakeBackend(url: string, options: { method?: string } = {}) {
  const method = options.method ?? "GET";
  if (url === "/api/challenge" && method === "GET") return Promise.resolve(current);
  if (url === "/api/challenge/start" && method === "POST") {
    if (failStart) return Promise.reject({ message: "Sin conexión", status: 0 });
    current = { challenge: { startedAt: new Date().toISOString(), days: 30, goal: 12 } };
    return Promise.resolve(current);
  }
  if (url === "/api/challenge" && method === "DELETE") {
    current = { challenge: null };
    return Promise.resolve(current);
  }
  return Promise.reject(new Error(`inesperado: ${method} ${url}`));
}

function renderCard(progress: unknown[] = [], props: { hideInvite?: boolean } = {}) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: progress });
  render(
    <Provider store={store}>
      <ChallengeCard {...props} />
    </Provider>
  );
  return store;
}

beforeEach(() => {
  apiClient.mockReset();
  apiClient.mockImplementation(fakeBackend);
  shareMedalAchievement.mockClear();
  requestNudgePermission.mockClear();
  current = { challenge: null };
  failStart = false;
  localStorage.clear();
});

afterEach(() => {
  cleanup();
});

describe("ChallengeCard", () => {
  it("invita al reto y al empezar muestra el día 1 y la cuenta en cero", async () => {
    const user = userEvent.setup();
    renderCard();

    await user.click(await screen.findByRole("button", { name: "Empezar el reto" }));

    expect(apiClient).toHaveBeenCalledWith("/api/challenge/start", { method: "POST" });
    expect(await screen.findByText("Día 1 de 30 · 0 de 12 días")).toBeTruthy();
    // Buen momento para pedir permiso: acaba de decidir que quiere los recordatorios del reto.
    expect(requestNudgePermission).toHaveBeenCalledTimes(1);
    expect(screen.getByText("Tu primer entreno del reto puede ser hoy.")).toBeTruthy();
    expect(screen.getByRole("progressbar", { name: "Días entrenados del reto" }).getAttribute("aria-valuenow")).toBe(
      "0"
    );
  });

  it("cuenta los días entrenados desde que te apuntaste", async () => {
    current = enrolled(3);
    renderCard([doneOn(daysAgo(5)), doneOn(daysAgo(2)), doneOn(daysAgo(1)), doneOn(daysAgo(1))]);

    expect(await screen.findByText("Día 4 de 30 · 2 de 12 días")).toBeTruthy();
    expect(screen.getByText("Vas 2 de 12. Unas 3 veces por semana y llegas.")).toBeTruthy();
  });

  it("si no puede empezar lo dice", async () => {
    const user = userEvent.setup();
    failStart = true;
    renderCard();

    await user.click(await screen.findByRole("button", { name: "Empezar el reto" }));

    expect((await screen.findByRole("alert")).textContent).toBe("Sin conexión");
    expect(screen.getByRole("button", { name: "Empezar el reto" })).toBeTruthy();
    expect(requestNudgePermission).not.toHaveBeenCalled();
  });

  it("«Ahora no» esconde la invitación también al volver", async () => {
    const user = userEvent.setup();
    renderCard();

    await user.click(await screen.findByRole("button", { name: "Ahora no" }));
    expect(screen.queryByRole("button", { name: "Empezar el reto" })).toBeNull();

    cleanup();
    renderCard();
    await act(async () => {});
    expect(screen.queryByRole("button", { name: "Empezar el reto" })).toBeNull();
  });

  it("con hideInvite no invita, pero un reto empezado se sigue viendo", async () => {
    renderCard([], { hideInvite: true });
    await act(async () => {});
    expect(screen.queryByRole("button", { name: "Empezar el reto" })).toBeNull();

    cleanup();
    current = enrolled(0);
    renderCard([], { hideInvite: true });
    expect(await screen.findByText("Día 1 de 30 · 0 de 12 días")).toBeTruthy();
  });

  it("muestra el calendario y deja el reto tras confirmar", async () => {
    const user = userEvent.setup();
    current = enrolled(2);
    renderCard([doneOn(daysAgo(1))]);

    const toggle = await screen.findByRole("button", { name: "Ver calendario" });
    expect(toggle.getAttribute("aria-expanded")).toBe("false");
    await user.click(toggle);
    expect(toggle.getAttribute("aria-expanded")).toBe("true");
    const calendar = screen.getByRole("list", { name: "Calendario del reto" });
    expect(within(calendar).getAllByRole("listitem")).toHaveLength(30);
    expect(within(calendar).getByLabelText("Día 2: entrenado")).toBeTruthy();
    expect(within(calendar).getByLabelText("Día 3: hoy, sin entrenar")).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Dejar el reto" }));
    await user.click(screen.getByRole("button", { name: "Sí, dejarlo" }));

    expect(apiClient).toHaveBeenCalledWith("/api/challenge", { method: "DELETE" });
    await vi.waitFor(() => expect(screen.queryByText(/Día 3 de 30/)).toBeNull());
    expect(screen.queryByRole("button", { name: "Empezar el reto" })).toBeNull();
  });

  it("al completarlo se puede compartir y empezar otro", async () => {
    const user = userEvent.setup();
    current = enrolled(25);
    renderCard(Array.from({ length: 12 }, (_, i) => doneOn(daysAgo(24 - i * 2))));

    expect(await screen.findByText("¡Reto completado! Entrenaste 12 días en 30: eso ya es un hábito.")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Compartir medalla Reto de 30 días" }));
    expect(shareMedalAchievement).toHaveBeenCalledWith(expect.objectContaining({ id: "challenge_30", unlocked: true }));

    await user.click(screen.getByRole("button", { name: "Empezar otro reto" }));
    expect(await screen.findByText(/^Día 1 de 30/)).toBeTruthy();
  });

  it("si terminó sin completar ofrece empezar de nuevo o cerrarlo", async () => {
    const user = userEvent.setup();
    current = enrolled(32);
    renderCard([doneOn(daysAgo(30))]);

    expect(await screen.findByText("Tu reto terminó con 1 de 12 días. Cada uno contó: ¿vamos por otro?")).toBeTruthy();
    await user.click(screen.getByRole("button", { name: "Cerrar el reto" }));

    expect(apiClient).toHaveBeenCalledWith("/api/challenge", { method: "DELETE" });
  });
});
