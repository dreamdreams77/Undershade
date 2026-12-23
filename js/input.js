// Keyboard and touch. Touch: drag anywhere on the left part of the screen for a floating stick; buttons on the right.
export class Input {
  constructor(el, ui) {
    this.keys = new Set(); this.stick = { x: 0, y: 0, id: null, ox: 0, oy: 0 }; this.pressed = new Set(); this.touchUsed = false;
    addEventListener('keydown', e => { if (e.repeat) return; const k = e.key.toLowerCase(); this.keys.add(k);
      if (['e', ' ', 'enter'].includes(k)) this.pressed.add('act'); if (['q', 'shift', 'x', 'f'].includes(k)) this.pressed.add('sink'); if (k === 'g' || k === 'r') this.pressed.add('glass'); if (k === 'c' || k === 'h') this.pressed.add('dim'); if (k === 'j') this.pressed.add('journal');
      if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault(); });
    addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    addEventListener('blur', () => this.keys.clear());
    const base = ui.stickBase, knob = ui.stickKnob, R = 56;
    el.addEventListener('pointerdown', e => {
      if (e.pointerType === 'mouse' || this.stick.id !== null) return;
      if (e.clientX > innerWidth * .62 && e.clientY > innerHeight * .45) return;
      this.touchUsed = true; this.stick.id = e.pointerId; this.stick.ox = e.clientX; this.stick.oy = e.clientY; this.stick.x = this.stick.y = 0;
      base.style.transform = `translate(${e.clientX - 60}px, ${e.clientY - 60}px)`; base.classList.add('on'); knob.style.transform = 'translate(0,0)';
      el.setPointerCapture?.(e.pointerId); e.preventDefault();
    });
    el.addEventListener('pointermove', e => {
      if (e.pointerId !== this.stick.id) return;
      let dx = e.clientX - this.stick.ox, dy = e.clientY - this.stick.oy; const d = Math.hypot(dx, dy);
      if (d > R) { dx *= R / d; dy *= R / d; }
      this.stick.x = dx / R; this.stick.y = dy / R; knob.style.transform = `translate(${dx}px, ${dy}px)`; e.preventDefault();
    });
    const end = e => { if (e.pointerId !== this.stick.id) return; this.stick.id = null; this.stick.x = this.stick.y = 0; base.classList.remove('on'); };
    el.addEventListener('pointerup', end); el.addEventListener('pointercancel', end);
    for (const [btn, name] of [[ui.btnAct, 'act'], [ui.btnSink, 'sink'], [ui.btnGlass, 'glass'], [ui.btnDim, 'dim']]) { if (!btn) continue;
      btn.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); this.touchUsed = this.touchUsed || e.pointerType !== 'mouse'; this.pressed.add(name); btn.classList.add('down'); });
      const up = () => btn.classList.remove('down'); btn.addEventListener('pointerup', up); btn.addEventListener('pointerleave', up);
    }
  }
  move() {
    let x = 0, y = 0; const K = this.keys;
    if (K.has('a') || K.has('arrowleft')) x -= 1; if (K.has('d') || K.has('arrowright')) x += 1;
    if (K.has('w') || K.has('arrowup')) y -= 1; if (K.has('s') || K.has('arrowdown')) y += 1;
    if (x || y) { const d = Math.hypot(x, y); return { x: x / d, y: y / d }; }
    const s = this.stick, m = Math.hypot(s.x, s.y); if (m < .18) return { x: 0, y: 0 };
    const k = Math.min(1, (m - .18) / .7) / m; return { x: s.x * k, y: s.y * k };
  }
  take(name) { const h = this.pressed.has(name); this.pressed.delete(name); return h; }
  clear() { this.pressed.clear(); }
}
