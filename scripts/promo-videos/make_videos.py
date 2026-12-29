"""Genera los videos promocionales de My Voice Fit (TikTok, Reels, Facebook, estados de WhatsApp).

Cada cuadro se dibuja con Pillow y se pasa a ffmpeg. Ver scripts/promo-videos/README.md.

Uso:
  python3 scripts/promo-videos/make_videos.py            # todos los videos y GIF
  python3 scripts/promo-videos/make_videos.py constancia # solo uno
"""

import math
import subprocess
import sys
from functools import lru_cache
from pathlib import Path

from PIL import Image, ImageDraw, ImageFilter, ImageFont

from prepare_assets import ROOT, prepare

SCREENS = ROOT / "marketing/promo-videos/screens"
OUT = ROOT / "marketing/promo-videos/out"
ASSETS = OUT / "assets"
# Avenir Next viene con macOS; en otro sistema cambia la ruta y los índices de peso.
FONT = "/System/Library/Fonts/Avenir Next.ttc"
HEAVY, BOLD, DEMI, MEDIUM = 8, 0, 2, 5
FPS = 30
W = 1080
GREEN = (52, 199, 89)
WHITE = (255, 255, 255)
MUTED = (178, 186, 180)
BG = (12, 13, 12)


@lru_cache(None)
def font(size, face=HEAVY):
    return ImageFont.truetype(FONT, size, index=face)


@lru_cache(None)
def asset(name):
    folder = SCREENS if name.startswith("screen-") else ASSETS
    return Image.open(folder / name.removeprefix("screen-")).convert("RGBA")


@lru_cache(None)
def scaled(name, width):
    im = asset(name)
    return im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)


def clamp(x, a=0.0, b=1.0):
    return max(a, min(b, x))


def ease_out(t):
    t = clamp(t)
    return 1 - (1 - t) ** 3


def ease_back(t):
    t = clamp(t)
    c1, c3 = 1.70158, 2.70158
    return 1 + c3 * (t - 1) ** 3 + c1 * (t - 1) ** 2


def prog(t, start, dur):
    return clamp((t - start) / dur)


@lru_cache(None)
def background(h):
    bg = Image.new("RGB", (W, h), BG)
    glow = Image.new("L", (W, h), 0)
    d = ImageDraw.Draw(glow)
    d.ellipse((W * 0.5 - 620, h * 0.42 - 620, W * 0.5 + 620, h * 0.42 + 620), fill=70)
    glow = glow.filter(ImageFilter.GaussianBlur(220))
    green = Image.new("RGB", (W, h), GREEN)
    return Image.composite(green, bg, glow).convert("RGBA")


def paste(canvas, im, cx, cy, alpha=1.0, scale=1.0):
    """Pega centrado en (cx, cy) con opacidad y escala."""
    if alpha <= 0 or scale <= 0.01:
        return
    if scale != 1.0:
        im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.BILINEAR)
    if alpha < 1.0:
        im = im.copy()
        im.putalpha(im.getchannel("A").point(lambda v: int(v * alpha)))
    canvas.alpha_composite(im, (round(cx - im.width / 2), round(cy - im.height / 2)))


@lru_cache(None)
def text_image(text, size, face, color, highlight=None, spacing=1.12, max_width=960):
    """Texto centrado multilínea; las palabras entre *asteriscos* van en verde."""
    f = font(size, face)
    lines = text.split("\n")
    line_h = round(size * spacing)
    widths = []
    for line in lines:
        widths.append(f.getlength(line.replace("*", "")))
    w = int(min(max(widths) + 40, W))
    h = line_h * len(lines) + round(size * 0.35)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    for i, line in enumerate(lines):
        x = (w - widths[i]) / 2
        y = i * line_h
        green = False
        for part in line.split("*"):
            if part:
                d.text((x, y), part, font=f, fill=(highlight or GREEN) if green else color)
                x += f.getlength(part)
            green = not green
    shadow = Image.new("RGBA", im.size, (0, 0, 0, 0))
    shadow.putalpha(im.getchannel("A").filter(ImageFilter.GaussianBlur(10)).point(lambda v: int(v * 0.6)))
    out = Image.new("RGBA", im.size, (0, 0, 0, 0))
    out.alpha_composite(shadow, (0, 6))
    out.alpha_composite(im)
    return out


def headline(canvas, t, text, y, start=0.0, size=92):
    """Titular que entra desde abajo con fundido."""
    p = ease_out(prog(t, start, 0.45))
    im = text_image(text, size, HEAVY, WHITE)
    paste(canvas, im, W / 2, y + (1 - p) * 60, alpha=p)


@lru_cache(None)
def card(screen, width):
    shot = scaled(screen, width)
    radius = 44
    frame = Image.new("RGBA", (shot.width + 100, shot.height + 100), (0, 0, 0, 0))
    sh = Image.new("L", frame.size, 0)
    ImageDraw.Draw(sh).rounded_rectangle((50, 66, 50 + shot.width, 66 + shot.height), radius, fill=200)
    sh = sh.filter(ImageFilter.GaussianBlur(28))
    frame.alpha_composite(Image.merge("RGBA", (sh.point(lambda v: 0),) * 3 + (sh,)))
    mask = Image.new("L", shot.size, 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, shot.width, shot.height), radius, fill=255)
    frame.paste(shot, (50, 50), mask)
    ImageDraw.Draw(frame).rounded_rectangle(
        (50, 50, 50 + shot.width, 50 + shot.height), radius, outline=(70, 76, 72), width=3
    )
    return frame


def phone_scene(canvas, t, screen, y, width, start=0.0):
    p = ease_out(prog(t, start, 0.55))
    im = card(screen, width)
    zoom = 1 + 0.03 * clamp((t - start) / 3)
    im = im.resize((round(im.width * zoom), round(im.height * zoom)), Image.BILINEAR)
    drift = math.sin(t * 1.3) * 6
    paste(canvas, im, W / 2, y + (1 - p) * 500 + drift, alpha=clamp(p * 1.5))


def pill(canvas, t, text, cx, cy, start, fill=GREEN, color=(0, 0, 0), size=44):
    p = ease_back(prog(t, start, 0.4))
    if p <= 0:
        return
    f = font(size, BOLD)
    tw = f.getlength(text)
    w, h = round(tw + size * 1.4), round(size * 1.8)
    im = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    d = ImageDraw.Draw(im)
    d.rounded_rectangle((0, 0, w - 1, h - 1), h // 2, fill=fill)
    d.text(((w - tw) / 2, h * 0.17), text, font=f, fill=color)
    paste(canvas, im, cx, cy, scale=p)


def happy(canvas, t, kind, cx, cy, width, start=0.0, bob=True):
    p = ease_back(prog(t, start, 0.5))
    im = scaled(f"happy-{kind}.png", width)
    y = cy + (math.sin((t - start) * 4.2) * 10 if bob else 0)
    paste(canvas, im, cx, y, scale=p)


def brand(canvas, t, h):
    f = font(34, BOLD)
    txt = "My Voice Fit"
    im = Image.new("RGBA", (int(f.getlength(txt)) + 20, 60), (0, 0, 0, 0))
    ImageDraw.Draw(im).text((10, 6), txt, font=f, fill=GREEN)
    paste(canvas, im, W / 2, 150 if h > 1500 else h - 60, alpha=0.9)


def medals_row(canvas, t, names, cy, width, start, gap=0.18):
    n = len(names)
    step = min(width + 30, (W - 120) / n)
    x0 = W / 2 - step * (n - 1) / 2
    for i, name in enumerate(names):
        p = ease_back(prog(t, start + i * gap, 0.45))
        paste(canvas, scaled(f"medal-{name}.png", width), x0 + i * step, cy, scale=p)


def cta(canvas, t, h, start, title="Descárgala gratis"):
    tall = h > 1500
    happy(canvas, t, "celebrate", W / 2, h * (0.36 if tall else 0.33), 560 if tall else 440, start)
    headline(canvas, t, f"*{title}*", h * (0.58 if tall else 0.6), start + 0.25, size=88)
    pill(canvas, t, "Google Play  ·  Android", W / 2, h * (0.66 if tall else 0.71), start + 0.5, size=46)
    sub = text_image("Sin anuncios · Busca «My Voice Fit»", 40, DEMI, MUTED)
    paste(canvas, sub, W / 2, h * (0.72 if tall else 0.8), alpha=ease_out(prog(t, start + 0.75, 0.4)))


def voice_bubbles(canvas, t, h, start, words, gap=0.7):
    """Lo que dice la persona: burbujas blancas que aparecen una tras otra en la parte baja."""
    tall = h > 1500
    y0 = h * (0.84 if tall else 0.73)
    for i, word in enumerate(words):
        side = -1 if i % 2 == 0 else 1
        pill(canvas, t, word, W / 2 + side * 170, y0 + (i % 2) * 90, start + i * gap, fill=WHITE, size=52)


# ---------------------------------------------------------------- guiones


def phone_width(h):
    return 920 if h > 1500 else 700


def video_rutina(h):
    tall = h > 1500
    top = 300 if tall else 170
    py = h * 0.5
    pw = phone_width(h)

    def s1(c, t):
        base = h * 0.27 if tall else h * 0.14
        headline(c, t, "¿Vas al gym", base, 0.0, 110)
        headline(c, t, "sin saber", base + 128, 0.35, 110)
        headline(c, t, "*qué hacer?*", base + 256, 0.7, 120)
        happy(c, t, "idle", W / 2, h * (0.68 if tall else 0.73), 520 if tall else 330, 1.0)

    def s2(c, t):
        headline(c, t, "Responde\n*unas preguntas*", top, 0.0)
        phone_scene(c, t, "screen-question.png", py + 60, pw, 0.15)

    def s3(c, t):
        headline(c, t, "Te armamos\n*tu rutina*", top, 0.0)
        phone_scene(c, t, "screen-ready.png", py + 60, pw, 0.15)
        pill(c, t, "en 1 minuto", W / 2, h * (0.86 if tall else 0.9), 0.8, size=44)

    def s4(c, t):
        headline(c, t, "Y entrenas\n*con tu voz*", top, 0.0)
        phone_scene(c, t, "screen-handsfree.png", py + 60, pw, 0.15)
        voice_bubbles(c, t, h, 0.9, ["«Listo»", "«Siguiente»"])

    def s5(c, t):
        headline(c, t, "Y celebra\n*tus logros*", top, 0.0)
        medals_row(c, t, ["first_session", "week_streak_4", "days_30"], h * 0.45, 260 if tall else 210, 0.3)
        happy(c, t, "celebrate", W / 2, h * 0.72, 440 if tall else 300, 0.6)

    def s6(c, t):
        cta(c, t, h, 0.0)

    return [(s1, 2.6), (s2, 2.8), (s3, 3.0), (s4, 2.8), (s5, 2.8), (s6, 3.4)]


def video_constancia(h):
    tall = h > 1500
    top = 300 if tall else 170
    pw = phone_width(h)

    def s1(c, t):
        headline(c, t, "Lo difícil", h * 0.3, 0.0, 116)
        headline(c, t, "no es empezar.", h * 0.3 + 134, 0.4, 116)
        headline(c, t, "*Es seguir.*", h * 0.3 + 300, 1.0, 140)

    def s2(c, t):
        headline(c, t, "Happy te dice\n*qué toca hoy*", top, 0.0)
        phone_scene(c, t, "screen-today.png", h * 0.56, pw, 0.15)

    def s3(c, t):
        headline(c, t, "Gana medallas\n*por tu constancia*", top, 0.0)
        mw = 230 if tall else 180
        medals_row(c, t, ["first_routine", "first_session", "first_perfect_week"], h * 0.42, mw, 0.3, 0.15)
        medals_row(c, t, ["day_streak_7", "days_30", "plan_streak_10"], h * 0.42 + mw * 1.3, mw, 0.75, 0.15)

    def s4(c, t):
        headline(c, t, "Semana tras semana,\n*tu racha crece*", top, 0.0, 84)
        names = ["week_streak_2", "week_streak_4", "week_streak_8", "week_streak_16", "week_streak_26"]
        medals_row(c, t, names, h * 0.47, 200 if tall else 170, 0.3, 0.3)
        happy(c, t, "celebrate", W / 2, h * 0.75, 380 if tall else 260, 1.6)

    def s5(c, t):
        cta(c, t, h, 0.0, "Empieza hoy, gratis")

    return [(s1, 2.8), (s2, 2.8), (s3, 3.0), (s4, 3.2), (s5, 3.4)]


def video_estado(h):
    def s1(c, t):
        headline(c, t, "Tu rutina de gym", h * 0.24, 0.0, 100)
        headline(c, t, "*lista en 1 minuto*", h * 0.24 + 120, 0.35, 100)
        happy(c, t, "idle", W / 2, h * 0.62, 540, 0.6)

    def s2(c, t):
        headline(c, t, "Hecha *a tu medida*", 300, 0.0)
        phone_scene(c, t, "screen-plan.png", h * 0.56, phone_width(h), 0.15)

    def s3(c, t):
        cta(c, t, h, 0.0, "Gratis en Android")

    return [(s1, 2.6), (s2, 3.0), (s3, 3.4)]


def video_manos_libres(h):
    tall = h > 1500
    top = 300 if tall else 170
    pw = phone_width(h)

    def s1(c, t):
        base = h * 0.28 if tall else h * 0.16
        headline(c, t, "¿Entrenas con", base, 0.0, 108)
        headline(c, t, "el teléfono", base + 126, 0.3, 108)
        headline(c, t, "*en la mano?*", base + 252, 0.6, 118)
        happy(c, t, "idle", W / 2, h * (0.7 if tall else 0.76), 480 if tall else 300, 0.9)

    def s2(c, t):
        headline(c, t, "Ahora\n*solo habla*", top, 0.0, 100)
        phone_scene(c, t, "screen-handsfree.png", h * 0.52, pw, 0.15)
        voice_bubbles(c, t, h, 0.8, ["«Listo»", "«Siguiente»"])

    def s3(c, t):
        headline(c, t, "¿Necesitas aire?\nDi *«más tiempo»*", top, 0.0, 88)
        phone_scene(c, t, "screen-timer.png", h * 0.5, pw, 0.15)
        pill(c, t, "+30 s de descanso", W / 2, h * (0.8 if tall else 0.84), 0.9, size=50)

    def s4(c, t):
        headline(c, t, "Sin tocar\n*la pantalla*", h * 0.3, 0.0, 120)
        sub = text_image("«listo» · «siguiente» · «anterior»\n«repite» · «más tiempo»", 46, DEMI, MUTED)
        paste(c, sub, W / 2, h * 0.52, alpha=ease_out(prog(t, 0.5, 0.4)))
        happy(c, t, "celebrate", W / 2, h * 0.72, 400 if tall else 260, 0.8)

    def s5(c, t):
        cta(c, t, h, 0.0, "Pruébalo gratis")

    return [(s1, 2.6), (s2, 3.2), (s3, 3.0), (s4, 3.0), (s5, 3.4)]


def video_reto(h):
    tall = h > 1500
    top = 300 if tall else 170
    pw = phone_width(h)

    def s1(c, t):
        base = h * 0.3 if tall else h * 0.2
        headline(c, t, "Propósito 2027:", base, 0.0, 104)
        headline(c, t, "*ponerte en forma*", base + 130, 0.4, 112)
        pill(c, t, "y esta vez, cumplirlo", W / 2, base + 300, 1.0, fill=WHITE, size=48)

    def s2(c, t):
        headline(c, t, "Reto de 30 días:\n*12 entrenos*", top, 0.0, 96)
        phone_scene(c, t, "screen-challenge.png", h * 0.55, pw, 0.15)

    def s3(c, t):
        headline(c, t, "Cada día sabes\n*qué toca*", top, 0.0)
        phone_scene(c, t, "screen-today.png", h * 0.56, pw, 0.15)

    def s4(c, t):
        headline(c, t, "Y ves\n*cuánto avanzas*", top, 0.0)
        phone_scene(c, t, "screen-progress.png", h * 0.5, pw, 0.15)

    def s5(c, t):
        cta(c, t, h, 0.0, "Empieza hoy, gratis")

    return [(s1, 2.8), (s2, 3.0), (s3, 2.8), (s4, 2.8), (s5, 3.4)]


def video_coach(h):
    tall = h > 1500
    top = 300 if tall else 170

    def s1(c, t):
        base = h * 0.3 if tall else h * 0.2
        headline(c, t, "¿Dudas en el gym?", base, 0.0, 104)
        headline(c, t, "*Pregúntale al coach*", base + 140, 0.4, 100)
        happy(c, t, "idle", W / 2, h * (0.66 if tall else 0.72), 440 if tall else 280, 0.8)

    def s2(c, t):
        headline(c, t, "Te responde\n*con tu rutina*", top, 0.0)
        phone_scene(c, t, "screen-chat.png", h * 0.55, phone_width(h), 0.15)

    def s3(c, t):
        cta(c, t, h, 0.0, "Gratis en Android")

    return [(s1, 2.6), (s2, 3.6), (s3, 3.4)]


VIDEOS = {
    "rutina": video_rutina,
    "constancia": video_constancia,
    "estado": video_estado,
    "manos-libres": video_manos_libres,
    "reto": video_reto,
    "coach": video_coach,
}
FADE = 0.25


def render(name, out, h):
    scenes = VIDEOS[name](h)
    total = sum(d for _, d in scenes)
    frames = round(total * FPS)
    ff = subprocess.Popen(
        [
            "ffmpeg", "-v", "error", "-y",
            "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{W}x{h}", "-r", str(FPS), "-i", "-",
            "-f", "lavfi", "-i", "anullsrc=channel_layout=stereo:sample_rate=44100",
            "-shortest", "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-pix_fmt", "yuv420p",
            "-profile:v", "high", "-movflags", "+faststart", "-c:a", "aac", "-b:a", "96k", out,
        ],
        stdin=subprocess.PIPE,
    )

    def draw(i, t):
        c = background(h).copy()
        scenes[i][0](c, t)
        brand(c, t, h)
        return c

    starts = []
    acc = 0.0
    for _, d in scenes:
        starts.append(acc)
        acc += d
    for f in range(frames):
        gt = f / FPS
        i = max(k for k, s in enumerate(starts) if s <= gt)
        t = gt - starts[i]
        frame = draw(i, t)
        remaining = scenes[i][1] - t
        if i + 1 < len(scenes) and remaining < FADE:
            nxt = draw(i + 1, 0.0)
            frame = Image.blend(frame, nxt, 1 - remaining / FADE)
        ff.stdin.write(frame.convert("RGB").tobytes())
    ff.stdin.close()
    ff.wait()
    if ff.returncode != 0:
        sys.exit(f"ffmpeg falló al generar {out}")
    print(f"{Path(out).relative_to(ROOT)}  {total:.1f} s")


# nombre de archivo -> (guion, alto). 1920 = vertical 9:16; 1350 = 4:5 para el feed de Facebook e Instagram.
OUTPUTS = {
    "1-rutina-en-1-minuto-9x16": ("rutina", 1920),
    "2-medallas-constancia-9x16": ("constancia", 1920),
    "3-estado-whatsapp-9x16": ("estado", 1920),
    "4-rutina-feed-4x5": ("rutina", 1350),
    "5-manos-libres-9x16": ("manos-libres", 1920),
    "6-manos-libres-feed-4x5": ("manos-libres", 1350),
    "7-reto-30-dias-9x16": ("reto", 1920),
    "8-reto-30-dias-feed-4x5": ("reto", 1350),
    "9-coach-ia-9x16": ("coach", 1920),
}


# GIF ligeros (480 px, 12 fps) para WhatsApp y donde no se pueda subir video.
GIFS = {"3-estado-whatsapp": "estado", "5-manos-libres": "manos-libres", "9-coach-ia": "coach"}


def make_gif(video_name, gif_name):
    palette = (
        "fps=12,scale=480:-1:flags=lanczos,split[a][b];[a]palettegen=max_colors=128:stats_mode=diff[p];"
        "[b][p]paletteuse=dither=bayer:bayer_scale=4:diff_mode=rectangle"
    )
    src, out = OUT / f"{video_name}-9x16.mp4", OUT / f"{gif_name}.gif"
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-i", str(src), "-vf", palette, "-loop", "0", str(out)], check=True)
    print(f"{out.relative_to(ROOT)}  GIF")


if __name__ == "__main__":
    wanted = sys.argv[1:]
    unknown = [w for w in wanted if w not in VIDEOS]
    if unknown:
        sys.exit(f"Videos desconocidos: {', '.join(unknown)}. Opciones: {', '.join(VIDEOS)}")
    prepare()
    for file_name, (script, height) in OUTPUTS.items():
        if not wanted or script in wanted:
            render(script, str(OUT / f"{file_name}.mp4"), height)
    for gif_name, script in GIFS.items():
        if not wanted or script in wanted:
            make_gif(gif_name, gif_name)
