# Play Store release — v1.1.42 (versionCode 49)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 49 |
| `MV_VERSION_NAME` | 1.1.42 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- ¿Te gusta My Voice Fit? Ahora puedes calificarla sin salir de la app.
- Correcciones generales.

## Lanzamiento

Producción con **lanzamiento escalonado** (por ejemplo 20 %). Cuando llegue al teléfono, revisar la lista de abajo; si todo va bien, subir al 100 % el mismo día.

## Qué conviene probar en un dispositivo real

Esta versión añade la ventana de reseña de Google Play (plugin `@capacitor-community/in-app-review`, sin cambios de backend).

- **Reseña:** se pide al tocar «Continuar» (o cerrar) en la felicitación de «Terminaste tu rutina», a partir del **3.er entreno terminado desde que se instala esta versión**, y como mucho una vez cada 120 días.
  - Google decide si la ventana aparece: tiene un límite propio y no la vuelve a mostrar a quien ya calificó. Que no salga no es un error.
  - Solo aparece en la app instalada desde Play Store. En instalaciones de prueba (por ejemplo «Compartir apps internamente») se ve, pero el botón de enviar está desactivado.
  - Si no aparece o falla, la app sigue igual, sin mensajes de error.
- Siguen funcionando la felicitación (compartir, invitar), el modo manos libres y las pestañas de abajo.

## Después de publicar en Play Store

Cuando la versión esté disponible al 100 %, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.42` y `APP_ANDROID_LATEST_VERSION_CODE=49` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Sin permisos nuevos respecto a la 1.1.41 (8 permisos, incluido `RECORD_AUDIO`).
- [ ] Seguridad de los datos: sin cambios respecto a la 1.1.41 (la ventana de reseña es de Google Play; la app no recopila datos nuevos).
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **49**.
