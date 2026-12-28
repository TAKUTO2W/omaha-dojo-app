// 振り返り: 対戦の記録を1手ずつソルバーにかけて採点し、弱点を集計する（画面には触らない）
// 記録 R: { id:時刻, n:人数, b:ボタン, s:最初のチップ, d:カード, a:[[打ち方, 合計額]…], g:自分の収支, v:対戦中の判定, x:くわしい計算の結果 }
const REVIEW = ((X, H4, V) => {
  const SIZES = [.33, .66, 1];
  const GRADE = ['大ミス', 'ミス', '小さなずれ', '正解', '最善'], POINT = [0, 30, 70, 100, 100];
  const gradeOf = (loss, f) => loss <= .01 ? 4 : loss <= .03 || f >= .3 ? 3 : loss <= .08 ? 2 : loss <= .2 ? 1 : 0; // loss=ポットに対する割合

  // 最初のラウンドの打ち方から、その人の手札の範囲を決める
  function preRange(g, i) {
    let raises = 0, limp = false, out = null, up = 0, from; const n = g.P.length, s = X.pos(g, i);
    for (const e of g.log) {
      if (e.st) break;
      if (e.i === i && e.k !== 'fold') {
        const B = X.bounds(n, s, raises, limp, up > 0, from), need = e.c / (e.q + e.c || 1);
        if (e.k === 'raise') { out = [Math.min(1, B.up * 1.25)]; up++; }
        else { let hi = e.c ? B.enter * 1.15 : 1; if (raises && need < .27) hi += need < .15 ? .3 : .12; hi = Math.min(1, hi); if (out && up) hi = Math.min(hi, Math.max(out[0], .08)); out = [hi, Math.min(B.up, hi * .6), .35]; }
      }
      if (e.k === 'raise') { raises++; from ??= X.pos(g, e.i); } else if (e.k === 'call' && e.c && !raises) limp = true;
    }
    return out || [1];
  }
  const step = (e, cur, cap) => e.k === 'fold' ? ['f'] : e.k === 'call' ? (e.c ? ['c'] : ['x']) : [cur ? 'r' : 'b', Math.min(e.b, cap)];
  const EPS = 1e-9;

  // 1手ぶん（1回の対戦）の、フロップから先のあなたの判断を全部採点する
  function* hand(R, o = {}) {
    const g = X.replay(R), hero = g.P[0].hole, L = g.log, out = [], runs = o.runs || 2, mine = L.map((e, k) => k).filter(k => L[k].i === 0 && L[k].st);
    if (!mine.length) return out;
    const last = L[mine[mine.length - 1]].st;
    for (let run = 0; run < runs; run++) {
      const r = V.rng((R.d[0] * 7919 + R.d[5] * 104729 + R.b * 31 + run * 1299709) | 0), big = {}; let solo = null; // solo=1対1になってからの相手
      const make = i => big[i] || (big[i] = V.sample(preRange(g, i), R.d.slice(X.HN * R.n, X.HN * R.n + 3), 1300, r));
      let nd = 0;
      for (let st = 1; st <= last; st++) {
        const idx = L.map((e, k) => k).filter(k => L[k].st === st); if (!idx.length) continue;
        const s0 = X.replay(R, idx[0]), bd = s0.board.slice(), alive = s0.P.map((p, i) => i).filter(i => !s0.P[i].folded), foes = alive.filter(i => i);
        if (!alive.includes(0)) break;
        const pot = X.pot(s0);
        for (const i of alive) make(i);
        if (foes.length === 1 && !s0.P[foes[0]].allin && !s0.P[0].allin) { // 1対1: 場の最初から解く
          const f = foes[0], ord = X.order(g, 1), me = ord.indexOf(0) < ord.indexOf(f) ? 0 : 1, cap = Math.min(s0.P[0].stack, s0.P[f].stack); solo = f;
          let cur = 0; const path = idx.map(k => { const q = step(L[k], cur, cap); if (q.length > 1) cur = q[1]; return q; });
          const it = V.street({ bd, pot, stack: cap, sizes: SIZES, path, hero, me, big: me ? [big[f], big[0]] : [big[0], big[f]], r, iters: o.iters || 150 }); let x;
          while (!(x = it.next()).done) yield (run + (st - 1 + x.value) / last) / runs;
          const Q = x.value;
          idx.forEach((k, z) => { if (L[k].i) return; const l = Q.g.refine(path.slice(0, z), 0, Q.big, me); if (l) put(out, nd, k, l, path[z], L[k], r); nd++; });
          Q.g.follow(path, 1 - me, big[f]); Q.g.follow(path, me, big[0]);
        } else { // 3人以上: 自分の番だけを取り出し、相手は「いちばん手ごわい1人」にまとめる
          const ref = V.sample([.35], bd, 120, r); const rankAll = {};
          const rk = i => { const B = big[i]; if (rankAll[i]) return rankAll[i]; const e = V.matrix(B.h, ref.h, bd, bd.length === 3 ? 14 : 10, r); return rankAll[i] = V.ranks(e, 0, ref.w).q; };
          let raises = 0, cur = 0, agg = -1;
          for (const k of idx) {
            const e = L[k];
            if (e.i === 0) {
              const s = X.replay(R, k), liveF = s.P.map((p, i) => i).filter(i => i && !s.P[i].folded), f = agg > 0 && !s.P[agg].folded ? agg : liveF[0], m = liveF.length;
              const src = big[f], q = rk(f), pw = cur ? 1 + (m - 1) * .5 : m, vil = { h: src.h.slice(), w: src.w.map((w, j) => w * Math.pow(Math.max(.02, q[j]), pw - 1)) }, own = { h: big[0].h.slice(), w: big[0].w.slice() };
              const hb = s.P[0].bet, vb = cur ? Math.min(cur, s.P[f].bet) : 0, P0 = X.pot(s) - hb - vb, cap = Math.max(cur, Math.min(s.P[0].stack + hb, Math.max(...liveF.map(i => s.P[i].stack + s.P[i].bet))));
              const path = [step(e, cur, cap)], after = X.order(g, 1).slice(X.order(g, 1).indexOf(0) + 1).some(i => !s.P[i].folded && !s.P[i].allin);
              const it = V.street({ bd, pot: P0, stack: cap, sizes: SIZES, path, hero, me: 0, big: [own, vil], r, iters: o.iters || 150, root: { p: 0, put: [hb, vb], cur, raises, checked: !after } }); let x;
              while (!(x = it.next()).done) yield (run + (st - 1 + x.value * .9) / last) / runs;
              const l = x.value.g.refine([], 0, x.value.big, 0); if (l) put(out, nd, k, l, path[0], e, r, m); nd++;
            }
            const q = rk(e.i), B = big[e.i], kk = step(e, cur, 1e9)[0]; if (kk !== 'f') B.w = B.w.map((w, j) => w * V.squeeze(q[j], kk));
            if (e.k === 'raise') { raises++; cur = e.b; agg = e.i; }
          }
        }
      }
    }
    return out.map(d => close(d, runs));
  }
  function put(out, nd, k, l, act, e, r, multi) { const d = out[nd] || (out[nd] = { k, st: e.st, act, pot: e.q, m: multi || 1, runs: [] }); d.runs.push(l); }
  // 2回の計算を平均し、点をつける。どちらかの計算で差がごく小さければ、厳しくしすぎない
  function close(d, runs) {
    const A = d.runs[0].acts.map((a, i) => ({ k: a.k, to: a.to, f: 0, ev: 0 })), same = (a, b) => a.k === b.k && a.to === b.to; let eq = 0; const N = d.runs.length;
    for (const l of d.runs) { eq += l.eq / N; for (const a of l.acts) { const t = A.find(b => same(a, b)); if (t) { t.f += a.f / N; t.ev += a.ev / N; } } }
    V.tidy(A, d.pot).forEach((a, i) => A[i].f = a.f);
    const own = a => a.k === d.act[0] && (a.k !== 'b' && a.k !== 'r' || a.to === d.act[1]), ch = A.find(own) || A[0], best = A.reduce((x, y) => y.ev > x.ev ? y : x), loss = Math.max(0, best.ev - ch.ev) / d.pot;
    const low = Math.min(...d.runs.map(l => { const c = l.acts.find(own); return c ? Math.max(...l.acts.map(x => x.ev)) - c.ev : Infinity; })) / d.pot;
    let g = gradeOf(loss, ch.f); if (g < 3 && low <= .03) g = Math.max(g, 2);
    return { k: d.k, st: d.st, pot: d.pot, m: d.m, eq: +eq.toFixed(3), c: A.indexOf(ch), best: A.indexOf(best), loss: +loss.toFixed(3), g, A: A.map(a => [a.k, a.to, +a.f.toFixed(2), +a.ev.toFixed(1)]) };
  }

  // ミスの種類。a=打った手 b=いちばん得な手
  const TYPE = { call: ['コールしすぎ', '降りた方が得な場面で払っています。払う前に「完成したら最強か」「値段に合うか」を確かめましょう。'], push: ['攻めすぎ', '賭けない方が得な場面で大きくしています。「弱い手が払ってくれるか、強い手が降りるか」を先に考えましょう。'], fold: ['降りすぎ', '続けた方が得な場面で降りています。必要な勝率を計算してから決めましょう。'], weak: ['攻め不足', '賭けた方が得な場面で小さく終わらせています。有利なときは払わせましょう。'], size: ['額のずれ', '打つ方向は合っていますが、額が合っていません。'] };
  const typeOf = (a, b) => { const up = k => k === 'b' || k === 'r'; return a === 'f' ? 'fold' : up(a) ? (up(b) ? 'size' : 'push') : up(b) ? 'weak' : a === 'c' ? 'call' : 'weak'; };
  // 最初の4枚の採点（席ごとの目安との差）。best=いちばん合う打ち方
  function pre(g, t, i = 0) { const r = X.range(g, i), L = X.legal(g), up = L.canRaise ? r.up : 0; return { t, r, best: t <= up ? 'raise' : !L.call || t <= r.enter ? 'call' : 'fold' }; }
  function preList(R) { // 記録の中の、最初の4枚でのあなたの判断
    const g = X.replay(R), o = []; let z = 0;
    g.log.forEach((e, k) => { if (e.i) return; if (!e.st) { const s = X.replay(R, k), p = pre(s, H4.top(s.P[0].hole)), v = R.v ? R.v[z] : 2; o.push({ k, st: 0, v, g: v === 2 ? 3 : v === 1 ? 2 : 1, a: e.k, t: p.t, r: p.r, best: p.best, free: !e.c, pos: X.pos(g, 0) }); } z++; }); return o;
  }

  // 全部の記録をまとめる
  function totals(H) {
    const T = { n: H.length, net: 0, done: 0, need: 0, pts: 0, dec: 0, loss: 0, type: {}, spot: {}, seat: {}, vpip: 0, vg: 0, pfr: 0, pg: 0, seen: 0, street: [[0, 0], [0, 0], [0, 0], [0, 0]], cum: [0] };
    const add = (o, k, pts, loss) => { const x = o[k] = o[k] || { n: 0, pts: 0, loss: 0, bad: 0 }; x.n++; x.pts += pts; x.loss += loss; if (pts < 70) x.bad++; };
    for (const R of H) {
      T.net += R.g; T.cum.push(T.net); const P = R.p || (R.p = preList(R).map(p => [p.k, p.g, p.a, p.best, p.free ? 1 : 0, p.pos, +p.t.toFixed(3)])), ps = P.length ? P[0][5] : null;
      const post = R.f; if (post) { T.need++; if (R.x) T.done++; }
      if (ps) { const s = T.seat[ps] = T.seat[ps] || { n: 0, net: 0, pts: 0, d: 0 }; s.n++; s.net += R.g; T.seen++;
        if (P.some(p => p[2] !== 'fold' && !(p[2] === 'call' && p[4]))) T.vpip++; if (P.some(p => p[3] !== 'fold' && !(p[3] === 'call' && p[4]))) T.vg++; if (P.some(p => p[2] === 'raise')) T.pfr++; if (P.some(p => p[3] === 'raise')) T.pg++;
        for (const p of P) { T.dec++; T.pts += POINT[p[1]]; T.street[0][0] += POINT[p[1]]; T.street[0][1]++; s.pts += POINT[p[1]]; s.d++; if (p[1] < 3) add(T.type, typeOf(p[2] === 'fold' ? 'f' : p[2] === 'raise' ? 'r' : p[4] ? 'x' : 'c', p[3] === 'fold' ? 'f' : p[3] === 'raise' ? 'r' : p[4] ? 'x' : 'c'), POINT[p[1]], 0); }
        for (const d of R.x || []) { const pt = POINT[d.g], l = d.g < 3 ? d.loss * d.pot : 0; T.dec++; T.pts += pt; T.loss += l; T.street[d.st][0] += pt; T.street[d.st][1]++; s.pts += pt; s.d++; const face = d.A[0][0] === 'f'; add(T.spot, d.st + (face ? 'f' : 'o'), pt, l); if (d.g < 3) add(T.type, typeOf(d.A[d.c][0], d.A[d.best][0]), pt, l); } }
    }
    return T;
  }
  return { SIZES, GRADE, POINT, TYPE, gradeOf, preRange, hand, preList, pre, typeOf, totals };
})(typeof PLO === 'undefined' ? require('./engine.js') : PLO, typeof HAND4 === 'undefined' ? require('./hands.js') : HAND4, typeof SOLVER === 'undefined' ? require('./solver.js') : SOLVER);
if (typeof module !== 'undefined') module.exports = REVIEW;
