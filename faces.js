// 相手7人の顔の絵（このアプリ用に描いたもの）。mood: ''=ふつう win=勝った sad=チップ切れ out=降りた
const FACES = (() => {
  const INK = '#2a1712', p = (d, f, x = '') => `<path d="${d}" fill="${f}" ${x}/>`, line = (d, w = 1.8, c = INK) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const body = c => p('M7 50C8 40 15 37 24 37S40 40 41 50Z', c), head = (s, w = 11.5) => p('M20 32h8v7q-4 3-8 0Z', s, 'filter="brightness(.88)"') + `<ellipse cx="24" cy="24" rx="${w}" ry="13" fill="${s}"/>`;
  const eyes = (m, y = 24, big = 1) => m === 'win' ? line(`M16.5 ${y + 1}q2.5-3.4 5 0M26.500 ${y + 1}q2.5-3.4 5 0`) : m === 'out' ? line(`M16.500 ${y}h5M26.500 ${y}h5`) : `<ellipse cx="19" cy="${y}" rx="${1.6 * big}" ry="${2 * big}" fill="${INK}"/><ellipse cx="29" cy="${y}" rx="${1.6 * big}" ry="${2 * big}" fill="${INK}"/><circle cx="19.600" cy="${y - .7}" r=".6" fill="#fff"/><circle cx="29.600" cy="${y - .7}" r=".6" fill="#fff"/>`;
  const mouth = (m, k) => m === 'win' ? p('M19 29.500h10q-1 5-5 5t-5-5Z', '#a3252f') : m === 'sad' ? line('M20.500 32.500q3.500-3 7 0') : m === 'out' ? line('M21.500 31.500h5') : k;
  const tear = m => m === 'sad' ? p('M31.500 27q2.200 3.400 0 4.400q-2.200-1 0-4.400Z', '#7cc6ff') : '', blush = c => `<ellipse cx="15.800" cy="28.500" rx="2.300" ry="1.300" fill="${c}" opacity=".6"/><ellipse cx="32.200" cy="28.500" rx="2.300" ry="1.300" fill="${c}" opacity=".6"/>`;
  const F = {
    // 堅い: きっちり分けた黒髪とめがね、ネクタイ
    'ケン': ['#9db7e8', m => body('#22335c') + p('M20 38l4 4 4-4-4 12Z', '#fff') + p('M23 41h2l1.200 8h-4.400Z', '#c5202f') + head('#f3cfae') + p('M12 23C10 10 20 7 27 8c8 0 11 7 9 15-1-5-3-8-6-9-6 2-12 1-15 3-2 1-3 3-3 6Z', '#1c1a22') + eyes(m) + line('M14.500 24a4.500 4.500 0 1 0 9 0a4.500 4.500 0 1 0-9 0M24.500 24a4.500 4.500 0 1 0 9 0a4.500 4.500 0 1 0-9 0', 1.5, '#39404f') + mouth(m, line('M21 32h6')) + tear(m)],
    // よく参加: 長い茶髪で、いつも楽しそう
    'ミナ': ['#ffc4d6', m => p('M11 22C9 7 39 7 37 22l3 20q-8 4-11-2H19q-3 6-11 2Z', '#8a4b2a') + body('#e2557f') + head('#ffdcc2') + p('M12.500 24C12 12 19 9 25 10c8 0 11 6 10.500 14-3-2-5-6-6-9-4 5-10 6-17 9Z', '#a35a33') + p('M33 13l5-3v6Zm0 0l-5-3v6Z', '#ffd23c') + eyes(m, 24, 1.15) + blush('#ff8fa3') + mouth(m, p('M20.500 30h7q-1 3.500-3.500 3.500t-3.500-3.500Z', '#b8323f')) + tear(m)],
    // 強気: 逆立った赤い髪と太いまゆ、はちまき
    'ゴウ': ['#ffb27a', m => body('#2b2b33') + head('#e9b48c', 12) + p('M11 20L9 10l6 3 1-8 6 5 4-7 3 7 7-4-1 8 5 0-4 8Z', '#c8281e') + p('M11.500 17.500h25v4h-25Z', '#fff') + `<circle cx="24" cy="19.500" r="1.600" fill="#c5202f"/>` + (m === 'win' || m === 'sad' ? '' : line('M15 21.800l6 1.800M33 21.800l-6 1.800', 2.4)) + eyes(m, 26) + mouth(m, line('M20 32.500q5 1.500 8-1.500', 2)) + tear(m)],
    // バランス: 落ち着いた紺のボブ
    'サチ': ['#a9dcc0', m => p('M10.500 24C8 6 40 6 37.500 24l.500 9q-4 2-7 0H17q-3 2-7 0Z', '#26314f') + body('#1f7a5a') + head('#f8d5b8') + p('M12.500 23C12 11 18 9.500 24 9.500S36 11 35.500 23q-3-1-4-6-6 2.500-15 0-1 5-4 6Z', '#33426b') + eyes(m) + blush('#f4a48c') + mouth(m, line('M20.500 31q3.500 2.400 7 0')) + tear(m) + `<circle cx="12.200" cy="29" r="1.300" fill="#ffd23c"/><circle cx="35.800" cy="29" r="1.300" fill="#ffd23c"/>`],
    // 勝負好き: 金髪にサングラス、にやり
    'リク': ['#cdb4f0', m => body('#5b2a86') + p('M17 38l7 6 7-6-2 12H19Z', '#f1e8ff') + head('#eec39d') + p('M11.500 22C9 8 22 5 30 8c8 1 9 8 6.500 14-1-3-2-5-4-6-5 1-9-1-12-3-1 4-5 5-9 9Z', '#f0bd3c') + (m === 'sad' ? eyes(m) : p('M13.500 21.500h9.500v2.500q-1 4-4.500 4t-5-4ZM25 21.500h9.500v2.500q-1.500 4-5 4t-4.500-4Z', '#1c1a22') + line('M22.500 22.300h3M15.500 23.200l3-.4M27 23.200l3-.4', 1.2, '#8d93a8')) + mouth(m, line('M20 31.500q5 2.500 8.500-1.500', 2)) + tear(m)],
    // 慎重で強気: 白髪とひげの、帽子のベテラン
    'ハル': ['#a8d5dc', m => body('#4a3b2c') + head('#e6bd97', 12) + p('M12 25q-1 12 12 13.500Q37 37 36 25q-2 5-6 4.500-6-2-12 0-4 .500-6-4.500Z', '#e9e9ee') + p('M12 20q12-5 24 0l-.500 3q-11.500-4-23 0Z', '#e9e9ee') + p('M7 18.500q17-6 34 0-1 3-5 2-12-3.500-24 0-4 1-5-2Z', '#3a2a20') + p('M13 17.500Q13 6 24 7.500 35 6 35 17.500q-11-3-22 0Z', '#5a4230') + p('M13 15.500q11-3 22 0v2.200q-11-3-22 0Z', '#c5202f') + eyes(m, 25) + (m === 'win' ? mouth(m) : line('M21 32.800q3-1.200 6 0', 1.8)) + tear(m)],
    // 広く参加: おだんご頭で元気
    'ユイ': ['#ffe08a', m => `<circle cx="12" cy="10.500" r="6" fill="#d9682b"/><circle cx="36" cy="10.500" r="6" fill="#d9682b"/>` + body('#2f8fd0') + head('#ffdfc4') + p('M12 24C10.500 11 18 8.500 24 8.500S37.500 11 36 24q-2-3-2.500-7-3 1.500-5-1-2 3-5 1-3 3-6 1-2 3-5.500 6Z', '#e9793a') + eyes(m, 24.5, 1.2) + blush('#ff9a7a') + mouth(m, p('M20 29.800h8q-.500 4.500-4 4.500t-4-4.500Z', '#b8323f') + p('M21.500 29.800h5v1.500h-5Z', '#fff')) + tear(m)]
  };
  const has = n => !!F[n];
  function face(n, m = '', label = '') { const f = F[n]; return f ? `<svg class="face" viewBox="0 0 48 48" ${label ? `role="img" aria-label="${label}"` : 'aria-hidden="true"'}><g clip-path="circle(24px at 24px 24px)"><rect width="48" height="48" fill="${f[0]}"/>${f[1](m)}</g><circle cx="24" cy="24" r="23" fill="none" stroke="#fff" stroke-width="2"/></svg>` : ''; }
  return { face, has, names: Object.keys(F) };
})();
if (typeof module !== 'undefined') module.exports = FACES;
