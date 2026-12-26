# Play Store release — v1.1.34 (versionCode 41)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 41 |
| `MV_VERSION_NAME` | 1.1.34 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- ¡Subes de nivel! Tu plan de inicio crece contigo: cuando llevas varios entrenos, Happy te propone una serie más o más repeticiones. Tú decides cuándo.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión añade la progresión del plan de inicio (#168, BE #100 ya en producción) y el embudo «Plan de inicio» en Admin (#169, BE #101). Solo los planes de inicio guardados con esta versión (o en la web nueva) pueden subir de nivel.

- Rutina con IA o prueba sin cuenta, nivel principiante sin notas: guardar el plan de inicio.
- Completar 3 días del plan (o una vuelta si tiene más días): en la pantalla de rutina aparece «¡Subes de nivel!» con «Etapa 2: una serie más», tanto en vista simple como completa.
- «Subir de nivel»: muestra «¡Listo! Ya estás en la etapa 2» y los ejercicios de fuerza tienen una serie más (máx. 4); los ejercicios ya marcados siguen marcados.
- «Ahora no»: la tarjeta desaparece y vuelve tras el siguiente entreno.
- Sin conexión: «Subir de nivel» muestra el error y deja reintentar.
- Una rutina normal (no plan de inicio) nunca muestra la tarjeta.
- Admin (cuenta admin) → «Usuarios nuevos»: se ve el bloque «Plan de inicio».
- Siguen funcionando reordenar ejercicios, «Hoy te toca» y «Continuar con Google».

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.34` y `APP_ANDROID_LATEST_VERSION_CODE=41` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Google Cloud: clientes OAuth de Android (paquete y SHA-1 de firma de Play y de subida) en el mismo proyecto que el cliente web.
- [ ] Generar AAB y subir → versionCode **41**.
