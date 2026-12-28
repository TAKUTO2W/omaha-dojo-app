// 計算部分（画面には触らない）。GAME が 'nlh' ならノーリミットホールデム（手札2枚・7枚から好きな5枚・上限なし）、それ以外はポットリミットオマハ
// カードは 0〜51 の数字。数字>>2 が強さ(0=2 … 12=A)、数字&3 がマーク(0♠ 1♥ 2♦ 3♣)
const PLO = (HAND4 => {
  const HE = typeof GAME !== 'undefined' && GAME === 'nlh', HN = HE ? 2 : 4; // HN=手札の枚数
  const RANK = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
  const SUIT = ['♠','♥','♦','♣'];
  const CAT = ['ハイカード','ワンペア','ツーペア','スリーカード','ストレート','フラッシュ','フルハウス','フォーカード','ストレートフラッシュ'];

  // 早見表
  const POP = new Uint8Array(8192), STR = new Uint8Array(8192), SUM = new Uint8Array(8192), TOP = new Uint8Array(8192);
  for (let m = 1; m < 8192; m++) {
    for (let r = 0; r < 13; r++) if (m >> r & 1) { POP[m]++; SUM[m] += r; TOP[m] = r; }
    for (let t = 12; t >= 4; t--) if ((m >> (t - 4) & 31) === 31) { STR[m] = t; break; }
    if (!STR[m] && (m & 0b1000000001111) === 0b1000000001111) STR[m] = 3; // A-2-3-4-5
  }

  // 5枚の強さを1つの数にする。大きいほど強い
  function ev5(a, b, c, d, e) {
    const ra = a >> 2, rb = b >> 2, rc = c >> 2, rd = d >> 2, re = e >> 2;
    const A = 1 << ra, B = 1 << rb, C = 1 << rc, D = 1 << rd, F = 1 << re;
    const m = A | B | C | D | F, n = POP[m];
    if (n === 5) {
      const s = STR[m], fl = ((a ^ b) & 3) === 0 && ((a ^ c) & 3) === 0 && ((a ^ d) & 3) === 0 && ((a ^ e) & 3) === 0;
      if (fl) return s ? 8 << 20 | s : 5 << 20 | m;
      return s ? 4 << 20 | s : m;
    }
    const x = A ^ B ^ C ^ D ^ F;
    if (n === 4) return 1 << 20 | TOP[m & ~x] << 13 | x;
    const tot = ra + rb + rc + rd + re;
    if (n === 3) {
      if (x !== m) return 2 << 20 | (m & ~x) << 4 | TOP[x];
      const t = (tot - SUM[m]) / 2;
      return 3 << 20 | t << 13 | (m & ~(1 << t));
    }
    const p = TOP[x], q = TOP[m & ~x];
    return tot === p + 4 * q ? 7 << 20 | q << 4 | p : 6 << 20 | p << 4 | q;
  }

  // 5〜7枚から好きな5枚を選んだ時の強さ（ホールデム用）。数の形は ev5 と同じ
  const cut = (m, k) => { while (POP[m] > k) m &= m - 1; return m; };
  function evN(h, bd) {
    let s0 = 0, s1 = 0, s2 = 0, s3 = 0, m = 0, two = 0, three = 0, four = 0;
    for (let i = 0, n = h.length + bd.length; i < n; i++) { const c = i < h.length ? h[i] : bd[i - h.length], r = 1 << (c >> 2); four |= three & r; three |= two & r; two |= m & r; m |= r; switch (c & 3) { case 0: s0 |= r; break; case 1: s1 |= r; break; case 2: s2 |= r; break; default: s3 |= r; } }
    const f = POP[s0] > 4 ? s0 : POP[s1] > 4 ? s1 : POP[s2] > 4 ? s2 : POP[s3] > 4 ? s3 : 0;
    if (f && STR[f]) return 8 << 20 | STR[f];
    if (four) { const q = TOP[four]; return 7 << 20 | q << 4 | TOP[m & ~(1 << q)]; }
    if (three) { const q = TOP[three], p = two & ~(1 << q); if (p) return 6 << 20 | q << 4 | TOP[p]; }
    if (f) return 5 << 20 | cut(f, 5);
    if (STR[m]) return 4 << 20 | STR[m];
    if (three) { const q = TOP[three]; return 3 << 20 | q << 13 | cut(m & ~(1 << q), 2); }
    if (two) { const a = 1 << TOP[two], b = two & ~a; if (b) { const d = 1 << TOP[b]; return 2 << 20 | (a | d) << 4 | TOP[m & ~a & ~d]; } return 1 << 20 | TOP[two] << 13 | cut(m & ~a, 3); }
    return cut(m, 5);
  }
  // オマハ: 手札から必ず2枚、場から必ず3枚
  function score(h, bd) {
    if (HE) return evN(h, bd);
    let best = -1; const n = bd.length;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 4; j++)
      for (let a = 0; a < n - 2; a++) for (let b = a + 1; b < n - 1; b++) for (let c = b + 1; c < n; c++) {
        const s = ev5(h[i], h[j], bd[a], bd[b], bd[c]); if (s > best) best = s;
      }
    return best;
  }
  function pairScore(x, y, bd) {
    if (HE) return evN([x, y], bd);
    let best = -1; const n = bd.length;
    for (let a = 0; a < n - 2; a++) for (let b = a + 1; b < n - 1; b++) for (let c = b + 1; c < n; c++) {
      const s = ev5(x, y, bd[a], bd[b], bd[c]); if (s > best) best = s;
    }
    return best;
  }
  function best(h, bd) {
    if (HE) { // 使った5枚を探す。同じ強さなら、手札を多く使う組を見せる
      const A = [...h, ...bd], n = A.length, s = evN(h, bd); let r = null;
      for (let a = 0; a < n - 4; a++) for (let b = a + 1; b < n - 3; b++) for (let c = b + 1; c < n - 2; c++) for (let d = c + 1; d < n - 1; d++) for (let e = d + 1; e < n; e++) if (!r && ev5(A[a], A[b], A[c], A[d], A[e]) === s) r = [a, b, c, d, e];
      return { s, hole: r.filter(i => i < h.length).map(i => A[i]), board: r.filter(i => i >= h.length).map(i => A[i]) };
    }
    let r = { s: -1 }; const n = bd.length;
    for (let i = 0; i < 3; i++) for (let j = i + 1; j < 4; j++)
      for (let a = 0; a < n - 2; a++) for (let b = a + 1; b < n - 1; b++) for (let c = b + 1; c < n; c++) {
        const s = ev5(h[i], h[j], bd[a], bd[b], bd[c]);
        if (s > r.s) r = { s, hole: [h[i], h[j]], board: [bd[a], bd[b], bd[c]] };
      }
    return r;
  }
  // 9枚から自由に5枚選べた場合（ひっかけ問題用）
  function free(cs) {
    let b = -1; const n = cs.length;
    for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) for (let k = j + 1; k < n; k++)
      for (let l = k + 1; l < n; l++) for (let m = l + 1; m < n; m++) b = Math.max(b, ev5(cs[i], cs[j], cs[k], cs[l], cs[m]));
    return b;
  }
  const cat = s => s >> 20;
  function name(s, full) { // full=true なら、同じ役どうしの差が分かるように残りのカードも出す
    const c = s >> 20, v = s & 0xfffff, R = r => RANK[r];
    const bits = m => { const o = []; for (let r = 12; r >= 0; r--) if (m >> r & 1) o.push(R(r)); return o; };
    switch (c) {
      case 0: return `ハイカード（${full ? bits(v).join('・') : R(TOP[v])}）`;
      case 1: return `ワンペア（${R(v >> 13)}${full ? '、残り' + bits(v & 8191).join('・') : ''}）`;
      case 2: return `ツーペア（${bits(v >> 4).join('と')}${full ? '、残り' + R(v & 15) : ''}）`;
      case 3: return `スリーカード（${R(v >> 13)}${full ? '、残り' + bits(v & 8191).join('・') : ''}）`;
      case 4: return `ストレート（${R(v)}まで）`;
      case 5: return `フラッシュ（${full ? bits(v).join('・') : '一番上が' + R(TOP[v])}）`;
      case 6: return `フルハウス（${R(v >> 4)}が3枚と${R(v & 15)}が2枚）`;
      case 7: return `フォーカード（${R(v >> 4)}${full ? '、残り' + R(v & 15) : ''}）`;
      default: return v === 12 ? 'ロイヤルフラッシュ' : `ストレートフラッシュ（${R(v)}まで）`;
    }
  }

  const rest = used => { const u = new Set(used), o = []; for (let c = 0; c < 52; c++) if (!u.has(c)) o.push(c); return o; };
  function draw(d, n) { // d の先頭 n 枚をランダムにする
    for (let i = 0; i < n; i++) { const j = i + Math.random() * (d.length - i) | 0, t = d[i]; d[i] = d[j]; d[j] = t; }
  }
  const parse = str => str.trim().split(/\s+/).map(t => '23456789TJQKA'.indexOf(t[0]) * 4 + 'shdc'.indexOf(t[1]));

  // 最初の4枚のざっくり点数（CPUと勝率計算の「強めの手」を選ぶため）
  function pre(h) {
    if (HE) return 100 - 100 * HAND4.top(h);
    const r = h.map(c => c >> 2).sort((a, b) => b - a), sc = [0, 0, 0, 0], cnt = {};
    h.forEach(c => sc[c & 3]++); r.forEach(x => cnt[x] = (cnt[x] || 0) + 1);
    let p = r.reduce((s, x) => s + x * .9, 0);
    for (const k in cnt) { if (cnt[k] === 2) p += 5 + k * 1.1; if (cnt[k] === 3) p -= 6; if (cnt[k] === 4) p -= 25; }
    for (let s = 0; s < 4; s++) if (sc[s] >= 2) { const hi = Math.max(...h.filter(c => (c & 3) === s).map(c => c >> 2)); p += (hi === 12 ? 8 : 4.5) - (sc[s] - 2) * 2; }
    for (let i = 0; i < 3; i++) { const g = r[i] - r[i + 1]; if (g >= 1 && g <= 3) p += 4.2 - g; }
    return p;
  }

  // 勝率の見積もり（ランダムに何度も配ってみる）。k>1 なら相手1人を「k個の手のうち一番強い手」とみなす
  function equity(h, bd, opp, trials, k = 1) {
    const d = rest([...h, ...bd]), nb = 5 - bd.length, need = nb + (opp - 1) * HN + k * HN, tk = p => HE ? [d[p], d[p + 1]] : [d[p], d[p + 1], d[p + 2], d[p + 3]];
    let win = 0; const B = bd.concat(new Array(nb).fill(0));
    for (let t = 0; t < trials; t++) {
      draw(d, need);
      let p = 0; for (let i = 0; i < nb; i++) B[bd.length + i] = d[p++];
      const me = score(h, B); let ties = 1, lose = false;
      let v = null, vs = -1e9;
      for (let i = 0; i < k; i++) {
        const o = tk(p); p += HN;
        if (k === 1) { v = o; break; }
        const s = bd.length ? score(o, bd) : pre(o); if (s > vs) { vs = s; v = o; }
      }
      let s = score(v, B); if (s > me) lose = true; else if (s === me) ties++;
      for (let i = 1; i < opp && !lose; i++) {
        s = score(tk(p), B); p += HN;
        if (s > me) lose = true; else if (s === me) ties++;
      }
      if (!lose) win += 1 / ties;
    }
    return win / trials;
  }
  // 相手の手札が全部分かっているときの本当の勝率（手が終わった後の答え合わせ用）
  function known(h, others, bd, trials) {
    const d = rest([...h, ...others.flat(), ...bd]), nb = 5 - bd.length, T = nb ? trials : 1; let w = 0;
    for (let t = 0; t < T; t++) {
      draw(d, nb); const B = bd.concat(d.slice(0, nb)), me = score(h, B); let ties = 1;
      for (const o of others) { const x = score(o, B); if (x > me) { ties = 0; break; } if (x === me) ties++; }
      if (ties) w += 1 / ties;
    }
    return w / T;
  }
  function versus(a, b, bd, trials) { // 手札どうしの勝率
    const d = rest([...a, ...b, ...bd]), nb = 5 - bd.length; let w = 0;
    for (let t = 0; t < trials; t++) { draw(d, nb); const B = bd.concat(d.slice(0, nb)), x = score(a, B), y = score(b, B); w += x > y ? 1 : x === y ? .5 : 0; }
    return w / trials;
  }
  // 今の自分に勝っている「2枚の組み合わせ」を数える
  function beaten(h, bd) {
    const me = score(h, bd), d = rest([...h, ...bd]); let n = 0, all = 0, top = -1;
    for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) { const s = pairScore(d[i], d[j], bd); all++; if (s > me) n++; if (s > top) top = s; }
    return { n, all, top };
  }
  // 次の1枚でストレートになるカード
  function straightOuts(h, bd) {
    const has = B => { if (HE) { const s = evN(h, B), k = cat(s); return (k === 4 || k === 8) && (B.length < 5 || s > evN([], B)); } for (let i = 0; i < 3; i++) for (let j = i + 1; j < 4; j++) for (let a = 0; a < B.length - 2; a++) for (let b = a + 1; b < B.length - 1; b++) for (let c = b + 1; c < B.length; c++) { const k = cat(ev5(h[i], h[j], B[a], B[b], B[c])); if (k === 4 || k === 8) return true; } return false; };
    if (has(bd)) return null;
    return rest([...h, ...bd]).filter(c => has([...bd, c]));
  }
  // 次の1枚でストレート以上に「良くなる」カード
  function bigOuts(h, bd) {
    const now = cat(score(h, bd));
    return rest([...h, ...bd]).filter(c => { const B = [...bd, c], k = cat(score(h, B)); return k >= 4 && k > now && !(HE && B.length > 4 && cat(evN([], B)) === k); }); // ホールデム: 場だけでできて全員が使える役は、自分が伸びたことにならない
  }

  /* ---------- ゲームの進行 ---------- */
  const SB = 1, BB = 2, BUY = 200;
  const pot = g => g.P.reduce((s, p) => s + p.total, 0);
  const live = g => g.P.filter(p => !p.folded);
  function create(n, cpus) {
    return { v: 2, btn: Math.random() * n | 0, no: 0, P: Array.from({ length: n }, (_, i) => ({ ...(i ? cpus[i - 1] : { name: 'あなた' }), stack: BUY, net: 0 })) };
  }
  function put(p, x) { x = Math.min(x, p.stack); p.stack -= x; p.bet += x; p.total += x; if (!p.stack) p.allin = true; return x; }
  function start(g, deck) {
    const n = g.P.length; g.no++; g.btn = (g.btn + 1) % n;
    if (!deck) { deck = rest([]); draw(deck, 52); }
    g.deck = deck.slice(); g.cards = deck.slice(0, HN * n + 5); g.board = []; g.st = 0; g.over = false; g.pend = null; g.result = null; g.endAt = -1; g.raises = 0; g.log = [];
    for (const p of g.P) {
      if (!g.cut && p.stack < BUY / 2) p.stack = BUY; // cut: 足さずに続ける（チップが無くなった人は sweep で席を立つ）
      Object.assign(p, { bet: 0, total: 0, folded: false, allin: false, acted: false, last: '', top: null, hole: g.deck.splice(0, HN).sort((a, b) => b - a), from: p.stack });
    }
    const s = n === 2 ? g.btn : (g.btn + 1) % n, b = (s + 1) % n;
    put(g.P[s], SB); put(g.P[b], BB); g.P[s].last = 'SB 1'; g.P[b].last = 'BB 2'; g.sbAt = s; g.bbAt = b;
    g.cur = n === 2 ? Math.max(g.P[s].bet, g.P[b].bet) : BB; g.lastR = BB; g.toAct = -1; seek(g, b); // 参加料だけで持ち分が尽きた人は飛ばす
    return g;
  }
  // チップが無くなった人の席を片づける。次のボタンは、残った人の中で順番どおりに回る。返り値は席を立った人
  function sweep(g) {
    const n = g.P.length, out = g.P.filter(p => !p.stack); if (!out.length) return out;
    let k = (g.btn + 1) % n; while (!g.P[k].stack && k !== g.btn) k = (k + 1) % n;
    const nx = g.P[k]; g.P = g.P.filter(p => p.stack); const m = g.P.length;
    if (m) g.btn = (g.P.indexOf(nx) - 1 + m) % m; return out;
  }
  // ポットリミット: 上げられる最大 = いまの賭け額 +（コールしたあとのポット）
  const maxTo = (potNow, cur, mine) => cur + potNow + (cur - mine);
  // ホールデムでよく使われる額。最初のラウンド: 1回目=大ブラインドの2.5倍＋先に入った人数、2回目=3〜4倍、3回目=2.3倍、4回目から=全部。場が開いてから: ポットの約3分の2
  function usual(g, p, P, gap, all) {
    let to; const i = g.P.indexOf(p);
    if (!g.st) { const lim = g.P.filter(q => q !== p && !q.folded && q.acted && q.bet === BB).length, oop = i === g.sbAt || i === g.bbAt; to = !g.raises ? BB * ((i === g.sbAt && g.P.length > 2 ? 3 : 2.5) + lim) : g.raises === 1 ? g.cur * (oop ? 4 : 3) : g.raises === 2 ? g.cur * 2.3 : all; if (to > all * .45) to = all; }
    else { to = g.cur + (P + gap) * (g.cur ? .75 : .66); if (all - to < (P + 2 * to) * .25) to = all; }
    return Math.round(to);
  }
  // std=ふつうの額 / hi=おすすめの幅の上（オマハはどちらも上限）
  function legal(g) {
    const p = g.P[g.toAct], gap = g.cur - p.bet, call = Math.min(gap, p.stack), P = pot(g), all = p.bet + p.stack;
    const potTo = maxTo(P, g.cur, p.bet), max = HE ? all : Math.min(potTo, all);
    const min = Math.min(g.cur ? g.cur + g.lastR : BB, max);
    const others = g.P.some(q => q !== p && !q.folded && !q.allin);
    const lim = x => Math.max(min, Math.min(max, x)), half = lim(g.cur + Math.round((P + gap) / 2)), std = HE ? lim(usual(g, p, P, gap, all)) : max;
    return { call, pot: P, min, max, potTo, half: HE && !g.st ? std : half, std, hi: HE ? (g.st ? Math.max(std, lim(potTo)) : std) : max, canRaise: !p.acted && p.stack > gap && others };
  }
  const needs = (g, p) => !p.folded && !p.allin && (!p.acted || p.bet < g.cur);
  function act(g, type, to) {
    const i = g.toAct, p = g.P[i], L = legal(g), before = L.pot, owed = L.call;
    if (type === 'raise' && !L.canRaise) type = 'call';
    if (type === 'fold' && L.call === 0) type = 'call';
    if (type === 'fold') { p.folded = true; p.last = 'フォールド'; }
    else if (type === 'call') { put(p, L.call); p.last = L.call ? `コール ${L.call}` : 'チェック'; }
    else {
      to = Math.max(L.min, Math.min(L.max, Math.round(to)));
      const inc = to - g.cur, first = g.cur === 0; put(p, to - p.bet);
      if (inc >= g.lastR) { g.lastR = inc; g.P.forEach(q => { if (q !== p) q.acted = false; }); }
      g.cur = to; g.raises++; p.last = first ? `ベット ${to}` : `レイズ ${to}`;
    }
    p.acted = true; if (p.allin && type !== 'fold') p.last += '（全部）';
    g.log.push({ st: g.st, i, t: p.last, k: type, b: p.bet, q: before, c: owed }); // k=打ち方 b=出した合計 q=打つ前のポット c=払う額
    g.toAct = -1;
    if (live(g).length === 1) { g.pend = 'end'; g.endAt = g.board.length; return; } // endAt: 勝負がついた時の場の枚数
    seek(g, i);
  }
  function seek(g, from) {
    const n = g.P.length, able = live(g).filter(p => !p.allin);
    if (!(able.length <= 1 && able.every(p => p.bet >= g.cur)))
      for (let k = 1; k <= n; k++) { const j = (from + k) % n; if (needs(g, g.P[j])) { g.toAct = j; return; } }
    g.pend = 'street';
  }
  function advance(g) {
    const ended = g.pend === 'end'; // フロップ以降は、1人を残して全員が降りても、練習のため場を5枚まで開いて手札を見せ合う
    if (g.st === 3 || ended && !g.board.length) return settle(g); // 最初の4枚で全員が降りたら、場は開かずに終わる（役は無いので hands は空）
    g.pend = null; g.st++; g.cur = 0; g.lastR = BB; g.raises = 0;
    for (const p of g.P) { p.bet = 0; p.acted = false; if (!p.folded && !p.allin) p.last = ''; }
    g.board.push(...g.deck.splice(0, g.st === 1 ? 3 : 1));
    if (ended) g.pend = 'end'; else seek(g, g.btn);
  }
  function settle(g) {
    const n = g.P.length, L = live(g), won = new Array(n).fill(0);
    const tot = g.P.map(p => p.total).sort((a, b) => b - a), top = g.P.find(p => p.total === tot[0]);
    const back = tot[0] - tot[1]; if (back > 0) { top.total -= back; top.stack += back; } // 誰も受けなかった分は返す
    const P = pot(g), show = L.length > 1, hands = {};
    if (g.board.length === 5) g.P.forEach((p, i) => { hands[i] = best(p.hole, g.board); }); // 降りた人の手も見せる（チップの行き先には関係しない）
    const lv = [...new Set(L.map(p => p.total))].sort((a, b) => a - b), pots = []; let prev = 0;
    lv.forEach((v, k) => {
      const last = k === lv.length - 1;
      const amt = g.P.reduce((s, p) => s + (last ? p.total : Math.min(p.total, v)) - Math.min(p.total, prev), 0);
      const el = g.P.map((p, i) => i).filter(i => !g.P[i].folded && g.P[i].total >= v); prev = v;
      let w = el; if (show && el.length > 1) { const m = Math.max(...el.map(i => hands[i].s)); w = el.filter(i => hands[i].s === m); }
      const order = w.slice().sort((a, b) => (a - g.btn - 1 + n) % n - (b - g.btn - 1 + n) % n), q = Math.floor(amt / w.length);
      order.forEach((i, z) => won[i] += q + (z < amt - q * w.length ? 1 : 0)); pots.push({ amt, w });
    });
    g.P.forEach((p, i) => { p.stack += won[i]; p.net += won[i] - p.total; p.bet = 0; });
    g.over = true; g.pend = null; g.toAct = -1; g.result = { show, hands, won, pots, pot: P, gain: g.P.map((p, i) => won[i] - p.total) };
  }

  /* ---------- 席（ポジション） ---------- */
  const SEATS = { 2: ['BTN', 'BB'], 3: ['BTN', 'SB', 'BB'], 4: ['BTN', 'SB', 'BB', 'CO'], 5: ['BTN', 'SB', 'BB', 'HJ', 'CO'], 6: ['BTN', 'SB', 'BB', 'UTG', 'HJ', 'CO'], 7: ['BTN', 'SB', 'BB', 'UTG', 'LJ', 'HJ', 'CO'], 8: ['BTN', 'SB', 'BB', 'UTG', 'UTG+1', 'LJ', 'HJ', 'CO'] };
  const pos = (g, i) => { const n = g.P.length; return SEATS[n][(i - g.btn + n) % n]; };
  // そのラウンドで動く順番（席の番号の並び）
  function order(g, st = g.st) { const n = g.P.length, s = st ? g.btn + 1 : g.bbAt + 1; return Array.from({ length: n }, (_, k) => (s + k) % n); }

  // 最初の4枚の強さ（上位何%か）。hands.js の表から引く
  const top = p => p.top ?? (p.top = HAND4.top(p.hole)), EARLY = ['UTG', 'UTG+1', 'LJ'], LATE = ['CO', 'BTN', 'SB'];
  // 席と場面ごとの目安。n=人数 s=席 raises=上げた回数 limp=上げずに参加した人がいる in3=自分も一度上げている
  function bounds(n, s, raises, limp, in3, from) { // from=上げた人の席（ホールデムだけで使う）
    if (HE) {
      const hu = n === 2, open = hu ? .83 : { BTN: .45, CO: .28, HJ: .215, LJ: .175, 'UTG+1': .145, UTG: n > 6 ? .125 : .175, SB: .42, BB: .15 }[s], z = EARLY.includes(from) ? 0 : LATE.includes(from) ? 2 : 1;
      if (!raises) return { up: s === 'BB' ? (hu ? .3 : .15) : limp ? open * .65 : open, enter: s === 'SB' ? .46 : s === 'BB' ? 1 : limp ? open + .05 : open };
      if (raises === 1) return hu ? { enter: .62, up: .15 } : { enter: ({ BTN: [.155, .19, .235], CO: [.12, .145, .145], SB: [.105, .12, .15], BB: [.27, .33, .43] }[s] || [.11, .125, .13])[z], up: s === 'SB' ? [.075, .09, .125][z] : [.05, .065, .1][z] };
      return raises === 2 ? { up: .04, enter: in3 ? .13 : .06 } : { up: .025, enter: in3 ? .045 : .035 };
    }
    const hu = n === 2, open = hu ? .8 : { BTN: .48, CO: .34, HJ: .26, LJ: .21, 'UTG+1': .18, UTG: n > 6 ? .15 : .18, SB: .36, BB: .2 }[s];
    if (!raises) return { up: s === 'BB' ? (hu ? .35 : .18) : limp ? open * .7 : open, enter: s === 'SB' ? .55 : s === 'BB' ? 1 : limp ? open + .08 : open };
    if (raises === 1) return { enter: hu ? .65 : { BTN: .26, CO: .2, BB: .36 }[s] || .16, up: hu ? .15 : .07 };
    return { up: raises === 2 ? .05 : .03, enter: (raises === 2 ? .14 : .07) + (in3 ? .08 : 0) };
  }
  // 最初のラウンドの目安。enter=上位何%まで参加するか、up=上位何%まで上げるか
  function range(g, i) {
    const p = g.P[i], L = legal(g), need = L.call / (L.pot + L.call || 1);
    const limp = g.P.some((q, j) => j !== i && !q.folded && q.acted && q.bet === BB), fr = HE ? g.log.find(e => !e.st && e.k === 'raise') : null, B = bounds(g.P.length, pos(g, i), g.raises, limp, p.bet > BB, fr && pos(g, fr.i)), up = B.up;
    let enter = L.call || g.raises ? B.enter : 1;
    if (HE) { if (g.raises && need < .24) enter += need < .12 ? .25 : .07; if (g.raises === 1 && need > .4) enter = Math.max(up, enter * (need > .45 ? .4 : .65)); } // 大きく上げられたら絞る
    else if (g.raises && need < .27) enter += need < .15 ? .3 : .12; // 少ない額で続けられるなら広げる
    return { enter: Math.min(1, enter), up, limp, need };
  }

  // 記録した1手を、打った順に組み立て直す。steps 回だけ進めたところで止める（省略すると最後まで）
  // R: { n, b:ボタン, s:配る前の持ちチップ, d:カード（手札n人分と場5枚）, a:[[打ち方, 合計額]…] }
  function replay(R, steps = Infinity, who) {
    const n = R.n, g = { v: 2, cut: true, btn: (R.b - 1 + n) % n, no: 0, P: Array.from({ length: n }, (_, i) => ({ ...(who ? who(i) : { name: 'P' + i }), stack: R.s[i], net: 0 })) };
    start(g, R.d); let k = 0;
    while (!g.over && k < steps) { if (g.toAct >= 0) { if (k >= R.a.length) break; act(g, R.a[k][0], R.a[k][1]); k++; } else advance(g); }
    if (steps !== Infinity) while (!g.over && g.toAct < 0 && k < R.a.length) advance(g); // 次に打つ人の番まで場を開く
    return g;
  }

  // 相手が強気なほど「強い手を持っている」と見積もる
  const heat = g => g.st === 0 ? (g.cur > BB ? 2 : 1) : Math.min(3, 1 + g.raises);
  // 敵の強さ g.lv: 1=やさしい 2=ふつう 3=つよい。どの強さでも、ほかの人の手札は見ない
  function easy(g, p, L) { // 弱い手札でも参加し、相手の賭け方を気にせずコールしすぎる。強い手でも小さくしか賭けない
    const r = Math.random, A = p.aggr;
    if (!g.st) { const t = top(p), R = range(g, g.toAct); if (L.canRaise && t < .03 + A * .05 && r() < .5) return ['raise', L.half]; return !L.call || t < Math.min(.95, R.enter + (g.raises > 1 ? .2 : .4)) ? ['call'] : ['fold']; }
    const opp = live(g).length - 1, fair = 1 / (opp + 1), e = equity(p.hole, g.board, opp, 80, 1) + (r() - .5) * .16;
    if (!L.call) return L.canRaise && e > fair * 1.6 && r() < .2 + A * .35 ? ['raise', L.half] : ['call'];
    if (L.canRaise && e > .85 && r() < .3) return ['raise', L.half];
    return e > L.call / (L.pot + L.call) - .06 ? ['call'] : ['fold'];
  }
  // 相手1人ごとに、これまでの打ち方から手札の強さを読んだ勝率。ks[j]=その相手を「何個の手のうち一番強い手」とみなすか
  function readEq(h, bd, ks, trials) {
    const d = rest([...h, ...bd]), nb = 5 - bd.length, mx = ks.map(k => Math.ceil(k)), need = nb + 4 * mx.reduce((a, b) => a + b, 0), B = bd.concat(new Array(nb).fill(0)); let win = 0;
    const T = need > d.length ? 0 : trials; if (!T) return equity(h, bd, ks.length, trials, 2);
    for (let t = 0; t < T; t++) {
      draw(d, need); let q = 0; for (let i = 0; i < nb; i++) B[bd.length + i] = d[q++];
      const me = score(h, B); let ties = 1, lose = false;
      for (let z = 0; z < ks.length && !lose; z++) {
        const f = ks[z] | 0, c = f + (Math.random() < ks[z] - f ? 1 : 0); let v = null, vs = -1;
        for (let i = 0; i < c; i++) { const o = [d[q + 4 * i], d[q + 4 * i + 1], d[q + 4 * i + 2], d[q + 4 * i + 3]]; if (c === 1) { v = o; break; } const s = score(o, bd); if (s > vs) { vs = s; v = o; } }
        q += 4 * mx[z]; const s = score(v, B); if (s > me) lose = true; else if (s === me) ties++;
      }
      if (!lose) win += 1 / ties;
    }
    return win / T;
  }
  // ホールデム: 最初のラウンドの動きから、その人の手札の広さを読む（上位何%までか）
  function caps(g, j) { let c = 1; const n = g.P.length, s = pos(g, j); let up = 0; for (const e of g.log) { if (e.st) break; if (e.k === 'raise') { up++; if (e.i === j) c = Math.min(c, up === 1 ? bounds(n, s, 0).up * 1.15 : up === 2 ? .12 : .05); } else if (e.i === j && e.k === 'call' && e.c) c = Math.min(c, !up ? .6 : up === 1 ? (s === 'BB' ? .45 : .28) : .12); } return Math.max(.04, c); }
  // ホールデム: 相手1人ごとに、最初の広さ cs[j] の中から ks[j] 個の手を引き、場でいちばん強い手を持つとみなした勝率
  function readHE(h, bd, ks, cs, trials) {
    const d = rest([...h, ...bd]), nb = 5 - bd.length, B = bd.concat(new Array(nb).fill(0)), n = d.length, used = new Uint8Array(52); let win = 0;
    for (let t = 0; t < trials; t++) {
      const hold = []; let q = [];
      for (let z = 0; z < ks.length; z++) {
        const f = ks[z] | 0, c = Math.max(1, f + (Math.random() < ks[z] - f ? 1 : 0)); let v = null, vs = -1;
        for (let k = 0; k < c; k++) for (let w = 0; w < 60; w++) { const a = d[Math.random() * n | 0], b = d[Math.random() * n | 0]; if (a === b || used[a] || used[b] || w < 59 && HAND4.top([a, b]) > cs[z]) continue; const s = c > 1 ? evN([a, b], bd) : 0; if (s > vs) { vs = s; v = [a, b]; } break; }
        if (!v) { do v = [d[Math.random() * n | 0], d[Math.random() * n | 0]]; while (v[0] === v[1] || used[v[0]] || used[v[1]]); }
        used[v[0]] = used[v[1]] = 1; q.push(v[0], v[1]); hold.push(v);
      }
      for (let i = 0; i < nb; i++) { let a; do a = d[Math.random() * n | 0]; while (used[a]); used[a] = 1; q.push(a); B[bd.length + i] = a; }
      const me = evN(h, B); let ties = 1; for (const v of hold) { const s = evN(v, B); if (s > me) { ties = 0; break; } if (s === me) ties++; }
      if (ties) win += 1 / ties; for (const a of q) used[a] = 0;
    }
    return win / trials;
  }
  // これまでの賭け方から、何個の手のうち一番強い手とみなすか
  function reads(g, i, sm = 1, sf = 1) { return g.P.map((q, j) => j).filter(j => j !== i && !g.P[j].folded).map(j => { let k = 1, ck = false; for (const e of g.log) if (e.i === j && e.st) { ck = e.st === 3 && e.k === 'call' && !e.c; const z = e.k === 'raise' ? (e.b - (g.log.filter(x => x.st === e.st && x.i === j && x !== e && x.b < e.b).pop()?.b || 0)) / (e.q || 1) : 0; k += e.k === 'raise' ? (z > .55 ? 1.7 : .9) * (e.c ? 2 : 1) * (e.st === g.st ? sm : .8) : e.c ? .8 : 0; } return Math.min(9, ck ? 1 + (k - 1) * sf : k); }); }
  // 解説とおすすめに使う勝率。オマハは相手の強気さから、ホールデムは1人ずつの動きから見積もる
  function odds(g, i, trials) {
    const h = g.P[i].hole; if (!HE) return equity(h, g.board, live(g).length - 1, trials, heat(g));
    return readHE(h, g.board, reads(g, i), g.P.map((q, j) => j).filter(j => j !== i && !g.P[j].folded).map(j => caps(g, j)), trials);
  }
  function hardHE(g, p, L) {
    const r = Math.random, i = g.toAct, T = p.tight, A = p.aggr;
    if (!g.st) { const t = top(p), R = range(g, i); if (L.canRaise && (t < R.up * (.9 + A * .2) || g.raises === 1 && t > .16 && t < .24 && r() < .08 + A * .1)) return ['raise', L.std]; return !L.call || t < R.enter * (1.08 - T * .16) ? ['call'] : ['fold']; }
    const fo = g.P.map((q, j) => j).filter(j => j !== i && !g.P[j].folded), opp = fo.length, fair = 1 / (opp + 1), need = L.call / (L.pot + L.call), cs = fo.map(j => caps(g, j)), e = readHE(p.hole, g.board, reads(g, i), cs, 450);
    const river = g.st === 3, o = order(g).filter(j => !g.P[j].folded && !g.P[j].allin), late = o[o.length - 1] === i, first = g.log.filter(x => !x.st && x.k === 'raise').pop(), lead = first && first.i === i, dr = river ? 0 : bigOuts(p.hole, g.board).length;
    const by = f => Math.max(L.min, Math.min(L.max, g.cur + Math.round((L.pot + L.call) * f)));
    if (!L.call) {
      if (!L.canRaise) return ['call'];
      if (e > Math.max(fair * 1.32, opp > 1 ? .42 : .6) && (river || r() < .88)) return ['raise', e > .8 ? (river ? by(.85) : L.std) : e > .68 ? L.std : by(.4)];
      if (!river && dr >= 8 && opp < 3 && r() < .35 + A * .3) return ['raise', L.std]; // 大きな待ちは賭けながら引く
      if (g.st === 1 && lead && opp < 3 && r() < (opp === 1 ? .55 : .25)) return ['raise', by(.33)]; // 最初に上げた人の、小さい続けて賭け
      if (opp === 1 && (river ? e < .22 : late) && r() < .1 + A * .16) return ['raise', river ? by(.75) : by(.5)];
      return ['call'];
    }
    const strong = Math.max(.74, fair * 1.5);
    if (L.canRaise && e > strong && (e > .88 || r() < .65)) return ['raise', L.std];
    if (L.canRaise && !river && dr >= 12 && opp === 1 && r() < .2 + A * .2) return ['raise', L.std];
    return e > need + .015 - (river ? 0 : Math.min(.06, dr * .005)) ? ['call'] : ['fold'];
  }
  const HARD = { wide: 1, up: 1, val: 1.25, bet: .9, bluff: .08, rz: .62, rzp: .9, call: .02, tr: 500, kr: 2, kc: 1, kp: .3, mx: 5, sm: .5, ck: .5, thin: 1.15 }; // sm=リバーの小さい賭けの重み ck=リバーでチェックした人は弱めに見る
  function hard(g, p, L) { // 席と賭けられ方に合わせて手札を絞り、強い時は大きく賭け、足りない時は降りる
    const r = Math.random, H = HARD, i = g.toAct, T = p.tight, A = p.aggr; // 性格は、正しい打ち方から少しだけずらす
    if (!g.st) { const t = top(p), R = range(g, i); if (L.canRaise && t < R.up * H.up * (.85 + A * .3) && r() < .95) return ['raise', L.potTo]; return !L.call || t < R.enter * H.wide * (1.12 - T * .24) ? ['call'] : ['fold']; }
    const foes = g.P.map((q, j) => j).filter(j => j !== i && !g.P[j].folded), opp = foes.length, fair = 1 / (opp + 1), need = L.call / (L.pot + L.call);
    const read = (sm, sf = 1) => foes.map(j => { let k = 1, ck = false; for (const e of g.log) if (e.i === j) { ck = e.st === 3 && e.k === 'call' && !e.c;
      k += e.st ? e.k === 'raise' ? H.kr * (e.st === g.st ? sm : .7) : e.k === 'call' && e.c ? H.kc : 0 : e.k === 'raise' ? H.kp : 0; } return Math.min(H.mx, ck ? 1 + (k - 1) * sf : k); }), ks = read(1);
    const e = readEq(p.hole, g.board, ks, H.tr), o = order(g).filter(j => !g.P[j].folded && !g.P[j].allin), late = o[o.length - 1] === i, river = g.st === 3, big = e > Math.max(.6, fair * 1.6), made = river && cat(score(p.hole, g.board)) > 4;
    if (!L.call) { // 勝っていそうなら賭ける。リバーは次が無いので、強い手でのチェックはしない。ブラフはどうせ負ける手だけで
      if (!L.canRaise) return ['call'];
      if (e > fair * H.val && (big && river || r() < (big ? .96 : H.bet))) return ['raise', e > fair * 1.5 ? L.potTo : L.half];
      if (river && late && made && readEq(p.hole, g.board, read(1, H.ck), H.tr) > Math.max(.52, fair * H.thin)) return ['raise', L.half]; // 全員がチェックした最後の番に、フラッシュ以上でそのまま待たない
      return opp < 3 && (river ? opp === 1 && e < .2 && r() < H.bluff * 3 * (.4 + A) : late && r() < H.bluff * (.4 + A)) ? ['raise', L.potTo] : ['call'];
    }
    if (L.canRaise && e > Math.max(H.rz, fair * 1.5) && (e > .85 || r() < H.rzp)) return ['raise', L.potTo];
    if (made && L.canRaise && g.raises === 1 && L.call <= (L.pot - L.call) * .6 && e > .4 && readEq(p.hole, g.board, read(H.sm), H.tr) > H.rz) return ['raise', L.half]; // リバーの小さい賭けは、そこまで強い手と見ない。勝っていそうなら上げる
    return e > need + H.call ? ['call'] : ['fold'];
  }
  function decide(g, trials = 260) {
    const p = g.P[g.toAct], L = legal(g), r = Math.random, T = p.tight, A = p.aggr, size = () => r() < .55 ? (HE ? L.std : L.potTo) : L.half, lv = p.lv || g.lv;
    if (g.st === 3 && L.canRaise && cat(score(p.hole, g.board)) > 3 && !beaten(p.hole, g.board).n && !(HE && score(p.hole, g.board) === evN([], g.board))) return ['raise', lv === 1 ? L.half : HE ? L.std : L.potTo]; // リバーで絶対に負けない手は、どの強さでも必ず賭ける・上げる
    if (lv === 1) return easy(g, p, L); if (lv === 3) return HE ? hardHE(g, p, L) : hard(g, p, L);
    if (g.st === 0) {
      const t = top(p), R = range(g, g.toAct), wide = .55 + (1 - T) * 1.1;
      if (L.canRaise && t < R.up * (.6 + A * .8) && r() < .35 + A * .65) return ['raise', HE ? L.std : L.potTo];
      return !L.call || t < R.enter * wide ? ['call'] : ['fold'];
    }
    const opp = live(g).length - 1, fair = 1 / (opp + 1), e = odds(g, g.toAct, trials), rel = e / fair;
    const need = L.call / (L.pot + L.call);
    if (!L.call) {
      if (L.canRaise && (rel > 1.3 + T * .15 && r() < .35 + A * .55 || r() < A * .12)) return ['raise', size()];
      return ['call'];
    }
    if (L.canRaise && e > Math.min(.88, Math.max(.56, fair * 1.7) + g.raises * .06) && r() < .3 + A * .5) return ['raise', size()];
    if (e > need + T * .07 - .01) return ['call'];
    return ['fold'];
  }
  return { HE, HN, evN, caps, odds, readHE, RANK, SUIT, CAT, ev5, score, pairScore, best, free, cat, name, rest, draw, parse, pre, equity, known, versus, beaten, straightOuts, bigOuts, SB, BB, BUY, pot, live, create, start, sweep, maxTo, legal, act, advance, pos, order, top, bounds, range, heat, decide, HARD, replay };
})(typeof HAND4 === 'undefined' ? require('./hands.js') : HAND4);
if (typeof module !== 'undefined') module.exports = PLO;
