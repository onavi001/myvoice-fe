# Play Store release — v1.1.39 (versionCode 46)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 46 |
| `MV_VERSION_NAME` | 1.1.39 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Nuevo modo manos libres: en el entreno toca el micrófono y di «listo», «siguiente», «anterior», «repite» o «más tiempo».
- Alarga el descanso 30 segundos con un toque.
- Menú nuevo: pestañas abajo para ir directo a tu rutina, tu progreso, el Coach IA y más opciones.
- Edita o crea rutinas desde la pantalla de tu rutina.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión incluye #189 a #192 (sin cambios de backend).

- **Manos libres (#189, #190):** en el modo entreno, tocar el micrófono: pide permiso de micrófono la primera vez y aparece la franja «Manos libres». Probar en casa y con algo de ruido:
  - «listo» marca el ejercicio y pasa al siguiente; «siguiente» / «anterior» cambian de ejercicio y Happy lo anuncia; «repite» vuelve a decirlo.
  - Con el temporizador en un descanso, «más tiempo» suma 30 s; sin descanso, Happy dice «No hay un descanso en marcha».
  - No debe activarse con la voz de Happy ni con una conversación larga. Valorar si molesta el «bip» del sistema al volver a escuchar.
  - Negar el permiso: lo explica y no se activa. Salir del entreno: deja de escuchar.
- **+30 s (#190):** en el temporizador, durante un descanso, el botón «+30 s» alarga el descanso y la serie siguiente empieza al terminar.
- **Pestañas (#191, #192):** abajo Rutina, Progreso, Coach IA (abre el chat) y Más. La barra no tapa contenido; se oculta al crear o editar una rutina y en el modo entreno. En Rutina, «Editar» y «+ Nueva» junto a las rutinas. En «Más», cerrar sesión funciona.
- Siguen funcionando «Continuar con Google», el modo sin conexión y el reto de 30 días.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.39` y `APP_ANDROID_LATEST_VERSION_CODE=46` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Play Console → Seguridad de los datos: la 1.1.39 añade el permiso de micrófono (`RECORD_AUDIO`) para el modo manos libres. La app no graba, no guarda y no envía el audio: lo procesa el servicio de reconocimiento de voz del teléfono y la app solo recibe el texto del comando, que se usa en el momento y no sale del dispositivo. Revisar el formulario con eso en mente (los datos que solo se procesan en el dispositivo no cuentan como recopilados); la política de privacidad ya lo explica.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Google Cloud: clientes OAuth de Android (paquete y SHA-1 de firma de Play y de subida) en el mismo proyecto que el cliente web.
- [ ] Generar AAB y subir → versionCode **46**.
