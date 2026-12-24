// One settings menu, reached from the title screen and the pause menu: music and sound volume, all sound on or off,
// text size, and the game's own toggles (gentle mode, vibration, picture). Each setting keeps its own localStorage key,
// so settings and saves from older versions carry over unchanged.
const $ = id => document.getElementById(id);
const get = (k, d) => { try { const v = localStorage.getItem(k); return v === null ? d : v; } catch (e) { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } };
export const SIZES = [['Small', .9], ['Normal', 1], ['Large', 1.15], ['Larger', 1.3]];
export function textSize() { const v = parseFloat(get('undershade.text', '1')); return SIZES.some(s => s[1] === v) ? v : 1; }
export function applyTextSize(v) { document.documentElement.style.setProperty('--ts', String(v)); }
applyTextSize(textSize());   // before the first frame, so the title already reads at the chosen size

// o: { sfx, toggles: [{ id, get(), set(on), text(on) }], onMute(muted) }
export function makeSettings(o) {
  const { sfx } = o, card = $('setcard'); let from = null;
  // volumes are 0..100 on the sliders; the sound code turns them into a curve that feels even to the ear
  const vol = k => { const v = Math.round(+get('undershade.vol.' + k, '100')); return v >= 0 && v <= 100 ? v : 100; };
  for (const k of ['music', 'sound']) {
    const el = $('vol' + k), out = $('vol' + k + 'v'), show = v => { out.textContent = v ? v + '%' : 'Off'; el.style.setProperty('--p', v + '%'); };
    el.value = vol(k); show(+el.value); sfx.setVolume(k, el.value / 100);
    el.addEventListener('input', () => { sfx.start(); sfx.setVolume(k, el.value / 100); show(+el.value); put('undershade.vol.' + k, el.value); });
    if (k === 'sound') el.addEventListener('change', () => sfx.play('take'));   // a little tick so you hear the new level
  }
  const muteBtn = $('setmute'), showMute = () => { muteBtn.textContent = sfx.muted ? 'Off' : 'On'; muteBtn.classList.toggle('on', !sfx.muted); muteBtn.setAttribute('aria-pressed', String(!sfx.muted)); };
  function setMuted(m) { sfx.setMuted(m); put('undershade.mute', m ? '1' : '0'); showMute(); if (o.onMute) o.onMute(m); }
  if (get('undershade.mute', '0') === '1') setMuted(true); else showMute();
  muteBtn.addEventListener('click', () => { sfx.start(); setMuted(!sfx.muted); });
  // text size: four steps, shown as they'll read
  const seg = $('tsize'), cur = textSize();
  seg.innerHTML = SIZES.map(([n, v]) => `<button type="button" data-v="${v}" style="font-size:${Math.round(15 * v)}px" class="${v === cur ? 'on' : ''}" aria-pressed="${v === cur}">${n}</button>`).join('');
  seg.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const v = +b.dataset.v; applyTextSize(v); put('undershade.text', String(v));
    seg.querySelectorAll('button').forEach(x => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', String(x === b)); }); });
  for (const t of o.toggles) { const b = $(t.id); if (!b) continue; const show = () => { const on = t.get(); b.textContent = t.text ? t.text(on) : on ? 'On' : 'Off'; b.classList.toggle('on', on); b.setAttribute('aria-pressed', String(on)); };
    show(); b.addEventListener('click', () => { t.set(!t.get()); show(); }); t.show = show; }
  function open(fromCard) { from = fromCard || null; if (from) from.classList.remove('on'); o.toggles.forEach(t => t.show && t.show()); showMute(); card.classList.add('on'); setTimeout(() => $('volmusic').focus(), 50); }
  function close() { if (!card.classList.contains('on')) return; card.classList.remove('on'); if (from) { from.classList.add('on'); const f = from.querySelector('.btn:not([hidden])'); if (f) setTimeout(() => f.focus(), 50); } from = null; }
  $('setok').addEventListener('click', close);
  // while the menu is open, keys belong to it: Escape closes it, and nothing reaches the game (Enter and arrows still work the focused control)
  addEventListener('keydown', e => { if (!card.classList.contains('on')) return; if (e.key === 'Escape') { e.preventDefault(); close(); } e.stopImmediatePropagation(); }, true);
  return { open, close, isOpen: () => card.classList.contains('on'), setMuted, toggleMute: () => setMuted(!sfx.muted) };
}
