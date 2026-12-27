// Modo manos libres: dentro del modo entrenamiento, el usuario controla el entreno con la voz.
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { Provider } from "react-redux";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const apiClient = vi.fn();
vi.mock("../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));
vi.mock("../components/ads/WebAdBanner", () => ({ default: () => null }));
const speak = vi.fn();
vi.mock("../utils/voiceCoach", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/voiceCoach")>()),
  speak: (...args: unknown[]) => speak(...args),
  isVoiceAvailable: () => true,
}));

// Micrófono falso: cada escucha queda pendiente hasta que la prueba «dice» algo o simula un error.
type Pending = { resolve: (matches: string[]) => void; reject: (error: unknown) => void };
let pending: Pending | null = null;
let supported = true;
let permission: "granted" | "denied" | "unavailable" = "granted";
const listenOnce = vi.fn(
  () =>
    new Promise<string[]>((resolve, reject) => {
      pending = { resolve, reject };
    })
);
const stopListening = vi.fn();
vi.mock("../utils/handsFreeListener", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/handsFreeListener")>()),
  isHandsFreeSupported: () => supported,
  ensureMicPermission: async () => permission,
  listenOnce: () => listenOnce(),
  stopListening: () => stopListening(),
}));
const { HandsFreeError } = await import("../utils/handsFreeListener");

const { setupStore } = await import("../store");
const { default: RoutinePage } = await import("./Routine");

type Init = { method?: string; body?: string };

const exercise = (id: string, name: string, tips: string[] = []) => ({
  _id: id,
  name,
  muscleGroup: ["Pecho"],
  sets: 3,
  reps: 10,
  repsUnit: "count",
  weightUnit: "kg",
  weight: 0,
  rest: "60",
  tips,
  notes: "",
  completed: false,
  videos: [],
});

const ROUTINE = {
  _id: "r1",
  userId: "u1",
  name: "Casa",
  days: [
    {
      _id: "d1",
      dayName: "Lunes",
      musclesWorked: ["Pecho"],
      warmupOptions: [],
      explanation: "",
      exercises: [exercise("e1", "Flexiones"), exercise("e2", "Sentadillas", ["Baja como si te sentaras."])],
    },
  ],
  createdAt: "",
  updatedAt: "",
};

/** Eventos de medición que recibió el backend falso. */
let events: Array<Record<string, unknown>> = [];
const COMMANDS = ["done", "next", "previous", "repeat", "moreTime"];
const isCount = (value: unknown) => Number.isInteger(value) && (value as number) >= 0 && (value as number) <= 500;

/** Igual que el validador del backend: solo conteos, sin campos de más. */
function validHandsFreeEvent(body: Record<string, unknown>): boolean {
  const keys = Object.keys(body).sort().join(",");
  if (body.type === "tipShown") return keys === "type";
  if (body.type === "start") return keys === "source,type" && ["button", "tip"].includes(String(body.source));
  if (body.type !== "end") return false;
  if (!["commands,type,unrecognized", "commands,error,type,unrecognized"].includes(keys)) return false;
  if (body.error !== undefined && !["permission", "unavailable"].includes(String(body.error))) return false;
  const commands = body.commands as Record<string, unknown>;
  return (
    isCount(body.unrecognized) &&
    Object.entries(commands).every(([name, value]) => COMMANDS.includes(name) && isCount(value))
  );
}

function fakeBackend() {
  apiClient.mockImplementation(async (url: string, init?: Init) => {
    const body = init?.body ? JSON.parse(init.body) : {};
    if (init?.method === "POST" && url === "/api/hands-free/events") {
      if (!validHandsFreeEvent(body)) throw { message: "Evento inválido", status: 400 };
      events.push(body);
      return "";
    }
    if (init?.method === "PUT" && url.startsWith("/api/exercises/")) {
      const id = url.split("/").pop()!;
      return { ...ROUTINE.days[0].exercises.find((e) => e._id === id)!, ...body };
    }
    if (init?.method === "POST" && url === "/api/progress") return { _id: "p1", ...body };
    throw new Error(`inesperado: ${init?.method ?? "GET"} ${url}`);
  });
}

async function openWorkout() {
  const store = setupStore();
  store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
  store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [structuredClone(ROUTINE)] });
  store.dispatch({ type: "progress/fetchProgress/fulfilled", payload: [] });
  render(
    <Provider store={store}>
      <MemoryRouter>
        <RoutinePage />
      </MemoryRouter>
    </Provider>
  );
  await userEvent.click(await screen.findByRole("button", { name: /Empezar entrenamiento/ }));
  return within(screen.getByRole("dialog", { name: "Lunes" }));
}

/** Espera a que el micrófono esté escuchando y le hace oír `text`. */
async function say(text: string) {
  await vi.waitFor(() => expect(pending).not.toBeNull());
  const current = pending!;
  pending = null;
  current.resolve([text]);
}

async function failListening(kind: ConstructorParameters<typeof HandsFreeError>[0]) {
  await vi.waitFor(() => expect(pending).not.toBeNull());
  const current = pending!;
  pending = null;
  current.reject(new HandsFreeError(kind));
}

const putCalls = () =>
  apiClient.mock.calls.filter(
    ([url, init]) => String(url).startsWith("/api/exercises/") && (init as Init)?.method === "PUT"
  );

describe("modo manos libres", () => {
  beforeEach(() => {
    apiClient.mockReset();
    speak.mockClear();
    listenOnce.mockClear();
    stopListening.mockClear();
    pending = null;
    supported = true;
    permission = "granted";
    events = [];
    localStorage.clear();
    // El aviso de la primera vez tiene sus propias pruebas; aquí ya se vio.
    localStorage.setItem("mv_hands_free_tip_seen", "1");
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeBackend();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("no aparece donde no hay reconocimiento de voz (la web)", async () => {
    supported = false;
    const dialog = await openWorkout();
    expect(dialog.queryByRole("button", { name: /manos libres/i })).toBeNull();
  });

  it("con «listo», «anterior», «siguiente» y «repite» se entrena sin tocar el teléfono", async () => {
    const dialog = await openWorkout();
    const toggle = dialog.getByRole("button", { name: "Activar manos libres" });
    expect(toggle.getAttribute("aria-pressed")).toBe("false");
    await userEvent.click(toggle);
    expect(dialog.getByRole("button", { name: "Desactivar manos libres" }).getAttribute("aria-pressed")).toBe("true");
    expect(dialog.getByText(/Di «listo», «siguiente», «anterior», «repite» o «más tiempo»/)).toBeTruthy();

    await say("Listo");
    expect(await dialog.findByText(/Ejercicio 2\/2 · 1 hechos/)).toBeTruthy();
    expect(putCalls()[0][0]).toBe("/api/exercises/e1");
    expect(dialog.getByText(/Entendí: «Listo»/)).toBeTruthy();

    await say("anterior");
    expect(await dialog.findByRole("heading", { name: "Flexiones" })).toBeTruthy();

    speak.mockClear();
    await say("siguiente");
    expect(await dialog.findByRole("heading", { name: "Sentadillas" })).toBeTruthy();
    expect(speak.mock.calls.map(([text]) => text)).toContain(
      "Sentadillas, 3 series de 10 repeticiones. Clave: baja como si te sentaras."
    );

    speak.mockClear();
    await say("repite");
    await vi.waitFor(() =>
      expect(speak.mock.calls.map(([text]) => text)).toContain(
        "Sentadillas, 3 series de 10 repeticiones. Clave: baja como si te sentaras."
      )
    );
  });

  it("«más tiempo» sin un descanso en marcha lo dice en voz alta", async () => {
    const dialog = await openWorkout();
    await userEvent.click(dialog.getByRole("button", { name: "Activar manos libres" }));
    speak.mockClear();
    await say("más tiempo");
    await vi.waitFor(() => expect(speak).toHaveBeenCalledWith("No hay un descanso en marcha.", { interrupt: true }));
  });

  it("lo que no es un comando no hace nada y sigue escuchando", async () => {
    const dialog = await openWorkout();
    await userEvent.click(dialog.getByRole("button", { name: "Activar manos libres" }));
    await say("oye ya está lista la comida para todos");
    await vi.waitFor(() => expect(listenOnce).toHaveBeenCalledTimes(2));
    expect(putCalls()).toHaveLength(0);
    expect(dialog.getByRole("heading", { name: "Flexiones" })).toBeTruthy();
  });

  it("el silencio no es un error: vuelve a escuchar", async () => {
    const dialog = await openWorkout();
    await userEvent.click(dialog.getByRole("button", { name: "Activar manos libres" }));
    await failListening("silence");
    await vi.waitFor(() => expect(listenOnce).toHaveBeenCalledTimes(2));
    expect(dialog.queryByRole("alert")).toBeNull();
    await say("listo");
    expect(await dialog.findByText(/1 hechos/)).toBeTruthy();
  });

  it("sin permiso de micrófono lo explica y no se activa", async () => {
    permission = "denied";
    const dialog = await openWorkout();
    await userEvent.click(dialog.getByRole("button", { name: "Activar manos libres" }));
    expect((await dialog.findByRole("alert")).textContent).toContain("permite el micrófono");
    expect(dialog.getByRole("button", { name: "Activar manos libres" }).getAttribute("aria-pressed")).toBe("false");
    expect(listenOnce).not.toHaveBeenCalled();
  });

  it("si el reconocimiento deja de funcionar, se apaga y lo avisa", async () => {
    const dialog = await openWorkout();
    await userEvent.click(dialog.getByRole("button", { name: "Activar manos libres" }));
    await failListening("unavailable");
    expect((await dialog.findByRole("alert")).textContent).toContain("reconocimiento de voz");
    expect(dialog.getByRole("button", { name: "Activar manos libres" })).toBeTruthy();
  });

  it("al desactivarlo o salir del entreno deja de escuchar", async () => {
    const dialog = await openWorkout();
    await userEvent.click(dialog.getByRole("button", { name: "Activar manos libres" }));
    await vi.waitFor(() => expect(listenOnce).toHaveBeenCalled());
    await userEvent.click(dialog.getByRole("button", { name: "Desactivar manos libres" }));
    expect(stopListening).toHaveBeenCalled();

    await userEvent.click(dialog.getByRole("button", { name: "Activar manos libres" }));
    stopListening.mockClear();
    await userEvent.click(dialog.getByRole("button", { name: "Salir" }));
    expect(stopListening).toHaveBeenCalled();
  });

  it("cuenta la sesión, los comandos y lo que no entendió, sin mandar lo que se dijo", async () => {
    const dialog = await openWorkout();
    await userEvent.click(dialog.getByRole("button", { name: "Activar manos libres" }));
    await say("listo");
    await dialog.findByText(/Ejercicio 2\/2 · 1 hechos/);
    await say("anterior");
    await dialog.findByRole("heading", { name: "Flexiones" });
    await say("pásame el agua");
    await say("siguiente");
    await dialog.findByRole("heading", { name: "Sentadillas" });
    await vi.waitFor(() => expect(listenOnce).toHaveBeenCalledTimes(5));
    await userEvent.click(dialog.getByRole("button", { name: "Desactivar manos libres" }));

    await vi.waitFor(() =>
      expect(events).toEqual([
        { type: "start", source: "button" },
        { type: "end", commands: { done: 1, previous: 1, next: 1 }, unrecognized: 1 },
      ])
    );
  });

  it("si no hay permiso de micrófono, la sesión termina con ese motivo", async () => {
    permission = "denied";
    const dialog = await openWorkout();
    await userEvent.click(dialog.getByRole("button", { name: "Activar manos libres" }));
    await dialog.findByRole("alert");
    await vi.waitFor(() =>
      expect(events).toEqual([
        { type: "start", source: "button" },
        { type: "end", commands: {}, unrecognized: 0, error: "permission" },
      ])
    );
  });
});

describe("aviso de la primera vez del modo manos libres", () => {
  beforeEach(() => {
    apiClient.mockReset();
    listenOnce.mockClear();
    pending = null;
    supported = true;
    permission = "granted";
    events = [];
    localStorage.clear();
    vi.spyOn(console, "error").mockImplementation(() => {});
    fakeBackend();
  });
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  const tipOf = (dialog: ReturnType<typeof within>) =>
    dialog.queryByRole("region", { name: "Nuevo: entrena sin tocar el teléfono" });

  it("«Probar ahora» activa el modo manos libres y no vuelve a salir", async () => {
    let dialog = await openWorkout();
    const tip = tipOf(dialog);
    expect(tip).not.toBeNull();
    expect(tip!.textContent).toContain("di «listo»");
    await userEvent.click(within(tip!).getByRole("button", { name: "Probar ahora" }));
    expect(tipOf(dialog)).toBeNull();
    expect(dialog.getByRole("button", { name: "Desactivar manos libres" }).getAttribute("aria-pressed")).toBe("true");
    await vi.waitFor(() => expect(listenOnce).toHaveBeenCalled());
    expect(events).toEqual([{ type: "tipShown" }, { type: "start", source: "tip" }]);

    await userEvent.click(dialog.getByRole("button", { name: "Salir" }));
    cleanup();
    dialog = await openWorkout();
    expect(tipOf(dialog)).toBeNull();
  });

  it("«Ahora no» lo cierra para siempre sin activar nada", async () => {
    let dialog = await openWorkout();
    await userEvent.click(within(tipOf(dialog)!).getByRole("button", { name: "Ahora no" }));
    expect(tipOf(dialog)).toBeNull();
    expect(dialog.getByRole("button", { name: "Activar manos libres" })).toBeTruthy();
    expect(listenOnce).not.toHaveBeenCalled();
    cleanup();
    dialog = await openWorkout();
    expect(tipOf(dialog)).toBeNull();
    expect(events).toEqual([{ type: "tipShown" }]);
  });

  it("activar el micrófono por su cuenta también lo da por visto", async () => {
    const dialog = await openWorkout();
    await userEvent.click(dialog.getByRole("button", { name: "Activar manos libres" }));
    expect(tipOf(dialog)).toBeNull();
    await vi.waitFor(() => expect(events).toContainEqual({ type: "start", source: "button" }));
  });

  it("no sale donde no hay reconocimiento de voz (la web)", async () => {
    supported = false;
    const dialog = await openWorkout();
    expect(tipOf(dialog)).toBeNull();
    expect(events).toEqual([]);
  });
});
