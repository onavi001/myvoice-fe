# Play Store release — v1.1.41 (versionCode 48)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 48 |
| `MV_VERSION_NAME` | 1.1.41 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Las respuestas del Coach IA ahora se leen mejor, con negritas y listas.
- Correcciones generales.

## Lanzamiento

Producción con **lanzamiento escalonado** (por ejemplo 20 %). Cuando llegue al teléfono, revisar la lista de abajo; si todo va bien, subir al 100 % el mismo día.

## Qué conviene probar en un dispositivo real

Esta versión incluye #197 (sin cambios de backend).

- **Coach IA:** preguntar algo (por ejemplo «¿Cuánto debo descansar entre series?»). La respuesta se ve con negritas y viñetas, sin asteriscos. El chat se llama «Coach IA» arriba y en «Coach IA está escribiendo...».
- **Bienvenida** (sin sesión): dice «Responde unas preguntas rápidas».
- Siguen funcionando el modo manos libres, el «+30 s» y las pestañas de abajo.
- Aprovechar para tomar la captura del Coach IA respondiendo (la 8.ª de la ficha).

## Después de publicar en Play Store

Cuando la versión esté disponible al 100 %, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.41` y `APP_ANDROID_LATEST_VERSION_CODE=48` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Sin permisos nuevos respecto a la 1.1.40 (8 permisos, incluido `RECORD_AUDIO`).
- [ ] Seguridad de los datos: sin cambios respecto a la 1.1.40 (esta versión no recopila datos nuevos).
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **48**.
