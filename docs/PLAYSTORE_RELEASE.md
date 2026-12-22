# Play Store release — v1.1.27 (versionCode 34)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 34 |
| `MV_VERSION_NAME` | 1.1.27 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Al abrir la app vas directo a iniciar sesión, sin pasar por la página de presentación.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión hace que la app abra directo en el login o en Inicio, en lugar de la presentación pública de la web (#136).

- Sin sesión (instalación nueva o tras cerrar sesión): la app abre en el login; no aparece «Descargar gratis» ni «Ya tengo cuenta».
- Con sesión: la app abre en Inicio.
- Cerrar sesión lleva al login y el botón «atrás» no vuelve a la presentación.
- Siguen sin aparecer anuncios ni el formulario de consentimiento.
- Recordatorios y notificación del coach siguen llegando.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.27` y `APP_ANDROID_LATEST_VERSION_CODE=34` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **34**.
