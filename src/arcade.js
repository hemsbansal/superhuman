// Who plays what, and when: single games, the Hero Run, and turns for 2 to 4 friends. No DOM.
import { GAMES, ORDER, start, sense } from './games.js'; import { TAKE } from './powers.js';
export const RANKS = [[0, 'Sidekick'], [250, 'Rookie'], [450, 'Hero'], [650, 'Superhero'], [850, 'Legend']];
export const rank = avg => RANKS.filter(r => avg >= r[0]).pop()[1];
const none = () => false;
export class Arcade {
  constructor({ list, players = 1, seed = 1, A = 16 / 9 }) { this.list = list; this.players = players; this.seed = seed; this.A = A; this.turns = []; for (let g = 0; g < list.length; g++) for (let p = 0; p < players; p++) this.turns.push({ kind: list[g], player: p, seed: seed * 31 + g, score: 0, stars: 0, won: false, played: false }); this.i = -1; this.events = []; this.run = list.length > 1; this.following(); }
  get turn() { return this.turns[this.i]; } get info() { return GAMES[this.turn.kind]; } say(type, o) { this.events.push({ type, ...o }); }
  following() { this.i++; this.game = null; if (this.i >= this.turns.length) { this.i = this.turns.length - 1; this.phase = 'final'; this.say('final'); return; } this.phase = 'ready'; this.wait = this.players > 1 ? 8 : 4; this.say('ready'); }
  go(P) { // the Ready and Next buttons
    if (this.phase === 'ready') { this.phase = 'count'; this.wait = 3; this.n = 4; if (P) { P.rest(); P.fly.stay = false; this.rule(P); } this.say('count'); } else if (this.phase === 'result') { if (P) P.rest(); this.following(); } }
  get next() { return this.turns[this.i + 1]; }
  rule(P) { const k = this.turn.kind; P.allow = n => this.phase === 'play' && !!this.game && this.game.allows(n); if (k === 'rings') { P.flight(true, true); P.fly.stay = true; } if (k === 'crew') { P.film = 1.4; P.lead = 0.4; } }
  get totals() { return Array.from({ length: this.players }, (_, p) => this.turns.filter(t => t.player === p).reduce((s, t) => s + t.score, 0)); }
  get winners() { const t = this.totals, m = Math.max(...t); return t.flatMap((v, i) => v === m ? [i] : []); } get rank() { return rank(Math.max(...this.totals) / this.list.length); }
  update(dt, P, here = true) {
    if (this.phase !== 'play' && this.phase !== 'count') P.allow = none; this.lost = this.phase === 'play' && !here ? (this.lost || 0) + dt : 0; this.paused = this.lost > 1.2; if (this.paused) return;
    if (this.phase === 'ready') { if (here) this.wait -= dt; if (this.wait <= 0) this.go(P); } else if (this.phase === 'count') { this.wait -= dt; const n = Math.ceil(this.wait); if (n < this.n && n > 0) { this.n = n; this.say('tick', { n }); } if (this.wait <= 0) { this.game = start(this.turn.kind, this.turn.seed, this.A); this.phase = 'play'; this.say('play'); } }
    else if (this.phase === 'play') { const G = this.game; if (this.turn.kind === 'crew') P.most = G.most; G.update(dt, sense(P)); for (const e of G.events.splice(0)) { if (e.type === 'thaw' || e.type === 'clear') P.clear(); if (e.type === 'round' && P.taking) P.shatter(P.taking); this.events.push(e); } if (G.over) { Object.assign(this.turn, { score: G.score, stars: G.stars, won: G.won, played: true, done: G.done, best: G.best, hits: G.hits }); this.phase = 'result'; this.wait = 10; P.allow = none; P.vanished = false; P.zap.until = 0; this.say('result'); } }
    else if (this.phase === 'result' && this.next && here) { this.wait -= dt; if (this.wait <= 0) this.go(P); }
  }
  heard(e) { if (this.phase === 'play' && e.type === 'freeze' && this.game.froze) this.game.froze(); } // the powers' own events
  quit(P) { P.rest(); P.fly.stay = false; }
}
export { GAMES, ORDER, TAKE };
