// Your webcam, with you cut out of it, plus your hands and arms.
import { HandLandmarker, ImageSegmenter, PoseLandmarker } from '@mediapipe/tasks-vision'; import { Pack } from './pack.js';
export const cv = (w, h, o) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d', o)]; };
export class Frames {
  constructor() { this.id = 0; this.version = 0; this.shape(16 / 9); }
  shape(a, big = 1280) { this.id = 0; this.aspect = a; const W = a > 1 ? big : Math.round(big * a), H = Math.round(W / a); [this.color, this.cx] = cv(W, H); this.mw = a > 1 ? 240 : Math.round(240 * a); this.mh = Math.round(this.mw / a); [this.hand, this.hx] = cv(this.mw, this.mh); const n = this.mw * this.mh; this.mask = new Uint8Array(n * 4); this.ema = new Float32Array(n); this.known = new Uint8Array(n); this.version++; }
  forget() { this.known.fill(0); this.ema.fill(0); this.version++; }
  // red: you. green: a soft dome for lighting. blue: a wide safety zone around you.
  cutout(read, keep = 0.35) { const { mw: w, mh: h, ema: e, mask: m } = this; let sum = 0; for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const i = y * w + x; e[i] = e[i] * keep + read(x, y) * (1 - keep); sum += e[i]; }
    let a = Float32Array.from(e, v => v > 0.4 ? 1 : 0), b = new Float32Array(a.length); const box = (s, o, n, len, st, ln, r) => { for (let k = 0; k < n; k++) { let q = 0; const at = i => s[k * ln + Math.min(len - 1, Math.max(0, i)) * st]; for (let i = -r; i <= r; i++) q += at(i); for (let i = 0; i < len; i++) { o[k * ln + i * st] = q / (2 * r + 1); q += at(i + r + 1) - at(i - r); } } }, r = Math.round(h / 24); for (let p = 0; p < 2; p++) { box(a, b, h, w, 1, w, r); box(b, a, w, h, w, 1, r); }
    let hid = 0, need = 0; for (let i = 0; i < e.length; i++) { const wide = Math.min(1, a[i] * 9); m[i * 4] = e[i] * 255; m[i * 4 + 1] = Math.sqrt(Math.max(0, a[i] * 2 - 0.75) / 1.25) * 255; m[i * 4 + 2] = wide * 255; m[i * 4 + 3] = 255; if (wide < 0.02 && this.known[i] < 30) this.known[i]++; if (e[i] > 0.5) { need++; if (this.known[i] > 8) hid++; } } this.area = sum / e.length; this.learned = need ? hid / need : 1; }
}
export class Camera {
  constructor(frames) { this.f = frames; this.t = -1; this.slots = []; this.next = 1; this.n = 0; this.cost = 0; this.body = null; this.bodyAt = 0; }
  load() { return this.loading = this.loading || (async () => {
    const [js, wasm, body] = await Promise.all(Pack.NEED.map(k => Pack.get(k))), url = (b, type) => URL.createObjectURL(new Blob([b], { type })), files = { wasmLoaderPath: url(js, 'text/javascript'), wasmBinaryPath: url(wasm, 'application/wasm') };
    const cpu = new URLSearchParams(location.search).has('cpu'), make = async (C, model, o) => { const go = delegate => C.createFromOptions(files, { baseOptions: { modelAssetBuffer: new Uint8Array(model.slice(0)), delegate }, runningMode: 'VIDEO', ...o }); if (cpu) return go('CPU'); try { return await go('GPU'); } catch (e) { return go('CPU'); } };
    this.seg = await make(ImageSegmenter, body, { outputConfidenceMasks: true, outputCategoryMask: false });
    // moves follow as soon as they arrive, while you are already on screen
    this.moves = async () => { if (!this.hand) this.hand = await make(HandLandmarker, await Pack.get('hand'), { numHands: 2, minHandDetectionConfidence: 0.5, minHandPresenceConfidence: 0.5, minTrackingConfidence: 0.45 }); if (!this.pose) this.pose = await make(PoseLandmarker, await Pack.get('pose'), { numPoses: 1, minPoseDetectionConfidence: 0.5, minPosePresenceConfidence: 0.5, minTrackingConfidence: 0.5 }); };
    if (!Pack.online) await this.moves();
  })().catch(e => { this.loading = null; throw e; }); }
  async open(video) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) throw Object.assign(new Error('no camera'), { name: 'InsecureError' });
    const ask = v => navigator.mediaDevices.getUserMedia({ audio: false, video: v }); this.stream = await ask({ facingMode: 'user', width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 30, min: 15 } }).catch(e => { if (e.name === 'OverconstrainedError') return ask(true); throw e; }); video.srcObject = this.stream; await video.play(); this.v = video; return this.stream.getVideoTracks()[0];
  }
  close() { if (this.stream) this.stream.getTracks().forEach(t => t.stop()); this.stream = this.v = this.body = null; this.slots = []; this.sized = false; }
  read(toWorld) { // null when the camera has no new frame yet
    const v = this.v; if (!v || !this.seg || v.readyState < 2 || v.currentTime === this.t) return null; this.t = v.currentTime; const a = v.videoWidth / v.videoHeight, f = this.f, now = performance.now(); if (Math.abs(a - f.aspect) > 0.01 || !this.sized) { this.sized = true; f.shape(a, Math.min(1280, Math.max(v.videoWidth, v.videoHeight))); return null; } this.n++;
    { const x = f.cx, w = f.color.width, h = f.color.height; x.save(); x.translate(w, 0); x.scale(-1, 1); x.drawImage(v, 0, 0, w, h); x.restore(); }
    this.seg.segmentForVideo(f.color, now, r => { const m = r.confidenceMasks[r.confidenceMasks.length - 1], d = m.getAsFloat32Array(), W = m.width, H = m.height, sx = W / f.mw, sy = H / f.mh; f.cutout((x, y) => { const X = Math.min(W - 1.001, Math.max(0, (x + 0.5) * sx - 0.5)), Y = Math.min(H - 1.001, Math.max(0, (y + 0.5) * sy - 0.5)), i = X | 0, j = Y | 0, p = X - i, q = Y - j, k = j * W + i; return (d[k] * (1 - p) + d[k + 1] * p) * (1 - q) + (d[k + W] * (1 - p) + d[k + W + 1] * p) * q; }); });
    const raw = this.hand ? this.hand.detectForVideo(f.color, now).landmarks : []; this.gloves(raw); this.track(raw.map(l => l.map(toWorld)), now);
    if (this.pose && this.n % 2 === 1) { const l = this.pose.detectForVideo(f.color, now).landmarks[0]; if (l && l[11].visibility > 0.4 && l[12].visibility > 0.4) { const p = i => toWorld(l[i]), n = p(0), e = p(7), g = p(8), t = { ls: p(11), rs: p(12), lw: p(15), rw: p(16), head: { x: n.x, y: n.y, r: Math.max(0.05, Math.abs(e.x - g.x) * 0.72, Math.hypot(p(11).x - p(12).x, p(11).y - p(12).y) * 0.3) } }; const o = this.body; if (o) for (const k in t) for (const c in t[k]) if (o[k][c] !== undefined) t[k][c] = o[k][c] + (t[k][c] - o[k][c]) * 0.6; this.body = t; this.bodyAt = now; } else if (now - this.bodyAt > 500) this.body = null; }
    f.id++; this.cost += (performance.now() - now - this.cost) * 0.1; return this.slots.filter(s => s.seen === now);
  }
  gloves(list) { // fingers the body outline misses
    const f = this.f, x = f.hx, w = f.mw, h = f.mh; x.fillStyle = '#000'; x.fillRect(0, 0, w, h); x.strokeStyle = x.fillStyle = '#fff'; x.lineCap = x.lineJoin = 'round'; for (const l of list) { const P = i => [l[i].x * w, l[i].y * h], s = Math.max(Math.hypot((l[0].x - l[9].x) * w, (l[0].y - l[9].y) * h), Math.hypot((l[5].x - l[17].x) * w, (l[5].y - l[17].y) * h)); x.lineWidth = s * 0.2; for (const b of [[1, 2, 3, 4], [5, 6, 7, 8], [9, 10, 11, 12], [13, 14, 15, 16], [17, 18, 19, 20]]) { x.beginPath(); b.forEach(i => x.lineTo(...P(i))); x.stroke(); } x.beginPath(); [0, 1, 2, 5, 9, 13, 17].forEach(i => x.lineTo(...P(i))); x.closePath(); x.fill(); x.stroke(); }
  }
  track(found, now) { found = found.filter((a, i) => !found.slice(0, i).some(b => Math.hypot(a[9].x - b[9].x, a[9].y - b[9].y) < Math.hypot(b[0].x - b[9].x, b[0].y - b[9].y) * 0.5)); /* the same hand seen twice */ const free = new Set(this.slots); for (const lm of found) { const c = { x: (lm[0].x + lm[9].x) / 2, y: (lm[0].y + lm[9].y) / 2 }; let b = null, bd = 0.9; for (const s of free) { const q = Math.hypot(s.c.x - c.x, s.c.y - c.y); if (q < bd) { bd = q; b = s; } } if (!b) this.slots.push(b = { id: this.next++ }); free.delete(b); // steady when still, quick when fast
      if (b.lm) { const k = Math.min(1, 0.35 + Math.hypot(c.x - b.c.x, c.y - b.c.y) * 14); lm.forEach((p, i) => { const o = b.lm[i]; p.x = o.x + (p.x - o.x) * k; p.y = o.y + (p.y - o.y) * k; }); } Object.assign(b, { lm, c, seen: now }); } this.slots = this.slots.filter(s => now - s.seen < 300); }
}
