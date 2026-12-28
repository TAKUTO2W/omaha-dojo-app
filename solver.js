// 小さなソルバー（画面には触らない）
// あなたと相手1人が、その場（フロップ・ターン・リバーのどれか1つ）でどう打つかを、CFR+ という方法で何百回も打ち直して釣り合う打ち方を探す。
// 決まりごと: 賭け額は数種類にしぼる / この場が終わったら、あとは賭けずに最後まで見せ合う / 手札は範囲から数百組を選んで代表にする
const SOLVER = ((X, H4) => {
  const rng = seed => () => { seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const pick = (d, n, r) => { for (let i = 0; i < n; i++) { const j = i + r() * (d.length - i) | 0, t = d[i]; d[i] = d[j]; d[j] = t; } };

  /* ---------- 手札の範囲 ---------- */
  // spec: [上位何%までか, その中でも特に強い側の境目, 強い側の割合]。例 [.36,.07,.3] = 上位36%まで。ただし上位7%は3割だけ（残りは上げていたはず）
  function sample(spec, dead, n, r) {
    const d = X.rest(dead), [hi, lo = 0, k = 1] = spec, hs = [], w = [];
    if (X.HE) { // 2枚なら全部で1,300組ほど。くじ引きではなく、当てはまる組を全部入れる（多すぎる時だけ、かたよらないように選ぶ）
      for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) { const h = [d[i], d[j]].sort((a, b) => b - a), q = H4.top(h); if (q <= hi) { hs.push(h); w.push(q < lo ? k : 1); } }
      if (hs.length <= n) return { h: hs, w }; const o = []; for (let t = 0; o.length < n && t < n * 60; t++) { const i = r() * hs.length | 0; if (r() < w[i]) o.push(hs[i]); } return { h: o, w: o.map(() => 1) };
    }
    for (let t = 0; hs.length < n && t < n * 400; t++) { pick(d, 4, r); const h = [d[0], d[1], d[2], d[3]].sort((a, b) => b - a), q = H4.top(h); if (q > hi) continue; if (q < lo && r() > k) continue; hs.push(h); w.push(1); }
    return { h: hs, w };
  }
  /* ---------- 勝率の表 ---------- */
  function matrix(A, B, bd, runs, r) {
    const nb = 5 - bd.length, d = X.rest(bd), R = []; const a = A.length, b = B.length;
    if (!nb) R.push([]); else if (nb === 1) { pick(d, d.length, r); d.slice(0, Math.min(runs, d.length)).forEach(c => R.push([c])); } else for (let t = 0; t < runs; t++) { pick(d, 2, r); R.push([d[0], d[1]]); }
    const M = new Float32Array(a * b), E = new Float32Array(a * b), C = new Uint16Array(a * b), sa = new Int32Array(a), sb = new Int32Array(b);
    for (const x of R) {
      const F = bd.concat(x), sc = (h, o, i) => { o[i] = x.some(c => h.includes(c)) ? -1 : X.score(h, F); };
      A.forEach((h, i) => sc(h, sa, i)); B.forEach((h, i) => sc(h, sb, i));
      for (let i = 0; i < a; i++) { const s = sa[i]; if (s < 0) continue; const o = i * b; for (let j = 0; j < b; j++) { const t = sb[j]; if (t < 0) continue; C[o + j]++; if (s > t) E[o + j] += 1; else if (s === t) E[o + j] += .5; } }
    }
    const mk = h => { let lo = 0, hi = 0; for (const c of h) if (c < 26) lo |= 1 << c; else hi |= 1 << (c - 26); return [lo, hi]; }, ma = A.map(mk), mb = B.map(mk);
    for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const o = i * b + j; if (ma[i][0] & mb[j][0] || ma[i][1] & mb[j][1] || !C[o]) { E[o] = 0; continue; } M[o] = 1; E[o] /= C[o]; }
    return { M, E, a, b };
  }
  /* ---------- 打ち方の枝分かれ ---------- */
  // o: { pot, stack, sizes, root:{p, put:[a,b], cur, raises}, path:[[k,to]…] } k: x=チェック b=ベット f=フォールド c=コール r=レイズ
  function tree(o) {
    const { pot, stack, sizes } = o, nodes = [];
    const term = (t, put, w) => ({ t, put: put.slice(), w });
    function go(p, put, cur, raises, checked, pi) { // pi: 実際の打ち方の何手目か（-1 なら通っていない道）
      const N = { p, put: put.slice(), cur, A: [], pi }; nodes.push(N);
      const real = pi >= 0 && o.path && o.path[pi], owe = cur - put[p], left = stack - put[p], nx = (k, to) => real && real[0] === k && (k !== 'b' && k !== 'r' || real[1] === to) ? pi + 1 : -1;
      if (!owe) N.A.push({ k: 'x', to: put[p], n: checked || o.noBack ? term('sd', put) : go(1 - p, put, cur, raises, true, nx('x')) });
      else {
        N.A.push({ k: 'f', to: put[p], n: term('f', put, 1 - p) });
        const q = put.slice(); q[p] = Math.min(cur, stack); N.A.push({ k: 'c', to: q[p], n: term('sd', q) });
      }
      const L = []; const full = pot + put[0] + put[1] + owe; // コールした後のポット
      if (left > owe && Math.max(...put) < stack) {
        if (!cur) for (const s of sizes) L.push(Math.max(1, Math.round(s * pot)));
        else if (raises < 2 || real) L.push(Math.round(cur + full));
        if (!cur && real && real[0] === 'b' || cur && real && real[0] === 'r') { const x = real[1], near = L.findIndex(y => Math.abs(y - x) <= .13 * full); if (near >= 0) L[near] = x; else L.push(x); }
      }
      const U = [...new Set(L.map(x => real && real[1] === x ? x : x > stack * .85 ? stack : x))].filter(x => x > cur && x <= stack).sort((a, b) => a - b);
      for (const x of U) { const q = put.slice(), k = cur ? 'r' : 'b'; q[p] = x; N.A.push({ k, to: x, n: go(1 - p, q, x, raises + 1, checked, nx(k, x)) }); }
      return N;
    }
    const r = o.root || { p: 0, put: [0, 0], cur: 0, raises: 0 };
    return { root: go(r.p, r.put, r.cur, r.raises, !!r.checked, o.path ? 0 : -1), nodes };
  }
  /* ---------- 表 × 列 の掛け算（いちばん重い所） ---------- */
  // 4つ同時に計算する命令を使う小さな部品。使えない環境では下の plain に切りかわる
  const WASM = (() => {
    try {
      const leb = n => { const o = []; do { let b = n & 127; n >>>= 7; if (n) b |= 128; o.push(b); } while (n); return o; }, sec = (id, b) => [id, ...leb(b.length), ...b], str = t => [t.length, ...[...t].map(c => c.charCodeAt(0))];
      const get = i => [0x20, i], set = i => [0x21, i], i32 = n => [0x41, n], S = (...b) => [0xfd, ...b], fadd = S(0xe4, 1), fmul = S(0xe6, 1), zero = S(0x0c, ...Array(16).fill(0)), load = (p, o) => [...get(p), ...S(0, 4, o)];
      const row = [8, 9, 10, 11].flatMap((l, k) => [...get(l), ...load(0, k * 16), ...load(6, k * 16), ...fmul, ...fadd, ...set(l)]), up = (l, n) => [...get(l), 0x41, ...(n > 63 ? [n | 128, 0] : [n]), 0x6a, ...set(l)];
      const lane = k => [...get(8), ...S(0x1f, k)];
      const code = [2, 2, 0x7f, 4, 0x7b, 3, 0x40, ...[8, 9, 10, 11].flatMap(l => [...zero, ...set(l)]), ...get(1), ...set(6), ...get(1), ...get(4), 0x6a, ...set(7),
        3, 0x40, ...row, ...up(0, 64), ...up(6, 64), ...get(6), ...get(7), 0x49, 0x0d, 0, 0x0b,
        ...get(8), ...get(9), ...fadd, ...get(10), ...get(11), ...fadd, ...fadd, ...set(8),
        ...get(2), ...get(2), 0x2a, 2, 0, ...lane(0), ...lane(1), 0x92, ...lane(2), ...lane(3), 0x92, 0x92, ...get(5), 0x94, 0x92, 0x38, 2, 0,
        ...up(2, 4), ...get(3), ...i32(1), 0x6b, 0x22, 3, 0x0d, 0, 0x0b, 0x0b];
      return new WebAssembly.Module(new Uint8Array([0, 0x61, 0x73, 0x6d, 1, 0, 0, 0, ...sec(1, [1, 0x60, 6, 0x7f, 0x7f, 0x7f, 0x7f, 0x7f, 0x7d, 0]), ...sec(3, [1, 0]), ...sec(5, [1, 0, 0]), ...sec(7, [2, ...str('m'), 2, 0, ...str('f'), 0, 0]), ...sec(10, [1, ...leb(code.length), ...code])]));
    } catch (e) { return null; }
  })();
  // mul(k, ro, u, v): v に u × (表k × ro) を足す。k: 0=M 1=E、me=1 なら縦横を入れ替えて使う
  function kernel(M, E, a, b, slow) {
    if (!WASM || slow) return (k, me, ro, u, v) => {
      const Q = k ? E : M; if (!me) for (let i = 0; i < a; i++) { let s = 0; const o = i * b; for (let j = 0; j < b; j++) s += Q[o + j] * ro[j]; v[i] += s * u; }
      else for (let i = 0; i < a; i++) { const x = ro[i] * u; if (!x) continue; const o = i * b; for (let j = 0; j < b; j++) v[j] += Q[o + j] * x; }
    };
    const pa = a + 15 & ~15, pb = b + 15 & ~15, I = new WebAssembly.Instance(WASM), mem = I.exports.m, f = I.exports.f, sz = [a * pb, b * pa], at = [[0, 2 * sz[0]], [sz[0], 2 * sz[0] + sz[1]]], X0 = 2 * (sz[0] + sz[1]), V0 = X0 + Math.max(pa, pb);
    mem.grow(Math.ceil((V0 + Math.max(pa, pb)) * 4 / 65536)); const F = new Float32Array(mem.buffer);
    [M, E].forEach((Q, k) => { for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) { const x = Q[i * b + j]; F[at[k][0] + i * pb + j] = x; F[at[k][1] + j * pa + i] = x; } });
    const xs = [F.subarray(X0, X0 + b), F.subarray(X0, X0 + a)], pad = F.subarray(X0, V0);
    return (k, me, ro, u, v) => { const n = v.length; pad.fill(0); xs[me].set(ro); for (let i = 0; i < n; i++) F[V0 + i] = v[i]; f(at[k][me] * 4, X0 * 4, V0 * 4, n, (me ? pa : pb) * 4, u); for (let i = 0; i < n; i++) v[i] = F[V0 + i]; };
  }
  /* ---------- 解く ---------- */
  function* solve(o) { // o: A,B={h,w}, eq=matrix, tree の設定, iters
    const { eq, pot } = o, T = tree(o), n = [eq.a, eq.b], W = [Float64Array.from(o.A.w), Float64Array.from(o.B.w)];
    for (const N of T.nodes) { N.R = new Float64Array(n[N.p] * N.A.length); N.S = new Float64Array(n[N.p] * N.A.length); N.s = new Float64Array(n[N.p] * N.A.length); }
    const { M, E, a, b } = eq;
    const mul = kernel(M, E, a, b, o.slow);
    function end(t, me, ro) { // 終わりの点の損得（自分の手札ごと。相手の重み込み）
      const v = new Float64Array(n[me]), put = t.put[me], tot = pot + t.put[0] + t.put[1];
      if (t.t === 'f') mul(0, me, ro, t.w === me ? tot - put : -put, v);
      else if (me) { mul(0, 1, ro, tot - put, v); mul(1, 1, ro, -tot, v); } else { mul(0, 0, ro, -put, v); mul(1, 0, ro, tot, v); }
      return v;
    }
    const match = N => { const m = N.A.length, c = n[N.p], { R, s } = N; for (let i = 0; i < c; i++) { let t = 0; for (let k = 0; k < m; k++) t += R[i * m + k]; for (let k = 0; k < m; k++) s[i * m + k] = t > 0 ? R[i * m + k] / t : 1 / m; } };
    function walk(N, me, ro, rm, wt) {
      if (N.t) return end(N, me, ro);
      const m = N.A.length, c = n[N.p], s = N.s;
      if (N.p !== me) { const v = new Float64Array(n[me]); for (let k = 0; k < m; k++) { const q = new Float64Array(c); let any = 0; for (let j = 0; j < c; j++) any += q[j] = ro[j] * s[j * m + k]; if (!any) continue; const u = walk(N.A[k].n, me, q, rm, wt); for (let i = 0; i < v.length; i++) v[i] += u[i]; } return v; }
      match(N); const V = [], v = new Float64Array(c);
      for (let k = 0; k < m; k++) { const q = new Float64Array(c); for (let i = 0; i < c; i++) q[i] = rm[i] * s[i * m + k]; const u = V[k] = walk(N.A[k].n, me, ro, q, wt); for (let i = 0; i < c; i++) v[i] += u[i] * s[i * m + k]; }
      for (let i = 0; i < c; i++) for (let k = 0; k < m; k++) { const o = i * m + k; N.R[o] = Math.max(0, N.R[o] + V[k][i] - v[i]); N.S[o] += wt * rm[i] * s[o]; }
      return v;
    }
    const its = o.iters || 250;
    for (const N of T.nodes) match(N);
    for (let t = 1; t <= its; t++) { walk(T.root, 0, W[1], W[0], t); walk(T.root, 1, W[0], W[1], t); if (t % 10 === 0) yield t / its; }
    for (const N of T.nodes) { const m = N.A.length; for (let i = 0; i < n[N.p]; i++) { let z = 0; for (let k = 0; k < m; k++) z += N.S[i * m + k]; for (let k = 0; k < m; k++) N.s[i * m + k] = z > 0 ? N.S[i * m + k] / z : N.s[i * m + k]; } } // s は平均の打ち方
    // 決まった打ち方どうしの期待値。br=true なら自分だけ一番得な手を選ぶ
    function val(N, me, ro, br) {
      if (N.t) return end(N, me, ro); const m = N.A.length, c = n[N.p], v = new Float64Array(n[me]);
      if (N.p !== me) { for (let k = 0; k < m; k++) { const q = new Float64Array(c); for (let j = 0; j < c; j++) q[j] = ro[j] * N.s[j * m + k]; const u = val(N.A[k].n, me, q, br); for (let i = 0; i < v.length; i++) v[i] += u[i]; } return v; }
      if (br) v.fill(-Infinity); for (let k = 0; k < m; k++) { const u = val(N.A[k].n, me, ro, br); for (let i = 0; i < c; i++) v[i] = br ? Math.max(v[i], u[i]) : v[i] + u[i] * N.s[i * m + k]; } return v;
    }
    const mass = (me, ro) => { const v = new Float64Array(n[me]); for (let i = 0; i < a; i++) for (let j = 0; j < b; j++) if (M[i * b + j]) { if (me) v[j] += ro[i]; else v[i] += ro[j]; } return v; };
    const dot = (x, y) => { let s = 0; for (let i = 0; i < x.length; i++) s += x[i] * y[i]; return s; }, Z = dot(W[0], mass(0, W[1]));
    // どちらかが打ち方を変えて得できる量（ポットに対する割合）。0に近いほど釣り合っている
    const gap = () => { let g = 0; for (const me of [0, 1]) g += dot(W[me], val(T.root, me, W[1 - me], true)) - dot(W[me], val(T.root, me, W[1 - me])); return g / Z / 2 / pot; };
    // 実際に通った道をたどった時点での、両者の重み
    function at(path) { let N = T.root; const w = [W[0].slice(), W[1].slice()]; for (const [k, to] of path) { const i = N.A.findIndex(x => x.k === k && (k !== 'b' && k !== 'r' || x.to === to)); if (i < 0) return null; const m = N.A.length; for (let j = 0; j < w[N.p].length; j++) w[N.p][j] *= N.s[j * m + i]; N = N.A[i].n; } return { N, w }; }
    // その点での打ち方ごとの期待値（降りる=0 にそろえる）と頻度
    function look(path, idx) {
      const P = at(path); if (!P || P.N.t) return null; const { N, w } = P, me = N.p, ro = w[1 - me], ms = mass(me, ro), m = N.A.length;
      const V = N.A.map(x => val(x.n, me, ro));
      return { me, w, N, acts: N.A.map((x, k) => ({ k: x.k, to: x.to, f: N.s[idx * m + k], ev: ms[idx] ? V[k][idx] / ms[idx] + N.put[me] : 0 })), freq: i => N.A.map((_, k) => N.s[i * m + k]) };
    }
    // 仕上げ: 相手の手札を big まで増やし、似た強さの手の打ち方をまねさせて、手札 idx の期待値を計算し直す
    function refine(path, idx, big, me) {
      const P = at(path); if (!P || P.N.t) return null; const c = big.w.length, near = big.near;
      const st = (N, j, k) => { const m = N.A.length, o = near[j]; return (N.s[o[0] * m + k] + N.s[o[1] * m + k] + N.s[o[2] * m + k]) / 3; };
      const lone = N => { const m = N.A.length; return k => N.s[idx * m + k]; };
      const fin = (t, w) => { const put = t.put[me], tot = pot + t.put[0] + t.put[1]; let v = 0; if (t.t === 'f') { for (let j = 0; j < c; j++) v += w[j]; return v * (t.w === me ? tot - put : -put); } for (let j = 0; j < c; j++) v += w[j] * (big.e[j] * tot - put); return v; };
      const go = (N, w) => { if (N.t) return fin(N, w); let v = 0; if (N.p === me) { const s = lone(N); N.A.forEach((x, k) => { const q = s(k); if (q > .001) v += q * go(x.n, w); }); } else N.A.forEach((x, k) => { const q = new Float64Array(c); for (let j = 0; j < c; j++) q[j] = w[j] * st(N, j, k); v += go(x.n, q); }); return v; };
      const w = Float64Array.from(big.w); let N = T.root;
      for (const [k, to] of path) { const i = N.A.findIndex(x => x.k === k && (k !== 'b' && k !== 'r' || x.to === to)); if (N.p !== me) for (let j = 0; j < c; j++) w[j] *= st(N, j, i); N = N.A[i].n; }
      let z = 0; for (let j = 0; j < c; j++) z += w[j]; if (!z) return null; let e = 0; for (let j = 0; j < c; j++) e += w[j] * big.e[j];
      const own = lone(N); return { eq: e / z, w, acts: N.A.map((x, k) => ({ k: x.k, to: x.to, f: own(k), ev: go(x.n, w) / z + N.put[me] })) };
    }
    // 大きい範囲の重みを、通った道の打ち方で更新する
    function follow(path, side, big) { let N = T.root; for (const [k, to] of path) { const i = N.A.findIndex(x => x.k === k && (k !== 'b' && k !== 'r' || x.to === to)); if (i < 0) return; if (N.p === side) { const m = N.A.length; for (let j = 0; j < big.w.length; j++) { const o = big.near[j]; big.w[j] *= Math.max(.04, (N.s[o[0] * m + i] + N.s[o[1] * m + i] + N.s[o[2] * m + i]) / 3); } } N = N.A[i].n; if (N.t) return; } }
    return { at, look, gap, refine, follow, tree: T };
  }
  const finish = g => { let x; while (!(x = g.next()).done); return x.value; };

  /* ---------- 手の種類 ---------- */
  const KIND = X.HE ? ['フルハウス以上', 'フラッシュ', 'ストレート', 'スリーカード', 'ツーペア', '一番上のペア以上', '大きな待ち', '弱いペア', '何もない'] : ['フルハウス以上', 'フラッシュ', 'ストレート', 'スリーカード', 'ツーペア', 'ワンペアと大きな待ち', '待ちだけ', 'ワンペア', '何もない'];
  // ホールデム: 場だけでできている役は、自分の役に数えない
  function kind2(h, bd) {
    const s = X.score(h, bd), k = X.cat(s), B = bd.map(c => c >> 2), n = v => B.filter(x => x === v).length, x = h[0] >> 2, y = h[1] >> 2, top = Math.max(...B);
    if (bd.length > 4 && s === X.evN([], bd)) return 8; if (k > 3) return k >= 6 ? 0 : k === 5 ? 1 : 2;
    const mine = x === y ? 2 + n(x) : Math.max(n(x), n(y)) + 1; if (k === 3 && mine > 2) return 3; if (k === 2 && x !== y && n(x) === 1 && n(y) === 1) return 4;
    const pr = x === y ? x : Math.max(n(x) ? x : -1, n(y) ? y : -1); if (pr >= top) return 5; if (bd.length < 5 && X.bigOuts(h, bd).length >= 8) return 6; return pr >= 0 ? 7 : 8;
  }
  function kind(h, bd) { if (X.HE) return kind2(h, bd); const k = X.cat(X.score(h, bd)); if (k >= 6) return 0; if (k === 5) return 1; if (k === 4) return 2; if (k === 3) return 3; if (k === 2) return 4; const d = bd.length < 5 && X.bigOuts(h, bd).length >= 9; return k ? (d ? 5 : 7) : d ? 6 : 8; }
  // 範囲の中の強さの順番（0=弱い 1=強い）
  function ranks(eq, side, wo) { const c = side ? eq.b : eq.a, v = []; for (let i = 0; i < c; i++) { let s = 0, m = 0; for (let j = 0; j < (side ? eq.a : eq.b); j++) { const o = side ? j * eq.b + i : i * eq.b + j; s += (side ? eq.M[o] - eq.E[o] : eq.E[o]) * wo[j]; m += eq.M[o] * wo[j]; } v.push(m ? s / m : 0); } const o = v.map((_, i) => i).sort((x, y) => v[x] - v[y]), q = []; o.forEach((i, k) => q[i] = (k + .5) / c); return { v, q }; }
  // 見つもりで範囲をしぼる（3人以上が残っていた場など、1対1で解けない時に使う）
  const squeeze = (q, act) => act === 'b' || act === 'r' ? (q > (act === 'r' ? .8 : .68) ? 1 : q < .3 ? .2 : act === 'r' ? .15 : .4) : act === 'c' ? (q < .3 ? .08 : q > .92 ? .6 : 1) : q > .88 ? .55 : 1;

  // 大きい範囲の手それぞれに、代表の中から似ている3つ（勝率が近く、手の種類が同じ）を結びつける
  function link(big, rep, foe, bd, runs, r) { // rep/foe = {h,w}。big.e は hero（foe の1つ目）から見た勝率ではなく、別に入れる
    const eq = matrix(big.h, foe.h, bd, runs, r), v = ranks(eq, 0, foe.w).v, e2 = matrix(rep.h, foe.h, bd, runs, r), u = ranks(e2, 0, foe.w).v, ku = rep.h.map(h => kind(h, bd));
    big.v = v; big.near = big.h.map((h, i) => { const k = kind(h, bd); let a = [9, 0], b = [9, 0], c = [9, 0]; for (let j = 0; j < u.length; j++) { const d = Math.abs(u[j] - v[i]) + (ku[j] === k ? 0 : .07); if (d < a[0]) { c = b; b = a; a = [d, j]; } else if (d < b[0]) { c = b; b = [d, j]; } else if (d < c[0]) c = [d, j]; } return [a[1], b[1], c[1]]; });
  }
  // 1つの場を解く。st = { bd, pot, stack, sizes, path, hero, me:自分の側(0=先に動く), big:[先, 後], root }
  function* street(o) {
    const { bd, me, hero, r } = o, foe = 1 - me, nb = 5 - bd.length, dead = c => bd.includes(c);
    for (const B of o.big) { const k = B.h.map((h, i) => i).filter(i => B.w[i] > 0 && !B.h[i].some(dead)); B.h = k.map(i => B.h[i]); B.w = k.map(i => B.w[i]); }
    const few = (B, n) => { const T = B.w.reduce((s, x) => s + x, 0), step = T / n, h = []; let u = r() * step, a = 0; B.w.forEach((x, i) => { a += x; while (u < a && h.length < n) { h.push(B.h[i]); u += step; } }); return { h, w: h.map(() => 1) }; };
    const S = [few(o.big[0], me ? 250 : 149), few(o.big[1], me ? 149 : 250)]; S[me].h.unshift(hero); S[me].w.unshift(.05); yield 0;
    const eq = matrix(S[0].h, S[1].h, bd, nb === 2 ? 90 : 44, r); yield .05;
    for (const k of [0, 1]) { link(o.big[k], S[k], { h: S[1 - k].h.slice(0, 150), w: S[1 - k].w.slice(0, 150) }, bd, nb === 2 ? 14 : 10, r); yield .08; }
    // 相手の大きい範囲に対する、自分の手札の勝率
    const F = o.big[foe], ok = F.h.map(h => !h.some(c => hero.includes(c))), sel = F.h.map((_, i) => i).filter(i => ok[i]), big = { h: sel.map(i => F.h[i]), w: sel.map(i => F.w[i]), near: sel.map(i => F.near[i]) };
    big.e = matrix([hero], big.h, bd, nb === 2 ? 160 : 44, r).E; yield .1;
    const it = solve({ A: S[0], B: S[1], eq, pot: o.pot, stack: o.stack, sizes: o.sizes, path: o.path, root: o.root, iters: o.iters || 180, slow: o.slow }); let x; while (!(x = it.next()).done) yield .1 + x.value * .88;
    return { g: x.value, S, eq, big, me };
  }

  // 頻度を整える: 釣り合った打ち方では損な手を混ぜないので、期待値がポットの数%以上おとる手の頻度を下げる（代表の手札だけで解いた時の揺れをならす）
  function tidy(acts, pot) { const m = Math.max(...acts.map(a => a.ev)), w = acts.map(a => (a.f + .04) * Math.exp(-(m - a.ev) / (pot * .025))), s = w.reduce((x, y) => x + y, 0); return acts.map((a, i) => ({ ...a, f: w[i] / s })); }

  // 次の1枚ごとの勝率
  function nextCards(h, bd, V, r, runs = 5, max = 90) {
    const idx = V.w.map((x, i) => i).filter(i => V.w[i] > 0 && !V.h[i].some(c => h.includes(c))), tot = idx.reduce((s, i) => s + V.w[i], 0), pickd = [];
    for (let k = 0; k < Math.min(max, idx.length * 3); k++) { let u = r() * tot; for (const i of idx) if ((u -= V.w[i]) <= 0) { pickd.push(V.h[i]); break; } }
    const o = {}; for (const c of X.rest([...h, ...bd])) { let w = 0, n = 0; const B = [...bd, c], d = X.rest([...h, ...B]); for (const v of pickd) { if (v.includes(c)) continue; for (let t = 0; t < (B.length < 5 ? runs : 1); t++) { let F = B; if (B.length < 5) { let x; do x = d[r() * d.length | 0]; while (v.includes(x)); F = [...B, x]; } const a = X.score(h, F), b = X.score(v, F); w += a > b ? 1 : a === b ? .5 : 0; n++; } } if (n > 5) o[c] = w / n; } return o;
  }
  // 最強の役を作る2枚の組み合わせを、自分の手札がどれだけ消しているか
  function blockers(h, bd) { const d = X.rest(bd); let top = -1, all = [], n = 0; for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) { const s = X.pairScore(d[i], d[j], bd); if (s > top) { top = s; all = []; } if (s === top) all.push([d[i], d[j]]); } n = all.filter(p => !p.some(c => h.includes(c))).length; return { top, all: all.length, left: n }; }

  return { rng, sample, matrix, tree, solve, finish, KIND, kind, fast: !!WASM, ranks, squeeze, link, street, tidy, nextCards, blockers };
})(typeof PLO === 'undefined' ? require('./engine.js') : PLO, typeof HAND4 === 'undefined' ? require('./hands.js') : HAND4);
if (typeof module !== 'undefined') module.exports = SOLVER;
