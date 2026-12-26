# Play Store release — v1.1.32 (versionCode 39)

## Archivo AAB

```bash
npm run mobile:bundle:android:java21
```

Salida: `android/app/build/outputs/bundle/release/app-release.aab`

## Versión

| Campo | Valor |
|-------|--------|
| `MV_VERSION_CODE` | 39 |
| `MV_VERSION_NAME` | 1.1.32 |

Definido en `android/gradle.properties`.

## Notas para la ficha de Play Console (español)

**Novedades de esta versión** (máx. 500 caracteres en Play Console)

- Entra con Google: un toque y listo, sin escribir contraseña.
- Ajusta tu sesión de hoy con IA: dile a Happy cuánto tiempo tienes, si algo te duele o qué equipo hay, y adapta el entreno solo por hoy.
- Ahora también puedes eliminar tu cuenta confirmando con Google.
- Correcciones generales.

## Qué conviene probar en un dispositivo real

Esta versión añade «Continuar con Google» (#160, plugin nativo `@capgo/capacitor-social-login`, solo Google) y «Ajusta mi sesión de hoy» (#158). Conviene subirla primero a **Prueba interna**: el inicio con Google solo funciona con la firma de Play o la de subida (clientes OAuth de Android creados el 2026-12-26).

- Login: «Continuar con Google» abre el selector de cuentas del teléfono; al elegir una entra al inicio. Con una cuenta nueva se crea y entra.
- Cerrar el selector sin elegir: vuelve al login sin mensaje de error.
- Sin conexión: «Continuar con Google» muestra un aviso y deja reintentar o entrar con correo.
- Registro de prueba (después de la rutina de prueba): «Continuar con Google» guarda la rutina en la cuenta.
- Perfil → Eliminar cuenta, con una cuenta de prueba creada con Google: «Confirma con Google» la borra y vuelve al login. Con otra cuenta de Google dice que no es la de este usuario.
- Rutina → «Ajusta mi sesión de hoy»: elegir tiempo, molestia o equipo, ver la propuesta y «Aplicar a hoy»; aparece el aviso con «Volver a la original». En rutinas del coach no aparece.
- Siguen funcionando la voz de Happy, «Usar esta meta» y «¡Nuevo récord!».

## Después de publicar en Play Store

Cuando la versión esté disponible, actualizar en el backend (variables de entorno de Vercel o `src/config/appVersion.ts`) `APP_ANDROID_LATEST_VERSION=1.1.32` y `APP_ANDROID_LATEST_VERSION_CODE=39` para que la app avise de la actualización. Hacerlo antes pediría actualizar a una versión que aún no existe.

## Si Google rechazó por permisos de fotos

Ver **`docs/PLAYSTORE_PHOTO_PERMISSIONS.md`** y actualizar la declaración en Play Console antes de volver a enviar.

## Checklist antes de subir

- [ ] Backend en producción (`myvoice-be` en Vercel).
- [ ] `.env.production`: `VITE_API_BASE_URL` y `VITE_GOOGLE_WEB_CLIENT_ID`.
- [ ] Play Console: anuncios «No» e ID de publicidad «No» (declarado con la 1.1.26).
- [ ] Play Console: permisos de fotos/vídeos sin READ_MEDIA ni cámara.
- [ ] Pruebas en dispositivo de la lista de arriba.
- [ ] Google Cloud: clientes OAuth de Android (paquete y SHA-1 de firma de Play y de subida) en el mismo proyecto que el cliente web.
- [ ] Generar AAB y subir → versionCode **39**.
