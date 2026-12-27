# Play Store release — v1.1.35 (versionCode 42)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 42 |
| `MV_VERSION_NAME` | 1.1.35 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Si llevas unos días sin entrenar, Happy te recuerda qué día te toca, a la hora de tus recordatorios.
- Si la IA está muy solicitada, te damos una rutina base al momento y no se descuenta de tus generaciones.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión añade los avisos para volver a entrenar (#171) y el aviso de rutina base cuando la IA está saturada (#172, BE #103 ya en producción), y corrige el contador de generaciones con IA.

- Avisos de volver: con permiso de notificaciones, entrenar un día y adelantar la fecha del teléfono 3 días hasta pasada la hora del aviso (18:00, o la de los recordatorios si están activados): llega «Tu [día] te espera: N ejercicios…». A los 7 días: «Retomar también cuenta…».
- Volver a entrenar cancela los avisos pendientes (no llegan si ya entrenaste).
- Cerrar sesión cancela los avisos.
- Generar un plan de inicio (principiante sin notas): el contador «te quedan N generaciones» no baja.
- Generar con IA (intermedio): el contador baja 1. (El aviso «La IA está muy solicitada» solo aparece si Groq está saturado; está cubierto por tests.)
- AI Coach responde con normalidad.
- Siguen funcionando «¡Subes de nivel!», reordenar ejercicios y «Continuar con Google».

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.35` y `APP_ANDROID_LATEST_VERSION_CODE=42` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Google Cloud: clientes OAuth de Android (paquete y SHA-1 de firma de Play y de subida) en el mismo proyecto que el cliente web.
- [ ] Generar AAB y subir → versionCode **42**.
