// コーチ: おすすめを出し、1手ごとに良し悪しと理由を言葉にする（画面には触らない）
const COACH = (X => {
  const pct = x => Math.round(x * 100) + '%', num = x => Math.abs(x) < 10 ? (Math.round(x * 10) / 10).toString() : Math.round(x).toString();
  const ST = ['最初の4枚', 'フロップ', 'ターン', 'リバー'];
  const SEAT = {
    BTN: ['ボタン', 'フロップから先は必ず最後に動けます。いちばん有利な席で、広く参加できます。'],
    CO: ['カットオフ', 'ボタンの1つ手前。後ろの人が少なく、2番目に有利な席です。'],
    HJ: ['ハイジャック', 'ボタンの2つ手前。中くらいの席です。'],
    LJ: ['ロージャック', 'ボタンの3つ手前。後ろにまだ人が多いので、少し絞ります。'],
    'UTG+1': ['アンダーザガンの次', '早い順番の席。後ろに大勢いるので、強い手札に絞ります。'],
    UTG: ['アンダーザガン', '最初の4枚で一番先に動く席。強い手札に絞ります。'],
    SB: ['スモールブラインド', 'フロップから先は、いつも最初に動く不利な席です。'],
    BB: ['ビッグブラインド', '最初の4枚では最後に動けますが、そのあとは早い順番になります。']
  };
  const seat = (g, i) => g.P.length === 2 && X.pos(g, i) === 'BB' ? ['ビッグブラインド', '2人対戦では、フロップから先は先に動く席です。'] : SEAT[X.pos(g, i)];

  function shape(h) { // 最初の4枚の特徴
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
    const m = k === 8 ? '' : k === 5 && !pd ? 'フラッシュですが、上のマークを持つ相手に負けます。' : k === 4 && fl ? '場に同じマークが3枚以上。フラッシュに注意。' : (k === 4 || k === 5) && pd ? '場がペア。フルハウスに注意。' : k === 4 ? 'もっと上のストレートがあります。' : k === 6 ? 'もっと大きいフルハウスかフォーカードがあります。' : k === 3 && fl ? 'フラッシュが作れる場です。' : k <= 2 && b.length > 3 ? 'オマハではツーペア以下は負けやすい役です。' : '';
    return `${m}今のあなたに勝つ2枚の組み合わせは${bt.all.toLocaleString()}通り中${bt.n.toLocaleString()}通り。`;
  }

  // いまの場面を調べて、おすすめを決める
  function think(g, i = 0) {
    const p = g.P[i], L = X.legal(g), opp = X.live(g).length - 1, fair = 1 / (opp + 1), need = L.call / (L.pot + L.call);
    if (!g.st) {
      const t = X.top(p), r = X.range(g, i);
      return { pre: true, L, opp, fair, need, t, r, rec: L.canRaise && t <= r.up ? 'raise' : !L.call || t <= r.enter ? 'call' : 'fold' };
    }
    const e = X.equity(p.hole, g.board, opp, 1500, X.heat(g)), strong = Math.max(.56, fair * 1.7);
    const outs = g.board.length < 5 ? X.bigOuts(p.hole, g.board).length : 0;
    const rec = !L.call ? (e > fair * 1.3 && L.canRaise ? 'raise' : 'call') : L.canRaise && e > strong ? 'raise' : e >= need ? 'call' : 'fold';
    return { L, e, need, fair, rec, opp, strong, outs };
  }
  const label = (x, cur) => x.rec === 'fold' ? 'フォールド' : x.rec === 'call' ? (x.L.call ? 'コール' : 'チェック') : cur ? 'レイズ' : 'ベット';

  // 1手の判定。v: 2=良い 1=まずまず 0=見直し。w=理由の文の並び、better=おすすめの手（think の rec と同じ手になる）
  function judge(g, x, type, to, i = 0) {
    const p = g.P[i], L = x.L, c = L.call, w = []; let v = 2, better = '';
    if (x.pre) {
      const { t, r } = x, nm = SEAT[X.pos(g, i)][0], T = `上位${Math.max(1, Math.round(t * 100))}%`, lim = `上位${Math.round(r.enter * 100)}%`, up = `上位${Math.round(r.up * 100)}%`;
      w.push(`手札は${T}の強さ。${shape(p.hole).join('。')}。`);
      const now = !g.raises ? (r.limp ? '参加者がいる場面' : 'まだ誰も上げていない場面') : g.raises === 1 ? '1回上げられた場面' : `${g.raises}回上げ合った場面`;
      const base = c && r.enter === r.up ? `${nm}の席で${now}なら、目安は${lim}まで。入るときは上げるのが基本です。` : c ? `${nm}の席で${now}なら、参加の目安は${lim}まで、上げる目安は${up}までです。` : `タダで続けられます。上げる目安は${up}までです。`;
      if (type === 'fold') {
        w.push(base); v = t > r.enter ? 2 : t > r.enter * .75 ? 1 : 0;
        w.push(v === 2 ? '目安より弱いので、チップを使わずに降りて正解です。' : v === 1 ? '目安の境目の手札です。降りても大きな損ではありません。' : '十分に参加できる手札でした。降りすぎると、参加料だけが減っていきます。');
        if (v < 2) better = t <= r.up && L.canRaise ? `レイズ ${L.max}` : `コール ${c}`;
      } else if (type === 'call') {
        w.push(base);
        if (!c) { v = t <= r.up && L.canRaise ? 1 : 2; w.push(v === 2 ? '無理に広げず、タダで場の3枚を見にいけます。' : '悪くありませんが、上げてポットを大きくできる強さでした。'); if (v < 2) better = `レイズ ${L.max}`; }
        else if (t <= r.enter) {
          v = !g.raises && t <= r.up && L.canRaise ? 1 : 2;
          w.push(v === 1 ? '参加は正解です。ただ、この強さなら上げて入る方が、相手を減らして主導権を取れます。' : g.raises && t <= r.up ? '強い手札なので、もう一度上げる手もありました。コールでも十分です。' : '見合う額で場を見にいける、よい参加です。');
          if (v < 2) better = `レイズ ${L.max}`;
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
      if (v < 2) better = x.rec === 'raise' ? `レイズ ${L.half}〜${L.max}` : `コール ${c}`;
    } else if (type === 'call' && !c) {
      w.push(`${solo}への勝率は約${E}（全員同じなら${pct(fair)}）。`);
      v = x.rec !== 'raise' ? 2 : e > Math.max(.72, fair * 1.9) ? 0 : 1;
      w.push(v === 2 ? 'とくに有利ではないので、賭けずに次へ進むのは自然です。' : v === 1 ? `有利な場面でした。賭ければ、弱い手からチップをもらえます。${last ? '' : '様子を見る手としては悪くありません。'}` : last ? 'かなり有利な最後の場面で、賭けずに終わらせました。もらえるはずのチップを逃しています。' : 'かなり有利なのに、相手にタダで次の1枚を見せました。オマハは逆転が多いので、有利なうちに払わせます。');
      if (v < 2) better = `ベット ${L.half}〜${L.max}`;
    } else if (type === 'call') {
      w.push(`${solo}への勝率は約${E}。${c}払って${L.pot}を狙うので、必要な勝率は${pct(need)}です。`);
      const big = x.rec === 'raise' && e > Math.max(.72, fair * 1.9);
      v = e < need - .04 ? 0 : e < need || big ? 1 : 2;
      w.push(v === 0 ? `平均で約${num(-evc)}点の損になるコールです。${outs && !last ? '待ちがあっても、値段が高すぎます。' : '「見たいから」のコールは積み重なると大きな損になります。'}` : big ? `平均で約${num(evc)}点の得。ただ、この強さなら上げてもっと大きなポットにできます。` : v === 1 ? `わずかに届かないので、降りるのがおすすめです。ただ、損は平均で約${num(-evc)}点と小さめです。` : `平均で約${num(evc)}点の得になるコールです。`);
      if (v < 2) better = big ? `レイズ ${L.half}〜${L.max}` : 'フォールド';
    } else {
      const add = to - p.bet, size = (to - g.cur) / (L.pot + c), semi = !last && outs >= 12, line = c ? strong : fair * 1.3;
      w.push(`${solo}への勝率は約${E}（全員同じなら${pct(fair)}）。${add}点を出して、ポットの${pct(size)}ぶん上乗せしました。`);
      v = e >= line ? 2 : semi || e >= (c ? Math.max(need, fair * 1.15) : fair * 1.05) ? 1 : 0;
      if (v === 2) {
        w.push(e > .8 && !last ? '大きく有利です。弱い手や待ちの手に、しっかり払わせています。' : '有利なときに攻める、よい判断です。');
        if (size < .3 && to < L.max && !p.allin) { v = 1; w.push('ただし額が小さめです。待ちの手に安く続けさせてしまいます。'); better = `${g.cur ? 'レイズ' : 'ベット'} ${L.half}〜${L.max}`; }
        else if (bt.n && c && bt.n / bt.all > .08 && size > .9) w.push('ただ、上限まで上げても続く相手は強い手が多めです。さらに上げ返されたら慎重に。');
      } else if (v === 1) w.push(semi ? `今は負けていても、伸びるカードが${outs}枚あります。相手が降りても、引いても勝てる「セミブラフ」です。` : '少し有利か、五分に近い攻めです。相手が降りてくれれば成功ですが、続かれると楽ではありません。');
      else w.push(last ? '勝っている見込みが低い攻めです。相手が降りたときだけ得をします。オマハは強い役ができやすく、相手は簡単には降りません。' : '勝率も待ちも足りない攻めです。続かれたときの逃げ道がありません。');
      if (v < 2 && !better) better = c ? (e >= need ? `コール ${c}` : 'フォールド') : 'チェック';
    }
    return { st: g.st, v, w, better, e, need: c ? need : fair };
  }
  // 手が終わった後: 相手の本当の手札での勝率と、判断と結果のちがい
  const real = (g, i = 0) => X.known(g.P[i].hole, X.live(g).filter(q => q !== g.P[i]).map(q => q.hole), g.board, 1200);
  function wrapUp(g, dec, i = 0) {
    const r = g.result, p = g.P[i], me = r.hands[i].s, rest = g.P.filter((q, k) => k !== i && !q.folded).map(q => r.hands[g.P.indexOf(q)].s), o = [];
    if (p.folded && rest.length) { const m = Math.max(...rest); o.push(`あなたが降りずに最後まで見ていたら、残った相手に${me > m ? '勝つ役' : me === m ? '引き分ける役' : '負ける役'}でした。`); }
    if (!dec.length) return o.join('');
    const bad = dec.filter(d => !d.v).length;
    if (bad) o.push(r.gain[i] > 0 ? '勝ちましたが、見直したい判断がありました。結果に助けられた手です。' : `見直したい判断が${bad}回ありました。下の「おすすめ」を見てみましょう。`);
    else o.push(p.folded ? '降りた時点で分かることだけで考えれば、納得できる判断です。後から見える結果とは分けて考えましょう。' : r.gain[i] < 0 ? '判断に大きな間違いはありません。負けたのは運の部分で、同じ場面なら同じ手で大丈夫です。' : '判断にも大きな間違いはありません。この調子です。');
    return o.join('');
  }
  return { ST, SEAT, seat, shape, warn, think, label, judge, real, wrapUp, pct };
})(typeof PLO === 'undefined' ? require('./engine.js') : PLO);
if (typeof module !== 'undefined') module.exports = COACH;
