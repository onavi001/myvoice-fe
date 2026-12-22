# Play Store release — v1.1.29 (versionCode 36)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 36 |
| `MV_VERSION_NAME` | 1.1.29 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Te avisamos en tus primeras semanas para que empieces a entrenar y no pierdas el ritmo.
- Ahora puedes dejar de compartir una rutina: el enlace que enviaste deja de funcionar.
- Rutinas con tildes y días más variados.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión añade los avisos de la primera semana (#149), el botón «Dejar de compartir» (#148) y el resumen sin «Día 1» repetido (#145). Las tildes y los días variados vienen del backend y ya funcionan en la 1.1.28.

- Cuenta nueva: crear rutina en «Crear mi rutina gratis»; en «¡Tu rutina está lista!» tocar «Empezar el Día 1» → Android pide permiso de notificaciones una vez y el modo entrenamiento abre igual.
- Sin entrenar: al día siguiente del registro, hacia las 18:00, llega «¿Listo para entrenar? Tu primer día (…) te espera.» (al tercer día, otro).
- Registrar una serie: los avisos de empezar se cancelan; 3 días sin entrenar → aviso de racha.
- Cerrar sesión: no llegan avisos de esa cuenta.
- «Hoy no, recuérdamelo mañana» sigue funcionando y no duplica el aviso del día siguiente.
- Mi rutina → «Compartir rutina» → aparece «Dejar de compartir»; al confirmar, el enlace abre «no encontrada».
- Resumen de la rutina generada: «Día 1» aparece una sola vez.
- Siguen sin aparecer anuncios; recordatorios semanales y notificación del coach siguen llegando.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.29` y `APP_ANDROID_LATEST_VERSION_CODE=36` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **36**.
