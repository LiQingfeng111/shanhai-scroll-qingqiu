#!/usr/bin/env python3
"""Optimize generated PNG art for web / Android packaging (keeps file paths unchanged)."""
from pathlib import Path
from PIL import Image

ART = Path(__file__).resolve().parents[1] / "art"
TARGETS = {
    "cards": (512, 682),
    "enemies": (512, 682),
    "backgrounds": (1280, 853),
    "hero_frames": (768, 1024),
}


def optimize(path: Path, max_size: tuple[int, int], has_alpha: bool):
    im = Image.open(path)
    if has_alpha:
        im = im.convert("RGBA")
    else:
        im = im.convert("RGB")
    im.thumbnail(max_size, Image.Resampling.LANCZOS)
    if has_alpha:
        q = im.quantize(colors=192, method=Image.Quantize.FASTOCTREE, dither=Image.Dither.NONE)
    else:
        q = im.quantize(colors=256, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG)
    q.save(path, optimize=True)


def main():
    total_before = total_after = 0
    for folder, size in TARGETS.items():
        for p in sorted((ART / folder).glob("*.png")):
            before = p.stat().st_size
            optimize(p, size, has_alpha=(folder == "hero_frames"))
            total_before += before
            total_after += p.stat().st_size
    hero = ART / "route_test2/generated.png"
    before = hero.stat().st_size
    optimize(hero, (768, 1024), has_alpha=False)
    total_before += before
    total_after += hero.stat().st_size
    print(f"art optimized: {total_before/1e6:.1f} MB -> {total_after/1e6:.1f} MB")


if __name__ == "__main__":
    main()
