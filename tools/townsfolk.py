"""The two people still awake in Bellmarket, drawn with EmberCrown's Ember art toolkit (pix.py, biped.py, faces.py).
Hobb: the old lamplighter, grey beard, patched green coat, a cap, leaning on a cane. Mags: the glazier, rose headscarf,
leather apron, brass goggles pushed up, a pane of coloured glass in hand.
usage: townsfolk.py <EmberCrown/tools/ember_art> <out_dir>
Writes folk.png: 2 columns (idle, blink) x 2 rows (Hobb, Mags), 48x56 each, facing the camera."""
import sys, math
sys.path.insert(0, sys.argv[1])
from pix import *
from biped import *
import faces
import numpy as np
from PIL import Image

SKIN = ramp('#e2b08c', '#7a4458', '#fff0d8')
SKIN2 = ramp('#b67c5a', '#4a2030', '#f0c8a0')
GREY = ramp('#b8b4bc', '#4a4458', '#ffffff')
CAP = ramp('#4a3a2a', '#140c10', '#9a8060')
HCOAT = ramp('#3e5a44', '#0e1a18', '#9ac0a0')
HPANTS = ramp('#3a3240', '#100c18', '#807090')
BOOT = ramp('#3a2620', '#100808', '#906050')
CANE = ramp('#6a4a30', '#1a0c10', '#c09068')
SCARF = ramp('#d0507e', '#4a0c2a', '#ffb0c8')
MCOAT = ramp('#5a4a6a', '#18101e', '#b0a0c8')
APRON = ramp('#7a5034', '#22100c', '#d8a070')
BRASS = ramp('#d9a441', '#5a2a22', '#fff0a0')
PANE = ramp('#ff6aa8', '#7a1040', '#ffe0ee')
HFACE = dict(eye='#2a1a22', brow='#8a8490', blush='#d88a80', mouth='#6a3040', lash=False)
MFACE = dict(eye='#2a1632', brow='#3a1a1a', blush='#e07a7e', mouth='#8a2a40', lash=True)

def hobb_head(cv, view, hx, hy, hurt):
    ys = np.arange(H)[:, None] * np.ones((1, W))
    face = ell_mask(W, H, hx, hy + .6, 8.4, 7.8); cv.shade(face, SKIN, rad=4.5, rim='all', bias=.16)
    beard = ell_mask(W, H, hx, hy + 6.5, 7.4, 5.2) & (ys > hy + 3)
    cv.shade(beard, GREY, rad=3.0, rim='all')
    cap = ell_mask(W, H, hx, hy - 5, 9.2, 4.6) & (ys < hy - 2.2); brim = ell_mask(W, H, hx + 2, hy - 2.6, 10.5, 1.8)
    cv.shade(cap | brim, CAP, rad=2.6, rim='all')
    for sx in (-1, 1): cv.shade(ell_mask(W, H, hx + sx * 8.6, hy, 1.8, 2.8), GREY, rad=1.2)

def mags_head(cv, view, hx, hy, hurt):
    ys = np.arange(H)[:, None] * np.ones((1, W))
    face = ell_mask(W, H, hx, hy + .6, 8.6, 8.0); cv.shade(face, SKIN2, rad=4.5, rim='all', bias=.16)
    sc = ell_mask(W, H, hx, hy - 3.5, 10.2, 7.0) & (ys < hy - 1.5)
    knot = ell_mask(W, H, hx + 8.5, hy - 5, 2.6, 2.0)
    cv.shade(sc | knot, SCARF, rad=3.0, rim='all')
    for sx in (-1, 1):   # goggles pushed up on the scarf
        cv.shade(ell_mask(W, H, hx + sx * 3.6, hy - 5.2, 2.6, 2.2), BRASS, rad=1.4, rim='all')
        cv.flat(ell_mask(W, H, hx + sx * 3.6, hy - 5.2, 1.3, 1.1), PANE[3])

def hobb_body(cv, view, pose, tm, hx, hy, sy, hm):
    for yy in (sy + 3, sy + 7, sy + 11): cv.put(CX - 1, yy, BRASS[3])
    cv.shade(rect_mask(W, H, CX + 2, sy + 8, CX + 7, sy + 11) & tm, CAP, rad=1.0)   # a patch

def mags_body(cv, view, pose, tm, hx, hy, sy, hm):
    ap = poly_mask(W, H, [(CX - 6, sy + 1), (CX + 6, sy + 1), (CX + 8, hm), (CX - 8, hm)])
    cv.shade(ap & tm, APRON, rad=2.4, rim='all')
    cv.flat(rect_mask(W, H, CX - 7, sy + 4, CX + 7, sy + 5) & tm, APRON[1])

def cane(cv, view, hand, ang):
    x, y = hand; cv.shade(capsule_mask(W, H, x, y - 2, x + 2, FOOT, 1.0), CANE, rad=1.1, rim='all')
    cv.shade(ell_mask(W, H, x - 1, y - 2.5, 2.2, 1.4), CANE, rad=1.0, rim='all')

def pane(cv, view, hand, ang):
    x, y = hand; m = rect_mask(W, H, x - 1, y - 9, x + 6, y - 1)
    cv.shade(m, PANE, rad=2.0, rim='all'); cv.flat(rect_mask(W, H, x - 1, y - 9, x + 6, y - 8), BRASS[2])
    cv.flat(ell_mask(W, H, x, y + .5, 1.8, 1.8), SKIN2[2])

H_CFG = base_cfg(skin=SKIN, coat=HCOAT, sleeve=HCOAT, pants=HPANTS, boots=BOOT, head_fn=hobb_head, body_fn=hobb_body, weapon_fn=cane, strike_arm=False, ink=(20, 14, 24), head_y=19, torso_w=15, hem_w=17)
M_CFG = base_cfg(skin=SKIN2, coat=MCOAT, sleeve=MCOAT, pants=HPANTS, boots=BOOT, head_fn=mags_head, body_fn=mags_body, weapon_fn=pane, strike_arm=False, ink=(24, 14, 28), head_y=18)

def frame(cfg, fs, expr):
    cv, hp = draw_person(cfg, 'down', IDLE, weapon=90)
    im = cv.img(); fc = faces.face('down', expr, fs); im.alpha_composite(fc.img(), (hp[0] - 12, hp[1] - 7)); return im

if __name__ == '__main__':
    out = sys.argv[2]; tiles = []
    for cfg, fs in ((H_CFG, HFACE), (M_CFG, MFACE)):
        tiles.append(frame(cfg, fs, 'calm')); tiles.append(frame(cfg, fs, 'blink'))
    sh = sheet(tiles, 2, W, H); sh.save(f'{out}/folk.png'); preview(sh, f'/tmp/folk/folk_preview.png', scale=5); print(sh.size)
