"""python3 villa.py -> villa/*.png: the noble villa (#175), two looks,
the ten days of building, winter snow, lit windows and the badge emblem.
Copies the finished pictures into assets/ and merges the sizes into
buildings.json, so CITY_ART in src/city-art.js can be checked against it."""
import json, os, shutil
import numpy as np
from PIL import Image
import buildings
from buildings import *
from grand import lights, snowcap

DEST = 'villa'
META = {}

def save(name, fn):
    s.a[:] = -1; c.objs.clear(); fn()
    for _, f in sorted(c.objs, key=lambda q: q[0]): f()
    ys, xs = np.where(s.a >= 0); y0, x0 = ys.min(), xs.min()
    b = s.a[y0:ys.max() + 1, x0:xs.max() + 1]
    write_png(f'{DEST}/{name}.png', b)
    ax, ay = s.P(X0 + 2, Y0 + 2)
    META[name] = dict(tiles=[2, 2], size=[b.shape[1], b.shape[0]], anchor=[int(ax - x0), int(ay - y0)])
    return b

def write_png(path, a):
    m = a >= 0; im = np.zeros(a.shape + (4,), np.uint8)
    im[m, :3] = RGB[a[m]]; im[m, 3] = 255
    Image.fromarray(im).save(path)

def read_png(path):
    im = np.array(Image.open(path).convert('RGBA')); a = np.full(im.shape[:2], -1)
    for i, q in enumerate(RGB): a[(im[..., :3] == q).all(-1) & (im[..., 3] > 0)] = i
    return a

# ------------------------------------------------ the garden court
def court(earth=False):
    @part(-2)
    def f(o):
        def top(u, v):
            U, V = np.floor(u * 46), np.floor(v * 46)
            if earth:
                r = np.where(hsh(U // 3, V // 3, 5) > .5, IX['E3'], IX['E2'])
                r[hsh(U, V, 6) > .93] = IX['E1']
                return r
            r = np.where(hsh(U // 2, V // 2, 5) > .45, IX['G3'], IX['G2'])
            # Paved walks crossing at the pool, stone edging round the plot.
            walk = (np.abs(u - .5) < .07) | (np.abs(v - .62) < .07)
            r[walk] = np.where((U[walk] + V[walk]) % 4 == 0, IX['S2'], IX['S3'])
            edge = (u < .035) | (u > .965) | (v < .035) | (v > .965)
            r[edge] = IX['S3']
            # Flower beds along the walks.
            bed = ((np.abs(u - .5) > .09) & (np.abs(u - .5) < .15) & (v > .55)) | \
                  ((np.abs(v - .62) > .09) & (np.abs(v - .62) < .15) & (u > .55))
            r[bed & (hsh(U, V, 7) > .55)] = IX['R']
            r[bed & (hsh(U, V, 8) > .8)] = IX['Y1']
            r[bed & (hsh(U, V, 9) > .6) & (hsh(U, V, 7) <= .55)] = IX['G1']
            return r
        box(o, X0 + .03, Y0 + .03, 0, 1.94, 1.94, 2, 'S2', 'S1', top)

def main_house(x, seed=3, band='R'):
    y, w, d, h = Y0 + .07, 1.12, .92, 29
    @part(1)
    def f(o):
        L = int(w * 24); mar = ('S4', 'S3', 'S2')
        def lvl(fn, lit):
            def g(u, v):
                r = fn(u, v).copy(); V = np.floor(v * h)
                r[(V == 15) | (V == 16)] = IX[band if lit else 'T0']
                r[V == 17] = IX['Y1' if lit else 'Y0']
                return r
            return g
        box(o, x, y, 3, w, d, h,
            lvl(plaster(L, h, True, (8, 5, 10), [(3, 20, 3, 6), (17, 20, 3, 6)], seed=seed, st=mar), 1),
            lvl(plaster(int(d * 24), h, False, None, [(4, 20, 3, 6), (13, 20, 3, 6), (4, 6, 3, 6), (13, 6, 3, 6)], seed=seed + 1, st=mar), 0), 'S3')
        box(o, x - .02, y - .02, 0, w + .06, d + .06, 3, 'S3', 'S1', None)
        gable(o, x, y, h + 3, w, d, 11, 'y', seed=seed + 6, endL='S4')
        # Portico: four columns and a red pediment on the garden side.
        for i in range(4):
            column(o, x + .1 + i * (w - .2) / 3, y + d + .04, 2, 15)
        box(o, x + .02, y + d - .02, 17, w - .04, .14, 2, 'S4', 'S2', 'S4')
        o.face((x + .18, y + d + .1, h + 3.5), (w - .36, 0, 0), (0, 0, 6), band,
               tri=lambda u, v: v <= 1 - abs(2 * u - 1))
        for q, z in ((x, h + 3), (x + w / 2, h + 14), (x + w, h + 3)):
            a, b = o.P(q, y + d + .05, z); o.rect(a - 1, b - 3, 3, 3, 'Y1'); o.rect(a + 1, b - 3, 1, 3, 'Y0')

def wing(x, seed=11, depth=1.18):
    y, w, d, h = Y0 + .07, .65, depth, 17
    @part(3)
    def f(o):
        box(o, x, y, 0, w, d, h,
            plaster(int(w * 24), h, True, (6, 5, 9), [(3, 11, 3, 5)], seed=seed, st=('P3', 'P2', 'P1')),
            plaster(int(d * 24), h, False, None, [(5, 11, 3, 5), (15, 11, 3, 5), (20, 5, 3, 5)], seed=seed + 1, st=('P3', 'P2', 'P1')), 'P1')
        hip(o, x, y, h, w, d, 7, seed=seed + 2)

def colonnade(x, y, length, along_x=True):
    """The red-tiled corridor along the court: columns, a slab, tiles."""
    @part(7)
    def f(o):
        n = max(3, int(length / .24))
        for i in range(n + 1):
            t = length * i / n
            column(o, x + (t if along_x else 0), y + (0 if along_x else t), 2, 13)
        w, d = (length + .16, .3) if along_x else (.3, length + .16)
        def roof(u, v):
            U = np.floor((u if along_x else v) * length * 24)
            return np.where(U % 4 == 0, IX['T1'], np.where(U % 4 == 2, IX['T3'], IX['T2']))
        box(o, x - .08, y - .08, 15, w, d, 2, 'T2', 'T1', roof)

def pool(x, y, dug=False, w=.8, d=.56):
    @part(8)
    def f(o):
        box(o, x, y, 0, w, d, 4, 'S3', 'S1', 'S4')
        def water(u, v):
            if dug:
                return np.where(hsh(np.floor(u * 22), np.floor(v * 16), 4) > .5, IX['E1'], IX['E0'])
            U, V = np.floor(u * 22), np.floor(v * 16)
            r = np.where(hsh(U, V, 4) > .45, IX['W2'], IX['W1'])
            r[hsh(U, V, 5) > .88] = IX['W3']
            return r
        box(o, x + .09, y + .09, 3, w - .18, d - .18, 1, 'S2', 'S1', water)
        if not dug:
            # A little fountain in the middle, water falling in pixels.
            cx, cy = x + w / 2, y + d / 2
            column(o, cx, cy, 4, 8)
            a, b = o.P(cx, cy, 13)
            o.rect(a - 3, b - 2, 7, 2, 'S3'); o.rect(a - 3, b, 1, 3, 'W3')
            o.rect(a + 2, b, 1, 3, 'W3'); o.px(a, b - 4, 'W3'); o.px(a - 1, b - 3, 'W2'); o.px(a + 1, b - 3, 'W2')

def topiary(x, y, kind='cone', seed=2):
    if kind == 'cone':
        tree(x, y, r=4.5, h=17, seed=seed, kind='cypress')
    else:
        @part(x + y)
        def f(o):
            a, b = o.P(x, y)
            o.rect(a - 1, b - 6, 2, 6, 'E1'); o.rect(a, b - 6, 1, 6, 'E0')
        shrub(x, y - .18, r=6, seed=seed)

def villa_a():
    court()
    main_house(X0 + .07, seed=3, band='R')
    wing(X0 + 1.28)
    colonnade(X0 + .2, Y0 + 1.14, .66, along_x=False)
    pool(X0 + .66, Y0 + 1.2)
    topiary(X0 + .52, Y0 + 1.86, 'cone', 2)
    topiary(X0 + 1.78, Y0 + 1.56, 'cone', 5)
    topiary(X0 + 1.72, Y0 + .98, 'ball', 7)
    add(9, lambda: jar(X0 + 1.5, Y0 + 1.88))

def villa_b():
    court()
    main_house(X0 + .81, seed=21, band='V')
    wing(X0 + .07, seed=31, depth=.92)
    colonnade(X0 + 1.78, Y0 + 1.02, .8, along_x=False)
    pool(X0 + .3, Y0 + 1.24)
    topiary(X0 + .24, Y0 + 1.86, 'ball', 9)
    topiary(X0 + .98, Y0 + 1.88, 'ball', 6)
    add(9, lambda: jar(X0 + .62, Y0 + 1.9))

# ------------------------------------------------ ten days of building
def fence(x1, y1, x2, y2):
    @part(10)
    def f(o):
        steps = int(max(abs(x2 - x1), abs(y2 - y1)) / .22)
        for i in range(steps + 1):
            t = i / steps
            a, b = o.P(x1 + (x2 - x1) * t, y1 + (y2 - y1) * t)
            o.rect(a - 1, b - 10, 2, 10, 'E2'); o.rect(a, b - 10, 1, 10, 'E0')
        for z in (4, 8):
            o.face((x1, y1, z), (x2 - x1, y2 - y1, 0), (0, 0, 1.6), 'E1' if x2 > x1 else 'E0')

def villa_site():
    court(earth=True)
    main_house(X0 + .07, seed=3, band='R')
    # The wing half up: low walls, scaffold poles, tiles begun.
    @part(3)
    def f(o):
        x, y, w, d = X0 + 1.28, Y0 + .07, .65, 1.18
        box(o, x, y, 0, w, d, 9,
            plaster(int(w * 24), 9, True, (6, 5, 8), [], seed=11, st=('P3', 'P2', 'P1')),
            plaster(int(d * 24), 9, False, None, [(15, 4, 3, 4)], seed=12, st=('P3', 'P2', 'P1')), 'S3')
        for px, py in ((x - .06, y + d + .06), (x + w + .06, y + d + .06), (x + w + .06, y + .4)):
            a, b = o.P(px, py); o.rect(a - 1, b - 24, 2, 24, 'E2'); o.rect(a, b - 24, 1, 24, 'E0')
        o.face((x - .06, y + d + .06, 20), (w + .12, 0, 0), (0, 0, 2), 'E2')
        o.face((x + w + .06, y + d + .06, 20), (0, -.85, 0), (0, 0, 2), 'E1')
        # Tiles stacked ready, and a few already laid on the near slope.
        o.face((x - .04, y + d + .04, 13), (w + .08, 0, 0), (0, -.3, 5), tiles(18, 8, True, 4),
               tri=lambda u, v: u < .55)
    # Colonnade columns standing, no roof yet.
    @part(7)
    def g(o):
        for i in range(5):
            column(o, X0 + .14 + i * .24, Y0 + 1.78, 2, 13)
    pool(X0 + .72, Y0 + 1.14, dug=True)
    fence(X0 + .05, Y0 + 1.95, X0 + 1.95, Y0 + 1.95)
    fence(X0 + 1.95, Y0 + 1.95, X0 + 1.95, Y0 + .6)
    fence(X0 + .05, Y0 + 1.95, X0 + .05, Y0 + 1.1)
    person(X0 + .55, Y0 + 1.55, 'E2', 'E0', carry='basket')
    person(X0 + 1.45, Y0 + 1.62, 'W1', 'W0')
    person(X0 + 1.7, Y0 + 1.05, 'T3', 'T1', carry='amph')
    add(9, lambda: (crate(X0 + .3, Y0 + 1.2), crate(X0 + .3, Y0 + 1.2, 5), sack(X0 + 1.15, Y0 + 1.88)))

EMBLEM = [
    "................",
    "....TTTTTTTT....",
    "...TTTTTTTTTT...",
    "...PPPPPPPPPP...",
    "...PKKPPPPKKP...",
    "...PPPPPPPPPP...",
    "..PPPPPPPPPPPP..",
    "..GGGGWWWWGGGG..",
    ".GGGGGWWWWGGGGG.",
    ".GRGGWWWWGGYGG..",
    "..GGGGGGGGGGGG..",
    "................",
    "................",
    "................",
    "................",
    "................",
]
EKEY = dict(T='T2', P='P3', K='K', G='G3', W='W2', R='R', Y='Y1')

def winter_of(a):
    b = snowcap(a, {IX[q] for q in ('T0', 'T1', 'T2', 'T3', 'T4')})
    yy, xx = np.mgrid[0:a.shape[0], 0:a.shape[1]]
    for green, snow in (('G4', 'S4'), ('G3', 'S4'), ('G2', 'S3'), ('G1', 'S3'), ('G0', 'S2')):
        m = b == IX[green]
        b[m] = np.where(hsh(xx // 2, yy // 2, 3)[m] > .35, IX[snow], IX['S2'])
    b[b == IX['W2']] = IX['W3']; b[b == IX['W1']] = IX['W2']
    return b

if __name__ == '__main__':
    os.makedirs(DEST, exist_ok=True)
    made = {}
    for name, fn in (('villa', villa_a), ('villa-b', villa_b), ('villa-site', villa_site)):
        made[name] = save(name, fn)
        shutil.copy(f'{DEST}/{name}.png', f'../../../assets/buildings/{name}.png')
        write_png(f'{DEST}/{name}-winter.png', winter_of(made[name]))
        shutil.copy(f'{DEST}/{name}-winter.png', f'../../../assets/winter/{name}-winter.png')
        write_png(f'{DEST}/lit-{name}.png', lights(f'{DEST}/{name}.png', .85 if name == 'villa-site' else .45))
        shutil.copy(f'{DEST}/lit-{name}.png', f'../../../assets/sky/lit-{name}.png')
    a = np.full((16, 16), -1)
    for j, row in enumerate(EMBLEM):
        for i, ch in enumerate(row):
            if ch != '.': a[j, i] = IX[EKEY[ch]]
    q = C(16, 16, 0, 0); q.a = a; q.outline()
    write_png(f'{DEST}/emblem-villa.png', q.a)
    shutil.copy(f'{DEST}/emblem-villa.png', '../../../assets/ui/emblem-villa.png')
    # Sizes into buildings.json, beside the other houses.
    meta = json.load(open('buildings.json'))
    meta.update(META)
    open('buildings.json', 'w').write('{\n' + ',\n'.join(f' {json.dumps(k)}: {json.dumps(v)}' for k, v in meta.items()) + '\n}\n')
    open(f'{DEST}/villa.json', 'w').write(json.dumps(META, indent=1) + '\n')
    print(META)
