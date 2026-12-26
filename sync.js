// 記録の共有: パソコンと携帯の成績・対戦の記録を、合言葉でつないで1つにまとめる
// 考え方: 前に合わせた時の数（base）を覚えておき、そこから増えた分だけを足し合う。だから、別々に遊んでも二重に数えない
const SYNC = (() => {
  const num = x => +x || 0, obj = x => x && typeof x === 'object' && !Array.isArray(x) ? x : {}, cp = x => JSON.parse(JSON.stringify(x)), eq = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const ID = /^[\w-]{1,40}$/, keys = (...o) => [...new Set(o.flatMap(x => Object.keys(obj(x))))].filter(k => ID.test(k) && k !== '__proto__').sort();
  // 合わせるものだけを取り出す（人数や表示の設定、いまの対戦の途中は、端末ごとのまま）
  const pick = S => { const l = obj(S.lab), o = { hands: num(S.hands), good: num(S.good), all: num(S.all), net: num(S.g?.P?.[0]?.net), best: num(S.best), cut: num(S.cut) /* 「記録をすべて消す」を押した時刻。これより前の手は、どの端末からも消える */, q: {}, pre: {}, post: { n: num(l.post?.n), p: num(l.post?.p) }, redo: { n: num(l.redo?.n), p: num(l.redo?.p) }, d: {}, rec: (Array.isArray(S.rec) ? S.rec : []).slice(-60) };
    for (const k of keys(S.q)) o.q[k] = [num(S.q[k]?.[0]), num(S.q[k]?.[1])]; for (const k of keys(l.pre)) o.pre[k] = [num(l.pre[k]?.[0]), num(l.pre[k]?.[1])];
    for (const k of keys(S.d)) { const x = obj(S.d[k]); o.d[k] = { r: num(x.r), w: num(x.w), s: num(x.s), due: num(x.due) }; } return cp(o); };
  const add = (b, l, r) => Math.round((num(r) + num(l) - num(b)) * 1e4) / 1e4, pos = (...a) => Math.max(0, add(...a));
  const news = (b, l) => { for (let k = 0; k <= l.length; k++) { const n = l.length - k; if (n <= b.length && eq(l.slice(0, n), b.slice(b.length - n))) return n || !b.length ? l.slice(n) : l; } return l; }; // 前に合わせた後に増えた分
  function merge(b, l, r) { // b: 前に合わせた時、l: この端末、r: ほかの端末の分も入った保存場所
    const o = { net: add(b.net, l.net, r.net), best: Math.max(l.best, r.best), cut: Math.max(l.cut, r.cut), q: {}, pre: {}, d: {}, rec: [...r.rec, ...news(b.rec, l.rec)].slice(-60) };
    for (const k of ['hands', 'good', 'all']) o[k] = pos(b[k], l[k], r[k]); o.good = Math.min(o.good, o.all);
    for (const f of ['q', 'pre']) for (const k of keys(b[f], l[f], r[f])) o[f][k] = [0, 1].map(i => pos(b[f][k]?.[i], l[f][k]?.[i], r[f][k]?.[i]));
    for (const f of ['post', 'redo']) o[f] = { n: pos(b[f].n, l[f].n, r[f].n), p: pos(b[f].p, l[f].p, r[f].p) };
    for (const k of keys(b.d, l.d, r.d)) { const B = b.d[k], x = l.d[k], y = r.d[k]; if (!x || !y) { o.d[k] = x || y || B; continue; }
      const cx = !eq(x, B), cy = !eq(y, B), z = cx && cy ? (x.s <= y.s ? x : y) : cx ? x : y; o.d[k] = { r: pos(B?.r, x.r, y.r), w: pos(B?.w, x.w, y.w), s: z.s, due: z.due }; } // 両方で解いた問題は、連続正解の少ない方に合わせる
    return cp(o);
  }
  const NUL = pick({});
  function put(S, m) { // まとめた結果を、使っている入れ物を変えずに書きもどす
    S.hands = m.hands; S.good = m.good; S.all = m.all; S.best = m.best; S.cut = m.cut; S.rec = cp(m.rec); if (S.g?.P?.[0]) S.g.P[0].net = m.net; S.q = cp(m.q); S.d = cp(m.d);
    const l = S.lab || (S.lab = {}); for (const f of ['post', 'redo']) Object.assign(l[f] || (l[f] = {}), m[f]); l.pre = cp(m.pre);
  }
  // 荷造り: 小さくたたんで、文字だけの形にする
  const pipe = async (u8, T) => new Uint8Array(await new Response(new Blob([u8]).stream().pipeThrough(new T('gzip'))).arrayBuffer());
  const pack = async o => { const u = await pipe(new TextEncoder().encode(JSON.stringify(o)), CompressionStream); let s = ''; for (let i = 0; i < u.length; i += 8192) s += String.fromCharCode(...u.subarray(i, i + 8192)); return btoa(s); };
  const open = async t => JSON.parse(new TextDecoder().decode(await pipe(Uint8Array.from(atob(t), c => c.charCodeAt(0)), DecompressionStream)));
  const clean = k => String(k).normalize('NFKC').toUpperCase().replace(/[^A-Z0-9]/g, ''), nice = k => k.replace(/(.{4})(?=.)/g, '$1-');
  const okHand = R => R && Number.isFinite(R.id) && Array.isArray(R.d) && Array.isArray(R.a) && Array.isArray(R.s) && R.n === R.s.length;

  // kit: { S, save, hands(), merge(手の一覧), after() }
  function client(kit) {
    const S = kit.S, me = { url: api.url, busy: false, state: '', note: () => {} }; let timer = 0, again = false;
    const ok = () => typeof CompressionStream === 'function' && typeof DecompressionStream === 'function';
    const sig = H => H.length + ':' + H.reduce((a, R) => (a * 31 + R.id % 1e9 + (R.x ? 7 : 0)) % 9007199254, 0);
    const say = (s, t) => { me.state = s; me.text = t; me.note(); };
    const post = async o => { const c = new AbortController(), t = setTimeout(() => c.abort(), 60000); try { const r = await fetch(me.url, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(o), signal: c.signal, credentials: 'omit' }); return await r.json(); } finally { clearTimeout(t); } };
    const live = () => S.sync && !S.sync.off && S.sync.k;
    async function send(data) { // data: 保存場所の中身（{t:合わせた印, s:成績, h:対戦の記録}）。これをこの端末に混ぜる
      const y = S.sync; if (data) { const r = pick0(data.s); if (y.pend && (data.t || []).includes(y.pend.t)) y.base = y.pend.s; const m = merge(y.base || NUL, pick(S), r); put(S, m); y.base = r; y.hs = sig((data.h || []).filter(okHand)); y.toks = (data.t || []).filter(x => ID.test(x)).slice(-20); kit.merge((data.h || []).filter(okHand)); }
      y.pend = null; kit.save();
    }
    const pick0 = s => { s = obj(s); return pick({ ...s, g: { P: [{ net: s.net }] }, lab: { pre: s.pre, post: s.post, redo: s.redo } }); };
    const dirty = () => !eq(pick(S), S.sync.base || NUL) || sig(kit.hands()) !== S.sync.hs;
    async function run(pull) {
      if (!live() || !me.url) return; if (me.busy) { again = true; return; } me.busy = true; again = false; say('run', '合わせています。'); const k = S.sync.k, same = () => live() && S.sync.k === k;
      try {
        if (pull || S.sync.pend || !S.sync.rev && S.sync.rev !== 0) { const r = await post({ k, op: 'get', rev: S.sync.pend ? -1 : S.sync.rev ?? -1 }); if (!same()) return; if (!r.ok) throw r; if (!r.same) { await send(r.data ? await open(r.data) : { s: {}, h: [], t: [] }); S.sync.rev = r.rev; kit.save(); } }
        for (let i = 0; i < 5 && dirty(); i++) {
          const y = S.sync, t = Math.random().toString(36).slice(2, 10) + Date.now().toString(36), s = pick(S); let h = cp(kit.hands()), data; const hs = sig(h);
          for (;;) { data = await pack({ v: 1, t: [...(y.toks || []), t].slice(-20), s, h }); if (data.length < 190000 || h.length < 20) break; h = h.slice(Math.ceil(h.length / 5)); }
          y.pend = { t, s }; kit.save(); const r = await post({ k, op: 'put', rev: y.rev, data }); if (!same()) return;
          if (r.ok) { y.base = s; y.hs = hs; y.rev = r.rev; y.toks = [...(y.toks || []), t].slice(-20); y.pend = null; }
          else if (r.why === 'clash') { await send(await open(r.data)); y.rev = r.rev; } else throw r; kit.save();
        }
        S.sync.at = Date.now(); kit.save(); say('ok', ''); kit.after();
      } catch (e) { if (e?.why === 'key') { S.sync.off = true; kit.save(); say('key', '合言葉が違います。'); } else { say('ng', '今はつながりませんでした。記録はこの端末に残っています。次に開いた時に、また合わせます。'); } }
      finally { me.busy = false; if (again) touch(); }
    }
    const touch = () => { if (live() && me.url && !timer) timer = setTimeout(() => { timer = 0; if (live() && (S.sync.pend || dirty())) run(); }, api.wait); };
    return Object.assign(me, { ok, live, run, touch,
      join: async k => { k = clean(k); if (k.length !== 12) { say('key', '合言葉は、英字と数字の12文字です。'); return; } S.sync = S.sync?.k === k ? { ...S.sync, off: false } : { k }; kit.save(); await run(true); },
      leave: () => { S.sync.off = true; kit.save(); say('', ''); }, key: () => nice(S.sync?.k || ''), at: () => S.sync?.at });
  }
  const api = { url: 'https://script.google.com/macros/s/AKfycbwtfmTZGJFL0A2SLOSv7tP63u9pF7nPWLQhI-oYyggdeilUbnjtrF50Dvo_WjlvKnDJ0A/exec', wait: 6000, client, merge, pick, put, pack, open, news, clean, NUL };
  return api;
})();
if (typeof module !== 'undefined') module.exports = SYNC;
