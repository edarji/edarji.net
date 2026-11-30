"""Genera assets/electric-jazz-mural.svg: composición original «Electric Jazz» para edarji.net.

Todo se dibuja aquí con geometría propia (sin imágenes externas, sin calcos de obras existentes):
muro de placas metálicas con pátina, central nuclear genérica, torres de transmisión, Big Band tras
cristal, cables que forman un pentagrama con curvas de precio sin cifras y un saxofón alto de latón
envejecido en primer plano. Ejecutar:  python3 herramientas/mural_electric_jazz.py
El resultado es determinista (semilla fija). Esta carpeta no se publica (publish.yml copia una lista fija).
"""
import math
import random
from pathlib import Path

W, H = 1920, 1080
HORIZONTE = 772
rnd = random.Random(1959)  # semilla fija: el mismo SVG en cada ejecución
out = []


def f(x):
    return f"{x:.1f}".rstrip("0").rstrip(".")


def pts(seq):
    return " ".join(f"{f(x)},{f(y)}" for x, y in seq)


def add(s):
    out.append(s)


# ---------------------------------------------------------------- utilidades geométricas
def catmull(points, n=14):
    """Curva suave que pasa por todos los puntos (Catmull-Rom)."""
    p = [points[0]] + points + [points[-1]]
    res = []
    for i in range(1, len(p) - 2):
        p0, p1, p2, p3 = p[i - 1], p[i], p[i + 1], p[i + 2]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            res.append(tuple(
                0.5 * ((2 * p1[j]) + (-p0[j] + p2[j]) * t + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                       + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3) for j in (0, 1)))
    res.append(points[-1])
    return res


def normales(c):
    ns = []
    for i in range(len(c)):
        a, b = c[max(i - 1, 0)], c[min(i + 1, len(c) - 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        L = math.hypot(dx, dy) or 1
        ns.append((-dy / L, dx / L))
    return ns


def desplazada(c, ns, anchos, k):
    return [(x + nx * w * k, y + ny * w * k) for (x, y), (nx, ny), w in zip(c, ns, anchos)]


def sag(x1, y1, x2, y2, caida):
    mx, my = (x1 + x2) / 2, (y1 + y2) / 2 + caida
    return f"M{f(x1)} {f(y1)} Q{f(mx)} {f(my)} {f(x2)} {f(y2)}"


# ---------------------------------------------------------------- definiciones
add(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
    'role="img" aria-labelledby="t d">')
add('<title id="t">Electric Jazz</title>')
add('<desc id="d">Composición digital original: saxofón alto de latón envejecido en primer plano, una Big Band tras '
    'paneles de cristal, una central nuclear genérica con vapor, torres de transmisión y cables que se vuelven '
    'pentagrama y curvas de precio, sobre un muro de placas metálicas con pátina y óxido.</desc>')
add('''<defs>
<linearGradient id="cielo" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#0d0c0b"/><stop offset=".55" stop-color="#1b1612"/><stop offset=".72" stop-color="#2b1d12"/><stop offset="1" stop-color="#120e0b"/>
</linearGradient>
<radialGradient id="resplandor" cx="1120" cy="700" r="820" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="#ffb000" stop-opacity=".42"/><stop offset=".35" stop-color="#c8682a" stop-opacity=".2"/><stop offset="1" stop-color="#c8682a" stop-opacity="0"/>
</radialGradient>
<radialGradient id="azul" cx="260" cy="120" r="760" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="#0a84ff" stop-opacity=".2"/><stop offset="1" stop-color="#0a84ff" stop-opacity="0"/>
</radialGradient>
<radialGradient id="foco" cx="1600" cy="560" r="520" gradientUnits="userSpaceOnUse">
 <stop offset="0" stop-color="#f6e7c8" stop-opacity=".2"/><stop offset=".5" stop-color="#ffb000" stop-opacity=".08"/><stop offset="1" stop-color="#ffb000" stop-opacity="0"/>
</radialGradient>
<linearGradient id="concreto" x1="0" y1="0" x2="1" y2="0">
 <stop offset="0" stop-color="#2a2522"/><stop offset=".45" stop-color="#57504a"/><stop offset=".8" stop-color="#8d7d6c"/><stop offset="1" stop-color="#3a332e"/>
</linearGradient>
<linearGradient id="suelo" x1="0" y1="0" x2="0" y2="1">
 <stop offset="0" stop-color="#2a1e15"/><stop offset=".4" stop-color="#15100c"/><stop offset="1" stop-color="#0a0807"/>
</linearGradient>
<linearGradient id="vidrio" x1="0" y1="0" x2="1" y2="1">
 <stop offset="0" stop-color="#f2ead9" stop-opacity=".13"/><stop offset=".42" stop-color="#f2ead9" stop-opacity=".03"/>
 <stop offset=".5" stop-color="#f2ead9" stop-opacity=".16"/><stop offset=".58" stop-color="#f2ead9" stop-opacity=".02"/><stop offset="1" stop-color="#7fb7ff" stop-opacity=".08"/>
</linearGradient>
<linearGradient id="laton" x1="0" y1="0" x2="1" y2="0">
 <stop offset="0" stop-color="#5b3912"/><stop offset=".35" stop-color="#b37d2e"/><stop offset=".55" stop-color="#e3b25a"/><stop offset=".75" stop-color="#a06a25"/><stop offset="1" stop-color="#4a2e0e"/>
</linearGradient>
<radialGradient id="campana" cx=".5" cy=".55" r=".6">
 <stop offset="0" stop-color="#050302"/><stop offset=".6" stop-color="#1e1206"/><stop offset="1" stop-color="#6b4416"/>
</radialGradient>
<filter id="vapor" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="16"/></filter>
<filter id="difuso" x="-20%" y="-20%" width="140%" height="140%"><feGaussianBlur stdDeviation="2.2"/></filter>
<filter id="brillo" x="-10%" y="-60%" width="120%" height="220%">
 <feGaussianBlur stdDeviation="6" result="b"/><feMerge><feMergeNode in="b"/><feMergeNode in="SourceGraphic"/></feMerge>
</filter>
<filter id="patina" x="0" y="0" width="100%" height="100%">
 <feTurbulence type="fractalNoise" baseFrequency=".009 .02" numOctaves="4" seed="7"/>
 <feColorMatrix values="0 0 0 0 .55  0 0 0 0 .22  0 0 0 0 .09  0 0 0 2.6 -1.25"/>
</filter>
<filter id="verdin" x="0" y="0" width="100%" height="100%">
 <feTurbulence type="fractalNoise" baseFrequency=".018" numOctaves="3" seed="21"/>
 <feColorMatrix values="0 0 0 0 .2  0 0 0 0 .42  0 0 0 0 .38  0 0 0 3 -1.7"/>
</filter>
<filter id="grano" x="0" y="0" width="100%" height="100%">
 <feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="3" stitchTiles="stitch"/>
 <feColorMatrix values="0 0 0 0 .95  0 0 0 0 .9  0 0 0 0 .82  0 0 0 .9 -.38"/>
</filter>
<filter id="oxido-sax" x="0" y="0" width="100%" height="100%">
 <feTurbulence type="fractalNoise" baseFrequency=".045" numOctaves="3" seed="11"/>
 <feColorMatrix values="0 0 0 0 .2  0 0 0 0 .38  0 0 0 0 .3  0 0 0 3.2 -1.85"/>
</filter>
</defs>''')

# ---------------------------------------------------------------- 1. muro de placas metálicas
add(f'<rect width="{W}" height="{H}" fill="url(#cielo)"/>')
x = 0
tonos = ["#1a1613", "#1f1915", "#17130f", "#221b16", "#1c1714"]
add('<g opacity=".8">')
while x < W:
    ancho = rnd.choice([180, 220, 260, 300])
    add(f'<rect x="{x}" y="0" width="{ancho}" height="{HORIZONTE + 40}" fill="{rnd.choice(tonos)}"/>')
    corte = rnd.randint(260, 560)
    add(f'<path d="M{x} {corte}h{ancho}" stroke="#0b0908" stroke-width="2"/>')
    add(f'<path d="M{x} 0v{HORIZONTE + 40}" stroke="#0b0908" stroke-width="3"/>')
    add(f'<path d="M{x + 3} 0v{HORIZONTE + 40}" stroke="#6b4a2e" stroke-width="1" opacity=".35"/>')
    for yy in range(28, HORIZONTE, 68):
        add(f'<circle cx="{x + 11}" cy="{yy}" r="2.6" fill="#7a5233" opacity=".55"/>')
    x += ancho
add('</g>')
add(f'<rect width="{W}" height="{HORIZONTE}" filter="url(#patina)" opacity=".4"/>')
add(f'<rect width="{W}" height="{HORIZONTE}" filter="url(#verdin)" opacity=".16"/>')
# grietas abstractas
add('<g fill="none" stroke="#070605" stroke-width="1.4" opacity=".7">')
for _ in range(9):
    cx, cy = rnd.uniform(0, W), rnd.uniform(40, 640)
    p = [(cx, cy)]
    for _ in range(rnd.randint(4, 8)):
        cx += rnd.uniform(-38, 38)
        cy += rnd.uniform(6, 34)
        p.append((cx, cy))
    add(f'<polyline points="{pts(p)}"/>')
add('</g>')
add(f'<rect width="{W}" height="{H}" fill="url(#azul)"/>')
add(f'<rect width="{W}" height="{H}" fill="url(#resplandor)"/>')

# ---------------------------------------------------------------- 2. pentagrama de cables y curvas de precio (sin cifras)
def onda(x, base, amp, fase):
    return base + amp * math.sin(x / 260 + fase) + amp * .35 * math.sin(x / 93 + fase * 2)


add('<g fill="none" stroke="#efe6d6" stroke-width="1.3" opacity=".24">')
for i in range(5):
    linea = [(xx, onda(xx, 170 + i * 22, 26, .4)) for xx in range(-20, W + 40, 40)]
    add(f'<polyline points="{pts(catmull(linea, 4))}"/>')
add('</g>')

# curva tipo PML (ámbar): forma diaria con valle de madrugada, rampa y pico vespertino, repetida con variación
precio = []
for xx in range(0, W + 1, 12):
    dia = (xx % 480) / 480
    perfil = -math.cos(dia * 2 * math.pi) * 0.6 + math.exp(-((dia - .78) ** 2) / .006) * 1.3
    precio.append((xx, 300 - perfil * 58 + rnd.uniform(-7, 7) + onda(xx, 0, 10, 1.3)))
add(f'<polyline id="curva-pml" points="{pts(precio)}" fill="none" stroke="#ffb000" stroke-width="3" '
    'stroke-linejoin="round" filter="url(#brillo)" opacity=".9"/>')
pnd = [(xx, y + 46 + 10 * math.sin(xx / 70)) for xx, y in precio]
add(f'<polyline points="{pts(pnd)}" fill="none" stroke="#0a84ff" stroke-width="2" stroke-dasharray="10 8" '
    'opacity=".7"/>')
# notas sobre los picos de la curva: el precio se vuelve música
add('<g fill="#ffb000">')
for i in range(60, len(precio) - 1, 23):
    x0, y0 = precio[i]
    add(f'<ellipse cx="{f(x0)}" cy="{f(y0)}" rx="8" ry="5.6" transform="rotate(-22 {f(x0)} {f(y0)})"/>')
    add(f'<path d="M{f(x0 + 7)} {f(y0 - 1)}v-38" stroke="#ffb000" stroke-width="1.6"/>')
add('</g>')

# ---------------------------------------------------------------- 3. central nuclear genérica
def torre_enfriamiento(cx, base, s, luz):
    hb, hw, ht = 132 * s, 86 * s, 96 * s
    yb, yw, yt = base, base - 205 * s, base - 330 * s
    d = (f"M{f(cx - hb)} {f(yb)} C{f(cx - hb + 22 * s)} {f(yb - 120 * s)} {f(cx - hw)} {f(yw + 40 * s)} {f(cx - hw)} {f(yw)} "
         f"C{f(cx - hw)} {f(yw - 60 * s)} {f(cx - ht + 6 * s)} {f(yt + 30 * s)} {f(cx - ht)} {f(yt)} "
         f"L{f(cx + ht)} {f(yt)} C{f(cx + ht - 6 * s)} {f(yt + 30 * s)} {f(cx + hw)} {f(yw - 60 * s)} {f(cx + hw)} {f(yw)} "
         f"C{f(cx + hw)} {f(yw + 40 * s)} {f(cx + hb - 22 * s)} {f(yb - 120 * s)} {f(cx + hb)} {f(yb)} Z")
    cid = f"te{int(cx)}"
    add(f'<clipPath id="{cid}"><path d="{d}"/></clipPath>')
    add(f'<path d="{d}" fill="url(#concreto)" opacity="{luz}"/>')
    add(f'<path d="{d}" fill="none" stroke="#c9a27a" stroke-width="1" opacity=".35"/>')
    for k in range(1, 9):
        yy = yt + (yb - yt) * k / 9
        add(f'<path d="M{f(cx - ht)} {f(yy)}h{f(2 * ht)}" stroke="#1a1512" stroke-width="1" opacity=".25" '
            f'clip-path="url(#{cid})"/>')
    add(f'<ellipse cx="{f(cx)}" cy="{f(yt)}" rx="{f(ht)}" ry="{f(12 * s)}" fill="#14100d" stroke="#b08a63" stroke-width="1.2"/>')
    # vapor
    add('<g filter="url(#vapor)">')
    for k in range(9):
        r = (46 + k * 13) * s
        add(f'<circle cx="{f(cx + k * 34 * s + rnd.uniform(-12, 12))}" cy="{f(yt - 40 * s - k * 30 * s)}" '
            f'r="{f(r)}" fill="#efe4d0" opacity="{f(.42 - k * .035)}"/>')
    add('</g>')


torre_enfriamiento(1218, HORIZONTE, .78, .8)
torre_enfriamiento(1000, HORIZONTE, 1.0, .95)
# edificio de contención (domo), sala de turbinas y chimenea
add('<g>')
add(f'<rect x="1300" y="618" width="170" height="{HORIZONTE - 618}" fill="#4a423c"/>')
add('<path d="M1300 618 A85 70 0 0 1 1470 618 Z" fill="#6d625a"/>')
add('<path d="M1300 618 A85 70 0 0 1 1470 618" fill="none" stroke="#d7b28a" stroke-width="1.5" opacity=".5"/>')
for k in range(1, 6):
    add(f'<path d="M{1300 + k * 28} 618 v{HORIZONTE - 618}" stroke="#2b2521" stroke-width="1.4" opacity=".7"/>')
add(f'<rect x="1120" y="690" width="420" height="{HORIZONTE - 690}" fill="#2c2622"/>')
add('<path d="M1120 690h420" stroke="#a37f5c" stroke-width="1.2" opacity=".6"/>')
for xx in range(1134, 1530, 26):
    add(f'<rect x="{xx}" y="708" width="14" height="8" fill="#ffb000" opacity="{f(rnd.uniform(.35, .9))}"/>')
add(f'<rect x="1500" y="372" width="22" height="{HORIZONTE - 372}" fill="#3e3631"/>')
for yy in (392, 430):
    add(f'<rect x="1500" y="{yy}" width="22" height="14" fill="#8e4a2a" opacity=".85"/>')
add('</g>')

# ---------------------------------------------------------------- 4. torres de transmisión (lado izquierdo, perspectiva)
def torre(cx, base, h, opac):
    top = base - h
    wb, wt = h * .2, h * .045
    niveles = [0, .22, .42, .6, .74, .86, 1]
    def anchura(t):
        return wb + (wt - wb) * min(t / .78, 1)
    lines = []
    for i in range(len(niveles) - 1):
        t1, t2 = niveles[i], niveles[i + 1]
        y1, y2 = base - h * t1, base - h * t2
        a1, a2 = anchura(t1), anchura(t2)
        lines += [(cx - a1, y1, cx - a2, y2), (cx + a1, y1, cx + a2, y2),
                  (cx - a1, y1, cx + a2, y2), (cx + a1, y1, cx - a2, y2), (cx - a2, y2, cx + a2, y2)]
    brazos = []
    for t, wa in ((.62, .36), (.77, .3), (.9, .22)):
        y = base - h * t
        a = anchura(t)
        lines += [(cx - h * wa, y, cx + h * wa, y), (cx - h * wa, y, cx - a, y + h * .05),
                  (cx + h * wa, y, cx + a, y + h * .05)]
        brazos.append((cx - h * wa, y + h * .03))
        brazos.append((cx + h * wa, y + h * .03))
    lines.append((cx, top, cx, top - h * .05))
    d = " ".join(f"M{f(a)} {f(b)}L{f(c)} {f(e)}" for a, b, c, e in lines)
    sw = max(h / 260, .8)
    add(f'<path d="{d}" stroke="#a56a3b" stroke-width="{f(sw)}" fill="none" opacity="{opac}" stroke-linecap="round"/>')
    for bx, by in brazos:
        add(f'<path d="M{f(bx)} {f(by - h * .03)}v{f(h * .03)}" stroke="#d9c7a8" stroke-width="{f(sw * 1.6)}" opacity="{opac}"/>')
    return brazos


torres = [(150, 930, 640, .9), (500, 846, 430, .8), (735, 806, 290, .7), (880, 786, 190, .55)]
brazos = [torre(*t) for t in torres]
add('<g fill="none" stroke="#e8d9bf" stroke-width="1.1" opacity=".45">')
for i in range(len(brazos) - 1):
    for (x1, y1), (x2, y2) in zip(brazos[i], brazos[i + 1]):
        add(f'<path d="{sag(x1, y1, x2, y2, 26 - i * 6)}"/>')
for x1, y1 in brazos[0]:
    add(f'<path d="{sag(-40, y1 - 40, x1, y1, 30)}"/>')
add('</g>')

# ---------------------------------------------------------------- 5. suelo
add(f'<rect x="0" y="{HORIZONTE}" width="{W}" height="{H - HORIZONTE}" fill="url(#suelo)"/>')
add(f'<path d="M0 {HORIZONTE}H{W}" stroke="#c48a4a" stroke-width="1.2" opacity=".45"/>')
add('<g stroke="#c48a4a" stroke-width="1" opacity=".16">')
for k in range(-14, 15):
    add(f'<path d="M1100 {HORIZONTE}L{1100 + k * 260} {H}"/>')
add('</g>')
add('<g stroke="#ffb000" opacity=".1">')
for k in range(6):
    yy = HORIZONTE + 20 + k * k * 9
    add(f'<path d="M{760 - k * 40} {yy}H{1560 + k * 50}" stroke-width="{1 + k * .4}"/>')
add('</g>')

# ---------------------------------------------------------------- 6. Big Band tras cristal
def musico(x, y, s, instrumento):
    add(f'<g transform="translate({f(x)} {f(y)}) scale({s})">')
    add('<path d="M-30 64 C-30 30 -20 22 0 22 C20 22 30 30 30 64 Z" fill="#100c0a" stroke="#e0a35a" '
        'stroke-width="1.2" stroke-opacity=".45"/>')
    add('<circle cx="0" cy="4" r="15" fill="#100c0a" stroke="#e0a35a" stroke-width="1.2" stroke-opacity=".5"/>')
    if instrumento == "trompeta":
        add('<path d="M6 8 L46 -6" stroke="#d9a24e" stroke-width="3.2"/>'
            '<path d="M44 -14 L62 -20 L60 2 L44 -2 Z" fill="#e2b05f"/>')
    elif instrumento == "trombon":
        add('<path d="M6 10 L78 -2 M10 16 L80 4" stroke="#d9a24e" stroke-width="2.4"/>'
            '<path d="M18 4 L36 -14 L40 10 Z" fill="#e2b05f"/>')
    elif instrumento == "sax":
        add('<path d="M4 14 C8 30 10 44 14 52 C18 58 26 56 26 46 L28 36" stroke="#d9a24e" stroke-width="4" '
            'fill="none" stroke-linecap="round"/>')
    add('</g>')


def atril(x, y, s):
    add(f'<g transform="translate({f(x)} {f(y)}) scale({s})">')
    add('<path d="M-44 0 L44 0 L36 78 L-36 78 Z" fill="#2a1c13" stroke="#c2814a" stroke-width="1.4"/>')
    add('<path d="M-30 12 L30 12 L25 66 L-25 66 Z" fill="none" stroke="#8a5a34" stroke-width="1"/>')
    add('<circle cx="0" cy="38" r="13" fill="none" stroke="#ffb000" stroke-width="1.6" opacity=".75"/>'
        '<path d="M-3 28 L4 37 L-2 39 L4 49" fill="none" stroke="#ffb000" stroke-width="1.8" opacity=".85"/>')
    add('</g>')


add('<g filter="url(#difuso)" opacity=".92">')
# tarima trasera: trompetas y trombones
add('<rect x="820" y="702" width="560" height="16" fill="#3a271a" stroke="#b47a45" stroke-width="1"/>')
for i, inst in enumerate(["trombon", "trompeta", "trompeta", "trombon", "trompeta", "trompeta"]):
    musico(860 + i * 90, 640, .82, inst)
for i in range(6):
    atril(872 + i * 90, 676, .55)
# fila delantera: saxofones
for i in range(5):
    musico(880 + i * 104, 720, 1.0, "sax")
for i in range(5):
    atril(890 + i * 104, 772, .78)
# contrabajo y platillos a los lados
add('<path d="M1372 690 C1352 712 1356 744 1376 760 C1356 780 1362 828 1392 836 C1422 828 1428 780 1408 760 '
    'C1428 744 1432 712 1412 690 Z" fill="#5a3014" stroke="#e0a35a" stroke-width="1.2" stroke-opacity=".5"/>')
add('<path d="M1392 700 V586" stroke="#1d130c" stroke-width="6"/><path d="M1388 590 c-6 -10 0 -20 8 -16" stroke="#5a3014" stroke-width="4" fill="none"/>'
    '<path d="M1380 770 c-6 12 -6 24 0 34 M1404 770 c6 12 6 24 0 34" stroke="#1a0f08" stroke-width="2" fill="none"/>'
    '<path d="M1392 740 V836" stroke="#e0a35a" stroke-width=".8" opacity=".6"/>')
add('<ellipse cx="826" cy="700" rx="34" ry="6" fill="#c9922f" opacity=".8"/><path d="M826 700v80" stroke="#6b5440" stroke-width="2"/>')
add('</g>')
# paneles de cristal: veladuras sobre la orquesta
for x0, y0, w0, h0, rot in ((800, 560, 230, 330, -2), (990, 590, 250, 300, 1.5), (1200, 560, 210, 340, -1)):
    add(f'<g transform="rotate({rot} {x0 + w0 / 2} {y0 + h0 / 2})">'
        f'<rect x="{x0}" y="{y0}" width="{w0}" height="{h0}" fill="url(#vidrio)" stroke="#f2ead9" stroke-opacity=".28"/>'
        f'<path d="M{x0 + 18} {y0 + h0 - 20} L{x0 + w0 - 30} {y0 + 24}" stroke="#ffffff" stroke-opacity=".12" stroke-width="10"/>'
        f'<path d="M{x0} {y0}h{w0}" stroke="#ffcf7a" stroke-opacity=".45"/></g>')

# ---------------------------------------------------------------- 7. saxofón alto en primer plano
add(f'<rect width="{W}" height="{H}" fill="url(#foco)"/>')
add('<ellipse cx="1660" cy="1010" rx="210" ry="22" fill="#000" opacity=".55" filter="url(#vapor)"/>')

linea_central = [(1396, 168), (1440, 150), (1488, 162), (1520, 204), (1536, 252), (1556, 420), (1578, 600),
                 (1600, 790), (1616, 880), (1652, 948), (1710, 958), (1750, 916), (1764, 840), (1772, 760),
                 (1788, 680)]
c = catmull(linea_central, 16)
n = len(c)
# ancho: cuello delgado, cuerpo cónico, arco y campana con apertura exponencial al final
idx_cuerpo = 4 * 16
idx_arco = 7 * 16
idx_campana = 11 * 16
anchos = []
for i in range(n):
    if i < idx_cuerpo:
        w = 12 + 10 * i / idx_cuerpo
    elif i < idx_arco:
        w = 24 + 40 * (i - idx_cuerpo) / (idx_arco - idx_cuerpo)
    elif i < idx_campana:
        w = 64 + 10 * (i - idx_arco) / (idx_campana - idx_arco)
    else:
        t = (i - idx_campana) / (n - 1 - idx_campana)
        w = 74 + 22 * t + 70 * t ** 4
    anchos.append(w)
ns = normales(c)
izq = desplazada(c, ns, anchos, .5)
der = desplazada(c, ns, anchos, -.5)
contorno = izq + der[::-1]
add('<clipPath id="cuerpo-sax"><polygon points="' + pts(contorno) + '"/></clipPath>')
add(f'<polygon points="{pts(contorno)}" fill="#9a6a26"/>')
add('<g clip-path="url(#cuerpo-sax)" fill="none" stroke-linecap="round">')
add(f'<polyline points="{pts(desplazada(c, ns, anchos, -.32))}" stroke="#4d300d" stroke-width="22" opacity=".75"/>')
add(f'<polyline points="{pts(desplazada(c, ns, anchos, .12))}" stroke="#d8a24a" stroke-width="16" opacity=".6"/>')
add(f'<polyline points="{pts(desplazada(c, ns, anchos, .26))}" stroke="#f6d488" stroke-width="5" opacity=".9"/>')
add(f'<polyline points="{pts(desplazada(c, ns, anchos, .3))}" stroke="#fff4da" stroke-width="1.6" opacity=".8"/>')
add(f'<rect x="1340" y="120" width="520" height="900" filter="url(#oxido-sax)" opacity=".75"/>')
add('</g>')
add(f'<polygon points="{pts(contorno)}" fill="none" stroke="#2b1806" stroke-width="2"/>')

# boquilla de ébano y abrazadera
mx, my = c[0]
add(f'<path d="M{mx - 58} {my + 6} L{mx + 4} {my - 10} L{mx + 6} {my + 10} L{mx - 58} {my + 16} Z" fill="#141110" '
    'stroke="#5a4c40" stroke-width="1"/>')
add(f'<path d="M{mx - 20} {my - 2} l3 17 M{mx - 13} {my - 4} l3 17" stroke="#d8cbb2" stroke-width="2.2"/>')
# abrazadera del cuello y anillo del arco
for i in (idx_cuerpo - 2, idx_arco + 6, idx_campana):
    (x0, y0), (nx, ny), w = c[i], ns[i], anchos[i]
    add(f'<path d="M{f(x0 + nx * w * .56)} {f(y0 + ny * w * .56)} L{f(x0 - nx * w * .56)} {f(y0 - ny * w * .56)}" '
        'stroke="#f0c675" stroke-width="6" stroke-linecap="round"/>')
    add(f'<path d="M{f(x0 + nx * w * .56)} {f(y0 + ny * w * .56)} L{f(x0 - nx * w * .56)} {f(y0 - ny * w * .56)}" '
        'stroke="#5b3912" stroke-width="1.2"/>')

# varillas y llaves (zapatillas con nácar en las de los dedos)
varilla = desplazada(c[idx_cuerpo:idx_arco], ns[idx_cuerpo:idx_arco], anchos[idx_cuerpo:idx_arco], .62)
add(f'<polyline points="{pts(varilla)}" fill="none" stroke="#e7bf6c" stroke-width="2.4"/>')
for k in range(0, len(varilla), 9):
    x0, y0 = varilla[k]
    add(f'<circle cx="{f(x0)}" cy="{f(y0)}" r="3.2" fill="#f2d18c"/>')
for j, i in enumerate(range(idx_cuerpo + 8, idx_arco - 4, 6)):
    (x0, y0), (nx, ny), w = c[i], ns[i], anchos[i]
    kx, ky = x0 + nx * w * .18, y0 + ny * w * .18
    r = w * .34
    add(f'<circle cx="{f(kx)}" cy="{f(ky)}" r="{f(r)}" fill="url(#laton)" stroke="#3b230a" stroke-width="1.3"/>')
    if j in (1, 2, 3, 6, 7, 8):
        add(f'<circle cx="{f(kx)}" cy="{f(ky)}" r="{f(r * .55)}" fill="#efe6d4" stroke="#b89a6a" stroke-width=".8"/>'
            f'<circle cx="{f(kx - r * .15)}" cy="{f(ky - r * .18)}" r="{f(r * .16)}" fill="#ffffff" opacity=".8"/>')
# llaves graves al costado de la campana
for i in (idx_campana + 8, idx_campana + 20, idx_campana + 32):
    (x0, y0), (nx, ny), w = c[i], ns[i], anchos[i]
    kx, ky = x0 - nx * w * .38, y0 - ny * w * .38
    add(f'<ellipse cx="{f(kx)}" cy="{f(ky)}" rx="{f(w * .2)}" ry="{f(w * .14)}" fill="url(#laton)" stroke="#3b230a"/>')
# grabado en la campana
gx, gy = c[idx_campana + 30]
add(f'<path d="M{gx - 18} {gy + 26} c14 -22 34 -18 30 -2 c-4 14 -22 8 -14 -4 c8 -10 22 -6 26 8 '
    f'M{gx - 10} {gy - 8} c18 -10 30 4 22 14" fill="none" stroke="#fbe2a6" stroke-width="1.4" opacity=".65"/>')
# apertura de la campana
(ex, ey), (nx, ny), w = c[-1], ns[-1], anchos[-1]
ang = math.degrees(math.atan2(ny, nx))
add(f'<ellipse cx="{f(ex)}" cy="{f(ey)}" rx="{f(w * .5)}" ry="{f(w * .17)}" transform="rotate({f(ang)} {f(ex)} {f(ey)})" '
    'fill="url(#campana)" stroke="#f3cd7c" stroke-width="7"/>')
add(f'<ellipse cx="{f(ex)}" cy="{f(ey)}" rx="{f(w * .5)}" ry="{f(w * .17)}" transform="rotate({f(ang)} {f(ex)} {f(ey)})" '
    'fill="none" stroke="#5b3912" stroke-width="1.4"/>')

# ---------------------------------------------------------------- 8. veladura final y grano
add(f'<rect width="{W}" height="{H}" filter="url(#grano)" opacity=".22"/>')
add(f'<rect width="{W}" height="{H}" fill="none" stroke="#000" stroke-width="40" opacity=".35"/>')
add('</svg>')

# ---------------------------------------------------------------- pulsos animados (capa HTML, ver index.html)
# Mismas coordenadas que el mural: chispas que recorren el precio y los conductores. La página los pausa con
# el botón «Pausar animación» y prefers-reduced-motion los desactiva.
pulsos = [f'<polyline class="pulso pulso-precio" pathLength="100" points="{pts(precio[::2])}"/>']
for i in range(len(brazos) - 1):
    for j, ((x1, y1), (x2, y2)) in enumerate(zip(brazos[i], brazos[i + 1])):
        if j % 2 == 0:
            pulsos.append(f'<path class="pulso pulso-linea" style="--d:{j * .9 + i * 1.7:.1f}s" pathLength="100" '
                          f'd="{sag(x1, y1, x2, y2, 26 - i * 6)}"/>')
raiz = Path(__file__).resolve().parent.parent
html = raiz / "index.html"
texto = html.read_text(encoding="utf-8")
ini, fin = "<!-- pulsos:inicio -->", "<!-- pulsos:fin -->"
if ini in texto and fin in texto:
    a, resto = texto.split(ini, 1)
    _, b = resto.split(fin, 1)
    html.write_text(a + ini + "\n" + "\n".join("              " + x for x in pulsos) + "\n              " + fin + b,
                    encoding="utf-8")

destino = raiz / "assets" / "electric-jazz-mural.svg"
destino.write_text("\n".join(out), encoding="utf-8")
print(destino, destino.stat().st_size, "bytes")
