// コーチ: おすすめを出し、1手ごとに良し悪しと理由を言葉にする（画面には触らない）
const COACH = (X => {
  const HE = X.HE; // ホールデムの時は、文と基準の一部を変える
  const pct = x => Math.round(x * 100) + '%', num = x => Math.abs(x) < 10 ? (Math.round(x * 10) / 10).toString() : Math.round(x).toString();
  const ST = [HE ? '最初の2枚' : '最初の4枚', 'フロップ', 'ターン', 'リバー'];
  const SEAT = {
    BTN: ['ボタン', 'フロップから先は必ず最後に動けます。いちばん有利な席で、広く参加できます。'],
    CO: ['カットオフ', 'ボタンの1つ手前。後ろの人が少なく、2番目に有利な席です。'],
    HJ: ['ハイジャック', 'ボタンの2つ手前。中くらいの席です。'],
    LJ: ['ロージャック', 'ボタンの3つ手前。後ろにまだ人が多いので、少し絞ります。'],
    'UTG+1': ['アンダーザガンの次', '早い順番の席。後ろに大勢いるので、強い手札に絞ります。'],
    UTG: ['アンダーザガン', (HE ? '最初の2枚' : '最初の4枚') + 'で一番先に動く席。強い手札に絞ります。'],
    SB: ['スモールブラインド', 'フロップから先は、いつも最初に動く不利な席です。'],
    BB: ['ビッグブラインド', (HE ? '最初の2枚' : '最初の4枚') + 'では最後に動けますが、そのあとは早い順番になります。']
  };
  const seat = (g, i) => g.P.length === 2 && X.pos(g, i) === 'BB' ? ['ビッグブラインド', '2人対戦では、フロップから先は先に動く席です。'] : SEAT[X.pos(g, i)];

  function shape(h) { // 最初の手札の特徴
    if (HE) { const [a, b] = h.slice().sort((x, y) => y - x), x = a >> 2, y = b >> 2; return x === y ? [`${X.RANK[x]}のペア`] : [`${X.RANK[x]}と${X.RANK[y]}で${(a & 3) === (b & 3) ? '同じマーク' : 'マーク違い'}`, x - y === 1 || x === 12 && !y ? '数字がつながっている' : x - y < 5 || x === 12 && y < 4 ? 'ストレートの形もある' : '数字は離れている']; }
    const r = h.map(c => c >> 2), u = [...new Set(r)].sort((a, b) => b - a), s = [0, 0, 0, 0], o = []; h.forEach(c => s[c & 3]++);
    const pairs = u.filter(x => r.filter(y => y === x).length === 2), many = u.find(x => r.filter(y => y === x).length > 2);
    if (many != null) o.push(`${X.RANK[many]}が3枚以上。使えるのは2枚までなので、余りは無駄になります`);
    if (pairs.length) o.push(`${pairs.map(x => X.RANK[x]).join('と')}のペア入り`);
    const ds = s.filter(x => x >= 2).length; o.push(ds === 2 ? '2種類のマークがそろったダブルスーテッド' : ds === 1 ? (Math.max(...s) > 2 ? '同じマークが3枚以上。使えるのは2枚なので1枚は無駄' : '同じマークが1組') : 'マークはバラバラ');
    if (u.length === 4) o.push(u[0] - u[3] <= 5 ? '数字が近く、ストレートを狙いやすい' : u[2] - u[3] >= 4 && u[0] - u[2] <= 4 ? `${X.RANK[u[3]]}が浮いていて働きにくい` : '数字のつながりは弱め');
    return o;
  }
  function warn(b, s, bt) { // 今の役が負けやすい理由
    const k = X.cat(s), sc = [0, 0, 0, 0], rc = {}; b.forEach(c => { sc[c & 3]++; rc[c >> 2] = (rc[c >> 2] || 0) + 1; });
    const fl = Math.max(...sc) >= 3, pd = Object.values(rc).some(x => x > 1);
    if (!bt.n) return '今はこれより強い役がありません。ナッツです。';
    const m = k === 8 ? '' : k === 5 && !pd ? 'フラッシュですが、上のマークを持つ相手に負けます。' : k === 4 && fl ? '場に同じマークが3枚以上。フラッシュに注意。' : (k === 4 || k === 5) && pd ? '場がペア。フルハウスに注意。' : k === 4 ? 'もっと上のストレートがあります。' : k === 6 ? 'もっと大きいフルハウスかフォーカードがあります。' : k === 3 && fl ? 'フラッシュが作れる場です。' : k <= 2 && b.length > 3 ? (HE ? (k < 2 ? 'ワンペアまでの手は、大きなポットになるほど負けやすくなります。' : '') : 'オマハではツーペア以下は負けやすい役です。') : '';
    return `${m}今のあなたに勝つ2枚の組み合わせは${bt.all.toLocaleString()}通り中${bt.n.toLocaleString()}通り。`;
  }

  // いまの場面を調べて、おすすめを決める
  function think(g, i = 0) {
    const p = g.P[i], L = X.legal(g), opp = X.live(g).length - 1, fair = 1 / (opp + 1), need = L.call / (L.pot + L.call);
    if (!g.st) {
      const t = X.top(p), r = X.range(g, i);
      return { pre: true, L, opp, fair, need, t, r, rec: L.canRaise && t <= r.up ? 'raise' : !L.call || t <= r.enter ? 'call' : 'fold' };
    }
    const e = X.odds(g, i, 1500), strong = HE ? Math.max(.72, fair * 1.5) : Math.max(.56, fair * 1.7);
    const outs = g.board.length < 5 ? X.bigOuts(p.hole, g.board).length : 0;
    const rec = !L.call ? (e > fair * 1.3 && L.canRaise ? 'raise' : 'call') : L.canRaise && e > strong ? 'raise' : e >= need ? 'call' : 'fold';
    // ホールデム: 先に上げた人の「小さい続けて賭け」。相手1人・フロップ・外れた手・静かな場の時だけ勧める（ペアがある中くらいの手は、小さく進める方が得）
    if (HE && rec === 'call' && !L.call && L.canRaise && g.st === 1 && opp === 1) {
      const fr = g.log.filter(q => !q.st && q.k === 'raise').pop(), b = g.board, r = b.map(q => q >> 2).sort((a, z) => z - a), mono = b.every(q => (q & 3) === (b[0] & 3)), low = r[0] < 9 && r[0] - r[2] < 5 && new Set(r).size > 2, air = p.hole[0] >> 2 !== p.hole[1] >> 2 && !p.hole.some(q => r.includes(q >> 2));
      if (fr && fr.i === i && air && !mono && !low) { const P = L.pot, z = f => Math.max(L.min, Math.min(L.max, Math.round(P * f))); return { L: { ...L, half: z(1 / 3), hi: z(1 / 2) }, e, need, fair, rec: 'raise', opp, strong, outs, cb: 1 }; }
    }
    return { L, e, need, fair, rec, opp, strong, outs };
  }
  const label = (x, cur) => x.rec === 'fold' ? 'フォールド' : x.rec === 'call' ? (x.L.call ? 'コール' : 'チェック') : cur ? 'レイズ' : 'ベット';

  // 最初の4枚の強さは「100手中の何番目」で言う（1番がいちばん強い）。境目 lims と比べた大小が、丸めた数字でも逆にならないようにする
  const nth = x => Math.max(1, Math.min(100, Math.round(x * 100)));
  function rank(t, ...lims) { let n = nth(t); for (const l of lims) { const m = nth(l); if (t > l && n <= m) n = Math.min(100, m + 1); if (t <= l && n > m) n = m; } return n; }
  const power = t => t <= .1 ? 'とても強い' : t <= .25 ? '強い' : t <= .45 ? 'まあまあ' : t <= .7 ? '弱め' : '弱い';

  // 1手の判定。v: 2=良い 1=まずまず 0=見直し。w=理由の文の並び、better=おすすめの手（think の rec と同じ手になる）
  function judge(g, x, type, to, i = 0) {
    const p = g.P[i], L = x.L, c = L.call, w = []; let v = 2, better = '';
    if (x.pre) {
      const { t, r } = x, nm = SEAT[X.pos(g, i)][0], T = rank(t, r.enter, r.up), lim = `${nth(r.enter)}番目`, up = `${nth(r.up)}番目`;
      w.push(`手札の強さは、100手中およそ<b>${T}番目</b>（1番がいちばん強い）で「${power(t)}」。${shape(p.hole).join('。')}。`);
      const now = !g.raises ? (r.limp ? '参加者がいる場面' : 'まだ誰も上げていない場面') : g.raises === 1 ? '1回上げられた場面' : `${g.raises}回上げ合った場面`;
      const fit = t > r.enter ? `この手札は${T}番目なので、<b>届いていません</b>。` : `この手札は${T}番目なので、入っています。`;
      const base = c && r.enter === r.up ? `${nm}の席で${now}なら、参加してよいのは<b>${lim}まで</b>。入るときは上げるのが基本です。${fit}` : c ? `${nm}の席で${now}なら、参加してよいのは<b>${lim}まで</b>、上げてよいのは${up}までです。${fit}` : `タダで続けられます。上げてよいのは${up}までです。`;
      if (type === 'fold') {
        w.push(base); v = t > r.enter ? 2 : t > r.enter * .75 ? 1 : 0;
        w.push(v === 2 ? '目安より弱いので、チップを使わずに降りて正解です。' : v === 1 ? '目安の境目の手札です。降りても大きな損ではありません。' : '十分に参加できる手札でした。降りすぎると、参加料だけが減っていきます。');
        if (v < 2) better = t <= r.up && L.canRaise ? `レイズ ${L.std}` : `コール ${c}`;
      } else if (type === 'call') {
        w.push(base);
        if (!c) { v = t <= r.up && L.canRaise ? 1 : 2; w.push(v === 2 ? '無理に広げず、タダで場の3枚を見にいけます。' : '悪くありませんが、上げてポットを大きくできる強さでした。'); if (v < 2) better = `レイズ ${L.std}`; }
        else if (t <= r.enter) {
          v = !g.raises && t <= r.up && L.canRaise ? 1 : 2;
          w.push(v === 1 ? '参加は正解です。ただ、この強さなら上げて入る方が、相手を減らして主導権を取れます。' : g.raises && t <= r.up ? '強い手札なので、もう一度上げる手もありました。コールでも十分です。' : '見合う額で場を見にいける、よい参加です。');
          if (v < 2) better = `レイズ ${L.std}`;
        } else { v = t <= r.enter * 1.25 ? 1 : 0; w.push(v ? '目安より少し弱いので、ここは降りるのがおすすめです。損は小さめですが、続けるなら、場が合わなければ早めに降りましょう。' : '目安よりかなり弱い手札です。場が開いても2番目に強い役になりやすく、後で大きく失います。'); better = 'フォールド'; }
      } else {
        w.push(base); v = t <= r.up ? 2 : t <= r.up * 1.4 ? 1 : 0;
        w.push(v === 2 ? '強い手札でポットを育てる、よい攻めです。' : v === 1 ? '少し背伸びした攻めです。相手が降りれば成功、上げ返されたら降りるのが目安です。' : '上げるには弱い手札です。続いてくる相手はもっと強いことが多く、大きなポットで不利になります。');
        if (v < 2 && x.rec !== 'raise') better = x.rec === 'fold' ? 'フォールド' : c ? `コール ${c}` : 'チェック';
      }
      return { st: 0, v, w, better, t };
    }
    // フロップから先
    const b = g.board, mine = X.score(p.hole, b), bt = X.beaten(p.hole, b), { e, need, fair, strong, outs } = x, E = pct(e), last = b.length === 5;
    const evc = e * (L.pot + c) - c, solo = x.opp === 1 ? '相手1人' : `相手${x.opp}人`;
    w.push(`今の役は${X.name(mine)}。${warn(b, mine, bt)}${outs ? `ストレート以上に伸びるカードは${outs}枚。` : ''}`);
    if (type === 'fold') {
      w.push(`${solo}への勝率は約${E}。${c}払って${L.pot}を狙うので、必要な勝率は${pct(need)}でした。`);
      v = e < need ? 2 : e < need + .06 ? 1 : 0;
      w.push(v === 2 ? `コールすると平均で約${num(-evc)}点の損。降りて損を止めました。` : v === 1 ? `ほぼ五分の場面です。コールしても平均の得は約${num(evc)}点なので、どちらでも大差ありません。` : `コールすれば平均で約${num(evc)}点の得でした。強く賭けられても、数字が足りていれば続けます。`);
      if (v < 2) better = x.rec === 'raise' ? `レイズ ${L.half}〜${L.hi}` : `コール ${c}`;
    } else if (type === 'call' && !c) {
      w.push(`${solo}への勝率は約${E}（全員同じなら${pct(fair)}）。`);
      v = x.rec !== 'raise' ? 2 : e > Math.max(.72, fair * 1.9) ? 0 : 1;
      w.push(x.cb ? '悪くはありません。ただ、先に上げたあなたは強い手を多く持つ側なので、ここは小さく賭けるだけで降りてもらえることが多い場面です。' : v === 2 ? 'とくに有利ではないので、賭けずに次へ進むのは自然です。' : v === 1 ? `有利な場面でした。賭ければ、弱い手からチップをもらえます。${last ? '' : '様子を見る手としては悪くありません。'}` : last ? 'かなり有利な最後の場面で、賭けずに終わらせました。もらえるはずのチップを逃しています。' : 'かなり有利なのに、相手にタダで次の1枚を見せました。' + (HE ? '待ちの手や弱いペアが付いてくるうちに払わせます。' : 'オマハは逆転が多いので、有利なうちに払わせます。'));
      if (v < 2) better = `ベット ${L.half}〜${L.hi}`;
    } else if (type === 'call') {
      w.push(`${solo}への勝率は約${E}。${c}払って${L.pot}を狙うので、必要な勝率は${pct(need)}です。`);
      const big = x.rec === 'raise' && e > Math.max(.72, fair * 1.9);
      v = e < need - .04 ? 0 : e < need || big ? 1 : 2;
      w.push(v === 0 ? `平均で約${num(-evc)}点の損になるコールです。${outs && !last ? '待ちがあっても、値段が高すぎます。' : '「見たいから」のコールは積み重なると大きな損になります。'}` : big ? `平均で約${num(evc)}点の得。ただ、この強さなら上げてもっと大きなポットにできます。` : v === 1 ? `わずかに届かないので、降りるのがおすすめです。ただ、損は平均で約${num(-evc)}点と小さめです。` : `平均で約${num(evc)}点の得になるコールです。`);
      if (v < 2) better = big ? `レイズ ${L.half}〜${L.hi}` : 'フォールド';
    } else {
      const add = to - p.bet, size = (to - g.cur) / (L.pot + c), semi = !last && outs >= 12, line = c ? strong : fair * 1.3, fr = g.log.filter(q => !q.st && q.k === 'raise').pop(), cb = HE && !c && g.st === 1 && fr && fr.i === i && x.opp === 1 && size <= .55, over = HE && size > 1.3 && p.stack + p.bet > to && !last;
      w.push(`${solo}への勝率は約${E}（全員同じなら${pct(fair)}）。${add}点を出して、ポットの${pct(size)}ぶん上乗せしました。`);
      v = e >= line || cb ? 2 : semi || e >= (c ? Math.max(need, fair * 1.15) : fair * 1.05) ? 1 : 0;
      if (cb && e < line) w.push('最初に上げたあなたは、強い手札を持っていることが多い側です。1人相手への小さめの続けて賭けは、弱い手を降ろせるので、外れた場でもよく使われます。');
      else if (v === 2 && over) { v = 1; w.push(`有利な攻めですが、ポットの${pct(size)}は大きすぎます。弱い手が降りて、強い手だけが残ります。`); better = `${g.cur ? 'レイズ' : 'ベット'} ${L.half}〜${L.hi}`; }
      else if (v === 2) {
        w.push(e > .8 && !last ? '大きく有利です。弱い手や待ちの手に、しっかり払わせています。' : '有利なときに攻める、よい判断です。');
        if (size < (HE ? .24 : .3) && to < L.max && !p.allin) { v = 1; w.push('ただし額が小さめです。待ちの手に安く続けさせてしまいます。'); better = `${g.cur ? 'レイズ' : 'ベット'} ${L.half}〜${L.hi}`; }
        else if (bt.n && c && bt.n / bt.all > .08 && size > .9) w.push((HE ? 'ただ、大きく上げても' : 'ただ、上限まで上げても') + '続く相手は強い手が多めです。さらに上げ返されたら慎重に。');
      } else if (v === 1) w.push(semi ? `今は負けていても、伸びるカードが${outs}枚あります。相手が降りても、引いても勝てる「セミブラフ」です。` : '少し有利か、五分に近い攻めです。相手が降りてくれれば成功ですが、続かれると楽ではありません。');
      else w.push(last ? '勝っている見込みが低い攻めです。相手が降りたときだけ得をします。' + (HE ? '降りそうな相手か、相手の強い手を減らすカードを持っている時だけにします。' : 'オマハは強い役ができやすく、相手は簡単には降りません。') : '勝率も待ちも足りない攻めです。続かれたときの逃げ道がありません。');
      if (v < 2 && x.cb) { v = 1; w.push('続けて賭けるのは良い考えですが、外れた手では小さい額で十分です。大きく賭けても、降りてくれる相手はほとんど増えません。'); better = `ベット ${L.half}〜${L.hi}`; }
      if (v < 2 && !better) better = c ? (e >= need ? `コール ${c}` : 'フォールド') : 'チェック';
    }
    return { st: g.st, v, w, better, e, need: c ? need : fair };
  }
  // 手が終わった後: 相手の本当の手札での勝率と、判断と結果のちがい
  const real = (g, i = 0) => X.known(g.P[i].hole, X.live(g).filter(q => q !== g.P[i]).map(q => q.hole), g.board, 1200);
  function wrapUp(g, dec, i = 0) {
    const r = g.result, p = g.P[i], me = r.hands[i]?.s, rest = !r.hands[i] ? [] : g.P.filter((q, k) => k !== i && !q.folded).map(q => r.hands[g.P.indexOf(q)].s), o = [];
    if (p.folded && rest.length) { const m = Math.max(...rest); o.push(`あなたが降りずに最後まで見ていたら、残った相手に${me > m ? '勝つ役' : me === m ? '引き分ける役' : '負ける役'}でした。`); }
    if (!dec.length) return o.join('');
    const bad = dec.filter(d => !d.v).length;
    if (bad) o.push(r.gain[i] > 0 ? '勝ちましたが、見直したい判断がありました。結果に助けられた手です。' : `見直したい判断が${bad}回ありました。下の「おすすめ」を見てみましょう。`);
    else o.push(p.folded ? '降りた時点で分かることだけで考えれば、納得できる判断です。後から見える結果とは分けて考えましょう。' : r.gain[i] < 0 ? '判断に大きな間違いはありません。負けたのは運の部分で、同じ場面なら同じ手で大丈夫です。' : '判断にも大きな間違いはありません。この調子です。');
    return o.join('');
  }
  /* ---------- くわしい解説（手札の見方 → 場面の見方 → 手の比べ方 → 次からの決まり） ---------- */
  // 4枚から選べる2枚の組は6通り。どの組が働くかを1つずつ見る。g: 2=よく働く 1=働く 0=働かない
  function six(h) {
    const o = h.slice().sort((a, b) => b - a), cnt = {}, su = [0, 1, 2, 3].map(s => o.filter(c => (c & 3) === s)), done = {}, out = []; o.forEach(c => cnt[c >> 2] = (cnt[c >> 2] || 0) + 1);
    for (let i = 0; i < 4; i++) for (let j = i + 1; j < 4; j++) {
      const a = o[i], b = o[j], x = a >> 2, y = b >> 2, gap = x - y, t = []; let g = 0;
      if (!gap) { const left = 4 - cnt[x]; if (done[x]) t.push('同じペアのくり返し'); else { done[x] = 1; g = left === 2 ? x >= 9 ? 2 : 1 : 0; t.push(left === 2 ? 'ペア' : left === 1 ? 'ペア（残り1枚だけ）' : 'ペア（残りなし）'); } }
      else {
        if ((a & 3) === (b & 3)) { const m = su[a & 3]; if (a === m[0] && b === m[1]) { g = x === 12 ? 2 : 1; t.push(x === 12 ? '最強のフラッシュ' : x >= 10 ? '強めのフラッシュ' : '小さいフラッシュ'); } else t.push('同じマークのくり返し'); }
        if (gap <= 2 || gap <= 4 && y >= 8 || x === 12 && y <= 3) { g = g && x >= 9 ? 2 : 1; t.push('ストレート'); }
        if (!t.length) t.push('働かない');
      }
      out.push({ a, b, g, t: t.join('・') });
    }
    return out;
  }
  const KIND = {
    quad: ['同じ数字が4枚', 'いちばん弱い形です。使えるのは2枚だけで、3枚目も4枚目も自分で持っているので、もう伸びません。', '同じ数字が4枚なら、迷わず降りる形と覚えましょう。'],
    trip: ['同じ数字が3枚', '絵札が3枚あると強そうに見えますが、オマハでは弱い形です。使えるのは2枚だけなので、3枚目は手札の中で休んでいるだけ。しかも自分で当たりを1枚減らしています。', '同じ数字が3枚の手は「ペア1組と、働かないカード」と考えます。上げられたら降りるのが基本です。続けた時は、最後の1枚が場に出なければ、大きな賭けには付き合いません。'],
    aa: ['Aのペア入り', '最初の4枚ではいちばん頼れるペアです。ただ、場が開いてもAのペアのままなら、オマハでは負けやすい手です。', 'Aのペアは、カードが少ないうちに多く賭けておく手です。場が開いて何も伸びず、大きく賭けられたら、未練なく降ります。'],
    two: ['ペアが2組', '場に同じ数字が出てスリーカードになる道が2本あります。', 'ペア2組の手は、スリーカードを狙う手です。場で3枚目が出なければ、賭けられた時に降ります。小さいペアのスリーカードは、上のスリーカードに負けることも忘れずに。'],
    pair: ['ペア1組', 'ペアのほかの2枚が助けてくれるかどうかで、強さが大きく変わります。', 'ペア1組の手は「残りの2枚がマークかつながりで働くか」を見ます。働かないなら、見た目より弱い手です。'],
    run: ['数字が近い4枚', '4枚がストレートで協力し合う、オマハらしい良い形です。1回で当たるカードの枚数が多くなります。', '数字が近い4枚は、ストレートを狙う手です。いちばん上のストレートになる待ちかどうかを確かめてから、チップを入れます。'],
    ace: ['Aと同じマーク入り', 'Aと同じマークの組は、フラッシュが完成すればいちばん強くなります。', 'Aと同じマークの組は、完成した時に負けないのが強みです。同じマークが場に2枚以上出たら、続ける価値が上がります。'],
    odd: ['1枚が浮いた形', '3枚は協力していますが、離れた1枚がほとんど働きません。3枚で戦うようなものです。', '4枚のうち1枚が浮いている手は、1段弱く見ます。早い席では降り、後ろの席で安く入れる時だけ使います。'],
    junk: ['ばらばらの4枚', '協力する組が少なく、場が開いても強い役になりにくい形です。', '絵札が入っていても、組になって働かなければ降ります。「高いカードがある」だけでは参加の理由になりません。']
  };
  function kind(h) {
    const r = h.map(c => c >> 2).sort((a, b) => b - a), n = r.map(x => r.filter(y => y === x).length), m = Math.max(...n), ps = [...new Set(r.filter((_, i) => n[i] === 2))];
    if (m === 4) return 'quad'; if (m === 3) return 'trip'; if (ps.includes(12)) return 'aa'; if (ps.length === 2) return 'two'; if (ps.length) return 'pair';
    if (r[0] - r[3] <= 5) return 'run'; if (h.some(c => c >> 2 === 12 && h.some(d => d !== c && (d & 3) === (c & 3)))) return 'ace';
    return r[0] - r[2] <= 4 || r[1] - r[3] <= 4 ? 'odd' : 'junk';
  }
  const one3 = n => n >= .45 && n <= .55 ? '2回に1回' : `${Math.round(1 / n * 10) / 10}回に1回`;
  const ranks = a => { const m = new Map; for (const c of a) m.set(c >> 2, (m.get(c >> 2) || 0) + 1); return [...m].sort((x, y) => y[0] - x[0]).map(([k, n]) => `${X.RANK[k]}（${n}枚）`).join('、'); };

  // see=見方と考え方（打つ前のヒントにも使うので、おすすめは書かない） ask=自分への質問 opts=選べる手の比べ方 rule=次からの決まり
  // ホールデム: 2枚の形ごとの見方
  const KIND2 = {
    big: ['大きいペア', '場が開く前からいちばん頼れる手です。相手が少ないほど、そのまま勝ちやすくなります。', '大きいペアは、最初に上げて相手を減らします。場に自分より大きいカードが出て大きく賭けられたら、いったん弱く見直します。'],
    mid: ['中くらいのペア', '場に自分より大きいカードが出ると、2番目のペアになりやすい手です。', '中くらいのペアは、場の全部のカードより上なら強気に、下なら小さく進めます。'],
    low: ['小さいペア', '主な狙いは、3枚目が場に出てスリーカードになることです。出るのは約12%（8回に1回）。', '小さいペアは、3枚目が出なければ大きな賭けには付き合いません。相手のチップが少ない時は、狙っても見合いません。'],
    ah: ['Aと強いカード', '場にAかもう1枚が出ると、いちばん上のペアと強い残り札になります。', 'Aと強いカードは、最初に上げる手です。場が外れたら、ペアもない手だと忘れずに。'],
    as: ['Aと小さいカード（同じマーク）', 'フラッシュが完成すれば、いちばん上のフラッシュになります。', 'Aと同じマークは、フラッシュの待ちが強みです。Aのペアだけで大きなポットにはしません。'],
    ao: ['Aと小さいカード（マーク違い）', 'Aのペアができても、もう1枚が弱いので、もっと強いAに負けやすい手です。', '残り札の弱いAは、早い席では降ります。Aが出て大きく賭けられたら、相手のもう1枚を考えます。'],
    face: ['絵札どうし', '場に絵札が出ると、いちばん上のペアになりやすい手です。', '絵札どうしは、もう1枚の強さで勝ち負けが決まります。相手が先に上げている時は、同じ絵札のもっと強い組に負けていないか考えます。'],
    con: ['つながった2枚（同じマーク）', 'ストレートとフラッシュの両方を狙えます。強い役になると、相手に気づかれにくい手です。', 'つながった同じマークは、後ろの席で安く入る手です。役も待ちもできなければ、すぐに降ります。'],
    junk: ['離れた2枚', '強い役になる道が少なく、ペアになっても、もう1枚の弱さで負けやすい手です。', '離れた2枚は、タダで見られる時だけ見ます。「絵札が1枚ある」だけでは参加の理由になりません。']
  };
  function kind2(h) { const x = Math.max(h[0] >> 2, h[1] >> 2), y = Math.min(h[0] >> 2, h[1] >> 2), s = (h[0] & 3) === (h[1] & 3); return x === y ? (x > 8 ? 'big' : x > 4 ? 'mid' : 'low') : x === 12 ? (y > 7 ? 'ah' : s ? 'as' : 'ao') : y > 7 ? 'face' : s && x - y < 4 ? 'con' : 'junk'; }

  function lesson(g, x, i = 0) {
    const p = g.P[i], L = x.L, c = L.call, h = p.hole, see = [], ask = [], live = X.live(g), later = g.P.filter((q, j) => j !== i && !q.folded && !q.allin && (!q.acted || q.bet < g.cur)).length, after = X.order(g, 1).filter(j => !g.P[j].folded), last = after[after.length - 1] === i;
    const hit = g.log.filter(e => e.st === g.st && e.k === 'raise').pop(), nm = SEAT[X.pos(g, i)][0]; let rule;
    const price = c ? `払うのは${c}。勝てば、自分の分も入れて${L.pot + c}のポットを取れます。${c}÷${L.pot + c}で、<b>必要な勝率は${pct(x.need)}</b>（${one3(x.need)}勝てば元が取れる）です。` : 'ここは<b>タダで続けられます</b>。降りる理由はありません。';
    if (x.pre) {
      const s = HE ? null : six(h), K = HE ? KIND2[kind2(h)] : KIND[kind(h)], work = HE ? 0 : s.filter(o => o.g).length, a = [`<b>${K[0]}</b>。${K[1]}`]; if (HE) { const pr = h[0] >> 2 === h[1] >> 2; a.push(pr ? '最初の3枚の場で3枚目が出て、スリーカードになるのは約12%（8回に1回）です。' : '最初の3枚の場で、手札のどちらかがペア以上になるのは約32%（3回に1回）。3回のうち2回は外れます。'); if (!pr && (h[0] & 3) === (h[1] & 3)) a.push('同じマークの2枚なので、最初の3枚でフラッシュの待ちになるのは約11%、完成は約0.8%です。同じマークは「おまけ」で、それだけでは参加の理由になりません。'); }
      else a.push(`オマハは手札から必ず2枚を使います。4枚から選べる組は6通りで、この手で働く組は<b>${work}通り</b>です。`);
      const cnt = {}; h.forEach(z => cnt[z >> 2] = (cnt[z >> 2] || 0) + 1);
      if (!HE) for (const z of Object.keys(cnt).map(Number).sort((q, w) => w - q)) if (cnt[z] === 2 || cnt[z] === 3) a.push(cnt[z] === 2 ? `残りの${X.RANK[z]}は2枚。最初の3枚の場にもう1枚出て、スリーカードになるのは約12%（8回に1回）です。` : `残りの${X.RANK[z]}は1枚だけ。最初の3枚の場に出るのは約6%（16回に1回）で、ふつうのペアの半分しかありません。`);
      see.push(HE ? { h: '手札の見方', p: a } : { h: '手札の見方', six: s, p: a });
      const b = []; b.push(`あなたは${nm}。${later ? `このあと、まだ${later}人が動けます。人数が多いほど、もっと強い手札の人がいやすくなります。` : 'このあとに動く人はいません。'}`);
      if (hit) { const q = X.pos(g, hit.i), early = ['UTG', 'UTG+1', 'LJ'].includes(q); b.push(`${g.P[hit.i].name}（${q}）が${hit.b}まで上げています。${early ? '早い席から上げる人は、手札をよく絞っているのがふつうです。' : ['BTN', 'CO', 'SB'].includes(q) ? '後ろの席からの上げは、少し広めの手札も入っています。' : ''}${g.raises > 1 ? `これで${g.raises}回目の上げ。回数が増えるほど、Aのペアなど本当に強い手札が多くなります。` : ''}`); }
      else if (c) b.push(x.r.limp ? '前の人は、上げずに参加しています。強い手札なら、ふつうは上げてくる場面です。' : 'まだ誰も上げていません。');
      b.push(price + (c ? `ただ、${ST[0]}では数字だけで決めません。場が開くたびにまた賭けられ、途中で降りる分だけ、実際に取れるのは勝率より少なくなります。` : ''));
      if (g.P.length > 2 || !last) b.push(last ? 'フロップから先は、いちばん最後に動けます。相手の動きを見てから決められるので有利です。' : 'フロップから先は、あなたの後に動く相手がいます。相手の動きを見る前に決めるので、少し不利です。');
      see.push({ h: '場面の見方', p: b });
      ask.push(HE ? 'この2枚で、いちばん上のペアか、強い待ちができる場はどれくらいある？' : '6通りの組のうち、いくつが働いている？', later || !last ? '後ろに人が残っていても、続けたい手札？' : '最後に動ける有利さを足すと、どう？', `参加してよいのは${nth(L.call ? x.r.enter : x.r.up)}番目まで。この手札は${rank(x.t, x.r.enter, x.r.up)}番目。`);
      rule = { h: '次からの決まり', p: [K[2]] };
    } else {
      const b = g.board, me = X.score(h, b), ct = X.cat(me), bt = X.beaten(h, b), d = X.rest([...h, ...b]), who = {}, river = b.length === 5, a = [], w = [];
      for (let q = 0; q < d.length; q++) for (let z = q + 1; z < d.length; z++) { const s = X.pairScore(d[q], d[z], b); if (s > me) { const k = X.cat(s); who[k] = (who[k] || 0) + 1; } }
      a.push(`今の役は<b>${X.name(me)}</b>。${bt.n ? `相手が持てる2枚の組${bt.all}通りのうち、${bt.n}通り（${pct(bt.n / bt.all)}）に負けています。${HE ? '' : '相手は4枚から6組も作れるので、見た目より負けやすくなります。'}` : '今は、これに勝てる手がありません（ナッツ）。'}`);
      const top = Object.entries(who).sort((q, z) => z[1] - q[1]).slice(0, 3); if (top.length) a.push(`負けている相手の形：${top.map(([k, n]) => `${X.CAT[k]}${+k === ct ? '（もっと上）' : ''} ${n}通り`).join('、')}。`);
      const outs = river ? [] : X.bigOuts(h, b), o = outs.length, un = 52 - h.length - b.length; let nut = 0;
      if (o) { nut = outs.filter(z => !X.beaten(h, [...b, z]).n).length; const two = b.length === 3 ? `、残り2回のどちらかなら約${pct(1 - (un - o) * (un - 1 - o) / (un * (un - 1)))}` : ''; a.push(`ストレート以上に伸びるカードは<b>${o}枚</b>：${ranks(outs)}。次の1枚で出るのは約${pct(o / un)}${two}です。`); a.push(nut === o ? 'どれが出ても、その時点でいちばん強い役になります。とても良い待ちです。' : nut ? `そのうち、出た時にいちばん強い役になるのは${nut}枚だけです。` : 'ただし、完成してもいちばん強い役にはなりません。もっと上を持つ相手に払うことがあります。'); }
      else if (!river) a.push('次の1枚でストレート以上に伸びるカードはありません。');
      see.push({ h: '手の見方', p: a });
      const sc = [0, 0, 0, 0], rc = {}; b.forEach(z => { sc[z & 3]++; rc[z >> 2] = (rc[z >> 2] || 0) + 1; }); const mx = Math.max(...sc), pd = Object.values(rc).some(z => z > 1); let st = false; for (let q = 0; q < d.length && !st; q++) for (let z = q + 1; z < d.length; z++) { const k = X.cat(X.pairScore(d[q], d[z], b)); if (k === 4) { st = true; break; } }
      const tx = []; if (pd) tx.push('同じ数字があるので、フルハウスの人がいるかもしれません'); if (mx >= 3) tx.push('同じマークが3枚以上あるので、フラッシュの人がいるかもしれません'); else if (mx === 2 && !river) tx.push('同じマークが2枚あり、もう1枚出るとフラッシュができます'); if (st) tx.push('ストレートがもう作れる場です'); w.push(tx.length ? `場：${tx.join('。')}。` : '場：まだ大きな役ができにくい、静かな場です。');
      if (hit) { const z = g.P[hit.i], f = hit.k && hit.q ? (hit.b - (g.log.filter(e => e.st === g.st && e.i === hit.i && e !== hit).pop()?.b || 0)) / hit.q : 0; w.push(`${z.name}が${hit.t.replace(/（全部）/, '')}。${g.raises > 1 ? '賭けた後にさらに上げるのは、強い役か大きな待ちのことが多い動きです。' : f >= .8 ? 'ポットいっぱいに近い賭けは、強い役か大きな待ちのことが多い動きです。' : f ? '小さめの賭けなので、中くらいの手や待ちも入っています。' : ''}`); }
      else w.push(`まだ誰も賭けていません。${last ? 'あなたが最後なので、前の人が見せた弱さを使えます。' : '後ろに動く人がいるので、賭けると上げ返されることもあります。'}`);
      w.push(price); w.push(`相手${x.opp}人の手札を仮に置いて計算した<b>勝率は約${pct(x.e)}</b>。${c ? '' : `全員が同じ強さなら${pct(x.fair)}です。`}`);
      const eff = Math.min(p.stack, Math.max(...live.filter(q => q !== p).map(q => q.stack + q.bet - p.bet))), spr = eff / (L.pot + c); if (!river && eff > 0) w.push(spr <= 1 ? '残りのチップはポットより少なめ。次に賭けると、ほぼ全部を出す勝負になります。' : `残りのチップはポットの約${num(spr)}倍。${spr > 4 ? 'この先に大きな賭けが来ることも考えて決めます。' : ''}`);
      see.push({ h: '場面の見方', p: w });
      ask.push(bt.n ? `今の役で負けている${pct(bt.n / bt.all)}の相手は、ここまで残っていそう？` : 'いちばん強い手で、相手にどれだけ払ってもらう？'); if (!river && o) ask.push(`伸びるカード${o}枚のうち、最強になるのは${nut}枚。それで足りる？`); ask.push(c ? `勝率 約${pct(x.e)} は、必要な ${pct(x.need)} に届いている？` : `勝率 約${pct(x.e)} は、平均の ${pct(x.fair)} よりはっきり高い？`);
      const R = [];
      if (!bt.n) R.push(river ? 'リバーで最強の手なら、必ず賭けます。チェックで終わると、もらえるはずのチップが0になります。' : '最強の手は、待たずに賭けます。タダで次のカードを見せると、相手の待ちが完成してしまうことがあります。');
      else if (x.cb) R.push('先に上げて、相手が1人。場が静かなら、外れていてもポットの3分の1くらいで1回賭けます。4回に1回降りてもらえれば元が取れます。', 'コールされて次も良くならなければ、そこで止めます。');
      else if (x.rec === 'raise') R.push(river ? '勝っていることが多い手なら、リバーでは賭けて、弱い手にも払わせます。' : '勝っていることが多い手は、早いうちに賭けます。' + (HE ? '' : 'オマハは逆転が多いので、') + '相手の待ちに安い値段で進ませないためです。');
      else if (x.rec === 'fold') R.push('必要な勝率に届かない時は降ります。もう入れたチップは戻らないので、「これから払う分」だけで考えるのがコツです。');
      else if (c) R.push('続けるかどうかは、必要な勝率と比べて決めます。目安は、ポットと同じ額の賭けなら約33%、ポットの半分の賭けなら25%です。');
      else R.push(ct <= (HE ? 1 : 2) ? (HE ? 'ワンペア' : 'ツーペア') + 'までの手は、ポットを小さく保ちます。タダなら次を見て、大きく賭けられたら降りる手と考えます。' : '強く見えても、もっと上がある手では無理に賭けません。相手の動きを見てから決めます。');
      if (x.rec !== 'fold' && !river && !x.cb) R.push(o ? `次に${ranks(outs).replace(/（\d枚）/g, '')}が出たら、手が伸びます。${mx === 2 ? '同じマークの3枚目や、' : ''}場に同じ数字が並んだら、いったん慎重になりましょう。` : '次のカードで何も変わらず、大きく賭けられたら、そこで降りてかまいません。');
      rule = { h: '次からの決まり', p: R };
    }
    // 選べる手を並べて比べる。印は判定（judge）と同じ基準
    const opts = [], add = (ty, t, why) => { const v = judge(g, x, ty, x.pre ? L.std : L.half, i).v; opts.push({ ty, t, m: x.rec === ty ? '◎' : ['×', '△', '○'][v], w: why(v) }); }, evc = x.e * (L.pot + c) - c;
    if (x.pre) {
      if (c) add('fold', 'フォールド', v => v === 2 ? '出すのは0。次の良い手札を待てます。' : v === 1 ? '境目の手札なので、降りても大きな損はありません。' : '十分戦える手札を捨てることになります。');
      add('call', c ? `コール ${c}` : 'チェック', v => !c ? v === 2 ? 'タダで場の3枚を見られます。' : 'タダで見られますが、強い手札なので上げる方が得です。' : v === 2 ? '見合う額で、場の3枚を見にいけます。' : v === 1 ? '続けられますが、いちばん良い手ではありません。' : '場が合うことが少なく、合っても2番目に強い役で負けやすくなります。');
      if (L.canRaise) add('raise', `レイズ ${L.std}`, v => v === 2 ? '相手を減らし、強い手札でポットを大きくできます。' : v === 1 ? '少し背伸び。上げ返されると苦しくなります。' : 'もっと強い手札の人だけが残り、大きなポットで不利になります。');
    } else {
      if (c) add('fold', 'フォールド', () => evc < 0 ? `これ以上は失いません。コールするより平均で約${num(-evc)}点の得です。` : `平均で約${num(evc)}点の得を捨てることになります。`);
      add('call', c ? `コール ${c}` : 'チェック', () => c ? evc >= 0 ? `平均で約${num(evc)}点の得です。` : `平均で約${num(-evc)}点の損です。` : x.cb ? '悪くない手です。タダで次を見られますが、相手もタダで見られます。' : x.rec === 'raise' ? 'お金はかかりませんが、相手をタダで次へ進ませます。' : 'お金をかけずに次へ進めます。');
      if (L.canRaise) add('raise', `${g.cur ? 'レイズ' : 'ベット'} ${L.half === L.hi ? L.hi : L.half + '〜' + L.hi}`, v => x.cb ? '外れていても、小さい額で降りてもらえることが多い場面です。' : x.rec === 'raise' ? '勝っていることが多いので、弱い手にも払わせます。' : v === 1 ? '相手が降りれば得ですが、続けられると苦しくなります。' : v === 2 ? '攻める手もあります。' : '弱い手は降りて、もっと強い手だけが残ります。');
    }
    const pv = typeof PRO === 'undefined' ? null : PRO.view(g, x, i); // 海外コーチの見方。答えが分かる文なので、打った後の解説にだけ出す（ヒントには出さない）
    return pv ? { see, ask, opts, rule, pro: pv } : { see, ask, opts, rule };
  }

  return { lesson, six, kind: HE ? kind2 : kind, KIND2, rank, nth, power, ST, SEAT, seat, shape, warn, think, label, judge, real, wrapUp, pct };
})(typeof PLO === 'undefined' ? require('./engine.js') : PLO);
if (typeof module !== 'undefined') module.exports = COACH;
