// みんなで対戦（通信と部屋の画面）。カードを配るのも進めるのもサーバー（server/）で、ここは届いた場面を渡すだけ
// h: { $, GAME, onState(m), onEnd(), paint(), stop(), resume() }
const ONLINE = h => {
  const { $ } = h, local = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) || location.protocol === 'file:', get = k => { try { return localStorage.getItem(k); } catch (e) { return null; } }, put = (k, v) => { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); return true; } catch (e) { return false; } };
  const SERVER = (local && get('dojo-server')) || 'https://omaha-dojo.takuto-fp-86f.workers.dev', APP = location.protocol === 'https:' ? location.origin + location.pathname : 'https://takuto2w.github.io/omaha-dojo-app/';
  const safe = s => String(s ?? '').replace(/[<>&"'`]/g, ''), esc = s => String(s).replace(/[<>&"]/g, c => '&#' + c.charCodeAt(0) + ';'), N = { m: null, code: '', down: false, on: !!SERVER, end: 0 };
  let me = null, ws = null, tries = 0, rt = 0, ping = 0, pongAt = 0, view = '', msg = '', want = '', lock = null; // view: ''=閉じている entry=入口 lobby=待合室 sheet=対戦中の部屋の窓
  try { me = JSON.parse(get('dojo-me')); } catch (e) { } if (!/^[0-9a-f]{32}$/.test(me?.id)) me = { id: [...crypto.getRandomValues(new Uint8Array(16))].map(x => x.toString(16).padStart(2, '0')).join(''), name: '' };
  const keep = () => put('dojo-me', JSON.stringify(me)), room = c => put('dojo-room', c ? JSON.stringify({ code: c, at: Date.now() }) : null);
  const WHY = { none: 'その番号の部屋は、見つかりませんでした。番号を確かめてください。', full: 'その部屋は満員です。', end: 'だれもいない時間が続いたので、部屋を閉じました。', moved: '別の画面で同じ部屋を開いたので、こちらは止めました。', net: 'つながりませんでした。電波を確かめて、もう一度押してください。', busy: '今は部屋を作れません。少し待って、もう一度押してください。' };
  const send = o => { if (ws?.readyState === 1) ws.send(JSON.stringify(o)); };

  function connect() {
    clearTimeout(rt); const s = ws = new WebSocket(SERVER.replace(/^http/, 'ws') + '/ws/' + N.code), mine = () => ws === s; let got = false; const slow = setTimeout(() => { if (mine() && !got) s.close(); }, 9000);
    s.onopen = () => mine() && s.send(JSON.stringify({ t: 'hi', id: me.id, name: me.name }));
    s.onmessage = e => { if (!mine()) return; pongAt = Date.now(); if (e.data === 'pong') return; let m; try { m = JSON.parse(e.data); } catch (x) { return; } if (m.t === 'err') return fail(m.e); got = true; tries = 0; clearTimeout(slow); state(m); };
    s.onclose = e => { clearTimeout(slow); if (!mine()) return; ws = null; if (e.code === 4001) return fail('moved'); if (e.code === 4003 || e.code === 4004) return N.code && fail('none'); again(); };
    clearInterval(ping); pongAt = Date.now(); ping = setInterval(() => { if (ws?.readyState !== 1) return; if (Date.now() - pongAt > 32e3) { const o = ws; ws = null; o.close(); return again(); } ws.send('ping'); }, 12e3);
  }
  function again() { // 切れたら、自分でつなぎ直す。だめなら押してもらう
    if (!N.code) return; if (!N.m && tries > 1) return fail('net'); N.down = true; tries++; clearTimeout(rt); if (tries < 14) rt = setTimeout(connect, Math.min(8000, 400 * 2 ** (tries - 1))); else N.stuck = true; paint();
  }
  function retry() { if (!N.code || !N.down) return; if (N.stuck) { N.stuck = false; } tries = 1; if (ws) { const o = ws; ws = null; o.close(); } connect(); paint(); }
  function off() { clearTimeout(rt); clearInterval(ping); const s = ws; ws = null; try { s?.close(); } catch (e) { } const was = N.m?.ph === 'play' || N.live; N.m = null; N.code = ''; N.down = N.stuck = N.live = false; tries = 0; lock?.release?.().catch(() => { }); lock = null; document.body.classList.remove('net'); return was; }
  function fail(e) { const c = N.code; want = e === 'moved' ? c : ''; if (e !== 'moved') room(''); const was = off(); msg = WHY[e] || WHY.net; view = 'entry'; if (was) h.onEnd(); h.stop(); paint(); }
  function leave() { send({ t: 'bye' }); room(''); clean(); const was = off(); msg = ''; view = ''; paint(); if (was) h.onEnd(); else h.resume(); }
  const clean = () => { if (/^#r-/.test(location.hash)) history.replaceState(null, '', '#play'); };
  function state(m) {
    if (m.game !== h.GAME) { room(N.code); off(); if (put('dojo-game', m.game) && get('dojo-game') === m.game) return location.reload(); msg = 'このブラウザーでは、ゲームを切り替えられません。'; view = 'entry'; return paint(); } // 部屋のゲームに合わせる
    m.M.forEach(x => x.n = safe(x.n)); m.g?.P.forEach(p => p.name = safe(p.name)); m.g?.log.forEach(e => e.t = safe(e.t));
    msg = ''; N.down = N.stuck = false; N.m = m; N.end = Date.now() + m.left; me.name = m.name || me.name; keep(); room(N.code); clean(); document.body.classList.add('net');
    if (m.ph === 'play') { if (!N.live) { N.live = true; view = ''; navigator.wakeLock?.request('screen').then(l => lock = l, () => { }); } paint(); h.onState(m); } else { if (N.live) { N.live = false; h.onEnd(); } view = 'lobby'; h.stop(); paint(); }
  }

  async function make(n, lv) {
    if (!named()) return; busy('部屋を作っています…'); let c = '', e = 'net';
    try { const r = await fetch(SERVER + '/new', { method: 'POST', body: JSON.stringify({ game: h.GAME, n, lv }), signal: AbortSignal.timeout?.(9000) }), j = await r.json(); c = j.code || ''; e = j.err || e; } catch (x) { }
    if (!c) { msg = WHY[e] || WHY.net; return paint(); } join(c, 1);
  }
  function join(c, ok) { c = String(c || '').normalize('NFKC').replace(/\D/g, ''); if (!ok && !named()) return; if (!/^[1-9]\d{5}$/.test(c)) { msg = '部屋の番号は、6けたの数字です。'; want = c; return paint(); } off(); N.code = c; busy('部屋に入っています…'); connect(); }
  function named() { const v = $('rmn')?.value.trim(); if (v !== undefined) me.name = v; if (!me.name) { msg = '先に、名前を入れてください。'; paint(); $('rmn')?.focus(); return false; } keep(); return true; }
  function busy(t) { msg = t; view = 'entry'; paint(); $('rm').querySelectorAll('button:not(#rmx),input,select').forEach(b => b.disabled = true); }
  const link = () => APP + '#r-' + N.code, words = () => (h.GAME === 'nlh' ? 'ホールデム' : 'オマハ') + 'で一緒に遊びましょう。部屋の番号は ' + N.code + ' です。';
  async function copy(b) { let ok = true; try { await navigator.clipboard.writeText(link()); } catch (e) { ok = false; } b.textContent = ok ? 'コピーしました' : link(); }
  async function invite(b) { if (navigator.share) try { return await navigator.share({ title: '道場で対戦', text: words(), url: link() }); } catch (e) { if (e.name === 'AbortError') return; } copy(b); }

  const opts = (a, v) => a.map(([k, t]) => `<option value="${k}"${k === v ? ' selected' : ''}>${t}</option>`).join(''), LV = [[1, 'やさしい'], [2, 'ふつう'], [3, 'つよい']];
  function paint() { // 部屋の画面
    const b = $('vsb'), R = $('rm'), m = N.m; if (!N.on) { b.hidden = true; R.hidden = true; return; } b.hidden = false;
    b.innerHTML = N.code && m ? '部屋<small>' + N.code + '</small>' : 'みんなで<small>対戦する</small>'; document.body.classList.toggle('rmon', view === 'entry' || view === 'lobby'); R.className = view === 'sheet' ? 'sheet' : ''; R.hidden = !view; if (!view) { R.innerHTML = ''; R.dataset.k = ''; return h.paint(); }
    const k = JSON.stringify([view, msg, want, m && [m.M, m.n, m.lv, m.host, m.ph], N.down, N.stuck, N.code]); if (R.dataset.k === k) return; R.dataset.k = k; // 変わっていない時は描き直さない（文字を打っている途中で消えないように）
    const x = '<button id="rmx" aria-label="閉じる">×</button>', note = `<p id="rms" role="status">${esc(N.down && m ? 'つなぎ直しています…' : msg)}</p>`;
    if (view === 'entry') {
      const nm = $('rmn')?.value ?? me.name, cd = want || $('rmc')?.value || '';
      R.innerHTML = `<div class="hd"><h2>みんなで対戦</h2>${x}</div><p>携帯やパソコンから、何人かで同じ卓に入れます。空いた席にはコンピューターが座ります。</p>${note}
<div class="fl2"><label for="rmn">あなたの名前（8文字まで）</label><input id="rmn" maxlength="8" autocomplete="off" value="${esc(nm)}"></div>
<div class="two3"><form id="rmj"><h3>番号で入る</h3><p>作った人から、6けたの番号を聞いてください。</p><div class="row"><input id="rmc" inputmode="numeric" maxlength="7" autocomplete="off" aria-label="部屋の番号" placeholder="123456" value="${esc(cd)}"><button${cd ? ' class="main"' : ''}>入る</button></div></form>
<form id="rmk"><h3>部屋を作る</h3><p>${h.GAME === 'nlh' ? 'ホールデム' : 'オマハ'}の部屋を作ります。番号が出るので、友だちに送ってください。</p><div class="row"><label>席 <select id="rmp">${opts([2, 3, 4, 5, 6, 7, 8].map(i => [i, i + '人']), 6)}</select></label><label>コンピューター <select id="rml">${opts(LV, 3)}</select></label><button${cd ? '' : ' class="main"'}>部屋を作る</button></div></form></div>`;
      $('rmj').onsubmit = e => { e.preventDefault(); want = ''; msg = ''; join($('rmc').value); }; $('rmk').onsubmit = e => { e.preventDefault(); msg = ''; make(+$('rmp').value, +$('rml').value); };
    } else {
      const play = view === 'sheet', hu = m.M.length, host = m.M.find(p => p.host), list = m.M.map(p => `<li><b>${p.n}</b>${p.me ? '（あなた）' : ''}<small>${!p.on ? '通信が切れています' : p.off ? '席をはずしています' : p.host ? '部屋を作った人' : '参加中'}</small></li>`).join('') + (m.n > hu ? `<li class="cp"><b>コンピューター ${m.n - hu}人</b><small>${LV[m.lv - 1][1]}</small></li>` : '');
      R.innerHTML = `<div class="hd"><h2>部屋 <span class="cdn">${N.code}</span></h2>${play ? x : ''}</div>${note}<p>${play ? '途中から入った人は、次の手からコンピューターの席に座ります。' : m.ph === 'wait' ? '今の手が終わったら、席に座ります。少し待ってください。' : 'この番号かリンクを友だちに送ると、同じ卓に入れます。始めたあとからでも入れます。'}</p><div class="row"><button id="rmi" class="${play || hu > 1 ? '' : 'main'}">友だちを招待</button><button id="rmu">リンクをコピー</button></div><ul class="ppl">${list}</ul>
${m.host && !play && m.ph === 'lobby' ? `<div class="row"><label>席 <select id="rmp">${opts([2, 3, 4, 5, 6, 7, 8].filter(i => i >= hu).map(i => [i, i + '人']), m.n)}</select></label><label>コンピューター <select id="rml">${opts(LV, m.lv)}</select></label></div><button id="rmg" class="${hu > 1 ? 'main' : ''} big1">${hu > 1 ? hu + '人で始める' : '1人で始める'}</button>` : m.ph === 'lobby' && !play ? `<p><b>${host?.n || ''}</b>さんが始めるのを待っています。</p>` : ''}<p class="note">考える時間は1回60秒です。過ぎると、自動でチェックかフォールドになります。</p><div class="row"><button id="rmq">部屋を出る</button></div>`;
      $('rmi').onclick = e => invite(e.target); $('rmu').onclick = e => copy(e.target); $('rmq').onclick = leave; if ($('rmg')) $('rmg').onclick = () => send({ t: 'start' }); if ($('rmp')) $('rmp').onchange = $('rml').onchange = () => send({ t: 'set', n: +$('rmp').value, lv: +$('rml').value });
    }
    if ($('rmx')) $('rmx').onclick = shut;
  }
  function shut() { if (view === 'entry' && N.code) off(); const solo = view === 'entry'; view = ''; msg = want = ''; clean(); paint(); if (solo) h.resume(); }
  function open() { if (view === 'sheet') return shut(); if (N.live) view = 'sheet'; else { h.stop(); view = N.m ? 'lobby' : 'entry'; msg = ''; } paint(); if (view === 'entry' && !me.name) $('rmn').focus({ preventScroll: true }); }
  function hash() { const c = location.hash.match(/^#r-(\d{6})$/)?.[1]; if (!c || !N.on || !N.ready || c === N.code) return; if (N.code) { send({ t: 'bye' }); if (off()) h.onEnd(); } h.stop(); want = c; msg = ''; view = 'entry'; if (me.name) join(c); else paint(); }
  function boot() { N.ready = true; paint(); if (!N.on) return; $('vsb').onclick = open; if (/^#r-\d{6}$/.test(location.hash)) return hash(); let r = null; try { r = JSON.parse(get('dojo-room')); } catch (e) { } if (r && me.name && Date.now() - r.at < 20 * 60e3) { h.stop(); join(r.code, 1); } }
  document.addEventListener('visibilitychange', () => { if (document.hidden || !N.code) return; if (N.down) retry(); else if (ws?.readyState === 1) { const s = ws, t = Date.now(); s.send('ping'); setTimeout(() => { if (ws === s && pongAt < t) { ws = null; s.close(); again(); } }, 3000); if (N.live) navigator.wakeLock?.request('screen').then(l => lock = l, () => { }); } }); addEventListener('online', () => N.down && retry());
  return Object.assign(N, { boot, hash, leave, send, retry, open, busyRoom: () => !!N.code || !!view });
};
