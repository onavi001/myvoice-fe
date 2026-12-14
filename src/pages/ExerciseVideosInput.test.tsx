import { act, cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../store");
const { default: ExerciseVideosPage } = await import("./ExerciseVideos");

const YT = (id: string) => `https://www.youtube.com/embed/${id}`;
const SAVED = { _id: "v1", url: YT("aaaaaaaaaaa"), isCurrent: true };
type Video = { _id: string; url: string; isCurrent: boolean };

function seed(videos: Video[] = [SAVED]) {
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

function renderPage({ path = "/routine-edit/r1/videos/0/0", videos }: { path?: string; videos?: Video[] } = {}) {
  const store = seed(videos);
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/routine-edit/:routineId/videos/:dayIndex/:exerciseIndex" element={<ExerciseVideosPage />} />
          <Route path="/routine-edit/:routineId" element={<p>Editor de rutina</p>} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

/** Backend falso: POST /api/videos crea el video y PUT /api/exercises/e1 devuelve los videos por id. */
function fakeBackend() {
  const byId = new Map<string, Video>([[SAVED._id, SAVED]]);
  let next = 1;
  apiClient.mockImplementation(async (url: string, init?: { body?: string }) => {
    const body = JSON.parse(init?.body ?? "{}");
    if (url === "/api/videos") {
      const created = { _id: `n${next++}`, url: body.url, isCurrent: body.isCurrent };
      byId.set(created._id, created);
      return { _id: created._id };
    }
    if (url === "/api/exercises/e1") return { videos: (body.videos as string[]).map((id) => byId.get(id)) };
    throw new Error(`inesperado: ${url}`);
  });
}

const newUrlField = () => screen.getByLabelText("Nuevo Video (URL)");
const savedUrls = (store: ReturnType<typeof seed>) =>
  store.getState().routine.routines[0].days[0].exercises[0].videos.map((v) => v.url);

beforeEach(() => {
  apiClient.mockReset();
});
afterEach(cleanup);

describe("ExerciseVideosPage · URL nueva", () => {
  it("Enter en la URL nueva la agrega a la lista en vez de guardar y salir", async () => {
    fakeBackend();
    renderPage();
    await userEvent.type(newUrlField(), "https://youtu.be/bbbbbbbbbbb{Enter}");

    expect(apiClient).not.toHaveBeenCalled();
    expect(screen.queryByText("Editor de rutina")).toBeNull();
    expect(screen.getByLabelText("Video 2")).toHaveProperty("value", YT("bbbbbbbbbbb"));
    expect(newUrlField()).toHaveProperty("value", "");
  });

  it("al guardar incluye la URL escrita aunque no se haya pulsado Agregar", async () => {
    fakeBackend();
    const store = renderPage();
    await userEvent.type(newUrlField(), "https://www.youtube.com/watch?v=ccccccccccc");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await screen.findByText("Editor de rutina");
    expect(savedUrls(store)).toEqual([YT("aaaaaaaaaaa"), YT("ccccccccccc")]);
  });

  it("no guarda si la URL escrita no es válida y lo avisa", async () => {
    fakeBackend();
    renderPage();
    await userEvent.type(newUrlField(), "https://example.com/pagina");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(screen.getByRole("alert").textContent).toBe("Ingresa una URL válida (YouTube o .mp4, .webm, .ogg)");
    expect(apiClient).not.toHaveBeenCalled();
  });

  it("si las rutinas se actualizan mientras edita, no pierde los videos sin guardar", async () => {
    const store = renderPage();
    await userEvent.type(newUrlField(), "https://youtu.be/bbbbbbbbbbb{Enter}");
    act(() => {
      store.dispatch({
        type: "routine/fetchRoutines/fulfilled",
        payload: structuredClone(store.getState().routine.routines),
      });
    });
    expect(screen.getByLabelText("Video 2")).toHaveProperty("value", YT("bbbbbbbbbbb"));
  });

  it("no agrega dos veces el mismo video", async () => {
    renderPage();
    await userEvent.type(newUrlField(), "https://www.youtube.com/watch?v=aaaaaaaaaaa");
    await userEvent.click(screen.getByRole("button", { name: "+ Agregar Video" }));

    expect(screen.getByRole("alert").textContent).toBe("Ese video ya está en la lista");
    expect(screen.queryByLabelText("Video 2")).toBeNull();
  });
});

describe("ExerciseVideosPage · estados", () => {
  it("el error de guardado se anuncia", async () => {
    apiClient.mockRejectedValue({ message: "Error del servidor", status: 500 });
    renderPage();
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect((await screen.findByRole("alert")).textContent).toBe("Error al actualizar los videos");
  });

  it("un ejercicio que no existe muestra un aviso con el camino de vuelta, no un editor vacío", async () => {
    renderPage({ path: "/routine-edit/r1/videos/0/7" });
    expect(screen.getByText("No encontramos este ejercicio.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Guardar" })).toBeNull();
    await userEvent.click(screen.getByRole("button", { name: "Volver a la rutina" }));
    expect(screen.getByText("Editor de rutina")).toBeTruthy();
  });

  it("la vista previa no inserta una URL guardada que no es un video", () => {
    renderPage({ videos: [{ _id: "x", url: "https://www.youtube.com/@canal/about", isCurrent: true }] });
    expect(screen.queryByTitle("YouTube Video Preview")).toBeNull();
    expect(screen.getByText("Video no disponible")).toBeTruthy();
  });
});
