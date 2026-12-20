#!/usr/bin/env python3
"""Draws the Hearth mark once and writes every place it is used: web and site icons, F-Droid icons, social card,
Android launcher/banner vectors, and the JS copy used in the app. Needs rsvg-convert for the PNGs.
The mark: a ring in the family's colours (five people) around a flat flame. Run from anywhere: python3 tools/make-logo.py"""
import math, os, re, subprocess
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
P = lambda *a: os.path.join(ROOT, *a)
COLORS = ['#3B82F6', '#EC4899', '#22C55E', '#F59E0B', '#8B5CF6']
BG = '#000000'
R, SW, GAP = 22, 5, 11.26   # ring radius, stroke width, half-gap in degrees (includes the round cap)
FLAME = 'M32 30C33.2 35 37.6 37.4 37.6 43.2C37.6 46.8 35.3 48.6 32 48.6C28.7 48.6 26.4 46.8 26.4 43.2C26.4 40.2 28.2 38.4 29.6 36.6C29.9 38.2 30.5 39.1 31.3 39.6C30.9 36 31 33 32 30Z'
CORE = 'M32 38.5C32.7 41.2 35 42.6 35 45.6C35 47.5 33.7 48.6 32 48.6C30.3 48.6 29 47.5 29 45.6C29 44.2 29.8 43.3 30.6 42.4C30.8 43.3 31.2 43.7 31.6 43.9C31.4 42 31.5 40.3 32 38.5Z'
FS, FX, FY = 1.25, -8, -17.125   # the flame is scaled up about the ring's centre

def arc(i):
    a0, a1 = math.radians(-90 + 72 * i + GAP), math.radians(-90 + 72 * i + 72 - GAP)
    pt = lambda a: f'{32 + R * math.cos(a):.2f} {32 + R * math.sin(a):.2f}'
    return f'M{pt(a0)}A{R} {R} 0 0 1 {pt(a1)}'
ARCS = [arc(i) for i in range(5)]

def mark(cls=False):
    rings = ''.join(f'<path{f" class=\"r{i}\"" if cls else ""} fill="none" stroke="{c}" stroke-width="{SW}" stroke-linecap="round" d="{ARCS[i]}"/>' for i, c in enumerate(COLORS))
    fl, end = ('<g class="fl">', '</g>') if cls else ('', '')   # the inner group is what the launch screen animates
    return rings + f'<g transform="translate({FX} {FY}) scale({FS})">{fl}<path fill="#FF8A3D" d="{FLAME}"/><path fill="#FFD166" d="{CORE}"/>{end}</g>'

def svg(body, size='viewBox="0 0 64 64"'): return f'<svg xmlns="http://www.w3.org/2000/svg" {size}>{body}</svg>'
def write(path, text):
    with open(P(path), 'w') as f: f.write(text)
def png(src, out, w, h=None):
    subprocess.run(['rsvg-convert', '-w', str(w), '-h', str(h or w), P(src), '-o', P(out)], check=True)

icon = svg(f'<rect width="64" height="64" rx="16" fill="{BG}"/>' + mark())
maskable = svg(f'<rect width="64" height="64" fill="{BG}"/><g transform="translate(6.4 6.4) scale(.8)">{mark()}</g>')
for d in ('web', 'site'): write(f'{d}/icon.svg', icon)
write('web/icon-maskable.svg', maskable)
for n in (180, 192, 512): png('web/icon-maskable.svg', f'web/icon-{n}.png', n)
write('site/icon-maskable.svg', maskable); png('site/icon-maskable.svg', 'site/icon-180.png', 180); os.remove(P('site/icon-maskable.svg'))
for m in ('app', 'tv'): png('web/icon.svg', f'android/{m}/fastlane/metadata/android/en-US/images/icon.png', 512)

# social card
card = svg(f'<rect width="1280" height="640" fill="{BG}"/><g transform="translate(120 170) scale(5.0)">{mark()}</g>'
  '<text x="500" y="320" font-family="DejaVu Sans,Arial,sans-serif" font-weight="700" font-size="150" fill="#F5F5F7">Hearth</text>'
  '<text x="504" y="400" font-family="DejaVu Sans,Arial,sans-serif" font-size="38" fill="#8D8D96">The family calendar and household</text>'
  '<text x="504" y="450" font-family="DejaVu Sans,Arial,sans-serif" font-size="38" fill="#8D8D96">manager you host yourself.</text>', 'viewBox="0 0 1280 640"')
write('docs/img/social.svg', card); png('docs/img/social.svg', 'docs/img/social.png', 1280, 640); png('docs/img/social.svg', 'site/social.png', 1280, 640); os.remove(P('docs/img/social.svg'))

# Android: adaptive icon (108dp, the mark sits in the safe zone), themed icon, TV banner
def avd(scale, tx, ty, mono=False):
    rings = ''.join(f'<path android:strokeColor="{"#FFFFFF" if mono else COLORS[i]}" android:strokeWidth="{SW}" android:strokeLineCap="round" android:pathData="{ARCS[i]}"/>' for i in range(5))
    flame = f'<path android:fillColor="{"#FFFFFF" if mono else "#FF8A3D"}" android:pathData="{FLAME}"/>' + ('' if mono else f'<path android:fillColor="#FFD166" android:pathData="{CORE}"/>')
    return f'<group android:scaleX="{scale}" android:scaleY="{scale}" android:translateX="{tx}" android:translateY="{ty}">{rings}<group android:scaleX="{FS}" android:scaleY="{FS}" android:translateX="{FX}" android:translateY="{FY}">{flame}</group></group>'
vec = lambda w, h, vw, vh, body: f'<vector xmlns:android="http://schemas.android.com/apk/res/android" android:width="{w}dp" android:height="{h}dp" android:viewportWidth="{vw}" android:viewportHeight="{vh}">{body}</vector>\n'
for m in ('app/src/main', 'tv/src/main'):
    write(f'android/{m}/res/drawable/ic_launcher_foreground.xml', vec(108, 108, 108, 108, avd(1.2, 15.6, 15.6)))
    write(f'android/{m}/res/drawable/ic_launcher_monochrome.xml', vec(108, 108, 108, 108, avd(1.2, 15.6, 15.6, True)))
    write(f'android/{m}/res/drawable/ic_launcher_background.xml', vec(108, 108, 108, 108, f'<path android:fillColor="{BG}" android:pathData="M0,0h108v108h-108z"/>'))
write('android/tv/src/main/res/drawable/banner.xml', vec(320, 180, 320, 180, f'<path android:fillColor="{BG}" android:pathData="M0,0h320v180h-320z"/>' + avd(2.4, 83, 13)))

# the JS copy: sidebar logo, welcome screen and the launch screen all draw from it
write('web/js/mark.js', "/* Generated by tools/make-logo.py. The Hearth mark: a ring in the family's colours around a flame. */\n"
  f"window.HearthMark = (cls) => '<svg viewBox=\"0 0 64 64\" aria-hidden=\"true\">' + {mark(True)!r}.replace(/ class=\"(r\\d|fl)\"/g, (m) => cls ? m : '') + '</svg>';\n")
print('logo written')
