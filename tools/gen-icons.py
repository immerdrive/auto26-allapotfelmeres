#!/usr/bin/env python3
"""App-ikonok a logo.png betűiből: „AUTO” felül, nagyobb „26” alatta, fehér alapon.

Futtatás a projekt mappájából: python3 tools/gen-icons.py   (Pillow kell hozzá)
Kimenet: icons/icon-192.png, icons/icon-512.png (bármilyen forma),
icons/icon-maskable-512.png (Android kör/csepp maszk: a tartalom a biztonságos körön belül),
icons/apple-touch-icon.png (180, iOS kezdőképernyő), icons/favicon-32.png.
"""
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
logo = Image.open(ROOT / 'logo.png').convert('RGBA')

# a betűk helye a logo.png-ben (oszlophatárok az átlátszóság alapján mérve)
Y0, Y1 = 52, 159
AUTO = logo.crop((14, Y0, 576, Y1))     # A U T O (a piros O-val)
N26 = logo.crop((589, Y0, 852, Y1))     # 2 6


def icon(size, content=0.80, bg=(255, 255, 255, 255)):
    """content: a tartalom szélessége a vászon arányában."""
    S = 4 * size                                   # nagyobb vásznon rajzolunk, majd kicsinyítünk (élsimítás)
    img = Image.new('RGBA', (S, S), bg)
    w = int(S * content)
    a = AUTO.resize((w, round(AUTO.height * w / AUTO.width)), Image.LANCZOS)
    k = 1.45 * a.height / N26.height               # a „26” nagyobb, mint a felső sor
    n = N26.resize((round(N26.width * k), round(N26.height * k)), Image.LANCZOS)
    gap = round(a.height * 0.38)
    top = (S - (a.height + gap + n.height)) // 2
    img.alpha_composite(a, ((S - a.width) // 2, top))
    img.alpha_composite(n, ((S - n.width) // 2, top + a.height + gap))
    return img.resize((size, size), Image.LANCZOS).convert('RGB')


out = ROOT / 'icons'
out.mkdir(exist_ok=True)
icon(192).save(out / 'icon-192.png', optimize=True)
icon(512).save(out / 'icon-512.png', optimize=True)
icon(512, content=0.62).save(out / 'icon-maskable-512.png', optimize=True)   # biztonságos kör: a vászon 80%-a
icon(180, content=0.78).save(out / 'apple-touch-icon.png', optimize=True)
icon(32, content=0.92).save(out / 'favicon-32.png', optimize=True)
print('kész:', ', '.join(sorted(p.name for p in out.glob('*.png'))))
