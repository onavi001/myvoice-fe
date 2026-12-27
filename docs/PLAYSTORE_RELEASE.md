# Play Store release — v1.1.37 (versionCode 44)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 44 |
| `MV_VERSION_NAME` | 1.1.37 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Nuevo «Reto de 30 días»: entrena 12 días en un mes y Happy lleva la cuenta, con calendario y mensajes para no aflojar.
- Al completarlo, comparte tu medalla del reto.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión añade el «Reto de 30 días» (#177, BE #114 ya en producción).

- En la rutina aparece la invitación «Reto de 30 días» (no sale mientras se muestra la tarjeta del primer entreno). «Ahora no» la esconde.
- «Empezar el reto»: la tarjeta pasa a «Día 1 de 30 · 0 de 12 días».
- Marcar un ejercicio: la cuenta sube a 1 al momento y el mensaje cambia.
- «Ver calendario»: 30 casillas, hoy resaltado y el día entrenado en verde. «Dejar el reto» pide confirmación.
- Admin (cuenta admin): en «Usuarios nuevos» aparece el bloque «Reto de 30 días».
- Siguen funcionando «¡Subes de nivel!», los avisos de volver a entrenar y «Continuar con Google».

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.37` y `APP_ANDROID_LATEST_VERSION_CODE=44` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Google Cloud: clientes OAuth de Android (paquete y SHA-1 de firma de Play y de subida) en el mismo proyecto que el cliente web.
- [ ] Generar AAB y subir → versionCode **44**.
