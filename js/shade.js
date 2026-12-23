// The shadow grid: where lamplight is blocked, the underside has ground.
// The town is sampled on a flat grid (12 cells per metre). For each lit lamp, every cell in range is either seen by the lamp
// (lit, with a falloff) or blocked by an occluder box (shadow). A cell is underside ground when some lamp's shadow covers it
// and no lamp sees it. Wick's own lantern never counts. The same grid drives the water's lamplight and the underside drawing,
// so what you see is what you can walk on.
import * as THREE from 'three';

const BIT = { amber: 1, rose: 2, sea: 4 };
export class ShadeGrid {
  constructor(o) {
    this.x0 = o.x0; this.z0 = o.z0; this.ppm = o.ppm ?? 12;
    this.W = Math.round((o.x1 - o.x0) * this.ppm); this.H = Math.round((o.z1 - o.z0) * this.ppm);
    const N = this.W * this.H;
    this.surf = new Float32Array(N); this.water = new Uint8Array(N); this.solid = new Uint8Array(N);
    this.shadow = new Uint8Array(N); this.other = new Uint8Array(N); this.lit = new Float32Array(N);
    this.occ = []; this.glass = 'amber'; this._full = true;       // {b:[x0,y0,z0,x1,y1,z1], walk:boolean}
    this.lamps = [];     // {p:Vector3, R, on, vis:Float32Array|null, blk:Uint8Array|null, dirty}
    this.data = new Uint8Array(N * 4);
    this.tex = new THREE.DataTexture(this.data, this.W, this.H, THREE.RGBAFormat);
    this.tex.magFilter = this.tex.minFilter = THREE.NearestFilter; this.tex.flipY = false;
    this.surfaceAt = o.surfaceAt; this.waterAt = o.waterAt;
    for (let j = 0; j < this.H; j++) for (let i = 0; i < this.W; i++) {
      const x = this.x0 + (i + .5) / this.ppm, z = this.z0 + (j + .5) / this.ppm, k = j * this.W + i;
      this.surf[k] = this.surfaceAt(x, z); this.water[k] = this.waterAt(x, z) ? 1 : 0;
    }
  }
  addBox(b, o = {}) { const e = { b, walk: !!o.walk, cast: o.cast !== false, only: o.only || null }; this.occ.push(e);
    if (!o.walk) {   // footprint blocks walking
      const i0 = Math.max(0, Math.floor((b[0] - this.x0) * this.ppm)), i1 = Math.min(this.W - 1, Math.ceil((b[3] - this.x0) * this.ppm) - 1);
      const j0 = Math.max(0, Math.floor((b[2] - this.z0) * this.ppm)), j1 = Math.min(this.H - 1, Math.ceil((b[5] - this.z0) * this.ppm) - 1);
      for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) this.solid[j * this.W + i] = 1;
    }
    return e; }
  addLamp(p, R, col = 'amber') { const L = { p: p.clone(), R, col, on: false, vis: null, blk: null, dirty: true }; this.lamps.push(L); return L; }
  idx(x, z) { const i = Math.floor((x - this.x0) * this.ppm), j = Math.floor((z - this.z0) * this.ppm); if (i < 0 || j < 0 || i >= this.W || j >= this.H) return -1; return j * this.W + i; }
  surfAt(x, z) { const k = this.idx(x, z); return k >= 0 ? this.surf[k] : 0; }
  // the ground moved (water rose or fell): recompute heights and water in a box, and every lamp that reaches it
  resurf(x0, z0, x1, z1) {
    const i0 = Math.max(0, Math.floor((x0 - this.x0) * this.ppm)), i1 = Math.min(this.W - 1, Math.ceil((x1 - this.x0) * this.ppm));
    const j0 = Math.max(0, Math.floor((z0 - this.z0) * this.ppm)), j1 = Math.min(this.H - 1, Math.ceil((z1 - this.z0) * this.ppm));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) { const x = this.x0 + (i + .5) / this.ppm, z = this.z0 + (j + .5) / this.ppm, k = j * this.W + i; this.surf[k] = this.surfaceAt(x, z); this.water[k] = this.waterAt(x, z) ? 1 : 0; }
    for (const L of this.lamps) if (L.p.x + L.R > x0 && L.p.x - L.R < x1 && L.p.z + L.R > z0 && L.p.z - L.R < z1) L.dirty = true;
    this._extra = [i0, i1, j0, j1]; this._force = true; }
  // other[] holds one bit for each glass colour whose shadow covers the cell (amber 1, rose 2, sea-blue 4), the worn colour left out
  isOther(x, z) { const k = this.idx(x, z); return k >= 0 && this.other[k] !== 0; }
  holdsFor(x, z, col) { const k = this.idx(x, z); if (k < 0) return false; return col === this.glass ? this.shadow[k] === 1 : (this.other[k] & (BIT[col] || 0)) !== 0; }
  isShadow(x, z) { const k = this.idx(x, z); return k >= 0 && this.shadow[k] === 1; }
  isLand(x, z) { const k = this.idx(x, z); return k >= 0 && !this.water[k] && !this.solid[k]; }
  litAt(x, z) { const k = this.idx(x, z); return k >= 0 ? this.lit[k] : 0; }

  _lamp(L) {
    const N = this.W * this.H; L.vis = L.vis || new Float32Array(N); L.blk = L.blk || new Uint8Array(N); L.vis.fill(0); L.blk.fill(0);
    const { x: lx, y: ly, z: lz } = L.p, R = L.R, R2 = R * R;
    // occluders that can matter for this lamp
    const os = this.occ.filter(o => o.cast && (!o.only || o.only === L) && o.b[3] > lx - R && o.b[0] < lx + R && o.b[5] > lz - R && o.b[2] < lz + R).map(o => o.b);
    const n = os.length, B = new Float32Array(n * 6); os.forEach((b, i) => B.set(b, i * 6));
    const i0 = Math.max(0, Math.floor((lx - R - this.x0) * this.ppm)), i1 = Math.min(this.W - 1, Math.ceil((lx + R - this.x0) * this.ppm));
    const j0 = Math.max(0, Math.floor((lz - R - this.z0) * this.ppm)), j1 = Math.min(this.H - 1, Math.ceil((lz + R - this.z0) * this.ppm));
    for (let j = j0; j <= j1; j++) {
      const z = this.z0 + (j + .5) / this.ppm;
      for (let i = i0; i <= i1; i++) {
        const x = this.x0 + (i + .5) / this.ppm, k = j * this.W + i, y = this.surf[k] + .04;
        const dx = lx - x, dy = ly - y, dz = lz - z, d2 = dx * dx + dy * dy + dz * dz;
        if (d2 > R2) continue;
        let hit = false;
        for (let q = 0; q < n && !hit; q++) {
          const o = q * 6; let t0 = 0, t1 = 1, a, b;
          // slab test of the segment cell → lamp against the box
          if (Math.abs(dx) < 1e-9) { if (x < B[o] || x > B[o + 3]) continue; } else { a = (B[o] - x) / dx; b = (B[o + 3] - x) / dx; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
          if (Math.abs(dy) < 1e-9) { if (y < B[o + 1] || y > B[o + 4]) continue; } else { a = (B[o + 1] - y) / dy; b = (B[o + 4] - y) / dy; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
          if (Math.abs(dz) < 1e-9) { if (z < B[o + 2] || z > B[o + 5]) continue; } else { a = (B[o + 2] - z) / dz; b = (B[o + 5] - z) / dz; if (a > b) { const t = a; a = b; b = t; } if (a > t0) t0 = a; if (b < t1) t1 = b; if (t0 > t1) continue; }
          hit = true;
        }
        if (hit) L.blk[k] = 1;
        else { const f = 1 - Math.sqrt(d2) / R; L.vis[k] = f * f * (3 - 2 * f); }
      }
    }
    L.rect = [i0, i1, j0, j1]; L.dirty = false;
  }
  update() {
    // only the cells a changed lamp covers (before and after the change) are recombined: cheap enough for phones
    let any = false, r = this._full ? [0, this.W - 1, 0, this.H - 1] : this._extra ? this._extra.slice() : null; this._extra = null;
    const grow = q => { if (!q) return; if (!r) r = q.slice(); else { r[0] = Math.min(r[0], q[0]); r[1] = Math.max(r[1], q[1]); r[2] = Math.min(r[2], q[2]); r[3] = Math.max(r[3], q[3]); } };
    for (const L of this.lamps) if (L.dirty || L._was !== L.on) { grow(L.rect); if (L.on) this._lamp(L); else L.dirty = false; grow(L.rect); L._was = L.on; any = true; }
    if (!any && !this._force) return false;
    this._force = false; this._full = false; if (!r) return false;
    // shadows hold only in the colour of Wick's lantern glass: rose lamps make rose shadows, and only rose light can break them
    // the other glass's shadows are kept too, so the underside can show them faintly (R = 70) where a swap would hold
    const N = this.W * this.H, D = this.data, on = this.lamps.filter(L => L.on), mine = on.filter(L => L.col === this.glass);
    const others = Object.keys(BIT).filter(c => c !== this.glass).map(c => [BIT[c], on.filter(L => L.col === c)]).filter(o => o[1].length);
    for (let j = r[2]; j <= r[3]; j++) for (let k = j * this.W + r[0], ke = j * this.W + r[1]; k <= ke; k++) {
      let v = 0, vm = 0, b = 0, so = 0; for (const L of mine) { const q = L.vis[k]; if (q > vm) vm = q; b |= L.blk[k]; } v = vm;
      for (const [bit, ls] of others) { let vo = 0, bo = 0; for (const L of ls) { const q = L.vis[k]; if (q > vo) vo = q; bo |= L.blk[k]; } if (vo > v) v = vo; if (bo && vo === 0) so |= bit; }
      const sh = b && vm === 0 ? 1 : 0; this.shadow[k] = sh; this.other[k] = so; this.lit[k] = v;
      const o = k * 4; D[o] = sh ? 255 : so ? 70 : 0; D[o + 1] = Math.min(255, v * 255) | 0; D[o + 2] = this.water[k] * 255; D[o + 3] = Math.max(0, Math.min(255, (this.surf[k] + 2) / 8 * 255 + .5)) | 0;   // A = ground height, -2..6 m
    }
    this.tex.needsUpdate = true; return true;
  }
  setGlass(c) { if (c !== this.glass) { this.glass = c; this._force = true; this._full = true; } }
  setLamp(L, on, p) { if (p) { if (!L.p.equals(p)) L.dirty = true; L.p.copy(p); } if (L.on !== on) { L.on = on; L.dirty = true; this._force = true; } if (L.dirty) this._force = true; }
  // uniforms for shaders that read the grid
  get uniforms() { return { uGrid: { value: this.tex }, uGMin: { value: new THREE.Vector2(this.x0, this.z0) }, uGSize: { value: new THREE.Vector2(this.W / this.ppm, this.H / this.ppm) } }; }
}
