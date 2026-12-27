# Play Store release — v1.1.36 (versionCode 43)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 43 |
| `MV_VERSION_NAME` | 1.1.36 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Más estabilidad: si algo falla en tu teléfono, nos enteramos al momento (sin datos personales) para arreglarlo cuanto antes.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión añade el registro de errores de la app (#175, BE #111 y #112 ya en producción). No cambia pantallas de usuario.

- La app abre y funciona con normalidad: entrar, ver la rutina, marcar ejercicios, progreso.
- Admin (con cuenta admin): aparece la sección «Errores de la app» (vacía o con errores reales) y «Marcar como resuelto» quita uno.
- Sin conexión, la app no muestra avisos nuevos por el registro de errores (se pierde en silencio).
- Siguen funcionando «¡Subes de nivel!», los avisos de volver a entrenar, reordenar ejercicios y «Continuar con Google».

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.36` y `APP_ANDROID_LATEST_VERSION_CODE=43` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Google Cloud: clientes OAuth de Android (paquete y SHA-1 de firma de Play y de subida) en el mismo proyecto que el cliente web.
- [ ] Generar AAB y subir → versionCode **43**.
