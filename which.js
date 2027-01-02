// 参加する手・降りる手の一覧（「学ぶ」に入る）。境目は engine.js の bounds、強さは hands.js の表を使うので、判定といつも同じ
const WHICH = ((X, H4) => {
  const HE = X.HE, A = 12, rk = h => h.map(c => c >> 2).sort((a, b) => b - a);
  // 場面ごとの3つの席。lim=上位何%まで参加してよいか（6人）
  const SCN = [
    { n: 'まだ誰も上げていない', s: [['前の席', 'UTG'], ['後ろの席', 'CO'], ['ボタン', 'BTN']], lim: s => X.bounds(6, s, 0, false, false).up },
    { n: '誰かが上げた後', s: [['後ろの席', 'CO'], ['ボタン', 'BTN'], ['大ブラインド', 'BB']], lim: s => X.bounds(6, s, 1, false, false, 'HJ').enter }
  ].map(x => ({ ...x, lim: x.s.map(y => x.lim(y[1])) }));

  /* ---------- オマハ ---------- */
  function look(h) {
    const r = rk(h), s = [0, 0, 0, 0]; h.forEach(c => s[c & 3]++); const n = x => r.filter(y => y === x).length, u = [...new Set(r)];
    return { r, u, ps: u.filter(x => n(x) === 2), mx: Math.max(...u.map(n)), ds: s.filter(x => x === 2).length === 2, as: h.some(a => a >> 2 === A && h.some(b => b !== a && (b & 3) === (a & 3))) };
  }
  const near3 = (u, w) => u.some((x, i) => u[i + 2] != null && x - u[i + 2] <= w);
  const GOOD = [
    ['Aと同じマークのカードがある', 'As Ts', 'いちばん上のフラッシュを作れます。', a => a.as],
    ['同じマークが2組ある', 'Js 9s 8h 6h', 'フラッシュの道が2本になります。', a => a.ds],
    ['近い数字が3枚ある', 'Jh Td 8c', 'いちばん上からいちばん下までの差が3以内。ストレートの待ちが増えます。', a => near3(a.u, 3)],
    ['10以上が3枚ある、またはKK・QQ', 'Kh Qd Tc', '役ができた時に、いちばん上になりやすい形です。', a => a.r[2] >= 8 || a.ps[0] >= 10]
  ];
  // 良い点の数。'AA' と 'x'（数えずに降りる手）は別あつかい
  function count(h) { const a = look(h); return a.mx > 2 || a.ps.length === 1 && a.ps[0] <= 5 ? 'x' : a.ps.includes(A) ? 'AA' : Math.min(3, GOOD.filter(g => g[3](a)).length); }
  const ROWS = [
    ['aa', 'AAのペア', 'As Ah 9d 4c', '残りの2枚が弱くても参加します。'],
    ['big4', '10以上が4枚', 'Ks Qh Jd Tc', 'どの2枚を使っても、上の役になりやすい形です。'],
    ['run', '上が10以上の、つながった4枚', 'Js Th 9s 8d', '最初の3枚の場で、大きなストレートの待ちを作れます。'],
    ['kk', 'KK・QQのペア ＋ 近い2枚', 'Ks Kh Jd 9c', 'ペアが外れても、ストレートの道が残ります。'],
    ['near', '近い数字3枚以上で、同じマークが2組', 'Jh Th 9s 6s', '上が8以上の時です。フラッシュとストレートの両方を狙えます。'],
    ['ads', 'Aと同じマーク入りで、2組そろう', 'As 9s 8h 7h', '片方は、いちばん上のフラッシュになれます。'],
    ['ahi', 'Aと同じマーク ＋ 10以上が2枚', 'As Kh Jd 6s', '上の役を作りやすい手です。前の席で参加できるのは、半分くらいです。'],
    ['kko', 'KK・QQのペア ＋ 離れた2枚', 'Kh Kd 9h 4s', 'ペアだけが頼りです。同じマークが2組そろえば、どの席でも参加できます。'],
    ['an', 'Aと同じマーク ＋ 近い3枚', 'As 8h 7s 6d', 'フラッシュとストレートの両方があります。'],
    ['mid', 'JJ〜88のペア ＋ 近い2枚', '9s 9h 8d 7s', '3枚目の9か、ストレートを待つ手です。'],
    ['run2', '上が9か8の、つながった4枚', '8s 7h 6s 5d', '完成しても、上のストレートに負けることがあります。'],
    ['ax', 'Aと同じマーク ＋ ばらばら', 'As Th 7s 3d', 'フラッシュだけが頼りです。'],
    ['ds', '2組そろうだけ', 'Kh 9h 6s 3s', 'Aがないので、上のフラッシュに負けることがあります。'],
    ['hi3', '9以上の近い3枚 ＋ 浮いた1枚', 'Kh Qd Jh 4s', '4が働かず、3枚で戦う形です。'],
    ['an0', 'Aはあるが、同じマークがない', 'Ah Td 6s 3d', 'Aのペアだけでは、オマハでは勝ちにくいです。'],
    ['mid0', 'JJ〜88のペア ＋ 離れた2枚', 'Th Td 6h 2s', '3枚目の10が出ないと、戦えません。'],
    ['junk', 'つながりも、Aもない', 'Kh 9d 6h 2c', '役ができても、だいたい2番目の役になります。'],
    ['low', '77以下のペア', '6h 6d Ts 3h', '3枚目の6が出ても、もっと大きい3枚に負けやすい手です。'],
    ['trip', '同じ数字が3枚以上', '9s 9h 9d 5s', '使えるのは2枚まで。余りは無駄になります。']
  ];
  function row(h) { // 2ペアの一部（全体の0.4%）だけは、どの行にも入れない
    const { r, u, ps, mx, ds, as } = look(h); if (mx > 2) return 'trip'; if (ps.includes(A)) return 'aa'; if (r[3] >= 8) return 'big4'; if (ps.length && ps[0] <= 5) return 'low'; if (ps.length > 1) return '';
    if (ps.length) { const p = ps[0], near = r.every(x => Math.abs(x - p) <= 4); return p >= 10 ? near ? 'kk' : 'kko' : as && ds ? 'ads' : near ? ds ? 'near' : 'mid' : ds ? 'ds' : 'mid0'; }
    const w = r[0] - r[3]; if (w <= 4 && r[0] >= 8) return 'run'; if (as && ds) return 'ads'; if (ds && (w <= 4 && r[0] >= 6 || r[0] - r[2] <= 3 && r[2] >= 7)) return 'near'; if (w <= 4 && r[0] >= 6) return 'run2';
    if (as) return r[2] >= 8 ? 'ahi' : near3(u.slice(1), 3) ? 'an' : 'ax'; return ds ? 'ds' : r[0] - r[2] <= 3 && r[2] >= 7 ? 'hi3' : r[0] === A ? 'an0' : 'junk';
  }
  const memo = {};
  function share(f, k) { // 種類ごとに、参加してよい手の割合。席3つぶん
    const key = f.name + k; if (memo[key]) return memo[key]; const C = {}, L = SCN[k].lim;
    for (const x of H4.list()) { const q = f(x.h), o = C[q] || (C[q] = [0, 0, 0, 0]); o[3] += x.n; L.forEach((l, i) => { if (x.t <= l) o[i] += x.n; }); }
    for (const q in C) C[q] = [C[q][0] / C[q][3], C[q][1] / C[q][3], C[q][2] / C[q][3], C[q][3] / H4.N]; return memo[key] = C;
  }
  const word = p => p >= .7 ? 2 : p > .3 ? 1 : 0;

  /* ---------- ホールデム ---------- */
  const G = '23456789TJQKA', nm = x => x === 8 ? '10' : G[x], code = (a, b, s) => a === b ? G[a] + G[a] : G[a] + G[b] + s;
  const LINES = [['ペア', 'p'], ...[12, 11, 10, 9].map(x => [`${nm(x)}と同じマーク`, 's', x]), ['隣どうしの同じマーク（10以下）', 'c'], ...[12, 11, 10, 9].map(x => [`${nm(x)}とマーク違い`, 'o', x])];
  function kick(l, lim) { // その席で参加してよい相手のカード。例「9以上」「7以上と5」
    const [, t, x] = l, all = t === 'p' ? Array.from({ length: 13 }, (_, i) => 12 - i) : t === 'c' ? [8, 7, 6, 5, 4, 3, 2, 1] : Array.from({ length: x }, (_, i) => x - 1 - i), on = all.filter(y => H4.by[t === 'p' ? code(y, y) : t === 'c' ? code(y, y - 1, 's') : code(x, y, t)].t <= lim);
    if (!on.length) return ''; let n = 0; while (n < on.length && on[n] === all[n]) n++; const lab = y => t === 'p' ? nm(y) + nm(y) : t === 'c' ? nm(y) + '-' + nm(y - 1) : nm(y);
    const head = n === all.length ? '全部' : n === 1 ? lab(on[0]) + 'だけ' : n ? lab(on[n - 1]) + '以上' : '', rest = on.slice(n); return head + (head && rest.length ? 'と' : '') + rest.map(lab).join('・');
  }
  const level = (k, c) => { const t = H4.by[c].t, i = SCN[k].lim.findIndex(l => t <= l); return i < 0 ? 0 : 3 - i; }; // 3=3つの席全部 … 0=降りる

  /* ---------- 練習（クイズの「席と手札」） ---------- */
  const ORD = ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'], RAISE = HE ? 5 : 7;
  const WHY = { UTG: '後ろに5人も残っています。もっと強い手を持つ人がいやすいので、いちばんきびしく選びます。', CO: '後ろに残るのは3人だけ。最後に動ける見込みも高いので、少し広げられます。', BTN: 'フロップから先は、必ず最後に動けます。相手の動きを見てから決められるので、いちばん広く参加できます。', BB: 'もう2を出しているので、少ない額で続けられます。その分だけ広げられますが、フロップから先は早い順番です。' };
  const shuf = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [a[i], a[j]] = [a[j], a[i]]; } return a; };
  // 一覧の決まりどおりに答えが出る手だけを出す。境目ぎりぎりの手は、どちらでも差がないので出さない
  function fits(h, k, i, yes) { if (HE) return true; const w = word(share(count, k)[count(h)][i]), r = row(h); if (!r) return false; const v = word(share(row, k)[r][i]); return yes ? w > 0 && v > 0 : w < 2 && v < 2; }
  function deal(k, i, yes) {
    const lim = SCN[k].lim[i], gap = HE ? .008 : .025, L = H4.list().filter(x => yes ? x.t <= lim - gap : x.t > lim + gap && x.t < lim + .4);
    for (let n = 0; n < 4000; n++) { const x = L[Math.random() * L.length | 0]; if (Math.random() > x.n / (HE ? 12 : 24) || !fits(x.h, k, i, yes)) continue; const s = shuf([0, 1, 2, 3]); return { h: x.h.map(c => (c & ~3) + s[c & 3]).sort((a, b) => b - a), t: x.t }; }
  }
  function spot(k = Math.random() < .6 ? 0 : 1, i = Math.random() * 3 | 0, yes = Math.random() < .5) {
    const me = SCN[k].s[i][1], m = ORD.indexOf(me), seat = n => { const a = ORD.indexOf(n), b = n === 'SB' ? 1 : n === 'BB' ? 2 : 0, done = a < m; return { n, btn: n === 'BTN', act: k && n === 'HJ' ? 'raise' : done ? 'fold' : b ? 'blind' : 'wait', amt: k && n === 'HJ' ? RAISE : b }; };
    return { k, i, yes, me, ...deal(k, i, yes), view: { notes: ['6人', '参加料は1と2', k ? `HJが${RAISE}に上げた` : 'まだ誰も上げていない'], seats: [1, 2, 3, 4, 5].map(d => seat(ORD[(m + d) % 6])), me: { pos: `${me}（${SCN[k].s[i][0]}）`, btn: me === 'BTN', amt: me === 'BB' ? 2 : 0 }, pot: 3 + (k ? RAISE : 0) } };
  }
  function lineOf(h) { const [a, b] = rk(h), s = (h[0] & 3) === (h[1] & 3); return LINES.find(l => a === b ? l[1] === 'p' : l[1] === 'c' ? s && a < 9 && a - b === 1 : l[2] === a && l[1] === (s ? 's' : 'o')); }
  function hint(a, yes) { // 「手による」時の、良い方・弱い方の理由
    const near = near3(a.u, 3), y = [a.as && 'いちばん上のフラッシュを作れる', a.ds && 'フラッシュの道が2本ある', near && 'ストレートの待ちを作りやすい', a.ps[0] >= 6 && '8以上のペアがある', a.r[1] >= 8 && '10以上が2枚以上ある', a.r[1] >= 6 && '8以上が2枚以上ある'].filter(Boolean).slice(0, 2);
    if (yes) return y.length ? `理由は、${y.map(x => x + 'こと').join('と、')}です。` : '';
    if (near && !a.u.some((x, i) => a.u[i + 2] != null && x - a.u[i + 2] <= 3 && x > 6)) return '近い3枚が小さい数字なので、ストレートができても、もっと上のストレートに負けやすいからです。';
    if (a.as) return 'Aのフラッシュ以外に、強い役になる道が少ないからです。'; if (a.ds) return '同じマークは2組ありますが、どちらもAがないので、フラッシュができても上のフラッシュに負けることがあります。'; return '1枚か2枚が、ほかのカードと助け合っていないからです。';
  }
  function explain(q) {
    const { k, i, h, t, yes } = q, s = SCN[k].s, nth = x => Math.max(1, Math.round(x * 100)), lim = SCN[k].lim, no = Math.min(100, yes ? Math.min(nth(t), nth(lim[i])) : Math.max(nth(t), nth(lim[i]) + 1)); let o = '';
    if (HE) {
      const l = lineOf(h), w = l && kick(l, lim[i]);
      o = l ? `<li><b>${l[0]}</b>は、この席では${w === '全部' ? '<b>全部参加</b>できます。' : w ? `${l[1] === 's' || l[1] === 'o' ? 'もう1枚が' : ''}<b>${w}</b>${/だけ$/.test(w) ? '参加します。' : 'なら参加します。'}この手は${l[1] === 'p' ? nm(h[0] >> 2).repeat(2) : l[1] === 'c' ? nm(rk(h)[0]) + '-' + nm(rk(h)[1]) : nm(rk(h)[1])}なので、${yes ? '入っています。' : '届きません。'}` : '<b>どれも降ります</b>。'}</li>` : '<li>ペアでも、絵札入りでも、隣どうしの同じマークでもない形です。強い役になる道が少なく、だいたい降ります。</li>';
    } else {
      const a = look(h), c = count(h), g = GOOD.map(x => x[3](a)), n = g.filter(Boolean).length, r = ROWS.find(x => x[0] === row(h)), w = word(share(count, k)[c][i]);
      o = c === 'AA' ? '<li><b>AAのペア</b>なので、数えずに参加します。</li>' : c === 'x' ? `<li><b>${a.mx > 2 ? '同じ数字が3枚以上' : '77以下のペア'}</b>なので、数えずに降ります。</li>` : `<li>良い点を数えると<b>${n ? n + 'つ' : '1つもありません'}</b>${n ? 'です' : ''}。<ul class="wk">${GOOD.map((x, z) => `<li class="${g[z] ? 'y' : ''}">${g[z] ? '○' : '×'} ${x[0]}</li>`).join('')}</ul></li><li>${n ? n + 'つの' : '1つもない'}時、この席では${w === 2 ? '<b>参加</b>が基本です。' : w ? `<b>手によります</b>。この手は${yes ? '良い方なので、参加できます。' : '弱い方なので、降ります。'}${hint(a, yes)}` : '<b>降りる</b>のが基本です。'}</li>`;
      o += `<li>手札の種類：<b>${r[1]}</b>${{ mid: '。3枚目の同じ数字か、ストレートを待つ手です。', hi3: '。1枚が働かず、3枚で戦う形です。', mid0: '。3枚目の同じ数字が出ないと、戦えません。', low: '。3枚目が出ても、もっと大きい3枚に負けやすい手です。' }[r[0]] || '。' + r[3]}</li>`;
    }
    o += `<li><b>${s[i][0]}（${q.me}）</b>：${WHY[q.me]}</li>${k ? '<li>誰かが上げた後は、その人が強い手を持っています。まだ誰も上げていない時より、きびしく選びます。</li>' : ''}`;
    return `<p class="tip">答え：<b>${yes ? k ? '参加する' : '参加する（自分から上げる）' : '降りる'}</b></p><ul>${o}</ul><div class="fact"><h3>同じ手札でも、席が変わると</h3><div class="w3">${s.map((x, z) => `<span class="wp ${t <= lim[z] ? 'w2' : 'w0'} ${z === i ? 'on' : ''}"><small>${x[0]} ${x[1]}</small><b>${t <= lim[z] ? '参加' : '降りる'}</b></span>`).join('')}</div><p>この手札は、強い順に100手中およそ<b>${no}番目</b>。この席で参加してよいのは、<b>${nth(lim[i])}番目まで</b>です。</p></div>`;
  }
  const quiz = pic => () => { const q = spot(); return { q: 'この席で、この手札。参加しますか？', v: pic({ view: q.view, st: 0 }, q.h, []), ch: [q.k ? '参加する<br><small>コールか、上げ返す</small>' : '参加する<br><small>自分から上げる</small>', '降りる<br><small>フォールド</small>'], a: q.yes ? 0 : 1, ex: explain(q) }; };

  /* ---------- 画面 ---------- */
  function mount(box, $, cs, go) { // go=「席と手札」の問題を始める
    let k = 0, pick = HE ? 'A9o' : '';
    const toc = box.querySelector('.toc a'), T = document.createElement('a'); T.href = '#which'; T.textContent = '参加する手の一覧'; toc.after(T);
    const E = document.createElement('section'); E.className = 'les'; E.id = 'which'; box.querySelector('#road').after(E);
    const W = ['降りる', '手による', '参加'], pill = p => `<span class="wp w${word(p)}"><b>${W[word(p)]}</b><small>${Math.round(p * 100)}%</small></span>`, head = (a, s) => `<div class="wr wh" aria-hidden="true"><span>${a}</span>${s.map(x => `<span><b>${x[0]}</b><small>${x[1]}</small></span>`).join('')}</div>`;
    const top = () => `<h2>参加する手・降りる手の一覧</h2><p>どの席で、どんな手札なら参加するかの表です。<b>問題を解きながら覚える</b>こともできます。</p><div class="row" style="margin:0 0 16px"><button class="main wgo">問題を解いて覚える</button></div><div class="chips" id="whk">${SCN.map((x, i) => `<button data-k="${i}" aria-pressed="${i === k}">${x.n}</button>`).join('')}</div>`;
    const foot = `<p class="note">6人で遊ぶ時の目安です。境目は、遊んでいる時の判定と同じものを使っています。プロの正解の表ではないので、境目に近い手はどちらでも大きな差はありません。</p><div class="row"><a class="wb main" href="#play">遊ぶに戻る</a><button class="wb wgo">問題を解いて覚える</button><a class="wb" href="#lab-range">席ごとにくわしく見る</a></div>`;
    function plo() {
      const s = SCN[k].s, C = share(count, k), R = share(row, k), line = (t, p, q) => `<div class="wr"><div><b>${t}</b>${q ? `<p>${q}</p>` : ''}</div>${[0, 1, 2].map(i => pill(p[i])).join('')}</div>`;
      E.innerHTML = `<div class="in">${top()}<h3>まず、良い点を数える</h3><p>どの席でも使える、いちばん簡単な選び方です。下の4つのうち、<b>いくつ当てはまるか</b>を数えます。</p>
      <div class="wg">${GOOD.map((g, i) => `<div><span class="cs xs">${cs(X.parse(g[1]), 'xs')}</span><b>${i + 1}. ${g[0]}</b><p>${g[2]}</p></div>`).join('')}</div>
      ${head('良い点の数', s)}${line('AAのペア', C.AA, '数えずに参加します。')}${line('3つ以上', C[3])}${line('2つ', C[2])}${line('1つ', C[1])}${line('1つもない', C[0])}${line('77以下のペア、同じ数字3枚以上', C.x, '数えずに降ります。')}
      <p class="note">%は、その種類の手札のうち、参加してよい手の割合です。70%以上を「参加」、30%以下を「降りる」としています。</p>
      <h3 style="margin-top:28px">手札の種類ごと</h3><p>上ほど強い種類です。${k ? '誰かが上げた後は、相手も強い手を持っています。同じ手札でも、参加できる席が減ります。' : 'まだ誰も上げていない時は、参加するなら自分から上げます。'}</p>${head('手札の例', s)}
      ${ROWS.map(r => `<div class="wr"><div>${cs(X.parse(r[2]), 'xs')}<b>${r[1]}</b><p>${r[3]}</p></div>${[0, 1, 2].map(i => pill(R[r[0]][i])).join('')}</div>`).join('')}${foot}</div>`;
    }
    const jp = c => c.replace(/T/g, '10').replace('s', '（同じマーク）').replace('o', '（マーク違い）'), LV = () => { const s = SCN[k].s; return [`降りる`, `${s[2][0]}だけ参加`, `${s[1][0]}と${s[2][0]}で参加`, k ? '3つの席すべてで参加' : 'どの席でも参加']; };
    function nlh() {
      const s = SCN[k].s, lv = LV();
      E.innerHTML = `<div class="in">${top()}<p>色が「どの席なら参加してよいか」です。マスを押すと、その手札の答えが下に出ます。</p><div class="lgd">${[3, 2, 1, 0].map(i => `<span><i class="w${i === 0 ? 0 : 4 - i + 10}"></i>${lv[i]}</span>`).join('')}</div>
      <div class="g13 whg" role="group" aria-label="参加する手の表">${Array.from({ length: 169 }, (_, n) => { const i = 12 - (n / 13 | 0), j = 12 - n % 13, c = i === j ? code(i, i) : i > j ? code(i, j, 's') : code(j, i, 'o'), l = level(k, c); return `<button data-c="${c}" class="w${l ? 14 - l : 0}" aria-pressed="${c === pick}" aria-label="${jp(c)}：${lv[l]}">${c.replace(/[so]$/, m => `<small>${m}</small>`)}</button>`; }).join('')}</div>
      <p id="whs" role="status"></p><p class="note">s＝同じマーク（右上）、o＝マーク違い（左下）、ななめ＝ペア。Tは10です。</p>
      <h3 style="margin-top:24px">言葉で覚える</h3><p>もう1枚が、どの数字までなら参加してよいかです。${k ? '真ん中あたりの席（HJ）の人が上げた時の目安です。前の席の人が上げた時は、もっと絞ります。' : '参加するなら、自分から上げます。'}</p>${head('手札', s)}
      ${LINES.map(l => `<div class="wr"><div><b>${l[0]}</b></div>${SCN[k].lim.map(m => { const t = kick(l, m); return `<span class="wp ${t ? 'w2' : 'w0'}"><b>${t || '降りる'}</b></span>`; }).join('')}</div>`).join('')}<p class="note">ここに無い形は、降ります。</p>${foot}</div>`;
      const say = () => $('whs').innerHTML = `<b>${jp(pick)}</b>　→　${LV()[level(k, pick)]}`; say();
      E.querySelectorAll('.whg button').forEach(b => b.onclick = () => { pick = b.dataset.c; E.querySelectorAll('.whg button').forEach(y => y.setAttribute('aria-pressed', y === b)); say(); });
    }
    function draw() { (HE ? nlh : plo)(); E.querySelectorAll('.wgo').forEach(b => b.onclick = go); E.querySelectorAll('#whk button').forEach(b => b.onclick = () => { k = +b.dataset.k; draw(); $('whk').querySelector('[aria-pressed=true]').focus({ preventScroll: true }); }); }
    draw();
  }
  return { mount, quiz, spot, explain, count, row, share, word, kick, level, SCN, GOOD, ROWS, LINES };
})(PLO, HAND4);
if (typeof module !== 'undefined') module.exports = WHICH;
