"""Generate the PWA icons from brand/logo.webp. Run: python tools/make_icons.py"""
from pathlib import Path

from PIL import Image, ImageChops

ROOT = Path(__file__).resolve().parent.parent
SOURCE = ROOT / "brand" / "logo.webp"
OUT = ROOT / "public" / "icons"
# Farthest mark pixel sits at 0.474 of the width from the centre. Android may
# crop to a circle of radius 0.4, so shrink the mark to end at 0.38.
MASKABLE_SCALE = 0.38 / 0.474
SOLID_DISTANCE = 90


def cut_out(image: Image.Image) -> Image.Image:
    """Return the mark on a transparent background."""
    background = Image.new("RGB", image.size, image.getpixel((40, 40)))
    red, green, blue = ImageChops.difference(image, background).split()
    distance = ImageChops.lighter(ImageChops.lighter(red, green), blue)
    alpha = distance.point(lambda d: 0 if d < 14 else min(255, d * 255 // SOLID_DISTANCE))
    mark = image.convert("RGBA")
    mark.putalpha(alpha)
    return mark


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    source = Image.open(SOURCE).convert("RGB")
    size = source.width
    navy = source.getpixel((40, 40))
    mark = cut_out(source)

    flat = Image.new("RGB", source.size, navy)
    flat.paste(mark, (0, 0), mark)

    inner = round(size * MASKABLE_SCALE)
    offset = (size - inner) // 2
    small = mark.resize((inner, inner), Image.LANCZOS)
    maskable = Image.new("RGB", source.size, navy)
    maskable.paste(small, (offset, offset), small)

    for pixels in (192, 512):
        flat.resize((pixels, pixels), Image.LANCZOS).save(OUT / f"icon-{pixels}.png", optimize=True)
        maskable.resize((pixels, pixels), Image.LANCZOS).save(OUT / f"maskable-{pixels}.png", optimize=True)
    flat.resize((180, 180), Image.LANCZOS).save(OUT / "apple-touch-icon.png", optimize=True)
    flat.resize((48, 48), Image.LANCZOS).save(OUT / "favicon.png", optimize=True)
    mark.crop(mark.getbbox()).resize((154, 192), Image.LANCZOS).save(OUT / "mark.png", optimize=True)
    print("navy #%02X%02X%02X" % navy, "mark box", mark.getbbox())


if __name__ == "__main__":
    main()
