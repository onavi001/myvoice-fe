"""Prepara las imágenes que usan los videos: Happy recortado y medallas.

Happy sale de los originales en public/assets/happy/source (fondo oscuro liso): se quita el fondo, se añade un
borde gris sutil para que el pelo negro resalte sobre fondo oscuro y se recorta al contorno. Las medallas se
dibujan con el componente MedalSvg de la app (render-medals.tsx), así los videos siempre usan el diseño actual.
"""

import subprocess
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter
from scipy import ndimage

ROOT = Path(__file__).resolve().parents[2]
HAPPY_SOURCE = ROOT / "public/assets/happy/source"
ASSETS = ROOT / "marketing/promo-videos/out/assets"


def cut_out(src: Path) -> Image.Image:
    """Quita el fondo liso conectado con los bordes y suaviza el contorno negro."""
    a = np.asarray(Image.open(src).convert("RGB")).astype(np.float32)
    lum = a.mean(2)
    bg = float(np.median(lum[:40, :40]))
    labels, _ = ndimage.label(np.abs(lum - bg) <= 4)
    border = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    bgmask = np.isin(labels, border[border > 0])
    band = ndimage.binary_dilation(bgmask, iterations=3) & ~bgmask
    alpha = np.where(bgmask, 0.0, 1.0)
    darker = band & (lum < bg)
    alpha = np.where(darker, np.clip((bg - lum) / bg, 0, 1), alpha)
    alpha = np.where(band & (np.abs(lum - bg) < 4), 0.0, alpha)
    rgb = a.copy()
    rgb[darker] = 0
    return Image.fromarray(np.dstack([rgb, alpha * 255]).astype(np.uint8))


def add_rim(im: Image.Image, px: int = 7, color=(58, 63, 58)) -> Image.Image:
    mask = np.asarray(im)[..., 3] > 128
    yy, xx = np.ogrid[-px : px + 1, -px : px + 1]
    ring = ndimage.binary_dilation(mask, structure=xx * xx + yy * yy <= px * px)
    ring_alpha = Image.fromarray((ring * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.8))
    out = Image.new("RGBA", im.size, color + (0,))
    out.putalpha(ring_alpha)
    out.alpha_composite(im)
    return out.crop(out.getbbox())


def prepare_happy() -> None:
    for kind in ("idle", "celebrate"):
        add_rim(cut_out(HAPPY_SOURCE / f"happy-coach-{kind}-flat.png")).save(ASSETS / f"happy-{kind}.png")


def prepare_medals() -> None:
    bundle = ASSETS / "render-medals.mjs"
    subprocess.run(
        [
            "npx", "esbuild", str(Path(__file__).with_name("render-medals.tsx")),
            "--bundle", "--platform=node", "--format=esm", "--jsx=automatic",
            "--packages=external", "--log-level=error", f"--outfile={bundle}",
        ],
        cwd=ROOT,
        check=True,
    )
    # El bundle vive fuera de scripts/: se ejecuta desde la raíz para que encuentre node_modules.
    subprocess.run(["node", str(bundle), str(ASSETS)], cwd=ROOT, check=True)


def prepare() -> Path:
    ASSETS.mkdir(parents=True, exist_ok=True)
    prepare_happy()
    prepare_medals()
    return ASSETS


if __name__ == "__main__":
    print(prepare())
