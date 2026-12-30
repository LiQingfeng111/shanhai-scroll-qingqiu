#!/usr/bin/env python3
"""用主角九尾狐立绘生成 Web/Android 应用图标。

用法：
  python tools/make_app_icon.py
  python tools/make_app_icon.py --android android/app/src/main/res
"""
import argparse
import os
from PIL import Image, ImageDraw, ImageFilter

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, 'art', 'route_test2', 'generated.png')
OUT = os.path.join(ROOT, 'art', 'app_icon')
CROP = (260, 70, 620, 430)  # 聚焦狐首与狐尾
INK = (28, 26, 23, 255)
CINNABAR = (168, 50, 42, 255)
GOLD = (184, 137, 60, 255)


def lanczos(im, size):
    return im.resize((size, size), Image.Resampling.LANCZOS)


def make_hero(size=1024):
    im = Image.open(SRC).convert('RGBA')
    return lanczos(im.crop(CROP), size)


def round_mask(size):
    m = Image.new('L', (size, size), 0)
    ImageDraw.Draw(m).ellipse((0, 0, size - 1, size - 1), fill=255)
    return m


def make_square_icon(hero, size=None):
    """全出血方图标：细墨边 + 金线 + 轻微暗角"""
    base = hero.copy()
    size = size or base.width
    paint = ImageDraw.Draw(base)
    paint.rectangle((0, 0, size - 1, size - 1), outline=INK, width=max(4, size // 90))
    paint.rectangle((size // 36, size // 36, size - size // 36 - 1, size - size // 36 - 1),
                    outline=GOLD, width=max(2, size // 180))
    # 暗角
    vig = Image.new('L', (size, size), 0)
    d = ImageDraw.Draw(vig)
    d.ellipse((-size // 6, -size // 6, size * 7 // 6, size * 7 // 6), fill=255)
    vig = vig.filter(ImageFilter.GaussianBlur(size // 12))
    dark = Image.new('RGBA', base.size, (20, 16, 12, 90))
    base = Image.composite(base, Image.alpha_composite(base, dark), vig)
    return base.convert('RGB')


def make_round_icon(hero, size=None):
    size = size or hero.width
    sq = make_square_icon(hero, size).convert('RGBA')
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(sq, (0, 0), round_mask(size))
    return out


def make_adaptive_bg(size=1024):
    """深墨底 + 朱砂微光"""
    bg = Image.new('RGBA', (size, size), INK)
    glow = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    d = ImageDraw.Draw(glow)
    c = size // 2
    r = int(size * 0.34)
    d.ellipse((c - r, c - r, c + r, c + r), fill=(*CINNABAR[:3], 70))
    glow = glow.filter(ImageFilter.GaussianBlur(size // 10))
    bg = Image.alpha_composite(bg, glow)
    d = ImageDraw.Draw(bg)
    d.ellipse((size // 14, size // 14, size - size // 14 - 1, size - size // 14 - 1),
              outline=(*GOLD[:3], 110), width=max(2, size // 220))
    return bg.convert('RGB')


def make_adaptive_fg(hero, size=1024):
    """圆形徽章狐首，缩放至中心 76% 以兼容各启动器圆形/方圆形遮罩"""
    dia = int(size * 0.76)
    pad = (size - dia) // 2
    med = hero.resize((dia, dia), Image.Resampling.LANCZOS)
    out = Image.new('RGBA', (size, size), (0, 0, 0, 0))
    out.paste(med, (pad, pad), round_mask(dia))
    d = ImageDraw.Draw(out)
    d.ellipse((pad, pad, pad + dia - 1, pad + dia - 1), outline=GOLD, width=max(3, size // 140))
    return out


ADAPTIVE_XML = '''<?xml version="1.0" encoding="utf-8"?>
<adaptive-icon xmlns:android="http://schemas.android.com/apk/res/android">
    <background android:drawable="@mipmap/ic_launcher_background" />
    <foreground android:drawable="@mipmap/ic_launcher_foreground" />
</adaptive-icon>
'''


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--android', help='Android res 目录，例如 android/app/src/main/res')
    args = ap.parse_args()

    os.makedirs(OUT, exist_ok=True)
    hero = make_hero(512)
    square = make_square_icon(hero)
    square.save(os.path.join(OUT, 'icon.png'), optimize=True, compress_level=9)
    square.resize((192, 192), Image.Resampling.LANCZOS).save(os.path.join(OUT, 'favicon.png'), optimize=True, compress_level=9)
    make_round_icon(hero).save(os.path.join(OUT, 'icon_round.png'), optimize=True, compress_level=9)
    make_adaptive_bg(512).save(os.path.join(OUT, 'background.png'), optimize=True, compress_level=9)
    make_adaptive_fg(hero, 512).save(os.path.join(OUT, 'foreground.png'), optimize=True, compress_level=9)
    print('generated web/store icons ->', OUT)

    if args.android:
        densities = {
            'mdpi': (48, 108), 'hdpi': (72, 162), 'xhdpi': (96, 216),
            'xxhdpi': (144, 324), 'xxxhdpi': (192, 432)
        }
        round_icon = make_round_icon(hero)
        bg = make_adaptive_bg(512)
        fg = make_adaptive_fg(hero, 512)
        for dpi, (legacy_sz, adaptive_sz) in densities.items():
            d = os.path.join(args.android, 'mipmap-' + dpi)
            os.makedirs(d, exist_ok=True)
            lanczos(square, legacy_sz).save(os.path.join(d, 'ic_launcher.png'), optimize=True)
            lanczos(round_icon, legacy_sz).save(os.path.join(d, 'ic_launcher_round.png'), optimize=True)
            lanczos(bg, adaptive_sz).save(os.path.join(d, 'ic_launcher_background.png'), optimize=True)
            lanczos(fg, adaptive_sz).save(os.path.join(d, 'ic_launcher_foreground.png'), optimize=True)
        d = os.path.join(args.android, 'mipmap-anydpi-v26')
        os.makedirs(d, exist_ok=True)
        # 移除 Capacitor 默认矢量前景/背景，改用密度 PNG
        for stale in ('ic_launcher_background.xml', 'ic_launcher_foreground.xml',
                      'ic_launcher_round_foreground.xml', 'ic_launcher_round_background.xml'):
            p = os.path.join(d, stale)
            if os.path.exists(p):
                os.remove(p)
        for name in ('ic_launcher.xml', 'ic_launcher_round.xml'):
            with open(os.path.join(d, name), 'w', encoding='utf-8') as f:
                f.write(ADAPTIVE_XML)
        print('generated Android launcher icons ->', args.android)


if __name__ == '__main__':
    main()
