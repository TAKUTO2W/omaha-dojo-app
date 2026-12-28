// 海外のサイトと動画から取り入れた考え方（残りチップの深さ・人数・場の顔・賭ける計画・持っている割合）
// 数字は test.js の 15 で確かめる。出典は SRC。文章は自分の言葉で書き、元の文は写さない
const PRO = (X => {
  const HE = X.HE, N2 = HE ? (typeof NLH !== 'undefined' ? NLH : require('./nlh.js')) : null, HEAD = HE ? '一歩先の見方' : '海外コーチの見方';
  const P = X.parse, r1 = x => Math.abs(x) < 10 ? Math.round(x * 10) / 10 : Math.round(x);

  /* ---------- 残りチップの深さ（SPR） ---------- */
  // ポットいっぱいの賭けを n 回受けてもらうと、入る額はポットの (3^n-1)/2 倍 → 1・4・13・40
  const ZONE = [
    { max: 1, n: '1回', t: 'とても浅い', eq: 0, p: 'あと1回の賭けで全部入る深さ。フロップで合えば、もう降りません。' },
    { max: 4, n: '2回', t: '浅い', eq: 1, p: 'あと2回の賭けで全部入る深さ。強い役や大きな待ちなら、全部入れるつもりで進みます。' },
    { max: 13, n: '3回', t: 'ふつう', eq: 2, p: 'フロップ・ターン・リバーで3回賭けて、ちょうど全部入る深さ。「今は強いだけ」の手は、大きくしすぎないようにします。' },
    { max: 1e9, n: '4回以上', t: '深い', eq: HE ? 3 : 2, p: 'とても深い勝負。最後まで大きくしてよいのは、最強の手と、最強になる大きな待ちだけです。' }
  ];
  const zone = s => ZONE.findIndex(z => s <= z.max + .05);
  const needAll = s => s / (2 * s + 1); // 全部入れてコールするのに必要な勝率（ポット1、残り s）
  function spr(g, i = 0) { // 今のポットに対して、あと何倍のチップが残っているか（相手のコール分も入れたポットで見る）
    const p = g.P[i], L = X.legal(g), f = X.live(g).filter(q => q !== p), eff = Math.min(p.stack, Math.max(...f.map(q => q.stack + q.bet - p.bet)));
    return Math.max(0, eff - L.call) / (L.pot + L.call);
  }
  // [名前, 手札, フロップ, 全部入れてくる相手への勝率（広い45%・ふつう20%・固い8%）, 短い説明]
  const ALLIN = HE ? N2.ALLIN : [
    ['一番上のセット（静かな場）', 'Ks Kd 9h 8c', 'Kh 7s 2d', [92, 93, 94], 'どの深さでも全部入れてよい手。'],
    ['ナッツ＋フラッシュ待ち', 'Jh Th Ac 4d', '9h 8h 7s', [79, 76, 70], '今も最強で、もっと強くなれる。深いほど差がつきます。'],
    ['一番上のセット（危ない場）', 'Jc Jd Ah 4s', 'Js Th 6h', [73, 71, 74], '逆転されても、場がペアになれば取り返せます。'],
    ['大きな待ち＋Aのフラッシュ待ち', 'Ah Jh Ts 7d', '9h 8h 2c', [70, 66, 61], '完成前でも、強い相手と五分以上に戦えます。'],
    ['20枚の待ち', 'Js Ts 7d 6c', '9h 8d 2c', [57, 54, 52], '相手が強くなっても、勝率があまり落ちません。'],
    ['2番目のフラッシュ', 'Kh 4h Qs Jc', 'Th 8h 3h', [81, 67, 49], '浅ければ強い手。深いと、Aのフラッシュだけが残ります。'],
    ['Aのフラッシュ待ち＋8枚未満の待ち', 'Ah Jh 8s 3c', 'Qh Th 4s', [60, 55, 49], '浅ければ攻められる、助け合う待ちです。'],
    ['一番下のセット（静かな場）', '2s 2h Ac Jd', 'Kh 7s 2d', [80, 71, 48], '深いところで全部入る相手は、上のセットが多くなります。'],
    ['ナッツストレートだけ', 'Jc Td 4s 3d', '9h 8h 7s', [63, 55, 47], '今は最強でも伸びしろがなく、引き分けか逆転負けが増えます。'],
    ['一番下のセット（つながった場）', '4s 4d Kh Jc', 'Qh 9c 4h', [72, 61, 46], '浅ければ全部。深ければ、賭け合いを1回で止めます。'],
    ['上のツーペア（静かな場）', 'Ks 7d Qc 4h', 'Kh 7s 2d', [72, 62, 43], '浅いうちだけ強い手。'],
    ['AAとAのフラッシュ待ち', 'Ah Ac Kh 4d', 'Th 7h 2c', [66, 58, 47], 'AAは待ちが付いて、はじめて攻める手になります。'],
    ['上のツーペア（つながった場）', 'Js Td Ac 4d', 'Jh Tc 6h', [54, 46, 37], '全部入れるのは、とても浅い時だけ。'],
    ['Aのフラッシュ待ちだけ', 'Ah 3h 8s 7c', 'Qh 9h 4s', [47, 43, 35], '9枚の待ちだけでは、深い勝負に足りません。'],
    ['AAだけ', 'As Ac Kd 4d', 'Jh 9s 4h', [41, 32, 22], 'ただのワンペア。浅い時のほかは、大きくしません。'],
    ['8枚の待ち', 'Ts 7d Kc 3s', '9h 8h 2d', [32, 27, 24], 'オマハでは小さい待ち。全部は入れません。']
  ];
  const allinOk = (e, s) => { const n = Math.round(needAll(s) * 100); return e >= n + 4 ? 2 : e >= n - 3 ? 1 : 0; }; // 2=入れてよい 1=ぎりぎり 0=だめ

  // 今の手が、どの深さまで「全部入れてよい」か。lim は残りチップがポットの何倍まで（0=入れない）
  const KINDS = HE ? {
    lock: ['負けない役で、もっと強くもなれる手', 99], nut: ['今は最強だけれど、伸びしろのない手', 13], full: ['もっと上のあるフルハウス', 13], flush: ['もっと上のあるフラッシュ', 8], straight: ['もっと上のあるストレート', 6], set: ['手札のペアで作ったスリーカード', 25], trips: ['場のペアで作ったスリーカード', 8],
    two: ['ツーペア', 6], over: ['場のどのカードより大きいペア', 4], toppair: ['一番上のペア＋強い残り札', 4], weakpair: ['弱いペアか、残り札の弱いペア', 1], bigdraw: ['12枚以上の大きな待ち', 13], nutdraw: ['最強になる待ち', 1.5], draw: ['小さい待ち', 0], none: ['まだ何もない手', 0]
  } : {
    lock: ['負けない役で、もっと強くもなれる手', 99], nut: ['今は最強だけれど、伸びしろのない手', 5], bigdraw: ['最強になる枚数の多い、大きな待ち', 13], drawplus: ['最強になる待ちに、もう1つ助けが付いた手', 4], nutdraw: ['最強になる、10枚前後の待ち', 1.5],
    full: ['もっと上のあるフルハウス', 5], flush: ['もっと上のあるフラッシュ', 3], straight: ['もっと上のあるストレート', 2], set: ['もっと上のあるセット', 5], trips: ['場のペアで作ったスリーカード', 2],
    two: ['ツーペア', 2], pair: ['ワンペア', .5], over: ['AAかKKだけの手', 1], draw: ['小さい待ち', 0], none: ['まだ何もない手', 0]
  };
  function best(h, B) { // その役の種類の中で、いちばん上か（フラッシュはAのフラッシュなら数える。ストレートはその場の最強だけ）
    const s = X.score(h, B), k = X.cat(s), d = X.rest([...h, ...B]);
    for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) { const q = X.pairScore(d[i], d[j], B); if (q > s && (k < 5 || X.cat(q) === k)) return false; }
    return true;
  }
  // ホールデム: 場だけでできている役は数えず、自分のペアがどこかを見る
  function kind2(h, b) {
    const s = X.score(h, b), c = X.cat(s), river = b.length > 4, B = b.map(q => q >> 2), n = v => B.filter(q => q === v).length, x = Math.max(h[0] >> 2, h[1] >> 2), y = Math.min(h[0] >> 2, h[1] >> 2), top = Math.max(...B), outs = river ? [] : X.bigOuts(h, b), nut = outs.filter(z => best(h, [...b, z])).length, turn = b.length === 4;
    const only = river && s === X.evN([], b), pr = x === y ? x : n(x) ? x : n(y) ? y : -1, kick = pr === x ? y : x; let k;
    if (only) k = 'none'; else if (!X.beaten(h, b).n) k = river || c > 5 || outs.length > 6 ? 'lock' : 'nut';
    else if (c > 5) k = 'full'; else if (c === 5) k = 'flush'; else if (c === 4) k = 'straight'; else if (c === 3 && x === y && n(x)) k = 'set'; else if (c === 3 && pr >= 0 && n(pr) > 1) k = 'trips';
    else if (c === 2 && x !== y && n(x) === 1 && n(y) === 1) k = 'two'; else if (outs.length >= 12) k = 'bigdraw';
    else if (x === y && x > top) k = 'over'; else if (pr === top && x !== y && kick >= 8) k = 'toppair'; else if (nut >= 8) k = 'nutdraw'; else if (pr >= 0) k = 'weakpair'; else k = outs.length > 3 ? 'draw' : 'none';
    let lim = KINDS[k][1]; if (turn && /draw/.test(k)) lim = k === 'bigdraw' ? 1 : 0; const f = face(b).k; if (/over|toppair/.test(k) && (f === 'mono' || f === 'run' || f === 'broad')) lim = 1; // つながった場・同じマークの場では、ワンペアの値打ちが下がる
    return { k, name: KINDS[k][0], lim, outs: outs.length, nut };
  }
  function kindOf(h, b) {
    if (HE) return kind2(h, b);
    const s = X.score(h, b), c = X.cat(s), bt = X.beaten(h, b), river = b.length > 4, turn = b.length === 4;
    const outs = river ? [] : X.bigOuts(h, b), nut = outs.filter(z => best(h, [...b, z])).length, pp = [...new Set(h.map(z => z >> 2))].filter(z => h.filter(q => q >> 2 === z).length > 1);
    let k;
    if (!bt.n) k = river || c > 5 || outs.length > 6 ? 'lock' : 'nut';
    else if (c > 5) k = 'full'; else if (c === 5) k = 'flush'; else if (c === 4) k = 'straight';
    else if (c === 3 && pp.some(z => b.some(q => q >> 2 === z))) k = 'set';
    else if (nut >= 13) k = 'bigdraw'; else if (c === 3) k = 'trips'; else if (nut >= 11 || nut >= 8 && (c === 2 || pp.some(z => z > 10))) k = 'drawplus'; else if (nut >= 8) k = 'nutdraw'; else if (c === 2) k = 'two';
    else if (pp.some(z => z > 10 && b.every(q => q >> 2 < z))) k = 'over'; else if (outs.length > 3) k = 'draw'; else k = c === 1 ? 'pair' : 'none';
    let lim = KINDS[k][1]; if (turn && /draw/.test(k)) lim = k === 'bigdraw' ? 2 : k === 'drawplus' ? 1 : 0; // ターンの待ちは引けるのがあと1回
    return { k, name: KINDS[k][0], lim, outs: outs.length, nut };
  }

  /* ---------- 場の顔 ---------- */
  // go: 先に上げた側が賭けやすいか 2=よく賭ける 1=ふつう 0=控えめ
  const FACE = HE ? {
    trips: ['同じ数字が3枚の場', 1, '誰も持っていないことがほとんど。大きいペアとAが、そのまま勝ちやすい場です。'],
    pair: ['ペアがある場', 2, '相手も当たっていないことが多い場。小さめの賭けでも、降りてもらえます。'],
    mono: ['同じマーク3枚の場', 0, 'もうフラッシュの人がいるかもしれない場。そのマークの大きいカードがない時は控えめに。'],
    run: ['小さい数字がつながった場', 0, 'コールで参加した人の、つながった手や小さいペアによく合う場。強い手と大きな待ちで賭けます。'],
    broad: ['絵札がつながった場', 1, '先に上げた人の強い手によく合います。ただし、ストレートの人もいるので、強い手だけで大きく賭けます。'],
    high: ['AかKがある、ばらけた場', 2, '先に上げた人のほうが、AやKを多く持っています。外れていても、小さく賭けやすい場です。'],
    mid: ['大きな役がまだない場', 1, '賭ける手とチェックする手が、半々くらいになる場です。']
  } : {
    trips: ['同じ数字が3枚の場', 0, '誰も持っていないことが多く、賭けても弱い手は降りるだけです。'],
    pair: ['ペアがある場', 2, '相手も当たっていないことが多い場。小さめの賭けでも、降りてもらえます。'],
    mono: ['同じマーク3枚の場', 0, 'もうフラッシュの人がいるかもしれない場。Aのフラッシュか、そのマークのAがない時は控えめに。'],
    run: ['数字がつながった場', 0, 'もうストレートができる場。後から参加した人の手札にもよく合います。強い手と大きな待ちだけで賭けます。'],
    high: ['Aが1枚の、ばらけた場', 2, '先に上げた人の手札に、いちばん合いやすい場です。'],
    mid: ['大きな役がまだない場', 1, '賭ける手とチェックする手が半々くらいになる場です。']
  };
  function face(b) {
    const f = b.slice(0, 3), r = f.map(c => c >> 2).sort((x, y) => y - x), u = new Set(r).size, m = Math.max(...[0, 1, 2, 3].map(s => f.filter(c => (c & 3) === s).length));
    if (HE) { const k = u === 1 ? 'trips' : m === 3 ? 'mono' : u === 2 ? 'pair' : r[0] <= 8 && r[0] - r[2] <= 4 ? 'run' : r[0] - r[2] <= 4 && r[2] > 6 ? 'broad' : r[0] >= 11 ? 'high' : 'mid'; return { k, name: FACE[k][0], go: FACE[k][1], why: FACE[k][2], two: m === 2 }; }
    const k = u === 1 ? 'trips' : m === 3 ? 'mono' : u === 2 ? 'pair' : r[0] - r[2] <= 4 || r[0] === 12 && r[1] <= 3 ? 'run' : r[0] === 12 ? 'high' : 'mid';
    return { k, name: FACE[k][0], go: FACE[k][1], why: FACE[k][2], two: m === 2 };
  }
  // SolvePoker の公開している計算（6人・残り100BB・ボタン対大ブラインドで、ボタンが賭ける割合）
  const BET = HE ? N2.BET : [['Ah 8s 8h', 84], ['9s 9h 3d', 78], ['Ah Kd 4s', 65], ['Kh 7h 2h', 37], ['Qs Jd Th', 33], ['As Ah Ad', 27]];

  /* ---------- 人数で変わる強さ ---------- */
  const MANY = HE ? N2.MANY : [ // [名前, 手札, 相手1・2・3・5人での勝率（相手は上位半分の手札）]
    ['AA＋つながり・マーク2組', 'As Ah Js Th', [71, 54, 42, 29]], ['AAだけ', 'As Ah 7d 2c', [60, 39, 28, 15]],
    ['A・K・Q・J　マーク2組', 'As Ks Qh Jh', [59, 42, 31, 20]], ['A・K・Q・J　ばらばら', 'As Kh Qd Jc', [53, 33, 23, 11]],
    ['A付きマーク＋7・6・5', 'As 5s 7h 6h', [50, 36, 29, 22]], ['J・10・9・8　マーク2組', 'Js Ts 9h 8h', [50, 35, 28, 19]],
    ['8・7・6・5　マーク2組', '8s 7s 6h 5h', [46, 34, 28, 21]], ['KKだけ', 'Ks Kh 8d 3c', [53, 32, 23, 14]], ['99だけ', '9s 9h 4d 2c', [40, 25, 19, 13]]
  ], OPPS = [1, 2, 3, 5];

  /* ---------- 相手が持っている割合（相手1人・手札はランダム） ---------- */
  const T3 = (o, b) => X.cat(X.score(o, b)) >= 3, FL = (o, b) => { const c = X.cat(X.score(o, b)); return c === 5 || c === 8; };
  const FD = (o, b) => [0, 1, 2, 3].some(s => b.filter(c => (c & 3) === s).length === 2 && o.filter(c => (c & 3) === s).length > 1), JT = o => o.some(c => c >> 2 === 9) && o.some(c => c >> 2 === 8);
  const HOW = { hit: (o, b) => o[0] >> 2 === o[1] >> 2 || o.some(c => b.some(q => q >> 2 === c >> 2)), top: (o, b) => { const t = Math.max(...b.map(c => c >> 2)); return o.some(c => c >> 2 === t); }, flush: FL, one: o => o.some(c => (c & 3) === 1), fd: FD, three: T3, str: (o, b) => X.cat(X.score(o, b)) === 4 };
  const HOLD = HE ? N2.HOLD.map(x => x.map((v, i) => i === 3 ? HOW[v] : v)) : [ // [質問, 場, 自分の手札, 数える形, 割合, 覚え方]
    ['もうフラッシュが完成している', 'Ks 9s 4s', '', FL, 18, '同じマーク3枚の場では、相手1人につき5〜6回に1回。相手が2人なら3回に1回くらいです。'],
    ['フラッシュが完成している', 'Ks 9s 4s', 'Qs 5s Jh Tc', FL, 14, '自分がそのマークを2枚持つと、相手の分が減ります。'],
    ['スリーカード以上を持っている', '8s 8h 3d', '', T3, 17, '場がペアなら、相手1人につき6回に1回くらい。4枚持つので、残りの8が手に入りやすいのです。'],
    ['スリーカード以上を持っている', '8s 8h 3d', '8d Ah Kc Js', T3, 11, '自分が8を1枚持つと、相手の分は大きく減ります。これがブロッカーの力です。'],
    ['フラッシュの待ちを持っている', 'Ks 9s 4d', '', FD, 21, '同じマーク2枚の場では、相手1人につき5回に1回は待ちを持っています。'],
    ['スリーカード以上を持っている', 'Ks 7h 2d', '', T3, 5, 'ばらばらの場のセットは20回に1回くらい。いつも怖がる必要はありません。'],
    ['最強のストレート（JとT）を持っている', '9s 8h 7d', '', JT, 7, '決まった2枚を持つ割合は、15回に1回くらいです。'],
    ['最強のストレート（JとT）を持っている', '9s 8h 7d', 'Js Jd Ac 2h', JT, 4, '自分がJを2枚持つと、相手が持てる組が大きく減ります。']
  ];

  /* ---------- 実践の解説に足す「海外コーチの見方」 ---------- */
  function pre2(g, x, i) {
    const h = g.P[i].hole, a = Math.max(h[0] >> 2, h[1] >> 2), b = Math.min(h[0] >> 2, h[1] >> 2), s = (h[0] & 3) === (h[1] & 3), seat = X.pos(g, i), late = /CO|BTN/.test(seat), o = [], R = X.RANK, fr = g.log.find(e => !e.st && e.k === 'raise'), from = fr && fr.i !== i ? X.pos(g, fr.i) : '', L = x.L;
    const calls = g.P.filter((q, j) => j !== i && !q.folded && q.acted && q.bet === g.cur).length - (g.raises ? 1 : 0), eff = Math.min(g.P[i].stack, Math.max(...X.live(g).filter(q => q !== g.P[i]).map(q => q.stack + q.bet)));
    if (a !== b && g.raises === 1 && from) { const w = [12, 11, 10].filter(z => z !== a && z !== b && z > b).map(z => R[z]); if (a > 8 && b < 11 && w.length) o.push(`${from}の席で上げた人が持ちやすいのは、${R[a]}${R[a] === 'A' ? 'K・AQ' : ''}や大きいペアです。${R[a]}が場に出ても、同じ${R[a]}のペアで残り札（${R[b]}）が負けることがあります。`); }
    if (g.raises > 1) o.push(a === b && a > 9 || a === 12 && b === 11 ? '上げ合いになっても、戦える手です。上げ合いの相手は、大きいペアとAKが中心になります。' : `上げ合いの相手は、大きいペアとAKが中心です。${a === 12 ? 'あなたのAは相手のAAとAKを減らしますが、' : ''}ペアができても負けていることが増えます。`);
    if (a === b && a < 9 && L.call > X.BB) o.push(`3枚目が出るのは約12%。出た時に大きく取れるかは、残りチップで決まります。今は、払う額の約${Math.round(eff / L.call)}倍が残っています。15倍より少ないと、狙うだけでは割に合いません。`);
    if (!g.raises && x.rec === 'raise') o.push(`最初に入る時は、コールではなく2.5倍に上げます。全員が降りればその場で勝ち、残っても「先に上げた人」として次の場で賭けやすくなります。`);
    else if (!g.raises && x.rec === 'fold') o.push(late ? '後ろの席でも、つながりも同じマークもない弱い手は降ります。' : `同じ手でも、ボタンの席なら答えが変わることがあります。早い席では上位2割弱、ボタンでは上位4〜5割が目安です。`);
    if (calls > 0 && s && a - b < 4) o.push(`もう${calls + 1}人が参加しています。人数が多いほど、フラッシュやストレートになる手の値打ちが上がり、ペアだけの手は下がります。`);
    else if (seat === 'BB' && g.raises === 1) o.push('大ブラインドは割引で入れますが、フロップから先は先に動きます。上げた人の席が後ろなほど、広く守ります。');
    return o.length ? { h: HEAD, p: o.slice(0, 2) } : null;
  }
  function pre(g, x, i) {
    if (HE) return pre2(g, x, i);
    const h = g.P[i].hole, r = h.map(c => c >> 2).sort((a, b) => b - a), u = [...new Set(r)], n = v => r.filter(y => y === v).length, o = [], sc = [0, 0, 0, 0]; h.forEach(c => sc[c & 3]++);
    const two = sc.filter(v => v > 1).length === 2, lone = u.filter(v => n(v) === 1 && v < 6 && !u.some(y => y !== v && Math.abs(y - v) <= 4)), as = h.some(c => c >> 2 === 12 && sc[c & 3] > 1), seat = X.pos(g, i), early = /UTG|LJ|HJ/.test(seat);
    const calls = g.P.filter((q, j) => j !== i && !q.folded && q.acted && q.bet === g.cur).length - (g.raises ? 1 : 0);
    if (n(12) === 2) o.push(g.raises > 1 || x.L.call ? 'AAは、カードが少ないうちに上げて、残りを浅くしておくほど強くなります。深いまま大人数で場を見ると、ただのワンペアになりがちです。' : 'AAは、どの席からでも上げて入ります。海外の計算でも、降りることはありません。');
    else if (g.raises > 2) o.push(`3回目の上げ合いの相手は、AAがとても多くなります。${n(12) ? 'あなたのAは相手のAAとぶつかるので、出番が減ります。' : 'その相手には「Aのない、つながり＋マーク2組」がいちばん戦えます。'}`);
    else if (n(11) === 2 || n(10) === 2) o.push(`${n(11) === 2 ? 'KK' : 'QQ'}は、ペアだけでは決めません。${early ? `海外の計算では、最初の席だと${n(11) === 2 ? 'KKの約4分の1' : 'QQの約3分の2'}は降りています。` : ''}残り2枚が「つながる」か「マークがそろう」かで決めます。`);
    else if (lone.length) o.push(`${lone.map(v => X.RANK[v]).join('と')}が、ほかのカードから離れています。離れた低いカードが1枚入るだけで、6通りの組のうち3通りがほとんど働きません。`);
    else if (n(12) === 1 && !as) o.push('Aに同じマークの相棒がいません。Aのフラッシュが作れないAは、オマハでは大きく値打ちが下がります。');
    else if (u.length === 4 && r[0] - r[3] <= 4 && r[0] < 11 && r[3] > 2) o.push(`真ん中の数字のつながりは、上にも下にもストレートを作れます。${two ? 'マークも2組そろい、大きな勝負にも使える形です。' : 'マークが2組そろえば、さらに強くなります。'}`);
    if (g.raises && calls > 0) o.push(`もう${calls + 1}人が参加しています。人数が多い時は、完成したら最強になる手（Aと同じマーク、上のつながり、大きいペア）を残し、2番目になりやすい手は外します。`);
    else if (seat === 'BB' && g.raises === 1) o.push('大ブラインドは割引で入れますが、フロップから先は先に動きます。海外の計算では、相手の席によって半分から3分の2ほどの手を降りています。');
    return o.length ? { h: HEAD, p: o.slice(0, 2) } : null;
  }
  function view(g, x, i = 0) {
    if (!x.L) return null; if (x.pre) return pre(g, x, i); const b = g.board, h = g.P[i].hole, L = x.L, c = L.call, opp = x.opp, river = b.length > 4, o = [], k = kindOf(h, b), s = spr(g, i), z = ZONE[zone(s)];
    if (!river && s > 0) {
      let t = `${c ? 'コールした後の' : ''}残りは、ポットの約${r1(s)}倍（この倍率をSPRと呼びます）。ポットいっぱいの賭け${z.n}で全部入る、<b>${z.t}</b>${z.t === 'ふつう' ? 'の' : ''}勝負です。あなたの手は「${k.name}」。`;
      if (x.rec === 'fold') t += '深さより前に、この1回の値段が合っていません。';
      else if (k.lim < 1) t += 'この手では、大きな勝負にしません。';
      else if (k.lim > 50) t += '<b>どの深さでも、全部入れてよい手</b>です。';
      else if (s <= k.lim) t += `全部入れてよい目安は、残りがポットの${k.lim}倍くらいまで。<b>この深さなら、全部入れるつもりで進めます。</b>`;
      else t += `全部入れてよい目安は、残りがポットの${k.lim}倍くらいまで。<b>この深さでは、全部は入れません。</b>${x.rec === 'raise' ? '賭けるのは良くても、大きく上げ返されたら止まる計画にします。' : '次に大きく賭けられたら、止まる計画にします。'}`;
      o.push(t);
    }
    if (b.length === 3 && !c) { // 先に上げた人が、フロップで賭けるか
      const last = g.log.filter(e => !e.st && e.k === 'raise').pop(), f = face(b);
      if (last && last.i === i) o.push(opp > 1 ? `先に上げたのはあなたですが、相手が${opp}人います。人数が多い時は「先に上げたから賭ける」をやめて、強い手と大きな待ちだけで賭けます。` : `先に上げたのはあなたで、相手は1人。${f.name}は、${['控えめにする場です', 'ふつうの場です', 'よく賭ける場です'][f.go]}。${f.why}`);
      else if (last && f.go === 0 && f.k !== 'trips') o.push(`${f.name}です。先に上げた人が、いつも強いとは限りません。${f.why}`);
    }
    if (opp > 1 && k.k !== 'lock' && k.k !== 'nut' && k.k !== 'none') o.push(`相手が${opp}人なので、誰かがもっと上を持つ見込みが上がります。人数が多いほど「最強になれるか」だけで考えます。`);
    const sc = [0, 1, 2, 3].find(q => b.filter(v => (v & 3) === q).length > 2), me = X.cat(X.score(h, b));
    if (sc != null && me < 5) { const top = [12, 11, 10].find(q => !b.includes(q * 4 + sc)); if (h.includes(top * 4 + sc)) o.push(`${X.SUIT[sc]}\uFE0Eの${X.RANK[top]}を持っているので、相手に最強のフラッシュはありません（ブロッカー）。はったりの材料になりますが、使うのは「相手が1人」で「降りてくれそう」な時だけです。`); }
    if (river && !c && k.k !== 'lock') o.push('最後の賭けは「コールしてくる手に、何割勝てるか」で決めます。8割勝てるならポットいっぱい、7割強なら半分、それより低ければチェックが目安です。');
    if (river && c && x.rec === 'call') o.push('最後のコールは、まず「相手がはったりをする人か」で決めます。ブロッカーは、迷った時の最後のひと押しです。');
    return o.length ? { h: HEAD, p: o } : null;
  }

  /* ---------- お題（同じ場面が続けて来る練習） ---------- */
  const rk = h => h.map(c => c >> 2).sort((a, b) => b - a), prs = h => { const r = rk(h); return [...new Set(r.filter((x, i) => r.indexOf(x) !== i))]; }, trip = h => rk(h).some((x, _, a) => a.filter(y => y === x).length > 2);
  const suitA = h => h.some(c => c >> 2 === 12 && h.some(d => d !== c && (d & 3) === (c & 3)));
  const two = h => { const a = Math.max(h[0] >> 2, h[1] >> 2), b = Math.min(h[0] >> 2, h[1] >> 2); return [a, b, (h[0] & 3) === (h[1] & 3)]; };
  const THEME = HE ? {
    free: ['なし（ふつうに配る）'],
    aa: ['大きいペア', 'J以上のペアが続けて来ます。上げて入り、場にもっと大きいカードが出た時に止まる練習です。', h => { const [a, b] = two(h); return a === b && a > 8; }],
    ak: ['AKとAQ', '強いAが続けて来ます。当たった時に取り、外れた時に小さく済ませる練習です。', h => { const [a, b] = two(h); return a === 12 && (b === 11 || b === 10); }],
    pair: ['小さいペア', '2〜10のペアが来ます。3枚目が出なければ、すぐに降りる練習です。', h => { const [a, b] = two(h); return a === b && a < 9; }],
    run: ['つながった2枚', '同じマークで、つながった2枚が来ます。安く入り、役か待ちができなければ降りる練習です。', h => { const [a, b, s] = two(h); return s && a - b < 3 && a !== b && a > 3 && a < 11; }],
    suit: ['Aと同じマーク', 'Aのフラッシュを狙える手が来ます。待ちの値段を計算する練習です。', h => { const [a, b, s] = two(h); return s && a === 12 && b < 9; }],
    btn: ['ボタンの席', 'いつも最後に動ける席です。広く参加して、相手の弱さを使う練習です。', null, 'BTN'],
    bb: ['大ブラインドの席', '割引で参加できるけれど、先に動く席です。守る手と捨てる手を分ける練習です。', null, 'BB']
  } : {
    free: ['なし（ふつうに配る）'],
    aa: ['Aのペア', 'AAが続けて来ます。上げて入り、フロップで伸びなければ手を引く練習です。', h => prs(h).includes(12) && !trip(h)],
    pair: ['ペアとセット', '5〜Kのペアが来ます。セットにならなければ降りる、深さに合わせて入れる練習です。', h => { const p = prs(h); return p.length && !p.includes(12) && p[0] > 2 && !trip(h); }],
    run: ['つながった4枚', '数字の近い4枚が来ます。待ちの枚数より「最強になる枚数」を数える練習です。', h => { const r = rk(h); return !prs(h).length && r[0] - r[3] <= 5 && r[3] >= 2; }],
    suit: ['Aと同じマーク', 'Aのフラッシュを狙える手が来ます。待ちだけの時と、助けが付いた時の差をつかむ練習です。', h => suitA(h) && !prs(h).length],
    btn: ['ボタンの席', 'いつも最後に動ける席です。広く参加して、相手の弱さを使う練習です。', null, 'BTN'],
    bb: ['大ブラインドの席', '割引で参加できるけれど、先に動く席です。守る手と捨てる手を分ける練習です。', null, 'BB']
  };
  function themed(k, g) { // お題に合うカードの束を作る（ほかの人の手札と場はふつうに配る）。席のお題はボタンも動かす
    const t = THEME[k]; if (!t || k === 'free') return null; const n = g.P.length;
    if (t[3]) g.btn = ((t[3] === 'BTN' ? 0 : n === 2 ? 1 : n - 2) - 1 + n) % n; // start が次の人へ進める分を戻しておく
    if (!t[2]) return null; const d = X.rest([]);
    for (let i = 0; i < 20000; i++) { X.draw(d, X.HN); if (t[2](d.slice(0, X.HN))) { const r = d.slice(X.HN); X.draw(r, r.length); return [...d.slice(0, X.HN), ...r]; } }
    return null;
  }

  /* ---------- 分析の物差し ---------- */
  // 記録1手から、フロップ以降の自分の判断ごとに印を付ける: [何手目, 自分の何回目の判断か, 深さ0-3, 相手の人数, 場の顔, 手の種類, 出した額÷大ブラインド]
  function marks(R) {
    const g = X.replay(R), o = []; let z = -1; g.log.forEach((e, k) => { if (e.i) return; z++; if (!e.st) return; const s = X.replay(R, k), h = s.P[0].hole; o.push([k, z, zone(spr(s)), X.live(s).length - 1, face(s.board).k, kindOf(h, s.board).k, Math.round(((e.b || 0) - (s.P[0].bet || 0)) / X.BB)]); }); return o;
  }

  const SRC = HE ? [] : [ // [種類, 名前, 住所, 取り入れたこと]
    ['動画', 'GTO Wizard「Preflop Mechanics in PLO」', 'https://www.youtube.com/watch?v=uSWTUDln92o', '4枚の「まとまり」、最初の席で参加する割合、AAを相手にした時の手選び。手札表の作り直しにも使いました'],
    ['動画', 'JNandez「The PLO Blueprint Every Player Needs」', 'https://www.youtube.com/watch?v=UkQeXnJfD6E', '浅い時の「役＋待ち」、2人が全部入れた時に降りる考え方'],
    ['動画', 'JNandez「Mastering 3-Bet Pots Out of Position」', 'https://www.youtube.com/watch?v=c8dEV3znbSQ', '場の顔で、賭けるかチェックかを変える'],
    ['動画', 'JNandez「How To Beat Small Stakes PLO」', 'https://www.youtube.com/watch?v=LRGvbdB8bjo', '計画のないコールをやめる。人数が多い時は強い手を自分から賭ける'],
    ['動画', 'JNandez「How to play the Big Blind Postflop」', 'https://www.youtube.com/watch?v=o-txuVa_Ra0', '大ブラインドで続ける手と捨てる手'],
    ['動画', 'Upswing Poker「Pot Limit Omaha Is INCREDIBLY Easy」', 'https://www.youtube.com/watch?v=pwvJRWgSp90', '席ごとの参加の広さ、人数が多い時に外す手'],
    ['動画', 'Upswing Poker「3 Effective PLO Strategies」', 'https://www.youtube.com/watch?v=vwxrBzWiRJo', '低くてばらばらの場での攻め方'],
    ['動画', 'Counting Outs「Understanding Wraps」', 'https://www.youtube.com/watch?v=YkV6tJX6G84', '待ちの数え方（9・13・16・17・20枚）'],
    ['動画', 'PLO Professor「Low Stakes Pot Limit Omaha」', 'https://www.youtube.com/watch?v=fnjzQyYieOM', '同じ13枚の待ちでも、最強になる枚数がちがうこと'],
    ['動画', 'Scott Clements「Five Tips To Mastering PLO」', 'https://www.youtube.com/watch?v=nOJhMGn0fVQ', '2番目の待ちを追わない。最後に動ける席の強さ'],
    ['記事', 'SolvePoker（21本）', 'https://solvepoker.app/articles', '場ごとの賭ける割合、相手が持っている割合、賭ける計画、人数で変わる強さ'],
    ['記事', 'Card Player（Jeff Hwang、Michael Piper ほか）', 'https://www.cardplayer.com/?p=1035717', '残りチップの深さ（SPR）と、ブロッカーの使い方'],
    ['記事', 'PokerNews（7本）', 'https://www.pokernews.com/strategy/plug-leaks-in-your-pot-limit-omaha-game-36702.htm', '初心者に多いミス、上げ合ったポットの考え方'],
    ['記事', 'PokerListings「Outs, Anti-Outs」', 'https://www.pokerlistings.com/strategy/omaha/omaha-outs-antiouts-true-outs-and-blockers', '完成しても負ける「逆のアウツ」'],
    ['記事', 'PokerStrategy', 'https://www.pokerstrategy.com/strategy/1782', 'フリーロール、強い手を隠さないこと'],
    ['記事', 'PLO Mastermind「30日の学習計画」', 'https://intercom.help/plo-mastermind/en/articles/11894919-4-card-plo-30-day-study-plan-video-titles', '学ぶ順番と、「1つ学んだらすぐ同じ場面を続けて打つ」練習法（お題のもと）']
  ];
  return { ZONE, zone, needAll, spr, ALLIN, allinOk, KINDS, kindOf, FACE, face, BET, MANY, OPPS, HOLD, view, THEME, themed, marks, SRC, r1 };
})(typeof PLO === 'undefined' ? require('./engine.js') : PLO);
if (typeof module !== 'undefined') module.exports = PRO;
