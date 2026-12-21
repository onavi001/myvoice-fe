# Play Store release — v1.1.23 (versionCode 30)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 30 |
| `MV_VERSION_NAME` | 1.1.23 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Crear tu rutina es más fácil: responde 4 preguntas rápidas y listo.
- Al terminar ves un resumen claro de tu semana antes de guardar.
- Te sugerimos una plantilla para empezar al instante, sin esperar.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión cambia la creación de rutinas (PR #123).

- Con un usuario nuevo: la guía inicial señala «Crear mi rutina», luego las preguntas y al final «Guardar y empezar».
- Responder las 4 preguntas: cada toque pasa a la siguiente, «Atrás» conserva la respuesta y el teclado no tapa nada en «Opciones avanzadas».
- Generar con IA: durante la espera se ven los mensajes y la barra; si falla la conexión, las respuestas siguen ahí para reintentar.
- Resumen: se leen días y ejercicios; «Editar detalles» abre el editor y «Guardar y empezar» guarda y lleva a Mis rutinas.
- Plantilla sugerida (gimnasio): crea la rutina al instante.
- Importar desde PDF/TXT sigue funcionando y muestra la espera.
- Banner de AdMob y anuncio intersticial tras generar.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.23` y `APP_ANDROID_LATEST_VERSION_CODE=30` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y AdMob (`VITE_ADMOB_TESTING=false`).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **30**.
