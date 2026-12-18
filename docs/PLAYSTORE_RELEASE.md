# Play Store release — v1.1.21 (versionCode 28)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 28 |
| `MV_VERSION_NAME` | 1.1.21 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Exportar progreso y rutinas abre el menú para guardar o compartir.
- Puedes borrar tu cuenta desde el perfil.
- El temporizador sigue a tiempo en segundo plano y la pantalla no se apaga al entrenar.
- Avisos claros sin conexión o si algo falla, con opción de reintentar.
- Rachas correctas aunque borres días de una rutina.
- Los coaches pueden guardar notas privadas de sus clientes.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

- Exportar progreso (Progreso → Exportar) y descargar el PDF de una rutina: se abre el menú de compartir; cerrarlo sin elegir nada no muestra errores (PR #113).
- Iniciar sesión, cerrar la app y volver: la sesión sigue abierta (las reglas de copia de seguridad de #114 no deben afectar el uso normal).
- Modo entrenamiento y temporizador: la pantalla no se apaga y el tiempo sigue bien tras bloquear el teléfono un rato.
- Botón atrás de Android con un diálogo abierto: lo cierra.
- Borrar cuenta desde el perfil (con una cuenta de prueba).
- Cambiar el correo: pide la contraseña actual.
- Generar e importar una rutina con IA y guardarla.
- Marcar ejercicios como hechos, registrar progreso a mano y editar un registro antiguo.
- Sin conexión: los mensajes salen en español y se puede reintentar.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.21` y `APP_ANDROID_LATEST_VERSION_CODE=28` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y AdMob (`VITE_ADMOB_TESTING=false`).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **28**.
