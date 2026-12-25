# Play Store release — v1.1.31 (versionCode 38)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 38 |
| `MV_VERSION_NAME` | 1.1.31 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Happy te habla durante el entreno: te dice cada serie, el descanso y el siguiente ejercicio. Puedes silenciarlo con el botón del altavoz.
- Tu meta de cada ejercicio ahora sale de tu historial: cuándo subir reps o peso, con un toque para aplicarla.
- Récords personales: Happy celebra cuando superas tu mejor marca, y hay medallas nuevas de récords.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión añade la voz de Happy (#156, plugin nativo `@capacitor-community/text-to-speech`) y la progresión con historial y récords (#155).

- Modo entrenamiento: al abrirlo Happy presenta el día y el primer ejercicio en español; al marcar uno como hecho anuncia el siguiente.
- Temporizador: «Prepárate…», «¡Vamos! Serie 1 de 4», «Descanso. 90 segundos», «10 segundos», «¡Última serie!» y «¡Ejercicio terminado!». Los pitidos siguen sonando.
- El botón del altavoz (modo entrenamiento y temporizador) silencia y reactiva la voz, y se recuerda al cerrar la app.
- Con audífonos Bluetooth la voz sale por los audífonos. Si el teléfono no tiene voz en español, se escucha la que tenga instalada (Ajustes → Texto a voz).
- Ejercicio con historial: muestra «La última vez…» y «Meta de hoy…»; «Usar esta meta» cambia series, reps y peso sin marcarlo como hecho.
- Marcar un ejercicio con más peso que la última vez: aparece «¡Nuevo récord!» arriba, Happy lo dice, y en Progreso → Logros se desbloquea «Primer récord».
- Siguen llegando los avisos de la primera semana y los recordatorios.

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.31` y `APP_ANDROID_LATEST_VERSION_CODE=38` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Generar AAB y subir → versionCode **38**.
