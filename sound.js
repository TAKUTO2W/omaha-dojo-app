// 音: 効果音・声・BGM。音のファイルは使わず、その場で音を作る（圏外でも鳴る。曲もこのアプリ用のもの）
const SOUND = (() => {
  // ctx の上に音の道具一式を作る。out=出口
  function kit(ctx, out) {
    const len = ctx.sampleRate, nb = ctx.createBuffer(1, len, ctx.sampleRate), nd = nb.getChannelData(0); for (let i = 0; i < len; i++) nd[i] = Math.random() * 2 - 1;
    const env = (t, a, peak, d, to = out) => { const g = ctx.createGain(); g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); g.connect(to); return g; };
    const noise = (t, a, peak, d, type, f0, f1, q = .8, to = out) => { // さらさらした音
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(); s.buffer = nb; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
      s.connect(f); f.connect(env(t, a, peak, d, to)); s.start(t, Math.random() * .6); s.stop(t + a + d + .02);
    };
    const tone = (t, type, f0, f1, a, peak, d, to = out) => { const o = ctx.createOscillator(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d); o.connect(env(t, a, peak, d, to)); o.start(t); o.stop(t + a + d + .02); };
    const S = {
      card: t => noise(t, .02, .38, .09, 'bandpass', 4200 + Math.random() * 800, 1300, .7), // シュッ
      flip: t => { noise(t, .03, .32, .1, 'bandpass', 1500, 5200, .9); noise(t + .13, .003, .6, .045, 'lowpass', 2600, 700); tone(t + .13, 'sine', 170, 90, .003, .28, .06); }, // ペラッ
      knock: t => [0, .17].forEach((d, i) => { tone(t + d, 'sine', 210, 95, .002, .9 - i * .15, .09); noise(t + d, .001, .5, .035, 'lowpass', 1500, 400); }), // トントン
      chip: (t, n = 4) => { for (let i = 0; i < n; i++) { const u = t + i * .05 + Math.random() * .018, f = 3300 + Math.random() * 900; tone(u, 'sine', f, f * .985, .001, .2, .05); tone(u, 'sine', f * 1.51, f * 1.5, .001, .1, .035); noise(u, .001, .16, .02, 'highpass', 4500, 6000); } }, // チャリチャリ
      fold: t => noise(t, .05, .32, .16, 'bandpass', 2400, 600, .7),
      ding: (t, n = 1) => [76, 79, 84, 88, 91].slice(0, Math.min(5, 2 + n)).forEach((m, i) => { const f = 440 * 2 ** ((m - 69) / 12); tone(t + i * .075, 'triangle', f, f, .004, .28, .42); tone(t + i * .075, 'sine', f * 2, f * 2, .004, .07, .25); }),
      win: t => [60, 64, 67, 72, 76, 79, 84].forEach((m, i) => { const f = 440 * 2 ** ((m - 69) / 12), u = t + (i < 4 ? i * .11 : .44); tone(u, 'triangle', f, f, .006, .22, i < 3 ? .3 : 1.2); })
    };
    // BGM 3曲。どれも8小節の和音を回し、メロディーは毎回少しずつ変わる。bar(t, n)=n小節目を t から鳴らす
    const hz = m => 440 * 2 ** ((m - 69) / 12), low = f => { const w = ctx.createBiquadFilter(); w.type = 'lowpass'; w.frequency.value = f; w.connect(out); return w; }, warm = low(2100), soft = low(1300);
    const key = (u, m, v, d, to = warm) => { tone(u, 'sine', hz(m), hz(m), .012, v, d, to); tone(u, 'triangle', hz(m), hz(m), .012, v * .35, d * .6, to); }, bass = (u, m, v, d, to = warm) => tone(u, 'triangle', hz(m), hz(m), .012, v, d, to);
    const mel = (t, B, sc, at, p, f) => { for (const b of at) if (Math.random() < p) f(t + b * B, sc[Math.random() * sc.length | 0]); };
    const A = [[38, [53, 57, 60, 64]], [43, [53, 57, 59, 64]], [36, [52, 55, 59, 62]], [45, [55, 58, 61, 65]], [41, [52, 57, 60, 64]], [40, [50, 55, 59, 62]], [38, [53, 57, 60, 64]], [43, [53, 56, 59, 63]]];
    const Z = [[41, [57, 60, 64, 67]], [41, [57, 60, 64, 67]], [43, [57, 59, 65, 69]], [43, [57, 59, 65, 69]], [43, [58, 62, 65, 69]], [36, [58, 62, 64, 69]], [41, [57, 60, 64, 67]], [42, [58, 60, 64, 66]]];
    const Q = [[45, [55, 59, 60, 64]], [45, [55, 59, 60, 64]], [41, [57, 60, 64, 67]], [41, [57, 60, 64, 67]], [38, [53, 57, 60, 64]], [38, [53, 57, 60, 64]], [40, [55, 59, 62, 66]], [40, [56, 59, 62, 67]]];
    const TUNE = [
      { b: 60 / 82, bar(t, n) { // ラウンジ: 歩くベースと、やわらかいピアノ
        const B = this.b, [root, ch] = A[n % 8], next = A[(n + 1) % 8][0];
        for (const [b, v] of n % 2 ? [[0, .1], [2.66, .07]] : [[0, .1], [1.66, .07]]) ch.forEach((m, i) => key(t + b * B + i * .012, m, v, 1.5));
        [root, root + 7, root + 12, next + (next > root ? -1 : 1)].forEach((m, i) => bass(t + i * B, m, .26, .5));
        for (let i = 0; i < 4; i++) { noise(t + i * B, .004, i % 2 ? .05 : .025, i % 2 ? .13 : .07, 'highpass', 6500, 8000); if (i % 2) noise(t + (i + .66) * B, .003, .02, .04, 'highpass', 7500, 8500); }
        mel(t, B, ch.map(m => m + 12).concat(ch[1] + 24), [0, .66, 1, 1.66, 2, 2.66, 3, 3.66], .28, (u, m) => key(u, m, .075, .7));
      } },
      { b: 60 / 126, bar(t, n) { // ボサノバ: はじくギターと、シャカシャカ
        const B = this.b, [root, ch] = Z[n % 8], pl = (u, m, v) => { tone(u, 'triangle', hz(m), hz(m), .004, v, .38, warm); tone(u, 'sine', hz(m) * 2, hz(m) * 2, .003, v * .3, .14, warm); };
        for (const b of n % 2 ? [.5, 1.5, 3] : [0, 1, 2.5, 3.5]) ch.forEach((m, i) => pl(t + b * B + i * .006, m, .105));
        [[0, root], [1.5, root + 7], [2, root + 7], [3.5, root]].forEach(([b, m]) => bass(t + b * B, m, b % 2 ? .17 : .25, .42));
        for (let i = 0; i < 8; i++) noise(t + i * B / 2, .012, i % 2 ? .02 : .034, .045, 'highpass', 6000, 7500);
        for (const b of n % 2 ? [1, 2.5] : [0, 1.5, 3]) tone(t + b * B, 'sine', 1650, 1500, .001, .055, .03);
        if (n % 8 > 1) mel(t, B, ch.map(m => m + 12), [0, .5, 1.5, 2, 3, 3.5], .3, (u, m) => { tone(u, 'sine', hz(m), hz(m), .05, .085, .75, warm); });
      } },
      { b: 60 / 70, bar(t, n) { // ローファイ: ゆっくりした夜の雰囲気
        const B = this.b, [root, ch] = Q[n % 8];
        ch.forEach((m, i) => { key(t + i * .03, m, .1, 2.6, soft); tone(t + i * .03, 'sine', hz(m) * 1.004, hz(m) * 1.004, .03, .045, 2.4, soft); }); if (n % 2) ch.slice(1).forEach((m, i) => key(t + 2.5 * B + i * .02, m, .06, 1.2, soft));
        [[0, root], [2.5, root], [3.5, root + 7]].forEach(([b, m]) => bass(t + b * B, m, .27, .75, soft));
        for (const b of [0, 2.5]) tone(t + b * B, 'sine', 115, 46, .003, .42, .17); for (const b of [1, 3]) { noise(t + b * B, .003, .11, .13, 'bandpass', 1900, 1300, .6); tone(t + b * B, 'sine', 190, 150, .002, .08, .07); }
        for (let i = 0; i < 4; i++) for (const o of [0, .6]) noise(t + (i + o) * B, .003, o ? .016 : .028, .04, 'highpass', 7000, 8200);
        for (let i = 0; i < 5; i++) noise(t + Math.random() * 4 * B, .001, .012, .008, 'highpass', 3000, 3500);
        mel(t, B, ch.map(m => m + 12), [.6, 1, 1.6, 2, 3, 3.6], .24, (u, m) => key(u, m, .08, 1.1, soft));
      } }];
    return { S, TUNE };
  }

  let C, lim, fx, mus, FX, MU, tm = 0, at = 0, n = 0, voice = null; const on = { bgm: false, se: true, vo: true, tune: 0, vk: 0, vol: 1 }, VOL = [.25, .5, .85]; // tune=曲 vk=声の種類 vol=効果音の大きさ（小・中・大）
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext), TTS = typeof window !== 'undefined' && window.speechSynthesis;
  function open() { // ブラウザーの決まりで、最初に画面を押すまで音は出せない
    if (!AC) return; if (!C) {
      C = new AC(); lim = C.createDynamicsCompressor(); lim.connect(C.destination);
      fx = C.createGain(); fx.gain.value = VOL[on.vol]; fx.connect(lim); mus = C.createGain(); mus.gain.value = 0; mus.connect(lim); FX = kit(C, fx); MU = kit(C, mus);
    }
    if (C.state !== 'running' && !document.hidden) C.resume().catch(() => { }); if (on.bgm) start();
  }
  function start() { if (tm || !C) return; at = Math.max(at, C.currentTime + .1); mus.gain.setTargetAtTime(.5, C.currentTime, .5); const go = () => { if (at < C.currentTime) at = C.currentTime + .1; const T = MU.TUNE[on.tune]; while (at < C.currentTime + 1.5) { T.bar(at, n++); at += T.b * 4; } }; go(); tm = setInterval(go, 400); }
  function stop() { clearInterval(tm); tm = 0; if (C) mus.gain.setTargetAtTime(0, C.currentTime, .15); }
  function set(o) { const old = on.tune; Object.assign(on, o); if (C) fx.gain.value = VOL[on.vol]; if (C && on.tune !== old && tm) { // 前の曲の残りを切って、新しい曲を頭から
      stop(); const m = mus; m.gain.cancelScheduledValues(C.currentTime); m.gain.setTargetAtTime(0, C.currentTime, .06); setTimeout(() => m.disconnect(), 500); mus = C.createGain(); mus.gain.value = 0; mus.connect(lim); MU = kit(C, mus); at = n = 0; } if (on.bgm) open(); else stop(); if (!on.vo && TTS) TTS.cancel(); }
  // delay=何秒後に鳴らすか
  function play(k, delay = 0, a) { if (on.se && C && C.state === 'running') FX.S[k](C.currentTime + .01 + delay, a); }
  // 声は3種類。端末に入っている日本語の声から合うものを選び、無ければ高さと速さで変える（ネットに送る声は使わない）
  const KINDS = [[/haruka|kyoko|sayaka|nanami|female/i, 1, 1.15], [/ichiro|otoya|hattori|keita|male/i, .62, 1.05], [/ayumi|o-ren|mizuki|aoi|female/i, 1.5, 1.4], [/sayaka|o-ren|kyoko|haruka|female/i, .82, .88]];
  const SWEET = { 'フォールド': 'フォールド、しちゃう', 'コール': 'コール、してあげる', 'ベット': 'ねえ、ベット', 'レイズ': 'もっと、レイズ', 'オールイン': 'ぜんぶ、あげる。オールイン' }; // 色っぽい声だけ、言い方も変える
  function pick() { const v = TTS.getVoices().filter(v => /^ja/i.test(v.lang) && v.localService), [re] = KINDS[on.vk]; let hit; for (const k of re.source.split('|')) if (hit = v.find(x => x.name.toLowerCase().includes(k) && !(on.vk === 1 && /female/i.test(x.name)))) break; /* 書いた順に探す */ voice = hit || v[0] || null; return voice && { v: voice, own: on.vk === 1 && !!hit }; }
  function say(t, who = 0) {
    const p = on.vo && TTS && C && !document.hidden && pick(); if (!p) return; if (on.vk === 3) { if (t === 'フォールド' && TTS.speaking) return; t = SWEET[t] || t; } /* ゆっくり話すので、ほかの人の声を「降りる」で切らない */ TTS.cancel(); const [, hi, sp] = KINDS[on.vk];
    const u = new SpeechSynthesisUtterance(t); u.voice = p.v; u.lang = p.v.lang; u.rate = sp; u.pitch = (p.own ? .95 : hi) + [0, -.08, .1, -.12, .05, -.04, .08, .13][who % 8]; u.volume = .9; TTS.speak(u);
  }
  if (typeof document !== 'undefined') {
    for (const e of ['pointerdown', 'keydown', 'touchend']) addEventListener(e, open, { passive: true });
    document.addEventListener('visibilitychange', () => { if (!C) return; if (document.hidden) { C.suspend(); TTS?.cancel(); } else C.resume().catch(() => { }); }); // 画面を閉じたら止める
  }
  return { kit, set, play, say, on, state: () => ({ ctx: C?.state, bgm: !!tm, bars: n, voice: voice?.name, tts: !!TTS }) };
})();
if (typeof module !== 'undefined') module.exports = SOUND;
