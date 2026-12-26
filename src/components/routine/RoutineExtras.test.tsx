import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useEffect, useState } from "react";
import { Provider } from "react-redux";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { RoutineData } from "../../models/Routine";

const apiClient = vi.fn();
vi.mock("../../utils/apiClient", () => ({
  apiClient: (...args: unknown[]) => apiClient(...args),
  setUnauthorizedHandler: () => {},
}));

const exportMocks = {
  downloadRoutineAsPdf: vi.fn(),
  downloadRoutineAsText: vi.fn(),
  shareRoutine: vi.fn(),
};
vi.mock("../../utils/routineExport", () => ({
  downloadRoutineAsPdf: (...a: unknown[]) => exportMocks.downloadRoutineAsPdf(...a),
  downloadRoutineAsText: (...a: unknown[]) => exportMocks.downloadRoutineAsText(...a),
  shareRoutine: (...a: unknown[]) => exportMocks.shareRoutine(...a),
}));

vi.mock("../../utils/shortBeep", () => ({ playTimerCue: vi.fn(), primeTimerAudio: vi.fn(async () => {}) }));

const { setupStore } = await import("../../store");
const { default: RoutineProgressSummary } = await import("./RoutineProgressSummary");
const { loadPlanStreakState } = await import("../../utils/planStreak");
const { default: RoutineExportActions } = await import("./RoutineExportActions");
const { default: Timer } = await import("../Timer");
const { default: Toast } = await import("../Toast");

const routine = {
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
          muscleGroup: [],
          sets: 3,
          reps: 10,
          repsUnit: "count",
          weightUnit: "kg",
          weight: 0,
          rest: "60",
          tips: [],
          completed: true,
          videos: [],
        },
      ],
    },
  ],
  createdAt: "",
  updatedAt: "",
} as RoutineData;

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("RoutineProgressSummary", () => {
  beforeEach(() => {
    apiClient.mockReset();
    apiClient.mockResolvedValue({});
    localStorage.clear();
  });

  function renderSummary() {
    const store = setupStore();
    store.dispatch({ type: "user/setUser", payload: { user: { _id: "u1", role: "user" }, token: "t" } });
    store.dispatch({ type: "routine/fetchRoutines/fulfilled", payload: [structuredClone(routine)] });
    render(
      <Provider store={store}>
        <RoutineProgressSummary routine={routine} day={routine.days[0]} dayId="d1" />
      </Provider>
    );
  }

  it("pide confirmación antes de reiniciar la rutina o el día", async () => {
    const confirm = vi.spyOn(window, "confirm").mockReturnValue(false);
    const user = userEvent.setup();
    renderSummary();
    await user.click(screen.getByRole("button", { name: /Tu progreso/ }));

    await user.click(screen.getByRole("button", { name: "Reiniciar rutina completa" }));
    await user.click(screen.getByRole("button", { name: "Reiniciar día actual" }));
    expect(confirm).toHaveBeenCalledTimes(2);
    expect(apiClient).not.toHaveBeenCalled();

    confirm.mockReturnValue(true);
    await user.click(screen.getByRole("button", { name: "Reiniciar rutina completa" }));
    await user.click(screen.getByRole("button", { name: "Reiniciar día actual" }));
    const urls = apiClient.mock.calls.map(([url]) => url);
    expect(urls).toContain("/api/routines/r1/reset");
    expect(urls).toContain("/api/days/d1/reset");
  });

  it("la racha del plan solo se borra si el servidor reinició la rutina", async () => {
    vi.spyOn(window, "confirm").mockReturnValue(true);
    const streak = { streak: 4, nextDayIndex: 0, graceWeekKey: null, completionLog: [] };
    localStorage.setItem("mv_plan_streak_r1", JSON.stringify(streak));
    apiClient.mockRejectedValue({ message: "Sin conexión", status: undefined });
    const user = userEvent.setup();
    renderSummary();
    await user.click(screen.getByRole("button", { name: /Tu progreso/ }));

    await user.click(screen.getByRole("button", { name: "Reiniciar rutina completa" }));
    await vi.waitFor(() => expect(apiClient).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(loadPlanStreakState("r1").streak).toBe(4);

    apiClient.mockResolvedValue({});
    await user.click(screen.getByRole("button", { name: "Reiniciar rutina completa" }));
    await vi.waitFor(() => expect(loadPlanStreakState("r1").streak).toBe(0));
  });

  it("muestra la meta de la semana sin tener que abrir el resumen", () => {
    renderSummary();
    expect(screen.getByText(/^Meta de la semana: 0 de \d+ entrenos?$/)).toBeTruthy();
    expect(screen.getByRole("button", { name: /Tu progreso/ }).getAttribute("aria-expanded")).toBe("false");
  });

  it("la hora del recordatorio tiene etiqueta", async () => {
    localStorage.setItem("mv_reminders_enabled", "true");
    const user = userEvent.setup();
    renderSummary();
    await user.click(screen.getByRole("button", { name: /Tu progreso/ }));
    expect((screen.getByLabelText("Hora del recordatorio") as HTMLInputElement).value).toBe("18:00");
  });
});

describe("RoutineExportActions", () => {
  beforeEach(() => {
    Object.values(exportMocks).forEach((m) => m.mockReset());
  });

  it("si el PDF falla descarga el texto y lo anuncia", async () => {
    exportMocks.downloadRoutineAsPdf.mockRejectedValue(new Error("pdf"));
    const user = userEvent.setup();
    render(<RoutineExportActions routine={routine} />);
    await user.click(screen.getByRole("button", { name: "Descargar rutina en PDF" }));

    expect((await screen.findByRole("status")).textContent).toContain(
      "No se pudo generar el PDF; se descargó un archivo de texto."
    );
    expect(exportMocks.downloadRoutineAsText).toHaveBeenCalledWith(routine);
  });

  it("avisa cuando compartir no está disponible", async () => {
    exportMocks.shareRoutine.mockResolvedValue({ ok: false, method: "unsupported" });
    const user = userEvent.setup();
    render(<RoutineExportActions routine={routine} />);
    await user.click(screen.getByRole("button", { name: "Compartir rutina" }));

    expect((await screen.findByRole("alert")).textContent).toContain(
      "Compartir no está disponible en este dispositivo"
    );
    await user.click(screen.getByRole("button", { name: "Cerrar aviso" }));
    expect(screen.queryByRole("alert")).toBeNull();
  });

  it("cancelar el menú de compartir no muestra nada", async () => {
    exportMocks.shareRoutine.mockResolvedValue({ ok: false, method: "cancelled" });
    const user = userEvent.setup();
    render(<RoutineExportActions routine={routine} />);
    await user.click(screen.getByRole("button", { name: "Compartir rutina" }));
    expect(screen.queryByRole("alert")).toBeNull();
    expect(screen.queryByRole("status")).toBeNull();
    expect((screen.getByRole("button", { name: "Compartir rutina" }) as HTMLButtonElement).disabled).toBe(false);
  });
});

describe("Toast", () => {
  it("se cierra a los 3 s aunque la pantalla se vuelva a pintar", () => {
    vi.useFakeTimers();
    function Ticking() {
      const [tick, setTick] = useState(0);
      const [open, setOpen] = useState(true);
      useEffect(() => {
        const id = setInterval(() => setTick((t) => t + 1), 500);
        return () => clearInterval(id);
      }, []);
      return (
        <>
          <span>{tick}</span>
          {open && <Toast type="success" message="Guardado" onClose={() => setOpen(false)} />}
        </>
      );
    }
    render(<Ticking />);
    expect(screen.getByRole("status").textContent).toContain("Guardado");
    for (let i = 0; i < 7; i += 1) act(() => vi.advanceTimersByTime(500));
    expect(screen.queryByRole("status")).toBeNull();
  });
});

describe("Timer", () => {
  function renderTimer() {
    const onComplete = vi.fn();
    const onStop = vi.fn();
    render(<Timer sets={2} restTime={5} setDurationSeconds={3} onComplete={onComplete} onStop={onStop} isActive />);
    return { onComplete, onStop };
  }
  const tick = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000));

  it("recorre preparación, series y descanso, y anuncia los avisos", () => {
    vi.useFakeTimers();
    const { onComplete } = renderTimer();
    expect(screen.getByRole("status").textContent).toBe("Empieza en 10s");
    expect(screen.getByText("Preparación")).toBeTruthy();

    tick(10);
    expect(screen.getByText("Serie 1 de 2")).toBeTruthy();
    tick(3);
    expect(screen.getByText("Descanso · siguiente: serie 2 de 2")).toBeTruthy();
    tick(5);
    expect(screen.getByText("Serie 2 de 2")).toBeTruthy();
    tick(3);
    expect(screen.getByRole("status").textContent).toBe("¡Ejercicio terminado!");
    expect(onComplete).not.toHaveBeenCalled();
    tick(3);
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("detener durante la felicitación no lo da por completado", () => {
    vi.useFakeTimers();
    const { onComplete, onStop } = renderTimer();
    tick(10 + 3 + 5 + 3);
    expect(screen.getByRole("status").textContent).toBe("¡Ejercicio terminado!");

    fireEvent.click(screen.getByRole("button", { name: "Detener" }));
    expect(onStop).toHaveBeenCalledTimes(1);
    tick(5);
    expect(onComplete).not.toHaveBeenCalled();
  });
});
