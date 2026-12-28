# Play Store release — v1.1.40 (versionCode 47)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 47 |
| `MV_VERSION_NAME` | 1.1.40 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Descubre el modo manos libres: al empezar a entrenar te mostramos cómo controlar el entreno con la voz, sin tocar el teléfono.
- Correcciones generales.

## Lanzamiento

Recomendado: producción con **lanzamiento escalonado** (por ejemplo 20 %). Cuando llegue al teléfono, abrir un entreno y revisar la lista de abajo; si todo va bien, subir al 100 % el mismo día. Si algo falla, detener el lanzamiento.

## Qué conviene probar en un dispositivo real

Esta versión incluye #194 (backend: myvoice-be #124, ya en producción).

- **Aviso del modo manos libres:** al abrir el modo entreno por primera vez sale «Nuevo: entrena sin tocar el teléfono».
  - Se ve completo en una pantalla pequeña y no tapa el ejercicio.
  - «Probar ahora» pide el permiso de micrófono (si aún no se dio) y activa la franja «Manos libres».
  - «Ahora no» lo cierra; al salir y volver a entrar al entreno ya no sale.
- **Medición:** después de una sesión con algunos comandos, en la web, Admin → «Modo manos libres» muestra la sesión, los comandos y el aviso mostrado.
- Siguen funcionando los comandos («listo», «siguiente», «anterior», «repite», «más tiempo»), el «+30 s» y las pestañas de abajo.

## Después de publicar en Play Store

Cuando la versión esté disponible al 100 %, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.40` y `APP_ANDROID_LATEST_VERSION_CODE=47` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel), con myvoice-be #124.
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Sin permisos nuevos respecto a la 1.1.39 (8 permisos, incluido `RECORD_AUDIO`).
- [ ] Play Console → Seguridad de los datos: añadir **Actividad en la app → Interacciones con la app**: recopilado, no compartido, finalidad **Analíticas**, cifrado en tránsito, se puede solicitar la eliminación. Son conteos del modo manos libres (sesiones, comandos usados, frases no entendidas) ligados a la cuenta; nunca el audio ni el texto.
- [ ] Política de privacidad publicada en la web con la frase de los conteos del modo manos libres (2026-12-28).
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **47**.
