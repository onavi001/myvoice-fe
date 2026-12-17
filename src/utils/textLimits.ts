/**
 * Máximos de texto que acepta el servidor (myvoice-be `src/validators/limits.ts`). Con `maxLength` en los campos, el
 * usuario no puede escribir algo que luego se rechazaría al guardar.
 */
export const TEXT_LIMITS = {
  /** Nombres de rutina, día y ejercicio. */
  name: 200,
  /** Descanso, circuito. */
  short: 200,
  /** Notas y explicaciones. */
  long: 4000,
  username: 80,
  bio: 2000,
  goals: 2000,
} as const;
