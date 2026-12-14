import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider, useSelector } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { IExercise } from "../../models/Exercise";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../../store");
type Store = ReturnType<typeof setupStore>;
type State = ReturnType<Store["getState"]>;
const { default: VideoPlayer } = await import("./VideoPlayer");

const embed = (id: string) => `https://www.youtube.com/embed/${id}`;
const video = (id: string, isCurrent = false) => ({ _id: id, url: embed(`video${id}00000`), isCurrent });

function seed(videos: { _id: string; url: string; isCurrent: boolean }[]) {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({
    type: "routine/fetchRoutines/fulfilled",
    payload: [
      {
        _id: "r1",
        name: "Fuerza",
        days: [{ _id: "d1", dayName: "Lunes", exercises: [{ _id: "e1", name: "Sentadilla", videos }] }],
      },
    ],
  });
  return store;
}

/** El reproductor recibe el ejercicio del store, como en la tarjeta de ejercicio. */
function Player() {
  const exercise = useSelector((s: State) => s.routine.routines[0].days[0].exercises[0]) as IExercise;
  return <VideoPlayer exercise={exercise} routineId="r1" dayId="d1" exerciseId="e1" />;
}

function renderPlayer(store: Store) {
  render(
    <Provider store={store}>
      <Player />
    </Provider>
  );
}

const iframeSrc = () => screen.getByTitle("Demostración de Sentadilla").getAttribute("src");

/** Backend falso de videos: crea uno nuevo por cada POST y devuelve los del ejercicio en el PUT. */
function fakeVideosBackend(initial: { _id: string; url: string; isCurrent: boolean }[]) {
  const byId = new Map(initial.map((v) => [v._id, v]));
  let next = 1;
  apiClient.mockImplementation(async (url: string, init?: { method?: string; body?: string }) => {
    const body = JSON.parse(init?.body ?? "{}");
    if (url === "/api/videos") {
      const created = { _id: `n${next++}`, ...body };
      byId.set(created._id, created);
      return { _id: created._id };
    }
    if (url === "/api/exercises/e1") return { videos: (body.videos as string[]).map((id) => byId.get(id)) };
    throw new Error(`inesperado: ${url}`);
  });
}

describe("VideoPlayer", () => {
  beforeEach(() => {
    apiClient.mockReset();
  });
  afterEach(cleanup);

  it("no reinicia el video cuando la rutina guarda otra cosa", () => {
    const store = seed([video("1", true)]);
    renderPlayer(store);
    expect(iframeSrc()).toBe(video("1").url);

    act(() => {
      store.dispatch({ type: "routine/updateExercise/pending", meta: { arg: {} } });
    });
    expect(store.getState().routine.loading).toBe(true);
    expect(screen.queryByText("Cargando video...")).toBeNull();
    expect(iframeSrc()).toBe(video("1").url);
  });

  it("muestra que busca videos solo para este ejercicio", () => {
    const store = seed([video("1", true)]);
    renderPlayer(store);
    act(() => {
      store.dispatch({
        type: "routine/setExerciseVideos/pending",
        meta: { arg: { routineId: "r1", dayId: "d1", exerciseId: "e1", videos: [] } },
      });
    });
    expect(screen.getByText("Buscando videos...")).toBeTruthy();
  });

  it("si ningún video está marcado como actual, Siguiente pasa al segundo", async () => {
    const videos = [video("1"), video("2"), video("3")];
    fakeVideosBackend(videos);
    const store = seed(videos);
    renderPlayer(store);
    expect(iframeSrc()).toBe(video("1").url);

    await userEvent.click(screen.getByRole("button", { name: "Siguiente video" }));
    await vi.waitFor(() => expect(iframeSrc()).toBe(video("2").url));
    await userEvent.click(screen.getByRole("button", { name: "Video anterior" }));
    await vi.waitFor(() => expect(iframeSrc()).toBe(video("1").url));
    // Desde el primero, Anterior vuelve al último.
    await userEvent.click(screen.getByRole("button", { name: "Video anterior" }));
    await vi.waitFor(() => expect(iframeSrc()).toBe(video("3").url));
  });

  it("mantiene el video visible mientras cambia al siguiente", async () => {
    const videos = [video("1", true), video("2")];
    fakeVideosBackend(videos);
    const backend = apiClient.getMockImplementation()!;
    let held = true;
    const pending: (() => void)[] = [];
    apiClient.mockImplementation((...args: unknown[]) =>
      held ? new Promise((resolve) => pending.push(() => resolve(backend(...args)))) : backend(...args)
    );
    const store = seed(videos);
    renderPlayer(store);

    await userEvent.click(screen.getByRole("button", { name: "Siguiente video" }));
    expect(screen.queryByText("Buscando videos...")).toBeNull();
    expect(iframeSrc()).toBe(video("1").url);

    held = false;
    await act(async () => pending.forEach((release) => release()));
    await vi.waitFor(() => expect(iframeSrc()).toBe(video("2").url));
  });

  it("avisa si no se pudo cambiar de video", async () => {
    apiClient.mockRejectedValue({ message: "Error al actualizar videos del ejercicio", status: 500 });
    const store = seed([video("1", true), video("2")]);
    renderPlayer(store);
    await userEvent.click(screen.getByRole("button", { name: "Siguiente video" }));
    expect((await screen.findByRole("alert")).textContent).toContain("No se pudo cambiar de video");
    expect(iframeSrc()).toBe(video("1").url);
  });

  it("no inserta en un iframe una URL que no es de YouTube ni un archivo de video", () => {
    const store = seed([{ _id: "x", url: "https://example.com/phishing", isCurrent: true }]);
    renderPlayer(store);
    expect(screen.queryByTitle("Demostración de Sentadilla")).toBeNull();
    expect(screen.getByText("Video no disponible")).toBeTruthy();
  });
});
