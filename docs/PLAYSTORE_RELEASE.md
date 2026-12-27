# Play Store release — v1.1.38 (versionCode 45)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 45 |
| `MV_VERSION_NAME` | 1.1.38 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Entrena sin conexión: marca ejercicios y cambia pesos sin internet; se guardan y se suben solos al volver la red.
- Al terminar el plan de inicio, elige tu siguiente plan: intermedio al instante o personalizado con IA.
- Nuevo resumen semanal en Progreso, con tus récords.
- Avisos para no perder tu meta semanal ni el reto de 30 días.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión incluye #180 a #186 (BE #117 ya en producción).

- **Abrir sin conexión (#183):** cerrar la app del todo, activar modo avión y abrirla: sigue la sesión (no pide login) y se ven las rutinas y el progreso.
- **Entrenar sin conexión (#182, #184):** en modo avión, cambiar el peso de un ejercicio y marcarlo hecho. Arriba aparece «Sin conexión… 2 cambios guardados en el teléfono». Quitar el modo avión: el aviso desaparece y en Progreso está la entrada con el peso nuevo (sin duplicados).
- **Graduación (#181):** con un plan de inicio y 12 entrenos (o 4 por día del plan) aparece «¡Te gradúas!». «Plan intermedio al instante» crea «Plan intermedio (…)» y «Empezar el plan intermedio» lo abre; «Personalizar con IA» abre Crear con IA con «Ya entreno» marcado y la nota escrita.
- **Resumen semanal (#186):** en Progreso, «Tu semana» con días, ejercicios, comparación con la semana pasada y récords.
- **Avisos (#180, #185):** con el reto empezado y permiso de notificaciones, no llegan dos avisos el mismo día; el de la meta semanal llega el último día en que todavía se puede cumplir.
- Siguen funcionando «Continuar con Google», «¡Subes de nivel!» y el reto de 30 días.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.38` y `APP_ANDROID_LATEST_VERSION_CODE=45` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Google Cloud: clientes OAuth de Android (paquete y SHA-1 de firma de Play y de subida) en el mismo proyecto que el cliente web.
- [ ] Generar AAB y subir → versionCode **45**.
