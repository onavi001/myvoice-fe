/**
 * Conecta el temporizador abierto con quien quiera alargar su descanso (el modo manos libres). Solo hay un
 * temporizador a la vez; mientras está abierto se registra aquí y al cerrarse se quita.
 */
type RestExtender = (seconds: number) => boolean;

let extender: RestExtender | null = null;

/** Lo llama el temporizador al abrirse. Devuelve la función para quitarse. */
export function registerRestExtender(fn: RestExtender): () => void {
  extender = fn;
  return () => {
    if (extender === fn) extender = null;
  };
}

/** Alarga el descanso en curso. false si no hay temporizador abierto o no está en un descanso. */
export function extendActiveRest(seconds: number): boolean {
  return extender ? extender(seconds) : false;
}
