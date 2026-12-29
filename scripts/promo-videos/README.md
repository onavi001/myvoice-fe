# Videos promocionales

Genera los videos de My Voice Fit para TikTok, Reels de Instagram y Facebook, historias y estados de WhatsApp.

```bash
python3 scripts/promo-videos/make_videos.py              # todos los videos y GIF (alrededor de 1 min)
python3 scripts/promo-videos/make_videos.py manos-libres # solo uno: rutina, constancia, estado, manos-libres, reto o coach
```

Salen en `marketing/promo-videos/out/` (ignorada por git):

| Archivo | Duración | Para |
|---------|----------|------|
| `1-rutina-en-1-minuto-9x16.mp4` | 17 s | TikTok, Reels, historias |
| `2-medallas-constancia-9x16.mp4` | 15 s | TikTok, Reels |
| `3-estado-whatsapp-9x16.mp4` | 9 s | Estado de WhatsApp, historias |
| `4-rutina-feed-4x5.mp4` | 17 s | Publicación normal de Facebook e Instagram |
| `5-manos-libres-9x16.mp4` | 15 s | TikTok, Reels, historias, WhatsApp |
| `6-manos-libres-feed-4x5.mp4` | 15 s | Publicación normal de Facebook e Instagram |
| `7-reto-30-dias-9x16.mp4` | 15 s | TikTok, Reels, estados (propósitos de año nuevo) |
| `8-reto-30-dias-feed-4x5.mp4` | 15 s | Publicación normal de Facebook e Instagram |
| `9-coach-ia-9x16.mp4` | 10 s | TikTok, Shorts |
| `3-estado-whatsapp.gif`, `5-manos-libres.gif`, `9-coach-ia.gif` | | WhatsApp y chats sin video (480 px) |

Los textos para publicar en cada red están en `docs/PROMO_COPY.md`.

Son 1080 px de ancho, H.264 a 30 fps, con una pista de audio en silencio: la música se añade al publicar desde la
biblioteca de TikTok o Instagram, que ya tiene licencia para usarse ahí.

## Requisitos

- macOS (usa la tipografía Avenir Next del sistema)
- `ffmpeg` (`brew install ffmpeg`)
- Python 3 con Pillow, numpy y scipy
- `npm install` hecho en el repo (usa esbuild, React y sharp para dibujar las medallas)

## De dónde sale cada imagen

- **Happy:** se recorta en cada ejecución desde `public/assets/happy/source/`, con un borde gris sutil para que
  resalte sobre fondo oscuro.
- **Medallas:** se dibujan con el componente `MedalSvg` de la app (`render-medals.tsx`). Si cambia el diseño de
  las medallas, basta con volver a generar los videos.
- **Pantallas de la app:** recortes de capturas reales en `marketing/promo-videos/screens/`, de 1080 px de ancho:
  - `question.png`: paso 1 de «Crea tu rutina gratis»
  - `plan.png`: «Guarda tu rutina» con el plan de inicio
  - `ready.png`: Mi rutina con «¡Tu rutina está lista!»
  - `today.png`: Mi rutina con «Hoy te toca» y el reto de 30 días
  - `handsfree.png`: modo entreno con la franja «Manos libres» y «Entendí: «siguiente»»
  - `timer.png`: temporizador de series
  - `progress.png`: medallas de Progreso
  - `challenge.png`: reto de 30 días con el calendario
  - `chat.png`: Coach IA respondiendo

  Las actuales salen de capturas del 2026-12-28 (app 1.1.40 y 1.1.41).

  Para actualizarlas, toma capturas nuevas en el teléfono, recorta la parte que importa con el mismo nombre y vuelve
  a generar.

## Cambiar textos o escenas

Cada video es una función en `make_videos.py` (`video_rutina`, `video_constancia`, `video_estado`) que devuelve sus
escenas con la duración de cada una. En los titulares, lo que va entre `*asteriscos*` sale en verde. Deja los textos
en la franja central: arriba y abajo los tapan los botones de TikTok e Instagram.
