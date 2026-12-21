# Play Store release — v1.1.26 (versionCode 33)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 33 |
| `MV_VERSION_NAME` | 1.1.26 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- La app ya no tiene anuncios: entrena sin interrupciones.
- En la vista simple, al terminar un día puedes empezarlo de nuevo con un toque.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión quita los anuncios de la app (#134) y permite reiniciar un día terminado desde la vista simple (#133).

- No aparece ningún banner arriba en ninguna pantalla (Mi rutina, Progreso, IA, modo entrenamiento) y el contenido empieza justo bajo la barra, sin hueco.
- Generar una rutina con IA y regenerar los videos de un ejercicio no muestran anuncios a pantalla completa ni el aviso «puede mostrarse un anuncio breve».
- Primera apertura tras instalar desde cero: no aparece el formulario de consentimiento de anuncios.
- Vista simple: marcar todos los ejercicios de un día muestra «¡Día completado!»; «Empezar de nuevo este día» los desmarca y vuelve «Toca ahora» al primero.
- Recordatorios y notificación del coach siguen llegando.

## Play Console: declarar que la app ya no tiene anuncios

Al subir esta versión (primera sin AdMob):

1. **Contenido de la app → Anuncios**: «No, mi app no contiene anuncios». Así desaparece la etiqueta «Contiene anuncios» de la ficha.
2. **Contenido de la app → ID de publicidad**: «No» (el manifest quita `AD_ID` y los permisos de AdServices).
3. **Seguridad de los datos**: quitar los identificadores del dispositivo y los datos usados para publicidad, si estaban declarados.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.26` y `APP_ANDROID_LATEST_VERSION_CODE=33` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (ver arriba).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **33**.
