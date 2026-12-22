"""Wick, the lamplighter: a small figure in a rose-red hooded cape, warm brown coat, a lighting pole on the back and the last lit lantern.
Drawn with EmberCrown's Ember art toolkit (pix.py, biped.py, faces.py), the same one-light shading and selective outline.
usage: wick.py <EmberCrown/tools/ember_art> <out_dir>
Writes wick.png (colour) and wick_em.png (lantern glass only, for the glow), 8 columns x 3 rows of 48x56:
cols = idle, blink, walk0..walk5 ; rows = down (facing camera), up (back), left (mirror at run time for right)."""
import sys, math, json
sys.path.insert(0, sys.argv[1])
from pix import *
from biped import *
import faces
import numpy as np
from PIL import Image

SKIN = ramp('#f2c39c', '#9a5068', '#fff2d8')
HAIR = ramp('#5a3326', '#1e0e1c', '#b07850')
CAPE = ramp('#d8345f', '#4a0a30', '#ffb0a8')   # Wick's colour: nothing else in the town uses it
COAT = ramp('#6b4a36', '#1c0e1a', '#d6a878')
PANTS = ramp('#3b2f44', '#140c1e', '#8c7aa8')
BOOT = ramp('#4a2c20', '#140810', '#a87050')
BRASS = ramp('#d9a441', '#5a2a22', '#fff0a0')
POLE = ramp('#7a5236', '#20101a', '#d8a070')
GLASS = [(255, 138, 40, 255), (255, 186, 74, 255), (255, 226, 150, 255), (255, 247, 214, 255)]
FACE = dict(eye='#2a1632', brow='#4a1f2a', blush='#ef7a7e', mouth='#7a2a40', lash=False)

def head(cv, view, hx, hy, hurt):
    rx, ry = 9.0, 8.3
    ys = np.arange(H)[:, None] * np.ones((1, W)); xs = np.ones((H, 1)) * np.arange(W)[None, :]
    # hood shell behind the face, with a curled tip like a wick
    hood = ell_mask(W, H, hx, hy - .4, rx + 2.2, ry + 2.0)
    tipx = hx + (3 if view != 'left' else 6)
    tip = capsule_mask(W, H, tipx - 2, hy - 8, tipx + 2.5, hy - 14, 2.6, 1.2) | capsule_mask(W, H, tipx + 2.5, hy - 14, tipx + 5.5, hy - 13, 1.2, 1.0)
    if view == 'up':
        cv.shade(hood | tip, CAPE, rad=4.5, rim='all'); return
    face = ell_mask(W, H, hx, hy + .6, rx - .6, ry - .6)
    if view == 'left':
        face = ell_mask(W, H, hx - 1.5, hy + .8, rx - 1.2, ry - .9) & (xs < hx + 3.5)
        face |= rect_mask(W, H, hx - 9.6, hy + 1.5, hx - 7.4, hy + 4)  # nose
    cv.shade(hood | tip, CAPE, rad=4.0, rim='all')
    cv.shade(face, SKIN, rad=4.5, rim='all', bias=.16)
    # fringe of dark hair under the hood rim
    if view == 'down':
        fr = poly_mask(W, H, [(hx - 8, hy - 2), (hx - 6, hy - 6.5), (hx + 6, hy - 6.5), (hx + 8, hy - 2), (hx + 5, hy - 3.2), (hx + 2.5, hy - 1.4), (hx, hy - 3.4), (hx - 3, hy - 1.6), (hx - 5.5, hy - 3.4)])
    else:
        fr = poly_mask(W, H, [(hx - 9, hy - 1), (hx - 6, hy - 6.5), (hx + 2, hy - 6.5), (hx + 1, hy - 2), (hx - 2, hy - 3.6), (hx - 5, hy - 1.2)])
    cv.shade(fr & face, HAIR, rad=2.2)
    # hood rim highlight
    rim = hood & ~ell_mask(W, H, hx, hy - .4, rx + 1.0, ry + .9) & (ys < hy + 3)
    cv.flat(rim & ~face, CAPE[3])

def back(cv, view, pose, hx, hy, sy, hm):
    # lighting pole slung across the back, brass hook at the top
    if view == 'down':
        a, b = (CX - 12, sy - 12), (CX + 9, hm + 2)
    elif view == 'up':
        a, b = (CX + 12, sy - 12), (CX - 9, hm + 2)
    else:
        a, b = (CX + 11, sy - 14), (CX + 7, hm - 4)
    if view != 'up':
        cv.shade(capsule_mask(W, H, a[0], a[1], b[0], b[1], 1.1), POLE, rad=1.2, rim='all')
        cv.shade(ell_mask(W, H, a[0], a[1], 1.8, 1.8), BRASS, rad=1.4, rim='all')
    # short cape behind the shoulders
    s = pose.get('sway', 0)
    if view == 'left':
        m = poly_mask(W, H, [(CX - 2, sy - 2), (CX + 6, sy - 2), (CX + 10 + s * 1.2, hm - 2), (CX + 1, hm - 1)])
        cv.shade(m, CAPE, rad=2.6, rim='all')

def body(cv, view, pose, tm, hx, hy, sy, hm):
    b = hm - 4
    cv.shade(rect_mask(W, H, CX - 8, b, CX + 8, b + 2) & tm, BOOT, rad=1.0)
    cv.flat(rect_mask(W, H, CX - 1, b - .2, CX + 1.6, b + 2.2) & tm, BRASS[3])
    if view == 'up':
        a, bb = (CX + 12, sy - 12), (CX - 9, hm + 2)
        cv.shade(capsule_mask(W, H, a[0], a[1], bb[0], bb[1], 1.1), POLE, rad=1.2, rim='all')
        cv.shade(ell_mask(W, H, a[0], a[1], 1.8, 1.8), BRASS, rad=1.4, rim='all')
    if view == 'down':  # coat buttons
        for yy in (sy + 3, sy + 7): cv.put(CX, yy, BRASS[4])

def front(cv, view, pose, tm, hx, hy, sy, hm):
    s = pose.get('sway', 0)
    if view == 'down':
        c = poly_mask(W, H, [(CX - 9, sy - 2.5), (CX + 9, sy - 2.5), (CX + 11 + s * .6, sy + 7), (CX + 3, sy + 4.5), (CX, sy + 6), (CX - 3, sy + 4.5), (CX - 11 + s * .6, sy + 7)])
        cv.shade(c, CAPE, rad=2.6, rim='all')
    elif view == 'up':
        c = poly_mask(W, H, [(CX - 9, sy - 3), (CX + 9, sy - 3), (CX + 11 + s * .8, hm - 3), (CX - 11 + s * .8, hm - 3)])
        cv.shade(c, CAPE, rad=3.2, rim='all')
    else:
        c = poly_mask(W, H, [(CX - 7, sy - 2.5), (CX + 6, sy - 2.5), (CX + 7, sy + 5), (CX - 8 + s * .5, sy + 6)])
        cv.shade(c, CAPE, rad=2.4, rim='all')

def lantern(cv, view, hand, ang):
    x, y = hand; x = int(round(x)); y = int(round(y)) + 2
    cv.put(x, y - 1, BRASS[3]); cv.put(x, y, BRASS[2])
    cv.flat(rect_mask(W, H, x - 3, y + 1, x + 4, y + 2), BRASS[3])
    cv.put(x, y + 0, BRASS[4])
    for j in range(6):
        for i in range(-3, 4):
            X, Y = x + i, y + 2 + j
            if i in (-3, 3): cv.put(X, Y, BRASS[1 if i > 0 else 2]); continue
            r = math.hypot(i * 1.2, (j - 2.6) * .9)
            k = 3 if r < 1.2 else 2 if r < 2.2 else 1 if r < 3.0 else 0
            cv.put(X, Y, GLASS[k])
    cv.flat(rect_mask(W, H, x - 3, y + 8, x + 4, y + 9), BRASS[2])
    cv.put(x, y + 9, BRASS[1])

CFG = base_cfg(skin=SKIN, coat=COAT, sleeve=COAT, pants=PANTS, boots=BOOT, head_fn=head, back_fn=back, body_fn=body, front_fn=front,
               weapon_fn=lantern, strike_arm=False, ink=(30, 14, 30), head_y=18)

def frame(view, pose, expr):
    cv, hp = draw_person(CFG, view, pose, weapon=90)
    im = cv.img()
    if view != 'up':
        fc = faces.face('down' if view == 'down' else 'left', expr, FACE)
        im.alpha_composite(fc.img(), (hp[0] - 12, hp[1] - 7))
    return im

if __name__ == '__main__':
    out = sys.argv[2]
    tiles = []
    for view in ('down', 'up', 'left'):
        tiles.append(frame(view, IDLE, 'calm'))
        tiles.append(frame(view, IDLE, 'blink'))
        for f in range(6): tiles.append(frame(view, walk_pose(f), 'calm'))
    sh = sheet(tiles, 8, W, H)
    sh.save(f'{out}/wick.png')
    a = np.array(sh); gl = np.zeros_like(a)
    m = np.zeros(a.shape[:2], bool)
    for g in GLASS: m |= np.all(a == np.array(g, np.uint8), -1)
    gl[m] = a[m]
    Image.fromarray(gl, 'RGBA').save(f'{out}/wick_em.png')
    preview(sh, f'{out}/wick_preview.png', scale=5)
    print(sh.size, int(m.sum()))
