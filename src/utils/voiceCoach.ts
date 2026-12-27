/**
 * Voz de Happy durante el entreno. En la app usa el motor de voz de Android (plugin text-to-speech) porque el
 * WebView no trae speechSynthesis; en la web el mismo plugin usa la voz del navegador.
 */
import { Capacitor } from "@capacitor/core";
import { TextToSpeech } from "@capacitor-community/text-to-speech";
import type { PersonalRecordHit } from "./exerciseHistory";

const STORAGE_KEY = "mv_voice_coach";
/** Preferencia de acento: primero español latino, luego cualquier español. */
const PREFERRED_LANGS = ["es-MX", "es-US", "es-419", "es-ES", "es"];
/** Si el motor no avisa que terminó, la cola sigue tras este tiempo (mínimo) o ~150 ms por letra. */
const MIN_LINE_MS = 4000;
const MS_PER_CHAR = 150;

type Listener = () => void;
const listeners = new Set<Listener>();

let generation = 0;
let chain: Promise<void> = Promise.resolve();
let nativeLang: string | null = null;

function readEnabled(): boolean {
  try {
    return localStorage.getItem(STORAGE_KEY) !== "off";
  } catch {
    return true;
  }
}

/** La voz está activada salvo que el usuario la haya apagado. */
export function isVoiceEnabled(): boolean {
  return readEnabled();
}

export function setVoiceEnabled(enabled: boolean): void {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? "on" : "off");
  } catch {
    // Sin almacenamiento la preferencia dura lo que la sesión.
  }
  if (!enabled) stopSpeaking();
  listeners.forEach((listener) => listener());
}

export function subscribeVoiceEnabled(listener: Listener): () => void {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

/** ¿Hay motor de voz? En Android siempre; en la web depende del navegador. */
export function isVoiceAvailable(): boolean {
  return Capacitor.isNativePlatform() || (typeof window !== "undefined" && "speechSynthesis" in window);
}

export function stopSpeaking(): void {
  generation += 1;
  chain = Promise.resolve();
  void TextToSpeech.stop().catch(() => undefined);
}

async function nativeLanguage(): Promise<string> {
  if (nativeLang) return nativeLang;
  for (const lang of PREFERRED_LANGS) {
    try {
      if ((await TextToSpeech.isLanguageSupported({ lang })).supported) {
        nativeLang = lang;
        return lang;
      }
    } catch {
      break;
    }
  }
  nativeLang = "es-ES";
  return nativeLang;
}

/** En la web se elige la voz a mano: con solo `lang`, algunos navegadores leen el español con voz inglesa. */
async function webVoice(): Promise<{ lang: string; voice?: number }> {
  try {
    const { voices } = await TextToSpeech.getSupportedVoices();
    for (const lang of PREFERRED_LANGS) {
      const index = voices.findIndex((v) => v.lang.replace("_", "-").toLowerCase().startsWith(lang.toLowerCase()));
      if (index >= 0) return { lang: voices[index].lang, voice: index };
    }
  } catch {
    // Sin lista de voces se deja que el navegador elija.
  }
  return { lang: "es-MX" };
}

function withTimeout(promise: Promise<void>, ms: number): Promise<void> {
  return new Promise((resolve) => {
    const timer = setTimeout(resolve, ms);
    promise
      .catch(() => undefined)
      .finally(() => {
        clearTimeout(timer);
        resolve();
      });
  });
}

/**
 * Dice una frase si la voz está activada. Por defecto espera a que termine la anterior; con `interrupt` corta lo
 * que se esté diciendo (cambios de fase del temporizador: una frase atrasada confunde más que ayuda).
 */
export function speak(text: string, options: { interrupt?: boolean } = {}): void {
  const line = text.trim();
  if (!line || !readEnabled() || !isVoiceAvailable()) return;
  if (options.interrupt) stopSpeaking();
  const gen = generation;
  chain = chain.then(async () => {
    if (gen !== generation || !readEnabled()) return;
    const target = Capacitor.isNativePlatform() ? { lang: await nativeLanguage() } : await webVoice();
    if (gen !== generation) return;
    const speech = TextToSpeech.speak({ text: line, rate: 1, ...target });
    await withTimeout(speech, Math.max(MIN_LINE_MS, line.length * MS_PER_CHAR));
  });
}

/** Se resuelve cuando Happy termina todo lo que tenía en cola (el modo manos libres no escucha mientras habla). */
export async function whenSpeechIdle(): Promise<void> {
  let current: Promise<void>;
  do {
    current = chain;
    await current.catch(() => undefined);
  } while (current !== chain);
}

/** Solo para tests: vuelve al estado inicial del módulo. */
export function resetVoiceCoachForTests(): void {
  generation += 1;
  chain = Promise.resolve();
  nativeLang = null;
}

const spokenNumber = (value: number) => String(Math.round(value * 100) / 100).replace(".", ",");

type SpeakableExercise = {
  name: string;
  sets: number | string;
  reps: number | string;
  repsUnit?: string;
  weight?: number | string;
  weightUnit?: string;
};

/** «Press banca, 4 series de 10 repeticiones con 40 kilos.» */
export function describeExerciseForSpeech(exercise: SpeakableExercise): string {
  const sets = Number(exercise.sets) || 0;
  const reps = Number(exercise.reps) || 0;
  const weight = Number(exercise.weight) || 0;
  const name = exercise.name.trim();
  if (sets <= 0 || reps <= 0) return `${name}.`;
  const setsText = `${sets} ${sets === 1 ? "serie" : "series"}`;
  if (exercise.repsUnit === "seconds") return `${name}, ${setsText} de ${reps} segundos.`;
  const repsText = `${reps} ${reps === 1 ? "repetición" : "repeticiones"}`;
  const weightText =
    weight > 0 ? ` con ${spokenNumber(weight)} ${exercise.weightUnit === "lb" ? "libras" : "kilos"}` : "";
  return `${name}, ${setsText} de ${repsText}${weightText}.`;
}

const MAX_CUE_LENGTH = 160;

/**
 * La primera frase del primer consejo como «Clave: …», para quien empieza y no sabe cómo se hace. Vacío si no hay
 * consejo o si es demasiado largo para decirlo en mitad del entreno.
 */
export function techniqueCueForSpeech(exercise: { tips?: string[] }): string {
  const tip = (exercise.tips?.[0] ?? "").trim();
  if (!tip) return "";
  const sentence = (tip.match(/^[^.!?]*[.!?]?/)?.[0] ?? tip).trim().replace(/[.!?]?$/, ".");
  if (sentence.length > MAX_CUE_LENGTH) return "";
  return `Clave: ${sentence.charAt(0).toLocaleLowerCase("es")}${sentence.slice(1)}`;
}

/** Convierte «42,5 kg × 10» o «50 s» en algo que se entienda al oído. */
function speakableValue(value: string): string {
  return value
    .replace(/\s*×\s*/g, " por ")
    .replace(/\bkg\b/g, "kilos")
    .replace(/\blb\b/g, "libras")
    .replace(/(\d)\s*s\b/g, "$1 segundos")
    .replace(/\breps\b/g, "repeticiones");
}

export function recordLine(record: PersonalRecordHit): string {
  return `¡Nuevo récord en ${record.exerciseName}! ${speakableValue(record.value)}.`;
}

export function setStartLine(set: number, sets: number): string {
  if (sets <= 1) return "¡Vamos!";
  if (set >= sets) return "¡Última serie! ¡Vamos!";
  return `¡Vamos! Serie ${set} de ${sets}.`;
}

/** `nextSet` es la serie que sigue al descanso. */
export function restLine(seconds: number, nextSet: number, sets: number): string {
  const base = `Descanso. ${seconds} segundos.`;
  return nextSet >= sets && sets > 1 ? `${base} Luego, la última serie.` : base;
}
