# Play Store release — v1.1.33 (versionCode 40)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 40 |
| `MV_VERSION_NAME` | 1.1.33 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- ¿Empiezas de cero? Elige qué quieres priorizar y recibe al instante un plan de inicio pensado para principiantes.
- Meta semanal en lugar de racha diaria, y medallas por tus primeros entrenos.
- Happy te dice la clave de técnica de cada ejercicio y te guía en tu primer día.
- Invita a alguien a entrenar contigo.
- Reordena los ejercicios al crear o editar tu rutina.
- Pantalla de rutina más limpia.

## Qué conviene probar en un dispositivo real

Esta versión reúne #162–#166: plan de inicio sin IA para principiantes (paso «¿Qué quieres priorizar?», BE #98 ya en producción), meta semanal y medallas de 3 y 10 entrenos, clave de técnica hablada, guía del primer día, invitar a alguien, panel «Hoy te toca» compacto y reordenar ejercicios.

- Rutina con IA / prueba sin cuenta, nivel principiante sin notas: aparece «¿Qué quieres priorizar?» y el plan sale al instante con la nota «Plan de inicio».
- Con nivel intermedio el paso de enfoque no aparece y se usa la IA como antes.
- Rutina: la franja «Hoy te toca» es pequeña, «Empezar entrenamiento» funciona y los ejercicios se ven sin desplazar mucho; exportar queda debajo de los ejercicios.
- Progreso: se ve la meta semanal; tras el 3.er entreno aparece la medalla.
- Modo entreno con voz: al anunciar cada ejercicio Happy dice «Clave: …».
- Primer entreno: «¿Primera vez entrenando? Lee esto» se abre y cierra.
- Al terminar la rutina: «Invitar a alguien a entrenar conmigo» abre el menú de compartir del teléfono.
- Crear y editar rutina: «Subir»/«Bajar» cambian el orden; tras guardar, la rutina mantiene el orden nuevo. En circuitos solo mueven dentro del circuito.
- Siguen funcionando «Continuar con Google» y «Ajusta mi sesión de hoy».

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.33` y `APP_ANDROID_LATEST_VERSION_CODE=40` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Google Cloud: clientes OAuth de Android (paquete y SHA-1 de firma de Play y de subida) en el mismo proyecto que el cliente web.
- [ ] Generar AAB y subir → versionCode **40**.
