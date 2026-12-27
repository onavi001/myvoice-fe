/** Comandos del modo manos libres del entreno. */
export type HandsFreeCommand = "done" | "next" | "previous" | "repeat" | "moreTime";

/** Más palabras que esto ya no es un comando: es conversación, la tele o la propia voz de Happy. */
const MAX_WORDS = 4;

const PHRASES: Array<[HandsFreeCommand, string[]]> = [
  ["done", ["listo", "lista", "hecho", "hecha", "termine", "ya termine", "ya quedo"]],
  ["next", ["siguiente", "proximo", "proximo ejercicio", "siguiente ejercicio", "adelante"]],
  ["previous", ["anterior", "atras", "regresa", "ejercicio anterior"]],
  ["repeat", ["repite", "repitelo", "repetir", "otra vez", "de nuevo"]],
  ["moreTime", ["mas tiempo", "mas descanso", "espera", "esperame"]],
];

function normalize(text: string): string {
  return text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9ñ\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function commandOf(utterance: string): HandsFreeCommand | null {
  const text = normalize(utterance);
  if (!text) return null;
  const words = text.split(" ");
  if (words.length > MAX_WORDS) return null;
  // «ya» es demasiado común para buscarlo dentro de una frase: solo vale dicho solo.
  if (text === "ya") return "done";
  const padded = ` ${text} `;
  for (const [command, phrases] of PHRASES) {
    if (phrases.some((phrase) => padded.includes(` ${phrase} `))) return command;
  }
  return null;
}

/** El primer comando que aparezca en las alternativas del reconocedor (de la más probable a la menos), o null. */
export function parseHandsFreeCommand(matches: string[]): HandsFreeCommand | null {
  for (const match of matches) {
    const command = commandOf(match ?? "");
    if (command) return command;
  }
  return null;
}
