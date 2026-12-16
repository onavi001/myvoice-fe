import { configureStore } from "@reduxjs/toolkit";
import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter, Route, Routes, useLocation } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../models/Routine";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({ apiClient: (...args: unknown[]) => apiClient(...args) }));

const { default: userReducer } = await import("../store/userSlice");
const { default: routineReducer } = await import("../store/routineSlice");
const { default: ExerciseVideos } = await import("./ExerciseVideos");

type Init = { method?: string; body?: string };
type Video = { _id: string; url: string; isCurrent: boolean };

const YT_A = "https://www.youtube.com/embed/aaaaaaaaaaa";
const YT_B = "https://www.youtube.com/embed/bbbbbbbbbbb";

const routine = (videos: Video[]): RoutineData => ({
  _id: "r1",
  userId: "u1",
  name: "Fuerza",
  days: [
    {
      _id: "d1",
      dayName: "Lunes",
      musclesWorked: [],
      warmupOptions: [],
      explanation: "",
      exercises: [
        {
          _id: "e1",
          name: "Sentadilla",
          muscleGroup: ["Piernas"],
          sets: 4,
          reps: 8,
          repsUnit: "count",
          weightUnit: "kg",
          weight: 60,
          rest: "90",
          tips: [],
          completed: false,
          videos,
        },
      ],
    },
  ],
  createdAt: "",
  updatedAt: "",
});

function Where() {
  return <p>{`Página ${useLocation().pathname}`}</p>;
}

/**
 * Simula el backend: POST /api/videos crea un documento nuevo; PUT /api/exercises/:id solo acepta ids
 * (un objeto sin _id falla como el CastError de Mongoose) y devuelve el ejercicio con los videos poblados.
 */
function fakeBackend({ failExercise = false } = {}) {
  const docs = new Map<string, Video>();
  let next = 1;
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    const body = init?.body ? JSON.parse(init.body) : undefined;
    if (url === "/api/videos" && init?.method === "POST") {
      const doc = { _id: `nv${next++}`, url: body.url, isCurrent: Boolean(body.isCurrent) };
      docs.set(doc._id, doc);
      return doc;
    }
    if (url === "/api/exercises/e1" && init?.method === "PUT") {
      if (failExercise) throw Object.assign(new Error("Error al actualizar ejercicio"), { status: 500 });
      const ids = (body.videos as unknown[]).map((v) => {
        const id = typeof v === "string" ? v : (v as { _id?: string })._id;
        if (!id) throw Object.assign(new Error("Error al actualizar ejercicio"), { status: 500 });
        return id;
      });
      return { ...routine([]).days[0].exercises[0], videos: ids.map((id) => docs.get(id) ?? stored.get(id)) };
    }
    throw new Error(`inesperado: ${init?.method ?? "GET"} ${url}`);
  });
  return docs;
}

let stored = new Map<string, Video>();

function renderPage({ videos = [] as Video[], token = "t" as string | null, routinesFailed = false } = {}) {
  stored = new Map(videos.map((v) => [v._id, v]));
  const store = configureStore({ reducer: { user: userReducer, routine: routineReducer } });
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token } });
  if (routinesFailed) {
    store.dispatch({ type: "routine/fetchRoutines/rejected", payload: { message: "Sin conexión" } });
  } else {
    store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [routine(videos)] });
  }
  render(
    <Provider store={store}>
      <MemoryRouter initialEntries={["/routine-edit/r1/videos/0/0"]}>
        <Routes>
          <Route path="/routine-edit/:routineId/videos/:dayIndex/:exerciseIndex" element={<ExerciseVideos />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>
    </Provider>
  );
  return store;
}

const calls = (method: string, url: string) =>
  apiClient.mock.calls
    .filter(([u, init]) => u === url && ((init as Init | undefined)?.method ?? "GET") === method)
    .map(([, init]) => JSON.parse((init as Init).body ?? "null") as Record<string, unknown>);

const urlBox = () => screen.getByLabelText("Nuevo Video (URL)");
const add = async (url: string) => {
  await userEvent.clear(urlBox());
  if (url) await userEvent.type(urlBox(), url);
  await userEvent.click(screen.getByRole("button", { name: "+ Agregar Video" }));
};
const preview = () => screen.queryByTitle("YouTube Video Preview")?.getAttribute("src") ?? null;
const storedVideos = (store: ReturnType<typeof renderPage>) =>
  store.getState().routine.routines[0].days[0].exercises[0].videos;

describe("ExerciseVideos", () => {
  beforeEach(() => {
    apiClient.mockReset();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("lista los videos, marca el actual y lo previsualiza", () => {
    renderPage({
      videos: [
        { _id: "v1", url: YT_A, isCurrent: false },
        { _id: "v2", url: YT_B, isCurrent: true },
      ],
    });
    expect(screen.getByText(/Video 2\s*\(Actual\)/)).toBeTruthy();
    expect(preview()).toBe(YT_B);
    expect(screen.getAllByRole("button", { name: "Hacer Actual" })[1]).toHaveProperty("disabled", true);
    expect(screen.getByLabelText(/Video 1/)).toHaveProperty("value", YT_A);
  });

  it("sin sesión lleva al login", async () => {
    renderPage({ token: null });
    expect(await screen.findByText("Página /login")).toBeTruthy();
  });

  it("valida la URL antes de agregarla", async () => {
    renderPage();
    expect(screen.getByText("No hay videos aún")).toBeTruthy();
    await add("");
    expect(screen.getByText("La URL del video no puede estar vacía")).toBeTruthy();
    await add("no es una url");
    expect(screen.getByText(/Ingresa una URL válida/)).toBeTruthy();
    await add("https://ejemplo.com/video.avi");
    expect(screen.getByText(/Ingresa una URL válida/)).toBeTruthy();
    expect(screen.getByText("No hay videos aún")).toBeTruthy();
  });

  it("rechaza URLs que solo mencionan YouTube o no son http(s)", async () => {
    renderPage();
    for (const url of [
      "https://sitio-raro.com/pagina?ref=youtube.com",
      "javascript:alert(1)//youtube.com",
      "ftp://ejemplo.com/video.mp4",
    ]) {
      await add(url);
      expect(screen.getByText(/Ingresa una URL válida/)).toBeTruthy();
    }
    expect(screen.getByText("No hay videos aún")).toBeTruthy();
  });

  it("convierte enlaces de YouTube (watch, youtu.be y shorts) a su versión embebida", async () => {
    renderPage();
    await add("https://www.youtube.com/watch?v=ccccccccccc&t=30");
    expect(preview()).toBe("https://www.youtube.com/embed/ccccccccccc");
    await add("https://youtu.be/ddddddddddd");
    expect(preview()).toBe("https://www.youtube.com/embed/ddddddddddd");
    await add("https://youtube.com/shorts/eeeeeeeeeee");
    expect(preview()).toBe("https://www.youtube.com/embed/eeeeeeeeeee");
    expect(urlBox()).toHaveProperty("value", "");
  });

  it("un archivo de video se previsualiza con el reproductor nativo", async () => {
    renderPage();
    await add("https://ejemplo.com/clips/sentadilla.mp4");
    expect(preview()).toBeNull();
    expect(document.querySelector("video")?.getAttribute("src")).toBe("https://ejemplo.com/clips/sentadilla.mp4");
  });

  it("al eliminar el video que se previsualiza, muestra otro que siga en la lista", async () => {
    renderPage({
      videos: [
        { _id: "v1", url: YT_A, isCurrent: true },
        { _id: "v2", url: YT_B, isCurrent: false },
      ],
    });
    expect(preview()).toBe(YT_A);
    await userEvent.click(screen.getAllByRole("button", { name: "Eliminar" })[0]);
    expect(preview()).toBe(YT_B);
    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    expect(preview()).toBeNull();
    expect(screen.getByText("No hay videos aún")).toBeTruthy();
  });

  it("guardar crea los videos nuevos, conserva los que no cambiaron y vuelve a la edición", async () => {
    const docs = fakeBackend();
    const store = renderPage({ videos: [{ _id: "v1", url: YT_A, isCurrent: true }] });
    await add("https://youtu.be/ccccccccccc");
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    expect(await screen.findByText("Página /routine-edit/r1")).toBeTruthy();
    expect(calls("POST", "/api/videos")).toEqual([
      { url: "https://www.youtube.com/embed/ccccccccccc", isCurrent: false },
    ]);
    expect(calls("PUT", "/api/exercises/e1")).toEqual([{ videos: ["v1", "nv1"] }]);
    expect(docs.size).toBe(1);
    expect(storedVideos(store)).toEqual([
      { _id: "v1", url: YT_A, isCurrent: true },
      { _id: "nv1", url: "https://www.youtube.com/embed/ccccccccccc", isCurrent: false },
    ]);
  });

  it("cambiar el video actual se guarda sin editar videos compartidos", async () => {
    fakeBackend();
    const store = renderPage({
      videos: [
        { _id: "v1", url: YT_A, isCurrent: true },
        { _id: "v2", url: YT_B, isCurrent: false },
      ],
    });
    await userEvent.click(screen.getAllByRole("button", { name: "Hacer Actual" })[1]);
    expect(screen.getByText(/Video 2\s*\(Actual\)/)).toBeTruthy();
    expect(preview()).toBe(YT_B);
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));

    await screen.findByText("Página /routine-edit/r1");
    expect(
      apiClient.mock.calls.some(
        ([u, init]) => (init as Init | undefined)?.method === "PUT" && String(u).startsWith("/api/videos")
      )
    ).toBe(false);
    expect(calls("POST", "/api/videos")).toEqual([
      { url: YT_A, isCurrent: false },
      { url: YT_B, isCurrent: true },
    ]);
    expect(calls("PUT", "/api/exercises/e1")).toEqual([{ videos: ["nv1", "nv2"] }]);
    expect(storedVideos(store).map((v) => v.isCurrent)).toEqual([false, true]);
  });

  it("si falla el guardado, avisa y se queda en la pantalla con los cambios", async () => {
    fakeBackend({ failExercise: true });
    renderPage({ videos: [{ _id: "v1", url: YT_A, isCurrent: true }] });
    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    await userEvent.click(screen.getByRole("button", { name: "Guardar" }));
    expect(await screen.findByText("Error al actualizar los videos")).toBeTruthy();
    expect(screen.getByText("No hay videos aún")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Guardar" })).toHaveProperty("disabled", false);
  });

  it("si no se pudieron cargar las rutinas lo dice en vez de mostrar el editor vacío, y Reintentar las carga", async () => {
    let offline = true;
    apiClient.mockImplementation(async (url: string, init?: Init) => {
      if (url === "/api/routines" && (init?.method ?? "GET") === "GET") {
        if (offline) throw Object.assign(new Error("Sin conexión"), { status: 0 });
        return [routine([{ _id: "v1", url: YT_A, isCurrent: true }])];
      }
      throw new Error(`inesperado: ${init?.method ?? "GET"} ${url}`);
    });
    renderPage({ routinesFailed: true });

    expect(screen.getByRole("alert").textContent).toContain("No se pudo cargar la rutina.");
    expect(screen.queryByLabelText("Nuevo Video (URL)")).toBeNull();

    offline = false;
    await userEvent.click(screen.getByRole("button", { name: "Reintentar" }));

    expect(await screen.findByLabelText("Nuevo Video (URL)")).toBeTruthy();
    expect(preview()).toBe(YT_A);
  });

  it("si falló otro guardado pero las rutinas están cargadas, un ejercicio que no existe no se toma por fallo de carga", () => {
    const store = renderPage();
    cleanup();
    store.dispatch({ type: "routine/updateRoutine/rejected", payload: { message: "Error" } });
    render(
      <Provider store={store}>
        <MemoryRouter initialEntries={["/routine-edit/r1/videos/0/5"]}>
          <Routes>
            <Route path="/routine-edit/:routineId/videos/:dayIndex/:exerciseIndex" element={<ExerciseVideos />} />
          </Routes>
        </MemoryRouter>
      </Provider>
    );
    expect(store.getState().routine.status).toBe("failed");
    expect(screen.getByText("No encontramos este ejercicio.")).toBeTruthy();
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("Cancelar vuelve a la edición sin guardar nada", async () => {
    renderPage({ videos: [{ _id: "v1", url: YT_A, isCurrent: true }] });
    await userEvent.click(screen.getByRole("button", { name: "Eliminar" }));
    await userEvent.click(screen.getByRole("button", { name: "Cancelar" }));
    expect(screen.getByText("Página /routine-edit/r1")).toBeTruthy();
    expect(apiClient).not.toHaveBeenCalled();
  });
});
