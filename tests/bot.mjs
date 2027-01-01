// Plays the games the way a person does: points, presses one button, sees only what is on screen, and reacts late.
import { Powers } from '../src/powers.js'; import { Puppet } from '../src/puppet.js'; import { Arcade } from '../src/arcade.js';
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), delay = (n, f) => { const q = []; return v => { q.push(f(v)); return q.length > n ? q.shift() : null; }; };
// each returns where to point, and may press the power button
export const BRAIN = {
  rings: (G, me) => { const o = G.list.find(o => !o.passed); if (!o) return { x: 0, y: 0.2 }; return { x: clamp((o.x - G.x) * 1.5, -1, 1) * me.A, y: 0.2 }; },
  storm: (G, me) => { const d = G.list.slice().sort((a, b) => b.age / b.fuse - a.age / a.fuse)[0]; return d ? { x: d.hx, y: d.hy, press: !me.zap } : null; },
  ghost: (G, me) => { const b = G.beam, w = G.warn, soon = (w && w.k > 0.45) || (b && !b.s.safe && !b.s.hit), s = G.stars_[0]; return { ...(s ? { x: s.x, y: s.y } : { x: 0, y: -0.6 }), press: soon !== me.vanished }; },
  stop: (G, me) => { if (G.still) { const b = G.list.filter(b => b.y < 0.95 && b.y > -0.8).sort((a, c) => Math.abs(a.x - me.x) - Math.abs(c.x - me.x))[0]; return b ? { x: b.x, y: b.y } : null; } const L = G.list.filter(b => b.y > -0.4), risk = x => L.reduce((s, b) => { const t = Math.max(0, (b.y - 0.4) / -b.vy), d = Math.min(...[0, 0.15, 0.4].map(q => Math.abs(b.x + b.vx * (t + q * 0.5) - x))); return s + (d < 0.42 ? (0.42 - d) * 3 / (0.4 + t) : 0); }, L.some(b => b.y < 0.5 && (b.x - me.x) * (b.x - x) < 0) ? 3 : Math.abs(x) * 0.12 + Math.abs(x - me.x) * 0.1); let best = me.x, r = 9; for (let x = -me.A * 0.8; x <= me.A * 0.8; x += 0.05) { const q = risk(x); if (q < r) { r = q; best = x; } } return { x: best, y: -0.6, press: G.charge > 0 && L.filter(b => b.y < 0.95 && Math.abs(b.x - me.x) < 0.45).length > (me.A < 0.8 ? 0 : 1) }; },
  crew: (G, me) => { if (G.rest > 0) return null; const open = G.pads.filter(p => !me.clones.some(x => Math.abs(x - p.x) < G.tol)); if (!open.length) return null; const t = open.sort((a, b) => Math.abs(a.x - me.x) - Math.abs(b.x - me.x))[0]; return { x: me.taking ? me.x : t.x, y: -0.5, press: open.length > 1 && !me.taking && Math.abs(me.x - t.x) < G.tol * 0.5 }; },
};
export function play(kind, seed, { A = 16 / 9, idle = false, hold = false, lag = 0.2, fps = 30, slip = 0 } = {}) {
  const P = new Powers(), U = new Puppet(), R = new Arcade({ list: [kind], seed, A }); U.aspect = A; U.aim = { x: 0, y: -0.5 }; let cool = 0, press = 0, log = []; const dt = 1 / fps, see = delay(Math.round(lag * fps), G => BRAIN[kind](G, { A, x: U.cx, zap: P.zap.on, vanished: P.vanished, clones: P.clones.filter(c => !c.taking && !c.dying).map(c => c.x), taking: !!P.taking }));
  for (let i = 0; i < 90 * fps && R.phase !== 'result'; i++) {
    if (R.phase === 'play' && !idle) { const a = see(R.game); cool -= dt; if (a) { if (a.x !== undefined) { U.aim.x += (a.x - U.aim.x) * Math.min(1, dt * 9); U.aim.y += (a.y - U.aim.y) * Math.min(1, dt * 9); } if (a.press && cool <= 0 && Math.random() >= slip) { P.press(R.info.power); press++; cool = Math.max(0.45, lag + 0.25); } } } if (hold && R.phase === 'play' && !P.active(R.info.power)) P.press(R.info.power);
    const want = P.fly.on ? 'fly' : P.zap.on ? 'lightning' : kind === 'ghost' || (kind === 'stop' && P.stopped) ? 'reach' : ''; U.move(dt, want); P.update(dt, [], U.body(), true); for (const e of P.events.splice(0)) R.heard(e); R.update(dt, P); log.push(...R.events.splice(0)); }
  return { ...R.turn, log, press, game: R.game, P, R };
}
