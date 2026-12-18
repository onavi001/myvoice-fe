# Play Store release — v1.1.22 (versionCode 29)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 29 |
| `MV_VERSION_NAME` | 1.1.22 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Componentes de la app actualizados: más estable y rápida.
- Los recordatorios ya no piden permisos especiales de alarma.
- La app es más ligera: se quitó un componente que no se usaba.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión actualiza React, Tailwind, Redux Toolkit, framer-motion, chart.js y los plugins nativos (AdMob 8.5, sistema de archivos, compartir, notificaciones 8.3, app), y quita el plugin de cámara sin uso (PR #118, #119).

- Recordatorios: activarlos no abre los ajustes de «Alarmas y recordatorios» y el aviso llega a la hora elegida (con unos minutos de margen).
- Coach: al asignar una rutina a un cliente, al cliente le llega la notificación sin que se abran los ajustes del sistema.
- Anuncios: el banner de AdMob aparece y no tapa contenido.
- Exportar progreso (CSV) y el PDF de una rutina: se abre el menú de compartir.
- Compartir una medalla o una sesión como imagen.
- Botón atrás de Android y volver a la app desde segundo plano.
- Animaciones de inicio y login, y gráficas de progreso.
- Generar e importar una rutina con IA (PDF/TXT) y guardarla.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.22` y `APP_ANDROID_LATEST_VERSION_CODE=29` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y AdMob (`VITE_ADMOB_TESTING=false`).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **29**.
