/** Valor de rechazo común de los thunks: mensaje para la UI y, si existe, status y código del API. */
export interface ThunkError {
  message: string;
  status?: number;
  code?: string;
}
