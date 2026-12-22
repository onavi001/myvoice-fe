# Play Store release — v1.1.28 (versionCode 35)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 35 |
| `MV_VERSION_NAME` | 1.1.28 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Prueba la app sin registrarte: responde 4 preguntas y la IA crea tu rutina al momento.
- Nueva pantalla de bienvenida.
- Comparte tu rutina con un enlace; tus pesos y notas no se comparten.
- Al guardar tu rutina te guiamos para empezar el Día 1 o te lo recordamos mañana.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión añade la bienvenida y la prueba sin registro (#139), el primer entrenamiento guiado (#140) y compartir rutinas (#142).

- Instalación nueva (o datos borrados): la app abre en la bienvenida; «Ya tengo cuenta» lleva al login.
- Tras haber iniciado sesión una vez y cerrarla: la app abre directo en el login.
- «Crear mi rutina gratis»: responder las preguntas, ver la rutina generada, crear cuenta y que la rutina quede guardada en Mi rutina.
- Al terminar aparece «¡Tu rutina está lista!»: «Empezar el Día 1» abre el día 1; «Hoy no, recuérdamelo mañana» programa un aviso para mañana a las 18:00.
- En Mi rutina, «Compartir rutina» abre el menú de compartir del teléfono; el enlace abierto en otro dispositivo muestra la rutina sin pesos ni notas.
- El botón de Google no aparece en la app (solo web, y apagado hasta configurarlo).
- Siguen sin aparecer anuncios; recordatorios y notificación del coach siguen llegando.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.28` y `APP_ANDROID_LATEST_VERSION_CODE=35` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **35**.
