"""Generate the VIZIA landing hero SVG: an isometric keyboard whose Enter key
opens into a lit doorway, with a person walking through it.

Usage: python scripts/generate-landing-hero.py public/landing/enter-doorway.svg
(Static asset; regenerate only when changing the illustration.)
"""
import math
import sys

S = 80.0                 # px per world unit
EX = (0.94, 0.27)        # screen vector of +x
EY = (-0.56, 0.42)       # screen vector of +y
ZS = 0.98                # screen scale of +z (up)

RED = "#C8102E"
RED_L = "#E0122C"
RED_D = "#9B0D22"


def P(x, y, z=0.0):
    return (round((x * EX[0] + y * EY[0]) * S, 1),
            round((x * EX[1] + y * EY[1] - z * ZS) * S, 1))


def pts(*ps):
    return " ".join(f"{a},{b}" for a, b in ps)


def poly(points, fill, extra=""):
    return f'<polygon points="{pts(*points)}" fill="{fill}"{extra}/>'


out = []
defs = []

# ── Layout ────────────────────────────────────────────────────────────────
GAP = 0.08
KEY_H = 0.36
BEVEL = 0.09
ENTER = dict(x0=9.83, x1=13.17, y0=-0.92, y1=0.92, h=1.62)
DOOR = dict(x0=10.95, x1=11.95, h=1.28)
SLAB = dict(x0=-0.5, x1=15.5, y0=-3.5, y1=4.3, t=0.5)

rows = {
    -3: [("`", 1)] + [(c, 1) for c in "1234567890-="] + [("", 2)],
    -2: [("", 1.5)] + [(c, 1) for c in "QWERTYUIOP[]"] + [("\\", 1.5)],
    -1: [("", 1.75)] + [(c, 1) for c in "ASDFGHJK"],
    0: [("", 2.75)] + [(c, 1) for c in "ZXCVBNM"],
}
right_of_enter = {-1: [("'", 1.75)], 0: [("", 1.75)]}
BRAND = {"V", "I", "Z", "A"}


def key(x0, x1, y0, y1, label=""):
    """A bevelled keycap: base footprint at z=0, inset top at z=KEY_H."""
    b = BEVEL
    tl, tr = P(x0 + b, y0 + b, KEY_H), P(x1 - b, y0 + b, KEY_H)
    br, bl = P(x1 - b, y1 - b, KEY_H), P(x0 + b, y1 - b, KEY_H)
    g_br, g_bl = P(x1, y1, 0.02), P(x0, y1, 0.02)
    g_tr = P(x1, y0, 0.02)
    s = []
    s.append(poly([bl, br, g_br, g_bl], "url(#keyFront)"))          # +y face
    s.append(poly([tr, br, g_br, g_tr], "url(#keySide)"))           # +x face
    s.append(poly([tl, tr, br, bl], "url(#keyTop)",
                  ' stroke="rgba(255,255,255,.07)" stroke-width="1"'))
    if label:
        cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
        ox, oy = P(cx, cy, KEY_H)
        brand = label in BRAND
        fill = RED_L if brand else "rgba(255,255,255,.30)"
        cls = ' class="brandKey"' if brand else ""
        s.append(
            f'<text{cls} transform="matrix({EX[0]*S:.2f} {EX[1]*S:.2f} {EY[0]*S:.2f} {EY[1]*S:.2f} {ox} {oy})" '
            f'font-size="0.34" fill="{fill}" text-anchor="middle" dominant-baseline="central">'
            f'{label.replace("&", "&amp;").replace("<", "&lt;")}</text>')
    return "\n".join(s)


# ── Slab ──────────────────────────────────────────────────────────────────
sx0, sx1, sy0, sy1, st = SLAB["x0"], SLAB["x1"], SLAB["y0"], SLAB["y1"], SLAB["t"]
out.append(poly([P(sx0, sy1, 0), P(sx1, sy1, 0), P(sx1, sy1, -st), P(sx0, sy1, -st)], "url(#slabFront)"))
out.append(poly([P(sx1, sy0, 0), P(sx1, sy1, 0), P(sx1, sy1, -st), P(sx1, sy0, -st)], "#0a0102"))
out.append(poly([P(sx0, sy0), P(sx1, sy0), P(sx1, sy1), P(sx0, sy1)], "url(#slabTop)"))
# red rim light along the front edge
a, b = P(sx0, sy1), P(sx1, sy1)
out.append(f'<line x1="{a[0]}" y1="{a[1]}" x2="{b[0]}" y2="{b[1]}" stroke="{RED}" stroke-opacity=".55" stroke-width="1.5"/>')
# subtle recess where the keys sit
out.append(poly([P(-0.1, -3.1), P(15.1, -3.1), P(15.1, 1.1), P(-0.1, 1.1)], "rgba(0,0,0,.35)"))

# ── Keys behind / left of enter ───────────────────────────────────────────
for r in (-3, -2, -1, 0):
    x = 0.0
    for label, w in rows[r]:
        out.append(key(x + GAP, x + w - GAP, r + GAP, r + 1 - GAP, label))
        x += w

# ── Floor light spill from the doorway (drawn before the enter key) ───────
d0, d1, dh = DOOR["x0"], DOOR["x1"], DOOR["h"]
fy = ENTER["y1"]
out.append(poly([P(d0, fy), P(d1, fy), P(d1 + 1.25, sy1), P(d0 - 0.55, sy1)], "url(#spill)", ' class="spill"'))

# ── Enter key ─────────────────────────────────────────────────────────────
ex0, ex1, ey0, ey1, eh = ENTER["x0"], ENTER["x1"], ENTER["y0"], ENTER["y1"], ENTER["h"]
eb = 0.1
out.append(poly([P(ex0, ey1, 0), P(ex1, ey1, 0), P(ex1, ey1, eh - eb), P(ex0, ey1, eh - eb)], "url(#enterFront)"))
out.append(poly([P(ex1, ey0, 0), P(ex1, ey1, 0), P(ex1, ey1, eh - eb), P(ex1, ey0, eh - eb)], "url(#enterSide)"))
# bevel ring
out.append(poly([P(ex0, ey1, eh - eb), P(ex1, ey1, eh - eb), P(ex1 - eb, ey1 - eb, eh), P(ex0 + eb, ey1 - eb, eh)], RED_L))
out.append(poly([P(ex1, ey0, eh - eb), P(ex1, ey1, eh - eb), P(ex1 - eb, ey1 - eb, eh), P(ex1 - eb, ey0 + eb, eh)], RED))
out.append(poly([P(ex0 + eb, ey0 + eb, eh), P(ex1 - eb, ey0 + eb, eh), P(ex1 - eb, ey1 - eb, eh), P(ex0 + eb, ey1 - eb, eh)], "url(#enterTop)"))
# top legend
ox, oy = P(ex0 + 0.4, ey0 + 0.78, eh)
out.append(
    f'<text transform="matrix({EX[0]*S:.2f} {EX[1]*S:.2f} {EY[0]*S:.2f} {EY[1]*S:.2f} {ox} {oy})" '
    f'font-size="0.46" font-weight="700" letter-spacing="0.06" fill="#fff" fill-opacity=".92">ENTER</text>')
# return arrow glyph on top face
arrow = [(ex1 - 0.45, ey0 + 0.35), (ex1 - 0.45, ey1 - 0.42), (ex0 + 1.0, ey1 - 0.42)]
pa = [P(x, y, eh) for x, y in arrow]
out.append(f'<polyline points="{pts(*pa)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
ah = P(ex0 + 1.0, ey1 - 0.42, eh)
a1 = P(ex0 + 1.3, ey1 - 0.67, eh)
a2 = P(ex0 + 1.3, ey1 - 0.17, eh)
out.append(f'<polyline points="{pts(a1, ah, a2)}" fill="none" stroke="#fff" stroke-opacity=".9" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>')
# highlight edge
e1, e2 = P(ex0, ey1, eh - eb), P(ex1, ey1, eh - eb)
out.append(f'<line x1="{e1[0]}" y1="{e1[1]}" x2="{e2[0]}" y2="{e2[1]}" stroke="#ff8a8a" stroke-opacity=".6" stroke-width="1.2"/>')

# ── Doorway ───────────────────────────────────────────────────────────────
door = [P(d0, fy, 0), P(d1, fy, 0), P(d1, fy, dh), P(d0, fy, dh)]
out.append(poly([P(d0 - 0.06, fy, 0), P(d1 + 0.06, fy, 0), P(d1 + 0.06, fy, dh + 0.06), P(d0 - 0.06, fy, dh + 0.06)], "#5e0714"))
out.append(poly(door, "url(#doorLight)"))
# corridor perspective lines receding into the light
cx_, cz = (d0 + d1) / 2, dh * 0.42
vp = P(cx_, fy, cz)
for corner in door:
    out.append(f'<line x1="{corner[0]}" y1="{corner[1]}" x2="{vp[0]}" y2="{vp[1]}" stroke="#ffd0d6" stroke-opacity=".35" stroke-width="1"/>')
for t in (0.35, 0.62, 0.8):
    q = [(c[0] + (vp[0] - c[0]) * t, c[1] + (vp[1] - c[1]) * t) for c in door]
    out.append(f'<polygon points="{pts(*q)}" fill="none" stroke="#ffd0d6" stroke-opacity="{0.3 * (1 - t) + 0.08:.2f}" stroke-width="1"/>')
out.append(poly(door, "url(#doorCore)", ' class="doorCore"'))
bc = P((d0 + d1) / 2, fy, dh * 0.45)
out.append(f'<ellipse class="doorCore" cx="{bc[0]}" cy="{bc[1]}" rx="{1.5 * S:.0f}" ry="{1.25 * S:.0f}" fill="url(#bloom)"/>')

# ── Open door panel (hinged on the right, swung outward) ──────────────────
th = math.radians(148)
w = d1 - d0
fx, fyy = d1 - w * math.cos(th), fy + w * math.sin(th)
panel = [P(d1, fy, 0), P(fx, fyy, 0), P(fx, fyy, dh), P(d1, fy, dh)]
out.append(poly(panel, "url(#panel)", ' stroke="#3a040c" stroke-width="1"'))
out.append(f'<line x1="{panel[1][0]}" y1="{panel[1][1]}" x2="{panel[2][0]}" y2="{panel[2][1]}" stroke="#ff9aa6" stroke-opacity=".7" stroke-width="1.4"/>')
kn = P(fx - 0.12, fyy - 0.07, dh * 0.5)
out.append(f'<circle cx="{kn[0]}" cy="{kn[1]}" r="2.6" fill="#ffd0d6" fill-opacity=".8"/>')

# ── Keys right of enter (in front of its side face) ───────────────────────
for r in (-1, 0):
    x = 13.25
    for label, wk in right_of_enter[r]:
        out.append(key(x + GAP, x + wk - GAP, r + GAP, r + 1 - GAP, label))
        x += wk

# ── Person walking into the light ─────────────────────────────────────────
px, py = (d0 + d1) / 2 + 0.12, fy + 0.85
feet = P(px, py, 0)
# cast shadow, away from the door
sh = [P(px - 0.13, py), P(px + 0.13, py), P(px + 0.42, sy1 - 0.2), P(px - 0.12, sy1 - 0.2)]
out.append(poly(sh, "url(#shadow)"))
PH = 1.12 * ZS * S / 100.0   # person path is authored 100 units tall
person = f'''
<g class="person" transform="translate({feet[0]} {feet[1]}) scale({PH:.3f})">
  <g fill="#0b0103" stroke="#ff9aa6" stroke-opacity=".55" stroke-width="1.1" stroke-linejoin="round">
    <path d="M-12.5,-77 Q0,-81.5 12.5,-77 L11.5,-62 L10.5,-49 L9.5,-46 L10.5,-25 L8.5,-9 L9.5,-5.5 L3,-6 L3.2,-24 L1,-40 L-1.5,-40 L-3.5,-24 L-6.5,-4 L-6,-0.5 L-13,-0.5 L-11.5,-4 L-9.5,-24 L-10.5,-46 L-11,-50 L-12,-62 Z"/>
    <path d="M-12.5,-76 L-18,-58 L-17.5,-46 L-14.5,-46 L-14,-57 L-10.5,-68 Z"/>
    <path d="M12.5,-76 L16.5,-60 L18.5,-50 L15.5,-49 L12.5,-58 L10.5,-68 Z"/>
    <circle cx="0" cy="-89" r="8"/>
  </g>
</g>'''
out.append(person)

# ── Data particles drifting out of the doorway ────────────────────────────
parts = []
seeds = [(-0.32, 0.25, 0.0, 7), (0.18, 0.55, 1.2, 5), (0.42, 0.2, 2.1, 6),
         (-0.05, 0.85, 3.0, 4), (0.3, 1.0, 0.6, 5), (-0.4, 0.7, 2.6, 4),
         (0.05, 0.45, 1.7, 6), (-0.2, 1.1, 3.6, 4)]
for i, (dx, dz, delay, size) in enumerate(seeds):
    p = P((d0 + d1) / 2 + dx, fy + 0.05, dz)
    parts.append(f'<rect class="bit" style="animation-delay:{delay}s" x="{p[0] - size/2}" y="{p[1] - size/2}" width="{size}" height="{size}" rx="1" fill="{"#fff" if i % 3 == 0 else "#ff6b81"}"/>')
out.append("\n".join(parts))

# ── viewBox around the door ───────────────────────────────────────────────
dc = P((d0 + d1) / 2, fy, dh * 0.6)
VW, VH = 1320, 610
vx, vy = dc[0] - VW * 0.5, dc[1] - VH * 0.47

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vx:.0f} {vy:.0f} {VW} {VH}" role="img" aria-labelledby="t d">
<title id="t">The Enter key opening into a doorway of light</title>
<desc id="d">An isometric keyboard in VIZIA red and black. Its Enter key has an open door glowing with light, and a person walks through it into the digital world.</desc>
<style>
text {{ font-family: Rajdhani, "Segoe UI", system-ui, sans-serif; }}
.doorCore {{ animation: glow 5s ease-in-out infinite; transform-origin: center; }}
.spill {{ animation: spill 5s ease-in-out infinite; }}
.bit {{ opacity: 0; animation: rise 4.2s linear infinite; transform-box: fill-box; }}
@keyframes glow {{ 0%,100% {{ opacity: .78; }} 50% {{ opacity: 1; }} }}
@keyframes spill {{ 0%,100% {{ opacity: .82; }} 50% {{ opacity: 1; }} }}
@keyframes rise {{
  0% {{ opacity: 0; transform: translate(0,0) scale(.6); }}
  15% {{ opacity: .9; }}
  100% {{ opacity: 0; transform: translate(70px,-120px) scale(1); }}
}}
@media (prefers-reduced-motion: reduce) {{
  .doorCore, .spill, .bit {{ animation: none; }}
  .bit {{ opacity: 0; }}
}}
</style>
<defs>
  <radialGradient id="halo" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="{RED}" stop-opacity=".42"/>
    <stop offset=".45" stop-color="{RED}" stop-opacity=".12"/>
    <stop offset="1" stop-color="{RED}" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="slabTop" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1a0306"/>
    <stop offset="1" stop-color="#240409"/>
  </linearGradient>
  <linearGradient id="slabFront" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#1c0307"/>
    <stop offset="1" stop-color="#070101"/>
  </linearGradient>
  <linearGradient id="keyTop" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="#2b060c"/>
    <stop offset="1" stop-color="#1c0408"/>
  </linearGradient>
  <linearGradient id="keyFront" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#170306"/>
    <stop offset="1" stop-color="#0c0103"/>
  </linearGradient>
  <linearGradient id="keySide" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#0f0204"/>
    <stop offset="1" stop-color="#060001"/>
  </linearGradient>
  <linearGradient id="enterTop" x1="0" y1="0" x2="1" y2="1">
    <stop offset="0" stop-color="{RED_L}"/>
    <stop offset="1" stop-color="{RED}"/>
  </linearGradient>
  <linearGradient id="enterFront" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="{RED}"/>
    <stop offset="1" stop-color="#5e0714"/>
  </linearGradient>
  <linearGradient id="enterSide" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="{RED_D}"/>
    <stop offset="1" stop-color="#3a040c"/>
  </linearGradient>
  <linearGradient id="panel" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#ff8090"/>
    <stop offset=".35" stop-color="{RED_L}"/>
    <stop offset="1" stop-color="#6e0918"/>
  </linearGradient>
  <linearGradient id="doorLight" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#ff4d64"/>
    <stop offset=".6" stop-color="#ffb3bd"/>
    <stop offset="1" stop-color="#fff4f5"/>
  </linearGradient>
  <radialGradient id="doorCore" cx="50%" cy="62%" r="55%">
    <stop offset="0" stop-color="#fff" stop-opacity=".95"/>
    <stop offset=".5" stop-color="#ffe3e7" stop-opacity=".45"/>
    <stop offset="1" stop-color="#ffe3e7" stop-opacity="0"/>
  </radialGradient>
  <radialGradient id="bloom" cx="50%" cy="50%" r="50%">
    <stop offset="0" stop-color="#ffc2cb" stop-opacity=".38"/>
    <stop offset=".4" stop-color="#ff4d64" stop-opacity=".14"/>
    <stop offset="1" stop-color="#ff4d64" stop-opacity="0"/>
  </radialGradient>
  <linearGradient id="spill" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
    <stop offset="0" stop-color="#ffd6dc" stop-opacity=".85"/>
    <stop offset=".35" stop-color="#ff5c72" stop-opacity=".35"/>
    <stop offset="1" stop-color="{RED}" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="shadow" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#000" stop-opacity=".75"/>
    <stop offset="1" stop-color="#000" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="fadeX" x1="0" y1="0" x2="1" y2="0">
    <stop offset="0" stop-color="#fff" stop-opacity="0"/>
    <stop offset=".16" stop-color="#fff" stop-opacity="1"/>
    <stop offset=".86" stop-color="#fff" stop-opacity="1"/>
    <stop offset="1" stop-color="#fff" stop-opacity="0"/>
  </linearGradient>
  <linearGradient id="fadeY" x1="0" y1="0" x2="0" y2="1">
    <stop offset="0" stop-color="#000"/>
    <stop offset=".22" stop-color="#000" stop-opacity="0"/>
  </linearGradient>
  <mask id="fade" maskUnits="userSpaceOnUse" x="{vx:.0f}" y="{vy:.0f}" width="{VW}" height="{VH}">
    <rect x="{vx:.0f}" y="{vy:.0f}" width="{VW}" height="{VH}" fill="url(#fadeX)"/>
  </mask>
</defs>
<ellipse cx="{dc[0]}" cy="{dc[1] + 40}" rx="{VW * 0.42:.0f}" ry="{VH * 0.46:.0f}" fill="url(#halo)"/>
<g mask="url(#fade)">
{chr(10).join(out)}
</g>
</svg>
'''

with open(sys.argv[1], "w", encoding="utf-8") as f:
    f.write(svg)
print("wrote", sys.argv[1], len(svg), "bytes")
