// The tracking files. Inside the page in the offline version; fetched in the background, then kept, in the online one.
const el = id => document.getElementById(id), list = el('pk-list') ? JSON.parse(el('pk-list').textContent) : null, NEED = ['js', 'wasm', 'body'];
const got = {}, work = {}; let store;
export const Pack = {
  online: !!list, broken: !!list && location.protocol === 'file:',
  async bytes(k) { // gzipped
    if (!list) return (await fetch('data:application/octet-stream;base64,' + el('pk-' + k).textContent.trim())).arrayBuffer();
    const { url, size } = list[k]; store = store || (self.caches ? caches.open('superhuman').catch(() => null) : Promise.resolve(null)); const box = await store, kept = box && await box.match(url).catch(() => null); if (kept) { const b = await kept.arrayBuffer(); if (b.byteLength === size) { got[k] = size; return b; } }
    for (let go = 0; ; go++) { try { got[k] = 0; const r = await fetch(url); if (!r.ok) throw new Error(url + ' ' + r.status); const parts = [], rd = r.body.getReader(); for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); got[k] += value.length; } const b = await new Blob(parts).arrayBuffer(); if (b.byteLength !== size) throw new Error(url + ' is incomplete'); if (box) box.put(url, new Response(b.slice(0))).then(() => this.tidy(box)).catch(() => {}); return b; } catch (e) { if (go > 2) throw Object.assign(e, { name: 'DownloadError' }); await new Promise(d => setTimeout(d, 700 * 2 ** go)); } } },
  async tidy(box) { const keep = new Set(Object.values(list).map(o => new URL(o.url, location.href).href)); for (const r of await box.keys()) if (!keep.has(r.url)) await box.delete(r); },
  raw(k) { return work[k] = work[k] || this.bytes(k).catch(e => { delete work[k]; throw e; }); },
  async get(k) { const b = await this.raw(k); delete work[k]; if (!list) el('pk-' + k).remove(); return new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); },
  async early() { if (!list || this.broken || (navigator.connection && navigator.connection.saveData)) return; try { await Promise.all(NEED.map(k => this.raw(k))); await this.raw('hand'); await this.raw('pose'); } catch (e) { /* tried again when the camera is turned on */ } },
  part(keys = NEED) { if (!list) return 1; let a = 0, b = 0; for (const k of keys) { a += got[k] || 0; b += list[k].size; } return a / b; }, NEED,
};
