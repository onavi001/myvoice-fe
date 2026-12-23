# Play Store release — v1.1.30 (versionCode 37)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 37 |
| `MV_VERSION_NAME` | 1.1.30 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Medallas nuevas: cada logro tiene su propio dibujo y las rachas muestran su número.
- Happy se ve más nítido.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión añade las medallas rediseñadas y las imágenes nuevas de Happy (#151).

- Progreso → Logros: cada medalla tiene su dibujo; las de racha muestran 2, 4, 8, 16, 26; «Plan x4» y «Plan x10» muestran ×4 y ×10.
- Las medallas bloqueadas se ven grises con candado (sin «+»).
- La medalla destacada en la barra superior se ve bien en tamaño pequeño.
- Compartir una medalla: la imagen usa el diseño nuevo y Happy aparece nítido, sin manchas grises.
- Happy en «Tu rutina está lista», temporizador y Progreso: sin halos, parpadea y mueve la cola como antes.
- Siguen llegando los avisos de la primera semana y los recordatorios.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.30` y `APP_ANDROID_LATEST_VERSION_CODE=37` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **36**.
