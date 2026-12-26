import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type SpeakOptions = { text: string; lang?: string; voice?: number; rate?: number };
const spoken: SpeakOptions[] = [];
let finishSpeech: (() => void)[] = [];
const speakMock = vi.fn(
  (options: SpeakOptions) =>
    new Promise<void>((resolve) => {
      spoken.push(options);
      finishSpeech.push(resolve);
    })
);
const stopMock = vi.fn(() => Promise.resolve());
let voices: { lang: string; name: string; default: boolean; localService: boolean; voiceURI: string }[] = [];

vi.mock("@capacitor-community/text-to-speech", () => ({
  TextToSpeech: {
    speak: (options: SpeakOptions) => speakMock(options),
    stop: () => stopMock(),
    getSupportedVoices: () => Promise.resolve({ voices }),
    isLanguageSupported: () => Promise.resolve({ supported: true }),
  },
}));

// jsdom no trae síntesis de voz: el navegador de prueba la "tiene".
Object.defineProperty(window, "speechSynthesis", { value: {}, configurable: true });

const voice = await import("./voiceCoach");

const flush = async () => {
  for (let i = 0; i < 10; i++) await Promise.resolve();
};

beforeEach(() => {
  localStorage.clear();
  spoken.length = 0;
  finishSpeech = [];
  speakMock.mockClear();
  stopMock.mockClear();
  voices = [];
  voice.resetVoiceCoachForTests();
});
afterEach(() => vi.useRealTimers());

describe("voice lines", () => {
  it("describes an exercise the way a coach would say it", () => {
    expect(
      voice.describeExerciseForSpeech({ name: "Press banca", sets: 4, reps: 10, repsUnit: "count", weight: 42.5 })
    ).toBe("Press banca, 4 series de 10 repeticiones con 42,5 kilos.");
    expect(
      voice.describeExerciseForSpeech({ name: "Plancha", sets: 3, reps: 30, repsUnit: "seconds", weight: 0 })
    ).toBe("Plancha, 3 series de 30 segundos.");
    expect(
      voice.describeExerciseForSpeech({
        name: "Curl",
        sets: 1,
        reps: 12,
        repsUnit: "count",
        weight: 20,
        weightUnit: "lb",
      })
    ).toBe("Curl, 1 serie de 12 repeticiones con 20 libras.");
  });

  it("says the first technique tip as a short cue", () => {
    expect(
      voice.techniqueCueForSpeech({
        tips: ["Baja como si te sentaras en una silla, con los talones apoyados y el pecho alto."],
      })
    ).toBe("Clave: baja como si te sentaras en una silla, con los talones apoyados y el pecho alto.");
    // Solo la primera frase: al oído, una idea por ejercicio.
    expect(
      voice.techniqueCueForSpeech({ tips: ["Espalda alta en el banco; sube apretando. Empieza con la barra sola."] })
    ).toBe("Clave: espalda alta en el banco; sube apretando.");
    expect(voice.techniqueCueForSpeech({ tips: ["Codos pegados"] })).toBe("Clave: codos pegados.");
    expect(voice.techniqueCueForSpeech({ tips: [] })).toBe("");
    expect(voice.techniqueCueForSpeech({})).toBe("");
    expect(voice.techniqueCueForSpeech({ tips: ["   "] })).toBe("");
    // Un consejo muy largo no se lee entero en mitad del entreno.
    expect(voice.techniqueCueForSpeech({ tips: [`${"palabra ".repeat(40)}final.`] })).toBe("");
  });

  it("makes record values speakable", () => {
    expect(
      voice.recordLine({ kind: "weight", exerciseName: "Sentadilla", value: "60 kg × 8", previous: "57,5 kg" })
    ).toBe("¡Nuevo récord en Sentadilla! 60 kilos por 8.");
    expect(voice.recordLine({ kind: "time", exerciseName: "Plancha", value: "50 s", previous: "45 s" })).toBe(
      "¡Nuevo récord en Plancha! 50 segundos."
    );
  });

  it("announces sets, the last set and rests", () => {
    expect(voice.setStartLine(1, 4)).toBe("¡Vamos! Serie 1 de 4.");
    expect(voice.setStartLine(4, 4)).toBe("¡Última serie! ¡Vamos!");
    expect(voice.setStartLine(1, 1)).toBe("¡Vamos!");
    expect(voice.restLine(60, 2, 3)).toBe("Descanso. 60 segundos.");
    expect(voice.restLine(90, 3, 3)).toBe("Descanso. 90 segundos. Luego, la última serie.");
  });
});

describe("speak", () => {
  it("is on by default, remembers when it is turned off and stops talking", async () => {
    expect(voice.isVoiceEnabled()).toBe(true);
    voice.setVoiceEnabled(false);
    expect(voice.isVoiceEnabled()).toBe(false);
    expect(localStorage.getItem("mv_voice_coach")).toBe("off");
    expect(stopMock).toHaveBeenCalled();
    voice.speak("Hola");
    await flush();
    expect(speakMock).not.toHaveBeenCalled();
  });

  it("queues lines and lets an interrupting line cut the queue", async () => {
    voice.speak("Uno");
    voice.speak("Dos");
    await flush();
    expect(spoken.map((s) => s.text)).toEqual(["Uno"]);

    voice.speak("Ya", { interrupt: true });
    expect(stopMock).toHaveBeenCalled();
    finishSpeech[0]();
    await flush();
    expect(spoken.map((s) => s.text)).toEqual(["Uno", "Ya"]);
  });

  it("does not get stuck when the speech engine never finishes", async () => {
    vi.useFakeTimers();
    voice.speak("Uno");
    voice.speak("Dos");
    await flush();
    expect(spoken.map((s) => s.text)).toEqual(["Uno"]);
    await vi.advanceTimersByTimeAsync(10_000);
    expect(spoken.map((s) => s.text)).toEqual(["Uno", "Dos"]);
  });

  it("prefers a Latin American Spanish voice on the web", async () => {
    voices = [
      { lang: "en-US", name: "English", default: true, localService: true, voiceURI: "en" },
      { lang: "es-ES", name: "España", default: false, localService: true, voiceURI: "es-ES" },
      { lang: "es-MX", name: "México", default: false, localService: true, voiceURI: "es-MX" },
    ];
    voice.speak("Hola");
    await flush();
    expect(spoken[0]).toMatchObject({ text: "Hola", lang: "es-MX", voice: 2 });
  });
});
