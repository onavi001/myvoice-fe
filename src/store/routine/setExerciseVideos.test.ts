// Guardado de videos: los documentos Video son compartidos, así que solo se reutilizan si no cambiaron.
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../../models/Routine";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const { setupStore } = await import("../index");
const { setExerciseVideos } = await import("../routineSlice");

type Init = { method?: string; body?: string };
type Video = { _id: string; url: string; isCurrent: boolean };

const A = { _id: "v1", url: "https://www.youtube.com/embed/aaaaaaaaaaa", isCurrent: true };
const B = { _id: "v2", url: "https://www.youtube.com/embed/bbbbbbbbbbb", isCurrent: false };
const C = { _id: "v3", url: "https://www.youtube.com/embed/ccccccccccc", isCurrent: false };

function storeWith(videos: Video[]) {
  const store = setupStore();
  const routine = {
    _id: "r1",
    days: [{ _id: "d1", exercises: [{ _id: "e1", name: "Sentadilla", videos }] }],
  } as unknown as RoutineData;
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [routine] });
  let next = 1;
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    const body = JSON.parse(init?.body ?? "{}");
    if (url === "/api/videos") return { _id: `nv${next++}`, ...body };
    if (url === "/api/exercises/e1") {
      const created = apiClient.mock.calls
        .filter(([u]) => u === "/api/videos")
        .map(([, i], idx) => ({ _id: `nv${idx + 1}`, ...JSON.parse((i as Init).body ?? "{}") }));
      const byId = new Map([...videos, ...created].map((v) => [v._id, v]));
      return { videos: (body.videos as string[]).map((id) => byId.get(id)) };
    }
    throw new Error(`inesperado: ${url}`);
  });
  return store;
}

const posted = () =>
  apiClient.mock.calls.filter(([u]) => u === "/api/videos").map(([, i]) => JSON.parse((i as Init).body ?? "{}"));
const savedIds = () =>
  apiClient.mock.calls.filter(([u]) => u === "/api/exercises/e1").map(([, i]) => JSON.parse((i as Init).body ?? "{}"));

const save = (store: ReturnType<typeof storeWith>, videos: { _id?: string; url: string; isCurrent: boolean }[]) =>
  store.dispatch(setExerciseVideos({ routineId: "r1", dayId: "d1", exerciseId: "e1", videos })).unwrap();

describe("setExerciseVideos", () => {
  beforeEach(() => {
    apiClient.mockReset();
  });

  it("cambiar el actual (como el reproductor) crea solo los dos videos que cambian", async () => {
    const store = storeWith([A, B, C]);
    await save(store, [
      { ...A, isCurrent: false },
      { ...B, isCurrent: true },
      { ...C, isCurrent: false },
    ]);
    expect(posted()).toEqual([
      { url: A.url, isCurrent: false },
      { url: B.url, isCurrent: true },
    ]);
    expect(savedIds()).toEqual([{ videos: ["nv1", "nv2", "v3"] }]);
    const stored = store.getState().routine.routines[0].days[0].exercises[0].videos;
    expect(stored.map((v) => v.isCurrent)).toEqual([false, true, false]);
  });

  it("videos sin _id (búsqueda en YouTube) se crean todos", async () => {
    const store = storeWith([]);
    await save(store, [
      { url: A.url, isCurrent: true },
      { url: B.url, isCurrent: false },
    ]);
    expect(posted()).toHaveLength(2);
    expect(savedIds()).toEqual([{ videos: ["nv1", "nv2"] }]);
  });

  it("un _id que no es de este ejercicio no se reutiliza", async () => {
    const store = storeWith([A]);
    await save(store, [{ _id: "ajeno", url: B.url, isCurrent: false }]);
    expect(posted()).toEqual([{ url: B.url, isCurrent: false }]);
    expect(savedIds()).toEqual([{ videos: ["nv1"] }]);
  });
});
