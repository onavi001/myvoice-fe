# Play Store release — v1.1.20 (versionCode 27)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 27 |
| `MV_VERSION_NAME` | 1.1.20 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Los recordatorios de entrenamiento se repiten cada semana.
- El enlace de invitación del coach ya abre la app web correctamente.
- Los campos numéricos se pueden borrar y volver a escribir.
- Las rachas y medallas cuentan bien las semanas con actividad.
- Mejores avisos cuando algo falla al guardar o cargar.
- Más accesible con lector de pantalla.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

- Recordatorios: activarlos, cerrar la app y comprobar que avisan a la hora elegida la semana siguiente (PR #50).
- Actualizar la app: el diálogo abre la tienda una sola vez (PR #51).
- Coach: "Copiar enlace" en la tarjeta de invitación copia `https://myvoice-fit.netlify.app/join-coach/…` y abre la pantalla de unirse en otro teléfono (PR #61).
- Compartir una medalla o una sesión como imagen.
- Importar una rutina con PDF/TXT.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y AdMob (`VITE_ADMOB_TESTING=false`).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **27**.
