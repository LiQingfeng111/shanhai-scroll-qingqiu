#!/usr/bin/env python3
"""从 game-icons.net 开源 SVG 库导入精选图标，去底色并适配水墨配色。

来源：https://github.com/game-icons/icons （CC-BY 3.0，部分作者 CC0）
详见 art/icons/CREDITS.md
"""
import os
import re
import shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(os.path.dirname(ROOT), '.cache-game-icons')
OUT = os.path.join(ROOT, 'art', 'icons')

# 目标名 -> (作者目录/文件名, 中文用途)
PICKS = {
    'fox':          ('caro-asercion/fox.svg', '九尾狐'),
    'fox_tail':     ('delapouite/fox-tail.svg', '狐尾'),
    'battle':       ('lorc/sword-clash.svg', '战斗'),
    'elite':        ('lorc/flaming-claw.svg', '精英'),
    'boss':         ('lorc/horned-skull.svg', '首领'),
    'event':        ('delapouite/asian-lantern.svg', '奇遇'),
    'shop':         ('delapouite/shop.svg', '商店'),
    'gold':         ('delapouite/coins.svg', '金币'),
    'rest':         ('delapouite/fireplace.svg', '营火'),
    'treasure':     ('delapouite/chest.svg', '宝箱'),
    'mirror':       ('lorc/mirror-mirror.svg', '镜渊'),
    'heart':        ('delapouite/healing.svg', '生命'),
    'deck':         ('lorc/scroll-unfurled.svg', '牌组'),
    'relic':        ('lorc/rune-stone.svg', '遗物'),
    'crown':        ('delapouite/crenel-crown.svg', '段位'),
    'map':          ('lorc/treasure-map.svg', '路线图'),
    'hourglass':    ('lorc/hourglass.svg', '战绩'),
    'destiny':      ('lorc/quill-ink.svg', '命格'),
    'boon':         ('lorc/lotus.svg', '祝福天象'),
    'bane':         ('lorc/evil-moon.svg', '苛刻天象'),
    'scroll':       ('lorc/tied-scroll.svg', '符牌'),
    'sword':        ('delapouite/ancient-sword.svg', '攻击'),
    'shield':       ('delapouite/cross-shield.svg', '护甲'),
    'flame':        ('lorc/flame-claws.svg', '灼烧'),
    'burn':         ('lorc/flame-claws.svg', '灼烧'),
    'poison':       ('lorc/poison-bottle.svg', '蚀毒'),
    'weak':         ('lorc/shattered-sword.svg', '虚弱'),
    'vulnerable':   ('lorc/slashed-shield.svg', '易伤'),
    'strength':     ('lorc/spark-spirit.svg', '灵犀'),
    'dexterity':    ('lorc/wind-slap.svg', '灵巧'),
    'regen':        ('lorc/lotus-flower.svg', '再生'),
    'thorns':       ('lorc/steel-claws.svg', '狐刺'),
    'star':         ('lorc/flat-star.svg', '成就'),
    'turtle':       ('lorc/turtle-shell.svg', '玄甲'),
    'ink':          ('lorc/ink-swirl.svg', '墨'),
    'bell':         ('lorc/ringing-bell.svg', '银铃'),
    'moon':         ('lorc/moon.svg', '月'),
    'gate':         ('delapouite/dungeon-gate.svg', '关卡'),
    'ghost':        ('lorc/ghost.svg', '幽影'),
}

TONES = {'light': '#fff3dc', 'dark': '#24201c', 'cinnabar': '#a8322a'}
BG_PATH = re.compile(r'<path d="M0 0h512v512H0z"\s*/>')


def convert(src_path, color):
    with open(src_path, 'r', encoding='utf-8') as f:
        svg = f.read()
    svg = BG_PATH.sub('', svg)
    svg = svg.replace('fill="#fff"', f'fill="{color}"')
    svg = svg.replace('fill="white"', f'fill="{color}"')
    return svg


def main():
    if not os.path.isdir(SRC):
        raise SystemExit('缺少图标源仓库 .cache-game-icons，请先克隆 game-icons/icons')
    for tone in TONES:
        os.makedirs(os.path.join(OUT, tone), exist_ok=True)
    for name, (src_rel, _) in PICKS.items():
        src = os.path.join(SRC, src_rel)
        if not os.path.exists(src):
            raise SystemExit(f'缺少源文件：{src_rel}')
        for tone, color in TONES.items():
            dst = os.path.join(OUT, tone, name + '.svg')
            with open(dst, 'w', encoding='utf-8') as f:
                f.write(convert(src, color))
    lines = [
        '# 图标素材署名（Credits）',
        '',
        '本项目使用 [Game-icons.net](https://game-icons.net/) 的开源 SVG 图标，',
        '来源仓库：[game-icons/icons](https://github.com/game-icons/icons)。',
        '许可：Creative Commons Attribution 3.0（CC-BY 3.0），部分作者为 CC0；',
        '已去除黑底并改为水墨配色，未改动图形本身。',
        '',
        '| 用途 | 本地名 | 原作者 | 源文件 |',
        '|---|---|---|---|',
    ]
    for name, (src_rel, label) in PICKS.items():
        author = src_rel.split('/')[0]
        lines.append(f'| {label} | `{name}` | {author} | `{src_rel}` |')
    lines += [
        '',
        '作者主页与完整许可见源仓库 `license.txt`。',
    ]
    with open(os.path.join(OUT, 'CREDITS.md'), 'w', encoding='utf-8') as f:
        f.write('\n'.join(lines) + '\n')
    print(f'imported {len(PICKS)} icons x {len(TONES)} tones -> {OUT}')


if __name__ == '__main__':
    main()
