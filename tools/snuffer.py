"""The Snuffer: the town's night warden, who puts lamps out. Tall coat, wide hat, a face lost in shadow except two pale eyes,
and a long pole with a brass snuffing bell. Drawn with EmberCrown's Ember art toolkit (pix.py, biped.py).
usage: snuffer.py <EmberCrown/tools/ember_art> <out_dir>
Writes snuffer.png and snuffer_em.png (eyes only), 10 columns x 3 rows of 48x56:
cols = idle, idle, walk0..walk5, snuff0, snuff1 ; rows = down, up, left (mirror for right)."""
import sys, math
sys.path.insert(0, sys.argv[1])
from pix import *
from biped import *
import numpy as np
from PIL import Image

COAT = ramp('#4a5468', '#120e22', '#a8b8d0')
HAT = ramp('#22202e', '#08060e', '#6a6890')
SKIN = ramp('#3a3040', '#0c0812', '#6a5870')
PANTS = ramp('#2a2838', '#0a0814', '#6a6888')
BOOT = ramp('#2a1c1c', '#0a0608', '#705048')
POLE = ramp('#5a4030', '#180c10', '#b08060')
BRASS = ramp('#c89a3a', '#4a2018', '#fff0a0')
SCARF = ramp('#6a2a2a', '#1a0810', '#c07060')
EYE = (214, 248, 255, 255)

def head(cv, view, hx, hy, hurt):
    ys = np.arange(H)[:, None] * np.ones((1, W)); xs = np.ones((H, 1)) * np.arange(W)[None, :]
    face = ell_mask(W, H, hx, hy + 1, 8.0, 7.6)
    cv.shade(face, SKIN, rad=3.5, rim='all')
    crown = ell_mask(W, H, hx, hy - 4.5, 7.6, 5.4) & (ys < hy - 2)
    brim = ell_mask(W, H, hx + (-1 if view == 'left' else 0), hy - 2.2, 14.5 if view != 'left' else 13, 3.0)
    cv.shade(crown | brim, HAT, rad=2.6, rim='all')
    band = crown & (ys > hy - 5.2) & (ys < hy - 3.6)
    cv.flat(band, SCARF[2])
    if view == 'down':
        for ex in (hx - 3, hx + 2): cv.put(ex, hy + 1, EYE); cv.put(ex + 1, hy + 1, EYE)
    elif view == 'left':
        cv.put(hx - 5, hy + 1, EYE); cv.put(hx - 4, hy + 1, EYE)

def back(cv, view, pose, hx, hy, sy, hm):
    s = pose.get('sway', 0)
    if view == 'left':   # coat tail
        m = poly_mask(W, H, [(CX, sy), (CX + 6, sy + 2), (CX + 9 + s * 1.5, FOOT - 3), (CX + 1, FOOT - 4)])
        cv.shade(m, COAT, rad=2.6, rim='all')

def body(cv, view, pose, tm, hx, hy, sy, hm):
    # long coat down past the knees
    s = pose.get('sway', 0)
    if view == 'left':
        m = poly_mask(W, H, [(CX - 6, sy), (CX + 5, sy), (CX + 7 + s, FOOT - 5), (CX - 7 + s * .5, FOOT - 5)])
    else:
        m = poly_mask(W, H, [(CX - 8, sy), (CX + 8, sy), (CX + 11 + s * .8, FOOT - 5), (CX - 11 + s * .8, FOOT - 5)])
    cv.shade(m, COAT, rad=3.4, rim='all')
    if view == 'down':
        for yy in range(int(sy + 3), int(FOOT - 7), 4): cv.put(CX, yy, BRASS[3])
        cv.shade(rect_mask(W, H, CX - 9, hm - 4, CX + 9, hm - 2) & m, BOOT, rad=1.0)

def front(cv, view, pose, tm, hx, hy, sy, hm):
    if view != 'up':
        c = ell_mask(W, H, CX - (1 if view == 'left' else 0), sy - .5, 7.5 if view != 'left' else 5.8, 3.0)
        cv.shade(c, SCARF, rad=2.2, rim='all')

def pole(cv, view, hand, ang):
    x, y = hand; a = math.radians(ang)
    L = 26
    ex, ey = x + math.cos(a) * L, y + math.sin(a) * L
    bx, by = x - math.cos(a) * 6, y - math.sin(a) * 6
    cv.shade(capsule_mask(W, H, bx, by, ex, ey, 1.0), POLE, rad=1.1, rim='all')
    # the snuffing bell: a small brass cone at the tip, mouth facing away from the pole
    nx, ny = math.cos(a), math.sin(a); px_, py_ = -ny, nx
    pts = [(ex - px_ * 1.2, ey - py_ * 1.2), (ex + px_ * 1.2, ey + py_ * 1.2), (ex + nx * 4 + px_ * 3.2, ey + ny * 4 + py_ * 3.2), (ex + nx * 4 - px_ * 3.2, ey + ny * 4 - py_ * 3.2)]
    cv.shade(poly_mask(W, H, pts), BRASS, rad=1.4, rim='all')
    cv.flat(ell_mask(W, H, x, y + .5, 2.0, 2.0), SKIN[2])

CFG = base_cfg(skin=SKIN, coat=COAT, sleeve=COAT, pants=PANTS, boots=BOOT, head_fn=head, back_fn=back, body_fn=body, front_fn=front,
               weapon_fn=pole, strike_arm=False, ink=(14, 10, 24), head_y=15, torso_w=13, hem_w=15)

def frame(view, pose, ang):
    sgn = -1 if view == 'left' else 1
    a = ang if sgn > 0 else 180 - ang
    cv, hp = draw_person(CFG, view, pose, weapon=a)
    return cv.img()

if __name__ == '__main__':
    out = sys.argv[2]; tiles = []
    for view in ('down', 'up', 'left'):
        up_ang = -75 if view != 'up' else -105
        tiles.append(frame(view, IDLE, up_ang)); tiles.append(frame(view, IDLE, up_ang))
        for f in range(6): tiles.append(frame(view, walk_pose(f), up_ang + 4 * math.sin(f / 6 * math.tau)))
        tiles.append(frame(view, IDLE, -40 if view != 'up' else -140)); tiles.append(frame(view, IDLE, -15 if view != 'up' else -165))
    sh = sheet(tiles, 10, W, H); sh.save(f'{out}/snuffer.png')
    a = np.array(sh); m = np.all(a == np.array(EYE, np.uint8), -1); e = np.zeros_like(a); e[m] = a[m]
    Image.fromarray(e, 'RGBA').save(f'{out}/snuffer_em.png')
    preview(sh, f'/tmp/snuffer_preview.png', scale=4)
    print(sh.size, int(m.sum()))
