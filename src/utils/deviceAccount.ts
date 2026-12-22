// Si en este teléfono ya se abrió sesión alguna vez. No es dato de la cuenta (solo un sí/no) y por eso
// sobrevive al cerrar sesión: quien vuelve va directo al login en vez de a la bienvenida.
const KEY = "mv_device_has_account";

export function hasDeviceAccount(): boolean {
  try {
    return localStorage.getItem(KEY) === "true";
  } catch {
    return false;
  }
}

export function markDeviceHasAccount(): void {
  try {
    localStorage.setItem(KEY, "true");
  } catch {
    /* modo privado o sin espacio: solo se pierde el atajo al login */
  }
}
