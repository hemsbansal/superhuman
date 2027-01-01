// The drawn hero's body, without the drawing. You lead it with one point (mouse, finger or arrow keys). Also plays in Node for tests.
const mix = (a, b, k) => a + (b - a) * k, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export class Puppet {
  constructor() { this.t = 0; this.px = 0; this.goal = 0; this.aspect = 16 / 9; this.aim = null; this.side = 1; this.pose = { l: [-13, 88], r: [13, 88], o: 0 }; }
  get cx() { return this.px * this.aspect; } // world units, frame is 2 high
  body() { const X = this.cx, w = ([x, y]) => ({ x: X + x / 50, y: 1 - y / 50 }), h = this.pose, tips = s => { const [x, y] = h[s], c = w([x, y]), k = s === 'l' ? 1 : -1; return [-0.5, -0.25, 0, 0.25, 0.5].map(a => { const q = this.want === 'lightning' ? a : a + Math.PI / 2 * k; return { x: c.x + k * Math.cos(q) * 0.13, y: c.y + Math.sin(q) * 0.13 }; }); }; return { ls: w([-11, 47]), rs: w([11, 47]), lw: Object.assign(w(h.l), { tips: tips('l') }), rw: Object.assign(w(h.r), { tips: tips('r') }), head: { x: X, y: 0.4, r: 0.17 } }; }
  // want: what the arms do. aim: where the player points, in world units (games only)
  move(dt, want) {
    this.t += dt; this.want = want; const S = Math.sin, t = this.t, a = this.aim;
    if (a) { const reach = want === 'reach'; if (reach && Math.abs(a.x - this.cx) > 0.12) this.side = a.x > this.cx ? 1 : -1; const off = reach ? this.side * Math.min(0.34, this.aspect * 0.4) : 0; this.goal = want === 'fly' ? 0 : clamp((a.x - off) / this.aspect, -0.86, 0.86); }
    this.px += (this.goal - this.px) * Math.min(1, dt * (a ? 6 : 3.5)); const ay = a ? clamp((1 - a.y) * 50, 8, 84) : 52, tilt = a && want === 'fly' ? clamp(a.x / (this.aspect * 0.55), -1, 1) * 15 : 0;
    const G = want === 'fly' ? { l: [-43, 45 + tilt * -1 * -1 + (a ? 0 : S(t * 1.7) * 3 - S(t * 0.6) * 5)], r: [43, 45 - tilt * -1 * -1 + (a ? 0 : S(t * 0.6) * 5 - S(t * 1.7) * 2)], o: 1 } : want === 'lightning' ? { l: [-25 - S(t * 1.3) * (a ? 2 : 6), ay - 2 + S(t * 2) * 2], r: [25 + S(t * 1.3) * (a ? 2 : 6), ay - 2 - S(t * 2.3) * 2], o: 2 } : want === 'freeze' ? { l: [-14, 86], r: [21, 36], o: 1 } : want === 'clone' ? { l: [-24 - S(t * 5) * 5, 26 + Math.cos(t * 5) * 4], r: [24 + S(t * 5 + 1) * 5, 27 + Math.cos(t * 5) * 5], o: 1 } : { l: [-15, 84 + S(t) * 0.8], r: [16 + S(t * 0.8), 82 - S(t) * 0.8], o: 0 };
    if (want === 'fly' && a) { G.l[1] = 45 - tilt; G.r[1] = 45 + tilt; }
    if (want === 'reach' && a) { const s = this.side > 0 ? 'r' : 'l', sx = this.side * 11, x = (a.x - this.cx) * 50 - sx, y = ay - 49, d = Math.hypot(x, y) || 1, k = Math.min(1, 40 / d); G[s] = [sx + x * k, 49 + y * k]; G.o = 1; }
    const P = this.pose, k = Math.min(1, dt * (a ? 11 : 6)); for (const s of ['l', 'r']) for (const i of [0, 1]) P[s][i] = mix(P[s][i], G[s][i], k); P.o = G.o;
  }
}
