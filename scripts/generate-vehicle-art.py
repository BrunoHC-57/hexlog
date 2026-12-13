#!/usr/bin/env python3
"""Genera los retratos vectoriales ORIGINALES de tanques, aviones y trenes.

Son dibujos propios de HEXLOG (formas simples por arquetipo: tanque medio,
cazacarros, obús autopropulsado, etc.). No se basan en capturas ni renders del
juego. Los barcos usan depot-icons/naval-*.svg, que ya eran dibujos propios.

Uso:  python3 scripts/generate-vehicle-art.py
Salida: vehicle-art/<slug>.svg
"""
import os

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'vehicle-art')
LINE = '#29342f'
CUR = {}  # paleta del vehículo que se está dibujando


def paint(fill):
    """Los colores base del vehículo se pintan con degradado vertical (volumen)."""
    for k, gid in (('body', 'gb'), ('dark', 'gd')):
        if CUR and fill == CUR[k]:
            return 'url(#%s)' % gid
    return fill


def defs(P):
    def g(i, top, bot):
        return '<linearGradient id="%s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="%s"/><stop offset="1" stop-color="%s"/></linearGradient>' % (i, top, bot)
    return '<defs>%s%s</defs>' % (g('gb', P['light'], P['dark']), g('gd', P['body'], '#2f3a33'))
PAL = {
    'C': dict(body='#7d8b5a', dark='#56633f', light='#aeb98a', accent='#d2c18f', metal='#3c4640', glass='#cfe0d2'),
    'W': dict(body='#6c8296', dark='#47596a', light='#a9bccb', accent='#e4e0cf', metal='#38424a', glass='#d5e3ee'),
}


def f(n):
    return ('%.1f' % n).rstrip('0').rstrip('.')


def poly(pts, fill, sw=1.6, stroke=LINE):
    return '<path d="M%sZ" fill="%s" stroke="%s" stroke-width="%s" stroke-linejoin="round" stroke-linecap="round"/>' % (
        'L'.join('%s %s' % (f(x), f(y)) for x, y in pts), paint(fill), stroke, sw)


def rect(x, y, w, h, fill, r=1, sw=1.4, stroke=LINE):
    return '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="%s" stroke="%s" stroke-width="%s"/>' % (
        f(x), f(y), f(w), f(h), f(r), paint(fill), stroke, sw)


def circ(cx, cy, r, fill, sw=1.2, stroke=LINE):
    return '<circle cx="%s" cy="%s" r="%s" fill="%s" stroke="%s" stroke-width="%s"/>' % (f(cx), f(cy), f(r), fill, stroke, sw)


def ell(cx, cy, rx, ry, fill, sw=1.4, stroke=LINE):
    return '<ellipse cx="%s" cy="%s" rx="%s" ry="%s" fill="%s" stroke="%s" stroke-width="%s"/>' % (
        f(cx), f(cy), f(rx), f(ry), paint(fill), stroke, sw)


def line(x1, y1, x2, y2, col=LINE, sw=1.4):
    return '<path d="M%s %sL%s %s" stroke="%s" stroke-width="%s" stroke-linecap="round" fill="none"/>' % (
        f(x1), f(y1), f(x2), f(y2), col, sw)


def gun(x, y, length, th, P, ang=0, brake=True):
    """Cañón con origen en (x,y) apuntando a la derecha, girado ang grados (negativo = sube)."""
    body = rect(0, -th / 2, length, th, P['metal'], r=th / 3, sw=1.2)
    if brake:
        body += rect(length - 5, -th / 2 - 1.2, 5, th + 2.4, P['dark'], r=1, sw=1.1)
    return '<g transform="translate(%s %s) rotate(%s)">%s</g>' % (f(x), f(y), f(ang), body)


def tracks(x0, x1, y, h, n, P, tall_front=0):
    w = x1 - x0
    s = rect(x0, y, w, h, '#3a4540', r=h / 2, sw=1.6)
    s += '<rect x="%s" y="%s" width="%s" height="%s" rx="%s" fill="none" stroke="#6d786f" stroke-width="1" stroke-dasharray="1.6 1.6"/>' % (f(x0 + 1.2), f(y + 1.2), f(w - 2.4), f(h - 2.4), f(h / 2 - 1.2))
    rr = h / 2 - 2.9
    for i in range(n):
        cx = x0 + h / 2 + i * (w - h) / max(n - 1, 1)
        s += circ(cx, y + h / 2, rr, '#8a948a', sw=1)
        s += circ(cx, y + h / 2, 1.1, '#3a4540', sw=0.6, stroke='none')
    return s


def rhomb_tracks(x0, x1, ytop, ybot, P):
    """Orugas romboidales envolventes (estilo carro pesado antiguo)."""
    mid = (x0 + x1) / 2
    pts = [(x0, ybot - 2), (x0 + 12, ytop), (x1 - 12, ytop), (x1, ybot - 2), (x1 - 6, ybot), (x0 + 6, ybot)]
    s = poly(pts, '#3a4540', sw=1.7)
    s += poly([(x0 + 10, ybot - 6), (x0 + 18, ytop + 5), (x1 - 18, ytop + 5), (x1 - 10, ybot - 6)], P['body'], sw=1.0)
    for i in range(6):
        cx = x0 + 12 + i * (x1 - x0 - 24) / 5
        s += circ(cx, ybot - 4, 2.4, '#8a948a', sw=0.9)
    return s


def title(t, body, P=None, ground=True, h=72):
    shadow = '<ellipse cx="64" cy="65" rx="54" ry="3" fill="#000" opacity=".28"/>' if ground else ''
    return ('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 %d" role="img"><title>%s</title>%s%s%s</svg>\n' % (h, t, defs(P or CUR), shadow, body))


def shade(pts_top, P):
    """Franja clara a lo largo del borde superior para dar volumen."""
    return '<path d="M%s" fill="none" stroke="%s" stroke-width="1.1" stroke-linecap="round" stroke-linejoin="round" opacity=".75"/>' % (
        'L'.join('%s %s' % (f(x), f(y)) for x, y in pts_top), P['light'])


def torpedo(x, cy, length, th, P, fins=True):
    """Torpedo de perfil cenital: cuerpo, ojiva dorada, bandas, aletas y hélice."""
    n = th * 0.9
    s = '<path d="M%s %sL%s %sQ%s %s %s %sL%s %sL%s %sZ" fill="#8d988f" stroke="%s" stroke-width="1.2" stroke-linejoin="round"/>' % (
        f(x), f(cy - th / 2), f(x + length - n), f(cy - th / 2), f(x + length + 1), f(cy), f(x + length - n), f(cy + th / 2),
        f(x), f(cy + th / 2), f(x), f(cy - th / 2), LINE)
    s += '<path d="M%s %sQ%s %s %s %sL%s %sQ%s %s %s %sZ" fill="#c9a24a" stroke="%s" stroke-width="1" stroke-linejoin="round"/>' % (
        f(x + length - n), f(cy - th / 2), f(x + length + 1), f(cy), f(x + length - n), f(cy + th / 2),
        f(x + length - n), f(cy + th / 2), f(x + length - n - 2), f(cy), f(x + length - n), f(cy - th / 2), LINE)
    s += line(x + length * 0.38, cy - th / 2 + .4, x + length * 0.38, cy + th / 2 - .4, '#3c4640', 1.1)
    s += line(x + length * 0.5, cy - th / 2 + .4, x + length * 0.5, cy + th / 2 - .4, '#3c4640', 1.1)
    if fins:
        s += poly([(x + 1, cy - th / 2), (x - 3, cy - th / 2 - 3.2), (x + 5, cy - th / 2)], '#6a746c', sw=1)
        s += poly([(x + 1, cy + th / 2), (x - 3, cy + th / 2 + 3.2), (x + 5, cy + th / 2)], '#6a746c', sw=1)
        s += ell(x - 1.6, cy, 1.1, th / 2 + 1.2, '#dfe4d6', sw=.8)
    return s


def torpedo_badge(P):
    """Pictograma de torpedo en la esquina, para reconocer de un vistazo los torpederos."""
    return rect(3, 59, 40, 11, '#1a211c', r=3, sw=1) + torpedo(8, 64.5, 30, 4.6, P)


# ---------------------------------------------------------------- TANQUES
def tank_medium(P):  # Lance
    s = tracks(12, 114, 47, 15, 7, P)
    hull = [(14, 49), (20, 38), (96, 38), (114, 50)]
    s += poly(hull, P['body']) + shade([(22, 40), (95, 40)], P)
    s += rect(30, 41, 40, 4, P['dark'], r=1, sw=0.9)
    s += ell(60, 31, 20, 9, P['body']) + shade([(46, 27), (72, 24)], P)
    s += gun(78, 30, 40, 3.8, P) + circ(54, 26, 3.4, P['dark'], sw=1.1)
    s += rect(66, 24, 5, 3, P['metal'], r=1, sw=0.9)
    return s


def tank_destroyer(P):  # Hasta: cazacarros sin torreta
    s = tracks(12, 112, 48, 14, 7, P)
    s += poly([(14, 50), (18, 40), (30, 34), (86, 34), (100, 40), (112, 50)], P['body'])
    s += poly([(34, 34), (40, 22), (82, 22), (88, 34)], P['body']) + shade([(40, 24), (82, 24)], P)
    s += rect(44, 26, 14, 4, P['glass'], r=1.5, sw=0.9)
    s += gun(86, 28, 38, 4.2, P) + rect(80, 25, 8, 7, P['dark'], r=1.5, sw=1.1)
    s += circ(68, 22, 3.2, P['dark'], sw=1)
    return s


def tank_howitzer(P):  # Sarissa: obús autopropulsado, compartimento abierto
    s = tracks(14, 112, 49, 14, 7, P)
    s += poly([(16, 51), (20, 40), (96, 40), (110, 51)], P['body']) + shade([(22, 42), (95, 42)], P)
    s += poly([(26, 40), (28, 22), (64, 22), (68, 40)], P['dark'], sw=1.5)
    s += poly([(30, 38), (32, 25), (60, 25), (63, 38)], P['light'], sw=0.8, stroke=P['dark'])
    s += gun(58, 34, 56, 4.6, P, ang=-24) + circ(58, 34, 5, P['metal'], sw=1.3)
    s += rect(70, 40, 18, 5, P['accent'], r=1, sw=1)
    return s


def tank_rocket(P):  # Lampades / Veilcleave: batería de cohetes
    s = tracks(14, 112, 49, 14, 7, P)
    s += poly([(16, 51), (20, 40), (98, 40), (112, 51)], P['body']) + shade([(22, 42), (97, 42)], P)
    s += ell(48, 34, 17, 7, P['body'])
    b = rect(30, 8, 40, 18, P['metal'], r=2, sw=1.6)
    for i in range(4):
        for j in range(2):
            b += circ(37 + i * 9.4, 13 + j * 8, 3.3, '#171d1a', sw=0.9, stroke=P['light'])
    s += '<g transform="rotate(-8 50 18)">%s</g>' % b
    s += rect(66, 29, 8, 5, P['dark'], r=1.5, sw=1)
    return s


def tank_super(P):  # Ares: supertanque cuadrado y ancho
    s = tracks(8, 118, 46, 17, 8, P)
    s += poly([(10, 48), (14, 33), (108, 33), (118, 48)], P['body']) + shade([(16, 35), (106, 35)], P)
    s += rect(24, 36, 54, 5, P['dark'], r=1, sw=0.9)
    s += poly([(34, 33), (38, 14), (78, 14), (86, 33)], P['body']) + shade([(40, 16), (76, 16)], P)
    s += rect(46, 19, 14, 4, P['glass'], r=1.5, sw=0.9)
    s += gun(86, 24, 36, 5.6, P) + circ(66, 14, 3.4, P['dark'], sw=1)
    s += rect(50, 8, 8, 6, P['metal'], r=1, sw=0.9)
    return s


def tank_twin(P):  # Predator: casco largo con dos torretas
    s = rhomb_tracks(8, 120, 36, 63, P)
    s += poly([(24, 38), (30, 28), (98, 28), (104, 38)], P['body']) + shade([(32, 30), (96, 30)], P)
    for cx in (44, 82):
        s += ell(cx, 25, 13, 8, P['body']) + shade([(cx - 8, 21), (cx + 5, 19)], P)
        s += gun(cx + 10, 24, 30, 3.4, P) + circ(cx - 3, 22, 2.6, P['dark'], sw=1)
    return s


def tank_juggernaut(P):  # Juggernaut: pesado defensivo, cúpula baja y ancha
    s = tracks(10, 116, 48, 15, 7, P)
    s += poly([(12, 50), (14, 38), (28, 32), (96, 32), (112, 42), (116, 50)], P['body']) + shade([(30, 34), (95, 34)], P)
    s += ell(58, 28, 26, 11, P['body']) + shade([(36, 23), (66, 18)], P)
    s += gun(82, 27, 34, 4.4, P) + gun(80, 33, 28, 2.4, P, brake=False)
    s += circ(50, 22, 4, P['dark'], sw=1.1)
    return s


def tank_flood(P):  # Flood: carro romboidal con torreta
    s = rhomb_tracks(10, 118, 30, 63, P)
    s += poly([(30, 31), (36, 22), (92, 22), (98, 31)], P['body']) + shade([(37, 24), (90, 24)], P)
    s += ell(62, 18, 16, 8.5, P['body']) + shade([(50, 14), (66, 12)], P)
    s += gun(76, 18, 36, 3.8, P) + circ(56, 15, 3, P['dark'], sw=1)
    return s


def tank_rhomb_arty(P):  # Stain: obús sobre casco romboidal, abierto
    s = rhomb_tracks(10, 118, 34, 63, P)
    s += poly([(30, 36), (34, 28), (96, 28), (100, 36)], P['body'])
    s += poly([(34, 28), (36, 12), (66, 12), (70, 28)], P['dark'], sw=1.5)
    s += poly([(38, 26), (39, 15), (62, 15), (65, 26)], P['light'], sw=0.8, stroke=P['dark'])
    s += gun(60, 24, 52, 4.4, P, ang=-26) + circ(60, 24, 4.5, P['metal'], sw=1.3)
    return s


def tank_aa_rhomb(P):  # Veilcleave: romboidal con cohetes y torreta menor
    s = rhomb_tracks(10, 118, 36, 63, P)
    s += poly([(30, 38), (36, 30), (92, 30), (98, 38)], P['body']) + shade([(37, 32), (90, 32)], P)
    s += ell(80, 25, 12, 6.5, P['body']) + gun(88, 25, 26, 3, P)
    b = rect(26, 8, 38, 17, P['metal'], r=2, sw=1.6)
    for i in range(4):
        for j in range(2):
            b += circ(33 + i * 9, 13 + j * 7.5, 3.1, '#171d1a', sw=0.9, stroke=P['light'])
    s += '<g transform="rotate(-6 45 16)">%s</g>' % b + rect(40, 24, 10, 6, P['dark'], r=1.5, sw=1)
    return s


# ---------------------------------------------------------------- TRENES
def wheels_rail(xs, y, P):
    s = ''
    for x in xs:
        s += rect(x - 11, y - 4, 22, 8, P['metal'], r=3, sw=1.3)
        s += circ(x - 6, y + 3, 3, '#8a948a', sw=1) + circ(x + 6, y + 3, 3, '#8a948a', sw=1)
    return s


def rail_base(P):
    return rect(4, 52, 120, 5, P['metal'], r=1.5, sw=1.4) + line(0, 66, 128, 66, '#54605a', 2) + line(0, 66, 128, 66, LINE, .6)


def rail_hospital(P):  # Bloodtender
    s = rail_base(P) + wheels_rail([26, 100], 59, P)
    s += poly([(10, 52), (10, 20), (14, 16), (114, 16), (118, 20), (118, 52)], '#d9d9cf')
    s += rect(14, 20, 100, 6, P['dark'], r=1, sw=0.9) + rect(14, 44, 100, 5, P['dark'], r=1, sw=0.9)
    for i in range(6):
        s += rect(20 + i * 15, 28, 9, 11, P['glass'], r=1.5, sw=1)
    s += rect(56, 28, 16, 16, '#d9d9cf', r=2, sw=0)  # hueco para la cruz
    s += '<path d="M62 29h4v5h5v4h-5v5h-4v-5h-5v-4h5Z" fill="#b8423a" stroke="%s" stroke-width="1"/>' % LINE
    return s


def rail_armored(P):  # Steelbreaker: vagón blindado con una torreta
    s = rail_base(P) + wheels_rail([26, 100], 59, P)
    s += poly([(10, 52), (14, 24), (22, 18), (106, 18), (114, 24), (118, 52)], P['body']) + shade([(24, 20), (104, 20)], P)
    s += rect(20, 30, 14, 6, P['dark'], r=1, sw=0.9) + rect(94, 30, 14, 6, P['dark'], r=1, sw=0.9)
    s += poly([(44, 18), (48, 8), (80, 8), (84, 18)], P['body']) + shade([(50, 10), (78, 10)], P)
    s += gun(82, 13, 28, 3.6, P) + rect(40, 36, 36, 10, P['dark'], r=1.5, sw=1) + line(58, 36, 58, 46, LINE, 1)
    return s


def rail_artillery(P):  # Tempest: cañón ferroviario de largo alcance
    s = rail_base(P) + wheels_rail([22, 62, 104], 59, P)
    s += poly([(14, 52), (18, 36), (70, 36), (74, 52)], P['body']) + shade([(20, 38), (68, 38)], P)
    s += poly([(24, 36), (28, 20), (58, 20), (62, 36)], P['dark'], sw=1.5)
    s += gun(48, 30, 76, 6, P, ang=-14) + circ(48, 30, 6, P['metal'], sw=1.4)
    s += rect(80, 46, 36, 5, P['accent'], r=1, sw=1)
    return s


def rail_twin(P):  # Warsmith: vagón blindado con dos torretas
    s = rail_base(P) + wheels_rail([26, 100], 59, P)
    s += poly([(8, 52), (12, 28), (20, 22), (108, 22), (116, 28), (120, 52)], P['body']) + shade([(22, 24), (106, 24)], P)
    for cx in (38, 90):
        s += poly([(cx - 14, 22), (cx - 10, 11), (cx + 10, 11), (cx + 14, 22)], P['body']) + shade([(cx - 9, 13), (cx + 9, 13)], P)
        s += gun(cx + 10, 16, 22, 3.2, P)
    s += rect(52, 30, 24, 14, P['dark'], r=1.5, sw=1) + line(64, 30, 64, 44, LINE, 1)
    return s


# ---------------------------------------------------------------- AVIONES (vista cenital, morro a la derecha)
def prop(x, cy, span, P):
    return ('<rect x="%s" y="%s" width="3.4" height="%s" rx="1.7" fill="#dfe4d6" fill-opacity=".7" stroke="%s" stroke-width=".9"/>' % (f(x - 1.7), f(cy - span / 2), f(span), LINE)) + circ(x + 1, cy, 2.4, P['accent'], sw=1)


def roundel(x, y, P, W):
    if W:
        return circ(x, y, 4.4, '#ecebe3', sw=0.8) + circ(x, y, 2.4, '#4a6f9a', sw=0)
    return rect(x - 5, y - 1.2, 10, 2.4, '#ecebe3', r=0.5, sw=0) + rect(x - 5, y - 4.6, 10, 2, '#ecebe3', r=0.5, sw=0)


def wing(xr, chord, tip_x, tip_chord, span, P, cy=36):
    top = poly([(xr, cy), (xr + chord, cy), (tip_x + tip_chord, cy - span), (tip_x, cy - span)], P['body'])
    bot = poly([(xr, cy), (xr + chord, cy), (tip_x + tip_chord, cy + span), (tip_x, cy + span)], P['body'])
    return top + bot


def fuselage(x0, x1, ry, P, cy=36, tail=True):
    pts = [(x0, cy - 1.5), (x0 + 14, cy - ry + 1), ((x0 + x1) / 2, cy - ry), (x1 - 8, cy - ry + 1.2), (x1, cy - 2.2), (x1, cy + 2.2),
           (x1 - 8, cy + ry - 1.2), ((x0 + x1) / 2, cy + ry), (x0 + 14, cy + ry - 1), (x0, cy + 1.5)]
    return poly(pts, P['body']) + line(x0 + 16, cy, x1 - 6, cy, P['light'], 1.1)


def plane_single(P, W, fuse_ry=5.5, span=29, biplane=False):  # caza monomotor
    s = poly([(6, 24), (26, 30), (26, 42), (6, 48)], P['dark'])  # estabilizador
    s += wing(48, 36, 56, 22, span, P)
    if biplane:
        s += wing(50, 22, 56, 10, span - 3, P) if False else ''
    s += fuselage(8, 112, fuse_ry, P)
    s += ell(82, 36, 6.5, 3.4, P['glass'], sw=1.1)
    s += roundel(66, 18, P, W) + roundel(66, 54, P, W)
    s += prop(114, 36, 25, P)
    return s


def plane_twinboom(P, W, bomb=None, pods=False, span=31):  # bimotor de doble botalón
    s = poly([(8, 16), (22, 16), (22, 56), (8, 56)], P['dark'])  # plano de cola entre botalones
    s += wing(44, 38, 52, 22, span, P)
    for cy in (21, 51):
        s += rect(12, cy - 2.2, 76, 4.4, P['body'], r=2, sw=1.3)
        s += ell(78, cy, 18, 5, P['body']) + line(64, cy, 94, cy, P['light'], 1)
        s += prop(97, cy, 15, P)
    s += ell(92, 36, 14, 6, P['body']) + ell(98, 36, 5, 3, P['glass'], sw=1)
    if bomb == 'torp':
        s += torpedo(70, 36, 42, 5.4, P) + torpedo_badge(P)
    if bomb == 'bombs':
        for dy in (-8, 8):
            s += ell(70, 36 + dy, 5, 2.4, P['metal'], sw=1)
    if pods:
        for cy in (11, 61):
            s += rect(68, cy - 2, 20, 4, P['metal'], r=2, sw=1)
    s += roundel(62, 12, P, W) + roundel(62, 60, P, W)
    return s


def plane_bomber(P, W, four=False):  # bimotor/cuatrimotor
    s = poly([(4, 20), (24, 27), (24, 45), (4, 52)], P['dark'])
    s += wing(42, 36, 50, 20, 34, P)
    cys = (13, 25, 47, 59) if four else (19, 53)
    for cy in cys:
        s += ell(56, cy, 15, 4.4, P['body']) + line(46, cy, 68, cy, P['light'], 1) + prop(72, cy, 13, P)
    s += fuselage(6, 106, 6.8, P)
    s += ell(90, 36, 6, 3.6, P['glass'], sw=1.1) + circ(40, 36, 3, P['dark'], sw=1)
    s += roundel(62, 8 if not four else 4, P, W) if False else ''
    return s


def plane_seaplane(P, W):  # hidroavión biplano
    s = poly([(8, 24), (26, 30), (26, 42), (8, 48)], P['dark'])
    for cy in (22, 50):
        s += rect(34, cy - 2.4, 62, 4.8, '#3a4a58', r=2, sw=1.2)  # flotadores
    s += wing(66, 24, 70, 14, 31, P) if False else ''
    s += poly([(54, 36), (80, 36), (76, 6), (56, 6)], P['dark']) + poly([(54, 36), (80, 36), (76, 66), (56, 66)], P['dark'])  # ala inferior
    s += poly([(50, 36), (78, 36), (74, 5), (54, 5)], P['body']) + poly([(50, 36), (78, 36), (74, 67), (54, 67)], P['body'])
    s += fuselage(8, 108, 5.5, P) + ell(80, 36, 6, 3.2, P['glass'], sw=1.1)
    for cy in (22, 50):
        s += line(60, cy, 70, cy, LINE, 1.2)
    s += roundel(62, 14, P, W) + roundel(62, 58, P, W) + prop(110, 36, 24, P)
    return s


TANKS = {
    'tank-lance': ('C', 'Lance (carro medio)', tank_medium),
    'tank-hasta': ('C', 'Hasta (cazacarros)', tank_destroyer),
    'tank-sarissa': ('C', 'Sarissa (obús autopropulsado)', tank_howitzer),
    'tank-lampades': ('C', 'Lampades (cohetes)', tank_rocket),
    'tank-ares': ('C', 'Ares (supercarro)', tank_super),
    'tank-predator': ('W', 'Predator (supercarro)', tank_twin),
    'tank-juggernaut': ('W', 'Juggernaut (carro pesado defensivo)', tank_juggernaut),
    'tank-flood': ('W', 'Flood (carro romboidal)', tank_flood),
    'tank-stain': ('W', 'Stain (obús romboidal)', tank_rhomb_arty),
    'tank-veilcleave': ('W', 'Veilcleave (cohetes romboidal)', tank_aa_rhomb),
    'rail-bloodtender': ('W', 'Bloodtender (tren hospital)', rail_hospital),
    'rail-steelbreaker': ('C', 'Steelbreaker (vagón blindado)', rail_armored),
    'rail-tempest': ('C', 'Tempest (cañón ferroviario)', rail_artillery),
    'rail-warsmith': ('W', 'Warsmith (vagón blindado doble)', rail_twin),
    'air-blind-silver': ('C', 'Blind Silver (caza)', lambda P: plane_single(P, False)),
    'air-harbinger': ('W', 'Harbinger (caza)', lambda P: plane_single(P, True, fuse_ry=6, span=31)),
    'air-harpy': ('C', 'Harpy (caza bimotor)', lambda P: plane_twinboom(P, False)),
    'air-myrmidon': ('C', 'Myrmidon (bombardero en picado)', lambda P: plane_twinboom(P, False, bomb='bombs')),
    'air-siren': ('C', 'Siren (torpedero)', lambda P: plane_twinboom(P, False, bomb='torp')),
    'air-tzykalia': ('C', 'Tzykalia (bombardero)', lambda P: plane_bomber(P, False)),
    'air-pegasus': ('C', 'Pegasus (paracaidistas)', lambda P: plane_twinboom(P, False, span=33)),
    'air-man-o-war': ('W', 'Man-o-War (torpedero)', lambda P: plane_bomber(P, True) + torpedo(52, 36, 44, 5.4, P) + torpedo_badge(P)),
    'air-zealot': ('W', 'Zealot (paracaidistas)', lambda P: plane_bomber(P, True)),
    'air-white-raven': ('W', 'White Raven (hidroavión)', lambda P: plane_seaplane(P, True)),
    'air-welkinrive': ('W', 'Welkinrive (bombardero pesado)', lambda P: plane_bomber(P, True, four=True)),
    'air-wyvern': ('W', 'Wyvern (cohetes)', lambda P: plane_twinboom(P, True, pods=True)),
}


def main():
    os.makedirs(OUT, exist_ok=True)
    for slug, (fac, name, fn) in TANKS.items():
        CUR.clear()
        CUR.update(PAL[fac])
        body = fn(PAL[fac])
        with open(os.path.join(OUT, slug + '.svg'), 'w', encoding='utf-8') as fh:
            fh.write(title(name, body, PAL[fac], ground=not slug.startswith('air-')))
    print(len(TANKS), 'SVG generados en', os.path.normpath(OUT))


if __name__ == '__main__':
    main()
