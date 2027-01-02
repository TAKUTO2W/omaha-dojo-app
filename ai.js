// 「質問する」の返事をAIにもらう係。窓口（質問AI/worker.js）につながった時だけ使える。
// AIに計算させるとまちがえるので、今の役・最強の役・待ちのカード・用語・参加の目安は、ここで計算して渡す
const ASKAI = (() => {
  const X = typeof PLO === 'undefined' ? require('./engine.js') : PLO, W = typeof WHICH === 'undefined' ? require('./which.js') : WHICH, HE = X.HE;
  const BASE = 'https://omaha-dojo-ask.takuto-fp-86f.workers.dev/';
  const S = '[' + X.SUIT.join('') + ']', ONE = new RegExp(`(${S})\\s*(10|[2-9JQKA])`, 'g'), one = c => X.SUIT[c & 3] + X.RANK[c >> 2], txt = a => a.map(one).join(' ');
  const cards = t => [...String(t || '').replace(/\uFE0E/g, '').matchAll(ONE)].map(m => X.RANK.indexOf(m[2]) * 4 + X.SUIT.indexOf(m[1]));
  function read(scene) { // 場面の文から、手札と場を読む
    const L = String(scene || '').split('\n'), h = cards(L.find(l => /^(あなたの)?手札/.test(l) && cards(l).length)), b = cards(L.find(l => /^場/.test(l) && cards(l).length));
    return h.length === X.HN && new Set([...h, ...b]).size === h.length + b.length && (!b.length || b.length > 2 && b.length < 6) ? { h, b } : null;
  }
  function table(h, b) {
    const o = X.best(h, b), now = X.cat(o.s), L = [`今の役は ${X.name(o.s, 1)}。使うのは、手札の ${txt(o.hole) || 'なし'} と、場の ${txt(o.board)}。`]; let top = 0, by = []; const d = X.rest(b);
    for (let i = 0; i < d.length; i++) for (let j = i + 1; j < d.length; j++) { const s = X.pairScore(d[i], d[j], b); if (s > top) { top = s; by = []; } if (s === top) by.push([d[i], d[j]]); }
    L.push(`この場で作れる最強の役（ナッツ）は ${X.name(top, 1)}。手札に ${by.slice(0, 2).map(txt).join(' や ')}${by.length > 2 ? ' など' : ''} がある時にできる。${o.s === top ? 'あなたは、今この最強の役を持っている。' : 'あなたの役は、最強ではない。'}`);
    if (b.length < 5) {
      const up = {}; X.rest([...h, ...b]).forEach(c => { const k = X.cat(X.score(h, [...b, c])); if (k > now && k > 2) (up[k] = up[k] || []).push(c); });
      for (const k of Object.keys(up).sort()) { const m = {}; up[k].forEach(c => (m[c >> 2] = m[c >> 2] || []).push(c)); const R = Object.keys(m).sort((x, y) => y - x); L.push(`次に出る1枚が、この${up[k].length}枚のうちのどれかなら${X.CAT[k]}になる（${+k === 5 ? txt(up[k]) : R.map(r => X.RANK[r] + 'が' + m[r].length + '枚').join('、')}）。`); }
      if (!Object.keys(up).length) L.push('次の1枚で、スリーカード以上になるカードはない。');
    }
    return L;
  }
  // 質問に出てきた相手の手札（22、AK、「Aが2枚」、ホールデムの「Aを持っていたら」）と比べた勝ち負け。AIに比べさせるとまちがえる
  function versus({ h, b }, q) {
    const s = q.replace(/[０-９Ａ-Ｚ]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/[♠♥♦♣]\uFE0E?/g, ''), R = '(10|[2-9JQKA])'; if (b.length < 3 || !/相手|敵|[AB]さん/.test(s)) return [];
    const me = X.best(h, b).s, d = X.rest([...h, ...b]), r = x => X.RANK.indexOf(x), word = y => y > me ? '相手の勝ち' : y < me ? 'あなたの勝ち' : '引き分け';
    const vs = (x, y) => { const m = {}; d.forEach((c, i) => d.forEach((e, k) => { if (c >> 2 === x && e >> 2 === y && (x !== y ? i !== k : i < k)) { const v = X.pairScore(c, e, b); m[v] = (m[v] || 0) + 1; } })); const L = Object.keys(m).map(Number).sort((a, c) => m[c] - m[a]); return L.length ? { v: L[0], more: L.find(v => word(v) !== word(L[0])) } : null; };
    const two = s.match(new RegExp(R + '(?:の|が|を)?(?:カードが|カードを)?2枚')), pair = [...s.matchAll(new RegExp('(?<![0-9A-Z])' + R + '[・と、 ]?' + R + '(?![0-9A-Z枚])', 'g'))].pop(), P = two ? [two[1], two[1]] : pair && [pair[1], pair[2]];
    if (P) { const x = vs(r(P[0]), r(P[1])), n = P.join('と'); return [x ? `相手の手札が${n}の時${HE ? '' : '（その2枚を使うと）'}：相手の役は ${X.name(x.v, 1)}、あなたの役は ${X.name(me, 1)}。${word(x.v)}。${x.more ? `ただしマークが合えば、相手は ${X.name(x.more, 1)} になり、${word(x.more)}。` : ''}` : `残りのカードでは、相手は${n}を持てない。`]; }
    const o = HE && s.match(new RegExp('(?<![0-9A-Z])' + R + '(?:を|が|も)')); if (!o) return [];
    const W3 = {}; for (let y = 12; y >= 0; y--) { const x = vs(r(o[1]), y); if (x) (W3[word(x.v)] = W3[word(x.v)] || []).push(X.RANK[y]); }
    return [`相手が${o[1]}を1枚持っている時の勝ち負けは、相手のもう1枚で決まる（あなたの役は ${X.name(me, 1)}）：${Object.keys(W3).map(k => `もう1枚が ${W3[k].join('・')} なら${k}`).join('。')}。`];
  }
  // 「ポットが100、相手が50賭けた」のような計算
  function money(q, scene) {
    const s = (q + '\n' + (scene || '')).replace(/[０-９]/g, c => String.fromCharCode(c.charCodeAt(0) - 65248)).replace(/,/g, ''), P = +(s.match(/ポット(?:が|は|に)?\s*(\d+)/) || [])[1], B = +(s.match(/相手が?[^\d\n。]{0,8}(\d+)\s*(?:を|点|チップ|円)?\s*(?:賭|ベット|打)/) || [])[1]; if (!P || !B) return [];
    return [`ポット${P}に、相手が${B}を賭けた時：コールに必要な勝率は ${B}÷（${P}＋${B}＋${B}）＝約${Math.round(B / (P + 2 * B) * 100)}%。レイズの最小は合計${2 * B}。${HE ? 'レイズの上限はない。' : `レイズの上限は合計${P + 3 * B}（コールの${B}＋コールした後のポット${P + 2 * B}）。`}`];
  }
  const say = ['降りる', '手による', '参加'], SEAT = { UTG: /UTG|前の席|早い席/, CO: /CO|HJ|後ろの席/, BTN: /BTN|ボタン|ディーラー/, BB: /BB|ブラインド/ };
  function range(q, scene) { // 参加の目安。席の話なら、その席の分だけ
    const hit = s => Object.keys(SEAT).filter(k => SEAT[k].test(s)), at = hit(q)[0] ? hit(q) : hit(String(scene || '').match(/席は?[：:]?\s*([A-Z]+)/)?.[1] || ''), L = [];
    W.SCN.forEach((s, k) => { const C = !HE && W.share(W.count, k); s.s.forEach((x, i) => { if (at.length && !at.includes(x[1])) return;
      L.push(`${x[0]}（${x[1]}）で、${s.n}時の参加の目安：` + (HE ? W.LINES.map(l => { const w = W.kick(l, s.lim[i]); return l[0] + 'は' + (w === '全部' ? '全部参加' : w ? (/^[so]$/.test(l[1]) ? 'もう1枚が' : '') + w + (/だけ$/.test(w) ? '参加' : 'なら参加') : '全部降りる'); }).join('、')
        : [['AA', 'AAのペア'], [3, '良い点3つ以上'], [2, '良い点2つ'], [1, '良い点1つ'], [0, '良い点なし'], ['x', '77以下のペアや同じ数字3枚以上']].map(([c, n]) => n + 'は' + say[W.word(C[c][i])]).join('、')) + '。'); }); });
    return L.join('\n').replace(/た後時/g, 'た後').replace(/ない時の/g, 'ない時の') + (HE ? '' : `\n良い点は次の4つ：${W.GOOD.map((g, i) => `${i + 1}つ目「${g[0]}」`).join('、')}。`);
  }
  const words = (q, D) => (D || []).filter(w => w[0].split(/[（）／・、]/).some(t => t.length > 1 && q.includes(t))).slice(0, 6).map(w => `${w[0]}：${w[1]}`);
  // 参加の目安は長いので、参加の話の時だけ渡す
  function facts(scene, q, D) { const c = read(scene), L = c && c.b.length ? [...versus(c, q), ...table(c.h, c.b)] : []; if (c ? !c.b.length : /参加|降り|手札|ハンド|席|ポジション|ボタン|UTG|HJ|CO|BTN|最初/.test(q)) L.push(range(q, scene)); return [...money(q, scene), ...L, ...words(q, D)].join('\n'); }
  const ERR = { fast: '続けて聞きすぎです。1分ほど待ってから、もう一度送ってください。', many: '今日の質問は、1人100問までです。朝9時に、また使えます。', limit: '今日の無料分を、みんなで使い切りました。朝9時に、また使えます。', busy: '今、AIにつながりません。少し待ってから、もう一度送ってください。', empty: 'AIの返事が空でした。言い方を変えて、もう一度送ってください。' };
  async function ask(b) { // b={q,scene,expl,hist,words} → {a} か {err:文}
    const body = JSON.stringify({ game: HE ? 'nlh' : 'plo', q: b.q, scene: b.scene, expl: b.expl, facts: facts(b.scene, b.q, b.words), hist: b.hist });
    try { const r = await (await fetch(b.url || BASE, { method: 'POST', headers: b.head, body, signal: AbortSignal.timeout(25000) })).json(); return r.a ? r : { err: ERR[r.err] || ERR.busy }; } catch (e) { return { err: ERR.busy }; }
  }
  const ready = async () => { try { return (await fetch(BASE, { signal: AbortSignal.timeout(4000) })).ok; } catch (e) { return false; } };
  return { ask, ready, facts, read };
})();
if (typeof module !== 'undefined') module.exports = ASKAI;
