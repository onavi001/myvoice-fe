# Play Store release — v1.1.24 (versionCode 31)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 31 |
| `MV_VERSION_NAME` | 1.1.24 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Escribe el nombre de un ejercicio y completamos series, repeticiones y descanso por ti.
- Te sugerimos primero los ejercicios que ya usas.
- En el modo entrenamiento, al marcar un ejercicio pasas solo al siguiente.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión incluye el autocompletado de ejercicios (#128), el avance automático del modo entrenamiento (#129), el arreglo de las pestañas de IA (#125) y notificaciones locales 8.3.2 (#127).

- Crear rutina manual: al escribir «press ban» aparece la lista; el teclado no la tapa y al tocar una sugerencia se rellenan series, repeticiones y descanso.
- Escribir un nombre completo («Sentadilla») y pasar a otro campo lo rellena; cambiar un valor a mano no se pierde al elegir otra sugerencia.
- Editar una rutina guardada: entrar y salir del nombre no cambia nada; «Más opciones» muestra circuito, músculos, consejos y notas.
- Modo entrenamiento: «Marcar como hecho» pasa al siguiente pendiente con el aviso; al terminar aparece la celebración.
- Crear rutina con IA: cambiar entre «Desde cero» y «Desde PDF / TXT» conserva las respuestas; durante la generación la otra pestaña está desactivada.
- Recordatorios y notificación del coach siguen llegando.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.24` y `APP_ANDROID_LATEST_VERSION_CODE=31` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y AdMob (`VITE_ADMOB_TESTING=false`).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **31**.
