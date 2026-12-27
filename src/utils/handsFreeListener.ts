/**
 * Micrófono del modo manos libres. Usa el reconocimiento de voz del teléfono (plugin speech-recognition): gratis,
 * sin IA y sin enviar audio a nuestro servidor. Solo en la app de Android; en la web el plugin no funciona.
 */
import { Capacitor } from "@capacitor/core";
import { SpeechRecognition } from "@capacitor-community/speech-recognition";

/** silence: no oyó nada (se vuelve a escuchar); transient: fallo pasajero; permission/unavailable: no se puede. */
export type HandsFreeErrorKind = "silence" | "transient" | "permission" | "unavailable";

export class HandsFreeError extends Error {
  constructor(public readonly kind: HandsFreeErrorKind) {
    super(`hands-free: ${kind}`);
    this.name = "HandsFreeError";
  }
}

/** El reconocimiento se pide en español aunque el teléfono esté en otro idioma: la app y los comandos lo están. */
const LANGUAGE = "es-MX";

export function isHandsFreeSupported(): boolean {
  return Capacitor.isNativePlatform() && Capacitor.isPluginAvailable("SpeechRecognition");
}

/** Pide el permiso de micrófono si hace falta. */
export async function ensureMicPermission(): Promise<"granted" | "denied" | "unavailable"> {
  try {
    if (!(await SpeechRecognition.available()).available) return "unavailable";
    let status = await SpeechRecognition.checkPermissions();
    if (status.speechRecognition !== "granted") status = await SpeechRecognition.requestPermissions();
    return status.speechRecognition === "granted" ? "granted" : "denied";
  } catch {
    return "unavailable";
  }
}

/** Mensajes de error del plugin en Android (SpeechRecognizer) y lo que significan para el bucle de escucha. */
function classify(error: unknown): HandsFreeErrorKind {
  const message = error instanceof Error ? error.message : String(error ?? "");
  if (/no match|no speech input|didn't understand/i.test(message)) return "silence";
  if (/permission/i.test(message)) return "permission";
  if (/not available|not implemented|unimplemented/i.test(message)) return "unavailable";
  return "transient";
}

/** Escucha una frase y devuelve sus alternativas (de la más probable a la menos). Rechaza con HandsFreeError. */
export async function listenOnce(): Promise<string[]> {
  try {
    const result = await SpeechRecognition.start({
      language: LANGUAGE,
      maxResults: 5,
      partialResults: false,
      popup: false,
    });
    return (result.matches ?? []).filter((match): match is string => typeof match === "string");
  } catch (error) {
    throw new HandsFreeError(classify(error));
  }
}

/** Deja de escuchar. No se espera: en Android la llamada del plugin nunca responde. */
export function stopListening(): void {
  void SpeechRecognition.stop().catch(() => undefined);
}
