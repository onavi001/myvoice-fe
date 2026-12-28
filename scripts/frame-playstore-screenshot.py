"""Capturas de Play Store: fondo oscuro con brillo verde, marca, título grande y la pantalla en un marco de teléfono.

Uso: python3 scripts/frame-playstore-screenshot.py captura.jpg "Título" salida.png [recorte_superior]
La captura debe ser del teléfono a 1080 × 2400 (sin pasar por WhatsApp). Sale a 1080 × 1920.
"""
import sys
from PIL import Image, ImageDraw, ImageFilter, ImageFont

W, H = 1080, 1920
BG = (14, 14, 14)
GREEN = (52, 199, 89)
BORDER = (60, 60, 60)
FX0, FY0, FX1, FY1 = 171, 395, 907, 1876  # marco exterior
BW = 7  # grosor del borde
R = 58  # radio exterior
TOP_CROP, BOTTOM_CROP = 80, 2266  # quita la barra de estado y la de navegación (1080 × 2400)
BOLD = "/System/Library/Fonts/Supplemental/Arial Bold.ttf"


def wrap(draw, text, font, max_w):
    words, lines, line = text.split(), [], ""
    for word in words:
        test = f"{line} {word}".strip()
        if draw.textlength(test, font=font) <= max_w:
            line = test
        else:
            lines.append(line)
            line = word
    lines.append(line)
    return lines


def render(src, title, out, top_crop=TOP_CROP):
    canvas = Image.new("RGB", (W, H), BG)
    glow = Image.new("RGB", (W, H), BG)
    ImageDraw.Draw(glow).ellipse((-150, 650, W + 150, 1700), fill=(20, 48, 28))
    canvas = Image.blend(canvas, glow.filter(ImageFilter.GaussianBlur(220)), 1.0)
    d = ImageDraw.Draw(canvas)

    brand = ImageFont.truetype(BOLD, 38)
    d.text((W / 2, 92), "MY VOICE FIT", font=brand, fill=GREEN, anchor="mm")

    size = 100
    while True:
        font = ImageFont.truetype(BOLD, size)
        lines = wrap(d, title, font, 940)
        if len(lines) <= 2:
            break
        size -= 4
    line_h = size * 1.06
    center_y = 255
    start = center_y - (len(lines) - 1) * line_h / 2
    for i, line in enumerate(lines):
        d.text((W / 2, start + i * line_h), line, font=font, fill=(255, 255, 255), anchor="mm")

    # Marco del teléfono
    d.rounded_rectangle((FX0, FY0, FX1, FY1), radius=R, fill=BORDER)
    ix0, iy0, ix1, iy1 = FX0 + BW, FY0 + BW, FX1 - BW, FY1 - BW
    inner_w, inner_h = ix1 - ix0, iy1 - iy0
    shot = Image.open(src).convert("RGB")
    shot = shot.crop((0, top_crop, shot.width, BOTTOM_CROP))
    scale = inner_w / shot.width
    shot = shot.resize((inner_w, round(shot.height * scale)), Image.LANCZOS)
    if shot.height < inner_h:
        pad = Image.new("RGB", (inner_w, inner_h), (26, 26, 26))
        pad.paste(shot, (0, 0))
        shot = pad
    shot = shot.crop((0, 0, inner_w, inner_h))
    mask = Image.new("L", (inner_w, inner_h), 0)
    ImageDraw.Draw(mask).rounded_rectangle((0, 0, inner_w - 1, inner_h - 1), radius=R - BW, fill=255)
    canvas.paste(shot, (ix0, iy0), mask)
    canvas.save(out, optimize=True)


if __name__ == "__main__":
    render(sys.argv[1], sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else TOP_CROP)
