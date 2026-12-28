// 分析ページ: 振り返り・場面を調べる・手札表・練習（画面の部品は index.html から kit で受け取る）
const LAB = (kit => {
  const { X, K, $, one, cs, txt, pct, SN } = kit, V = SOLVER, W = REVIEW, H4 = HAND4, ST = K.ST;
  const HE = X.HE, F0 = K.ST[0], TH = HE ? 'この2枚' : 'この4枚', HKEY = HE ? 'holdem-dojo-hands' : 'omaha-dojo-hands', // ホールデムの記録は、オマハと別に置く
     MAX = 300;
  let H = [], S = null, view = 'back', open = null, dec = 0, filter = 'all', shown = 15;
  const L = () => S.lab || (S.lab = { pre: {}, post: { n: 0, p: 0 }, redo: { n: 0, p: 0 } });
  const sg = (x, d = 1) => (x > .04 ? '＋' : x < -.04 ? '−' : '') + Math.abs(x).toFixed(d), int = x => (x > 0 ? '＋' : x < 0 ? '−' : '') + Math.abs(Math.round(x));
  const up = k => k === 'b' || k === 'r', NM = { x: 'チェック', f: 'フォールド', c: 'コール', b: 'ベット', r: 'レイズ' };
  const name = (a, call) => NM[a[0]] + (up(a[0]) ? ' ' + a[1] : a[0] === 'c' && call ? ' ' + call : '');

  /* ---------- 記録 ---------- */
  const keep = () => { H = H.slice(-MAX); for (let i = 0; i < 6; i++) try { localStorage.setItem(HKEY, JSON.stringify(H)); return; } catch (e) { if (!H.length) return; H = H.slice(Math.ceil(H.length / 4)); } };
  function load(more) {
    try { H = JSON.parse(localStorage.getItem(HKEY)) || []; } catch (e) { H = []; }
    if (!Array.isArray(H)) H = []; if (Array.isArray(more)) { const m = new Map(H.map(R => [R.id, R])); for (const R of more) if (!m.has(R.id) || R.x && !m.get(R.id).x) m.set(R.id, R); H = [...m.values()].sort((a, b) => a.id - b.id); }
    H = H.filter(R => R && R.d && R.a && R.s && R.n === R.s.length).slice(-MAX);
  }
  function merge(more) { // ほかの端末の記録を足す。計算ずみの方を残す
    const m = new Map(H.map(R => [R.id, R])); for (const R of more) { const o = m.get(R.id); if (!o) m.set(R.id, R); else if (R.x && !o.x) o.x = R.x; }
    H = [...m.values()].filter(R => R.id > (S.cut || 0)).sort((a, b) => a.id - b.id).slice(-MAX); keep();
  }
  function record(g, dec) { // 1回の対戦が終わるたびに呼ばれる
    if (!g.cards || !g.log.length || g.log.some(e => !e.k)) return;
    const mine = g.log.filter(e => !e.i).length; if (!mine) return;
    H.push({ id: Date.now(), n: g.P.length, b: g.btn, s: g.P.map(p => p.from), d: g.cards, a: g.log.map(e => [e.k, e.b]), g: g.result.gain[0], v: dec.length === mine ? dec.map(d => d.v) : null, f: g.log.some(e => !e.i && e.st) ? 1 : 0 }); keep();
  }

  /* ---------- 計算の順番待ち ---------- */
  let fg = 0, bgOn = false, bgTok = 0, bgP = 0, bgId = 0;
  const slice = (it, wait) => { const t = performance.now(); let x; do { x = it.next(); } while (!x.done && performance.now() - t < 22 && !wait); return x; };
  function run(it, prog, done, tok) { fg++; const go = () => { if (!tok()) { fg--; return; } let x; try { x = slice(it); } catch (e) { fg--; console.error(e); done(null); return; } if (x.done) { fg--; done(x.value); } else { prog(x.value || 0); setTimeout(go, 0); } }; setTimeout(go, 30); }
  const todo = () => H.filter(R => R.f && !R.x);
  function background() {
    if (bgOn || $('v-lab').hidden || !(view === 'back' || view === 'train' && mode === 'fix') || S.lab?.stop) return; const R = todo().pop(); if (!R) return;
    bgOn = true; bgId = R.id; bgP = 0; const it = W.hand(R), my = ++bgTok;
    const go = () => { if (my !== bgTok || $('v-lab').hidden) { bgOn = false; return; } if (fg) { setTimeout(go, 200); return; } let x; try { x = slice(it); } catch (e) { console.error(e); x = { done: true, value: [] }; } if (!x.done) { bgP = x.value || 0; meter(); setTimeout(go, 6); return; } R.x = x.value; keep(); bgOn = false; if (view === 'back' && !open) summary(); else if (open === R.id) { meter(); detail(); } background(); };
    setTimeout(go, 60);
  }
  const halt = () => { bgTok++; bgOn = false; };
  function meter() { const m = $('lm'); if (!m) return; const n = todo().length; m.innerHTML = n ? (S.lab?.stop ? `くわしい計算は止めています（残り${n}手）。<button id="lgo">再開する</button>` : `くわしく計算しています。残り${n}手（1手あたり数秒）。<button id="lgo">止める</button><progress max="1" value="${bgP}" aria-label="計算の進み具合"></progress>`) : ''; m.hidden = !n; if (n) $('lgo').onclick = () => { L().stop = !S.lab.stop; kit.save(); if (S.lab.stop) halt(); meter(); background(); }; }

  /* ---------- 部品 ---------- */
  // 打ち方ごとの色。賭けは額が大きいほど濃い
  const colors = A => { const b = A.filter(a => up(a[0])).length; let k = 0; return A.map(a => a[0] === 'f' ? 'af' : a[0] === 'x' || a[0] === 'c' ? 'ac' : 'ab' + (b < 2 ? 2 : Math.round(1 + 3 * k++ / (b - 1)))); };
  const mix = (F, C, label) => `<div class="mix" role="img" aria-label="${label}">${F.map((f, i) => f < .005 ? '' : `<i class="${C[i]}" style="flex:${f.toFixed(3)}">${f >= .12 ? Math.round(f * 100) + '%' : ''}</i>`).join('')}</div>`;
  const legend = (A, call) => { const C = colors(A); return `<div class="lgd">${A.map((a, i) => `<span><i class="${C[i]}"></i>${name(a, call)}</span>`).join('')}</div>`; };
  const gtag = g => `<span class="g g${g}">${W.GRADE[g]}</span>`;
  function table(A, o = {}) { // 打ち方ごとの頻度と期待値
    const C = colors(A), best = A.reduce((m, a) => Math.max(m, a[3]), -1e9);
    return `<table class="acts"><thead><tr><th scope="col">打ち方</th><th scope="col">釣り合う頻度</th><th scope="col">期待値</th>${o.fold ? '<th scope="col">相手が降りる</th>' : ''}</tr></thead><tbody>${A.map((a, i) => `<tr class="${i === o.me ? 'me' : ''}"><th scope="row"><i class="${C[i]}"></i>${name(a, o.call)}${i === o.me ? '<small>あなた</small>' : ''}</th><td><div class="fq"><i class="${C[i]}" style="width:${a[2] * 100}%"></i></div>${Math.round(a[2] * 100)}%</td><td>${a[3] >= best - .05 ? '<b>' + sg(a[3]) + '</b>' : sg(a[3])}</td>${o.fold ? `<td>${o.fold[i] == null ? '' : Math.round(o.fold[i] * 100) + '%'}</td>` : ''}</tr>`).join('')}</tbody></table>`;
  }
  const LIMIT = `<details class="lim"><summary>この計算の決まりと限界</summary><p>あなたと相手1人が、この場でどう打ち合うと釣り合うかを、その場で計算しています。賭ける額は33%・66%・ポットの3種類（と実際に出た額）、${HE ? 'レイズはポットと同じ額の上乗せだけ' : 'レイズは上限だけ'}です。</p><p>この場の賭けが終わった後は、賭けずに最後まで見せ合うものとして計算します。先のカードでの駆け引きは入りません。3人以上のときは、相手を「いちばん手ごわい1人」にまとめた近似です。</p><p>手札は範囲から選んだ数百組が代表なので、数字は少し揺れます。GTO Wizard の答えと同じものではありません。差が小さいときは、どちらでもよいと考えてください。</p></details>`;

  /* ---------- 言葉の解説 ---------- */
  function why(d, call) {
    const A = d.A, c = A[d.c], b = A[d.best], o = [], eq = pct(d.eq), foe = d.m > 1 ? `相手${d.m}人（手ごわい1人にまとめて計算）` : '相手';
    if (A[0][0] === 'f') { const need = call / (d.pot + call); o.push(`${foe}の手札の範囲に対する勝率は約${eq}。コールに必要な勝率は${pct(need)}です。`); if (d.st < 3 && b[0] === 'c' && d.eq < need + .02) o.push('ぎりぎりの値段です。'); }
    else o.push(`${foe}の手札の範囲に対する勝率は約${eq}です。`);
    const diff = b[3] - c[3];
    if (d.c === d.best) o.push('いちばん得な手を選べています。' + (A.some((a, i) => i !== d.c && b[3] - a[3] < d.pot * .01) ? '同じくらい得な手がほかにもあります。' : ''));
    else if (d.g >= 3) o.push(`${name(b, call)}との差は${diff.toFixed(1)}。釣り合った打ち方でも混ぜて使う手なので、問題ありません。`);
    else {
      o.push(`${name(b, call)}の方が、平均で${diff.toFixed(1)}多く残ります。`);
      const t = W.typeOf(c[0], b[0]);
      o.push({ call: '強い手に払っている分が、勝てる分を上回っています。', push: b[0] === 'f' ? '続けても、降りるより損になります。' : '大きくすると弱い手が降り、強い手だけが残ります。', fold: 'この値段なら、続ける方が得になります。', weak: '賭ければ、弱い手が払ってくれるか、逆転を狙う手が降りてくれます。', size: up(c[0]) && c[1] > b[1] ? '方向は合っています。もう少し小さい額の方が、弱い手にも払ってもらえます。' : '方向は合っています。もう少し大きい額の方が得です。' }[t]);
    }
    return o.join('');
  }

  /* ---------- 振り返り: 全体 ---------- */
  const bars = (rows, unit) => rows.map(([n, v, t]) => `<div class="stat"><span>${n}</span><div class="bar"><i style="width:${Math.max(0, Math.min(1, v)) * 100}%"></i></div><span>${t}</span></div>`).join('');
  function chart(c) {
    if (c.length < 3) return ''; const w = 640, h = 190, l = 50, r = 14, t = 14, b = 24, lo = Math.min(0, ...c), hi = Math.max(0, ...c), sp = hi - lo || 1, x = i => l + i / (c.length - 1) * (w - l - r), y = v => t + (hi - v) / sp * (h - t - b), pow = 10 ** Math.floor(Math.log10(sp)), stp = [1, 2, 5, 10].map(k => k * pow / 2).find(k => sp / k <= 5) || pow, G = []; for (let v = Math.ceil(lo / stp) * stp; v <= hi + 1e-6; v += stp) G.push(Math.round(v));
    return `<figure class="cht"><figcaption>収支の流れ（練習用チップ）</figcaption><svg viewBox="0 0 ${w} ${h}" id="lcv" role="img" aria-label="${c.length - 1}手の収支の合計。最後は${int(c[c.length - 1])}">${G.map(v => `<line x1="${l}" x2="${w - r}" y1="${y(v)}" y2="${y(v)}" class="${v ? 'gr' : 'zr'}"/><text x="${l - 8}" y="${y(v) + 5}" text-anchor="end">${v < 0 ? '−' + -v : v}</text>`).join('')}<path d="${c.map((v, i) => (i ? 'L' : 'M') + x(i).toFixed(1) + ' ' + y(v).toFixed(1)).join('')}"/><circle id="lcp" r="5" cx="${x(c.length - 1)}" cy="${y(c[c.length - 1])}"/><text x="${l}" y="${h - 4}">1手目</text><text x="${w - r}" y="${h - 4}" text-anchor="end">${c.length - 1}手目</text><line id="lcx" y1="${t}" y2="${h - b}" class="cx" visibility="hidden"/></svg><output id="lco">最後は ${int(c[c.length - 1])}</output></figure>`;
  }
  function chartOn(c) { const v = $('lcv'); if (!v) return; const w = 640, l = 50, r = 14, mv = e => { const q = v.getBoundingClientRect(), i = Math.max(0, Math.min(c.length - 1, Math.round(((e.clientX - q.left) / q.width * w - l) / (w - l - r) * (c.length - 1)))), px = l + i / (c.length - 1) * (w - l - r), lo = Math.min(0, ...c), hi = Math.max(0, ...c), y = 14 + (hi - c[i]) / (hi - lo || 1) * (190 - 38); $('lcp').setAttribute('cx', px); $('lcp').setAttribute('cy', y); $('lcx').setAttribute('x1', px); $('lcx').setAttribute('x2', px); $('lcx').setAttribute('visibility', 'visible'); $('lco').textContent = (i ? i + '手目まで ' : '始め ') + int(c[i]) + (i ? `（この手 ${int(c[i] - c[i - 1])}）` : ''); }; v.onpointermove = v.onpointerdown = mv; v.onpointerleave = () => $('lcx').setAttribute('visibility', 'hidden'); }
  const SPOT = { '1o': 'フロップで先に賭けるか', '1f': 'フロップで賭けられた', '2o': 'ターンで先に賭けるか', '2f': 'ターンで賭けられた', '3o': 'リバーで先に賭けるか', '3f': 'リバーで賭けられた' };
  const worst = R => Math.min(4, ...(R.x || []).map(d => d.g), ...(R.p || W.preList(R).map(p => [0, p.g])).map(p => p[1]));
  const FIL = { all: ['すべて', () => true], bad: ['ミスあり', R => worst(R) < 2], lose: ['負けた手', R => R.g < 0], win: ['勝った手', R => R.g > 0], post: ['フロップ以降あり', R => R.f] };
  function summary() {
    const E = $('lab-b'); if (!H.length) { E.innerHTML = '<div class="empty"><h3>まだ記録がありません</h3><p>「遊ぶ」で対戦すると、1手ごとの打ち方がここにたまります。終わった手は、あとから何度でも見返せます。</p><p><a class="btn main" href="#play">対戦する</a></p></div>'; return; }
    const T = W.totals(H), sc = T.dec ? Math.round(T.pts / T.dec) : 0, ty = Object.entries(T.type).filter(x => x[1].n > 0).sort((a, b) => (b[1].loss * 3 + b[1].n) - (a[1].loss * 3 + a[1].n)), seats = ['BTN', 'CO', 'HJ', 'LJ', 'UTG+1', 'UTG', 'SB', 'BB'].filter(s => T.seat[s]);
    const pr = (a, b) => a + '%<small>目安 ' + b + '%</small>', P = x => Math.round(x / (T.seen || 1) * 100), few = T.n < 30;
    const sp = Object.entries(T.spot).filter(x => x[1].n > 2).sort((a, b) => a[1].pts / a[1].n - b[1].pts / b[1].n);
    E.innerHTML = `<p id="lm" class="lmeter" role="status" hidden></p>
    <div class="tiles"><div><span>判断の点数</span><b>${sc}<small>100点満点</small></b></div><div><span>収支</span><b>${int(T.net)}<small>${T.n}手</small></b></div><div><span>ミスで減らした額</span><b>${T.done ? (T.loss / T.done).toFixed(1) : '–'}<small>${T.done ? 'フロップを見た1手あたり' : '計算待ち'}</small></b></div><div><span>参加した割合</span><b>${pr(P(T.vpip), P(T.vg))}</b></div><div><span>最初に上げた割合</span><b>${pr(P(T.pfr), P(T.pg))}</b></div></div>
    ${few ? `<p class="note">まだ${T.n}手です。傾向は30手ほどたまると読みやすくなります。収支は運の影響が大きいので、点数の方を見てください。</p>` : '<p class="note">収支は運の影響が大きいので、上達を見るときは点数の方を見てください。</p>'}
    <div class="lab2"><div>${chart(T.cum)}</div><div><h3>直したいところ</h3>${ty.length ? ty.slice(0, 3).map(([k, x]) => `<div class="leak"><h4>${W.TYPE[k][0]}　${x.n}回${x.loss >= .5 ? `<small>合計 −${x.loss.toFixed(0)}</small>` : ''}</h4><p>${W.TYPE[k][1]}</p></div>`).join('') : '<p>目立ったミスはまだありません。</p>'}${missSpots().length ? '<p><button id="lfix">ミスした場面を解き直す</button></p>' : ''}</div></div>
    <div class="lab2"><div><h3>回ごとの点数</h3>${bars(ST.map((s, i) => [s, T.street[i][1] ? T.street[i][0] / T.street[i][1] / 100 : 0, T.street[i][1] ? Math.round(T.street[i][0] / T.street[i][1]) + '点（' + T.street[i][1] + '回）' : 'まだなし']))}${sp.length ? `<h3 style="margin-top:18px">場面ごとの点数（低い順）</h3>${bars(sp.slice(0, 4).map(([k, x]) => [SPOT[k], x.pts / x.n / 100, Math.round(x.pts / x.n) + '点（' + x.n + '回）']))}` : ''}</div>
    <div><h3>席ごとの成績</h3><div class="scr"><table class="tb"><thead><tr><th scope="col">席</th><th scope="col">手数</th><th scope="col">点数</th><th scope="col">収支</th></tr></thead><tbody>${seats.map(s => { const x = T.seat[s]; return `<tr><th scope="row">${s}<small>${K.SEAT[s][0]}</small></th><td>${x.n}</td><td>${x.d ? Math.round(x.pts / x.d) : '–'}</td><td>${int(x.net)}</td></tr>`; }).join('')}</tbody></table></div></div></div>
    <h3>どんな場面が苦手か</h3><div id="lpro"></div>
    <h3>対戦の記録</h3><div class="chips" id="lfl">${Object.entries(FIL).map(([k, f]) => `<button data-k="${k}" aria-pressed="${k === filter}">${f[0]}　${H.filter(f[1]).length}</button>`).join('')}</div><div id="lls"></div>
    <p style="margin-top:22px"><button id="lclr">記録をすべて消す</button></p>${LIMIT}`;
    list(); chartOn(T.cum); meter(); weak();
    $('lfl').querySelectorAll('button').forEach(b => b.onclick = () => { filter = b.dataset.k; shown = 15; $('lfl').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); list(); });
    if ($('lfix')) $('lfix').onclick = () => { location.hash = 'lab-fix'; };
    let sure = 0; $('lclr').onclick = e => { if (!sure) { sure = 1; e.target.textContent = `本当に消す（${H.length}手・元に戻せません）`; e.target.classList.add('dng'); return; } halt(); H = []; S.cut = Date.now(); kit.save(); keep(); summary(); };
  }
  // 残りの深さ・人数・場の顔・手の種類ごとの点数（海外コーチの物差し。pro.js）。印は記録に書かず、開いている間だけ覚えておく
  const MK = new Map(); let wk = 0;
  const GROUP = [['残りの深さ（SPR）', 2, k => PRO.ZONE[k].t + '（賭け' + PRO.ZONE[k].n + 'で全部）', () => ['spr', 'plan'], () => 'aa'], ['相手の人数', 3, k => k > 2 ? '3人以上' : k + '人', k => k > 1 ? ['many'] : ['push', 'block', 'ctrl'], () => 'bb'], ['場の顔', 4, k => PRO.FACE[k][0], () => ['face', 'push'], () => 'btn'], ['自分の手', 5, k => PRO.KINDS[k][0], k => /draw/.test(k) ? ['draw'] : ['made', 'spr'], k => /draw/.test(k) ? 'suit' : /over|pair/.test(k) ? 'aa' : 'pair']];
  function weak() {
    const A = H.filter(R => R.x && R.x.length), my = ++wk, E = $('lpro'); if (!E) return;
    const go = () => { if (my !== wk || !$('lpro')) return; const t = performance.now(); let n = 0; for (const R of A) { if (MK.has(R.id)) { n++; continue; } if (performance.now() - t > 18) break; try { MK.set(R.id, PRO.marks(R)); } catch (e) { console.error(e); MK.set(R.id, []); } n++; }
      if (n < A.length) { E.innerHTML = `<p class="note">場面を分けています（${n}／${A.length}手）。</p>`; setTimeout(go, 0); return; } show4(A, E); };
    go();
  }
  function show4(A, E) {
    const G = GROUP.map(() => ({})); let all = 0, pts = 0;
    for (const R of A) for (const m of MK.get(R.id)) { const d = R.x.find(x => x.k === m[0]); if (!d) continue; all++; pts += W.POINT[d.g]; GROUP.forEach((q, i) => { const k = q[1] === 3 ? Math.min(3, m[3]) : m[q[1]], x = G[i][k] = G[i][k] || { n: 0, pts: 0, loss: 0 }; x.n++; x.pts += W.POINT[d.g]; if (d.g < 3) x.loss += d.loss * d.pot; }); }
    if (all < 5) { E.innerHTML = '<p>フロップ以降の判断が5回たまると、残りの深さ・相手の人数・場の顔・自分の手に分けて点数を出します。</p>'; return; }
    const rows = G.map(g => Object.entries(g).map(([k, x]) => [k, x, Math.round(x.pts / x.n)]).sort((a, b) => a[2] - b[2])), avg = pts / all;
    const bad = rows.flatMap((r, i) => r.filter(x => x[1].n >= 5 && x[2] < avg - 3).map(x => [i, ...x])).sort((a, b) => b[2].loss - a[2].loss || a[3] - b[3])[0]; // いちばん損の大きい所を、次の練習にする
    E.innerHTML = (bad ? (([i, k, x, p]) => `<div class="tip"><b>次の練習：${GROUP[i][0]}「${GROUP[i][2](k)}」</b><br>${x.n}回の判断で${p}点（全体は${Math.round(avg)}点）。ここから直すと、いちばん効きます。<div class="row" style="margin-top:8px"><button id="wq">合う問題を解く</button><button id="wt">お題「${PRO.THEME[GROUP[i][4](k)][0]}」で打つ</button></div></div>`)(bad) : `<p>${all < 40 ? `まだ${all}回分です。40回ほどたまると、苦手な場面がはっきりします。` : '大きく落ちこんでいる場面はありません。'}</p>`)
      + `<div class="lab2" style="margin-top:18px">${GROUP.map((q, i) => `<div><h4 style="margin:0 0 6px">${q[0]}</h4>${bars(rows[i].map(([k, x, p]) => [q[2](k), p / 100, p + '点（' + x.n + '回）']))}</div>`).join('')}</div><p class="note">回数が少ない所の点数は、まだ当てになりません。10回をこえてから見てください。</p>`;
    if (bad) { $('wq').onclick = () => kit.drill(GROUP[bad[0]][3](bad[1])); $('wt').onclick = () => kit.theme(GROUP[bad[0]][4](bad[1])); }
  }
  function list() {
    const A = H.filter(FIL[filter][1]).slice().reverse(), E = $('lls');
    E.innerHTML = A.length ? A.slice(0, shown).map(R => { const hole = R.d.slice(0, X.HN).sort((a, b) => b - a), g = X.replay(R), end = g.endAt < 0 ? 5 : g.endAt, w = R.f && !R.x ? '<span class="g">計算待ち</span>' : gtag(worst(R)); return `<button class="hrow" data-id="${R.id}"><span class="cs xs">${hole.map(c => one(c)).join('')}</span><span class="cs xs bd">${g.board.slice(0, end).map(c => one(c)).join('') || '<small>場は開かず</small>'}</span><span class="ht">${X.pos(g, 0)}<small>${R.n}人　${g.P[0].folded ? '降りた' : g.result.show ? '見せ合い' : '全員降ろした'}</small></span><b class="${R.g > 0 ? 'ok' : R.g < 0 ? 'ng' : ''}">${int(R.g)}</b>${w}</button>`; }).join('') + (A.length > shown ? `<p><button id="lmr">もっと見る（残り${A.length - shown}手）</button></p>` : '') : '<p>当てはまる手がありません。</p>';
    E.querySelectorAll('.hrow').forEach(b => b.onclick = () => { open = +b.dataset.id; dec = -1; detail(1); });
    if ($('lmr')) $('lmr').onclick = () => { shown += 30; list(); };
  }

  /* ---------- 振り返り: 1手ずつ ---------- */
  const who = (g, i) => X.pos(g, i) + (i ? '' : ' あなた');
  function decs(R) { const P = W.preList(R), g = X.replay(R), O = []; let z = 0; g.log.forEach((e, k) => { if (e.i) return; const pre = P.find(p => p.k === k), post = (R.x || []).find(d => d.k === k); O.push({ k, e, pre, post, live: R.v ? R.v[z] : null, g: pre ? pre.g : post ? post.g : -1 }); z++; }); return O; }
  // ある判断の直前の場面。盤面・ポット・そこまでの流れ
  function spot(R, k) {
    const s = X.replay(R, k), me = s.P[0], P = X.pot(s), call = Math.min(Math.max(0, s.cur - me.bet), me.stack), foes = s.P.filter((p, i) => i && !p.folded).length;
    const flow = ST.map((n, st) => { const l = s.log.filter(e => e.st === st); return l.length || st === s.st ? `<li><b>${n}</b>${l.map(e => `<span class="${e.i ? '' : 'i'}">${X.pos(s, e.i)} ${e.t}</span>`).join('')}</li>` : ''; }).join('');
    return { s, call, pot: P, h: `<div class="sp"><div class="lay"><span>場（${ST[s.st]}）</span>${s.board.length ? cs(s.board) : '<small>まだ開いていません</small>'}</div><div class="lay"><span>あなた（${X.pos(s, 0)}・${K.seat(s, 0)[0]}）</span>${cs(me.hole)}</div><dl class="kv"><div><dt>ポット</dt><dd>${P}</dd></div><div><dt>${call ? 'コールの額' : '賭けられた額'}</dt><dd>${call || 'なし'}</dd></div><div><dt>あなたの残り</dt><dd>${me.stack}</dd></div><div><dt>残っている相手</dt><dd>${foes}人</dd></div></dl><ol class="fl">${flow}</ol></div>` };
  }
  const PN = { fold: 'フォールド', call: 'コール', raise: 'レイズ' };
  function preText(p) { const r = p.r, t = K.rank(p.t, r.up, ...(p.free ? [] : [r.enter])), nm = p.best === 'call' && p.free ? 'チェック' : PN[p.best]; return `<p>${TH}の強さは、100手中およそ<b>${t}番目</b>（1番がいちばん強い）です。${p.pos}の席でこの流れなら、上げてよいのは${K.nth(r.up)}番目まで${p.free ? '' : `、参加してよいのは${K.nth(r.enter)}番目まで`}です。</p><p class="tip">目安どおりの手：${nm}</p>`; }
  function detail(top) {
    const R = H.find(r => r.id === open), E = $('lab-b'); if (!R) { open = null; summary(); return; }
    const D = decs(R), g = X.replay(R), r = g.result; if (dec < 0) { const w = D.map(d => d.g < 0 ? 9 : d.g), m = Math.min(...w); dec = m < 3 ? w.indexOf(m) : Math.max(0, D.length - 1); }
    const d = D[dec], q = spot(R, d.k), p = d.post, ids = H.map(x => x.id), at = ids.indexOf(open);
    E.innerHTML = `<div class="row"><button id="lbk">一覧にもどる</button><button id="lpv" ${at > 0 ? '' : 'disabled'}>前の手</button><button id="lnx" ${at < ids.length - 1 ? '' : 'disabled'}>次の手</button><b class="${R.g > 0 ? 'ok' : R.g < 0 ? 'ng' : ''}" style="margin-left:auto">この手の収支 ${int(R.g)}</b></div><p id="lm" class="lmeter" role="status" hidden></p>
    <div class="steps" role="group" aria-label="あなたの判断">${D.map((x, i) => `<button data-i="${i}" aria-pressed="${i === dec}">${ST[x.e.st]}<b>${x.e.t}</b>${x.g < 0 ? '<span class="g">計算待ち</span>' : gtag(x.g)}</button>`).join('')}</div>
    <div class="lab2 dt"><div>${q.h}</div><div class="res"><h3>${d.g < 0 ? '' : gtag(d.g)}あなたの手：${d.e.t}${d.pre || p ? '<button class="askb" data-ask="lab">？ 質問する</button>' : ''}</h3>${d.pre ? preText(d.pre) : p ? `<p>${why(p, q.call)}</p>${table(p.A, { me: p.c, call: q.call })}<p class="note">期待値は、ここで降りるのを0として、平均で何枚増えるか（練習用チップ）。</p>${d.live === 2 && p.g < 2 || d.live === 0 && p.g > 2 ? `<p class="note">対戦中の判定は「${['見直し', 'まずまず', '良い'][d.live]}」でした。あちらは勝率の見積もりだけ、こちらは相手の打ち返しまで計算するので、分かれることがあります。</p>` : ''}<p><button id="lst">この場面をくわしく調べる</button></p>` : '<p>順番に計算しています。終わるとここに結果が出ます。</p>'}</div></div>
    <details open><summary>最後の答え合わせ</summary><div class="lay"><span>場</span>${g.board.length ? cs(g.board, 'sm') : `<small>${F0}で終わったので、場は開いていません</small>`}</div>${g.P.map((_, i) => i).sort((a, b) => r.hands[a] ? r.hands[b].s - r.hands[a].s : r.won[b] - r.won[a] || a - b).map(i => `<div class="hand"><b>${who(g, i)}</b>　${r.hands[i] ? X.name(r.hands[i].s, 1) : ''}${r.won[i] ? `　<span class="ok">${r.won[i]}獲得</span>` : g.P[i].folded ? '　（降りた）' : ''}<br>${cs(g.P[i].hole, 'sm', r.hands[i]?.hole)}</div>`).join('')}</details>${LIMIT}`;
    $('lbk').onclick = () => { open = null; summary(); $('lab').scrollIntoView(); }; $('lpv').onclick = () => { open = ids[at - 1]; dec = -1; detail(1); }; $('lnx').onclick = () => { open = ids[at + 1]; dec = -1; detail(1); };
    E.querySelectorAll('.steps button').forEach(b => b.onclick = () => { dec = +b.dataset.i; detail(); $('lab-b').querySelector(`.steps [data-i="${dec}"]`).focus({ preventScroll: true }); });
    if ($('lst')) $('lst').onclick = () => { fromHand(q, p); location.hash = 'lab-study'; };
    meter(); if (top) $('lab').scrollIntoView();
  }

  /* ---------- 場面を調べる ---------- */
  const EX = HE ? [['Aのペアで打たれた', 'Ah 8d 3s', 'As Qd', 11, 95, 1, 7, 1, 1, 1], ['リバーの2番目のペア', 'Kh 9d 4s 7c 2h', '9s 8s', 40, 75, 0, 30, 1, 1, 1], ['フラッシュの待ち', 'Kh 8h 3c', 'Ah 5h', 11, 95, 1, 8, 1, 1, 1], ['外れたAKの続けて賭け', '9h 6d 2c', 'As Kd', 11, 95, 1, 0, 1, 1, 1], ['3人残りの大きいペア', 'Jd Tc 7d', 'Qs Qh', 24, 90, 0, 0, 2, 1, 1]] : [['フロップで打たれた', 'Ah 6h 9s', 'Qh 7h 5s 5d', 20, 190, 0, 13, 1, 1, 1], ['リバーの Q フラッシュ', 'Ah 6h 9s 8h 9d', 'Qh 7h 5s 5d', 46, 170, 0, 0, 1, 1, 1], ['大きな待ち（ラップ）', '9s 8d 2h', 'Js Th 7d 6c', 30, 185, 1, 20, 1, 1, 1], ['場がペアの大きな賭け', 'Ks 9s 4s 9d', 'As Qs Jh Td', 60, 160, 0, 40, 1, 1, 1], ['3人残りの最強ペア', 'Kd 8c 3h', 'As Ah 7d 2c', 40, 180, 0, 0, 2, 1, 1]];
  const WIDE = [['せまい（上位15%）', [.15]], ['ふつう（上位35%）', [.35]], ['広い（上位60%）', [.6]], ['なんでも', [1]]];
  let Z = null, slot = 'h', zTok = 0, zRes = '';
  const setEx = i => { const e = EX[i]; Z = { b: X.parse(e[1]), h: X.parse(e[2]), pot: e[3], stack: e[4], pos: e[5], bet: e[6], n: e[7], own: e[8], foe: e[9], ex: i }; slot = 'h'; };
  function fromHand(q, p) { const s = q.s, me = s.P[0], f = s.P.map((x, i) => i).filter(i => i && !s.P[i].folded), o = X.order(s, 1), last = f.every(i => o.indexOf(i) < o.indexOf(0)) ? 1 : 0, foe = Math.max(...f.map(i => s.P[i].bet)); Z = { b: s.board.slice(), h: me.hole.slice(), pot: Math.max(1, X.pot(s) - me.bet - foe), stack: Math.min(me.stack + me.bet, Math.max(...f.map(i => s.P[i].stack + s.P[i].bet))), pos: last, bet: q.call ? foe : 0, n: Math.min(3, f.length), own: 1, foe: 1, ex: -1, rec: 1 }; slot = 'h'; zRes = ''; }
  function study() {
    if (!Z) setEx(0); const use = [...Z.h, ...Z.b], E = $('lab-b'), sel = (id, v, a) => `<select id="${id}">${a.map((x, i) => `<option value="${i}" ${i === v ? 'selected' : ''}>${x}</option>`).join('')}</select>`;
    const box = (k, a, n, t) => `<button class="slotb" id="z-${k}" aria-pressed="${slot === k}"><span>${t}（${a.length}/${n}枚）</span><span class="cs">${a.map(c => one(c)).join('')}${'<span class="slot"></span>'.repeat(n - a.length)}</span></button>`;
    E.innerHTML = `<p>カードと賭けの状況を入れると、釣り合う打ち方と期待値を計算します。</p>${Z.rec ? '<p class="note">記録の場面を写しました。ここでは手札の範囲を下の「${F0}」で決め直すので、そこまでの賭け方で範囲を絞る振り返りとは数字が変わります。広さを変えて、答えがどう動くかを試せます。</p>' : ''}<div class="chips" id="zex" aria-label="例の場面">${EX.map((e, i) => `<button data-i="${i}" aria-pressed="${Z.ex === i}">${e[0]}</button>`).join('')}</div>
    <div class="lab2 zin"><div class="feltbox"><div class="zs">${box('h', Z.h, X.HN, 'あなたの手札')}${box('b', Z.b, 5, '場')}</div><p class="note" style="color:#ffe3e6">入れたい方を押してから、下のカードを選びます。もう一度押すと外れます。場は3〜5枚です。</p><div class="deck">${[0, 1, 2, 3].map(s => `<div>${Array.from({ length: 13 }, (_, i) => { const c = (12 - i) * 4 + s; return `<button data-c="${c}" class="s${s}" aria-pressed="${use.includes(c)}" aria-label="${SN[s]}の${X.RANK[c >> 2]}">${X.RANK[c >> 2]}<i>${X.SUIT[s]}\uFE0E</i></button>`; }).join('')}</div>`).join('')}</div></div>
    <div class="form"><label>この場が始まった時のポット<input type="number" id="z-pot" min="2" max="2000" inputmode="numeric" value="${Z.pot}"></label><label>残りのチップ（少ない方）<input type="number" id="z-stack" min="2" max="2000" inputmode="numeric" value="${Z.stack}"></label><label>動く順番${sel('z-pos', Z.pos, ['相手より先', '相手より後'])}</label><label>相手に賭けられた額（なければ0）<input type="number" id="z-bet" min="0" max="2000" inputmode="numeric" value="${Z.bet}"></label><label>相手の人数${sel('z-n', Z.n - 1, ['1人', '2人', '3人'])}</label><label>相手の${F0}${sel('z-foe', Z.foe, WIDE.map(x => x[0]))}</label><label>あなたの${F0}${sel('z-own', Z.own, WIDE.map(x => x[0]))}</label><button class="main" id="zgo">計算する</button><p id="zmsg" role="status"></p></div></div><div id="zout" aria-live="polite">${zRes}</div>${LIMIT}`;
    $('zex').querySelectorAll('button').forEach(b => b.onclick = () => { setEx(+b.dataset.i); zRes = ''; study(); calc(); });
    for (const k of ['h', 'b']) $('z-' + k).onclick = () => { slot = k; study(); $('z-' + k).focus(); };
    E.querySelectorAll('.deck button').forEach(b => b.onclick = () => { const c = +b.dataset.c; for (const k of ['h', 'b']) { const i = Z[k].indexOf(c); if (i >= 0) { Z[k].splice(i, 1); slot = k; dirty(c); return; } } if (Z[slot].length >= (slot === 'h' ? X.HN : 5)) { const o = slot === 'h' ? 'b' : 'h'; if (Z[o].length < (o === 'h' ? X.HN : 3)) slot = o; else { $('zmsg').textContent = 'いっぱいです。外したいカードを先に押してください。'; return; } } Z[slot].push(c); if (slot === 'h') Z.h.sort((a, b) => b - a); if (slot === 'h' && Z.h.length === 4 && Z.b.length < 3) slot = 'b'; dirty(c); });
    const dirty = c => { Z.ex = -1; zRes = ''; zTok++; study(); $('lab-b').querySelector(`[data-c="${c}"]`)?.focus({ preventScroll: true }); };
    for (const k of ['pot', 'stack', 'bet', 'pos', 'n', 'foe', 'own']) $('z-' + k).onchange = e => { let v = Math.round(+e.target.value) || 0; if (k === 'n') v++; if (k === 'pot' || k === 'stack') v = Math.max(2, Math.min(2000, v)); if (k === 'bet') v = Math.max(0, Math.min(2000, v)); Z[k] = v; Z.ex = -1; if (['pot', 'stack', 'bet'].includes(k)) e.target.value = v; };
    $('zgo').onclick = calc;
  }
  function calc() {
    const m = t => { $('zmsg').textContent = t; }; if (Z.h.length !== X.HN) return m(`手札を${X.HN}枚選んでください。`); if (Z.b.length < 3) return m('場を3枚以上選んでください。');
    const lim = Z.pot; if (Z.bet > lim) { Z.bet = lim; $('z-bet').value = lim; } if (Z.bet > Z.stack) { Z.bet = Z.stack; $('z-bet').value = Z.stack; }
    const my = ++zTok, z = { ...Z, h: Z.h.slice(), b: Z.b.slice() }; $('zgo').disabled = true; $('zout').innerHTML = '<p>計算しています。<progress id="zp" max="1" value="0" aria-label="計算の進み具合"></progress></p>'; m('');
    const r = V.rng(z.h.concat(z.b).reduce((a, c) => a * 53 + c | 0, z.pot)), me = z.pos, path = z.bet ? me ? [['b', z.bet]] : [['x'], ['b', z.bet]] : me ? [['x']] : [];
    function* job() {
      const own = V.sample(WIDE[z.own][1], z.b, 1300, r), foe = V.sample(WIDE[z.foe][1], z.b, 1300, r); if (z.n > 1) { const ref = V.sample([.35], z.b, 120, r), q = V.ranks(V.matrix(foe.h, ref.h, z.b, 12, r), 0, ref.w).q; foe.w = foe.w.map((w, j) => w * Math.pow(Math.max(.02, q[j]), z.n - 1)); }
      const Q = yield* V.street({ bd: z.b, pot: z.pot, stack: z.stack, sizes: W.SIZES, path, hero: z.h, me, big: me ? [foe, own] : [own, foe], r, iters: 220 }); return Q;
    }
    run(job(), p => { if ($('zp')) $('zp').value = p; }, Q => { if (my !== zTok) return; zRes = Q ? result(z, Q, path, r) : '<p>この条件では計算できませんでした。カードか賭け額を変えてください。</p>'; if (view === 'study' && $('zout')) { $('zout').innerHTML = zRes; $('zgo').disabled = false; } }, () => { if (my === zTok && view === 'study') return true; if (my === zTok && $('zgo')) $('zgo').disabled = false; return false; });
  }
  function result(z, Q, path, r) {
    const l = Q.g.refine(path, 0, Q.big, Q.me), at = Q.g.at(path); if (!l || !at || at.N.t) return '<p>この条件では計算できませんでした。賭け額を変えてみてください。</p>';
    const A = V.tidy(l.acts, z.pot + at.N.put[0] + at.N.put[1]).map(a => [a.k, a.to, a.f, a.ev]), C = colors(A), N = at.N, me = Q.me, foe = 1 - me, w = at.w, m = A.length, own = Q.S[me].h, oh = Q.S[foe].h;
    const best = A.reduce((x, y) => y[3] > x[3] ? y : x), F = Array(m).fill(0), K9 = V.KIND.map(() => ({ w: 0, f: Array(m).fill(0) })), O9 = V.KIND.map(() => 0); let tw = 0, to = 0;
    own.forEach((h, i) => { if (!i || !(w[me][i] > 0)) return; const k = V.kind(h, z.b); tw += w[me][i]; K9[k].w += w[me][i]; for (let a = 0; a < m; a++) { const x = w[me][i] * N.s[i * m + a]; F[a] += x; K9[k].f[a] += x; } });
    oh.forEach((h, i) => { if (!(w[foe][i] > 0)) return; to += w[foe][i]; O9[V.kind(h, z.b)] += w[foe][i]; });
    const fold = A.map((a, i) => { const y = N.A[i].n; if (!up(a[0]) || y.t) return null; const k = y.A.findIndex(x => x.k === 'f'); if (k < 0) return null; let s = 0; for (let j = 0; j < oh.length; j++) s += w[foe][j] * y.s[j * y.A.length + k]; return s / to; });
    const call = N.A[0].k === 'f' ? N.cur - N.put[me] : 0, need = call / (z.pot + N.put[0] + N.put[1] + call), o = X.best(z.h, z.b), bl = V.blockers(z.h, z.b), nx = z.b.length < 5 ? V.nextCards(z.h, z.b, { h: oh, w: Array.from(w[foe]) }, r) : null, kd = V.kind(z.h, z.b);
    // 範囲どうしの勝率
    let ea = 0, em = 0; const eq = Q.eq; for (let i = 0; i < eq.a; i++) for (let j = 0; j < eq.b; j++) { const x = eq.M[i * eq.b + j] * w[0][i] * w[1][j]; em += x; ea += x * eq.E[i * eq.b + j]; } const re = me ? 1 - ea / em : ea / em;
    const say = best[0] === 'f' ? '降りるのがいちばん得です。' : `いちばん得なのは「${name(best, call)}」です。`, near = A.filter(a => a !== best && best[3] - a[3] < z.pot * .02), mx = A.slice().sort((x, y) => y[2] - x[2])[0];
    const kr = K9.map((k, i) => [i, k.w / (tw || 1), O9[i] / (to || 1), k.f.map(x => x / (k.w || 1))]);
    return `<div class="lab2 dt"><div><h3>${say}</h3><p>役は<b>${X.name(o.s)}</b>。相手の手札の範囲に対する勝率は約<b>${pct(l.eq)}</b>${call ? `、コールに必要な勝率は${pct(need)}` : ''}です。${near.length ? near.map(a => name(a, call)).join('と') + 'も、ほとんど同じくらい得です。' : ''}</p>${table(A, { call, fold: fold.some(x => x != null) ? fold : null })}<p class="note">期待値は、ここで降りるのを0とした平均の増え方。計算のずれはポットの約${(Q.g.gap() * 100).toFixed(1)}%です。</p></div>
    <div><h3>あなたの範囲全体の打ち方</h3>${legend(A, call)}${mix(F.map(x => x / (tw || 1)), C, '範囲全体の打ち方')}<h3 style="margin-top:18px">役ごとの打ち方</h3><div class="kinds">${kr.filter(k => k[1] > .004).map(k => `<div class="${k[0] === kd ? 'me' : ''}"><span>${V.KIND[k[0]]}<small>${Math.round(k[1] * 100)}%${k[0] === kd ? '・今の手' : ''}</small></span>${mix(k[3], C, V.KIND[k[0]] + 'の打ち方')}</div>`).join('')}</div></div></div>
    <div class="lab2"><div><h3>どちらの範囲が強いか</h3><p>範囲どうしの勝率は、あなた<b>${pct(re)}</b>、相手<b>${pct(1 - re)}</b>です。</p><div class="scr"><table class="tb cmp"><thead><tr><th scope="col">今の役</th><th scope="col">あなた</th><th scope="col">相手</th></tr></thead><tbody>${kr.filter(k => k[1] > .004 || k[2] > .004).map(k => `<tr><th scope="row">${V.KIND[k[0]]}</th><td>${Math.round(k[1] * 100)}%</td><td>${Math.round(k[2] * 100)}%</td></tr>`).join('')}</tbody></table></div></div>
    <div><h3>最強の役を消しているか</h3><p>この場の最強は<b>${X.name(bl.top, 1)}</b>。作れる2枚の組は${bl.all}通りで、${bl.left === bl.all ? 'あなたの手札は1つも消していません。' : `あなたの手札が${bl.all - bl.left}通り（${pct((bl.all - bl.left) / bl.all)}）を消しています。相手が最強を持つ可能性が下がります。`}</p>${bl.left < bl.all && X.score(z.h, z.b) < bl.top ? '<p>自分は最強でないのに最強を消しているときは、はったりの候補になります。</p>' : ''}</div></div>
    ${nx ? `<h3>次の1枚で勝率はどう変わるか</h3><p>今の勝率は約${pct(l.eq)}。青が濃いほど上がり、赤が濃いほど下がります。</p><div class="scr"><table class="nx"><thead><tr><td></td>${Array.from({ length: 13 }, (_, i) => `<th scope="col">${X.RANK[12 - i]}</th>`).join('')}</tr></thead><tbody>${[0, 1, 2, 3].map(s => `<tr><th scope="row" class="s${s}" aria-label="${SN[s]}">${X.SUIT[s]}\uFE0E</th>${Array.from({ length: 13 }, (_, i) => { const c = (12 - i) * 4 + s, v = nx[c]; if (v == null) return '<td class="no">–</td>'; const d = v - l.eq, q = Math.min(1, Math.abs(d) / .35); return `<td style="--q:${Math.round(q * 62)}%" class="${d > 0 ? 'u' : 'd'}" title="${SN[s]}の${X.RANK[c >> 2]}：勝率${pct(v)}">${Math.round(v * 100)}</td>`; }).join('')}</tr>`).join('')}</tbody></table></div>` : ''}`;
  }

  /* ---------- 手札表 ---------- */
  let T = { n: 6, s: 'CO', k: 'open', q: 'KK73', c: HE ? 'AJo' : null, f: 'HJ' };
  const SEATS = { 2: ['BTN', 'BB'], 4: ['CO', 'BTN', 'SB', 'BB'], 6: ['UTG', 'HJ', 'CO', 'BTN', 'SB', 'BB'], 8: ['UTG', 'UTG+1', 'LJ', 'HJ', 'CO', 'BTN', 'SB', 'BB'] };
  const SC = { open: '自分が最初に参加', limp: '誰かがコールで参加', r1: '誰かが上げた後', r2: '上げ返された後' };
  const lims = t => { const b = t.k === 'open' ? X.bounds(t.n, t.s, 0, false, false) : t.k === 'limp' ? X.bounds(t.n, t.s, 0, true, false) : X.bounds(t.n, t.s, t.k === 'r1' ? 1 : 2, false, false, t.f); return { up: b.up, enter: Math.max(b.up, b.enter), free: t.s === 'BB' && t.k === 'limp' }; };
  const actOf = (t, b) => t <= b.up ? 2 : t <= b.enter ? 1 : 0, ACN = b => ['降りる', b.free ? 'チェック' : 'コール', '上げる'], ACC = ['af', 'ac', 'ab3'];
  const scenes = t => Object.keys(SC).filter(k => !(t.s === 'BB' && k === 'open') && !(t.k0 && k === t.k0));
  const pat = h => { const s = [0, 0, 0, 0]; h.forEach(c => s[c & 3]++); return H4.COL[H4.kind(h)[1]]; };
  // ホールデムの手札表（13×13）。右上=同じマーク、左下=マーク違い、ななめ=ペア。上げた人の席でも答えが変わる
  const before = t => SEATS[t.n].slice(0, SEATS[t.n].indexOf(t.s)), G2 = 'AKQJT98765432', cell2 = (i, j) => i === j ? G2[i] + G2[i] : i < j ? G2[i] + G2[j] + 's' : G2[j] + G2[i] + 'o', jp = k => k.replace(/T/g, '10').replace('s', '（同じマーク）').replace('o', '（マーク違い）');
  function grid2(b, N, pick) { return `<div class="g13" role="group" aria-label="手札の表">${Array.from({ length: 169 }, (_, n) => { const k = cell2(n / 13 | 0, n % 13), a = actOf(H4.by[k].t, b); return `<button data-c="${k}" class="${ACC[a]}" aria-pressed="${pick === k}" aria-label="${jp(k)}：${N[a]}">${k.replace(/[so]$/, m => `<small>${m}</small>`)}</button>`; }).join('')}</div>`; }
  function say2(k, b, N) { const x = H4.by[k], a = actOf(x.t, b), n = K.rank(x.t, b.up, ...(b.free ? [] : [b.enter])), q = K.KIND2[K.kind(x.h)]; return `<div class="lay">${cs(x.h)}</div><p><b>${jp(k)}　→　${N[a]}</b><br>100手中およそ${n}番目。上げてよいのは${K.nth(b.up)}番目まで${b.free ? '' : `、参加してよいのは${K.nth(b.enter)}番目まで`}。</p><p><b>${q[0]}</b>：${q[1]}${q[2]}</p>`; }
  function range2() {
    if (!SEATS[T.n].includes(T.s)) T.s = 'BTN'; const sc = scenes(T).filter(k => before(T).length || k !== 'limp' && k !== 'r1'); if (!sc.includes(T.k)) T.k = sc[0]; if (T.k === 'r1' && !before(T).includes(T.f)) T.f = before(T).pop(); const b = lims(T), N = ACN(b), tot = [0, 0, 0]; if (!H4.by[T.c]) T.c = 'AJo';
    for (const x of H4.list()) tot[actOf(x.t, b)] += x.n;
    const chips = (id, a, v) => `<div class="chips" id="${id}">${a.map(([k, n]) => `<button data-k="${k}" aria-pressed="${k == v}">${n}</button>`).join('')}</div>`;
    $('lab-b').innerHTML = `<p>最初の2枚で「どの手札なら参加するか」の目安です。席と場面を選ぶと、色が変わります。マスを押すと、その手札の説明が出ます。</p>${chips('t-n', [2, 4, 6, 8].map(n => [n, n + '人']), T.n)}${chips('t-s', SEATS[T.n].map(s => [s, s]), T.s)}${chips('t-k', sc.map(k => [k, SC[k]]), T.k)}${T.k === 'r1' ? `<p class="note" style="margin:0">上げた人の席（早い席の人ほど、強い手札です）</p>${chips('t-g', before(T).map(s => [s, s]), T.f)}` : ''}
    <h3>${T.s}（${K.SEAT[T.s][0]}）・${T.k === 'r1' ? T.f + 'が上げた後' : SC[T.k]}</h3><div class="lgd">${[2, 1, 0].map(i => `<span><i class="${ACC[i]}"></i>${N[i]} ${pct(tot[i] / H4.N)}</span>`).join('')}</div>${mix([tot[2], tot[1], tot[0]].map(x => x / H4.N), [ACC[2], ACC[1], ACC[0]], '全部の手札の打ち方')}
    <div class="lab2" style="margin-top:14px"><div>${grid2(b, N, T.c)}<p class="note">s＝同じマーク（右上）、o＝マーク違い（左下）、ななめ＝ペア。Tは10です。</p></div><div id="t-ex" class="res" aria-live="polite">${say2(T.c, b, N)}</div></div>
    <p class="note">参加の境目は、広く知られている打ち方に合わせた、この道場の目安です。GTO Wizard の表ではありません。境目に近い手札は、どちらでも大きな差はありません。</p>`;
    const on = (id, f) => $(id) && $(id).querySelectorAll('button').forEach(x => x.onclick = () => { f(x.dataset.k); range2(); $(id)?.querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); });
    on('t-n', k => T.n = +k); on('t-s', k => T.s = k); on('t-k', k => T.k = k); on('t-g', k => T.f = k);
    $('lab-b').querySelectorAll('.g13 button').forEach(x => x.onclick = () => { T.c = x.dataset.c; $('lab-b').querySelectorAll('.g13 button').forEach(y => y.setAttribute('aria-pressed', y === x)); $('t-ex').innerHTML = say2(T.c, b, N); });
  }
  function range() {
    if (HE) return range2();
    if (!SEATS[T.n].includes(T.s)) T.s = 'BTN'; const sc = scenes(T); if (!sc.includes(T.k)) T.k = sc[0]; const b = lims(T), all = H4.list(), C = {}, tot = [0, 0, 0], N = ACN(b);
    for (const x of all) { if (!x.k) x.k = H4.kind(x.h); const q = x.k[0] + '-' + x.k[1], o = C[q] || (C[q] = [0, 0, 0]), a = actOf(x.t, b); o[a] += x.n; tot[a] += x.n; }
    const chips = (id, a, v) => `<div class="chips" id="${id}">${a.map(([k, n]) => `<button data-k="${k}" aria-pressed="${k == v}">${n}</button>`).join('')}</div>`, f3 = o => { const s = o[0] + o[1] + o[2]; return [o[2] / s, o[1] / s, o[0] / s]; }, cc = [ACC[2], ACC[1], ACC[0]];
    $('lab-b').innerHTML = `<p>最初の4枚で「どの手札なら参加するか」の目安です。席と場面を選ぶと、手札の種類ごとの割合が変わります。</p>${chips('t-n', [2, 4, 6, 8].map(n => [n, n + '人']), T.n)}${chips('t-s', SEATS[T.n].map(s => [s, s]), T.s)}${chips('t-k', sc.map(k => [k, SC[k]]), T.k)}
    <h3>${T.s}（${K.SEAT[T.s][0]}）・${SC[T.k]}</h3><div class="lgd">${[2, 1, 0].map(i => `<span><i class="${ACC[i]}"></i>${N[i]} ${pct(tot[i] / H4.N)}</span>`).join('')}</div>${mix(f3(tot), cc, '全部の手札の打ち方')}
    <div class="scr"><table class="rg"><thead><tr><th scope="col">数字の形</th>${H4.COL.map(c => `<th scope="col">${c}</th>`).join('')}</tr></thead><tbody>${H4.ROW.map((r, i) => `<tr><th scope="row">${r}</th>${H4.COL.map((_, j) => { const o = C[i + '-' + j]; if (!o) return '<td>–</td>'; const f = f3(o); return `<td><button data-c="${i}-${j}" aria-pressed="${T.c === i + '-' + j}" aria-label="${r}・${H4.COL[j]}：参加${Math.round((f[0] + f[1]) * 100)}%"><b>${Math.round((f[0] + f[1]) * 100)}%</b>${mix(f, cc, '').replace(/>\d+%</g, '><')}</button></td>`; }).join('')}</tr>`).join('')}</tbody></table></div><p class="note">数字は${b.free ? '上げるかチェックで続ける' : '参加する（上げる＋コール）'}割合。マスを押すと、その種類の手札の例が出ます。</p><div id="t-ex"></div>
    <h3 style="margin-top:22px">手札で調べる</h3><form class="row" id="t-f"><input id="t-q" value="${T.q}" maxlength="8" autocomplete="off" autocapitalize="characters" spellcheck="false" aria-label="4枚の数字（例 KK73）"><button class="main">調べる</button><span class="note">例：KK73、JT98、AA92（10はT）</span></form><div id="t-r" aria-live="polite"></div><p class="note">「◯番目」は、手札を強い順に並べて100手とした時の順番です。1番がいちばん強く、数字が大きいほど弱くなります。</p><p class="note">強さは、全16,432種類の手札をそれぞれ2,500回戦わせた勝率をもとに、打ちやすさを少し足し引きした順位です。参加の境目はこのアプリの目安で、GTO Wizard の表ではありません。</p>`;
    const on = (id, f) => $(id).querySelectorAll('button').forEach(x => x.onclick = () => { f(x.dataset.k); range(); $(id).querySelector('[aria-pressed=true]')?.focus({ preventScroll: true }); });
    on('t-n', k => T.n = +k); on('t-s', k => T.s = k); on('t-k', k => T.k = k);
    $('lab-b').querySelectorAll('.rg button').forEach(x => x.onclick = () => { T.c = T.c === x.dataset.c ? null : x.dataset.c; $('lab-b').querySelectorAll('.rg button').forEach(y => y.setAttribute('aria-pressed', y.dataset.c === T.c)); cell(b, N); });
    $('t-f').onsubmit = e => { e.preventDefault(); T.q = $('t-q').value; look(b, N); }; cell(b, N); look(b, N);
  }
  const hrow = (x, b, N) => { const a = actOf(x.t, b); return `<div class="hl"><span class="cs xs">${x.h.map(c => one(c)).join('')}</span><span>${K.rank(x.t, b.up, ...(b.free ? [] : [b.enter]))}番目</span><span class="lgd"><span><i class="${ACC[a]}"></i>${N[a]}</span></span><small>${pat(x.h)}・${x.n}通り</small></div>`; };
  function cell(b, N) { if (!T.c) { $('t-ex').innerHTML = ''; return; } const [i, j] = T.c.split('-').map(Number), A = H4.list().filter(x => x.k[0] === i && x.k[1] === j).sort((x, y) => x.t - y.t), o = []; for (let k = 0; k < 8; k++) { const x = A[Math.round(k / 7 * (A.length - 1))]; if (!o.includes(x)) o.push(x); } $('t-ex').innerHTML = `<h3>${H4.ROW[i]}・${H4.COL[j]}（強い順の例）</h3>${o.map(x => hrow(x, b, N)).join('')}`; }
  function look(b, N) { const q = T.q.toUpperCase().replace(/10/g, 'T').replace(/[^2-9TJQKA]/g, ''), E = $('t-r'); if (q.length !== 4) { E.innerHTML = '<p>数字を4つ入れてください。例：KK73</p>'; return; } const R = [...q].map(c => '23456789TJQKA'.indexOf(c)).sort((x, y) => y - x).join(), A = H4.list().filter(x => x.h.map(c => c >> 2).join() === R).sort((x, y) => x.t - y.t); if (!A.length) { E.innerHTML = '<p>作れない組み合わせです。</p>'; return; } const f = [0, 0, 0]; A.forEach(x => f[actOf(x.t, b)] += x.n); const s = f[0] + f[1] + f[2]; E.innerHTML = `<h3 style="margin-top:14px">${q}　マークのそろい方で${A.length}種類</h3><p>${[2, 1, 0].filter(i => f[i]).map(i => `${N[i]} ${pct(f[i] / s)}`).join('、')}。${f[0] && s - f[0] ? '同じ数字でも、マークのそろい方で答えが変わります。' : ''}</p>${A.map(x => hrow(x, b, N)).join('')}`; }

  /* ---------- 練習 ---------- */
  let TR = null, nextQ = null, making = 0, trTok = 0, mode = 'pre';
  const missSpots = () => H.flatMap(R => (R.x || []).filter(d => d.g < 3 && !d.ok).map(d => ({ R, d })));
  const MODE = { pre: F0, post: 'フロップから先', fix: '自分のミス' };
  function train(m) {
    mode = m; const n = missSpots().length, l = L(); let a = 0, c = 0; Object.values(l.pre).forEach(x => { a += x[0]; c += x[1]; });
    $('lab-b').innerHTML = `<div class="chips" id="trm">${Object.keys(MODE).map(k => `<button data-k="${k}" aria-pressed="${k === m}">${MODE[k]}${k === 'fix' && n ? '　' + n : ''}</button>`).join('')}</div><div id="tr"></div><div id="trs"></div>`;
    $('trm').querySelectorAll('button').forEach(b => b.onclick = () => { trTok++; train(b.dataset.k); }); trStat();
    if (m === 'pre') preQ(); else if (m === 'post') postQ(); else fixQ();
  }
  function trStat() {
    const l = L(), r = Object.entries(l.pre).filter(x => x[1][0] > 1).sort((a, b) => a[1][1] / a[1][0] - b[1][1] / b[1][0]); let a = 0, c = 0; Object.values(l.pre).forEach(x => { a += x[0]; c += x[1]; });
    $('trs').innerHTML = mode === 'pre' ? a ? `<h3>成績</h3><p>${a}問中 ${c}問正解（${pct(c / a)}）</p>${r.length ? bars(r.slice(0, 5).map(([k, x]) => [k, x[1] / x[0], `${x[1]}/${x[0]}`])) : ''}` : '' : (x => x.n ? `<h3>成績</h3><p>${x.n}問の平均 <b>${Math.round(x.p / x.n)}点</b>（最善・正解は100点、小さなずれ70点、ミス30点、大ミス0点）</p>` : '')(mode === 'post' ? l.post : l.redo);
  }
  function preQ() {
    const pick = a => a[Math.random() * a.length | 0], t = { n: pick([4, 6, 6, 8]) }; t.s = pick(SEATS[t.n]); t.k = pick(scenes(t)); if (t.s === SEATS[t.n][0] && t.k === 'limp') t.k = 'open'; if (t.k === 'r1' && t.s === SEATS[t.n][0]) t.k = 'open'; if (t.k === 'r1') t.f = pick(before(t));
    const b = lims(t), all = H4.list(); let x; for (let i = 0; i < 400; i++) { let u = Math.random() * H4.N; x = all[0]; for (const y of all) if ((u -= y.n) <= 0) { x = y; break; } const e = Math.min(Math.abs(x.t - b.up), b.free ? 1 : Math.abs(x.t - b.enter)); if (e > .012 && e < .16 || i > 60 && e > .012) break; }
    const N = ACN(b), a = actOf(x.t, b);
    $('tr').innerHTML = `<div class="trc"><h3>${t.n}人・${t.s}（${K.SEAT[t.s][0]}）</h3><p>${{ open: '前の人は全員降りました。', limp: '前に、上げずにコールで参加した人がいます。', r1: HE ? `${t.f}（${K.SEAT[t.f]?.[0]}）の人が上げました。` : '前の人が1人、上限まで上げました。', r2: 'レイズに、さらにレイズが入りました。あなたはまだ参加していません。' }[t.k]}どうしますか？</p><div class="lay">${cs(x.h)}</div><div class="big3">${(b.free ? [1, 2] : [0, 1, 2]).map(i => `<button data-a="${i}">${N[i]}</button>`).join('')}</div><div id="tra" aria-live="polite"></div></div>`;
    $('tr').querySelectorAll('.big3 button').forEach(q => q.onclick = () => { const c = +q.dataset.a, ok = c === a, key = SC[t.k], p = L().pre[key] || (L().pre[key] = [0, 0]); p[0]++; if (ok) p[1]++; kit.save(); $('tr').querySelectorAll('.big3 button').forEach(z => { z.disabled = true; if (+z.dataset.a === a) z.classList.add('good'); else if (z === q) z.classList.add('bad'); });
      $('tra').innerHTML = `<p><b class="${ok ? 'ok' : 'ng'}">${ok ? '正解' : '答えは「' + N[a] + '」'}</b>　${TH}の強さは、100手中およそ<b>${K.rank(x.t, b.up, ...(b.free ? [] : [b.enter]))}番目</b>（1番がいちばん強い）。この場面で上げてよいのは${K.nth(b.up)}番目まで${b.free ? '' : `、参加してよいのは${K.nth(b.enter)}番目まで`}です。</p><ul>${(HE ? K.KIND2[K.kind(x.h)].slice(1) : K.shape(x.h)).map(s => `<li>${s}</li>`).join('')}</ul><div class="row" style="margin-top:12px"><button class="main" id="trn">次の問題</button><button id="trt">手札表で見る</button></div>`;
      $('trn').onclick = preQ; $('trn').focus({ preventScroll: true }); $('trt').onclick = () => { T = HE ? { ...T, ...t, c: x.k } : { ...t, q: x.h.map(c => X.RANK[c >> 2] === '10' ? 'T' : X.RANK[c >> 2]).join(''), c: x.k ? x.k.join('-') : null }; location.hash = 'lab-range'; }; trStat(); });
  }
  // 場面を出して、選んだ手を採点する
  function ask(R, d, o) {
    const q = spot(R, d.k); $('tr').innerHTML = `<div class="trc">${o.head}<div class="lab2 dt"><div>${q.h}</div><div><h3>どう打ちますか？</h3><div class="ch2">${d.A.map((a, i) => `<button data-a="${i}">${name(a, q.call)}</button>`).join('')}</div><div id="tra" aria-live="polite"></div></div></div></div>`;
    $('tr').querySelectorAll('.ch2 button').forEach(b => b.onclick = () => {
      const c = +b.dataset.a, A = d.A, loss = Math.max(0, A[d.best][3] - A[c][3]) / d.pot, g = W.gradeOf(loss, A[c][2]), e = { ...d, c, g, loss }; o.stat.n++; o.stat.p += W.POINT[g]; if (o.done) o.done(g); kit.save();
      $('tr').querySelectorAll('.ch2 button').forEach(z => { z.disabled = true; if (z === b) z.classList.add(g > 2 ? 'good' : 'bad'); });
      $('tra').innerHTML = `<p>${gtag(g)}</p><p>${why(e, q.call)}</p>${table(A, { me: c, call: q.call })}<div class="row" style="margin-top:12px"><button class="main" id="trn">次の問題</button><button id="trx">この場面をくわしく調べる</button></div>`; $('trn').onclick = o.next; $('trn').focus({ preventScroll: true }); $('trx').onclick = () => { fromHand(q); location.hash = 'lab-study'; }; trStat();
    });
  }
  function fixQ() { const M = missSpots(), l = L(); if (!M.length) { $('tr').innerHTML = `<div class="empty"><h3>解き直す場面はありません</h3><p>${todo().length ? 'いま記録を計算しています。ミスが見つかると、ここに出ます。' : '対戦でずれた場面があると、ここにたまります。正解すると消えます。'}</p></div>`; background(); return; } const q = M[Math.random() * M.length | 0]; ask(q.R, q.d, { head: `<p class="note">あなたが実際にずれた場面です。残り${M.length}問。正解すると、この一覧から外れます。</p>`, stat: l.redo, next: () => train('fix'), done: g => { if (g > 2) { q.d.ok = 1; keep(); } } }); }
  // CPUどうしの対戦から、迷う場面を探して問題にする
  function* build() {
    for (let t = 0; t < 40; t++) {
      const n = Math.random() < .6 ? 2 : 4, g = X.create(n, kit.CPU.slice().sort(() => Math.random() - .5).slice(0, n - 1)); Object.assign(g.P[0], { tight: .45, aggr: .55 }); if (HE) g.lv = 3; X.start(g); let ok = true; while (!g.over) { if (g.toAct >= 0) { const [a, b] = X.decide(g, 120); X.act(g, a, b); if (!g.st && !g.P[0].acted && 0) ok = false; } else X.advance(g); } yield 0;
      const c = g.log.filter(e => !e.i && e.st).length; if (!c || c > 3) continue; const R = { id: 1, n, b: g.btn, s: g.P.map(p => p.from), d: g.cards, a: g.log.map(e => [e.k, e.b]), g: g.result.gain[0], f: 1 };
      const D = yield* W.hand(R, { runs: 1 }), F = D.filter(d => { const s = d.A.map(a => a[3]).sort((a, b) => b - a); return d.A.length > 1 && (s[0] - s[1]) / d.pot < .45 && (s[0] - s[s.length - 1]) / d.pot > .04; }); if (F.length) return { R, d: F[Math.random() * F.length | 0] };
    } return null;
  }
  function make(cb) { const my = making = ++trTok; run(build(), p => { if ($('trp')) $('trp').value = p; }, z => { making = 0; cb(z); }, () => my === trTok && view === 'train' && mode === 'post' && !$('v-lab').hidden); }
  function postQ() {
    const go = q => { nextQ = null; if (!q) { $('tr').innerHTML = '<p>問題を作れませんでした。<button id="trn">もう一度</button></p>'; $('trn').onclick = postQ; return; } ask(q.R, q.d, { head: '', stat: L().post, next: postQ }); make(z => { nextQ = z; if (TR) { const f = TR; TR = null; f(z); } }); };
    if (nextQ) return go(nextQ); $('tr').innerHTML = '<p>場面を作って計算しています。<progress id="trp" max="1" value="0" aria-label="計算の進み具合"></progress></p>'; if (making && making === trTok) TR = go; else make(go);
  }

  /* ---------- 切り替え ---------- */
  const TAB = { back: '振り返り', study: '場面を調べる', range: '手札表', train: '練習' };
  function show(h) { // h: lab / lab-study / lab-range / lab-train / lab-fix
    const v = h === 'lab-study' ? 'study' : h === 'lab-range' ? 'range' : h === 'lab-train' || h === 'lab-fix' ? 'train' : 'back'; view = v; trTok++; TR = null;
    $('lab-t').innerHTML = Object.entries(TAB).map(([k, n]) => `<a href="#lab${k === 'back' ? '' : '-' + k}" ${k === v ? 'aria-current="page"' : ''}>${n}</a>`).join('');
    if (v !== 'back') halt(); if (v === 'back') { open ? detail() : summary(); background(); } else if (v === 'study') { study(); if (!zRes) calc(); } else if (v === 'range') range(); else train(h === 'lab-fix' ? 'fix' : mode);
  }
  return { load, record, show, bind: s => { S = s; L(); }, last: () => { if (H.length) { open = H[H.length - 1].id; dec = -1; } }, top: () => { open = null; }, data: () => H.slice(-80), all: () => H, merge, fresh: () => { if (view === 'back' && !open && !$('v-lab').hidden) { summary(); background(); } }, count: () => H.length };
});
