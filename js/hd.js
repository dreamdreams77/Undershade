// Version two surfaces: smooth, high-resolution, tileable textures for a miniature-diorama look (rounded setts, dressed
// stone, slate, timber framing, planks), each with a matching normal map so lamplight rakes across the relief.
// Every generator keeps the old pixel signature (w, h in 24-per-metre units) so the town is laid out exactly as before.
import { hex } from './px.js';

export let K = 4;            // texels per old pixel (96 per metre); phones get a little less
export const setK = k => { K = k; };

// —— tileable noise ——
function hh(x, y, s) { let h = (x * 374761393 + y * 668265263 + s * 982451653) | 0; h = (h ^ (h >>> 13)) * 1274126177; return ((h ^ (h >>> 16)) >>> 0) / 4294967296; }
function pn(x, y, px, py, s) {   // periodic value noise, period px × py cells
  const xi = Math.floor(x), yi = Math.floor(y), xf = x - xi, yf = y - yi, u = xf * xf * (3 - 2 * xf), v = yf * yf * (3 - 2 * yf);
  const x0 = ((xi % px) + px) % px, y0 = ((yi % py) + py) % py, x1 = (x0 + 1) % px, y1 = (y0 + 1) % py;
  const a = hh(x0, y0, s), b = hh(x1, y0, s), c = hh(x0, y1, s), d = hh(x1, y1, s);
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
// fbm over the unit square [0,1)² that tiles; f = base cells across
export function tfbm(u, v, f, s, o = 4, fy = f) { let a = 0, w = .5, t = 0, F = f, Fy = fy; for (let i = 0; i < o; i++) { a += pn(u * F, v * Fy, F, Fy, s + i * 31) * w; t += w; F *= 2; Fy *= 2; w *= .5; } return a / t; }

const C = c => typeof c === 'string' ? hex(c) : c;
// the same surface asked for twice (planks are, often) is generated once
const _memo = new Map(); export const hdStats = { n: 0, ms: 0 };
function memo(name, f) { return (w, h, o = {}) => { const key = name + JSON.stringify([w, h, o, K], (k, v) => typeof v === 'function' ? String(v) : v); if (_memo.has(key)) return _memo.get(key); const t0 = performance.now(); const c = f(w, h, o); hdStats.n++; hdStats.ms += performance.now() - t0; _memo.set(key, c); return c; }; }
// smooth ramp (no dither)
function sramp(cols) { const P = cols.map(C); return v => { v = Math.max(0, Math.min(.9999, v)) * (P.length - 1); const i = Math.floor(v), f = v - i, a = P[i], b = P[Math.min(P.length - 1, i + 1)]; return [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f, a[2] + (b[2] - a[2]) * f]; }; }
const sat = x => x < 0 ? 0 : x > 1 ? 1 : x;
const sstep = (a, b, x) => { const t = sat((x - a) / (b - a)); return t * t * (3 - 2 * t); };

// Field: colour + height per texel → canvas + normal-map canvas
class Field {
  constructor(w, h) { this.w = w; this.h = h; this.col = new Float32Array(w * h * 3); this.hgt = new Float32Array(w * h); this.rough = new Float32Array(w * h).fill(.85); }
  run(f) { const { w, h } = this, out = { c: [0, 0, 0], h: 0, r: .85 }; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { out.h = 0; out.r = .85; f(x, y, out); const i = y * w + x; this.col[i * 3] = out.c[0]; this.col[i * 3 + 1] = out.c[1]; this.col[i * 3 + 2] = out.c[2]; this.hgt[i] = out.h; this.rough[i] = out.r; } return this; }
  canvas(tileM, nStr = 2) {
    const { w, h } = this, c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'), d = g.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { d.data[i * 4] = this.col[i * 3]; d.data[i * 4 + 1] = this.col[i * 3 + 1]; d.data[i * 4 + 2] = this.col[i * 3 + 2]; d.data[i * 4 + 3] = 255; }
    g.putImageData(d, 0, 0);
    const n = document.createElement('canvas'); n.width = w; n.height = h; const gn = n.getContext('2d'), dn = gn.createImageData(w, h), H = this.hgt, k = nStr * w / 64;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const xl = (x - 1 + w) % w, xr = (x + 1) % w, yu = (y - 1 + h) % h, yd = (y + 1) % h;
      const dx = (H[y * w + xr] - H[y * w + xl]) * k, dy = (H[yd * w + x] - H[yu * w + x]) * k, l = Math.hypot(dx, dy, 1), i = (y * w + x) * 4;
      dn.data[i] = (-dx / l * .5 + .5) * 255; dn.data[i + 1] = (dy / l * .5 + .5) * 255; dn.data[i + 2] = (1 / l * .5 + .5) * 255; dn.data[i + 3] = 255;
    }
    gn.putImageData(dn, 0, 0);
    const r = document.createElement('canvas'); r.width = w; r.height = h; const gr = r.getContext('2d'), dr = gr.createImageData(w, h);
    for (let i = 0; i < w * h; i++) { const v = this.rough[i] * 255; dr.data[i * 4] = v; dr.data[i * 4 + 1] = v; dr.data[i * 4 + 2] = v; dr.data[i * 4 + 3] = 255; }
    gr.putImageData(dr, 0, 0);
    c._tile = tileM; c._normal = n; c._rough = r; c._hd = true; return c;
  }
}
const lift = (c, k) => [Math.min(255, c[0] * k), Math.min(255, c[1] * k), Math.min(255, c[2] * k)];
// warm everything a touch: the references read brown-grey and lamp-warm rather than violet
const warm = c => [c[0] * 1.08 + 4, c[1] * 1.02 + 2, c[2] * .9];

// a row-and-block layout that tiles: rows of heights, each split into blocks summing to the tile width
function courses(W, H, rh, bw, s, jitter = .45) {
  const nr = Math.max(1, Math.round(H / rh)), rows = [], RH = H / nr;
  for (let r = 0; r < nr; r++) {
    const xs = []; let x = 0, i = 0; const n = Math.max(1, Math.round(W / bw));
    const ws = []; for (let k = 0; k < n; k++) ws.push(1 + (hh(k, r, s) - .5) * 2 * jitter);
    const sum = ws.reduce((a, b) => a + b, 0), off = hh(r, 99, s) * W;
    for (const q of ws) { xs.push(x); x += q / sum * W; i++; }
    rows.push({ y: r * RH, h: RH, xs, off });
  }
  return { rows, RH };
}
// which block a texel falls in: returns local coords and size
function cell(L, W, x, y) {
  const r = Math.min(L.rows.length - 1, Math.floor(y / L.RH)), R = L.rows[r], xx = ((x + R.off) % W + W) % W;
  let i = R.xs.length - 1; for (let k = 1; k < R.xs.length; k++) if (xx < R.xs[k]) { i = k - 1; break; }
  const x0 = R.xs[i], x1 = i + 1 < R.xs.length ? R.xs[i + 1] : W;
  return { r, i, lx: xx - x0, ly: y - R.y, bw: x1 - x0, bh: R.h };
}
// rounded-box profile: 0 at the gap, rising to 1 within `bev` of the edge
function pillow(lx, ly, bw, bh, gap, bev) {
  const dx = Math.min(lx, bw - lx) - gap, dy = Math.min(ly, bh - ly) - gap;
  if (dx < 0 || dy < 0) return -1;
  const ex = sat(dx / bev), ey = sat(dy / bev); return Math.sqrt(ex * (2 - ex) * ey * (2 - ey));
}

// —— cobbles: rounded rectangular setts in staggered rows, mossy joints ——
export const cobbles = memo('cobbles', function (w, h, o = {}) {
  const W = w * K, H = h * K, s = o.seed ?? 3, R = sramp((o.cols ?? ['#1d1c24', '#34323d', '#4c4955', '#67636c', '#858089']).map(c => lift(warm(C(c)), 1.12)));
  const L = courses(W, H, (o.cell ?? 7) * K * .72, (o.cell ?? 7) * K * .95, s, .45), moss = C('#34452a');
  return new Field(W, H).run((x, y, out) => {
    const c = cell(L, W, x, y), u = x / W, v = y / H, id = hh(c.r * 37 + c.i, 7, s);
    const p = pillow(c.lx, c.ly, c.bw, c.bh, .55 * K, c.bh * .45);
    const n = tfbm(u, v, 24, s + 1, 4), fine = tfbm(u, v, 96, s + 2, 2);
    if (p < 0) { const m = tfbm(u, v, 12, s + 5, 3), j = R(.12 + n * .1); const k = sat((m - .55) * 4) * .7; out.c = [j[0] * (1 - k) + moss[0] * k, j[1] * (1 - k) + moss[1] * k, j[2] * (1 - k) + moss[2] * k]; out.h = -.1; out.r = .95; return; }
    const v0 = .36 + id * .26 + (n - .5) * .34 + (fine - .5) * .1 + p * .1;
    out.c = R(v0); out.h = p * .8 + (n - .5) * .2 + (fine - .5) * .06; out.r = .55 + (1 - p) * .25 + (fine - .5) * .2;
  }).canvas(w / 24, 2.2);
});

// —— rock: dressed stone blocks (canal walls, piers, plinths, kerbs) ——
export const rock = memo('rock', function (w, h, o = {}) {
  const W = w * K, H = h * K, s = o.seed ?? 5, R = sramp((o.cols ?? ['#15141c', '#2a2832', '#403d47', '#5a5660', '#77727a', '#96918f']).map(c => warm(C(c))));
  const L = courses(W, H, 7.5 * K, 15 * K, s, .5), mort = C('#17151a');
  return new Field(W, H).run((x, y, out) => {
    const c = cell(L, W, x, y), u = x / W, v = y / H, id = hh(c.r * 41 + c.i, 3, s);
    const p = pillow(c.lx, c.ly, c.bw, c.bh, .55 * K, 1.6 * K);
    const n = tfbm(u, v, 16, s + 1, 5), chip = tfbm(u, v, 48, s + 4, 3);
    if (p < 0 || (p < .5 && chip < .32)) { out.c = lift(mort, .9 + n * .4); out.h = -.2; out.r = .97; return; }
    let v0 = .3 + id * .38 + (n - .5) * .5; const streak = tfbm(u, v, 40, s + 9, 2, 4); v0 -= sstep(.6, .8, streak) * .12;
    const moss = tfbm(u, v, 10, s + 7, 3); let col = R(v0);
    if (moss > .62 && v > .5) { const k = sat((moss - .62) * 5) * .6; col = [col[0] * (1 - k) + 46 * k, col[1] * (1 - k) + 62 * k, col[2] * (1 - k) + 36 * k]; }
    out.c = col; out.h = p * .7 + (n - .5) * .6 + (chip - .5) * .2; out.r = .8 + (chip - .5) * .2;
  }).canvas(w / 24, 2.2);
});

// —— plaster with timber framing (beams given in old pixel units) ——
export const plaster = memo('plaster', function (w, h, o = {}) {
  const W = w * K, H = h * K, s = o.seed ?? 7, PL = sramp((o.wall ?? ['#6f6658', '#8d8373', '#a89c88', '#c2b59d']).map(c => lift(warm(C(c)), 1.06))), T = sramp(o.beam ?? ['#1e1310', '#35211a', '#4d3223', '#5e3f2c']);
  const beams = (o.beams ?? []).map(b => ({ ...b, x: (b.x ?? 0) * K, y: (b.y ?? 0) * K, h: (b.h ?? 0) * K })), bt = 3.4 * K;
  return new Field(W, H).run((x, y, out) => {
    const u = x / W, v = y / H;
    for (const b of beams) {
      let d = -1, along = 0;
      if (b.t === 'h') { const yy = ((y - b.y) % H + H) % H; if (yy < bt || yy > H - 0) d = Math.min(yy, bt - yy); along = u; }
      else if (b.t === 'v') { const xx = ((x - b.x) % W + W) % W; if (xx < bt) d = Math.min(xx, bt - xx); along = v; }
      else if (b.t === 'd' && y >= b.y && y < b.y + b.h) { const e = Math.abs((x - b.x) - (y - b.y) * b.k) / Math.hypot(1, b.k); if (e < bt * .55) d = bt * .55 - e; along = v; }
      if (d >= 0) { const g = tfbm(b.t === 'h' ? u : u * .2, b.t === 'h' ? v * .2 : v, 30, s + 3, 3, 30), grain = Math.sin((b.t === 'h' ? y : x) * .9 + g * 9);
        out.c = T(.35 + g * .45 + grain * .06 + sat(d / (bt * .35)) * .12); out.h = .6 + sat(d / (bt * .3)) * .5 + grain * .03; out.r = .8; return; }
    }
    const n = tfbm(u, v, 8, s, 5), f2 = tfbm(u, v, 64, s + 2, 2), stain = tfbm(u, v * .5, 10, s + 6, 3, 4);
    let v0 = .45 + (n - .5) * .55 + (f2 - .5) * .1 - sstep(.55, .75, stain) * .18;
    const crack = Math.abs(tfbm(u, v, 6, s + 8, 3) - .5) < .006 ? .25 : 0;
    out.c = PL(v0 - crack); out.h = (n - .5) * .35 + (f2 - .5) * .15 - crack; out.r = .92;
  }).canvas(w / 24, 1.6);
});

// —— slate shingles ——
export const shingles = memo('shingles', function (w, h, o = {}) {
  const W = w * K, H = h * K, s = o.seed ?? 11, R = sramp((o.cols ?? ['#1c1418', '#3b2226', '#5a2f2c', '#7a3f33', '#94553f']).map(C));
  const L = courses(W, H, (o.rh ?? 5) * K, (o.cw ?? 5) * K * 1.1, s, .3);
  return new Field(W, H).run((x, y, out) => {
    const c = cell(L, W, x, y), u = x / W, v = y / H, id = hh(c.r * 53 + c.i, 5, s);
    const t = c.ly / c.bh;   // 0 top of the course (under the row above) → 1 the exposed bottom edge
    const side = Math.min(c.lx, c.bw - c.lx);
    const n = tfbm(u, v, 20, s + 1, 4), f = tfbm(u, v, 80, s + 3, 2);
    if (side < .5 * K) { out.c = [16, 14, 18]; out.h = 0; out.r = .9; return; }
    const lip = sstep(.82, 1, t);
    out.c = R(.22 + id * .5 + (n - .5) * .35 + (f - .5) * .1 + t * .18 - lip * .2); out.h = t * .9 - lip * .9 + (f - .5) * .1; out.r = .5 + (f - .5) * .3 + id * .2;
    if (o.snow) { const sn = n + (t < .25 ? .2 : 0); if (sn > .62) { out.c = [220, 228, 236]; out.h += .2; } }
  }).canvas(w / 24, 2.6);
});

// —— planks ——
export const woodPlanks = memo('woodPlanks', function (w, h, o = {}) {
  const W = w * K, H = h * K, s = o.seed ?? 1, R = sramp((o.cols ?? ['#2b1a14', '#4a2c1c', '#6b4127', '#8a5a35', '#a8764a']).map(c => lift(C(c), 1.08)));
  const pw = (o.pw ?? 6) * K, len = (o.len ?? 40) * K;
  return new Field(W, H).run((x, y, out) => {
    const row = Math.floor(y / pw), yy = y - row * pw, off = hh(row, 0, s) * W, xx = ((x + off) % W + W) % W, seg = Math.floor(xx / len), sx = xx - seg * len;
    const u = x / W, v = y / H, id = hh(row, seg, s);
    const g = tfbm(u * 1, v, 6, s + 2, 4, 48), grain = Math.sin(v * H * .35 + g * 14 + id * 20);
    let v0 = .42 + (id - .5) * .35 + (g - .5) * .4 + grain * .07;
    let hgt = .5 + grain * .05;
    const e = Math.min(yy, pw - yy), es = Math.min(sx, len - sx);
    if (e < .7 * K || (es < .5 * K && pw < H)) { v0 = .04; hgt = 0; }
    else if (e < 1.6 * K) { v0 -= .1; hgt = .3; }
    if (o.nails !== false && pw < H && (Math.abs(sx - 3 * K) < .6 * K || Math.abs(sx - (len - 3 * K)) < .6 * K) && Math.abs(yy - pw / 2) < .6 * K) { out.c = [70, 66, 70]; out.h = .7; out.r = .4; return; }
    out.c = R(v0); out.h = hgt; out.r = .78;
  }).canvas(w / 24, 1.4);
});

// —— grass and earth ——
export const ground = memo('ground', function (w, h, o = {}) {
  const W = w * K, H = h * K, s = o.seed ?? 13, G = sramp((o.grass ?? ['#0f1a14', '#1a2b1c', '#27402a', '#3a5a36', '#557a46']).map(C)), D = sramp((o.dirt ?? ['#1d1611', '#33271c', '#4d3b28', '#6a5236']).map(C));
  const mask = o.mask ?? (() => 1);
  return new Field(W, H).run((x, y, out) => {
    const u = x / W, v = y / H, m = mask(u, v) + (tfbm(u, v, 6, s, 4) - .5) * .8, n = tfbm(u, v, 40, s + 2, 3), bl = tfbm(u, v, 160, s + 4, 1);
    if (m > .5) { out.c = G(.3 + n * .5 + bl * .3); out.h = bl * .6 + n * .3; out.r = .95; return; }
    out.c = D(.3 + n * .5); out.h = n * .4; out.r = .97;
  }).canvas(w / 24, 1.5);
});
