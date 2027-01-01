// The powers and the moves that start them. No DOM, so it runs in Node for tests.
// Units: the screen is 2 high, centre 0,0, y up. The picture is mirrored, like a mirror on the wall.
const hy = Math.hypot, d3 = (a, b) => hy(a.x - b.x, a.y - b.y, (a.z || 0) - (b.z || 0)), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), ease = (v, to, k) => v + (to - v) * Math.min(1, k);
export const MAXCLONES = 4, MAXFROZEN = 2, TAKE = 3, NAMES = ['vanish', 'freeze', 'clone', 'lightning', 'fly'];
export function readHand(lm) {
  const palm = Math.max(1e-4, d3(lm[0], lm[9]), d3(lm[5], lm[17]) * 1.25), bend = (t, p) => d3(lm[t], lm[0]) / Math.max(1e-4, d3(lm[p], lm[0])), b = [bend(8, 6), bend(12, 10), bend(16, 14), bend(20, 18)], up = (lm[9].y - lm[0].y) / palm, fist = b.every(v => v < 1.02);
  const V = b[0] > 1.1 && b[1] > 1.1 && b[2] < 1.06 && b[3] < 1.06 && d3(lm[8], lm[12]) / palm > 0.28 && up > 0.35, open = b.filter(v => v > 1.1).length >= 4;
  return { palm, fist, V, open, stop: open && up > 0.6, x: (lm[0].x + lm[9].x) / 2, y: (lm[0].y + lm[9].y) / 2, tips: [4, 8, 12, 16, 20].map(i => ({ x: lm[i].x, y: lm[i].y })) };
}
// Arms stretched out to the sides? Returns how much they tilt, or null.
export function readArms(b, loose) {
  if (!b) return null; const [L, R] = b.lw.x < b.rw.x ? [b.lw, b.rw] : [b.rw, b.lw], sw = Math.max(0.08, Math.abs(b.ls.x - b.rs.x), b.head ? b.head.r * 1.3 : 0), mid = (b.ls.y + b.rs.y) / 2, span = R.x - L.x, cx = (b.ls.x + b.rs.x) / 2;
  if (span < sw * (loose ? 1.9 : 2.7) || L.x > cx - sw * 0.8 || R.x < cx + sw * 0.8) return null; const h = (L.y + R.y) / 2 - mid; if (Math.abs(h) > sw * (loose ? 1.6 : 0.85)) return null; const tilt = Math.atan2(R.y - L.y, span); return Math.abs(tilt) > 0.8 ? null : { tilt };
}
const NEED = { freeze: 0.8, clone: 0.7, clear: 0.6, fly: 0.9 };
export class Powers {
  constructor() { this.t = 0; this.uid = 1; this.events = []; this.cloak = 0; this.vanished = false; this.dir = 1; this.frozen = []; this.clones = []; this.zap = { on: false, k: 0, a: null, b: null, until: 0, near: 0, lost: 0 }; this.fly = { on: false, lift: 0, bank: 0, lock: false, down: 0 }; this.hands = new Map(); this.hold = { type: '', k: 0, x: 0, y: 0, latch: '', off: 0 }; this.quiet = 0; this.body = null; this.allow = null; this.nudge = 0; this.film = TAKE; this.lead = 0.9; this.most = MAXCLONES; }
  can(n) { return !this.allow || !!this.allow(n); }
  rest() { this.vanished = false; this.clear(); this.flight(false); this.zap.until = 0; this.hold.type = ''; this.hold.k = 0; this.allow = null; this.nudge = 0; this.film = TAKE; this.lead = 0.9; this.most = MAXCLONES; }
  emit(type, o) { this.events.push({ type, ...o }); }
  get stopped() { return this.frozen.some(f => !f.dying); } get taking() { return this.clones.find(c => c.taking); }
  at() { const b = this.body; return b && b.head ? { x: b.head.x, y: b.head.y - b.head.r * 2, r: b.head.r } : { x: 0, y: 0, r: 0.2 }; }
  vanish(dir = 1) { this.vanished = !this.vanished; this.dir = dir; this.emit('vanish', { on: this.vanished }); }
  freeze(p) { const live = this.frozen.filter(f => !f.dying); if (live.length >= MAXFROZEN) this.shatter(live[0]); const f = { id: this.uid++, t: 0, dying: false, gone: 0, ...this.at() }; this.frozen.push(f); this.emit('freeze', { id: f.id, x: p ? p.x : f.x, y: p ? p.y : f.y }); }
  shatter(o) { if (!o.dying) { o.dying = true; this.emit('shatter', { id: o.id, x: o.x, y: o.y }); } }
  clone() { if (this.taking) return; const live = this.clones.filter(c => !c.dying); if (live.length >= this.most) this.shatter(live[0]); const c = { id: this.uid++, t: -this.lead, film: this.film, taking: true, dying: false, gone: 0, play: 0, ...this.at() }; this.clones.push(c); this.emit('clone', { id: c.id }); }
  clear() { let n = 0; for (const o of [...this.frozen, ...this.clones]) if (!o.dying && !o.taking) { this.shatter(o); n++; } if (n) this.emit('clear'); return n; }
  flight(on, lock = false) { const F = this.fly; if (F.on === on) return; F.on = on; F.lock = on && lock; F.down = 0; this.emit(on ? 'fly' : 'land'); }
  press(name) { if (!this.can(name)) return; if (name === 'vanish') this.vanish(this.dir * -1); else if (name === 'freeze') this.freeze(); else if (name === 'clone') this.clone(); else if (name === 'lightning') this.zap.until = this.zap.until > this.t ? 0 : this.t + 6; else if (name === 'fly') this.flight(!this.fly.on, true); }
  active(n) { return n === 'vanish' ? this.vanished : n === 'freeze' ? this.stopped : n === 'clone' ? this.clones.some(c => !c.dying) : n === 'lightning' ? this.zap.on : this.fly.on; }
  track(list) {
    const seen = new Set(); for (const o of list) { seen.add(o.id); let h = this.hands.get(o.id); if (!h) this.hands.set(o.id, h = { path: [], v: 0 }); const r = readHand(o.lm); if (h.seen !== undefined && this.t > h.seen) h.v = ease(h.v, hy(r.x - h.x, r.y - h.y) / (this.t - h.seen), 0.4); Object.assign(h, r, { id: o.id, seen: this.t }); const hx = this.body && this.body.head ? this.body.head.x : null; h.path.push({ x: r.x, y: r.y, b: hx, t: this.t }); h.path = h.path.filter(p => p.t > this.t - 0.5);
      // a fast sideways sweep, seen in at least 4 pictures: the head is only measured in every other one, so on a slow machine walking would look like a swipe
      if (this.quiet <= 0 && !this.zap.on && !this.fly.on && list.length < 3 && this.can('vanish')) { let hit = 0; for (const p of h.path.slice(0, -3)) { const dx = r.x - p.x, dy = r.y - p.y; if (Math.abs(dx) > 0.85 && Math.abs(dy) < Math.abs(dx) * 0.5 && (hx === null || p.b === null || (Math.abs(dx - (hx - p.b)) > 0.75 && Math.abs(hx - p.b) < 0.3))) hit = Math.sign(dx); } if (hit) { h.path = []; this.quiet = 1.1; this.vanish(hit); } } }
  }
  update(dt, list = [], body = null, fresh = true) {
    this.t += dt; this.quiet -= dt; if (fresh) { this.body = body; this.track(list); } for (const [id, h] of this.hands) if (h.seen < this.t - 0.4) this.hands.delete(id);
    const H = [...this.hands.values()], F = this.fly, Z = this.zap, arms = readArms(this.body, F.on);
    // flying: arms out to rise, arms down to land
    if (F.on) { if (arms) { F.down = 0; F.bank = ease(F.bank, this.nudge ? -this.nudge * 0.6 : clamp(arms.tilt * 1.5, -0.7, 0.7), dt * 4); if (F.lock && this.t > 0) F.held = true; } else { F.bank = ease(F.bank, -this.nudge * 0.6, dt * (this.nudge ? 4 : 2)); if ((!F.lock || F.held) && !F.stay) F.down += dt; if (F.down > 1.6) this.flight(false); } } else { F.held = false; F.bank = ease(F.bank, 0, dt * 2); }
    F.lift = clamp(F.lift + dt * (F.on ? 1 / 3.4 : -1 / 2.2), 0, 1);
    // lightning: two open hands near each other
    const two = H.length >= 2 && !H[0].fist && !H[1].fist && !H[0].V && !H[1].V ? H.slice(0, 2).sort((a, b) => a.x - b.x) : null, gap = two ? hy(two[0].x - two[1].x, two[0].y - two[1].y) : 9; Z.near = two && this.can('lightning') && gap < 1.35 && !(arms && !F.on) ? Z.near + dt : 0; const held = Z.on && two && gap < 2, was = Z.on, forced = Z.until > this.t;
    if (two) { Z.a = two[0].tips; Z.b = two[1].tips; Z.lost = 0; } else Z.lost += dt; if ((!two && Z.lost > 0.15) && forced && this.body) { const b = this.body, [l, r] = b.lw.x < b.rw.x ? [b.lw, b.rw] : [b.rw, b.lw]; Z.a = l.tips || [l]; Z.b = r.tips || [r]; }
    Z.on = !!(Z.a && (forced || Z.near > 0.25 || held || (Z.on && !two && Z.lost < 0.35 && Z.until < this.t && this.t - (Z.since || 0) > 0.2))); if (Z.on && !was) { Z.since = this.t; this.emit('zap'); } if (was && !Z.on) this.emit('thunder', { x: (Z.a[0].x + Z.b[0].x) / 2, y: (Z.a[0].y + Z.b[0].y) / 2 }); Z.k = clamp(Z.k + dt * (Z.on ? 3 : -4), 0, 1);
    // moves you hold still for a moment
    let type = '', p = null; const calm = this.quiet <= 0 && !Z.on; if (calm && !F.on && arms) { type = 'fly'; p = this.at(); } else if (calm && H.length) { const v = H.find(h => h.V && h.v < 1), up = H.filter(h => h.stop), s = up.length === 1 && up[0].v < 0.5 && up[0], f = H.find(h => h.fist && h.v < 1), some = this.frozen.some(o => !o.dying) || this.clones.some(o => !o.dying && !o.taking); if (v && !this.taking) { type = 'clone'; p = v; } else if (s && !this.taking) { type = 'freeze'; p = s; } else if (f && some) { type = 'clear'; p = f; } }
    if (type && !this.can(type)) type = ''; const h = this.hold; if (h.latch) { h.off = type === h.latch ? 0 : h.off + dt; if (h.off > 0.4) h.latch = ''; if (type === h.latch) type = ''; }
    if (type && type === h.type) { h.k += dt / NEED[type]; h.x = p.x; h.y = p.y; h.r = p.palm || 0.2; if (h.k >= 1) { h.latch = type; h.off = 0; h.type = ''; h.k = 0; if (type === 'fly') this.flight(true); else if (type === 'clone') this.clone(); else if (type === 'freeze') this.freeze(p); else this.clear(); } } else if (type && h.k <= 0.02) { h.type = type; h.k = 0.021; h.x = p.x; h.y = p.y; h.r = p.palm || 0.2; } else { h.k = Math.max(0, h.k - dt * 3); if (!h.k) h.type = ''; }
    // copies
    for (const f of this.frozen) { f.t += dt; if (f.dying) f.gone += dt; } this.frozen = this.frozen.filter(f => f.gone < 2.2);
    for (const c of this.clones) { if (c.taking) { const b = c.t; c.t += dt; if (b < 0 && c.t >= 0) { c.x = this.at().x; this.emit('take', { id: c.id }); } if (c.t >= c.film) { c.taking = false; Object.assign(c, { r: this.at().r }); this.emit('taken', { id: c.id }); } } else if (!this.stopped) c.play += dt; if (c.dying) c.gone += dt; } this.clones = this.clones.filter(c => c.gone < 2.2);
    const speed = 1 / 0.9; this.cloak = clamp(this.cloak + dt * (this.vanished ? speed : -speed), 0, 1);
  }
}
