/**
 * Regla de contraseña nueva (registro, restablecimiento y cambio en el perfil), la misma que aplica el backend:
 * entre 8 y 200 caracteres de cualquier tipo. Para entrar vale cualquier contraseña: las cuentas creadas antes
 * de la regla siguen pudiendo iniciar sesión.
 */
export const PASSWORD_MIN_LENGTH = 8;
export const PASSWORD_MAX_LENGTH = 200;
export const PASSWORD_HINT = `Mínimo ${PASSWORD_MIN_LENGTH} caracteres.`;

export function passwordRuleError(password: string): string | null {
  if (password.length < PASSWORD_MIN_LENGTH)
    return `La contraseña debe tener al menos ${PASSWORD_MIN_LENGTH} caracteres`;
  if (password.length > PASSWORD_MAX_LENGTH)
    return `La contraseña no puede tener más de ${PASSWORD_MAX_LENGTH} caracteres`;
  return null;
}
