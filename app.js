import { FIREBASE_CONFIG } from './config.js';

const $ = (s, r = document) => r.querySelector(s);
document.head.insertAdjacentHTML('beforeend', '<style id="qv-css">.hs:has(.qv){height:100vh;overflow:hidden}.hs:has(.qv) .hmain{min-height:0;padding:16px clamp(16px,2.5vw,36px);gap:0}.qv{flex:1;min-height:0;display:flex;flex-direction:column;gap:14px}.qhead{display:flex;align-items:center;gap:20px;background:rgba(255,255,255,.07);border:1px solid rgba(255,255,255,.14);color:var(--ink);border-radius:10px;padding:14px 20px}.qv.big .qhead{flex:1;min-height:0;align-items:center;background:none;border:0;padding:0}.qv.big .qhead .tmr{align-self:flex-start}.qv.big .qhead .qq{flex:1;font-size:clamp(26px,min(3.8vw,6vh),60px);line-height:1.12;padding-right:104px}.qv.big>p.qq{font-size:clamp(18px,2vw,28px)!important;text-align:center;margin:0 0 2vh}.qhead .qq{flex:1;font-size:clamp(24px,3vw,46px)}.qhead .tmr{width:84px;height:84px;font-size:38px}.qimgwrap{flex:1;min-height:0;display:flex;justify-content:center;align-items:center}.qimgwrap img{max-height:100%;max-width:100%;object-fit:contain;border-radius:8px;box-shadow:0 6px 24px rgba(0,0,0,.5)}.qv .tiles{flex:none}.qv .tile{min-height:clamp(56px,9vh,96px);padding:10px 20px;font-size:clamp(20px,2.2vw,34px)}.qv>p.qq{flex:none}.ph:has(.opts){height:100vh;height:100dvh;min-height:0;overflow:hidden}.pq:has(.opts){min-height:0;padding:12px}.pq .opts{flex:1;min-height:0!important;grid-template-rows:1fr 1fr}.pq .opt{min-height:0;border-radius:6px}.pq .opt span{font-size:min(30vw,17vh);line-height:1}.ph:has(.opts) .pmeta{font-size:14px}</style>');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
document.head.insertAdjacentHTML('beforeend', '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.css"><style>.tile .katex span{font-size:inherit}.tile .katex{font-size:min(1.1em,calc((50vw - 100px) / 24));white-space:nowrap}.tile{min-width:0}.qq .katex{font-size:1.1em}.tile .tx{font-size:inherit}</style>');
const texAll = () => { if (!window.katex) return; document.querySelectorAll('.tx:not([data-ok])').forEach(e => { e.dataset.ok = 1; try { katex.render(e.dataset.t, e, { throwOnError: false }); } catch { } }); };
if (!window.katex) { const ks = document.createElement('script'); ks.src = 'https://cdn.jsdelivr.net/npm/katex@0.16.11/dist/katex.min.js'; ks.onload = texAll; document.head.appendChild(ks); }
new MutationObserver(texAll).observe(document.documentElement, { childList: true, subtree: true });
const tex = s => String(s ?? '').split(/(\$[^$]+\$)/).map(p => /^\$[^$]+\$$/.test(p) ? `<span class="tx" data-t="${esc(p.slice(1, -1))}">${esc(p)}</span>` : esc(p)).join('');
const plain = s => /\$/.test(s || '') ? null : s;
const qs = new URLSearchParams(location.search);
const LOCAL = qs.has('local');
const app = $('#app');
let toastT;
function toast(m) { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('on'), 2800); }

const TIERS = [{ n: 'Not accepted', p: 0, c: '#64748b' }, { n: 'Surface', p: 200, c: '#9be7ff' }, { n: 'Sunlight', p: 400, c: '#38bdf8' }, { n: 'Twilight', p: 600, c: '#818cf8' }, { n: 'Midnight', p: 800, c: '#c084fc' }, { n: 'One in a krillion', p: 1000, c: '#ffd166' }];
const COLORS = [['#e21b3c', '▲'], ['#1368ce', '◆'], ['#d89e00', '●'], ['#26890c', '■']];
const TYPES = { mc: 'Kahoot (multiple choice)', krill: 'Krillion (rarest answer wins)', type: 'Type the answer (old)' };
const DEF_TIME = { mc: 20, type: 30, krill: 30 };

/* ---------- answer matching ---------- */
const norm = s => String(s ?? '').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '').replace(/ou/g, 'o').replace(/oo/g, 'o').replace(/uu/g, 'u').replace(/(.)(station|eki|駅|prefecture)$/, '$1');
function lev(a, b) { const d = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let p = d[0]; d[0] = i; for (let j = 1; j <= b.length; j++) { const t = d[j]; d[j] = Math.min(d[j] + 1, d[j - 1] + 1, p + (a[i - 1] === b[j - 1] ? 0 : 1)); p = t; } } return d[b.length]; }
const lines = t => String(t || '').split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'));
const parseKrill = t => lines(t).map(l => { const p = l.split('|').map(s => s.trim()); const names = [p[0], ...(p[2] || '').split(',')].map(s => s.trim()).filter(Boolean); const no = /^x$/i.test(p[1] || ''); return { name: p[0], tier: no ? 0 : Math.min(5, Math.max(1, parseInt(p[1]) || 1)), msg: no ? (p[3] || 'Not this one!') : '', keys: names.map(norm).filter(Boolean) }; });
const parseType = t => lines(t).map(l => ({ name: l, tier: 1, keys: [norm(l)] }));
function matchX(typed, list) {
  const k = norm(typed); if (!k) return null;
  for (const a of list) if (a.keys.includes(k)) return { a, exact: true };
  const f = match(typed, list); return f ? { a: f, exact: false } : null;
}
function match(typed, list) {
  const k = norm(typed); if (!k) return null;
  for (const a of list) if (a.keys.includes(k)) return a;
  let best = null, bd = 9;
  for (const a of list) for (const x of a.keys) { const tol = x.length >= 9 ? 2 : x.length >= 5 ? 1 : 0; if (!tol) continue; const d = lev(k, x); if (d <= tol && d < bd) { bd = d; best = a; } }
  return best;
}
const speedPts = (ms, lim) => Math.round(1000 - 500 * Math.min(1, Math.max(0, ms) / (lim * 1000)));

/* ---------- realtime layer ---------- */
async function fbNet(cfg) {
  const V = '10.12.2';
  const { initializeApp } = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`);
  const d = await import(`https://www.gstatic.com/firebasejs/${V}/firebase-database.js`);
  const db = d.getDatabase(initializeApp(cfg));
  const r = p => d.ref(db, p);
  return {
    set: (p, v) => d.set(r(p), v), update: (p, v) => d.update(r(p), v), remove: p => d.remove(r(p)),
    get: async p => (await d.get(r(p))).val(), on: (p, cb) => d.onValue(r(p), s => cb(s.val()))
  };
}
function localNet() { // demo mode: works between tabs of one browser, for testing without Firebase
  const K = 'jcaq-localdb', bc = new BroadcastChannel('jcaq'), subs = new Set();
  const load = () => { try { return JSON.parse(localStorage.getItem(K)) || {}; } catch { return {}; } };
  const at = (t, p) => p.split('/').filter(Boolean).reduce((o, k) => (o == null ? undefined : o[k]), t);
  const put = (t, p, v) => { const ks = p.split('/').filter(Boolean); let o = t; for (let i = 0; i < ks.length - 1; i++) { if (!o[ks[i]] || typeof o[ks[i]] !== 'object') o[ks[i]] = {}; o = o[ks[i]]; } if (v == null) delete o[ks.at(-1)]; else o[ks.at(-1)] = JSON.parse(JSON.stringify(v)); };
  const fire = () => { const t = load(); subs.forEach(s => { const v = JSON.stringify(at(t, s.p) ?? null); if (v !== s.last) { s.last = v; s.cb(JSON.parse(v)); } }); };
  bc.onmessage = fire;
  const commit = t => { localStorage.setItem(K, JSON.stringify(t)); bc.postMessage(1); setTimeout(fire, 0); };
  return {
    set: async (p, v) => { const t = load(); put(t, p, v); commit(t); },
    update: async (p, o) => { const t = load(); for (const k in o) put(t, p + '/' + k, o[k]); commit(t); },
    remove: async p => { const t = load(); put(t, p, null); commit(t); },
    get: async p => at(load(), p) ?? null,
    on: (p, cb) => { const s = { p, cb, last: undefined }; subs.add(s); setTimeout(fire, 0); return () => subs.delete(s); }
  };
}
async function getNet() {
  if (LOCAL) return localNet();
  if (!FIREBASE_CONFIG) return null;
  try { return await fbNet(FIREBASE_CONFIG); } catch (e) { console.error(e); return null; }
}
function noNet() {
  app.innerHTML = `<main class="land"><h1>JCA Quiz</h1><div class="stack" style="max-width:520px;margin:0 auto"><p>The live connection isn't set up yet. Paste your Firebase config into <b>config.js</b>.</p><a href="?host&local">Try the demo mode (host + players in tabs of this browser)</a></div></main>`;
}

/* ---------- landing ---------- */
function landing() {
  app.innerHTML = `<main class="land"><h1>JCA Quiz</h1><p class="jp">日本クイズ大会</p>
  <form id="jf" class="stack"><input id="jc" inputmode="numeric" maxlength="6" placeholder="Room code" aria-label="Room code" required><button class="go">Join game</button></form>
  <a href="?host${LOCAL ? '&local' : ''}">Host a game →</a></main>`;
  $('#jf').onsubmit = e => { e.preventDefault(); const c = $('#jc').value.trim(); if (c) location.search = '?join=' + encodeURIComponent(c) + (LOCAL ? '&local' : ''); };
}

/* ---------- player (phone) ---------- */
async function play(code0) {
  const net = await getNet(); if (!net) return noNet();
  const PS = LOCAL ? sessionStorage : localStorage; // demo tabs each act as a separate phone
  let pid = PS.getItem('jcaq-pid');
  if (!pid) { pid = Math.random().toString(36).slice(2, 10); PS.setItem('jcaq-pid', pid); }
  let code = (code0 || '').trim(), name = PS.getItem('jcaq-name') || '', joined = false, st = null, me = null, unsubs = [], tick = null;
  const shown = {}, answered = {};

  function joinView(err) {
    joined = false;
    app.innerHTML = `<main class="ph"><h1 class="logo">JCA Quiz</h1><form id="pj" class="stack"><label>Room code<input id="pc" value="${esc(code)}" inputmode="numeric" maxlength="6" required></label><label>Nickname<input id="pn" value="${esc(name)}" maxlength="16" required autocomplete="off"></label><button class="go">Join</button><p class="err">${esc(err || '')}</p></form></main>`;
    $('#pj').onsubmit = async e => {
      e.preventDefault(); code = $('#pc').value.trim(); name = $('#pn').value.trim(); if (!code || !name) return;
      const s = await net.get(`rooms/${code}/state`);
      if (!s) return joinView('Room not found. Check the code on the screen.');
      await net.update(`rooms/${code}/players/${pid}`, { name, t: Date.now() });
      PS.setItem('jcaq-name', name); PS.setItem('jcaq-room', code); start();
    };
  }
  function start() {
    joined = true; unsubs.forEach(u => u());
    let seen = false;
    unsubs = [
      net.on(`rooms/${code}/state`, v => { st = v; render(); }),
      net.on(`rooms/${code}/scores/${pid}`, v => { me = v; if (!st || st.phase !== 'question') render(); }),
      net.on(`rooms/${code}/players/${pid}`, v => { if (v) seen = true; else if (seen) { unsubs.forEach(u => u()); joinView('You were removed from the room.'); } })
    ];
  }
  const standing = () => !me?.rank ? '' : me.rank === 1 ? `<div class="stand">You're in <b>1st place!</b></div>` : `<div class="stand">You're <b>#${me.rank}</b> · ${(me.gap || 0).toLocaleString()} pts behind ${esc(me.ahead)}</div>`;
  function render() {
    if (!joined) return; clearInterval(tick);
    const sc = me?.score || 0;
    let body = '';
    if (!st) body = `<div class="msg">Connecting…</div>`;
    else if (st.phase === 'lobby') body = `<div class="msg"><b>You're in!</b><br>Find your name on the screen.</div>`;
    else if (st.phase === 'question') {
      const qi = st.qi;
      if (answered[qi] != null) body = `<div class="msg"><b>Answer locked in</b><br>${esc(answered[qi])}</div>`;
      else {
        if (!shown[qi]) shown[qi] = Date.now();
        const opts = st.opts || {};
        body = `<div class="pq"><div class="pmeta"><span>Question ${qi + 1} of ${st.n}</span><span id="pt"></span></div>${st.type === 'mc' ? '' : `<p class="ptext">${esc(st.text)}</p>`}` +
          (st.type === 'mc'
            ? `<div class="opts">${[0, 1, 2, 3].filter(i => opts[i] != null).map(i => `<button class="opt" data-i="${i}" style="background:${COLORS[i][0]}" aria-label="${esc(opts[i])}"><span>${COLORS[i][1]}</span></button>`).join('')}</div>`
            : `<form id="pf" class="stack"><input id="pa" maxlength="60" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="${st.type === 'krill' ? 'The rarer the better…' : 'Type your answer'}" aria-label="Your answer"><button class="go">Submit</button><div id="ph" class="hint"></div></form>`) + `</div>`;
      }
    } else if (st.phase === 'results') {
      const L = me?.last;
      if (!L || L.qi !== st.qi) body = `<div class="res no"><div class="big">0</div><div>No answer this time</div>${standing()}</div>`;
      else if (L.pending) body = `<div class="msg"><b>The host is judging your answer…</b><br>${esc(L.raw)}</div>`;
      else body = `<div class="res ${L.pts > 0 ? 'ok' : 'no'}"><div class="big">${L.pts > 0 ? '+' + L.pts : '0'}</div><div>${esc(L.label)}</div>${st.type !== 'mc' && L.raw ? `<div>You said: ${esc(L.raw)}</div>` : ''}${standing()}</div>`;
    } else if (st.phase === 'scores') body = `<div class="msg">You're in place<b>#${me?.rank || '–'}</b>${sc.toLocaleString()} points${me?.rank > 1 ? `<br><span class="mut">${(me.gap || 0).toLocaleString()} pts behind ${esc(me.ahead)}</span>` : ''}</div>`;
    else if (st.phase === 'final') { const r = me?.rank; body = `<div class="res final"><div class="big">#${r || '–'}</div><div>${r === 1 ? 'You won!' : r && r <= 3 ? 'You made the podium!' : 'Thanks for playing!'}</div><div>${sc.toLocaleString()} points</div></div>`; }
    app.innerHTML = `<main class="ph"><header class="phh"><span>${esc(name)}</span><span>${sc.toLocaleString()} pts</span></header>${body}</main>`;
    if (st?.phase === 'question' && answered[st.qi] == null) {
      const qi = st.qi, lim = st.limit || 20;
      const send = (a, label) => { answered[qi] = label; net.set(`rooms/${code}/answers/${qi}/${pid}`, { a, ms: Date.now() - shown[qi] }); render(); };
      app.querySelectorAll('.opt').forEach(b => b.onclick = () => { const i = +b.dataset.i; send(i, COLORS[i][1]); });
      const f = $('#pf');
      if (f) {
        const inp = $('#pa'), hint = $('#ph'); inp.focus();
        const kl = st.type === 'krill' ? parseKrill(st.ans) : null;
        const ask = name => { hint.innerHTML = `Did you mean <b>${esc(name)}</b>?<div class="row" style="margin-top:8px;justify-content:center"><button type="button" class="go" id="yes">Yes</button><button type="button" id="no">No, retype</button></div>`; $('#yes').onclick = () => send(name, name); $('#no').onclick = () => { hint.textContent = ''; inp.select(); }; };
        inp.oninput = () => { hint.textContent = ''; };
        f.onsubmit = e => {
          e.preventDefault(); const v = inp.value.trim(); if (!v) return;
          if (!kl) return send(v, v);
          const m = matchX(v, kl);
          if (!m) { hint.innerHTML = `<span class="err">"${esc(v)}" isn't on the list. Try another!</span>`; inp.select(); return; }
          if (!m.a.tier) { hint.innerHTML = `<span class="err">${esc(m.a.msg)} Try another!</span>`; inp.select(); return; }
          if (m.exact) return send(m.a.name, m.a.name);
          ask(m.a.name);
        };
      }
      const pt = $('#pt'); const upd = () => { pt.textContent = Math.max(0, Math.ceil(lim - (Date.now() - shown[qi]) / 1000)) + 's'; }; upd(); tick = setInterval(upd, 500);
    }
  }
  if (code && name && PS.getItem('jcaq-room') === code && await net.get(`rooms/${code}/state`)) {
    await net.update(`rooms/${code}/players/${pid}`, { name, t: Date.now() }); start();
  } else joinView();
}

/* ---------- sound (original chiptune, synthesized in the browser) ---------- */
const Snd = (() => {
  let ctx = null, master = null, on = localStorage.getItem('jcaq-mute') !== '1', cur = null, loop = null, noiseBuf = null;
  const hz = m => 440 * 2 ** ((m - 69) / 12);
  function init() {
    try {
      if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); master = ctx.createGain(); master.gain.value = on ? .35 : 0; master.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate * .2, ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
      if (ctx.state === 'suspended') ctx.resume();
      if (cur && !loop) start(cur);
    } catch { }
  }
  function note(f, t, d, type = 'square', v = .12) { const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .01); g.gain.exponentialRampToValueAtTime(.0001, t + d); o.connect(g); g.connect(master); o.start(t); o.stop(t + d + .05); }
  function hat(t, v = .05) { const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); s.buffer = noiseBuf; f.type = 'highpass'; f.frequency.value = 7000; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.0001, t + .05); s.connect(f); f.connect(g); g.connect(master); s.start(t); s.stop(t + .06); }
  const _ = null;
  const SONGS = {
    lobby: { bpm: 116, wave: 'square',
      lead: [74, _, 76, 79, 81, _, 79, 76, 74, _, 71, 74, 76, _, _, _, 79, _, 81, 83, 86, _, 83, 81, 79, _, 76, 79, 74, _, _, _],
      bass: [50, _, _, _, 57, _, _, _, 50, _, _, _, 57, _, _, _, 55, _, _, _, 62, _, _, _, 57, _, _, _, 50, _, 52, _] },
    think: { bpm: 150, wave: 'triangle',
      lead: [69, _, 72, _, 76, _, 72, _, 69, _, 72, _, 77, _, 76, _, 69, _, 72, _, 76, _, 79, _, 77, _, 76, _, 72, _, 71, _],
      bass: [45, _, 45, _, 45, _, 45, _, 41, _, 41, _, 41, _, 41, _, 43, _, 43, _, 43, _, 43, _, 40, _, 40, _, 44, _, 44, _] }
  };
  function start(name) {
    stopLoop(); cur = name; if (!ctx || !SONGS[name]) return;
    const S = SONGS[name], dur = 60 / S.bpm / 2; let next = ctx.currentTime + .08, i = 0;
    loop = setInterval(() => {
      while (next < ctx.currentTime + .15) {
        const k = i % S.lead.length;
        if (S.lead[k] != null) note(hz(S.lead[k]), next, dur * 1.7, S.wave, .08);
        if (S.bass[k] != null) note(hz(S.bass[k]), next, dur * 1.9, 'triangle', .22);
        if (k % 2) hat(next, .025); next += dur; i++;
      }
    }, 25);
  }
  function stopLoop() { clearInterval(loop); loop = null; }
  const seq = (notes, step, wave = 'square', v = .14, len = 1.5) => { if (!ctx) return; const t0 = ctx.currentTime + .03; notes.forEach((m, j) => m != null && note(hz(m), t0 + j * step, step * len, wave, v)); };
  return {
    init,
    music(name) { if (name === cur && loop) return; if (!name) { stopLoop(); cur = null; return; } cur = name; if (ctx) start(name); },
    tick(n) { if (ctx) note(n <= 3 ? 1320 : 990, ctx.currentTime + .01, .08, 'square', .1); },
    gong() { if (!ctx) return; const t = ctx.currentTime + .02; note(98, t, 1.8, 'sine', .4); note(196, t, 1.4, 'triangle', .18); note(147, t, 1.6, 'sine', .15); },
    reveal() { seq([72, 76, 79, 84, _, 84], .09, 'square', .12); },
    fanfare() { seq([67, _, 67, 67, 72, _, _, 76, _, 74, 72, 74, 76, _, 79, _, _, _, 84], .11, 'square', .13, 2); seq([48, _, _, _, 52, _, _, _, 55, _, _, _, 60, _, _, _, 48], .11, 'triangle', .25, 3); },
    join() { seq([79, 84], .06, 'square', .08); },
    toggle() { on = !on; localStorage.setItem('jcaq-mute', on ? '0' : '1'); if (master) master.gain.value = on ? .35 : 0; return on; },
    get on() { return on; }
  };
})();
document.addEventListener('pointerdown', () => Snd.init(), true);
document.addEventListener('keydown', () => Snd.init(), true);

/* ---------- host ---------- */
const SAMPLE = [
  { type: 'mc', q: 'At a sushi counter, what does "agari" mean?', time: '', img: '', opts: ['Pickled ginger', 'Soy sauce', 'Green tea', 'The bill'], correct: 2, ans: '' },
  { type: 'mc', q: "What was the name of Hachikō's owner?", time: '', img: '', opts: ['Hidesaburō Ueno', 'Kenji Miyazawa', 'Shibusawa Eiichi', 'Tarō Yamada'], correct: 0, ans: '' },
  { type: 'type', q: 'What year of Reiwa is 2026? (number only)', time: '', img: '', opts: ['', '', '', ''], correct: 0, ans: '8\nReiwa 8\nR8\neight' },
  { type: 'mc', q: 'In Kōhaku Uta Gassen, who is on the red team?', time: '', img: '', opts: ['Female artists', 'Male artists', "Last year's winners", 'Rookies'], correct: 0, ans: '' },
  { type: 'krill', q: 'Name a station on the Yamanote Line', time: '', img: '', opts: ['', '', '', ''], correct: 0, ans: 'Shinjuku | 1\nShibuya | 1\nTokyo | 1\nIkebukuro | 1\nHarajuku | 1\nAkihabara | 1 | akiba\nUeno | 1\nShinagawa | 1\nEbisu | 2\nYurakucho | 2\nShimbashi | 2 | shinbashi\nMeguro | 2\nTakadanobaba | 2 | baba\nGotanda | 2\nYoyogi | 2\nHamamatsucho | 3\nTamachi | 3\nOsaki | 3\nShin-Okubo | 3\nKanda | 3\nNippori | 3\nKomagome | 3\nSugamo | 3\nMejiro | 3\nOtsuka | 4\nTabata | 4\nOkachimachi | 4\nNishi-Nippori | 4\nUguisudani | 5\nTakanawa Gateway | 5 | takanawa' },
  { type: 'krill', q: 'Name a Japanese prefecture', time: '', img: '', opts: ['', '', '', ''], correct: 0, ans: 'Tokyo | 1\nOsaka | 1\nKyoto | 1\nHokkaido | 1\nOkinawa | 1\nHiroshima | 2\nNara | 2\nFukuoka | 2\nKanagawa | 2\nChiba | 2\nAichi | 2\nHyogo | 2\nNagano | 2\nSaitama | 3\nShizuoka | 3\nMiyagi | 3\nNagasaki | 3\nKagoshima | 3\nKumamoto | 3\nNiigata | 3\nIshikawa | 3\nYamanashi | 3\nFukushima | 3\nOkayama | 3\nAomori | 3\nIbaraki | 4\nTochigi | 4\nGunma | 4\nGifu | 4\nMie | 4\nShiga | 4\nWakayama | 4\nYamaguchi | 4\nKagawa | 4\nEhime | 4\nOita | 4\nMiyazaki | 4\nAkita | 4\nIwate | 4\nYamagata | 4\nToyama | 4\nFukui | 5\nTottori | 5\nShimane | 5\nTokushima | 5\nKochi | 5\nSaga | 5' }
];
const blank = () => ({ type: 'mc', q: '', time: '', img: '', opts: ['', '', '', ''], correct: 0, ans: '' });

async function host() {
  const net = await getNet(); if (!net) return noNet();
  const DECK = 'decks/main';
  const fix = v => (Array.isArray(v) ? v : Object.values(v || {})).filter(Boolean).map(q => ({ ...blank(), ...q, opts: [0, 1, 2, 3].map(i => (q.opts || [])[i] ?? '') }));
  let Q = null, lastSent = '';
  try { const v = await net.get(DECK); if (v) Q = fix(v); } catch { }
  if (!Q) { try { Q = JSON.parse(localStorage.getItem('jcaq-questions')); } catch { } }
  if (!Array.isArray(Q)) Q = SAMPLE.map(q => ({ ...q, opts: [...q.opts] }));
  let pushT;
  const saveQ = () => { try { localStorage.setItem('jcaq-questions', JSON.stringify(Q)); } catch { } clearTimeout(pushT); pushT = setTimeout(() => { lastSent = JSON.stringify(Q); net.set(DECK, Q).catch(() => toast('Could not save to the cloud')); }, 600); };
  if (!(await net.get(DECK).catch(() => null))) saveQ();
  setTimeout(() => net.on(DECK, v => { if (!v) return; const nq = fix(v), js = JSON.stringify(nq); if (js === lastSent || js === JSON.stringify(Q)) return; Q = nq; lastSent = js; try { localStorage.setItem('jcaq-questions', js); } catch { } if (phase === 'edit' && !(document.activeElement && document.activeElement.closest('#form'))) render(); }), 0);
  let code = null, players = {}, allAns = {}, qres = {}, judged = {}, qi = -1, phase = 'edit', sel = 0, timer = null, left = 0, unAns = null, unPl = null;
  const limitOf = i => +Q[i].time || DEF_TIME[Q[i].type] || 20;
  const saveSess = () => { try { localStorage.setItem('jcaq-host', JSON.stringify({ code, qi, qres, judged, allAns })); } catch { } };
  let sess = null; try { sess = JSON.parse(localStorage.getItem('jcaq-host')); } catch { }
  if (sess?.code && !(await net.get(`rooms/${sess.code}/state`))) sess = null;

  const shell = (title, main, foot) => { app.innerHTML = `<div class="hs"><header class="hbar"><h1>${title}</h1><div class="row">${code ? `<span class="mut">Room <b style="color:var(--gold)">${code}</b> · ${Object.keys(players).length} players</span>` : ''}<button data-act="mute" title="Sound (M)">${Snd.on ? 'Sound on' : 'Sound off'}</button></div></header><main class="hmain">${main}</main><footer class="hfoot">${foot}</footer></div>`; };

  function render() {
    Snd.music({ lobby: 'lobby', question: 'think', scores: 'lobby' }[phase] || null);
    if (phase === 'edit') return rEdit();
    if (phase === 'lobby') return rLobby();
    if (phase === 'question') return rQuestion();
    if (phase === 'results') return rResults();
    if (phase === 'scores') return rScores();
    if (phase === 'final') return rFinal();
  }

  /* editor */
  function rEdit() {
    sel = Math.min(sel, Math.max(0, Q.length - 1));
    const list = Q.map((q, j) => `<div class="qi ${j === sel ? 'on' : ''}"><button class="qt" data-act="sel" data-i="${j}">${j + 1}. ${esc(q.q || 'Untitled question')}<small>${TYPES[q.type]}${q.img ? ' · image' : ''}</small></button><div class="qm"><button data-act="up" data-i="${j}" aria-label="Move up" ${j ? '' : 'disabled'}>↑</button><button data-act="down" data-i="${j}" aria-label="Move down" ${j < Q.length - 1 ? '' : 'disabled'}>↓</button></div></div>`).join('');
    shell('JCA Quiz · Questions',
      `<div class="ed"><aside><div class="row" style="justify-content:space-between;margin-bottom:10px"><b>${Q.length} questions</b><button data-act="new">+ New</button></div>${list}</aside><div class="form" id="form">${formHtml()}</div></div>`,
      `<button data-act="bulkimg" title="Name files by question number, e.g. 12.jpg or 12 seizan.png">Bulk add images</button><button data-act="export">Download backup</button><button data-act="import">Load backup</button><button data-act="samples">Add samples</button><span class="sp"></span>${sess ? `<button data-act="resume">Resume room ${esc(sess.code)}</button>` : ''}<button class="pri" data-act="open" data-primary ${Q.length ? '' : 'disabled'}>Open room ▶</button>`);
  }
  function formHtml() {
    const q = Q[sel];
    if (!q) return `<p>No questions yet.</p><div class="row"><button class="pri" data-act="new">+ New question</button><button data-act="samples">Add samples</button></div>`;
    let body = '';
    if (q.type === 'mc') body = `<div class="stack"><span>Options <small class="mut">(pick the correct one; leave extras blank for 2–3 options)</small></span>${[0, 1, 2, 3].map(i => `<div class="optrow"><input type="radio" name="corr" data-f="correct" value="${i}" ${q.correct === i ? 'checked' : ''} aria-label="Correct answer ${i + 1}"><span class="sw" style="background:${COLORS[i][0]}">${COLORS[i][1]}</span><input data-f="opt" data-i="${i}" value="${esc(q.opts[i])}" maxlength="240" placeholder="Option ${i + 1}"></div>`).join('')}</div>`;
    else if (q.type === 'type') body = `<label>Accepted answers <small class="mut">one per line; small typos are forgiven</small><textarea class="code" data-f="ans" rows="5" placeholder="8\nReiwa 8">${esc(q.ans)}</textarea></label>`;
    else body = `<label>Accepted answers <small class="mut">one per line: <b>Answer | rarity 1–5 | other spellings</b>. Rarity 1 = ${TIERS[1].p} pts … 5 = ${TIERS[5].p} pts. To show a message for a famous wrong answer, use x as the rarity: <b>Shohei Ohtani | x | Ohtani | Too bad, he wasn't there!</b></small><textarea class="code" data-f="ans" rows="12" placeholder="Shinjuku | 1\nUguisudani | 5\nTakadanobaba | 2 | baba">${esc(q.ans)}</textarea></label>`;
    return `<label>Question type<select data-f="type">${Object.entries(TYPES).filter(([k]) => k !== 'type' || q.type === 'type').map(([k, v]) => `<option value="${k}" ${q.type === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
      <label>Question ${sel + 1}<textarea data-f="q" rows="2" style="font-size:20px">${esc(q.q)}</textarea></label>
      <div class="row" style="align-items:flex-start;gap:24px"><div class="stack" style="gap:6px"><span>Image <small class="mut">(big screen only)</small></span>${q.img ? `<img class="prev" src="${esc(q.img)}" alt="">` : '<span class="mut">No image</span>'}<div class="row"><button data-act="img">${q.img ? 'Replace' : 'Upload'}</button>${q.img ? '<button data-act="rmimg">Remove</button>' : ''}</div></div>
      <label style="width:170px">Time (seconds)<input type="number" min="5" max="240" data-f="time" value="${esc(q.time)}" placeholder="${DEF_TIME[q.type]} (default)"></label></div>
      ${body}<div class="row"><button data-act="del">Delete question</button></div>`;
  }

  /* lobby */
  function rLobby() {
    const url = `${location.origin}${location.pathname}?join=${code}${LOCAL ? '&local' : ''}`;
    const names = Object.entries(players);
    shell('JCA Quiz', `<div class="lobby"><div class="stack"><div class="mut" style="font-size:24px">Scan the QR or go to</div><div style="font-size:22px;overflow-wrap:anywhere">${esc(url.replace(/^https?:\/\//, '').replace(/\?.*/, ''))}</div><div class="mut" style="font-size:24px">and enter the code</div><div class="code">${code}</div></div><div class="qr" id="qr"></div></div>
      <div><div class="mut" style="margin-bottom:8px">${names.length} players joined · click a name to remove it</div><div class="chips">${names.map(([p, v]) => `<button class="chip" data-act="kick" data-p="${esc(p)}">${esc(v?.name)}</button>`).join('') || '<span class="mut">Waiting for players…</span>'}</div></div>`,
      `<button data-act="toedit">Back to questions</button><span class="sp"></span><button class="pri" data-act="startq" data-primary ${names.length ? '' : 'disabled'}>Start game ▶</button>`);
    try { new QRCode($('#qr'), { text: url, width: 260, height: 260, correctLevel: QRCode.CorrectLevel.M }); } catch { $('#qr').textContent = url; }
  }

  /* question */
  function rQuestion() {
    const q = Q[qi], n = Object.keys(allAns[qi] || {}).length;
    shell(`Question ${qi + 1} of ${Q.length}`, `<div class="qv${q.img ? '' : ' big'}"><div class="qhead"><div class="tmr" id="tmr">${Math.ceil(left)}</div><h2 class="qq">${esc(q.q)}</h2></div>
      ${q.img ? `<div class="qimgwrap"><img src="${esc(q.img)}" alt=""></div>` : ''}
      ${q.type === 'mc' ? `<div class="tiles">${[0, 1, 2, 3].filter(i => q.opts[i]?.trim()).map(i => `<div class="tile" style="background:${COLORS[i][0]}"><span>${COLORS[i][1]}</span>${tex(q.opts[i])}</div>`).join('')}</div>` : `<p class="qq" style="font-size:28px;color:var(--mut)">${q.type === 'krill' ? 'Type the rarest correct answer you can think of on your phone!' : 'Type your answer on your phone'}</p>`}</div>`,
      `<span style="font-size:22px" id="cnt">${n} / ${Object.keys(players).length} answered</span><span class="sp"></span><button data-act="plus">+10 s</button><button class="pri" data-act="endq" data-primary>End question ▶</button>`);
  }
  const updQ = () => { const t = $('#tmr'); if (t) { t.textContent = Math.ceil(left); t.classList.toggle('low', left <= 5); } const c = $('#cnt'); if (c) c.textContent = `${Object.keys(allAns[qi] || {}).length} / ${Object.keys(players).length} answered`; };

  async function setState(ph) {
    const q = Q[qi] || {};
    const opts = {}; if (q.type === 'mc') (q.opts || []).forEach((o, i) => { if (o?.trim()) opts[i] = o.trim(); });
    await net.set(`rooms/${code}/state`, { phase: ph, qi: Math.max(qi, 0), n: Q.length, type: q.type || 'mc', text: q.q || '', opts: Object.keys(opts).length ? opts : null, ans: q.type === 'krill' && ph === 'question' ? (q.ans || '') : null, limit: qi >= 0 ? limitOf(qi) : 20 });
  }
  async function startQ(i) {
    qi = i; allAns[i] = {}; phase = 'question'; left = limitOf(i);
    await setState('question');
    unAns?.(); unAns = net.on(`rooms/${code}/answers/${i}`, v => { if (phase !== 'question' || qi !== i) return; allAns[i] = v || {}; updQ(); const np = Object.keys(players).length; if (np && Object.keys(allAns[i]).filter(p => players[p]).length >= np) endQ(); });
    clearInterval(timer); let last = Date.now();
    let lastSec = Math.ceil(left);
    timer = setInterval(() => { const now = Date.now(); left = Math.max(0, left - (now - last) / 1000); last = now; updQ(); const sec = Math.ceil(left); if (sec !== lastSec) { lastSec = sec; if (sec > 0 && sec <= 5) Snd.tick(sec); } if (left <= 0) endQ(); }, 200);
    render();
  }
  function scoreQ(i) {
    const q = Q[i], lim = limitOf(i), r = {}, A = allAns[i] || {};
    const kl = q.type === 'krill' ? parseKrill(q.ans) : q.type === 'type' ? parseType(q.ans) : null;
    for (const [p, a] of Object.entries(A)) {
      if (q.type === 'mc') { const ok = +a.a === +q.correct; r[p] = { qi: i, pts: ok ? speedPts(a.ms, lim) : 0, ok, label: ok ? 'Correct!' : 'Wrong. It was ' + (plain(q.opts[q.correct]) ?? COLORS[q.correct][1]), raw: q.opts[+a.a] || '', pending: false, key: String(a.a) }; }
      else if (q.type === 'type') { const ok = !!match(a.a, kl); r[p] = { qi: i, pts: ok ? speedPts(a.ms, lim) : 0, ok, label: ok ? 'Correct!' : 'Not quite. It was ' + (kl[0]?.name || ''), raw: String(a.a), pending: false, key: norm(a.a) }; }
      else {
        const m = match(a.a, kl), key = m ? 'L:' + norm(m.name) : norm(a.a), j = judged[i]?.[key];
        const tier = m ? m.tier : (j ?? 0), pending = false;
        r[p] = { qi: i, pts: pending ? 0 : TIERS[tier].p, ok: !pending && tier > 0, label: pending ? '' : tier ? TIERS[tier].n : 'Not on the list', raw: String(a.a), pending, key, name: m ? m.name : String(a.a), tier: pending ? -1 : tier };
      }
    }
    qres[i] = r;
  }
  async function publish() {
    const ids = Object.keys(players), tot = {};
    for (const p of ids) tot[p] = Object.values(qres).reduce((s, r) => s + (r?.[p]?.pts || 0), 0);
    const sorted = ids.slice().sort((a, b) => tot[b] - tot[a]), out = {};
    sorted.forEach((p, k) => { const rank = k && tot[p] === tot[sorted[k - 1]] ? out[sorted[k - 1]].rank : k + 1; const L = qres[qi]?.[p]; let j = k - 1; while (j >= 0 && tot[sorted[j]] === tot[p]) j--; const up = j >= 0 ? sorted[j] : null; out[p] = { score: tot[p], rank, gap: up ? tot[up] - tot[p] : 0, ahead: up ? (players[up]?.name || '') : '', last: L ? { qi: L.qi, pts: L.pts, ok: L.ok, label: L.label, raw: L.raw, pending: L.pending } : { qi, pts: 0, ok: false, label: 'No answer', raw: '', pending: false } }; });
    if (sorted.length) await net.update(`rooms/${code}/scores`, out);
    saveSess(); return { tot, sorted };
  }
  async function endQ() {
    if (phase !== 'question') return;
    phase = 'ending'; clearInterval(timer); unAns?.(); unAns = null; Snd.music(null); Snd.gong(); setTimeout(() => Snd.reveal(), 900);
    allAns[qi] = (await net.get(`rooms/${code}/answers/${qi}`)) || allAns[qi] || {};
    scoreQ(qi); phase = 'results'; await publish(); await setState('results'); render();
  }

  /* results */
  function rResults() {
    const q = Q[qi], R = Object.values(qres[qi] || {}), total = R.length;
    let main = `<h2 class="qq" style="font-size:clamp(26px,3vw,44px)">${esc(q.q)}</h2>`;
    if (q.type === 'mc') {
      const cnt = [0, 1, 2, 3].map(i => R.filter(x => x.key === String(i)).length), mx = Math.max(1, ...cnt);
      const shown = [0, 1, 2, 3].filter(i => q.opts[i]?.trim());
      main += `<div class="bars" style="grid-template-columns:repeat(${shown.length},minmax(0,1fr))">${shown.map(i => `<div class="bcol"><span style="text-align:center;font-size:28px">${cnt[i]}</span><div class="bfill" style="height:${cnt[i] / mx * 82}%;background:${COLORS[i][0]};opacity:${i === q.correct ? 1 : .45}"></div></div>`).join('')}</div>
        <div class="tiles">${shown.map(i => `<div class="tile ${i === q.correct ? '' : 'dim'}" style="background:${COLORS[i][0]}"><span>${COLORS[i][1]}</span>${tex(q.opts[i])}${i === q.correct ? '<span class="n">✓</span>' : ''}</div>`).join('')}</div>`;
    } else if (q.type === 'type') {
      const ok = R.filter(x => x.ok).length, wrong = {}; R.filter(x => !x.ok).forEach(x => wrong[x.raw] = (wrong[x.raw] || 0) + 1);
      main += `<div class="code" style="text-align:center;font-size:clamp(48px,7vw,96px)">${esc(parseType(q.ans)[0]?.name || '')}</div><p class="qq" style="font-size:28px">${ok} of ${total} got it</p>
        ${Object.keys(wrong).length ? `<div class="chips" style="justify-content:center">${Object.entries(wrong).slice(0, 12).map(([w, c]) => `<span class="chip">${esc(w)}${c > 1 ? ' ×' + c : ''}</span>`).join('')}</div>` : ''}`;
    } else {
      const g = {}; R.forEach(x => { (g[x.key] = g[x.key] || { name: x.name, tier: x.tier, pending: x.pending, count: 0 }).count++; });
      const arr = Object.entries(g).sort((a, b) => (b[1].pending - a[1].pending) || (b[1].tier - a[1].tier) || (a[1].count - b[1].count));
      const np = arr.filter(([, v]) => v.pending).length;
      main += (np ? `<p style="color:var(--gold);margin:0">${np} answer${np > 1 ? 's' : ''} not on your list. Accept with a rarity, or reject.</p>` : '') +
        `<div>${arr.map(([k, v]) => { const T = v.pending ? { c: 'var(--gold)' } : TIERS[v.tier]; return `<div class="grp" style="--c:${T.c}"><span>${esc(v.name)}${v.count > 1 ? ` <span class="mut">×${v.count}</span>` : ''}</span>${v.pending ? `<div class="judge" style="grid-column:2/4">${[1, 2, 3, 4, 5].map(t => `<button data-act="judge" data-k="${esc(k)}" data-t="${t}" style="border-color:${TIERS[t].c}">${t} · ${TIERS[t].p}</button>`).join('')}<button data-act="judge" data-k="${esc(k)}" data-t="0">✕</button></div>` : `<span style="color:${T.c}">${T.n}</span><span>${T.p} pts</span>`}</div>`; }).join('') || '<p class="mut">Nobody answered.</p>'}</div>`;
    }
    const pending = R.some(x => x.pending);
    shell(`Question ${qi + 1} of ${Q.length} · Results`, main, `<span class="sp"></span><button class="pri" data-act="toscores" data-primary ${pending ? 'disabled title="Judge every answer first"' : ''}>Scoreboard ▶</button>`);
  }
  /* scoreboard */
  function standings() { const ids = Object.keys(players), tot = {}; ids.forEach(p => tot[p] = Object.values(qres).reduce((s, r) => s + (r?.[p]?.pts || 0), 0)); return ids.sort((a, b) => tot[b] - tot[a]).map(p => ({ p, name: players[p]?.name || '?', s: tot[p], d: qres[qi]?.[p]?.pts || 0 })); }
  function rScores() {
    const s = standings(), last = qi >= Q.length - 1;
    shell('Scoreboard', `<div class="sb">${s.slice(0, 5).map((x, k) => `<div class="sr"><span>${k + 1}</span><span>${esc(x.name)}</span><span class="d">${x.d ? '+' + x.d : ''}</span><span>${x.s.toLocaleString()}</span></div>`).join('') || '<p class="mut">No players</p>'}</div>`,
      `<span class="mut">${s.length} players</span><span class="sp"></span><button class="pri" data-act="next" data-primary>${last ? 'Final podium ▶' : 'Next question ▶'}</button>`);
  }
  function rFinal() {
    const s = standings(), P = [s[1], s[0], s[2]], H = [62, 82, 46], C = ['#c0c8d4', '#ffd166', '#d79a62'], N = [2, 1, 3];
    shell('Final podium', `<div class="pod">${P.map((x, k) => x ? `<div class="pc"><span>${esc(x.name)}</span><span class="mut">${x.s.toLocaleString()} pts</span><div class="pb" style="height:${H[k] * 0.5}vh;background:${C[k]}">${N[k]}</div></div>` : '<div></div>').join('')}</div>
      ${s.length > 3 ? `<div class="sb">${s.slice(3, 10).map((x, k) => `<div class="sr" style="font-size:22px"><span>${k + 4}</span><span>${esc(x.name)}</span><span></span><span>${x.s.toLocaleString()}</span></div>`).join('')}</div>` : ''}`,
      `<button data-act="toscores2">Back</button><span class="sp"></span><button data-act="endroom">Close room</button>`);
  }

  /* actions */
  const shrink = file => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', .8)); }; im.onerror = no; im.src = r.result; }; r.onerror = no; r.readAsDataURL(file); });
  const pickFile = (accept, fn) => { const f = $('#fileIn'); f.multiple = false; f.accept = accept; f.value = ''; f.onchange = () => f.files[0] && fn(f.files[0]); f.click(); };
  function confirm2(b, fn) { if (b.dataset.armed) return fn(); b.dataset.armed = 1; const o = b.textContent; b.textContent = 'Click again to confirm'; setTimeout(() => { if (b.isConnected) { delete b.dataset.armed; b.textContent = o; } }, 2500); }
  function subPlayers() { unPl?.(); unPl = net.on(`rooms/${code}/players`, v => { const before = Object.keys(players).length; players = v || {}; if (phase === 'lobby') { if (Object.keys(players).length > before) Snd.join(); render(); } else if (phase === 'question') updQ(); }); }
  const ACT = {
    sel: i => { sel = i; render(); },
    new: () => { Q.push(blank()); sel = Q.length - 1; saveQ(); render(); },
    samples: () => { Q.push(...SAMPLE.map(q => ({ ...q, opts: [...q.opts] }))); sel = Q.length - SAMPLE.length; saveQ(); render(); },
    up: i => { if (i < 1) return; [Q[i - 1], Q[i]] = [Q[i], Q[i - 1]]; sel = i - 1; saveQ(); render(); },
    down: i => { if (i >= Q.length - 1) return; [Q[i + 1], Q[i]] = [Q[i], Q[i + 1]]; sel = i + 1; saveQ(); render(); },
    del: (i, b) => confirm2(b, () => { Q.splice(sel, 1); saveQ(); render(); }),
    img: () => pickFile('image/*', f => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 1200 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(im, 0, 0, c.width, c.height); Q[sel].img = c.toDataURL('image/jpeg', .82); saveQ(); render(); }; im.onerror = () => toast("Couldn't read that image"); im.src = r.result; }; r.readAsDataURL(f); }),
    bulkimg: () => { const f = $('#fileIn'); f.multiple = true; f.accept = 'image/*'; f.value = ''; f.onchange = async () => { let n = 0; const skip = []; for (const file of [...f.files].sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }))) { const m = file.name.match(/^\s*(\d+)/), i = m ? +m[1] - 1 : -1; if (!Q[i]) { skip.push(file.name); continue; } try { Q[i].img = await shrink(file); n++; } catch { skip.push(file.name); } } f.multiple = false; saveQ(); render(); toast(`Added ${n} image${n === 1 ? '' : 's'}` + (skip.length ? ` · skipped: ${skip.join(', ')}` : '')); }; f.click(); },
    rmimg: () => { Q[sel].img = ''; saveQ(); render(); },
    export: () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(Q)], { type: 'application/json' })); a.download = 'jca-quiz-questions.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); },
    import: () => pickFile('.json,application/json', async f => { try { const v = JSON.parse(await f.text()); if (!Array.isArray(v)) throw 0; Q = v.map(q => ({ ...blank(), ...q })); sel = 0; saveQ(); render(); toast('Questions loaded'); } catch { toast("That file isn't a question backup"); } }),
    open: async () => {
      if (!Q.length) return;
      for (let t = 0; t < 20; t++) { const c = String(1000 + Math.floor(Math.random() * 9000)); if (!(await net.get(`rooms/${c}/state`))) { code = c; break; } }
      if (!code) return toast('Could not create a room, try again');
      qi = -1; qres = {}; judged = {}; allAns = {}; players = {}; phase = 'lobby';
      await net.set(`rooms/${code}/created`, Date.now()); await setState('lobby'); subPlayers(); saveSess(); render();
    },
    resume: async () => { code = sess.code; qi = sess.qi; qres = sess.qres || {}; judged = sess.judged || {}; allAns = sess.allAns || {}; players = (await net.get(`rooms/${code}/players`)) || {}; subPlayers(); if (qi < 0) { phase = 'lobby'; await setState('lobby'); } else { phase = 'scores'; await setState('scores'); } render(); },
    toedit: async () => { phase = 'edit'; render(); },
    kick: (i, b) => confirm2(b, () => { const p = b.dataset.p; net.remove(`rooms/${code}/players/${p}`); net.remove(`rooms/${code}/scores/${p}`); }),
    startq: () => startQ(0),
    mute: (i, b) => { b.textContent = Snd.toggle() ? 'Sound on' : 'Sound off'; },
    plus: () => { left += 10; updQ(); },
    endq: () => endQ(),
    judge: async (i, b) => { (judged[qi] = judged[qi] || {})[b.dataset.k] = +b.dataset.t; scoreQ(qi); await publish(); render(); },
    toscores: async () => { phase = 'scores'; await setState('scores'); render(); },
    toscores2: async () => { phase = 'scores'; await setState('scores'); render(); },
    next: async () => { if (qi < Q.length - 1) return startQ(qi + 1); phase = 'final'; await publish(); await setState('final'); render(); Snd.fanfare(); },
    endroom: (i, b) => confirm2(b, async () => { unPl?.(); await net.remove(`rooms/${code}`); localStorage.removeItem('jcaq-host'); sess = null; code = null; phase = 'edit'; render(); })
  };
  app.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; ACT[b.dataset.act]?.(+b.dataset.i, b); });
  app.addEventListener('input', e => {
    const el = e.target, f = el.dataset.f, q = Q[sel]; if (!f || !q) return;
    if (f === 'q') q.q = el.value; else if (f === 'time') q.time = el.value; else if (f === 'ans') q.ans = el.value;
    else if (f === 'opt') q.opts[+el.dataset.i] = el.value; else if (f === 'correct') q.correct = +el.value;
    else if (f === 'type') { q.type = el.value; saveQ(); return render(); }
    saveQ();
    if (f === 'q') { const t = app.querySelector('.qi.on .qt'); if (t) t.firstChild.textContent = `${sel + 1}. ${q.q || 'Untitled question'}`; }
  });
  app.addEventListener('change', e => { const el = e.target; if (el.dataset.f === 'correct') { Q[sel].correct = +el.value; saveQ(); } });
  document.addEventListener('keydown', e => { if (e.target.matches('input,textarea,select')) return; if (e.key === 'm' || e.key === 'M') { const b = $('[data-act=mute]'); if (b) b.click(); return; } if (phase === 'edit') return; if (e.key === 'Enter' || e.key === 'ArrowRight' || e.key === ' ') { const b = $('[data-primary]'); if (b && !b.disabled) { e.preventDefault(); b.click(); } } });
  addEventListener('beforeunload', e => { if (code && phase !== 'edit') e.preventDefault(); });
  render();
}

if (qs.has('host')) host();
else if (qs.has('join')) play(qs.get('join'));
else landing();
