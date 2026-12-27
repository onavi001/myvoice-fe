import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const playTimerCue = vi.fn();
vi.mock("../utils/shortBeep", () => ({
  playTimerCue: (...args: unknown[]) => playTimerCue(...args),
  primeTimerAudio: () => Promise.resolve(),
}));
vi.mock("./mascot/HappyCoach", () => ({ default: () => <p>¡Bien hecho!</p> }));
const speak = vi.fn();
const stopSpeaking = vi.fn();
vi.mock("../utils/voiceCoach", async (importOriginal) => ({
  ...(await importOriginal<typeof import("../utils/voiceCoach")>()),
  speak: (...args: unknown[]) => speak(...args),
  stopSpeaking: () => stopSpeaking(),
  isVoiceAvailable: () => true,
}));

const { default: Timer } = await import("./Timer");
const { extendActiveRest } = await import("../utils/restTimerControl");

// 10 s de preparación, series de 20 s y 30 s de descanso: prep 0-10, serie 1 10-30, descanso 30-60, serie 2 60-80.
const props = { sets: 2, restTime: 30, setDurationSeconds: 20 };

function renderTimer() {
  const onComplete = vi.fn();
  const onStop = vi.fn();
  render(<Timer {...props} isActive onComplete={onComplete} onStop={onStop} />);
  return { onComplete, onStop };
}

const label = () => screen.getByRole("dialog", { name: "Temporizador de ejercicio" }).textContent ?? "";

/** El sistema congela los intervalos en segundo plano: pasa el tiempo sin que se ejecuten. */
function sleepInBackground(ms: number) {
  vi.setSystemTime(Date.now() + ms);
}

describe("Timer", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    playTimerCue.mockClear();
    speak.mockClear();
    stopSpeaking.mockClear();
  });
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("recorre preparación, series y descansos con su cuenta atrás y pitidos", () => {
    const { onComplete } = renderTimer();
    expect(label()).toContain("Preparación");
    expect(label()).toContain("10 s");

    act(() => vi.advanceTimersByTime(6_000));
    expect(label()).toContain("4 s");
    expect(playTimerCue.mock.calls.map(([cue]) => cue)).toEqual(["prep-countdown", "prep-countdown"]);

    act(() => vi.advanceTimersByTime(4_000));
    expect(label()).toContain("Serie 1 de 2");
    expect(label()).toContain("20 s");

    act(() => vi.advanceTimersByTime(20_000));
    expect(label()).toContain("Descanso · siguiente: serie 2 de 2");
    expect(label()).toContain("30 s");

    act(() => vi.advanceTimersByTime(30_000));
    expect(label()).toContain("Serie 2 de 2");

    act(() => vi.advanceTimersByTime(20_000));
    expect(label()).toContain("¡Ejercicio terminado!");
    const cues = playTimerCue.mock.calls.map(([cue]) => cue);
    expect(cues.filter((c) => c === "prep-countdown")).toHaveLength(5);
    expect(cues.filter((c) => c === "work-countdown")).toHaveLength(10);
    expect(cues.filter((c) => c === "rest-countdown")).toHaveLength(5);
    expect(cues.slice(-2)).toEqual(["set-complete", "workout-complete"]);
    // Fin de serie 1 y de la 2; fin de la preparación y del descanso.
    expect(cues.filter((c) => c === "set-complete")).toHaveLength(2);
    expect(cues.filter((c) => c === "rest-complete")).toHaveLength(2);

    // La felicitación se ve 3 s antes de cerrar.
    act(() => vi.advanceTimersByTime(2_900));
    expect(onComplete).not.toHaveBeenCalled();
    act(() => vi.advanceTimersByTime(100));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("al volver de segundo plano muestra el tiempo real, no el que contaron los intervalos", () => {
    renderTimer();
    act(() => vi.advanceTimersByTime(30_000)); // empieza el descanso de 30 s
    expect(label()).toContain("Descanso");

    // Bloquea el móvil 20 s durante el descanso.
    sleepInBackground(20_000);
    act(() => {
      document.dispatchEvent(new Event("visibilitychange"));
    });
    expect(label()).toContain("Descanso");
    expect(label()).toContain("10 s");
  });

  it("si el descanso terminó en segundo plano, pasa a la siguiente fase sin soltar todos los pitidos atrasados", () => {
    renderTimer();
    act(() => vi.advanceTimersByTime(30_000));
    playTimerCue.mockClear();

    sleepInBackground(40_000); // 30 s de descanso + 10 s de la serie 2
    act(() => vi.advanceTimersByTime(1_000));

    expect(label()).toContain("Serie 2 de 2");
    expect(label()).toContain("9 s");
    expect(playTimerCue.mock.calls.map(([cue]) => cue)).toEqual(["rest-complete"]);
  });

  it("si terminó todo en segundo plano, felicita y completa una sola vez", () => {
    const { onComplete } = renderTimer();
    sleepInBackground(5 * 60_000);
    act(() => vi.advanceTimersByTime(1_000));

    expect(label()).toContain("¡Ejercicio terminado!");
    expect(playTimerCue.mock.calls.map(([cue]) => cue)).toEqual(["set-complete", "workout-complete"]);
    act(() => vi.advanceTimersByTime(10_000));
    expect(onComplete).toHaveBeenCalledTimes(1);
  });

  it("mantiene la pantalla encendida mientras corre", async () => {
    const request = vi.fn(async () => ({ released: false, release: vi.fn(async () => {}) }));
    Object.defineProperty(navigator, "wakeLock", { value: { request }, configurable: true });
    try {
      renderTimer();
      expect(request).toHaveBeenCalledWith("screen");
    } finally {
      Reflect.deleteProperty(navigator, "wakeLock");
    }
  });

  it.each([
    [5_000_000, "Serie 1 de 100"],
    [2.5, "Serie 1 de 2"],
    [0, "Serie 1 de 1"],
  ])("con %s series (un dato mal escrito) no se cuelga y muestra %s", (sets, text) => {
    render(<Timer {...props} sets={sets} isActive onComplete={vi.fn()} onStop={vi.fn()} />);
    act(() => vi.advanceTimersByTime(10_000));
    expect(label()).toMatch(new RegExp(`${text}(?![\\d.])`));
  });

  it("Detener para el temporizador y no completa", () => {
    const { onComplete, onStop } = renderTimer();
    act(() => vi.advanceTimersByTime(12_000));
    act(() => screen.getByRole("button", { name: /Detener/ }).click());
    expect(onStop).toHaveBeenCalledTimes(1);
    act(() => vi.advanceTimersByTime(5 * 60_000));
    expect(onComplete).not.toHaveBeenCalled();
  });

  it("Happy anuncia el ejercicio, cada serie, los descansos y el final", () => {
    render(
      <Timer
        {...props}
        announcement="Press banca, 2 series de 10 repeticiones."
        isActive
        onComplete={vi.fn()}
        onStop={vi.fn()}
      />
    );
    const lines = () => speak.mock.calls.map(([text]) => text as string);
    const lastLine = () => lines()[lines().length - 1];
    expect(lines()).toEqual(["Prepárate. Press banca, 2 series de 10 repeticiones."]);

    act(() => vi.advanceTimersByTime(10_000));
    expect(lastLine()).toBe("¡Vamos! Serie 1 de 2.");
    act(() => vi.advanceTimersByTime(20_000));
    expect(lastLine()).toBe("Descanso. 30 segundos. Luego, la última serie.");
    act(() => vi.advanceTimersByTime(20_000));
    expect(lastLine()).toBe("10 segundos.");
    act(() => vi.advanceTimersByTime(10_000));
    expect(lastLine()).toBe("¡Última serie! ¡Vamos!");
    act(() => vi.advanceTimersByTime(20_000));
    expect(lastLine()).toBe("¡Ejercicio terminado! Buen trabajo.");
    // Los cambios de fase cortan la frase anterior; el aviso de 10 s no.
    expect(speak.mock.calls.filter(([, options]) => options?.interrupt)).toHaveLength(5);
  });

  it("Detener también calla la voz", () => {
    renderTimer();
    act(() => screen.getByRole("button", { name: /Detener/ }).click());
    expect(stopSpeaking).toHaveBeenCalled();
  });

  it("«+30 s» alarga solo el descanso en curso, por botón o por voz", () => {
    renderTimer();
    // Fuera del descanso no hay botón y la voz no lo alarga.
    expect(screen.queryByRole("button", { name: "Alargar el descanso 30 segundos" })).toBeNull();
    expect(extendActiveRest(30)).toBe(false);

    act(() => vi.advanceTimersByTime(35_000));
    expect(label()).toContain("Descanso");
    expect(label()).toContain("25 s");

    act(() => screen.getByRole("button", { name: "Alargar el descanso 30 segundos" }).click());
    expect(label()).toContain("55 s");
    expect(speak).toHaveBeenCalledWith("30 segundos más.", { interrupt: true });

    let extended = false;
    act(() => {
      extended = extendActiveRest(30);
    });
    expect(extended).toBe(true);
    expect(label()).toContain("85 s");

    // La serie 2 empieza cuando termina el descanso alargado.
    act(() => vi.advanceTimersByTime(84_000));
    expect(label()).toContain("Descanso");
    act(() => vi.advanceTimersByTime(1_000));
    expect(label()).toContain("Serie 2 de 2");
  });

  it("al cerrar el temporizador la voz ya no puede alargar nada", () => {
    renderTimer();
    act(() => vi.advanceTimersByTime(35_000));
    cleanup();
    expect(extendActiveRest(30)).toBe(false);
  });
});
