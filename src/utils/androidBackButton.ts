import { App } from "@capacitor/app";
import { Capacitor } from "@capacitor/core";
import { closeTopDialog } from "../hooks/useEscapeKey";

/**
 * Botón atrás de Android: primero cierra el diálogo abierto (modo entrenamiento, temporizador, hojas...), como Escape.
 * Sin diálogos hace lo que hacía Capacitor por defecto: volver a la pantalla anterior o, en la primera, salir.
 * Devuelve la función para quitar el manejador. En la web no hace nada.
 */
export function registerAndroidBackButton(): () => void {
  if (!Capacitor.isNativePlatform()) return () => {};
  const listener = App.addListener("backButton", ({ canGoBack }) => {
    if (closeTopDialog()) return;
    if (canGoBack) window.history.back();
    else void App.exitApp();
  });
  return () => {
    void listener.then((handle) => handle.remove());
  };
}
