# Play Store release — v1.1.25 (versionCode 32)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 32 |
| `MV_VERSION_NAME` | 1.1.25 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Nueva vista simple en Mi rutina: ves qué ejercicio toca y anotas peso y notas sin distracciones.
- Cambia a la vista completa cuando quieras ver todos los datos y opciones.
- El modo entrenamiento también se simplifica en la vista simple.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión incluye la vista simple y completa de «Mi rutina» (#131).

- Al abrir «Mi rutina» aparece la vista simple: cada ejercicio muestra «series × reps · descanso · peso» y el primero pendiente lleva «Toca ahora».
- Marcar un ejercicio mueve «Toca ahora» al siguiente pendiente.
- Abrir un ejercicio en la vista simple: solo peso, unidad y notas; el teclado numérico permite decimales y «Guardar» registra el progreso.
- Cambiar a «Completa»: vuelven PDF y compartir, progreso, recordatorios, videos y todos los campos; cerrar y abrir la app recuerda la vista elegida.
- Modo entrenamiento en vista simple: video, temporizador, peso y notas; en vista completa, todos los campos.
- Recordatorios y notificación del coach siguen llegando.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.25` y `APP_ANDROID_LATEST_VERSION_CODE=32` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y AdMob (`VITE_ADMOB_TESTING=false`).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **32**.
