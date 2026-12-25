"""The townsfolk still awake, drawn with EmberCrown's Ember art toolkit (pix.py, biped.py, faces.py).
Hobb: the old lamplighter, grey beard, patched green coat, a cap, leaning on a cane. Mags: the glazier, rose headscarf,
leather apron, brass goggles pushed up, a pane of coloured glass in hand. Bram: the barge hand, oilskin coat and
sou'wester, a long pole with a hooked lantern. Harmon: Hobb's apprentice, a scarf and a patched jacket, carrying a crate of
lamp oil. Nell: the lighthouse keeper's daughter, a knitted cap, braids, a fisher's jumper, holding up a shard of
sea-blue lens. Corin: the lighthouse keeper, Nell's father: a navy pea coat, a peaked keeper's cap, a white beard and an
oil can.
usage: townsfolk.py <EmberCrown/tools/ember_art> <out_dir>
Writes folk.png: 2 columns (idle, blink) x 6 rows (Hobb, Mags, Bram, Harmon, Nell, Corin), 48x56 each, facing the camera."""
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

# —— Bram, Harmon and Nell ——
OILSK = ramp('#4a5040', '#141810', '#9aa080')
SOU = ramp('#c8a040', '#4a2a10', '#fff0a0')     # a yellow sou'wester
JUMPER = ramp('#6a5040', '#1e140e', '#c0a080')
POLE = ramp('#7a5a36', '#1e100c', '#c8a070')
LGLASS = ramp('#ffb060', '#8a3a10', '#fff4c8')
STUB = ramp('#8a8078', '#30282a', '#d0c8c0')
PJACK = ramp('#6a6258', '#1c1818', '#b8b0a0')
PPATCH = ramp('#a0503a', '#3a120c', '#e8a080')
PSCARF = ramp('#b06a3a', '#3a1a0c', '#f0b070')
HAIR = ramp('#5a3420', '#1a0c08', '#a07050')
CRATE = ramp('#9a6a3a', '#2a160c', '#e0b080')
NJUMP = ramp('#2f5a64', '#0c1a20', '#80b8c0')
NSKIRT = ramp('#2e3240', '#0c0c14', '#707890')
NCAP = ramp('#a83a34', '#3a0c10', '#f09080')
BRAID = ramp('#b0602a', '#3a1808', '#f0a060')
CREAM = ramp('#d8c8a0', '#5a4a30', '#fff8e0')
SEA = ramp('#58c8f0', '#0a4a7a', '#e0faff')
BFACE = dict(eye='#201a18', brow='#5a5048', blush='#c88070', mouth='#5a3030', lash=False)
PFACE = dict(eye='#24160f', brow='#4a2e1c', blush='#f08a80', mouth='#8a3a3a', lash=False)
NFACE = dict(eye='#241812', brow='#8a4a20', blush='#f08080', mouth='#8a2a3a', lash=True)

def bram_head(cv, view, hx, hy, hurt):
    ys = np.arange(H)[:, None] * np.ones((1, W))
    cv.shade(ell_mask(W, H, hx, hy + .6, 8.4, 7.8), SKIN2, rad=4.5, rim='all', bias=.16)
    cv.shade(ell_mask(W, H, hx, hy + 5.8, 7.0, 3.6) & (ys > hy + 3.2), STUB, rad=2.0, rim='all')   # stubble
    crown = ell_mask(W, H, hx, hy - 4.5, 8.6, 5.0) & (ys < hy - 1.4)
    brim = poly_mask(W, H, [(hx - 12, hy - 1.2), (hx + 12, hy - 1.2), (hx + 10.5, hy - 3.2), (hx - 10.5, hy - 3.2)])
    cv.shade(crown | brim, SOU, rad=2.6, rim='all')

def bram_body(cv, view, pose, tm, hx, hy, sy, hm):
    cv.shade(poly_mask(W, H, [(CX - 3, sy - 1), (CX + 3, sy - 1), (CX + 2, sy + 9), (CX - 2, sy + 9)]) & tm, JUMPER, rad=1.6)   # jumper at the open collar
    for yy in (sy + 5, sy + 9, sy + 13): cv.put(CX + 4, yy, OILSK[0])

def bram_pole(cv, view, hand, ang):
    x, y = hand; top = 3
    cv.shade(capsule_mask(W, H, x, y + 3, x + 3, top + 4, 1.0), POLE, rad=1.0, rim='all')
    cv.flat(capsule_mask(W, H, x + 3, top + 4, x + 7, top + 2, .7), OILSK[0])          # the hook
    lx, ly = x + 8, top + 8
    cv.shade(rect_mask(W, H, lx - 2, ly - 2, lx + 2, ly + 4), LGLASS, rad=1.6, rim='all')   # the lantern on its hook
    cv.flat(rect_mask(W, H, lx - 2, ly - 3, lx + 2, ly - 2), OILSK[0]); cv.flat(rect_mask(W, H, lx - 1, ly + 4, lx + 1, ly + 5), OILSK[0])
    cv.flat(ell_mask(W, H, x, y + .5, 2.0, 2.0), SKIN2[2])

def pip_head(cv, view, hx, hy, hurt):
    ys = np.arange(H)[:, None] * np.ones((1, W))
    cv.shade(ell_mask(W, H, hx, hy + .6, 8.2, 7.6), SKIN, rad=4.5, rim='all', bias=.16)
    hair = (ell_mask(W, H, hx, hy - 3.2, 9.0, 6.0) & (ys < hy - .8)) | ell_mask(W, H, hx - 5, hy - 2, 3.2, 2.2) | ell_mask(W, H, hx + 4.5, hy - 2.4, 3.6, 2.0)
    cv.shade(hair, HAIR, rad=2.6, rim='all')

def pip_body(cv, view, pose, tm, hx, hy, sy, hm):
    cv.shade(rect_mask(W, H, CX + 2, sy + 6, CX + 6, sy + 9) & tm, PPATCH, rad=1.0)
    cv.shade(ell_mask(W, H, CX, sy - .5, 6.5, 2.6) | rect_mask(W, H, CX + 1, sy, CX + 4, sy + 8), PSCARF, rad=1.6, rim='all')

def pip_crate(cv, view, pose, tm, hx, hy, sy, hm):
    y0 = hm - 4
    for bx in (CX - 5, CX, CX + 5):   # three bottles of lamp oil
        cv.shade(rect_mask(W, H, bx - 1.4, y0 - 5, bx + 1.4, y0 + 1), LGLASS, rad=1.0, rim='all'); cv.put(bx, y0 - 6, OILSK[0])
    cv.shade(rect_mask(W, H, CX - 9, y0, CX + 9, y0 + 6), CRATE, rad=2.0, rim='all')
    cv.flat(rect_mask(W, H, CX - 9, y0 + 2.6, CX + 9, y0 + 3.2), CRATE[0])
    for sx in (-1, 1): cv.flat(ell_mask(W, H, CX + sx * 8.5, y0 + 1, 2.0, 2.0), SKIN[2])

def nell_head(cv, view, hx, hy, hurt):
    ys = np.arange(H)[:, None] * np.ones((1, W))
    for sx in (-1, 1): cv.shade(capsule_mask(W, H, hx + sx * 8.2, hy - 1, hx + sx * 9.2, hy + 8, 1.9), BRAID, rad=1.4, rim='all')
    cv.shade(ell_mask(W, H, hx, hy + .6, 8.2, 7.8), SKIN, rad=4.5, rim='all', bias=.16)
    capm = ell_mask(W, H, hx, hy - 3.6, 9.4, 6.4) & (ys < hy - 1.0)
    cv.shade(capm, NCAP, rad=2.6, rim='all'); cv.flat(rect_mask(W, H, hx - 9, hy - 2.6, hx + 9, hy - 1.4) & capm, NCAP[1])
    cv.shade(ell_mask(W, H, hx, hy - 10.2, 2.4, 2.2), CREAM, rad=1.4, rim='all')   # the pompom

def nell_body(cv, view, pose, tm, hx, hy, sy, hm):
    cv.shade(poly_mask(W, H, [(CX - 9, sy + 11), (CX + 9, sy + 11), (CX + 10, hm), (CX - 10, hm)]), NSKIRT, rad=2.2, rim='all')
    for yy in (sy + 3, sy + 6, sy + 9): cv.flat(rect_mask(W, H, CX - 7, yy, CX + 7, yy + .6) & tm, NJUMP[1])
    cv.shade(ell_mask(W, H, CX, sy - .6, 6.2, 2.4), CREAM, rad=1.6, rim='all')

def nell_shard(cv, view, hand, ang):
    x, y = hand; cy = y - 7
    cv.shade(poly_mask(W, H, [(x, cy - 5), (x + 3, cy), (x, cy + 4), (x - 3, cy)]), SEA, rad=1.6, rim='all')
    cv.put(x - 1, cy - 2, SEA[4]); cv.flat(ell_mask(W, H, x, y + .5, 1.9, 1.9), SKIN[2])

B_CFG = base_cfg(skin=SKIN2, coat=OILSK, sleeve=OILSK, pants=HPANTS, boots=BOOT, head_fn=bram_head, body_fn=bram_body, weapon_fn=bram_pole, strike_arm=False, ink=(16, 18, 16), head_y=18, torso_w=16, hem_w=20, hem_y=43)
P_CFG = base_cfg(skin=SKIN, coat=PJACK, sleeve=PJACK, pants=HPANTS, boots=BOOT, head_fn=pip_head, body_fn=pip_body, front_fn=pip_crate, ink=(24, 16, 20), head_y=23, shoulder_y=31, hem_y=41, torso_w=12, hem_w=14, arm_len=8, head_rx=8.4, head_ry=7.8)
N_CFG = base_cfg(skin=SKIN, coat=NJUMP, sleeve=NJUMP, pants=NSKIRT, boots=BOOT, head_fn=nell_head, body_fn=nell_body, weapon_fn=nell_shard, strike_arm=False, ink=(14, 20, 26), head_y=20, shoulder_y=29, hem_y=41, torso_w=13, hem_w=15)

# —— Corin ——
PEA = ramp('#2a3450', '#0a0e1c', '#7888b0')
KCAP = ramp('#1e2436', '#080a12', '#5a6488')
WHITE = ramp('#e8e4dc', '#6a6460', '#ffffff')
CANM = ramp('#5a6a5a', '#141c18', '#a8b8a0')
CFACE = dict(eye='#1a1418', brow='#c8c4bc', blush='#d88a80', mouth='#6a3040', lash=False)

def corin_head(cv, view, hx, hy, hurt):
    ys = np.arange(H)[:, None] * np.ones((1, W))
    cv.shade(ell_mask(W, H, hx, hy + .6, 8.4, 7.8), SKIN, rad=4.5, rim='all', bias=.16)
    cv.shade(ell_mask(W, H, hx, hy + 6.4, 7.6, 5.0) & (ys > hy + 3), WHITE, rad=3.0, rim='all')   # the white beard
    crown = ell_mask(W, H, hx, hy - 4.6, 8.8, 4.4) & (ys < hy - 2.2)
    peak = poly_mask(W, H, [(hx - 7, hy - 2.6), (hx + 7, hy - 2.6), (hx + 6, hy - .8), (hx - 6, hy - .8)])
    cv.shade(crown | peak, KCAP, rad=2.4, rim='all'); cv.flat(rect_mask(W, H, hx - 1, hy - 5.4, hx + 1, hy - 3.6), BRASS[2])   # the keeper's badge
    for sx in (-1, 1): cv.shade(ell_mask(W, H, hx + sx * 8.4, hy, 1.6, 2.6), WHITE, rad=1.2)

def corin_body(cv, view, pose, tm, hx, hy, sy, hm):
    cv.shade(poly_mask(W, H, [(CX - 3, sy - 1), (CX + 3, sy - 1), (CX + 1.5, sy + 6), (CX - 1.5, sy + 6)]) & tm, CREAM, rad=1.4)   # the jumper at the collar
    for yy in (sy + 4, sy + 8, sy + 12):
        for xx in (CX - 3, CX + 3): cv.put(xx, yy, BRASS[2])

def corin_can(cv, view, hand, ang):
    x, y = hand
    cv.shade(rect_mask(W, H, x - 2.5, y + 1, x + 2.5, y + 7), CANM, rad=1.6, rim='all')
    cv.flat(capsule_mask(W, H, x + 2, y + 2, x + 5, y - 1, .7), CANM[1]); cv.flat(ell_mask(W, H, x, y + .5, 2.0, 2.0), SKIN[2])

C_CFG = base_cfg(skin=SKIN, coat=PEA, sleeve=PEA, pants=HPANTS, boots=BOOT, head_fn=corin_head, body_fn=corin_body, weapon_fn=corin_can, strike_arm=False, ink=(12, 14, 24), head_y=18, torso_w=16, hem_w=18, hem_y=42)

def frame(cfg, fs, expr):
    cv, hp = draw_person(cfg, 'down', IDLE, weapon=90)
    im = cv.img(); fc = faces.face('down', expr, fs); im.alpha_composite(fc.img(), (hp[0] - 12, hp[1] - 7)); return im

if __name__ == '__main__':
    out = sys.argv[2]; tiles = []
    for cfg, fs in ((H_CFG, HFACE), (M_CFG, MFACE), (B_CFG, BFACE), (P_CFG, PFACE), (N_CFG, NFACE), (C_CFG, CFACE)):
        tiles.append(frame(cfg, fs, 'calm')); tiles.append(frame(cfg, fs, 'blink'))
    sh = sheet(tiles, 2, W, H); sh.save(f'{out}/folk.png'); preview(sh, f'/tmp/folk/folk_preview.png', scale=5); print(sh.size)
