/* הלו"ז שלי — v3. Plain script (no modules) so it also works when opened as a file. */
(function () {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const html = document.documentElement;

/* ---------- storage (local now; server sync plugs in here later) ---------- */
const KEY = 'luz-v1';
const blank = () => ({ settings: { palette: 0, palMode: 'manual' }, tasks: {}, dump: [], dreams: [], wins: [], treats: { day: [], week: [], month: [] }, points: 0, morning: {}, shabbat: {}, routines: [], rdone: {}, ifthen: [], circle: [], reviews: {}, prizes: [], opened: 0 });
let S;
try { S = Object.assign(blank(), JSON.parse(localStorage.getItem(KEY) || '{}')); } catch (e) { S = blank(); }
const save = () => { S.updated = Date.now(); try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} if (window.luzSaved) window.luzSaved(); };

/* ---------- feminine / masculine wording ----------
   Every text in the site can hold {feminine|masculine}; it is resolved on screen
   by the user's choice, and switches live when the choice changes. */
const GX = /\{([^{}|]*)\|([^{}]*)\}/g;
const isM = () => S.settings.gender === 'm';
const G = s => (typeof s === 'string' && s.includes('{') && s.includes('|')) ? s.replace(GX, (_, f, m) => isM() ? m : f) : s;
const GN = new Set(), GA = ['placeholder', 'aria-label', 'title'];
const hasG = s => !!s && s.includes('{') && s.includes('|') && /\{[^{}|]*\|[^{}]*\}/.test(s);
function gText(n) { if (hasG(n.data)) { n.__g = n.data; GN.add(n); n.data = G(n.data); } else if (n.__g && n.data !== G(n.__g)) { delete n.__g; GN.delete(n); } }
function gAttrs(el) { for (const a of GA) { const v = el.getAttribute(a); if (hasG(v)) { (el.__ga = el.__ga || {})[a] = v; GN.add(el); el.setAttribute(a, G(v)); } } }
function gNode(n) {
  if (n.nodeType === 3) return gText(n);
  if (n.nodeType !== 1 || n.tagName === 'SCRIPT' || n.tagName === 'STYLE') return;
  gAttrs(n); const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT | NodeFilter.SHOW_ELEMENT);
  let x; while ((x = w.nextNode())) x.nodeType === 3 ? gText(x) : gAttrs(x);
}
function regender() { GN.forEach(n => { if (!n.isConnected) { GN.delete(n); return; }
  if (n.nodeType === 3) n.data = G(n.__g); else for (const a in n.__ga) n.setAttribute(a, G(n.__ga[a])); }); }
gNode(document.body); document.title = G(document.title);
new MutationObserver(ms => { for (const m of ms) {
  if (m.type === 'childList') m.addedNodes.forEach(gNode);
  else if (m.type === 'characterData') gText(m.target);
  else if (m.type === 'attributes') { const v = m.target.getAttribute(m.attributeName); if (hasG(v)) gAttrs(m.target); } } })
  .observe(document.body, { childList: true, subtree: true, characterData: true, attributes: true, attributeFilter: GA });
const uid = () => Math.random().toString(36).slice(2, 9);
const rnd = a => a[Math.floor(Math.random() * a.length)];
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

/* ---------- dates ---------- */
const pad = n => String(n).padStart(2, '0');
const key = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const addDays = (d, n) => { const x = new Date(d); x.setDate(x.getDate() + n); x.setHours(12, 0, 0, 0); return x; };
const today = () => { const d = new Date(); d.setHours(12, 0, 0, 0); return d; };
const fN = new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'numeric', year: 'numeric' });
const fHM = new Intl.DateTimeFormat('he-u-ca-hebrew', { month: 'long' });
const fG = new Intl.DateTimeFormat('he', { day: 'numeric', month: 'long', year: 'numeric' });
const fGM = new Intl.DateTimeFormat('he', { month: 'long' });
const DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const heb = d => { const p = {}; fN.formatToParts(d).forEach(x => p[x.type] = x.value); return { d: +p.day, y: +(p.year || p.relatedYear) }; };
const gem = n => { const L = [[400, 'ת'], [300, 'ש'], [200, 'ר'], [100, 'ק'], [90, 'צ'], [80, 'פ'], [70, 'ע'], [60, 'ס'], [50, 'נ'], [40, 'מ'], [30, 'ל'], [20, 'כ'], [10, 'י'], [9, 'ט'], [8, 'ח'], [7, 'ז'], [6, 'ו'], [5, 'ה'], [4, 'ד'], [3, 'ג'], [2, 'ב'], [1, 'א']];
  let s = ''; n %= 1000; while (n > 0) { if (n === 15) { s += 'טו'; break; } if (n === 16) { s += 'טז'; break; } for (const [v, ch] of L) if (n >= v) { s += ch; n -= v; break; } }
  return s.length > 1 ? s.slice(0, -1) + '״' + s.slice(-1) : s + '׳'; };
const hebFull = d => { const h = heb(d); return gem(h.d) + ' ' + fHM.format(d) + ' ' + gem(h.y); };
const dateLine = d => 'יום ' + DAYS[d.getDay()] + ' · ' + hebFull(d) + ' · ' + fG.format(d);
const toMin = t => { if (!t) return null; const [h, m] = t.split(':').map(Number); return h * 60 + m; };
const nowMin = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes(); };
/* which shift are we in? {id,name,state:'in'|'before'|'after',left,until} */
function shiftNow() {
  const st = S.settings, m = nowMin();
  const L = [['m', 'בוקר', toMin(st.mStart), toMin(st.mEnd)], ['e', 'ערב', toMin(st.eStart), toMin(st.eEnd)]].filter(x => x[2] != null && x[3] != null);
  if (!L.length) return null;
  for (const [id, name, a, b] of L) { if (m >= a && m < b) return { id, name, state: 'in', left: b - m }; if (m < a) return { id, name, state: 'before', until: a - m }; }
  return { state: 'after' };
}

/* ---------- palettes, dark mode and the living sky ---------- */
const PALS = [
  ['#F7F3EC', '#A8B9A3', '#7F9177', '#E8B39C', '#C97C5D'],
  ['#FAF9F6', '#BFD7E3', '#7EA1B2', '#E3D6C4', '#5F7285'],
  ['#FFF9EF', '#C8DED3', '#9FC7BE', '#F1DB8A', '#E89A8D'],
  ['#F6F5F2', '#D9DCDD', '#A7B5BE', '#CFA7A2', '#59626A']];
function palIndex() {
  const m = S.settings.palMode, d = new Date();
  if (m === 'day') return Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5) % 4;
  if (m === 'week') return Math.floor((d - new Date(d.getFullYear(), 0, 1)) / 6048e5) % 4;
  if (m === 'hours') { const h = d.getHours(); return h < 11 ? 0 : h < 16 ? 2 : h < 20 ? 1 : 3; }
  return S.settings.palette || 0;
}
function isEvening() { const e = toMin(S.settings.eStart), m = nowMin(); return e != null ? (m >= e - 15 || m < 300) : (m >= 19 * 60 || m < 300); }
function applyLook() {
  PALS[palIndex()].forEach((c, i) => html.style.setProperty('--c' + (i + 1), c));
  const t = S.settings.theme || 'auto', dark = t === 'dark' || (t === 'auto' && isEvening());
  html.dataset.theme = dark ? 'dark' : 'light';
  const m = nowMin(), h = m / 60, mix = c => `color-mix(in srgb, ${c} 78%, var(--c1))`;
  let s1, s2;
  if (dark) { s1 = 'color-mix(in srgb, var(--c3) 32%, #14161b)'; s2 = '#101216'; }
  else if (h < 9) { s1 = mix('#ffe3cf'); s2 = mix('#f6efe6'); }        // dawn
  else if (h < 15) { s1 = mix('#fffaf0'); s2 = mix('#eef2ea'); }       // day
  else if (h < 18) { s1 = mix('#ffe8c4'); s2 = mix('#f5ebdc'); }       // golden hour
  else { s1 = mix('#f5cdbd'); s2 = mix('#efe2da'); }                    // dusk
  html.style.setProperty('--sky1', s1); html.style.setProperty('--sky2', s2);
  const orb = $('#orb');
  if (dark) { orb.style.setProperty('--ox', '16%'); orb.style.setProperty('--oy', '14%'); }
  else { const p = Math.min(1, Math.max(0, (m - 360) / (14 * 60))); orb.style.setProperty('--ox', (88 - 76 * p) + '%'); orb.style.setProperty('--oy', (34 - 24 * Math.sin(Math.PI * p)) + '%'); }
  html.dataset.motion = S.settings.motion || (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'soft' : 'full');
  html.dataset.sound = S.settings.sound || 'on';
  const meta = $('meta[name=theme-color]'); if (meta) meta.content = dark ? '#101216' : '#F7F3EC';
}
(function stars() { let h = ''; for (let i = 0; i < 80; i++) h += `<i style="left:${Math.random() * 100}%;top:${Math.random() * 70}%;animation-delay:${-Math.random() * 3}s;opacity:${.3 + Math.random() * .7}"></i>`; $('#stars').innerHTML = h; })();
// the sky leans a little toward the mouse
addEventListener('pointermove', e => { if (html.dataset.motion !== 'full') return; const s = $('.sky'); s.style.setProperty('--px', (e.clientX / innerWidth - .5).toFixed(3)); s.style.setProperty('--py', (e.clientY / innerHeight - .5).toFixed(3)); }, { passive: true });

/* ---------- cities (coordinates for the Hebcal Shabbat times service) ---------- */
const CITIES = { jerusalem: ['ירושלים', 31.778, 35.235, 40], bneibrak: ['בני ברק', 32.0807, 34.8338, 18], beitshemesh: ['בית שמש', 31.747, 34.9881, 18],
  modiin_illit: ['מודיעין עילית', 31.933, 35.041, 18], beitar: ['ביתר עילית', 31.6969, 35.115, 18], elad: ['אלעד', 32.052, 34.951, 18],
  ashdod: ['אשדוד', 31.8014, 34.6435, 18], petahtikva: ['פתח תקווה', 32.084, 34.8878, 18], telaviv: ['תל אביב', 32.0853, 34.7818, 18],
  haifa: ['חיפה', 32.794, 34.9896, 30], beersheva: ['באר שבע', 31.2518, 34.7913, 18], netanya: ['נתניה', 32.3215, 34.8532, 18],
  rehovot: ['רחובות', 31.8928, 34.8113, 18], safed: ['צפת', 32.9646, 35.496, 18], tiberias: ['טבריה', 32.7959, 35.53, 18] };
const cityOptions = sel => { sel.innerHTML = '<option value="">בחירת עיר…</option>' + Object.entries(CITIES).map(([k, c]) => `<option value="${k}">${c[0]}</option>`).join(''); };
async function shabbatTimes(friday) {
  const c = CITIES[S.settings.city]; if (!c) return null;
  const k = S.settings.city + key(friday); if (S.shabbat[k]) return S.shabbat[k];
  try {
    const u = `https://www.hebcal.com/shabbat?cfg=json&latitude=${c[1]}&longitude=${c[2]}&tzid=Asia/Jerusalem&b=${c[3]}&M=on&gy=${friday.getFullYear()}&gm=${friday.getMonth() + 1}&gd=${friday.getDate()}`;
    const j = await (await fetch(u)).json(); const r = {};
    (j.items || []).forEach(i => { const t = (i.date || '').slice(11, 16); if (i.category === 'candles' && !r.in) r.in = t; if (i.category === 'havdalah') r.out = t; if (i.category === 'parashat') r.parasha = i.hebrew; });
    S.shabbat[k] = r; save(); return r;
  } catch (e) { return null; }
}
const fridayOf = d => addDays(d, (5 - d.getDay() + 7) % 7);

/* ---------- gentle sounds (made in the browser, no files) ---------- */
let AC;
function tone(freqs, dur, type, vol, gap) {
  if (html.dataset.sound === 'off') return;
  try { AC = AC || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
  const t0 = AC.currentTime + .01;
  freqs.forEach((f, i) => { const o = AC.createOscillator(), g = AC.createGain(), t = t0 + i * (gap || 0);
    o.type = type || 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol || .06, t + .015); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
    o.connect(g).connect(AC.destination); o.start(t); o.stop(t + dur + .05); });
}
const SND = { pop: () => tone([620], .09, 'triangle', .05), ding: () => tone([880, 1320], .25, 'sine', .05, .09), tick: () => tone([520], .06, 'triangle', .04),
  go: () => tone([523, 784, 1047], .3, 'sine', .06, .08), tada: () => tone([523, 659, 784, 1047, 1319], .5, 'sine', .055, .1), soft: () => tone([392, 494, 587], .6, 'sine', .04, .2),
  swish: () => tone([300, 420], .12, 'sine', .025, .04) };

/* ---------- the companion: Squiry (she) / Squir (he) — one whole picture per pose ----------
   The pictures change with a soft fade and a little motion between them. Which squirrel
   shows follows the chosen wording (feminine → Squiry, masculine → Squir). */
const SQP = () => 'img/squirrel/' + (isM() ? 'm' : 'f') + '/';
const SQNAME = () => isM() ? 'סקוויר' : 'סקווירי';
const sqMini = (p, cls = '', s) => `<img class="sq-mini ${cls}" data-pose="${p}" src="${SQP()}${p}.png" alt=""${s ? ` style="--s:${s}px"` : ''}>`;
// the old helper characters in messages are now the squirrel, in a pose that fits
const SQFOR = { alarm: 'point', pencil: 'thumb', notebook: 'think', bulb: 'think', battery: 'cheer', hourglass: 'stand-focused', stopwatch: 'stand-focused', trophy: 'cheer', medal: 'cheer', stars: 'cheer', gift: 'heart', coffee: 'heart', plant: 'heart', calendar: 'point', checklist: 'point', planner: 'point', target: 'stand-focused' };
const FACES = { caring: 'stand-caring', curious: 'stand-curious', focused: 'stand-focused', empathetic: 'stand-empathetic', eureka: 'stand-excited', proud: 'stand-proud' };
const POSES = ['stand-caring', 'stand-curious', 'stand-focused', 'stand-empathetic', 'stand-excited', 'stand-proud', 'wave', 'thumb', 'point', 'cheer', 'heart', 'think', 'jump', 'sit',
  'walk-1', 'walk-2', 'happy-eyes', 'laugh', 'wink', 'surprised', 'talk-ah', 'talk-ee', 'talk-oh', 'sleepy', 'yawn', 'asleep'];
const B = id => document.getElementById(id);
// the poses load quietly in the background, one at a time, only after the page itself is ready
let sqQ = 0;
function sqLoad() { const run = ++sqQ, list = POSES.slice(), next = () => { if (run !== sqQ || !list.length) return; const i = new Image(); i.onload = i.onerror = () => setTimeout(next, 30); i.src = SQP() + list.shift() + '.png'; };
  const go = () => setTimeout(next, 800); if (document.readyState === 'complete') go(); else addEventListener('load', go, { once: true }); }
let sqFront = null, sqCur = '', sqBase = 'stand-caring', moving = false;
// show a pose: the new picture fades in over the old one
function pose(n, instant) {
  if (n === sqCur) return; sqCur = n; const A = B('poseA'), Bk = B('poseB'), back = sqFront === A ? Bk : A, fr = back === A ? Bk : A;
  back.style.transition = fr.style.transition = instant ? 'none' : '';
  back.src = SQP() + n + '.png'; back.style.opacity = 1; fr.style.opacity = 0; sqFront = back;
}
const face = n => { sqBase = FACES[n] || FACES.caring; if (!moving) pose(sqBase); };
function sqGender() { html.classList.toggle('g-m', isM()); sqLoad(); sqCur = ''; pose(moving ? 'stand-caring' : sqBase, true); $$('.sq-mini').forEach(i => { i.src = SQP() + i.dataset.pose + '.png'; }); }
const timers = []; let loop = null, busyUntil = 0, talkLoop = null;
const later = (f, ms) => timers.push(setTimeout(f, ms));
const tf = (el, t, ms = 300, ease = 'var(--spring)') => { el.style.transition = `transform ${ms}ms ${ease}`; el.style.transform = t; };
function stopAll() { timers.forEach(clearTimeout); timers.length = 0; if (loop) { clearInterval(loop); loop = null; }
  tf(B('hop'), '', 300); B('mover').style.transform = ''; B('shadow').style.transform = ''; B('shadow').style.opacity = ''; B('brain').classList.remove('thinking', 'sleeping'); }
function idle() { stopAll(); moving = false; pose(sqBase); }
const doPose = (n, ms) => { moving = true; pose(n); if (ms) later(idle, ms); };
const pop = () => { tf(B('hop'), 'scale(1.04,.96)', 90, 'ease-out'); later(() => tf(B('hop'), '', 260), 90); };
const MOVE = {
  idle,
  wave() { doPose('wave', 2200); pop(); let f = 0; loop = setInterval(() => { tf(B('hop'), `rotate(${++f % 2 ? 2.5 : -2.5}deg)`, 250, 'ease-in-out'); if (f > 6) { clearInterval(loop); loop = null; tf(B('hop'), ''); } }, 280); },
  thumb() { doPose('thumb', 2200); pop(); later(() => tf(B('hop'), 'rotate(-2deg) translateY(-2%)', 220), 120); },
  point() { doPose('point', 2400); pop(); },
  cheer() { doPose('cheer', 2400); pop(); let f = 0; loop = setInterval(() => tf(B('hop'), ++f % 2 ? 'translateY(-5%)' : '', 200, 'ease-in-out'), 220); },
  heart() { doPose('heart', 2800); pop(); later(() => tf(B('hop'), 'rotate(-3deg) scale(1.03)', 500), 100); },
  think() { doPose('think', 2800); B('brain').classList.add('thinking'); tf(B('hop'), 'rotate(3deg)', 500); },
  jump() { moving = true; const h = B('hop'), sd = B('shadow'); tf(h, 'translateY(2%) scale(1.06,.92)', 180, 'ease-in');
    later(() => { pose('jump'); tf(h, 'translateY(-16%)', 380, 'cubic-bezier(.2,.8,.3,1)'); sd.style.transform = 'scale(.55)'; sd.style.opacity = '.6'; }, 180);
    later(() => { tf(h, 'translateY(1%) scale(1.05,.94)', 300, 'cubic-bezier(.6,0,.9,.4)'); sd.style.transform = ''; sd.style.opacity = ''; }, 600);
    later(() => { pose('cheer'); tf(h, '', 300); }, 900); later(idle, 1900); },
  dance() { MOVE.cheer(); },
  walk() { moving = true; let f = 0; loop = setInterval(() => { f++; pose(f % 2 ? 'walk-1' : 'walk-2', true); tf(B('hop'), `translateY(${f % 2 ? -2.5 : 0}%)`, 160, 'ease-in-out'); }, 260); later(idle, 2300); },
  sit() { doPose('sit', 3200); tf(B('hop'), 'translateY(2%)', 500); },
  sleep() { moving = true; pose('sleepy'); later(() => pose('yawn'), 1200); later(() => tf(B('hop'), 'scale(1.03,.97)', 600), 1200);
    later(() => { pose('asleep'); tf(B('hop'), 'rotate(3deg)', 800); B('brain').classList.add('sleeping'); }, 2400); }
};
let sayT;
/* the companion reacts: a face, a line in the bubble (the mouth moves while it talks) and a movement.
   important = shown even when the companion is set to "quiet" */
function buddy(f, text, move, important) {
  const talk = S.settings.talk || 'normal';
  if (text && talk === 'quiet' && !important) text = '';
  if (move && html.dataset.motion !== 'off') { stopAll(); (MOVE[move] || MOVE.idle)(); busyUntil = Date.now() + 3500; }
  face(f || 'caring');
  const b = $('#bubble');
  if (text) { text = G(text); b.textContent = text; b.classList.remove('show'); void b.offsetWidth; b.classList.add('show'); clearTimeout(sayT);
    talkMouth(text); sayT = setTimeout(() => { b.classList.remove('show'); face('caring'); }, Math.max(4200, text.length * 70)); }
}
// the mouth moves while the bubble is talking (only when standing, not in the middle of a move)
function talkMouth(text) { clearInterval(talkLoop); if (html.dataset.motion === 'off') return; const m = ['talk-ah', 'talk-ee', 'talk-oh', 'B', 'talk-ah', 'B'];
  let f = 0; const n = Math.max(6, Math.round(text.length * .8));
  talkLoop = setInterval(() => { if (!moving) pose(m[f % m.length] === 'B' ? sqBase : m[f % m.length], true); if (++f > n) { clearInterval(talkLoop); talkLoop = null; if (!moving) pose(sqBase, true); } }, 120); }
// blink now and then, only while resting
(function blink() { setTimeout(() => { if (!moving && !talkLoop && sqCur === sqBase && !document.hidden) { pose('happy-eyes', true); setTimeout(() => { if (sqCur === 'happy-eyes') pose(sqBase, true); }, 130); } blink(); }, 3000 + Math.random() * 4000); })();
const SAY = { hi: ['בוקר טוב! {מתחילה|מתחיל} בקטן 🌱', 'צעד אחד בכל פעם', 'אני כאן איתך'], done: ['יש!! עוד אחת 🎉', 'כל הכבוד לך!', 'רואה? הצלחת!', 'וואו, איזה התקדמות'],
  push: ['רק 5 דקות. אחר כך נחליט', 'לא צריך מושלם, צריך להתחיל', 'מה הצעד הכי קטן כאן?'], calm: ['{נושמת|נושם} רגע. הכל בסדר', 'יום חלש זה גם יום'],
  screen: { day: ['{בואי|בוא} נראה מה יש היום', 'בוקר וערב — כל אחד בזמנו'], week: ['מבט על כל השבוע', 'שבוע שלם של צעדים קטנים'], month: ['חודש חדש, דף חדש'],
    dreams: ['מה החלום הכי גדול שלך?', 'חלומות גדלים לאט'], treats: ['מגיע לך פינוק!'], morning: ['רק 5 דקות {ומתחילה|ומתחיל}'], review: ['{תראי|תראה} כמה עשית!'] } };
const brainEl = $('#brain');
brainEl.onclick = () => { SND.pop(); wake(); buddy(rnd(['curious', 'proud', 'eureka']), rnd(SAY.push.concat(SAY.hi)), rnd(['jump', 'cheer', 'wave', 'thumb', 'heart'])); };
brainEl.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); brainEl.click(); } };
brainEl.onpointerenter = () => { if (Date.now() > busyUntil && !asleep) buddy('caring', '', 'wave'); };
// now and then the companion does something small by itself (more often, and with words, when set to "chatty")
setInterval(() => { if (Date.now() < busyUntil || asleep || html.dataset.motion !== 'full' || document.hidden || $('.focus.show')) return;
  const chatty = S.settings.talk === 'chatty'; if (!chatty && Math.random() < .4) return;
  buddy(rnd(['caring', 'curious', 'focused']), chatty && Math.random() < .5 ? rnd(SAY.push.concat(SAY.hi)) : '', rnd(['think', 'thumb', 'wave', 'walk', 'heart'])); }, 20000);
sqLoad(); pose(sqBase, true); $$('.sq-mini').forEach(i => { i.src = SQP() + i.dataset.pose + '.png'; });

/* falls asleep after 10 quiet minutes (not while a timer runs); wakes up gently when you come back */
let asleep = false, lastAct = Date.now();
function wake() { lastAct = Date.now(); if (!asleep) return; asleep = false; stopAll(); moving = false; pose('surprised', true);
  setTimeout(() => buddy('caring', S.current ? '{חזרת|חזרת}! {ממשיכה|ממשיך} מאיפה שעצרנו?' : '{חזרת|חזרת}! מה הדבר הבא?', 'wave', true), 700); }
['pointerdown', 'keydown', 'wheel', 'touchstart'].forEach(ev => addEventListener(ev, () => wake(), { passive: true, capture: true }));
setInterval(() => { if (asleep || document.hidden || (typeof T !== 'undefined' && T.run) || Date.now() - lastAct < 10 * 60000 || html.dataset.motion === 'off') return;
  asleep = true; $('#bubble').classList.remove('show'); stopAll(); MOVE.sleep(); }, 30000);

/* ---------- confetti / sparks on one canvas ---------- */
const cv = $('#burst'), cx = cv.getContext('2d'); let parts = [], raf = 0;
function fit() { const r = devicePixelRatio || 1; cv.width = innerWidth * r; cv.height = innerHeight * r; cx.setTransform(r, 0, 0, r, 0, 0); }
fit(); addEventListener('resize', fit);
function burst(x, y, n, big) {
  if (html.dataset.motion === 'off') return; if (html.dataset.motion === 'soft') n = Math.round(n / 3);
  const cols = [1, 2, 3, 4, 5].map(i => getComputedStyle(html).getPropertyValue('--c' + i).trim()).concat(['#ffd36b', '#ffffff']);
  for (let i = 0; i < n; i++) { const a = big ? (-Math.PI / 2 + (Math.random() - .5) * 1.3) : Math.random() * Math.PI * 2, v = big ? 9 + Math.random() * 11 : 2 + Math.random() * 6;
    parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - (big ? 0 : 2), r: 4 + Math.random() * 6, rot: Math.random() * 6, vr: (Math.random() - .5) * .3, c: rnd(cols), s: Math.random() < .5, life: 0, max: big ? 220 : 70 }); }
  if (!raf) raf = requestAnimationFrame(tick);
}
function tick() {
  cx.clearRect(0, 0, innerWidth, innerHeight);
  parts = parts.filter(p => p.life < p.max && p.y < innerHeight + 40);
  parts.forEach(p => { p.life++; p.vy += .22; p.vx *= .985; p.vy *= .985; p.x += p.vx; p.y += p.vy; p.rot += p.vr;
    cx.save(); cx.globalAlpha = Math.min(1, (p.max - p.life) / 30); cx.translate(p.x, p.y); cx.rotate(p.rot); cx.fillStyle = p.c;
    if (p.s) cx.fillRect(-p.r / 2, -p.r / 4, p.r, p.r / 2 + Math.abs(Math.sin(p.life / 6)) * p.r / 2); else { cx.beginPath(); cx.arc(0, 0, p.r / 2.4, 0, 7); cx.fill(); } cx.restore(); });
  raf = parts.length ? requestAnimationFrame(tick) : 0;
}

/* ---------- big celebrations with the animated characters ---------- */
const CEL = { trophy: ['משמרת הושלמה!', 'סגרת את כל המשימות של המשמרת 🏆'], gift: ['הרווחת פינוק!', 'עוד 50 נקודות — {לכי|לך} לפנק את עצמך 🎁'], plant: ['הגשמת חלום!', 'מה שהתחיל כזרע קטן — גדל 🌱'],
  battery: ['תכנית מוכנה!', 'הסוללה מלאה, יאללה {מתחילה|מתחיל}'], stopwatch: ['הזמן נגמר!', 'עבדת ברצף — כל הכבוד. איך היה?'], stars: ['סיימת!', 'עוד משימה {מאחורייך|מאחוריך} ⭐'], medal: ['יום מושלם!', 'כל המשימות של היום הושלמו 🥇'] };
let celT;
function celebrate(kind, extra) {
  const c = CEL[kind]; $('#celImg').src = 'img/cast/' + kind + '.png'; $('#celTitle').textContent = c[0]; $('#celText').textContent = extra || c[1];
  const o = $('#celebrate'); o.classList.add('show'); SND.tada(); buddy('proud', '', 'jump');
  setTimeout(() => { burst(innerWidth * .15, innerHeight, 90, true); burst(innerWidth * .85, innerHeight, 90, true); }, 150);
  setTimeout(() => burst(innerWidth / 2, innerHeight, 70, true), 600);
  setTimeout(() => $('#celClose').focus(), 50); clearTimeout(celT); celT = setTimeout(closeCel, 9000);
}
const closeCel = () => $('#celebrate').classList.remove('show');
$('#celClose').onclick = closeCel; $('#celebrate').onclick = e => { if (e.target.id === 'celebrate' || e.target.id === 'confetti') closeCel(); };
function addPoints(n) { const before = S.points; S.points += n; save(); return Math.floor(S.points / 50) > Math.floor(before / 50); }
/* small win: sparks where you clicked + the brain cheers; bigger wins open the celebration */
function taskDone(t, x, y) {
  S.wins.push({ t: t.t, d: fG.format(today()) });
  const treat = addPoints(10); SND.ding(); burst(x, y, 34);
  const all = dayTasks(today()), sh = all.filter(z => (z.shift || 'm') === (t.shift || 'm'));
  if (all.length >= 3 && all.every(z => z.done)) return setTimeout(() => celebrate('medal'), 450);
  if (sh.length >= 2 && sh.every(z => z.done)) return setTimeout(() => celebrate('trophy', 'סגרת את כל משימות ה' + ((t.shift || 'm') === 'e' ? 'ערב' : 'בוקר') + ' 🏆'), 450);
  if (treat) return setTimeout(() => celebrate('gift'), 450);
  buddy(rnd(['eureka', 'proud']), rnd(SAY.done), rnd(['cheer', 'thumb', 'jump']));
  notifyMe('כל הכבוד!', 'עוד משימה הושלמה');
}

/* ---------- tasks ---------- */
const CHECK = '<svg viewBox="0 0 40 38"><path d="M6 20 L15 29 L34 6" fill="none" stroke="var(--c5)" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
// the basket (shift 'b'): open basket tasks from earlier days move to today, once a day
let basketDay = '';
function carryBasket() { const k = key(today()); if (basketDay === k) return; basketDay = k; const L = S.tasks[k] = S.tasks[k] || []; let moved = 0;
  Object.keys(S.tasks).forEach(dk => { if (dk >= k) return; const keep = []; S.tasks[dk].forEach(x => { if (!x.done && x.kind !== 'event') { if (x.shift !== 'b') x.moved = (x.moved || 0) + 1; x.shift = 'b'; x.time = ''; L.push(x); moved++; } else keep.push(x); }); S.tasks[dk] = keep; });
  if (moved) save(); }
const dayTasks = d => { if (key(d) === key(today())) carryBasket(); return (S.tasks[key(d)] = S.tasks[key(d)] || []); };
const SHL = { m: '☀️ לבוקר', e: '🌙 לערב', b: '🧺 לסל' };
const SQI = '<i class="sq-ico" aria-hidden="true"></i>';
html.classList.toggle('g-m', isM());
const ACORN = '<img class="acorn" src="img/acorn.png" alt="" aria-hidden="true">';
function taskLi(t) { const sh = t.shift || 'm';
  return `<li data-id="${t.id}" class="${t.done ? 'done' : ''}"><button class="box" data-act="toggle" aria-label="סימון ${esc(t.t)}" aria-pressed="${!!t.done}">${CHECK}</button>
    <i class="dot cat-${t.cat}"></i>${t.shift === 'b' ? ACORN : ''}<span class="txt">${esc(t.t)}</span>${t.energy ? `<span class="energy">${t.energy.split(' ')[0]}</span>` : ''}${t.est ? `<button class="energy est-b" data-act="estEdit" title="שינוי הזמן" aria-label="שינוי הזמן: ${t.est} דקות">${t.est} דק' ✎</button>` : ''}
    <span class="mv">${Object.keys(SHL).filter(s => s !== sh).map(s => `<button class="btn small ghost" data-act="mvTo" data-sh="${s}">${SHL[s]}</button>`).join('')}</span><button class="btn small ghost mvb" data-act="mvOpen" aria-expanded="false" aria-label="העברת ${esc(t.t)}" title="העברה לבוקר / ערב / סל">⇄</button>
    <button class="btn small ghost" data-act="del" aria-label="מחיקת ${esc(t.t)}">✕</button></li>`;
}

/* ---------- timer (the card and focus mode share it) ---------- */
const T = { total: 25 * 60, left: 25 * 60, run: false, id: null };
function drawTimer() {
  const txt = pad(Math.floor(T.left / 60)) + ':' + pad(T.left % 60), f = 1 - T.left / T.total, lab = T.run ? 'עצירה' : 'התחלה';
  const a = $('#timerArc'); if (a) { a.style.strokeDashoffset = 276.5 * f; $('#timerTxt').textContent = txt; $('#timerBtn').textContent = lab; $('#timer').classList.toggle('run', T.run); }
  $('#fzArc').style.strokeDashoffset = 289 * f; $('#fzTxt').textContent = txt; $('#fzBtn').textContent = lab;
  document.title = T.run ? txt + ' · הלו"ז שלי' : 'הלו"ז שלי';
}
function setTimer(min, start) { clearInterval(T.id); T.total = T.left = min * 60; T.run = false; if (start) toggleTimer(); drawTimer(); }
function toggleTimer() {
  T.run = !T.run; clearInterval(T.id); SND.pop();
  if (T.run) T.id = setInterval(() => { T.left--; if (typeof trackSpent === "function") trackSpent(); if (T.left <= 0) { T.left = 0; T.run = false; clearInterval(T.id); celebrate('stopwatch'); notifyMe('הזמן נגמר', 'זמן לעצור רגע ולבחור מה הלאה'); } drawTimer(); }, 1000);
  drawTimer();
}

/* ---------- notifications ---------- */
function notifyMe(title, body) {
  if (!('Notification' in window) || Notification.permission !== 'granted' || !document.hidden) return;
  if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(r => r.showNotification(title, { body, icon: SQP() + 'stand-caring.png', lang: 'he', dir: 'rtl' }));
  else new Notification(title, { body, icon: SQP() + 'stand-caring.png' });
}

/* ---------- motion helpers ---------- */
// titles write themselves letter by letter
function splitText(el) { if (!el) return; const t = G(el.textContent); el.setAttribute('aria-label', t); let i = 0;
  el.innerHTML = t.split(' ').map(w => '<span style="display:inline-block;white-space:nowrap" aria-hidden="true">' + [...w].map(ch => `<span class="lt" style="--i:${i++}">${esc(ch)}</span>`).join('') + '</span>').join(' '); }
// cards come in one after another
// cards come in one after another; the ones below the fold wait and rise in as you scroll to them
let revealIO = 'IntersectionObserver' in window ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); revealIO.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' }) : null;
const stagger = () => $$('#page .card, #page .sticky-wrap, #page .steps>li, #page .week .d, #page .month .c, #page .dream').forEach((e, i) => {
  e.style.setProperty('--n', Math.min(i, 16));
  if (revealIO && html.dataset.motion === 'full' && e.getBoundingClientRect().top > innerHeight * .92) { e.classList.add('rv'); e.style.setProperty('--col', e.parentNode.classList.contains('month') ? [...e.parentNode.children].indexOf(e) % 7 : 0); revealIO.observe(e); }
});
// numbers roll up
function countUp(el, to) { if (!el) return; if (html.dataset.motion === 'off') { el.textContent = to; return; } const t0 = performance.now(), from = 0;
  (function f(t) { const p = Math.min(1, (t - t0) / 900), e = 1 - Math.pow(1 - p, 3); el.textContent = Math.round(from + (to - from) * e); if (p < 1) requestAnimationFrame(f); })(t0); }
// the coloured pill slides under the active tab
function movePill() { const a = $('#dock .on'), p = $('#pill'); if (!a) { p.style.opacity = 0; return; } p.style.opacity = 1; p.style.left = a.offsetLeft + 'px'; p.style.width = a.offsetWidth + 'px'; }
addEventListener('resize', movePill);
// cards lean toward the mouse with a soft light
let tiltEl = null;
document.addEventListener('pointermove', e => {
  const c = html.dataset.motion === 'full' && e.pointerType === 'mouse' ? e.target.closest('.tilt') : null;
  if (tiltEl && tiltEl !== c) { tiltEl.style.transform = ''; tiltEl = null; }
  if (!c) return; tiltEl = c; const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height;
  c.style.transform = `perspective(1000px) rotateX(${(.5 - y) * 5}deg) rotateY(${(x - .5) * 6}deg) translateY(-4px)`;
  c.style.setProperty('--mx', x * 100 + '%'); c.style.setProperty('--my', y * 100 + '%');
}, { passive: true });
// ripple on every button
document.addEventListener('pointerdown', e => { const b = e.target.closest('.btn'); if (!b || html.dataset.motion === 'off') return;
  const r = b.getBoundingClientRect(), s = document.createElement('span'), d = Math.max(r.width, r.height);
  s.className = 'rip'; s.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`; b.appendChild(s); setTimeout(() => s.remove(), 650); });

/* ---------- screens ---------- */
let wkOff = 0, moOff = 0;
const hm = m => Math.floor(m / 60) + ':' + pad(m % 60);
const HL = (s = '#hoursLeft') => $(s) || document.createElement('div');   // parts of "now" that may not be on the screen
const R = {
  now() {
    const t = dayTasks(today()), open = t.filter(x => !x.done), cur = t.find(x => x.id === S.current && !x.done);
    if (cur) { $('#nowTask').textContent = cur.t; $('#nowSub').textContent = 'אפשר להתחיל בטיימר, אפילו רק ל־5 דקות'; }
    const sh = shiftNow();
    if (!sh) HL().innerHTML = 'כדי לראות כמה זמן נשאר — {הגדירי|הגדר} שעות משמרת <a href="#settings">בהגדרות</a>';
    else if (sh.state === 'in') { const planned = open.filter(x => (x.shift || 'm') === sh.id).reduce((s, x) => s + (+x.est || 0), 0), free = Math.max(0, sh.left - planned);
      HL().innerHTML = `נשארו במשמרת ה${sh.name} <b>${hm(sh.left)}</b>` + (planned ? `<span class="note">${hm(planned)} מתוכננות · ${hm(free)} פנויות</span>` : ''); }
    else if (sh.state === 'before') HL().innerHTML = `משמרת ה${sh.name} מתחילה בעוד <b>${hm(sh.until)}</b>` + (sh.id === 'e' ? 'זמן להפסקה 💛' : '');
    else HL().innerHTML = 'סיימת את היום <b>💛</b>מחר {ממשיכה|ממשיך}';
    if (today().getDay() >= 4 && S.settings.city) shabbatTimes(fridayOf(today())).then(r => { const e = $('#shabbatNow'); if (r && r.in && e) e.textContent = `🕯️ הדלקת נרות ביום שישי: ${r.in}`; });
    const st = S.settings, bar = (id, icon, nm, a, b) => { const l = t.filter(x => (x.shift || 'm') === id), d = l.filter(x => x.done).length, p = l.length ? Math.round(d / l.length * 100) : 0;
      return `<div style="margin:12px 0"><div style="display:flex;justify-content:space-between;font-size:16px"><b>${icon} ${nm}</b><span class="note">${a ? '<bdi dir="ltr">' + a + '–' + (b || '') + '</bdi> · ' : ''}${l.length ? d + ' מתוך ' + l.length : 'אין משימות'}</span></div><div class="track"><i data-w="${p}" style="width:0;background:${id === 'm' ? 'var(--c2)' : 'var(--c4)'}"></i></div></div>`; };
    HL('#shiftBars').innerHTML = bar('m', '☀️', 'בוקר', st.mStart, st.mEnd) + bar('e', '🌙', 'ערב', st.eStart, st.eEnd);
    setTimeout(() => $$('#shiftBars i').forEach(i => i.style.width = i.dataset.w + '%'), 400);
    HL('#dumpList').innerHTML = S.dump.map((d, i) => `<li>${esc(d)} <button class="btn small ghost" data-act="undump" data-i="${i}" aria-label="הסרה">✕</button></li>`).join('');
    drawTimer();
  },
  day() {
    const all = dayTasks(today()), st = S.settings;
    $('#dayTasksM').innerHTML = all.filter(x => (x.shift || 'm') === 'm').map(taskLi).join('') || '<li class="note">עוד אין משימות לבוקר</li>';
    $('#dayTasksE').innerHTML = all.filter(x => x.shift === 'e').map(taskLi).join('') || '<li class="note">עוד אין משימות לערב</li>';
    $('#dayTasksB').innerHTML = all.filter(x => x.shift === 'b').map(taskLi).join('') || '<li class="note">סל המשימות ריק. משימה שאין לה זמן קבוע? {שימי|שים} אותה כאן</li>';
    $('#mHours').innerHTML = st.mStart ? '<bdi dir="ltr">' + st.mStart + '–' + (st.mEnd || '') + '</bdi>' : ''; $('#eHours').innerHTML = st.eStart ? '<bdi dir="ltr">' + st.eStart + '–' + (st.eEnd || '') + '</bdi>' : '';
    const cur = shiftNow(); if (cur && cur.id === 'e') $('#taskShift').value = 'e';
    const m = S.morning[key(today())]; if (m && m.treat) $('#todayTreat').textContent = '🎁 ' + m.treat;
  },
  week() {
    const sun = addDays(today(), -today().getDay() + wkOff * 7);
    $('#weekRange').textContent = fG.format(sun) + ' – ' + fG.format(addDays(sun, 6));
    $('#weekGrid').innerHTML = [0, 1, 2, 3, 4, 5, 6].map(i => { const d = addDays(sun, i), t = S.tasks[key(d)] || [];
      return `<div class="d ${key(d) === key(today()) ? 'today' : ''} ${i === 6 ? 'shabbat' : ''}" data-k="${key(d)}"><h3>${DAYS[i]}</h3><div class="g">${gem(heb(d).d)} ${fHM.format(d)} · ${d.getDate()}/${d.getMonth() + 1}</div>
        <ul>${t.map(x => `<li style="${x.done ? 'text-decoration:line-through;opacity:.6' : ''}"><i class="dot cat-${x.cat}"></i>${esc(x.t)}</li>`).join('')}</ul>${i >= 5 ? '<div class="sh"></div>' : ''}</div>`; }).join('');
    stagger();
    if (!S.settings.city) $('#weekGrid .d.shabbat .sh').innerHTML = 'זמני שבת: {בחרי|בחר} עיר <a href="#settings">בהגדרות</a>';
    else shabbatTimes(addDays(sun, 5)).then(r => { if (!r) return; const f = $('#weekGrid [data-k="' + key(addDays(sun, 5)) + '"] .sh'), s = $('#weekGrid .d.shabbat .sh');
      if (f && r.in) f.textContent = '🕯️ הדלקת נרות ' + r.in; if (s) s.textContent = (r.parasha ? r.parasha + ' · ' : '') + (r.out ? 'מוצ"ש ' + r.out : ''); });
  },
  month() {
    const mStart = d => addDays(d, 1 - heb(d).d), mLen = s => { let n = 0; while (n < 31 && heb(addDays(s, n)).d === n + 1) n++; return n; };
    let start = mStart(today());
    for (let i = 0; i < Math.abs(moOff); i++) start = moOff > 0 ? addDays(start, mLen(start)) : mStart(addDays(start, -1));
    const n = mLen(start), last = addDays(start, n - 1);
    $('#monthTitle').textContent = fHM.format(start) + ' ' + gem(heb(start).y); splitText($('#monthTitle'));
    $('#monthSub').textContent = fGM.format(start) === fGM.format(last) ? fGM.format(start) + ' ' + last.getFullYear() : fGM.format(start) + ' – ' + fGM.format(last) + ' ' + last.getFullYear();
    let h = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'].map(w => `<div class="w">${w}</div>`).join('');
    for (let i = 0; i < start.getDay(); i++) h += '<div></div>';
    for (let i = 0; i < n; i++) { const d = addDays(start, i), t = S.tasks[key(d)] || [];
      h += `<div class="c ${key(d) === key(today()) ? 'today' : ''} ${d.getDay() === 6 ? 'sh' : ''}">${gem(i + 1)}<span class="g">${d.getDate()}${t.length ? ' · ' + t.filter(x => x.done).length + '/' + t.length : ''}</span></div>`; }
    $('#monthGrid').innerHTML = h; stagger();
  },
  dreams() {
    $('#dreamList').innerHTML = S.dreams.map(d => `<div class="dream" data-id="${d.id}"><img class="grow" src="img/cast/plant${(d.p || 0) >= 100 ? '' : '-calm'}.png" alt="" style="transform:scale(${.45 + (d.p || 0) / 180})">
      <div class="body"><h2>${esc(d.t)}</h2><div class="bar"><i data-w="${d.p || 0}" style="width:0"></i></div>
      <div class="btns"><button class="btn small" data-act="dreamUp">+10% התקדמתי</button><button class="btn small ghost" data-act="dreamDel" aria-label="מחיקת החלום">✕</button><span class="note">${d.p || 0}%</span></div></div></div>`).join('')
      || '<div class="card"><div class="hand big">עוד אין חלומות.</div><div class="note">מה הדבר שהכי היית רוצה שיקרה השנה?</div></div>';
    setTimeout(() => $$('#dreamList .bar i').forEach(i => i.style.width = i.dataset.w + '%'), 350);
  },
  morning() {
    const m = S.morning[key(today())] || {};
    const all = [...S.treats.day, ...S.treats.week].map(x => x.t);
    $('#treatChips').innerHTML = (all.length ? all : ['כוס קפה בשקט', '10 דקות ספר', 'שיר שאני {אוהבת|אוהב}']).map(t => `<button class="chip ${m.treat === t ? 'on' : ''}">${esc(t)}</button>`).join('');
    $$('[data-pick]').forEach(g => $$('.chip', g).forEach(c => c.classList.toggle('on', m[g.dataset.pick] === c.textContent)));
    $$('[data-m]').forEach(i => i.value = m[i.dataset.m] || '');
  },
  review() { $('#winList').innerHTML = S.wins.slice().reverse().map(w => `<li><span class="txt">⭐ ${esc(w.t)}</span><span class="energy">${w.d}</span></li>`).join('') || '<li class="note">ההצלחות יופיעו כאן לבד, בכל פעם {שאת מסמנת|שאתה מסמן} משימה</li>'; },
  treats() {
    countUp($('#points'), S.points); const r = S.points % 50;
    setTimeout(() => $('#ptsBar').style.width = (r / 50 * 100) + '%', 300); $('#ptsNext').textContent = 'עוד ' + (50 - r) + ' נקודות לפינוק הבא';
    $$('[data-treats]').forEach(u => u.innerHTML = S.treats[u.dataset.treats].map((t, i) => `<li><span class="txt">🎁 ${esc(t.t)}</span><button class="btn small ghost" data-act="delTreat" data-k="${u.dataset.treats}" data-i="${i}" aria-label="מחיקה">✕</button></li>`).join(''));
  },
  settings() {
    cityOptions($('[data-s="city"]'));
    $$('[data-s]').forEach(i => i.value = S.settings[i.dataset.s] || (i.tagName === 'SELECT' ? i.options[0].value : ''));
    $('#palChips').innerHTML = PALS.map((p, i) => `<button class="chip ${i === (S.settings.palette || 0) ? 'on' : ''}" data-pal="${i}" aria-label="פלטה ${i + 1}" style="display:flex;gap:3px;padding:6px 10px">${p.map(c => `<i style="width:18px;height:18px;border-radius:50%;background:${c};border:1px solid #0001"></i>`).join('')}</button>`).join('');
    $$('[data-seg]').forEach(g => $$('.chip', g).forEach(c => c.classList.toggle('on', c.dataset.v === html.dataset[g.dataset.seg])));
    $('#notifyState').textContent = !('Notification' in window) ? '' : Notification.permission === 'granted' ? '✓ מופעלות' : Notification.permission === 'denied' ? 'חסומות בדפדפן' : '';
  }
};

/* ---------- router with a cinematic change ---------- */
let first = true;
function render() {
  let name = (location.hash || '#day').slice(1); if (name === 'now') name = 'day'; const tpl = $('#t-' + name) || $('#t-day');
  $('#page').innerHTML = ''; $('#page').appendChild(tpl.content.cloneNode(true));
  $$('[data-today]').forEach(e => e.textContent = dateLine(today()));
  $$('#page h1.split').forEach(splitText);
  $$('#dock a').forEach(a => { const on = a.getAttribute('href') === '#' + name; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });

  (R[name] || R.day)(); addTicker(); scrollTo(0, 0); html.classList.remove('dock-away'); stagger(); movePill(); if (typeof onScroll === 'function') requestAnimationFrame(onScroll);
  if (!first) { $('#page').focus({ preventScroll: true }); if (SAY.screen[name] && Math.random() < .5) buddy('curious', rnd(SAY.screen[name]), rnd(['point', 'wave', 'think'])); }
  first = false;
}
function show() { SND.swish(); if (document.startViewTransition && html.dataset.motion !== 'off') document.startViewTransition(render); else render(); }
// the new screen opens as a circle from where you clicked
document.addEventListener('click', e => { if (e.target.closest('a[href^="#"], [data-act=morningDone]')) { html.style.setProperty('--vx', e.clientX + 'px'); html.style.setProperty('--vy', e.clientY + 'px'); } }, true);
addEventListener('hashchange', show);
$$('#dock a').forEach(a => { a.setAttribute('aria-label', a.textContent.trim()); a.title = a.textContent.trim() + ' (' + a.dataset.key + ')'; });

/* ---------- focus mode ---------- */
function openFocus() { const t = dayTasks(today()).find(x => x.id === S.current && !x.done); $('#fzTask').textContent = t ? t.t : 'מה הדבר שלך עכשיו?';
  $('#focus').classList.add('show'); SND.soft(); drawTimer(); setTimeout(() => $('#fzBtn').focus(), 60); }
const closeFocus = () => $('#focus').classList.remove('show');
$("#focusBtn").onclick = () => openFocus(); $('#focusClose').onclick = closeFocus;
$('#soundBtn').onclick = () => { S.settings.sound = html.dataset.sound === 'off' ? 'on' : 'off'; save(); applyLook(); SND.ding(); buddy('caring', S.settings.sound === 'off' ? 'שקט 🤫' : 'צלילים פועלים 🎵'); if (location.hash === '#settings') R.settings(); };
$('#helpBtn').onclick = () => $('#help').showModal();

/* ---------- big countdown 5..1 ---------- */
function countdown() {
  let n = 5; const d = document.createElement('div'); d.className = 'count'; d.setAttribute('aria-live', 'assertive'); document.body.appendChild(d);
  const step = () => { d.innerHTML = '<b>' + (n > 0 ? n : 'קדימה!') + '</b>'; n > 0 ? SND.tick() : SND.go();
    if (n === 0) { burst(innerWidth / 2, innerHeight / 2, 50); buddy('eureka', 'יאללה! 🚀', 'jump'); if (!T.run) toggleTimer(); setTimeout(() => d.remove(), 900); return; } n--; setTimeout(step, 900); };
  step();
}

/* ---------- all clicks ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act],[data-min],[data-pal],.chip'); if (!el) return;
  const a = el.dataset.act, li = el.closest('[data-id]');
  if (el.dataset.min) { SND.pop(); return setTimer(+el.dataset.min); }
  if (el.dataset.pal) { S.settings.palette = +el.dataset.pal; S.settings.palMode = 'manual'; save(); applyLook(); SND.ding(); return R.settings(); }
  const seg = el.closest('[data-seg]');
  if (seg) { S.settings[seg.dataset.seg] = el.dataset.v; save(); applyLook(); SND.pop(); return R.settings(); }
  if (el.classList.contains('chip') && !a) {               // morning ritual choices
    const g = el.closest('[data-pick]'), m = S.morning[key(today())] = S.morning[key(today())] || {};
    if (g) m[g.dataset.pick] = el.textContent; else if (el.closest('#treatChips')) m.treat = el.textContent;
    save(); SND.pop(); return R.morning();
  }
  switch (a) {
    case 'addTask': { const t = $('#taskIn').value.trim(); if (!t) return; dayTasks(today()).push({ id: uid(), t, time: $('#taskTime').value, shift: $('#taskShift').value, cat: $('#taskCat').value, energy: $('#taskEnergy').value, est: $('#taskEst').value }); save(); R.day();
      const nl = $$('#dayTasksM li, #dayTasksE li').find(x => x.querySelector('.txt') && x.querySelector('.txt').textContent === t); if (nl) nl.classList.add('pop'); SND.pop(); $('#taskIn').value = ''; $('#taskIn').focus(); break; }
    case 'toggle': { const t = dayTasks(today()).find(x => x.id === li.dataset.id); t.done = !t.done; save(); li.classList.toggle('done', t.done); el.setAttribute('aria-pressed', t.done);
      if (t.done) { const r = el.getBoundingClientRect(); taskDone(t, r.left + r.width / 2, r.top + r.height / 2); } break; }
    case 'del': { li.style.transition = 'opacity .3s, transform .3s'; li.style.opacity = 0; li.style.transform = 'translateX(-30px)'; SND.swish();
      setTimeout(() => { S.tasks[key(today())] = dayTasks(today()).filter(x => x.id !== li.dataset.id); save(); R.day(); }, 280); break; }
    case 'pick': { if (!$('#nowTask')) { location.hash = '#now'; setTimeout(() => $('[data-act=pick]') && $('[data-act=pick]').click(), 700); break; }
      const cs = shiftNow(), all = dayTasks(today()).filter(x => !x.done), inShift = all.filter(x => cs && (x.shift || 'm') === cs.id), bask = all.filter(x => x.shift === 'b'), o0 = inShift.length ? inShift : bask.length ? bask : all, o = lowOn() && o0.some(easy) ? o0.filter(easy) : lowOn() && all.some(easy) ? all.filter(easy) : o0;
      if (!o.length) { buddy('curious', 'אין משימות פתוחות להיום. נוסיף אחת?', 'think'); break; }
      // a little slot-machine before the choice lands
      const box = $('#nowTask'); let k = 0; buddy('focused', 'רגע, בוחר…', 'think');
      const spin = setInterval(() => { box.textContent = rnd(o).t; SND.tick(); if (++k > 9) { clearInterval(spin); const t = rnd(o); S.current = t.id; save(); R.now(); box.classList.remove('land'); void box.offsetWidth; box.classList.add('land'); SND.go(); buddy('eureka', 'בחרתי: ' + t.t, 'point'); } }, 90);
      break; }
    case 'five': setTimer(5, true); buddy('focused', rnd(SAY.push), 'thumb'); break;
    case 'countdown': countdown(); break;
    case 'doneNow': { const t = dayTasks(today()).find(x => x.id === S.current); if (!t) { buddy('curious', 'איזו משימה סיימת? {בחרי|בחר} אותה מהרשימה או ב"{תבחרי|תבחר} בשבילי"', 'think', true); return; } if (t) { t.done = true; S.wins.push({ t: t.t, d: fG.format(today()) }); } S.current = null; const treat = addPoints(10); save(); closeFocus();
      celebrate(treat ? 'gift' : 'stars', t ? '"' + t.t + '" — סגור ⭐' : null); if ($('#nowTask')) { R.now(); $('#nowTask').textContent = 'מה הלאה?'; } break; }
    case 'timerToggle': toggleTimer(); break;
    case 'dump': { const v = $('#dumpIn').value.trim(); if (v) { S.dump.push(v); save(); R.now(); SND.pop(); buddy('caring', 'רשמתי. אפשר לשחרר 🍃'); $('#dumpIn').focus(); } break; }
    case 'undump': S.dump.splice(+el.dataset.i, 1); save(); R.now(); SND.swish(); break;
    case 'lost': $('#helpBox').innerHTML = '<h3>רגע, {עוצרת|עוצר}:</h3><ol class="note"><li>מה ניסיתי לעשות לפני דקה?</li><li>האם זה הדבר הכי חשוב עכשיו?</li><li>מה הצעד הכי קטן שאפשר לעשות ב־2 דקות?</li></ol>'; buddy('empathetic', 'זה קורה. {בואי|בוא} נחזור לאט', 'heart'); break;
    case 'breathe': { $('#helpBox').innerHTML = '<div class="breath"><i></i><b id="br">שאיפה…</b></div>'; let i = 0; const st = ['שאיפה…', '{מחזיקה|מחזיק}…', 'נשיפה…', '{מחכה|מחכה}…']; SND.soft();
      const iv = setInterval(() => { const b = $('#br'); if (!b || ++i >= 16) { clearInterval(iv); if (b) b.textContent = 'יופי. {ממשיכה|ממשיך} 💛'; return; } b.textContent = st[i % 4]; }, 4000); buddy('empathetic', rnd(SAY.calm), 'sit'); break; }
    case 'weak': $('#helpBox').innerHTML = '<div class="hand big">היום מספיקה משימה אחת. בלי אשמה 💛</div><div class="note">{בחרי|בחר} את הקלה ביותר — וזה ייחשב יום מוצלח.</div>'; buddy('empathetic', 'יום חלש זה גם יום', 'heart'); break;
    case 'freed': $('#helpBox').innerHTML = '<div class="label">כמה דקות התפנו?</div><div class="btns">' + [10, 20, 30, 60].map(m => `<button class="btn small soft" data-act="freedN" data-m="${m}">${m}</button>`).join('') + '</div>'; break;
    case 'freedN': { const m = +el.dataset.m, fit = dayTasks(today()).filter(x => !x.done && +x.est && +x.est <= m);
      $('#helpBox').innerHTML = fit.length ? '<h3>מתאים ל־' + m + ' דקות:</h3><ul class="note">' + fit.map(x => `<li>${esc(x.t)} (${x.est} דק')</li>`).join('') + '</ul>' : '<div class="note">אין משימה עם הערכת זמן שמתאימה. אולי פינוק קטן? 🎁</div>'; break; }
    case 'wkPrev': wkOff--; SND.swish(); R.week(); break; case 'wkNext': wkOff++; SND.swish(); R.week(); break; case 'wkNow': wkOff = 0; R.week(); break;
    case 'moPrev': moOff--; SND.swish(); R.month(); break; case 'moNext': moOff++; SND.swish(); R.month(); break; case 'moNow': moOff = 0; R.month(); break;
    case 'addDream': { const v = $('#dreamIn').value.trim(); if (v) { S.dreams.push({ id: uid(), t: v, p: 0 }); save(); R.dreams(); stagger(); SND.ding(); buddy('eureka', 'איזה חלום יפה ✨', 'cheer'); } break; }
    case 'dreamUp': { const d = S.dreams.find(x => x.id === li.dataset.id); d.p = Math.min(100, (d.p || 0) + 10); save(); R.dreams();
      if (d.p === 100) celebrate('plant', '"' + d.t + '" — התגשם 🌱'); else { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top, 20); SND.ding(); buddy('eureka', 'עוד צעד לחלום!', 'thumb'); } break; }
    case 'dreamDel': S.dreams = S.dreams.filter(x => x.id !== li.dataset.id); save(); R.dreams(); break;
    case 'morningDone': { const m = S.morning[key(today())] = S.morning[key(today())] || {}; $$('[data-m]').forEach(i => m[i.dataset.m] = i.value);
      ['t1', 't2', 't3'].forEach(k => { if (m[k] && !dayTasks(today()).some(x => x.t === m[k])) dayTasks(today()).push({ id: uid(), t: m[k], cat: 'me', shift: 'm' }); });
      save(); celebrate('battery'); location.hash = '#now'; break; }
    case 'addWin': { const v = $('#winIn').value.trim(); if (v) { S.wins.push({ t: v, d: fG.format(today()) }); save(); R.review(); SND.ding(); } break; }
    case 'addTreat': { const k = el.dataset.k, i = $(`[data-tin="${k}"]`), v = i.value.trim(); if (v) { S.treats[k].push({ t: v }); save(); R.treats(); SND.pop(); } break; }
    case 'delTreat': S.treats[el.dataset.k].splice(+el.dataset.i, 1); save(); R.treats(); break;
    case 'notify': if ('Notification' in window) Notification.requestPermission().then(() => R.settings()); break;
  }
});

/* ---------- keyboard ---------- */
document.addEventListener('keydown', e => {
  const tg = e.target.matches ? e.target : document.body, typing = tg.matches('input, select, textarea, [contenteditable]');
  if (e.key === 'Enter' && typing) { const m = { taskIn: 'addTask', dumpIn: 'dump', dreamIn: 'addDream', winIn: 'addWin' }[e.target.id];
    if (m) $(`[data-act="${m}"]`).click(); if (e.target.dataset.tin) e.target.nextElementSibling.click(); return; }
  if (e.key === 'Escape') { if ($('#celebrate.show')) return closeCel(); if ($('#focus.show')) return closeFocus(); return; }
  if (typing || e.ctrlKey || e.metaKey || e.altKey || $('dialog[open]')) return;
  const k = e.key.toLowerCase(), code = e.code;
  const go = h => { location.hash = h; };
  if ('1234567890'.includes(e.key) && e.key.length === 1) return go(['#memory', '#day', '#day', '#week', '#month', '#dreams', '#morning', '#review', '#treats', '#settings'][+e.key]);
  if (code === 'KeyN') { e.preventDefault(); if ($('#taskIn')) $('#taskIn').focus(); else { go('#day'); setTimeout(() => $('#taskIn') && $('#taskIn').focus(), 800); } return; }
  if (code === 'KeyP') return $('[data-act=pick]') ? $('[data-act=pick]').click() : (go('#now'), setTimeout(() => $('[data-act=pick]') && $('[data-act=pick]').click(), 800));
  if (code === 'KeyF') return $('#focus.show') ? closeFocus() : openFocus();
  if (code === 'KeyB') return go('#morning');
  if (code === 'KeyM') return $('#soundBtn').click();
  if (e.key === '?' || (e.shiftKey && code === 'Slash')) return $('#help').showModal();
  if (e.key === ' ' && !tg.matches('button, a, [role=button]')) { e.preventDefault(); toggleTimer(); }
});
document.addEventListener('change', e => {
  const i = e.target;
  if (i.dataset.s) { S.settings[i.dataset.s] = i.value; save(); if (['palMode', 'theme'].includes(i.dataset.s)) applyLook(); }
  if (i.id === 'songs') { const files = [...i.files]; let k = 0; const p = $('#player'); const play = () => { if (k < files.length) { p.src = URL.createObjectURL(files[k++]); p.play(); } }; p.onended = play; play(); }
});

/* ---------- first visit: every user sets her own hours and city ---------- */
function welcome() {
  if (S.settings.mStart || S.settings.eStart) return false;
  const d = $('#welcome'); cityOptions($('[data-w="city"]'));
  $('#welcomeGo').onclick = () => { $$('[data-w]', d).forEach(i => S.settings[i.dataset.w] = i.value); save(); d.close(); applyLook(); show();
    burst(innerWidth / 2, innerHeight / 3, 60); SND.tada(); buddy('proud', 'נעים מאוד' + (S.settings.name ? ', ' + S.settings.name : '') + '! 💛', 'wave'); };
  d.showModal(); return true;
}

/* =====================================================================
   the animated characters (layered drawings) — used across the screens
   ===================================================================== */
const AP = 'img/anim/';
let chN = 0;
const shine = (dir) => { const n = ++chN; return `<svg class="shn" viewBox="0 0 1254 1254"><defs><mask id="m${n}" style="mask-type:alpha"><image href="${AP}${dir}/base-0.png" width="1254" height="1254"/></mask><linearGradient id="g${n}" x1="0" x2="1" gradientTransform="rotate(20 .5 .5)"><stop offset="0" stop-color="#fffef0" stop-opacity="0"/><stop offset=".5" stop-color="#fffef0" stop-opacity=".85"/><stop offset="1" stop-color="#fffef0" stop-opacity="0"/></linearGradient></defs><g mask="url(#m${n})"><rect class="band" x="-500" y="0" width="420" height="1254" fill="url(#g${n})"/></g></svg>`; };
const CHARS = {
  stopwatch: d => `<img data-base="${d}/base-"><img class="hand" src="${d}/hand.png"><img src="${d}/cap.png">`,
  alarm: d => `<img data-base="${d}/base-"><img class="hand" src="${d}/hand.png"><img src="${d}/cap.png">`,
  hourglass: d => `<img data-base="${d}/base-"><img class="top" src="${d}/sandtop.png"><img class="bot" src="${d}/sandbot.png"><svg class="stream" viewBox="0 0 1254 1254"><line x1="627" y1="632" x2="627" y2="900" stroke="#3f7fae" stroke-width="10" stroke-linecap="round"/></svg>`,
  battery: d => `<img data-base="${d}/base-"><img class="red" data-red="${d}/red-"><img src="${d}/seg89.png"><img class="empty" src="${d}/empty.png"><img data-face="${d}/face-">`,
  plant: d => `<img data-base="${d}/base-"><div class="lay sway"><img class="ll" src="${d}/leafLL.png"><img class="rl" src="${d}/leafRL.png"><img class="ul" src="${d}/leafUL.png"><img class="ur" src="${d}/leafUR.png"><img class="stem" src="${d}/stem.png"></div><img src="${d}/soilFront.png">`,
  gift: d => `<svg viewBox="0 0 1254 1254"><polygon points="168,520 658,365 1090,515 600,670" fill="#d9ad74" stroke="#50290d" stroke-width="8" stroke-linejoin="round"/><polygon points="230,530 658,400 1030,515 600,640" fill="#a8733c" opacity=".35"/></svg><img class="stars" src="${AP}extra/stars.png"><img data-base="${d}/base-"><img data-rb="${d}/ribbonBody-"><img class="lid" src="${d}/lidS.png"><img class="rl" src="${d}/bow.png">`,
  checklist: d => `<img data-base="${d}/base-"><img class="chk" src="${d}/check1.png"><img class="chk" src="${d}/check2.png"><img class="chk" src="${d}/check3.png"><img class="pen" src="${d}/pencil.png">`,
  planner: d => { const P = [[303, 510], [494, 510], [303, 674], [494, 674], [303, 832], [494, 832], [757, 510], [948, 510], [757, 674], [948, 674], [757, 832]];
    return `<img data-base="${d}/base-"><img class="pheart" src="${d}/heart.png"><img class="pstar" src="${d}/star.png"><svg class="mk" viewBox="0 0 1254 1254">${P.map(p => `<path pathLength="1" d="M${p[0] - 30} ${p[1] + 2} l20 22 l42 -46" fill="none" stroke="#4e3a2c" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>`).join('')}</svg>`; },
  notebook: d => { const L = [364, 416, 468, 520]; const ink = L.map((v, k) => { const x0 = 470, x1 = k === 3 ? 720 : 900; let p = ''; for (let x = x0; x <= x1; x += 6) { const y = v - .125 * (x - 600) - 14 + Math.sin(x / 9) * 6 * (Math.sin(x / 37) > -.3 ? 1 : .2); p += (x === x0 ? 'M' : 'L') + x + ' ' + y.toFixed(1) + ' '; }
      return `<path pathLength="1" d="${p}" fill="none" stroke="#3d5f86" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`; }).join('');
    return `<img data-base="${d}/base-"><svg class="ink" viewBox="0 0 1254 1254">${ink}</svg><img class="cover" src="${d}/cover.png">`; },
  pencil: d => `<svg class="scrib" viewBox="0 0 1254 1254"><path pathLength="1" d="M405 1200 q18 -34 36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 0 t36 -4" fill="none" stroke="#5b4a3a" stroke-width="9" stroke-linecap="round"/></svg><div class="lay mv"><img data-base="${d}/base-"><img class="armL" src="${d}/armL.png"><img class="armR" src="${d}/armR.png"></div>`,
  bulb: d => `<div class="glow2"></div><img class="base" data-base="${d}/base-"><img class="rays" src="${d}/rays.png"><img class="spark" src="${d}/spark.png">`,
  target: d => `<img data-base="${d}/base-"><img class="arrow" src="${d}/arrow.png">`,
  trophy: d => `<img data-base="${d}/base-">${shine(d)}<img class="sA" src="${d}/sparkA.png"><img class="sB" src="${d}/sparkB.png">`,
  stars: d => `<img class="big" data-base="${d}/base-"><img class="small" src="${d}/small.png"><svg class="burst" viewBox="0 0 1254 1254" fill="#f6c945"><circle cx="1060" cy="170" r="4"/><circle cx="700" cy="150" r="4"/><circle cx="1110" cy="420" r="4"/><circle cx="130" cy="420" r="4"/><circle cx="380" cy="230" r="4"/></svg>`,
  coffee: d => `<img class="st s1" src="${d}/steam1.png"><img class="st s2" src="${d}/steam2.png"><img class="st s3" src="${d}/steam3.png"><img class="hearts" src="${d}/hearts.png"><img data-base="${d}/base-">`,
  medal: d => `<img data-base="${d}/base-">${shine(d)}`,
  calendar: d => `<img data-base="${d}/base-">`
};
const DIRS = { alarm: '01-Alarm', hourglass: '02-Hourglass', stopwatch: '03-Stopwatch', calendar: '04-Calendar', checklist: '05-Checklist', planner: '06-Planner', notebook: '07-Notebook', pencil: '08-Pencil',
  bulb: '09-Bulb', target: '10-Target', trophy: '11-Trophy', stars: '12-Stars', gift: '13-Gift', coffee: '14-Coffee', battery: '15-Battery', medal: '16-Medal', plant: '17-Plant' };
const FACE0 = { trophy: 1, stars: 1, coffee: 1, medal: 0, pencil: 2 };
/* the html of one character; cls adds placement classes, label makes it readable for screen readers */
function charHTML(kind, cls, face) {
  const h = CHARS[kind](AP + DIRS[kind]);
  return `<div class="ch ch-${kind} ${cls || ''}" data-kind="${kind}" aria-hidden="true"><div class="body">${h}</div></div>`;
}
function chFace(el, n) { if (!el) return; $$('[data-base]', el).forEach(i => i.src = i.dataset.base + n + '.png'); $$('[data-red]', el).forEach(i => i.src = i.dataset.red + n + '.png');
  $$('[data-face]', el).forEach(i => i.src = i.dataset.face + n + '.png'); $$('[data-rb]', el).forEach(i => i.src = i.dataset.rb + n + '.png'); el.dataset.face = n; }
function initChars(root) { $$('.ch', root || document).forEach(el => { if (el.dataset.ready) return; el.dataset.ready = 1; const k = el.dataset.kind; chFace(el, FACE0[k] != null ? FACE0[k] : 5);
  if (k === 'coffee') el.classList.add('hot'); if (k === 'battery') batt(el, el.dataset.level != null ? +el.dataset.level : 9, true); }); }
const replay = (el, c) => { if (!el) return; el.classList.remove(c); void el.offsetWidth; el.classList.add(c); };
const chT = new WeakMap();
const chLater = (el, f, ms) => { clearTimeout(chT.get(el)); chT.set(el, setTimeout(f, ms)); };
/* character actions */
const BX = [128, 244, 354, 464, 571, 684, 788, 889, 996, 1135];
function batt(el, target, instant) {
  if (!el) return; let lv = el.dataset.lv != null ? +el.dataset.lv : 9; clearInterval(el._bi);
  const draw = () => { el.querySelector('.empty').style.clipPath = 'inset(0 0 0 ' + (BX[lv] / 1254 * 100).toFixed(2) + '%)'; el.classList.toggle('low', lv <= 2); chFace(el, lv === 9 ? 1 : lv <= 2 ? 4 : 5); el.dataset.lv = lv; };
  if (instant || html.dataset.motion === 'off') { lv = target; return draw(); }
  draw(); el._bi = setInterval(() => { if (lv === target) return clearInterval(el._bi); lv += lv < target ? 1 : -1; draw(); }, 160);
}
const ACTC = {
  ring(el) { replay(el, 'ring'); chFace(el, 3); chLater(el, () => { el.classList.remove('ring'); chFace(el, 5); }, 1700); },
  shoot(el) { el.classList.remove('hit'); replay(el, 'fly'); chFace(el, 3); chLater(el, () => { el.classList.remove('fly'); el.classList.add('hit'); chFace(el, 2); setTimeout(() => chFace(el, 1), 800); }, 560); },
  grow(el) { replay(el, 'grow'); chFace(el, 5); setTimeout(() => chFace(el, 3), 1500); chLater(el, () => chFace(el, 1), 3000); },
  open(el) { if (el.classList.contains('open')) return; el.classList.add('untie'); chFace(el, 3); chLater(el, () => { el.classList.add('open'); chFace(el, 1); }, 950); },
  close(el) { el.classList.remove('open'); chFace(el, 5); chLater(el, () => el.classList.remove('untie'), 800); },
  win(el) { replay(el, 'win'); chFace(el, 3); chLater(el, () => chFace(el, 1), 900); },
  cheer(el) { replay(el, 'cheer'); chFace(el, 2); chLater(el, () => { el.classList.remove('cheer'); chFace(el, 1); }, 1100); },
  won(el) { replay(el, 'won'); chFace(el, 1); chLater(el, () => chFace(el, 0), 2200); },
  write(el) { if (el.classList.contains('write')) return; replay(el, 'write'); chFace(el, 1); chLater(el, () => { el.classList.remove('write'); chFace(el, 2); }, 4200); },
  note(el) { if (el.classList.contains('open')) return; el.classList.add('open'); chLater(el, () => { el.classList.remove('open'); setTimeout(() => { chFace(el, 1); setTimeout(() => chFace(el, 5), 1500); }, 1100); }, 4300); },
  light(el, on) { if (on === el.classList.contains('on')) return; if (!on) { el.classList.remove('on'); return chFace(el, 5); } replay(el, 'flick'); chFace(el, 3); setTimeout(() => { el.classList.add('on'); el.classList.remove('flick'); chFace(el, 1); }, 520); },
  sip(el) { replay(el, 'sip'); chFace(el, 5); chLater(el, () => { el.classList.remove('sip'); chFace(el, 1); }, 1300); },
  jump(el) { replay(el, 'done'); chFace(el, 1); chLater(el, () => chFace(el, 5), 1600); }
};
const act = (sel, a, x) => { const el = typeof sel === 'string' ? $(sel) : sel; if (el && ACTC[a]) ACTC[a](el, x); };
// a click on any character makes it do its thing (just for fun)
const PLAY = { alarm: 'ring', target: 'shoot', plant: 'grow', trophy: 'win', stars: 'cheer', medal: 'won', pencil: 'write', notebook: 'note', coffee: 'sip', checklist: 'jump', planner: 'jump', calendar: 'jump', stopwatch: 'jump', hourglass: 'jump', bulb: 'light', gift: 'open' };
document.addEventListener('click', e => { const c = e.target.closest('.ch.play'); if (!c) return; const k = c.dataset.kind; if (k === 'bulb') act(c, 'light', !c.classList.contains('on')); else if (k === 'gift') act(c, c.classList.contains('open') ? 'close' : 'open'); else act(c, PLAY[k]); SND.pop(); });

/* checklist: 0–3 ticks; planner: 0–11 stickers */
function ticks(el, n) { if (!el) return; $$('.chk', el).forEach((c, i) => c.classList.toggle('on', i < n)); }
function stickers(el, n) { if (!el) return; $$('.mk path', el).forEach((p, i) => p.classList.toggle('on', i < n)); }
/* hourglass follows the timer */
function sand(el, frac, run) { if (!el) return; frac = Math.max(0, Math.min(1, frac));
  el.querySelector('.top').style.clipPath = `inset(${33 + 18 * frac}% 0 0 0)`; el.querySelector('.bot').style.clipPath = `inset(${79 - 18 * frac}% 0 0 0)`;
  el.classList.toggle('run', run && frac < 1); chFace(el, frac >= 1 ? 1 : run ? (frac > .85 ? 3 : 5) : 5); }

/* ---------- timer → stopwatch + hourglass ---------- */
const _drawTimer = drawTimer;
drawTimer = function () { _drawTimer(); const f = 1 - T.left / T.total;
  const sw = $('#swChar'); if (sw) { sw.classList.toggle('run', T.run); chFace(sw, T.run ? 3 : 5); }
  sand($('#hgChar'), f, T.run); };
let spentTick = 0;
function trackSpent() { if (!S.current) return; const t = dayTasks(today()).find(x => x.id === S.current); if (!t) return; t.spent = (t.spent || 0) + 1; if (++spentTick % 15 === 0) save(); }

/* ---------- celebrations use the animated characters ---------- */
const _celebrate = celebrate;
const CEL_ACT = { trophy: 'win', medal: 'won', stars: 'cheer', gift: 'open', plant: 'grow', stopwatch: 'jump', battery: null };
celebrate = function (kind, extra) {
  _celebrate(kind, extra);
  if (!(kind in CEL_ACT)) { $('#celImg').style.display = ''; $('#celAnim').innerHTML = ''; return; }
  $('#celImg').style.display = 'none'; $('#celAnim').innerHTML = charHTML(kind, 'cel'); const el = $('#celAnim .ch');
  if (kind === 'battery') el.dataset.level = 0; initChars($('#celAnim'));
  if (kind === 'stopwatch') el.classList.add('run');
  setTimeout(() => kind === 'battery' ? batt(el, 9) : act(el, CEL_ACT[kind]), 450);
};

/* ---------- helpers for weeks / Hebrew months ---------- */
const hmStart = d => addDays(d, 1 - heb(d).d), hmLen = s => { let n = 0; while (n < 31 && heb(addDays(s, n)).d === n + 1) n++; return n; };
function hMonth(off) { let s = hmStart(today()); for (let i = 0; i < Math.abs(off); i++) s = off > 0 ? addDays(s, hmLen(s)) : hmStart(addDays(s, -1)); return s; }
const mkey = off => key(hMonth(off)), wkey = off => key(addDays(today(), -today().getDay() + off * 7));
const savedMark = id => { const e = $('#' + id); if (!e) return; e.textContent = 'נשמר ✓'; e.classList.remove('flash'); void e.offsetWidth; e.classList.add('flash'); };

/* ---------- routines + if/then (day screen) ---------- */
const DAYL = ['א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ש'];
function renderRoutines() {
  const ul = $('#routineList'); if (!ul) return;
  const dow = today().getDay(), list = S.routines.filter(r => !r.days || r.days.includes(dow)), done = S.rdone[key(today())] || [];
  ul.innerHTML = list.map(r => `<li data-rid="${r.id}" class="${done.includes(r.id) ? 'done' : ''}"><button class="box" data-act="rToggle" aria-label="סימון ${esc(r.t)}" aria-pressed="${done.includes(r.id)}">${CHECK}</button>
    <span class="txt">${r.must ? '<b class="star" title="חובה">★</b> ' : ''}${esc(r.t)}</span><span class="energy">${r.shift === 'e' ? '🌙' : '☀️'}${r.days && r.days.length < 7 ? ' ' + r.days.map(d => DAYL[d]).join('') : ''}</span>
    <button class="btn small ghost" data-act="rDel" aria-label="מחיקת שגרה">✕</button></li>`).join('') || '<li class="note">עוד אין שגרות. {הוסיפי|הוסף} מה שחוזר כל יום — ארוחות, תפילה, הליכה…</li>';
  const n = list.filter(r => done.includes(r.id)).length;
  stickers($('#rChar'), list.length ? Math.round(n / list.length * 11) : 0);
  $('#rRing').textContent = list.length ? n + '/' + list.length : '';
}
function renderIf() {
  const ul = $('#ifList'); if (!ul) return;
  ul.innerHTML = S.ifthen.map(x => `<li data-iid="${x.id}"><span><b>אם</b> ${esc(x.if)}</span><span class="arrow">←</span><span><b>אז</b> ${esc(x.then)}</span><button class="btn small ghost" data-act="ifDel" aria-label="מחיקה">✕</button></li>`).join('')
    || '<li class="note">למשל: אם אני {גוללת|גולל} בטלפון יותר מ־10 דקות ← אז אני {קמה|קם} לשתות מים</li>';
  const b = $('#ifChar'); if (b) setTimeout(() => act(b, 'light', S.ifthen.length > 0), 700);
}
function dayChar() { const all = dayTasks(today()), d = all.filter(x => x.done).length, el = $('#ckChar'); if (!el) return;
  const n = all.length ? Math.round(d / all.length * 3) : 0, was = +(el.dataset.n || 0); ticks(el, n); el.dataset.n = n; if (n === 3 && was < 3) act(el, 'jump'); }
const _day = R.day; R.day = function () { _day();
  const c = $('#dayTasksM') && $('#dayTasksM').closest('.card'); if (c && !$('#ckChar')) c.insertAdjacentHTML('afterbegin', charHTML('checklist', 'peek play').replace('class="ch', 'id="ckChar" class="ch'));
  const rc = $('#routineList'); if (rc && !$('#rChar')) $('#rRing').insertAdjacentHTML('afterend', charHTML('planner', 'inline play').replace('class="ch', 'id="rChar" class="ch'));
  const ic = $('#ifList'); if (ic && !$('#ifChar')) ic.closest('.card').insertAdjacentHTML('afterbegin', charHTML('bulb', 'peek play').replace('class="ch', 'id="ifChar" class="ch'));
  initChars($('#page')); renderRoutines(); renderIf(); dayChar(); };

/* ---------- now screen: target, stopwatch, alarm / coffee ---------- */
const _now = R.now; R.now = function () { _now();
  const hero = $('#page .card.hero'); if (hero && !$('#tgChar')) hero.insertAdjacentHTML('afterbegin', charHTML('target', 'peek play').replace('class="ch', 'id="tgChar" class="ch'));
  const tc = $('#timer'); if (tc && !$('#swChar')) tc.closest('.card').insertAdjacentHTML('afterbegin', charHTML('stopwatch', 'peek play').replace('class="ch', 'id="swChar" class="ch'));
  const hc = $('#hoursLeft'); if (hc) { const sh = shiftNow(), brk = sh && (sh.state !== 'in'), kind = brk ? 'coffee' : 'alarm', old = $('#hrChar');
    if (!old || old.dataset.kind !== kind) { if (old) old.remove(); hc.closest('.card').insertAdjacentHTML('afterbegin', charHTML(kind, 'peek play').replace('class="ch', 'id="hrChar" class="ch')); }
    initChars($('#page'));
    if (sh && ((sh.state === 'in' && sh.left <= 15) || (sh.state === 'before' && sh.until <= 15))) act('#hrChar', 'ring'); }
  initChars($('#page')); drawTimer(); };

/* ---------- dreams ---------- */
const openD = new Set();
const WOOP = [['w', 'W · המשאלה', 'מה אני רוצה?'], ['o', 'O · התוצאה', 'מה הדבר הכי טוב שיקרה כשזה יתגשם?'], ['ob', 'O · המכשול', 'מה בתוכי עלול לעצור אותי?'], ['p', 'P · התכנית', 'אם [המכשול] יופיע — אז אני…']];
R.dreams = function () {
  const mk = mkey(0), wk = wkey(0), mName = fHM.format(hMonth(0));
  $('#dreamList').innerHTML = S.dreams.map(d => { d.miles = d.miles || {}; d.steps = d.steps || {}; d.woop = d.woop || {}; const st = d.steps[wk] || {}, nSteps = Object.values(d.steps).filter(x => x.done).length;
    return `<div class="dream ${openD.has(d.id) ? 'open' : ''}" data-id="${d.id}">
      <div class="dream-top">${charHTML('plant', 'grow-ch play', null).replace('class="ch', `style="--g:${(.55 + (d.p || 0) / 220).toFixed(2)}" class="ch`)}
      <div class="body"><h2>${esc(d.t)}</h2><div class="bar"><i data-w="${d.p || 0}" style="width:0"></i></div>
      <div class="btns"><button class="btn small" data-act="dreamUp">+10% התקדמתי</button><button class="btn small soft" data-act="dreamOpen" aria-expanded="${openD.has(d.id)}">${openD.has(d.id) ? 'סגירה' : 'תכנון החלום'}</button>
        <span class="note">${d.p || 0}% · ${nSteps} צעדים</span><button class="btn small ghost" data-act="dreamDel" aria-label="מחיקת החלום">✕</button></div></div></div>
      <div class="dream-more"><div class="inner">
        <div class="plan2">
          <div class="field"><label>אבן הדרך של ${mName}</label><input class="line" data-dm="mile" value="${esc(d.miles[mk] || '')}" placeholder="עד סוף החודש אני…"></div>
          <div class="field"><label>הצעד הקטן של השבוע</label><div class="add" style="margin:0"><input class="line" data-dm="step" value="${esc(st.t || '')}" placeholder="צעד אחד קטן…">
            <button class="btn small ${st.done ? 'soft' : 'fill'}" data-act="stepDone" data-wk="${wk}">${st.done ? '✓ עשיתי' : 'עשיתי!'}</button></div></div>
        </div>
        <h3 style="margin-top:14px">WOOP</h3>
        <div class="woop">${WOOP.map(([k, l, ph]) => `<div class="field"><label>${l}</label><input class="line" data-woop="${k}" value="${esc(d.woop[k] || '')}" placeholder="${ph}"></div>`).join('')}</div>
        <button class="btn small soft" data-act="woopToIf">להוסיף את התכנית ל"אם… אז…"</button>
      </div></div></div>`; }).join('')
    || '<div class="card"><div class="hand big">עוד אין חלומות.</div><div class="note">מה הדבר שהכי היית רוצה שיקרה השנה?</div></div>';
  initChars($('#dreamList')); $$('#dreamList .ch-plant').forEach(p => act(p, 'grow'));
  setTimeout(() => $$('#dreamList .bar i').forEach(i => i.style.width = i.dataset.w + '%'), 350);
  const fm = $('#futureMe'); if (fm) { fm.value = S.future || ''; const c = fm.closest('.card'); if (!$('#nbChar')) c.insertAdjacentHTML('afterbegin', charHTML('notebook', 'peek play').replace('class="ch', 'id="nbChar" class="ch')); }
  renderBamboo(); renderCircle(); initChars($('#page'));
};
function renderBamboo() {
  const n = S.dreams.reduce((s, d) => s + Object.values(d.steps || {}).filter(x => x.done).length, 0), r = $('#roots'), st = $('#stalk'); if (!r) return;
  let h = ''; for (let i = 0; i < Math.min(n, 40); i++) h += `<i style="--a:${(i * 47 % 140) - 70}deg;--l:${30 + (i * 13 % 40)}px;--d:${i * 40}ms"></i>`;
  r.innerHTML = h; const up = Math.max(0, n - 8); st.style.height = Math.min(170, up * 14) + 'px'; st.classList.toggle('on', up > 0);
  $('#bambooTxt').textContent = n === 0 ? 'כל צעד שבועי {שתסמני|שתסמן} יצמיח כאן שורש' : up ? n + ' צעדים — והבמבוק מתחיל לזנק! 🎋' : n + ' צעדים קטנים. השורשים גדלים, גם אם עוד לא רואים אותם 🌱';
}
function renderCircle() {
  const o = $('#cOut'), i = $('#cIn'); if (!o) return;
  const place = (list, R0, el) => { el.querySelectorAll('.cnote').forEach(x => x.remove()); list.forEach((c, k) => { const a = (k / Math.max(list.length, 1)) * Math.PI * 2 - Math.PI / 2 + (R0 > 30 ? .35 : 0);
    el.insertAdjacentHTML('beforeend', `<button class="cnote" data-act="flipCircle" data-cid="${c.id}" style="left:${50 + Math.cos(a) * R0}%;top:${50 + Math.sin(a) * R0}%">${esc(c.t)}<i data-act="cDel" data-cid="${c.id}" aria-label="מחיקה">✕</i></button>`); }); };
  place(S.circle.filter(c => c.w === 'out'), 40, o); place(S.circle.filter(c => c.w === 'in'), 0, i);
  i.querySelectorAll('.cnote').forEach((b, k, all) => { const a = (k / all.length) * Math.PI * 2 - Math.PI / 2, r = all.length > 1 ? 26 : 0; b.style.left = 50 + Math.cos(a) * r + '%'; b.style.top = 50 + Math.sin(a) * r + '%'; });
}

/* ---------- week steps / month milestones ---------- */
const _week = R.week; R.week = function () { _week(); const box = $('#weekSteps'); if (!box) return; const wk = wkey(wkOff);
  box.innerHTML = S.dreams.map(d => { const st = (d.steps || {})[wk] || {}; return `<div class="pl-row" data-id="${d.id}"><b>${esc(d.t)}</b><input class="line" data-ws="${wk}" value="${esc(st.t || '')}" placeholder="הצעד הקטן של השבוע…" aria-label="צעד לחלום ${esc(d.t)}">
    <button class="btn small ${st.done ? 'soft' : 'fill'}" data-act="stepDone" data-wk="${wk}">${st.done ? '✓ עשיתי' : 'עשיתי!'}</button></div>`; }).join('') || '<div class="note">עוד אין חלומות — <a href="#dreams">להוספת חלום</a></div>';
  const card = box.closest('.card'); if (!$('#pnChar')) card.insertAdjacentHTML('afterbegin', charHTML('pencil', 'peek play').replace('class="ch', 'id="pnChar" class="ch')); initChars(card); };
const _month = R.month; R.month = function () { _month(); const box = $('#monthMiles'); if (!box) return; const mk = mkey(moOff);
  box.innerHTML = S.dreams.map(d => `<div class="pl-row" data-id="${d.id}"><b>${esc(d.t)}</b><input class="line" data-mm="${mk}" value="${esc((d.miles || {})[mk] || '')}" placeholder="עד סוף החודש…" aria-label="אבן דרך לחלום ${esc(d.t)}"></div>`).join('') || '<div class="note">עוד אין חלומות — <a href="#dreams">להוספת חלום</a></div>';
  const card = box.closest('.card'); if (!$('#caChar')) card.insertAdjacentHTML('afterbegin', charHTML('calendar', 'peek play').replace('class="ch', 'id="caChar" class="ch')); initChars(card); };

/* ---------- review: questions + estimate vs. actual ---------- */
const _review = R.review; R.review = function () { _review(); const wk = wkey(0), rv = S.reviews[wk] || {}, sun = addDays(today(), -today().getDay());
  $('#revWeek').textContent = fG.format(sun) + ' – ' + fG.format(addDays(sun, 6)); $$('[data-rv]').forEach(t => t.value = rv[t.dataset.rv] || '');
  const rows = []; for (let i = 0; i < 7; i++) (S.tasks[key(addDays(sun, i))] || []).forEach(t => { if (+t.est || t.spent) rows.push(t); });
  const max = Math.max(1, ...rows.map(t => Math.max(+t.est || 0, Math.round((t.spent || 0) / 60))));
  $('#estList').innerHTML = rows.map(t => { const a = Math.round((t.spent || 0) / 60); return `<div class="est"><span class="nm">${esc(t.t)}</span>
    <div class="bars"><i class="e" style="--w:${(+t.est || 0) / max * 100}%"><b>${+t.est || 0} דק' הערכה</b></i><i class="a" style="--w:${a / max * 100}%"><b>${a} דק' בפועל</b></i></div></div>`; }).join('') || '<div class="note">{כשתתני|כשתיתן} הערכת זמן למשימות {ותפעילי|ותפעיל} עליהן טיימר — ההשוואה תופיע כאן</div>';
  const both = rows.filter(t => +t.est && t.spent >= 60);
  if (both.length >= 2) { const r = both.reduce((s, t) => s + t.spent / 60, 0) / both.reduce((s, t) => s + +t.est, 0);
    $('#estInsight').innerHTML = r > 1.1 ? `בממוצע משימה לקחה <b>פי ${r.toFixed(1)}</b> ממה שהערכת. כדאי להוסיף בערך ${Math.round((r - 1) * 100)}% לכל הערכה 💡` : r < .9 ? `{את מהירה יותר ממה שאת חושבת|אתה מהיר יותר ממה שאתה חושב}! משימות לקחו בערך <b>${Math.round(r * 100)}%</b> מההערכה ⚡` : 'ההערכות שלך מדויקות כמעט לגמרי 🎯'; }
  else $('#estInsight').textContent = '';
  const wc = $('#winList').closest('.card'); if (!$('#stChar')) wc.insertAdjacentHTML('afterbegin', charHTML('stars', 'peek play').replace('class="ch', 'id="stChar" class="ch'));
  const qc = $('#revWeek').closest('.card'); if (!$('#rvChar')) qc.insertAdjacentHTML('afterbegin', charHTML('pencil', 'peek play').replace('class="ch', 'id="rvChar" class="ch'));
  const ec = $('#estList').closest('.card'); if (!$('#esChar')) ec.insertAdjacentHTML('afterbegin', charHTML('hourglass', 'peek play').replace('class="ch', 'id="esChar" class="ch'));
  initChars($('#page')); sand($('#esChar'), .5, false); };

/* ---------- treats: battery of points + surprise drawer ---------- */
const DEF_TREATS = ['כוס קפה בשקט', 'הליכה קצרה בחוץ', 'פרק בספר', 'שיר שאני {אוהבת|אוהב}', 'משהו מתוק', '{שיחה עם חברה|שיחה עם חבר}'];
const _treats = R.treats; R.treats = function () { _treats();
  const acc = $('#points').closest('.card'); if (!$('#btChar')) acc.insertAdjacentHTML('afterbegin', charHTML('battery', 'peek play').replace('class="ch', 'id="btChar" class="ch').replace('aria-hidden', 'data-level="0" aria-hidden'));
  const gb = $('#giftBtn'); if (gb && !$('#gfChar')) { gb.innerHTML = charHTML('gift', '').replace('class="ch', 'id="gfChar" class="ch'); }
  initChars($('#page')); setTimeout(() => batt($('#btChar'), Math.round((S.points % 50) / 50 * 9)), 500);
  const avail = Math.floor(S.points / 50) - (S.opened || 0);
  gb.classList.toggle('ready', avail > 0); if (avail > 0 && $('#gfChar').classList.contains('open')) setTimeout(() => act('#gfChar', 'close'), 2200);
  $('#giftNote').innerHTML = avail > 0 ? `<b>יש לך ${avail === 1 ? 'מתנה אחת' : avail + ' מתנות'} לפתוח!</b> {לחצי|לחץ} על המתנה` : `עוד ${50 - S.points % 50} נקודות למתנה הבאה`;
  $('#prizeLog').innerHTML = (S.prizes || []).slice(-4).reverse().map(p => `<li>🎁 ${esc(p.t)} · ${p.d}</li>`).join('');
};

/* ---------- morning: battery shows the energy, coffee waits with the treat ---------- */
const _morning = R.morning; R.morning = function () { _morning();
  const en = $('[data-pick="energy"]'); if (en && !$('#mbChar')) en.closest('li').insertAdjacentHTML('afterbegin', charHTML('battery', 'peek play').replace('class="ch', 'id="mbChar" class="ch'));
  const tr = $('#treatChips'); if (tr && !$('#mcChar')) tr.closest('li').insertAdjacentHTML('afterbegin', charHTML('coffee', 'peek play').replace('class="ch', 'id="mcChar" class="ch'));
  initChars($('#page')); const m = S.morning[key(today())] || {}, lv = { '🔋 מעט': 2, '🔋🔋 בינוני': 5, '🔋🔋🔋 הרבה': 9 }[m.energy];
  setTimeout(() => batt($('#mbChar'), lv != null ? lv : 5), 300); };

/* ---------- focus mode gets the hourglass ---------- */
$('.fz-timer').insertAdjacentHTML('beforebegin', charHTML('hourglass', 'fz-hg').replace('class="ch', 'id="hgChar" class="ch')); initChars($('#focus'));

/* ---------- clicks for the new parts (capture: they run before the general handler) ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act], #rDays .chip'); if (!el) return;
  const a = el.dataset.act, dEl = el.closest('.dream, .pl-row'), dream = dEl ? S.dreams.find(x => x.id === dEl.dataset.id) : null;
  const mine = () => e.stopPropagation();
  if (el.closest('#rDays')) { mine(); el.classList.toggle('on'); SND.pop(); return; }
  switch (a) {
    case 'addRoutine': { mine(); const t = $('#rIn').value.trim(); if (!t) return; const days = $$('#rDays .chip.on').map(c => +c.dataset.d);
      S.routines.push({ id: uid(), created: key(today()), t, must: !!$('#rMust').value, shift: $('#rShift').value, days: days.length === 7 ? null : days }); save(); $('#rIn').value = ''; renderRoutines(); SND.pop(); break; }
    case 'rToggle': { mine(); const id = el.closest('[data-rid]').dataset.rid, k = key(today()), l = S.rdone[k] = S.rdone[k] || [], on = !l.includes(id);
      if (on) l.push(id); else l.splice(l.indexOf(id), 1); save(); renderRoutines();
      if (on) { const r = el.getBoundingClientRect(); burst(r.left + 15, r.top + 15, 18); SND.ding(); const tr = addPoints(5);
        const dow = today().getDay(), must = S.routines.filter(x => x.must && (!x.days || x.days.includes(dow)));
        if (tr) setTimeout(() => celebrate('gift'), 400);
        else if (must.length && must.every(x => l.includes(x.id)) && S.routines.find(x => x.id === id).must) { act('#rChar', 'jump'); buddy('proud', 'כל שגרות החובה של היום — בוצעו! ★', 'cheer'); } }
      break; }
    case 'rDel': { mine(); const id = el.closest('[data-rid]').dataset.rid; S.routines = S.routines.filter(x => x.id !== id); save(); renderRoutines(); break; }
    case 'addIf': { mine(); const i = $('#ifIn').value.trim(), t = $('#thenIn').value.trim(); if (!i || !t) return; S.ifthen.push({ id: uid(), if: i, then: t }); save(); $('#ifIn').value = $('#thenIn').value = ''; renderIf(); SND.ding(); buddy('eureka', 'תכנית טובה! אזכיר לך כשצריך 💡', 'thumb'); break; }
    case 'ifDel': { mine(); const id = el.closest('[data-iid]').dataset.iid; S.ifthen = S.ifthen.filter(x => x.id !== id); save(); renderIf(); break; }
    case 'dreamOpen': { mine(); const id = dEl.dataset.id, o = !openD.has(id); o ? openD.add(id) : openD.delete(id); dEl.classList.toggle('open', o); el.textContent = o ? 'סגירה' : 'תכנון החלום'; el.setAttribute('aria-expanded', o); SND.swish(); break; }
    case 'stepDone': { mine(); if (!dream) return; const wk = el.dataset.wk; dream.steps = dream.steps || {}; const st = dream.steps[wk] = dream.steps[wk] || {};
      const inp = dEl.querySelector('[data-dm="step"], [data-ws]'); if (inp && inp.value.trim()) st.t = inp.value.trim();
      st.done = !st.done; if (st.done) { dream.p = Math.min(100, (dream.p || 0) + 5); addPoints(10); } save();
      if (st.done) { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top, 30); SND.tada(); buddy('proud', 'עוד שורש לבמבוק! 🌱', 'jump'); act('#pnChar', 'write'); }
      if ($('#dreamList')) { R.dreams(); stagger(); } else R.week(); if (st.done && dream.p >= 100) celebrate('plant', '"' + dream.t + '" — התגשם 🌱'); break; }
    case 'woopToIf': { mine(); if (!dream || !dream.woop || !dream.woop.ob || !dream.woop.p) { buddy('curious', 'כדי ליצור תכנית צריך למלא מכשול ותכנית', 'think'); return; }
      S.ifthen.push({ id: uid(), if: dream.woop.ob, then: dream.woop.p }); save(); SND.ding(); buddy('eureka', 'נוסף ל"אם… אז…" במסך היום ✓', 'thumb'); break; }
    case 'addCircle': { mine(); const v = $('#cIn2').value.trim(); if (!v) return; S.circle.push({ id: uid(), t: v, w: el.dataset.where }); save(); $('#cIn2').value = ''; renderCircle(); SND.pop(); break; }
    case 'flipCircle': { mine(); const c = S.circle.find(x => x.id === el.dataset.cid); c.w = c.w === 'in' ? 'out' : 'in'; save(); renderCircle(); SND.swish();
      if (c.w === 'in') buddy('caring', 'מה שבשליטתך — שם {שימי|שים} את האנרגיה 💪', 'thumb'); break; }
    case 'cDel': { mine(); S.circle = S.circle.filter(x => x.id !== el.dataset.cid); save(); renderCircle(); break; }
    case 'openGift': { mine(); const avail = Math.floor(S.points / 50) - (S.opened || 0), g = $('#gfChar');
      if (avail <= 0) { el.animate([{ transform: 'rotate(0)' }, { transform: 'rotate(-8deg)' }, { transform: 'rotate(8deg)' }, { transform: 'rotate(0)' }], { duration: 400 }); buddy('curious', 'עוד קצת נקודות והיא נפתחת 😉', 'think'); return; }
      const pool = [...S.treats.week, ...S.treats.day, ...S.treats.month].map(x => x.t), prize = rnd(pool.length ? pool : DEF_TREATS);
      act(g, 'open'); SND.go(); S.opened = (S.opened || 0) + 1; S.prizes.push({ t: prize, d: fG.format(today()) }); save();
      setTimeout(() => { const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 3, 60); SND.tada(); if ($('#prize')) { $('#prize').textContent = '🎉 ' + prize; $('#prize').classList.add('show'); } buddy('proud', 'מגיע לך: ' + prize, 'dance'); }, 1100);
      setTimeout(() => { if ($('#giftBtn')) R.treats(); }, 2600); break; }
  }
}, true);

/* after the general handler: let the characters react to what happened */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return;
  const a = el.dataset.act, hb = $('#helpBox');
  const tip = () => { if (!S.ifthen.length || !hb) return; const x = rnd(S.ifthen); hb.insertAdjacentHTML('beforeend', `<div class="if-tip"><span class="hand">התכנית שלך:</span> אם ${esc(x.if)} ← <b>אז ${esc(x.then)}</b></div>`); };
  if (a === 'lost' && hb) { hb.insertAdjacentHTML('afterbegin', charHTML('bulb', 'help-ch')); initChars(hb); setTimeout(() => act(hb.querySelector('.ch-bulb'), 'light', true), 400); tip(); }
  if (a === 'weak' && hb) { hb.insertAdjacentHTML('afterbegin', charHTML('battery', 'help-ch').replace('aria-hidden', 'data-level="9" aria-hidden')); initChars(hb); setTimeout(() => batt(hb.querySelector('.ch-battery'), 2), 300); tip(); }
  if (a === 'breathe' && hb) { hb.insertAdjacentHTML('beforeend', charHTML('coffee', 'help-ch side')); initChars(hb); }
  if (a === 'freedN' && hb) { hb.insertAdjacentHTML('afterbegin', charHTML('stopwatch', 'help-ch')); initChars(hb); }
  if (a === 'pick') setTimeout(() => act('#tgChar', 'shoot'), 1000);
  if (a === 'toggle' || a === 'del' || a === 'addTask') setTimeout(dayChar, 320);
  if (a === 'addWin') act('#stChar', 'cheer');
  if (a === 'addDream') setTimeout(() => { const p = $$('#dreamList .ch-plant').pop(); if (p) act(p, 'grow'); }, 50);
  if (a === 'dreamUp') setTimeout(() => { const d = el.closest('.dream'); }, 0);
});

/* typing in the plans saves right away; the pencil / notebook write along */
let wrT;
document.addEventListener('input', e => {
  const i = e.target, dEl = i.closest('.dream, .pl-row'), dream = dEl ? S.dreams.find(x => x.id === dEl.dataset.id) : null;
  if (i.dataset.dm && dream) { if (i.dataset.dm === 'mile') (dream.miles = dream.miles || {})[mkey(0)] = i.value; else { dream.steps = dream.steps || {}; const w = wkey(0); dream.steps[w] = Object.assign(dream.steps[w] || {}, { t: i.value }); } save(); }
  else if (i.dataset.woop && dream) { (dream.woop = dream.woop || {})[i.dataset.woop] = i.value; save(); }
  else if (i.dataset.ws && dream) { dream.steps = dream.steps || {}; dream.steps[i.dataset.ws] = Object.assign(dream.steps[i.dataset.ws] || {}, { t: i.value }); save(); act('#pnChar', 'write'); }
  else if (i.dataset.mm && dream) { (dream.miles = dream.miles || {})[i.dataset.mm] = i.value; save(); act('#caChar', 'jump'); }
  else if (i.id === 'futureMe') { S.future = i.value; save(); clearTimeout(wrT); wrT = setTimeout(() => { savedMark('futureSaved'); act('#nbChar', 'note'); }, 900); }
  else if (i.dataset.rv) { const w = wkey(0); (S.reviews[w] = S.reviews[w] || {})[i.dataset.rv] = i.value; save(); clearTimeout(wrT); act('#rvChar', 'write'); wrT = setTimeout(() => savedMark('revSaved'), 900); }
});

/* =====================================================================
   v6: notifications · focus noise · hyperfocus · movement · steps ·
       streaks · event reminders · memory · partner · daily quote
   ===================================================================== */
['fired', 'events', 'where', 'reminders'].forEach(k => { if (!S[k]) S[k] = k === 'fired' ? {} : []; });
const trySave = () => { try { save(); return true; } catch (e) { toast('אין מקום לשמור', 'התמונות תופסות הרבה מקום. אפשר למחוק כמה תמונות ישנות.', { char: 'battery' }); return false; } };
const withId = (html, id) => html.replace('<div class="ch ', `<div id="${id}" class="ch `);

/* ---------- in-app notifications (toasts) + computer notifications ---------- */
function toast(title, body, o) {
  o = o || {}; const id = 't' + uid(), box = $('#toasts');
  const acts = (o.actions || []).map((a, i) => `<button class="btn small ${i ? '' : 'fill'}" data-ti="${i}">${a.label}</button>`).join('');
  const sqp = o.sq || (o.char ? SQFOR[o.char] || 'stand-caring' : '');   // the squirrel speaks every message
  box.insertAdjacentHTML('afterbegin', `<div class="toast" id="${id}">${sqp ? sqMini(sqp, 'tsq', 66) : ''}<div class="tb">${title ? `<b>${title}</b>` : ''}${body ? `<div>${body}</div>` : ''}${o.img ? `<img class="timg" src="${o.img}" alt="">` : ''}${acts ? `<div class="btns">${acts}</div>` : ''}</div><button class="x" aria-label="סגירה">✕</button></div>`);
  const el = $('#' + id);
  const close = () => { el.classList.add('out'); setTimeout(() => el.remove(), 400); };
  el.querySelector('.x').onclick = close; $$('[data-ti]', el).forEach(b => b.onclick = () => { close(); o.actions[+b.dataset.ti].fn(); });
  if (!o.sticky) setTimeout(close, o.ms || 9000);
  return el;
}
function notify(title, body, o) {
  o = o || {}; title = G(title); body = G(body); SND.ding(); toast(title, body, o);
  if ('Notification' in window && Notification.permission === 'granted' && (document.hidden || !document.hasFocus())) {
    const opt = { body: body ? body.replace(/<br>/g, '\n').replace(/<[^>]+>/g, '') : '', icon: 'img/icon-192.png', lang: 'he', dir: 'rtl' };
    if (navigator.serviceWorker && navigator.serviceWorker.controller) navigator.serviceWorker.ready.then(r => r.showNotification(title, opt)); else try { new Notification(title, opt); } catch (e) { }
  }
}
const firedToday = () => { const k = key(today()); Object.keys(S.fired).forEach(x => { if (x !== k) delete S.fired[x]; }); return S.fired[k] = S.fired[k] || {}; };
const once = (id, f) => { const F = firedToday(); if (F[id]) return; F[id] = 1; save(); f(); };
const SHN = { m: 'הבוקר', e: 'הערב' };
function scheduler() {
  const st = S.settings, m = nowMin(), nb = st.nBefore === 'off' ? null : +(st.nBefore || 10), rb = st.nRoutines === 'off' ? null : +(st.nRoutines || 30);
  ['m', 'e'].forEach(id => {
    const a = toMin(st[id + 'Start']), b = toMin(st[id + 'End']); if (a == null || b == null) return;
    if (nb != null && m >= a - nb && m < a) once('pre-start-' + id, () => notify(`משמרת ${SHN[id]} מתחילה בעוד ${a - m} דקות`, 'זמן לסגור את מה שפתוח ולהתכונן 🌱', { char: 'alarm', play: 'ring' }));
    if (nb != null && m >= b - nb && m < b) once('pre-end-' + id, () => notify(`עוד ${b - m} דקות נגמרת משמרת ${SHN[id]}`, 'מה הדבר האחרון שכדאי לסגור?', { char: 'alarm', play: 'ring' }));
    if (m >= a && m < a + 5) once('start-' + id, () => fireEvents('start:' + id));
    if (m >= b && m < b + 5) once('end-' + id, () => fireEvents('end:' + id));
    if (rb != null && m >= b - rb && m < b) once('rout-' + id, () => {
      const dow = today().getDay(), done = S.rdone[key(today())] || [], left = S.routines.filter(r => r.must && (r.shift || 'm') === id && (!r.days || r.days.includes(dow)) && !done.includes(r.id));
      if (left.length) notify('עוד לא סומנו', left.map(r => '★ ' + esc(r.t)).join('<br>'), { char: 'planner', sticky: true, actions: [{ label: 'למסך היום', fn: () => location.hash = '#day' }] }); });
  });
  const now = new Date();
  S.reminders.forEach(r => { if (r.at && !r.fired && !r.done && new Date(r.at) <= now) { r.fired = 1; save();
    notify('תזכורת', esc(r.text), { img: r.img, sticky: true, actions: [{ label: 'בוצע ✓', fn: () => { r.done = 1; save(); if (location.hash === '#memory') R.memory(); } }, { label: 'עוד 10 דקות', fn: () => { const d = new Date(Date.now() + 6e5); r.at = key(d) + 'T' + pad(d.getHours()) + ':' + pad(d.getMinutes()); r.fired = 0; save(); } }] }); } });
}
setInterval(scheduler, 20000); setTimeout(scheduler, 3000);

/* ---------- event-based reminders ---------- */
const EVN = { taskDone: 'כשאני {מסיימת|מסיים}', anyTask: 'כשאני {מסיימת|מסיים} משימה כלשהי', 'start:m': 'בתחילת משמרת הבוקר', 'end:m': 'בסוף משמרת הבוקר', 'start:e': 'בתחילת משמרת הערב', 'end:e': 'בסוף משמרת הערב', timer: 'כשהטיימר נגמר' };
function fireEvents(when, taskName) {
  S.events.filter(ev => ev.when === when && (when !== 'taskDone' || (taskName && taskName.includes(ev.task)))).forEach(ev =>
    setTimeout(() => notify('תזכורת', esc(ev.text), { char: 'bulb', play: 'light' }), 1600));
}
function renderEv() { const ul = $('#evList'); if (!ul) return;
  ul.innerHTML = S.events.map(ev => `<li data-eid="${ev.id}"><span><b>${EVN[ev.when]}</b>${ev.when === 'taskDone' ? ' "' + esc(ev.task) + '"' : ''}</span><span class="arrow">←</span><span>${esc(ev.text)}</span><button class="btn small ghost" data-act="evDel" aria-label="מחיקה">✕</button></li>`).join('')
    || '<li class="note">למשל: כשאני {מסיימת|מסיים} "הזמנות" ← לשלוח הודעה ללקוחה</li>';
  const w = $('#evWhen'); if (w) w.onchange = () => $('#evTask').style.display = w.value === 'taskDone' ? '' : 'none'; }
const _taskDone = taskDone;
taskDone = function (t, x, y) { _taskDone(t, x, y); fireEvents('anyTask'); fireEvents('taskDone', t.t); };

/* ---------- background noise for focus (made in the browser) ---------- */
const NZ = { ctx: null, src: null, gain: null, type: 'off', auto: false };
function noiseBuffer(ctx, type) {
  const sr = ctx.sampleRate, len = sr * (type === 'sea' ? 10 : 4), buf = ctx.createBuffer(1, len, sr), d = buf.getChannelData(0);
  let b0 = 0, b1 = 0, b2 = 0, b3 = 0, b4 = 0, b5 = 0, b6 = 0, last = 0;
  for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1;
    if (type === 'white') d[i] = w * .5;
    else if (type === 'pink' || type === 'rain') { b0 = .99886 * b0 + w * .0555179; b1 = .99332 * b1 + w * .0750759; b2 = .969 * b2 + w * .153852; b3 = .8665 * b3 + w * .3104856; b4 = .55 * b4 + w * .5329522; b5 = -.7616 * b5 - w * .016898;
      d[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * .5362) * .11; b6 = w * .115926; }
    else { last = (last + .02 * w) / 1.02; d[i] = last * 3.5; if (type === 'sea') d[i] *= .2 + .8 * Math.pow(Math.sin(Math.PI * i / len), 2); }
  }
  if (type === 'rain') for (let i = 0; i < len; i++) if (Math.random() < .0009) { const n = 200 + Math.random() * 600, a = .15 + Math.random() * .4; for (let k = 0; k < n && i + k < len; k++) d[i + k] += (Math.random() * 2 - 1) * a * Math.exp(-k / (n / 5)); }
  return buf;
}
const vol = () => (S.settings.noiseVol != null ? +S.settings.noiseVol : 40) / 100 * .5;
function setNoise(type, auto) {
  if (NZ.src) { const s = NZ.src; NZ.gain.gain.setTargetAtTime(0, NZ.ctx.currentTime, .3); setTimeout(() => { try { s.stop(); } catch (e) { } }, 1200); NZ.src = null; }
  NZ.type = type; NZ.auto = !!auto; if (type !== 'off') S.settings.noise = type; save(); syncNoise(); if (type === 'off') return;
  try { NZ.ctx = NZ.ctx || new (window.AudioContext || window.webkitAudioContext)(); NZ.ctx.resume(); } catch (e) { return; }
  const c = NZ.ctx, src = c.createBufferSource(), g = c.createGain(); src.buffer = noiseBuffer(c, type); src.loop = true;
  let out = src; if (type === 'rain') { const f = c.createBiquadFilter(); f.type = 'highpass'; f.frequency.value = 400; src.connect(f); out = f; }
  out.connect(g).connect(c.destination); g.gain.value = 0; g.gain.setTargetAtTime(vol(), c.currentTime, .5); src.start(); NZ.src = src; NZ.gain = g;
}
function syncNoise() { $$('[data-noise]').forEach(c => c.classList.toggle('on', c.dataset.noise === NZ.type)); $$('[data-noise-vol]').forEach(v => v.value = S.settings.noiseVol != null ? S.settings.noiseVol : 40); }

/* ---------- hyperfocus checkpoints + "5 more minutes" + auto noise ---------- */
let hyperRun = 0, lastRun = 0;
const _trackSpent = trackSpent;
trackSpent = function () { _trackSpent();
  const n = Date.now(); if (n - lastRun > 10 * 60 * 1000) hyperRun = 0; lastRun = n; hyperRun++;
  const hm2 = S.settings.hyper === 'off' ? 0 : +(S.settings.hyper || 45);
  if (hm2 && hyperRun % (hm2 * 60) === 0) { buddy('curious', 'רגע, בדיקה קטנה 🙂', 'wave');
    notify(`עברו ${Math.round(hyperRun / 60)} דקות ברצף`, 'עוד בסדר? שתית משהו? זה עדיין הדבר הכי חשוב עכשיו?', { char: 'hourglass', sticky: true,
      actions: [{ label: 'כן, ממשיכה', fn: () => buddy('focused', 'יופי! אני פה', 'thumb') }, { label: '2 דקות תנועה', fn: openMove }, { label: 'לבחור משהו אחר', fn: () => { location.hash = '#now'; } }] }); }
  if (T.left === 300 && T.total > 300 && S.settings.nTimer5 !== 'off') notify('עוד 5 דקות', 'זמן להתחיל לסגור ולהתכונן למעבר', { char: 'stopwatch' });
};
const _drawTimer2 = drawTimer;
drawTimer = function () { _drawTimer2();
  if (S.settings.noiseAuto === 'on') { if (T.run && NZ.type === 'off') setNoise(S.settings.noise || 'pink', true); else if (!T.run && NZ.auto && NZ.type !== 'off') setNoise('off'); } };

/* ---------- 2-minute movement break ---------- */
const MOVES = ['ידיים למעלה, מתיחה ארוכה לתקרה', 'סיבובי כתפיים — 10 קדימה, 10 אחורה', 'הליכה למטבח וכוס מים', 'עמידה על קצות האצבעות וירידה לאט, 15 פעם', 'מתיחת צוואר: אוזן לכתף, לאט לכל צד',
  'ניעור ידיים ורגליים כמו אחרי שחייה', 'הליכה במקום עם ברכיים גבוהות', 'מתיחת גב: ידיים שלובות קדימה, גב עגול', 'פתיחת חלון ו־5 נשימות עמוקות', 'סיבובי פרקי כף יד ורגל', '10 כפיפות ברכיים קטנות ליד הכיסא', 'ריקוד חופשי לשיר אחד 💃'];
const MV = { id: null, left: 120 };
function openMove() {
  const o = $('#move'); closeCel(); o.classList.add('show'); MV.left = 120; nextMove(); $('#mvTxt').textContent = '2:00'; $('#mvArc').style.strokeDashoffset = 0;
  if (!$('#mvChar')) { o.querySelector('.mv-ring').insertAdjacentHTML('beforebegin', withId(charHTML('battery', 'mv-bt'), 'mvChar')); initChars(o); }
  const b = $('#mvChar'); batt(b, 1, true); buddy('eureka', '{קמה|קם} לזוז! 💃', 'dance'); SND.go();
  clearInterval(MV.id); MV.id = setInterval(() => { MV.left--; $('#mvTxt').textContent = Math.floor(MV.left / 60) + ':' + pad(MV.left % 60); $('#mvArc').style.strokeDashoffset = 276.5 * (1 - MV.left / 120);
    if (MV.left % 15 === 0) batt(b, Math.min(9, 1 + Math.round((120 - MV.left) / 120 * 8)));
    if (MV.left % 30 === 0 && MV.left > 0) { nextMove(); SND.tick(); }
    if (MV.left <= 0) stopMove(true); }, 1000);
  setTimeout(() => o.querySelector('[data-act=mvNext]').focus(), 60);
}
function nextMove() { const e = $('#mvEx'); let t; do t = rnd(MOVES); while (t === e.textContent); e.textContent = t; e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }
function stopMove(done) { clearInterval(MV.id); $('#move').classList.remove('show'); if (done) { addPoints(5); SND.tada(); burst(innerWidth / 2, innerHeight / 2, 50); toast('כל הכבוד!', 'הגוף מודה לך. הסוללה מלאה ⚡ (+5 נקודות)', { char: 'battery' }); } }

/* ---------- split a task into steps ---------- */
const openSteps = new Set();
const _taskLi = taskLi;
taskLi = function (t) {
  const s = t.steps || [], d = s.filter(x => x.done).length, o = openSteps.has(t.id);
  return _taskLi(t).replace('<button class="btn small ghost" data-act="del"', `${s.length ? `<span class="energy steps-c">${d}/${s.length}</span>` : ''}<button class="btn small ghost" data-act="stepsToggle" aria-expanded="${o}">${o ? 'סגירה' : 'שלבים'}</button><button class="btn small ghost" data-act="del"`)
    .replace(/<\/li>$/, `<div class="subs ${o ? 'open' : ''}"><div class="inner"><ol>${s.map(x => `<li data-sid="${x.id}" class="${x.done ? 'done' : ''}"><button class="box sm" data-act="subToggle" aria-label="סימון שלב">${CHECK}</button><span class="txt">${esc(x.t)}</span><button class="btn small ghost" data-act="subDel" aria-label="מחיקת שלב">✕</button></li>`).join('')}</ol>
      <div class="add" style="margin-top:6px"><input class="line" data-subin placeholder="שלב קטן…" aria-label="שלב חדש"><button class="btn small" data-act="addSub">הוספה</button></div>
      <div class="note">טיפ: כל שלב — עד 15 דקות. אחרי כל שלב מגיעה הפסקה קטנה.</div></div></div></li>`);
};
function renderNextStep() { const box = $('#nextStep'); if (!box) return; const t = dayTasks(today()).find(x => x.id === S.current && !x.done), s = t && (t.steps || []).find(x => !x.done);
  box.innerHTML = s ? `<span class="hand">השלב הבא:</span> <b>${esc(s.t)}</b> <button class="btn small soft" data-act="subNext">סיימתי שלב ✓</button>` : ''; }
function stepDoneFx(t, el) {
  const r = el.getBoundingClientRect(); burst(r.left + 10, r.top + 10, 16); SND.pop(); addPoints(2);
  if ((t.steps || []).every(x => x.done) && !t.done) { t.done = true; save(); taskDone(t, r.left, r.top); }
  else toast('שלב הושלם ✓', 'הפסקה קטנה לפני השלב הבא?', { char: 'coffee', actions: [{ label: 'ממשיכה', fn: () => { } }, { label: '2 דקות תנועה', fn: openMove }] });
}

/* ---------- streaks (one grace day a week) + 21-day challenge ---------- */
function streak(r) {
  const used = new Set(); let s = 0, d = today(); const doneOn = x => (S.rdone[key(x)] || []).includes(r.id);
  if (!doneOn(d)) d = addDays(d, -1);
  for (let i = 0; i < 400; i++, d = addDays(d, -1)) {
    if (r.created && key(d) < r.created) break;
    if (r.days && !r.days.includes(d.getDay())) continue;
    if (doneOn(d)) { s++; continue; }
    const wk = key(addDays(d, -d.getDay())); if (s && !used.has(wk)) { used.add(wk); continue; } break;
  }
  return s;
}
function renderChal() {
  const box = $('#chalBox'); if (!box) return 0; const c = S.challenge, r = c && S.routines.find(x => x.id === c.rid);
  if (!r) { box.innerHTML = '<div class="note">{בחרי|בחר} הרגל אחד, {ובני|ובנה} אותו 21 יום. {לחצי|לחץ} 🏆 ליד שגרה כדי להתחיל.</div>'; return 0; }
  const st = new Date(c.start + 'T12:00'); let h = '', n = 0;
  for (let i = 0; i < 21; i++) { const d = addDays(st, i), k = key(d), done = (S.rdone[k] || []).includes(r.id), past = k < key(today()), isT = k === key(today()); if (done) n++;
    h += `<i class="${done ? 'ok' : past ? 'miss' : ''} ${isT ? 'today' : ''}" title="${d.getDate()}/${d.getMonth() + 1}">${i + 1}</i>`; }
  box.innerHTML = `<div class="chal-name">${esc(r.t)}</div><div class="dots21">${h}</div><div class="note">${n} מתוך 21 · יום שפספסת לא מוחק כלום — {ממשיכה|ממשיך} מחר 💛</div><button class="btn small ghost" data-act="chalStop">לסיים את האתגר</button>`;
  return n;
}
const _renderRoutines = renderRoutines;
renderRoutines = function () { _renderRoutines();
  $$('#routineList li[data-rid]').forEach(li => { const r = S.routines.find(x => x.id === li.dataset.rid); if (!r) return; const s = streak(r), del = li.querySelector('[data-act=rDel]');
    if (s >= 2) li.querySelector('.txt').insertAdjacentHTML('beforeend', ` <span class="streak" title="ימים ברצף">🔥${s}</span>`);
    if (del) del.insertAdjacentHTML('beforebegin', `<button class="btn small ghost" data-act="chalStart" title="אתגר 21 יום" aria-label="אתגר 21 יום">🏆</button>`); });
  renderChal(); };

/* ---------- daily quote ---------- */
const QUOTES = ['לא צריך לראות את כל המדרגות. רק את הבאה.', 'התחלה קטנה עדיין נחשבת התחלה.', 'מספיק טוב — זה מספיק.', 'היום אני עושה צעד אחד, לא קפיצה.', 'הראש שלי יצירתי, לא מבולגן.',
  'מנוחה היא חלק מהעבודה.', 'מה שעשיתי היום נחשב, גם אם זה פחות ממה שתכננתי.', 'אני לא {מאחרת|מאחר} לחיים שלי. אני בדרך שלי.', 'הצעד הכי קשה הוא הראשון. אחריו כבר יש תנועה.',
  'להתחיל עכשיו, גם בלי חשק. החשק מגיע בדרך.', 'כל וי קטן בונה אמון בעצמי.', 'אני {יכולה|יכול} לעשות דברים קשים — צעד אחר צעד.', 'לא מושלם. נעשה.', 'הבלגן לא אומר עליי כלום. הוא רק מחכה לסדר.',
  'חמש דקות זה יותר מאפס דקות.', 'מה שבשליטתי — שם אני {שמה|שם} את הכוח.', 'יום חלש הוא לא כישלון. הוא יום.', 'אני גאה בעצמי על שאני ממשיכה.', 'השורשים גדלים גם כשלא רואים.',
  'לבחור דבר אחד — זה כבר להתקדם.', 'ההצלחות הקטנות שלי הן אבני הבניין של הגדולות.', 'מותר לי לעצור, לנשום, ולחזור.', 'אני {מתכננת כדי להיות חופשייה, לא כבולה|מתכנן כדי להיות חופשי, לא כבול}.',
  'גם לאט זה קדימה.', 'אני עושה את הטוב ביותר שלי היום, וזה מספיק.', 'לפעמים הדבר הכי פרודוקטיבי הוא כוס מים והפסקה.', 'כל יום הוא דף חדש.', 'אני לא {צריכה|צריך} לזכור הכל. בשביל זה יש לי את הלו"ז.',
  'מה הצעד הכי קטן שאפשר לעשות עכשיו?', 'מגיע לי להיות גאה בעצמי.'];
const HER_QUOTES = [
  { t: "האדם שמזיז הרים, התחיל בלסחוב אבנים קטנות", by: "קונפציוס" },
  { t: "אדם חייב להיות מוכן לוותר על מי שהוא, כדי להפוך למי שהוא יכול להיות", by: "איינשטיין" },
  { t: "כשהם אומרים לך שאתה לא יכול, הם מראים לך את הגבולות שלהם, לא שלך", by: "קווין קינו" },
  { t: "אומץ הוא לא תמיד שאגה, לפעמים אומץ הוא קול חלוש בסוף היום שאומר - מחר אנסה פעם נוספת", by: "מרי אן ראדמאכר" },
  { t: "הדבר היחיד שהוא יותר גרוע מלהתחיל ולהיכשל, הוא לא להתחיל בכלל", by: "סת' גודין" },
  { t: "אם תמיד תנסו להיות נורמלים, לעולם לא תדעו כמה מדהימים אתם יכולים להיות", by: "מאיה אנג'לו" },
  { t: "אדם פסימי רואה את הקושי בכל הזדמנות, אדם אופטימי רואה הזדמנות בכל קושי", by: "ווינסטון צ'רצ'יל" },
  { t: "החולשה הגדולה ביותר שלנו היא הותרנות, הדרך הבטוחה ביותר להצליח היא תמיד להמשיך ולנסות פעם אחת נוספת", by: "תומס אלווס אדיסון" },
  { t: "כל החושך בעולם לא יכול לכבות את האור של נר בודד", by: "אנונימי" },
  { t: "אל תחפשו פתרון קסם, הקסם הוא בתרגול היומיומי של היסודות", by: "שחר כהן" },
  { t: "תרדפו אחרי החזון שלכם, לא אחרי הכסף ובסוף הכסף ירדוף אחריכם", by: "טוני שיי" },
  { t: "רק מי שלוקח סיכון והולך רחוק, מגלה עד כמה רחוק הוא יכול להגיע", by: "אלברט איינשטיין" },
  { t: "לא נכשלתי, הצלחתי למצוא 10,000 דרכים איך זה לא עובד", by: "תומס אלווה אדיסון" },
  { t: "הצלחה היא היכולת לעבור מכישלון לכישלון מבלי לאבד את ההתלהבות", by: "וינסטון צ'רצ'יל" },
  { t: "החלומות שלך לא צריכים להיות גדולים, הם צריכים להיות שלך", by: "גרי וי" },
  { t: "אל תתנו לרעש של דעות של אחרים למנוע מהקול הפנימי שלכם להישמע", by: "סטיב ג'ובס" },
  { t: "זה לא משנה כמה לאט אתה הולך, כל עוד אתה לא עוצר", by: "קונפציוס" },
  { t: "הצבת מטרות זה החלק הראשון בלהפוך את הבלתי נראה לנראה", by: "טוני רובינס" },
  { t: "לעולם לא תוכל לחצות את האוקיינוס עד שיהיה לך את האומץ לאבד את מראה החוף", by: "קריסטופר קולומבוס" },
  { t: "ככל שאדם בטוח יותר בעצמו, כך פוחת אצלו הצורך להוכיח", by: "שחר כהן" },
  { t: "אם אתה לא יכול לעשות דברים גדולים, תעשה דברים קטנים בדרך גדולה", by: "נפוליאון היל" },
  { t: "לא משנה כמה גדולה הבעיה, הקב\"ה גדול יותר" },
  { t: "היכולת לחלום היא הצעד הראשון בדרך להגשמה.", by: "אורסון סקוט קארד" },
  { t: "העולם משתנה על ידי אלה שיש להם את האומץ לדמיין את הבלתי אפשרי.", by: "ג׳ורג׳ ברנרד" },
  { t: "לא משנה מאיזה נקודה התחלת העיקר שהתחלת נקודה" }
];
// all quotes: Eti's file + the short ones + her own added ones (S.myQuotes); hidden ones in S.hideQuotes
const allQuotes = () => (S.myQuotes || []).map(q => ({ t: q.t, by: q.by, mine: q.id })).concat(HER_QUOTES, QUOTES.map(t => ({ t }))).filter(q => !(S.hideQuotes || []).includes(q.t));
function renderQuote() { const e = $('#quoteTxt'); if (!e) return; const L = allQuotes(); if (!L.length) { $('#quote').classList.add('hidden'); return; }
  const d = new Date(), day = Math.floor((d - new Date(d.getFullYear(), 0, 0)) / 864e5), q = L[(day * 7 + (S.quoteOff || 0)) % L.length];
  e.innerHTML = esc(q.t) + (q.by ? ` <span class="q-by">— ${esc(q.by)}</span>` : ''); e.classList.remove('in'); void e.offsetWidth; e.classList.add('in'); }
function renderMyQuotes() { const ul = $('#myQuotes'); if (!ul) return;
  ul.innerHTML = (S.myQuotes || []).map(q => `<li data-qid="${q.id}"><span>${esc(q.t)}${q.by ? ` <span class="q-by">— ${esc(q.by)}</span>` : ''}</span><button class="btn small ghost" data-act="qDel" aria-label="מחיקה">✕</button></li>`).join('')
    || '<li class="note">עוד לא הוספת משפטים משלך</li>';
  $('#qCount').textContent = allQuotes().length; }
const _settings3 = R.settings; R.settings = function () { _settings3(); renderMyQuotes(); };
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; const a = el.dataset.act;
  if (a === 'addQuote') { e.stopPropagation(); const t = $('#qIn').value.trim(), by = $('#qBy').value.trim(); if (!t) return; (S.myQuotes = S.myQuotes || []).unshift({ id: uid(), t, by }); S.quoteOff = 0; save(); $('#qIn').value = $('#qBy').value = ''; renderMyQuotes(); SND.ding(); const b = el.getBoundingClientRect(); burst(b.left, b.top, 18); }
  else if (a === 'qDel') { e.stopPropagation(); S.myQuotes = S.myQuotes.filter(q => q.id !== el.closest('[data-qid]').dataset.qid); save(); renderMyQuotes(); }
  else if (a === 'quoteHide') { e.stopPropagation(); const t = $('#quoteTxt').firstChild.textContent.trim(), m = (S.myQuotes || []).find(q => q.t === t); if (m) S.myQuotes = S.myQuotes.filter(q => q !== m); else (S.hideQuotes = S.hideQuotes || []).push(t); save(); renderQuote(); toast('המשפט לא יופיע יותר', '', { ms: 3000 }); }
}, true);

/* ---------- accountability partner ---------- */
// share: the user picks how — WhatsApp, Gmail, Google Chat or copy. The message opens ready; she sends it herself.
function copyText(txt, then) {
  const ok = () => then && then(), fail = () => toast('ההודעה', esc(txt).replace(/\n/g, '<br>'), { sticky: true });
  if (navigator.clipboard) navigator.clipboard.writeText(txt).then(ok, fail); else fail();
}
function shareText(txt, subject) {
  txt = G(txt); subject = G(subject || 'הלו"ז שלי');
  const p = (S.settings.partnerPhone || '').replace(/\D/g, '').replace(/^0/, '972'), mail = (S.settings.partnerEmail || '').trim();
  toast('איך לשלוח?', esc(txt).replace(/\n/g, '<br>'), { sticky: true, actions: [
    { label: '💬 וואטסאפ', fn: () => window.open('https://wa.me/' + (p.length >= 9 ? p : '') + '?text=' + encodeURIComponent(txt), '_blank') },
    { label: '✉️ מייל', fn: () => window.open('https://mail.google.com/mail/?view=cm&fs=1&to=' + encodeURIComponent(mail) + '&su=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(txt), '_blank') },
    { label: '🗨️ צ\'אט של גוגל', fn: () => copyText(txt, () => { window.open('https://chat.google.com/', '_blank'); toast('ההודעה הועתקה', '{הדביקי|הדבק} אותה בצ\'אט (Ctrl+V)', { char: 'notebook' }); }) },
    { label: '📋 העתקה', fn: () => copyText(txt, () => toast('ההודעה הועתקה', 'אפשר להדביק אותה בכל מקום', { char: 'notebook' })) }] });
}
function daySummary() {
  const n = S.settings.partner ? S.settings.partner + ', ' : '', t = dayTasks(today()), d = t.filter(x => x.done), dow = today().getDay(), rs = S.routines.filter(r => !r.days || r.days.includes(dow)), rd = S.rdone[key(today())] || [];
  const steps = S.dreams.map(x => (x.steps || {})[wkey(0)]).filter(x => x && x.done).length;
  return `${n}הסיכום שלי להיום 💛\n${d.length ? d.map(x => '✓ ' + x.t).join('\n') : 'היום היה יום קשה, ואני עדיין פה.'}${rs.length ? `\n\nשגרות: ${rs.filter(r => rd.includes(r.id)).length} מתוך ${rs.length}` : ''}${steps ? `\nצעדים לחלומות השבוע: ${steps}` : ''}`;
}
function planSummary() {
  const m = Object.assign({}, S.morning[key(today())] || {}); $$('[data-m]').forEach(i => m[i.dataset.m] = i.value); const n = S.settings.partner ? S.settings.partner + ', ' : '';
  const L = ['t1', 't2', 't3'].map(k => m[k]).filter(Boolean);
  return `${n}התכנית שלי להיום ☀️\n${L.map((x, i) => (i + 1) + '. ' + x).join('\n') || '{עוד מתכננת…|עוד מתכנן…}'}${m.why ? `\n\nלמה זה חשוב לי: ${m.why}` : ''}${m.treat ? `\nהפינוק שמחכה לי: ${m.treat}` : ''}\n\n{תשאלי|תשאל} אותי בערב איך היה? 🙏`;
}

/* ---------- memory: where things are + reminders with a picture ---------- */
let pendWhere = null, pendRem = null;
function shrink(file) { return new Promise(res => { const r = new FileReader(); r.onload = () => { const im = new Image(); im.onload = () => { const k = Math.min(1, 480 / Math.max(im.width, im.height)), c = document.createElement('canvas');
  c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); res(c.toDataURL('image/jpeg', .72)); }; im.src = r.result; }; r.readAsDataURL(file); }); }
R.memory = function () {
  const q = ($('#whereSearch') && $('#whereSearch').value || '').trim();
  $('#whereList').innerHTML = S.where.filter(w => !q || (w.what + ' ' + w.place).includes(q)).map(w => `<li data-wid="${w.id}">${w.img ? `<img src="${w.img}" alt="" data-act="bigImg">` : '<span class="pin">📍</span>'}<div><b>${esc(w.what)}</b><div class="note">${esc(w.place)}</div></div><button class="btn small ghost" data-act="whereDel" aria-label="מחיקה">✕</button></li>`).join('')
    || `<li class="note">${q ? 'לא מצאתי. אולי במילה אחרת?' : 'מה תמיד הולך לאיבוד? המפתחות, המטען, המספריים…'}</li>`;
  const fmt = a => { if (!a) return 'בלי שעה'; const d = new Date(a); return fG.format(d) + ' · ' + pad(d.getHours()) + ':' + pad(d.getMinutes()); };
  $('#remList').innerHTML = S.reminders.slice().sort((a, b) => (!!a.done - !!b.done) || String(a.at).localeCompare(String(b.at))).map(r => `<li data-rid2="${r.id}" class="${r.done ? 'done' : ''}">${r.img ? `<img src="${r.img}" alt="" data-act="bigImg">` : '<span class="pin">🔔</span>'}
    <div><b>${esc(r.text)}</b><div class="note"><bdi>${fmt(r.at)}</bdi></div></div><button class="btn small ${r.done ? 'ghost' : 'soft'}" data-act="remDone" aria-label="${r.done ? 'להחזיר' : 'בוצע'}">${r.done ? '↺' : '✓'}</button><button class="btn small ghost" data-act="remDel" aria-label="מחיקה">✕</button></li>`).join('')
    || '<li class="note">למשל תמונה של המדף שצריך לסדר, או של המוצר שצריך להזמין</li>';
  const pg = $('#page'), cards = pg.querySelectorAll('.card');
  if (!$('#memChar')) { cards[0].insertAdjacentHTML('afterbegin', withId(charHTML('notebook', 'peek play'), 'memChar')); cards[1].insertAdjacentHTML('afterbegin', withId(charHTML('alarm', 'peek play'), 'remChar')); initChars(pg); }
  const ws = $('#whereSearch'); if (ws && !ws.dataset.b) { ws.dataset.b = 1; ws.oninput = () => R.memory(); }
};

/* ---------- screens get the new parts ---------- */
const _now2 = R.now; R.now = function () { _now2(); renderQuote(); renderNextStep(); syncNoise(); };
const _day2 = R.day; R.day = function () { _day2(); renderEv(); };
const _settings2 = R.settings; R.settings = function () { _settings2(); syncNoise(); };
const _celebrate2 = celebrate;
celebrate = function (kind, extra) { _celebrate2(kind, extra); $('#celMove').classList.toggle('hidden', kind !== 'stopwatch'); if (kind === 'stopwatch') fireEvents('timer'); };

/* ---------- clicks (capture) ---------- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act], [data-noise]'); if (!el) return;
  const a = el.dataset.act, li = el.closest('li[data-id]'), task = li ? dayTasks(today()).find(x => x.id === li.dataset.id) : null, mine = () => e.stopPropagation();
  if (el.dataset.noise) { mine(); setNoise(el.dataset.noise); SND.pop(); return; }
  switch (a) {
    case 'estEdit': { mine(); const inp = document.createElement('input'); inp.type = 'number'; inp.min = '5'; inp.step = '5'; inp.value = task.est || ''; inp.className = 'line est-in'; inp.setAttribute('aria-label', 'כמה דקות?');
      let fin = false; const done = ok => { if (fin) return; fin = true; if (ok) { const v = Math.round(+inp.value); task.est = v > 0 ? String(v) : ''; save(); SND.pop(); } R.day(); };
      inp.addEventListener('keydown', k => { if (k.key === 'Enter') { k.preventDefault(); k.stopPropagation(); done(true); } else if (k.key === 'Escape') { k.stopPropagation(); done(false); } });
      inp.addEventListener('blur', () => done(true)); el.replaceWith(inp); inp.focus(); inp.select(); break; }
    case 'mvOpen': { mine(); const o = li.classList.toggle('mvo'); el.setAttribute('aria-expanded', o); SND.pop(); break; }
    case 'mvTo': { mine(); task.shift = el.dataset.sh; save(); SND.swish(); R.day();
      buddy('proud', 'העברתי ' + SHL[el.dataset.sh].slice(2).trim(), 'thumb'); break; }
    case 'stepsToggle': { mine(); openSteps.has(task.id) ? openSteps.delete(task.id) : openSteps.add(task.id); const o = openSteps.has(task.id); li.querySelector('.subs').classList.toggle('open', o); el.textContent = o ? 'סגירה' : 'שלבים'; el.setAttribute('aria-expanded', o); if (o) setTimeout(() => li.querySelector('[data-subin]').focus(), 300); break; }
    case 'addSub': { mine(); const i = li.querySelector('[data-subin]'), v = i.value.trim(); if (!v) return; (task.steps = task.steps || []).push({ id: uid(), t: v }); save(); R.day(); SND.pop(); setTimeout(() => { const n = $(`li[data-id="${task.id}"] [data-subin]`); if (n) n.focus(); }, 50); break; }
    case 'subToggle': { mine(); const s = task.steps.find(x => x.id === el.closest('[data-sid]').dataset.sid); s.done = !s.done; save(); el.closest('[data-sid]').classList.toggle('done', s.done); if (s.done) stepDoneFx(task, el); setTimeout(() => { if ($('#dayTasksM')) R.day(); }, 700); break; }
    case 'subDel': { mine(); task.steps = task.steps.filter(x => x.id !== el.closest('[data-sid]').dataset.sid); save(); R.day(); break; }
    case 'subNext': { mine(); const t = dayTasks(today()).find(x => x.id === S.current), s = t && t.steps.find(x => !x.done); if (!s) return; s.done = true; save(); stepDoneFx(t, el); renderNextStep(); break; }
    case 'move': mine(); openMove(); break;
    case 'mvNext': mine(); nextMove(); break;
    case 'mvStop': mine(); stopMove(MV.left < 60); break;
    case 'chalStart': { mine(); const id = el.closest('[data-rid]').dataset.rid; S.challenge = { rid: id, start: key(today()) }; save(); renderRoutines(); SND.tada(); act('#rChar', 'jump'); buddy('proud', 'אתגר 21 יום יוצא לדרך! 🏆', 'cheer'); break; }
    case 'chalStop': mine(); S.challenge = null; save(); renderRoutines(); break;
    case 'rToggle': setTimeout(() => { const c = S.challenge; if (!c) return; const n = renderChal();
      if ((c.lastN || 0) < n && [7, 14, 21].includes(n)) { c.lastN = n; save(); setTimeout(() => celebrate('medal', n === 21 ? '21 יום! ההרגל הזה כבר שלך 🏅' : n + ' ימים באתגר! {ממשיכה|ממשיך} 🏅'), 600); } }, 50); break;
    case 'addEv': { mine(); const w = $('#evWhen').value, t = $('#evText').value.trim(), k = $('#evTask').value.trim(); if (!t || (w === 'taskDone' && !k)) { buddy('curious', 'חסר מה להזכיר' + (w === 'taskDone' ? ' או איזו משימה' : ''), 'think'); return; }
      S.events.push({ id: uid(), when: w, task: k, text: t }); save(); $('#evText').value = $('#evTask').value = ''; renderEv(); SND.ding(); break; }
    case 'evDel': mine(); S.events = S.events.filter(x => x.id !== el.closest('[data-eid]').dataset.eid); save(); renderEv(); break;
    case 'addWhere': { mine(); const w = $('#whatIn').value.trim(), p = $('#placeIn').value.trim(); if (!w || !p) { buddy('curious', 'מה, ואיפה? 🙂', 'think'); return; } S.where.unshift({ id: uid(), what: w, place: p, img: pendWhere }); if (!trySave()) { S.where.shift(); return; }
      pendWhere = null; $('#whatIn').value = $('#placeIn').value = ''; $('#whereImgNote').textContent = ''; R.memory(); SND.ding(); act('#memChar', 'note'); break; }
    case 'whereDel': mine(); S.where = S.where.filter(x => x.id !== el.closest('[data-wid]').dataset.wid); save(); R.memory(); break;
    case 'addRem': { mine(); const t = $('#remText').value.trim(); if (!t) return; const d = $('#remDate').value, tm = $('#remTime').value, at = d ? d + 'T' + (tm || '09:00') : (tm ? key(today()) + 'T' + tm : '');
      S.reminders.push({ id: uid(), text: t, at, img: pendRem }); if (!trySave()) { S.reminders.pop(); return; } pendRem = null; $('#remText').value = ''; $('#remImgNote').textContent = ''; R.memory(); SND.ding(); act('#remChar', 'ring'); break; }
    case 'remDone': { mine(); const r = S.reminders.find(x => x.id === el.closest('[data-rid2]').dataset.rid2); r.done = !r.done; save(); if (r.done) { const b = el.getBoundingClientRect(); burst(b.left, b.top, 20); SND.ding(); } R.memory(); break; }
    case 'remDel': mine(); S.reminders = S.reminders.filter(x => x.id !== el.closest('[data-rid2]').dataset.rid2); save(); R.memory(); break;
    case 'bigImg': mine(); toast('', '', { img: el.src, ms: 8000 }); break;
    case 'share': mine(); shareText(daySummary(), 'הסיכום שלי להיום'); break;
    case 'sharePlan': mine(); shareText(planSummary(), 'התכנית שלי להיום'); break;
    case 'nextQuote': mine(); S.quoteOff = (S.quoteOff || 0) + 1; save(); renderQuote(); SND.pop(); break;
    case 'testNotify': mine(); notify('ככה נראית התראה', 'בדיוק ככה היא תקפוץ 🙂', { char: 'alarm', play: 'ring' }); break;
  }
}, true);
document.addEventListener('input', e => { if (e.target.dataset && e.target.dataset.noiseVol != null) { S.settings.noiseVol = +e.target.value; save(); syncNoise(); if (NZ.gain) NZ.gain.gain.setTargetAtTime(vol(), NZ.ctx.currentTime, .1); } });
document.addEventListener('change', async e => { const i = e.target; if (i.id !== 'wherePhoto' && i.id !== 'remPhoto') return; const f = i.files[0]; if (!f) return; const d = await shrink(f);
  if (i.id === 'wherePhoto') { pendWhere = d; $('#whereImgNote').textContent = ' ✓ תמונה נוספה'; } else { pendRem = d; $('#remImgNote').textContent = ' ✓ תמונה נוספה'; } });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && $('#move.show')) stopMove(false);
  if (e.key === 'Enter' && e.target.dataset && e.target.dataset.subin != null) { e.preventDefault(); e.target.nextElementSibling.click(); } });

let winsBefore = 0; document.addEventListener('click', e => { if (e.target.closest('[data-act="doneNow"]')) winsBefore = S.wins.length; }, true);
document.addEventListener('click', e => { if (e.target.closest('[data-act="doneNow"]') && S.wins.length > winsBefore) { const w = S.wins[S.wins.length - 1]; fireEvents('anyTask'); fireEvents('taskDone', w.t); } });

/* =====================================================================
   v7: tasks and events by day or hour — from the week and the month,
       one shared list (S.tasks) so day / week / month stay in sync
   ===================================================================== */
const byTime = (a, b) => (a.time ? 0 : 1) - (b.time ? 0 : 1) || String(a.time || '').localeCompare(String(b.time || ''));
const itemTag = x => (x.kind === 'event' ? '📅 ' : '') + (x.time ? `<bdi class="tm">${x.time}</bdi> ` : '');
const isPast = d => key(d) < key(today());
const shiftOf = tm => { const m = toMin(tm), e = toMin(S.settings.eStart); return m == null || e == null ? '' : m >= e - 30 ? 'e' : 'm'; };
// day screen: time badge + sorted by hour
const _taskLi2 = taskLi;
taskLi = function (t) { let h = _taskLi2(t); if (t.time || t.kind === 'event') h = h.replace('<span class="txt">', `<span class="txt">${itemTag(t)}`); return t.kind === 'event' ? h.replace(/^<li data-id="([^"]+)" class="/, '<li data-id="$1" class="ev ') : h; };
const _day3 = R.day;
R.day = function () { const all = dayTasks(today()); all.sort(byTime); _day3(); const ti = $('#taskTime'); if (ti) ti.value = ''; };

// week: items with hours, past days get a check, click a day to open it
const _week3 = R.week;
R.week = function () { _week3();
  $$('#weekGrid .d').forEach(el => { const k = el.dataset.k, d = new Date(k + 'T12:00'), t = (S.tasks[k] || []).slice().sort(byTime);
    el.querySelector('ul').innerHTML = t.map(x => `<li class="${x.done ? 'done' : ''} ${x.kind === 'event' ? 'ev' : ''}"><i class="dot cat-${x.cat}"></i><span>${itemTag(x)}${esc(x.t)}</span></li>`).join('');
    el.querySelector('h3').insertAdjacentHTML('afterend', `<button class="d-add" data-act="ddOpen" data-k="${k}" aria-label="הוספה ל${el.querySelector('h3').textContent}">＋</button>`);
    if (isPast(d)) { el.classList.add('past'); el.insertAdjacentHTML('afterbegin', `<span class="past-ok" title="היום הזה עבר">${CHECK}</span>`); }
    el.setAttribute('data-act', 'ddOpen'); el.setAttribute('tabindex', '0'); el.setAttribute('role', 'button'); });
};
// month: small list of the day's items, past days get a check
const _month3 = R.month;
R.month = function () { _month3();
  const cells = $$('#monthGrid .c'); if (!cells.length) return;
  const start = monthStartFromTitle();
  cells.forEach((c, i) => { const d = addDays(start, i), k = key(d), t = (S.tasks[k] || []).slice().sort(byTime);
    c.dataset.k = k; c.setAttribute('data-act', 'ddOpen'); c.setAttribute('tabindex', '0'); c.setAttribute('role', 'button'); c.setAttribute('aria-label', d.getDate() + '/' + (d.getMonth() + 1) + (t.length ? ', ' + t.length + ' פריטים' : ''));
    if (t.length) c.insertAdjacentHTML('beforeend', `<span class="c-items">${t.slice(0, 3).map(x => `<i class="${x.done ? 'done' : ''} ${x.kind === 'event' ? 'ev' : ''}">${x.time ? x.time + ' ' : ''}${esc(x.t)}</i>`).join('')}${t.length > 3 ? `<i class="more">ועוד ${t.length - 3}</i>` : ''}</span>`);
    if (isPast(d)) { c.classList.add('past'); c.insertAdjacentHTML('beforeend', `<span class="past-ok">${CHECK}</span>`); } });
};
// the month code keeps its start date to itself: find it again the same way
function monthStartFromTitle() {
  const mStart = d => addDays(d, 1 - heb(d).d), mLen = s => { let n = 0; while (n < 31 && heb(addDays(s, n)).d === n + 1) n++; return n; };
  let start = mStart(today()); for (let i = 0; i < Math.abs(moOff); i++) start = moOff > 0 ? addDays(start, mLen(start)) : mStart(addDays(start, -1));
  return start;
}

// the day dialog
let ddKey = null, ddKind = 'task';
function ddRender() {
  const d = new Date(ddKey + 'T12:00'), t = (S.tasks[ddKey] = S.tasks[ddKey] || []); t.sort(byTime);
  $('#ddTitle').textContent = 'יום ' + DAYS[d.getDay()] + ' · ' + gem(heb(d).d) + ' ' + fHM.format(d);
  $('#ddSub').textContent = fG.format(d) + (isPast(d) ? ' · היום הזה עבר ✓' : key(d) === key(today()) ? ' · היום' : '');
  $('#ddList').innerHTML = t.map(x => `<li data-did="${x.id}" class="${x.done ? 'done' : ''} ${x.kind === 'event' ? 'ev' : ''}"><button class="box" data-act="ddToggle" aria-label="סימון ${esc(x.t)}" aria-pressed="${!!x.done}">${CHECK}</button><i class="dot cat-${x.cat}"></i><span class="txt">${itemTag(x)}${esc(x.t)}</span><span class="energy">${(x.shift || 'm') === 'e' ? 'ערב' : x.shift === 'b' ? 'סל' : 'בוקר'}</span><button class="btn small ghost" data-act="ddDel" aria-label="מחיקת ${esc(x.t)}">✕</button></li>`).join('')
    || '<li class="note">עוד אין כלום ביום הזה</li>';
}
function ddOpen(k) { ddKey = k; ddRender(); const dl = $('#dayDlg'); if (!dl.open) dl.showModal(); $('#ddIn').value = ''; $('#ddTime').value = ''; setTimeout(() => $('#ddIn').focus(), 80); SND.pop(); }
function ddRefresh() { save(); ddRender(); if ($('#weekGrid')) R.week(); else if ($('#monthGrid')) R.month(); else if ($('#dayTasksM')) R.day(); }
// the shift is chosen from the hour when there is one
document.addEventListener('input', e => { if (e.target.id !== 'ddTime' && e.target.id !== 'taskTime') return; const m = toMin(e.target.value), eS = toMin(S.settings.eStart); if (m == null || eS == null) return;
  const sel = e.target.id === 'ddTime' ? $('#ddShift') : $('#taskShift'); if (sel) sel.value = m >= eS - 30 ? 'e' : 'm'; });
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act], #ddKind .chip'); if (!el) return;
  if (el.matches('#ddKind .chip')) { e.stopPropagation(); ddKind = el.dataset.k; $$('#ddKind .chip').forEach(c => c.classList.toggle('on', c === el)); $('#ddIn').placeholder = ddKind === 'event' ? 'איזה אירוע? (חתונה, תור לרופא…)' : 'מה צריך לעשות?'; return; }
  const a = el.dataset.act, li = el.closest('[data-did]'), item = li && (S.tasks[ddKey] || []).find(x => x.id === li.dataset.did);
  switch (a) {
    case 'ddOpen': e.stopPropagation(); ddOpen(el.dataset.k || el.closest('[data-k]').dataset.k); break;
    case 'ddClose': e.stopPropagation(); $('#dayDlg').close(); break;
    case 'ddAdd': { e.stopPropagation(); const t = $('#ddIn').value.trim(); if (!t) { $('#ddIn').focus(); return; }
      S.tasks[ddKey].push({ id: uid(), t, kind: ddKind === 'event' ? 'event' : undefined, time: $('#ddTime').value, shift: shiftOf($('#ddTime').value) || $('#ddShift').value, cat: $('#ddCat').value }); ddRefresh(); SND.ding();
      const b = el.getBoundingClientRect(); burst(b.left + b.width / 2, b.top, 18); $('#ddIn').value = ''; $('#ddTime').value = ''; $('#ddIn').focus(); break; }
    case 'ddToggle': { e.stopPropagation(); item.done = !item.done; if (item.done) { const b = el.getBoundingClientRect(); if (ddKey === key(today())) { save(); taskDone(item, b.left, b.top); } else { burst(b.left, b.top, 16); SND.ding(); } } ddRefresh(); break; }
    case 'ddDel': e.stopPropagation(); S.tasks[ddKey] = S.tasks[ddKey].filter(x => x !== item); SND.swish(); ddRefresh(); break;
  }
}, true);
document.addEventListener('keydown', e => { if ((e.key === 'Enter' || e.key === ' ') && e.target.dataset && e.target.dataset.act === 'ddOpen' && e.target.matches('.d, .c')) { e.preventDefault(); ddOpen(e.target.dataset.k); }
  if (e.key === 'Enter' && (e.target.id === 'ddIn' || e.target.id === 'ddTime')) { e.preventDefault(); $('[data-act=ddAdd]').click(); } });

// reminder before anything with an hour today (uses the same "minutes before" setting as the shifts)
setInterval(() => { const nb = S.settings.nBefore === 'off' ? null : +(S.settings.nBefore || 10); if (nb == null) return; const m = nowMin();
  dayTasks(today()).forEach(x => { const t = toMin(x.time); if (t == null || x.done) return;
    if (m >= t - nb && m < t) once('at-' + x.id, () => notify(`${x.kind === 'event' ? 'אירוע' : 'משימה'} בעוד ${t - m} דקות`, `${esc(x.t)} · <bdi>${x.time}</bdi>`, { char: 'alarm', play: 'ring' })); }); }, 20000);

/* v8: an inspiring sentence in focus mode */
const _openFocus = openFocus;
openFocus = function () { _openFocus(); const e = $('#fzQuote'), L = allQuotes(); if (!e || !L.length) return; const q = rnd(L);
  e.innerHTML = esc(q.t) + (q.by ? ` <span class="q-by">— ${esc(q.by)}</span>` : ''); e.style.animation = 'none'; void e.offsetWidth; e.style.animation = ''; };

const _memory2 = R.memory; R.memory = function () { _memory2(); renderEv(); };
/* ---------- a short guided tour with the squirrel ---------- */
const TOUR = [
  { sel: '#brain', top: true, t: 'שלום! אני {סקווירי|סקוויר}', p: 'אני {מלווה|מלווה} אותך בכל האתר: {מעודדת, מזכירה וחוגגת|מעודד, מזכיר וחוגג} איתך. אפשר ללחוץ עליי, ואני {זזה|זז}.', f: 'caring', m: 'wave' },
  { sel: '#dock', t: 'כאן {עוברת|עובר} בין המסכים', p: 'כאן מופיעים המסכים העיקריים. בהגדרות {אפשר לבחור|אפשר לבחור} אילו מסכים יופיעו, ובמקלדת: המקשים 1–9 ו־0.', f: 'curious', m: 'point' },
  { sel: '#page .hero', top: true, t: 'למעלה: מה עושים עכשיו', p: '{לחצי|לחץ} ▶ ליד משימה ברשימה, והיא עולה לכאן. לא {יודעת|יודע} מה? "{תבחרי|תבחר} בשבילי" (או המקש P), ואני {בוחרת|בוחר}. כשגמרת — "סיימתי!".', f: 'focused', m: 'point' },
  { sel: '#timer', card: true, t: 'טיימר ורעש רקע', p: '{בחרי|בחר} כמה דקות {ולחצי|ולחץ} "התחלה". מתחת יש רעש רקע לריכוז: לבן, ורוד, חום, גשם או ים.', f: 'focused', m: 'thumb' },
  { sel: '#page [data-act=helpToggle]', t: 'כשקשה', p: '"הלכתי לאיבוד", "יום חלש", "רגע להירגע", "2 דקות תנועה" — לחיצה אחת, ואני {עוזרת|עוזר}.', f: 'empathetic', m: 'heart' },
  { sel: '.quick', top: true, t: 'מיקוד, צלילים ועזרה', p: 'מצב מיקוד (F) משאיר רק את המשימה ואת הטיימר. הכפתור "?" פותח את קיצורי המקלדת, ומשם אפשר להתחיל את הסיור הזה שוב.', f: 'curious', m: 'think' },
  { sel: '#dock a[href="#house"]', t: 'בלוטים ופינוקים', p: 'על כל משימה {את מקבלת|אתה מקבל} בלוט. בבלוטים {קונה|קונה} פינוקים {שכתבת|שכתבת} לעצמך, או דברים לבית שלי.', f: 'eureka', m: 'cheer' },
  { sel: '#dock a[href="#day"]', t: '{מתחילה|מתחיל}?', p: 'הצעד הראשון: להוסיף כמה משימות במסך "היום", או לעשות תכנון בוקר של 5 דקות.', f: 'proud', m: 'jump', last: true }
];
let tourI = -1;
function startTour() { $$('dialog[open]').forEach(d => d.close()); if (!$('#nowTask')) { location.hash = '#day'; setTimeout(startTour, 900); return; }
  tourI = 0; $('#tour').classList.add('show'); tourShow(); }
function tourShow() {
  const s = TOUR[tourI]; let el = $(s.sel); if (!el) return tourGo(1); if (s.card) el = el.closest('.card') || el;
  if (s.top) scrollTo({ top: 0, behavior: 'smooth' }); else if (!el.closest('#dock')) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
  $('#tourN').textContent = (tourI + 1) + ' / ' + TOUR.length; $('#tourT').textContent = s.t; $('#tourP').textContent = s.p;
  $('#tourNext').textContent = s.last ? 'יאללה!' : 'הבא'; $('[data-act=tourBack]').style.visibility = tourI ? '' : 'hidden';
  buddy(s.f, s.t, s.m);
  setTimeout(() => { html.classList.remove('dock-away'); const r = el.getBoundingClientRect(), pad = 10, h = $('#tourHole'), c = $('#tourCard');
    Object.assign(h.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
    const cw = Math.min(380, innerWidth - 24), below = r.bottom + 20 + 220 < innerHeight;
    c.style.width = cw + 'px'; c.style.left = Math.max(12, Math.min(innerWidth - cw - 12, r.left + r.width / 2 - cw / 2)) + 'px';
    c.style.top = below ? r.bottom + 20 + 'px' : ''; c.style.bottom = below ? '' : (innerHeight - r.top + 20) + 'px';
    if (!below && r.top < 240) { c.style.bottom = ''; const side = r.left > cw + 40 ? r.left - cw - 24 : innerWidth - r.right > cw + 40 ? r.right + 24 : null;
      c.style.top = Math.max(12, Math.min(innerHeight - 260, r.top + r.height / 2 - 110)) + 'px'; if (side != null) c.style.left = side + 'px'; }
    c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); $('#tourNext').focus(); }, s.top || !el.closest('#dock') ? 550 : 80);
}
function tourGo(d) { tourI += d; if (tourI < 0) tourI = 0; if (tourI >= TOUR.length) return tourEnd(true); SND.tick(); tourShow(); }
function tourEnd(done) { $('#tour').classList.remove('show'); tourI = -1; S.toured = 1; save(); if (done) { SND.tada(); burst(innerWidth / 2, innerHeight / 2, 50); buddy('proud', 'זהו! אני פה אם צריך 💛', 'wave'); } }
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; const a = el.dataset.act;
  if (a === 'tour') { e.stopPropagation(); startTour(); } else if (a === 'tourNext') { e.stopPropagation(); tourGo(1); } else if (a === 'tourBack') { e.stopPropagation(); tourGo(-1); } else if (a === 'tourEnd') { e.stopPropagation(); tourEnd(false); } }, true);
document.addEventListener('keydown', e => { if (tourI < 0) return; if (e.key === 'Escape') { e.stopImmediatePropagation(); tourEnd(false); } else if (e.key === 'ArrowLeft') tourGo(1); else if (e.key === 'ArrowRight') tourGo(-1); }, true);
addEventListener('resize', () => { if (tourI >= 0) tourShow(); });
$('#welcomeGo').addEventListener('click', () => { if (!S.toured) setTimeout(startIntro, 1500); });

// masculine / feminine: switch live, from the first visit form or the settings
document.addEventListener('change', e => { const i = e.target; if (i.dataset && (i.dataset.w === 'gender' || i.dataset.s === 'gender')) { S.settings.gender = i.value; save(); regender(); sqGender(); if (i.dataset.s) render(); SND.pop(); } });

/* ---------- the squirrel inside the screens: empty lists, focus, celebrations, morning ---------- */
const sqEmpty = (p, h) => `<div class="sq-empty">${sqMini(p, '', 92)}<div>${h}</div></div>`;
const _renderSq = render;
render = function () { _renderSq(); $$('#page .sq-mini').forEach(i => { i.src = SQP() + i.dataset.pose + '.png'; }); };
// empty lists get the squirrel with a friendly next step
const _rDaySq = R.day;
R.day = function () { _rDaySq();
  const e = (id, p, t) => { const ul = $(id); if (ul && !ul.querySelector('li:not(.note)')) ul.innerHTML = `<li class="sq-li">${sqEmpty(p, t)}</li>`; };
  e('#dayTasksM', 'point', 'עוד אין משימות לבוקר.<br>{כתבי|כתוב} משימה ראשונה, ואני {אזכיר|אזכיר} לך.');
  e('#dayTasksE', 'stand-curious', 'עוד אין משימות לערב.'); };
const _rReviewSq = R.review;
R.review = function () { _rReviewSq(); const ul = $('#winList'); if (ul && !ul.querySelector('li:not(.note)')) ul.innerHTML = `<li class="sq-li">${sqEmpty('heart', 'ההצלחות יופיעו כאן לבד, בכל פעם {שאת מסמנת|שאתה מסמן} משימה. אני {שומרת|שומר} לך אותן 💛')}</li>`; };
const _rDreamsSq = R.dreams;
R.dreams = function () { _rDreamsSq(); const l = $('#dreamList'); if (l && !S.dreams.length) l.innerHTML = `<div class="card">${sqEmpty('think', '<div class="hand big">עוד אין חלומות.</div><div class="note">מה הדבר שהכי היית רוצה שיקרה השנה? {ספרי|ספר} לי, ונפרק אותו יחד לצעדים קטנים.</div>')}</div>`; };

// focus mode: the squirrel sits quietly by the timer, gives a thumb at half time and cheers at the end
let fzHalfT = 0;
const _dtSq = drawTimer;
drawTimer = function () { _dtSq(); const s = $('#fzSq'); if (!s) return;
  if (T.left >= T.total) fzHalfT = 0;
  if (T.run && !fzHalfT && T.left <= T.total / 2) fzHalfT = Date.now();
  const p = T.left <= 0 ? 'cheer' : (fzHalfT && Date.now() - fzHalfT < 4000) ? 'thumb' : T.run ? 'sit' : 'stand-caring';
  if (s.dataset.pose !== p) { s.dataset.pose = p; s.src = SQP() + p + '.png'; } };
const _openFocusSq = openFocus;
openFocus = function () { _openFocusSq(); const s = $('#fzSq'); if (s) { s.dataset.pose = ''; drawTimer(); } };

// celebrations: the squirrel celebrates next to the prize
const _celebrateSq = celebrate;
celebrate = function (kind, extra) { _celebrateSq(kind, extra); const s = $('#celSq'); if (s) { const p = rnd(['cheer', 'jump', 'heart', 'laugh']); s.dataset.pose = p; s.src = SQP() + p + '.png'; } };

// morning planning: the squirrel answers how you feel and how much energy you have
document.addEventListener('click', e => {
  const c = e.target.closest('[data-pick] .chip'); if (!c) return; const t = c.textContent, g = c.closest('[data-pick]').dataset.pick;
  if (g === 'mood') { if (t.includes('😊')) buddy('eureka', 'איזה יופי! {בואי|בוא} ננצל את זה', 'cheer');
    else if (t.includes('😐')) buddy('caring', 'בסדר גמור. צעד קטן אחד, ונראה', 'thumb');
    else if (t.includes('😔')) buddy('empathetic', 'אני כאן איתך. היום מספיק דבר אחד קטן 💛', 'heart');
    else buddy('empathetic', '{בואי|בוא} נבחר רק דבר אחד ראשון', 'think'); }
  if (g === 'energy') { if (t.split('🔋').length === 2) buddy('empathetic', 'אז היום משימות קלות. זה בסדר גמור', 'heart');
    else if (t.split('🔋').length === 4) buddy('eureka', 'מלא אנרגיה! זה הזמן למשימה הגדולה', 'jump'); else buddy('caring', 'אנרגיה טובה לצעדים יציבים', 'thumb'); }
});
document.addEventListener('change', e => { const i = e.target; if (i.dataset && i.dataset.m === 't1' && i.value.trim()) buddy('proud', 'מעולה! זה הדבר הכי חשוב היום', 'thumb'); });

/* ---------- the day with the squirrel: opening, end of day ---------- */
// opening: the first visit of a new day — a greeting and an invitation to plan
const welcomed = () => !!(S.settings.mStart || S.settings.eStart);
let greeted = false;
function dayOpen() { if (!welcomed()) return; const k = key(today()); if (S.lastOpen === k) return; S.lastOpen = k; save(); if (!S.toured) return; greeted = true;
  const n = S.settings.name ? ' ' + S.settings.name : '', planned = S.morning[k] && (S.morning[k].t1 || S.morning[k].mood);
  const hr = new Date().getHours(), hi = hr < 12 ? 'בוקר טוב' : hr < 17 ? 'צהריים טובים' : 'ערב טוב';
  setTimeout(() => { buddy('caring', planned || location.hash === '#morning' ? hi + n + '! יום טוב לך 🌱' : '', 'wave', true);
    if (!planned && location.hash !== '#morning') toast(hi + n + '!', '5 דקות של תכנון, ו{את מתחילה|אתה מתחיל} את היום בראש שקט.', { sq: 'wave', sticky: true,
      actions: [{ label: 'לתכנון בוקר', fn: () => { location.hash = '#morning'; } }, { label: 'אחר כך', fn: () => {} }] }); }, 1500); }
// end of day: when the evening shift ends (or at 21:30) — what you did, no judging, and the first step for tomorrow
setInterval(() => { if (!welcomed() || document.hidden) return; const end = toMin(S.settings.eEnd) || toMin('21:30');
  if (nowMin() < end - 10) return;
  once('eod', () => { if (typeof closeShift === 'function') return closeShift('e'); const d = dayTasks(today()).filter(x => x.done).length;
    buddy('proud', '', 'heart');
    toast('סוף היום', (d ? `${d === 1 ? 'משימה אחת' : d + ' משימות'} {מאחורייך|מאחוריך} היום.` : 'היום היה יום. וזה מספיק.') + ' מה הדבר הראשון מחר?', { sq: 'heart', sticky: true,
      actions: [{ label: 'לבחור משימה למחר', fn: () => ddOpen(key(addDays(today(), 1))) }, { label: 'לשתף', fn: () => shareText(daySummary(), 'הסיכום שלי להיום') }] }); }); }, 60000);
dayOpen(); $('#welcomeGo').addEventListener('click', () => setTimeout(dayOpen, 600));

/* ---------- the bottom bar shows only the screens the user picked (5 main ones at first) ---------- */
const DOCK_DEF = ['day', 'week', 'morning', 'treats'];
const dockList = () => Array.isArray(S.settings.dock) ? S.settings.dock : DOCK_DEF;
function applyDock() { const on = dockList();
  $$('#dock a').forEach(a => { const n = a.getAttribute('href').slice(1); a.hidden = !(n === 'settings' || on.includes(n)); });
  requestAnimationFrame(movePill); }
function renderDockPick() { const box = $('#dockPick'); if (!box) return; const on = dockList();
  const all = $$('#dock a').map(a => [a.getAttribute('href').slice(1), a.textContent.trim(), a.dataset.key]).filter(x => x[0] !== 'settings');
  box.innerHTML = all.map(([n, t]) => `<button class="chip ${on.includes(n) ? 'on' : ''}" data-dock="${n}" aria-pressed="${on.includes(n)}">${esc(t)}</button>`).join('');
  const off = all.filter(x => !on.includes(x[0]));
  $('#dockMore').innerHTML = off.length ? 'לפתוח עכשיו: ' + off.map(([n, t, k]) => `<a href="#${n}">${esc(t)}</a> <kbd>${k}</kbd>`).join(' · ') : ''; }
const _rSetDock = R.settings;
R.settings = function () { _rSetDock(); renderDockPick(); };
document.addEventListener('click', e => { const c = e.target.closest('[data-dock]'); if (!c) return; e.stopPropagation();
  const n = c.dataset.dock, l = dockList().slice(), i = l.indexOf(n);
  if (i >= 0) { if (l.length <= 2) { buddy('caring', 'כדאי להשאיר לפחות שני מסכים בסרגל', 'think', true); return; } l.splice(i, 1); } else l.push(n);
  S.settings.dock = l; save(); applyDock(); renderDockPick(); SND.pop(); }, true);
applyDock();

/* ---------- everything that moves with the scroll ---------- */
const TICK =['צעד אחד בכל פעם', 'לא צריך מושלם, צריך להתחיל', '{את עושה את זה|אתה עושה את זה}', 'רק 5 דקות', 'כל משימה קטנה נחשבת', '{נושמת. ממשיכה|נושם. ממשיך}', 'מגיע לך פינוק'];
function addTicker() {      // a hand-written ribbon at the bottom of every screen, pushed by the scroll
  const s = TICK.concat(TICK).map(t => `<span>${t}</span><i>✦</i>`).join('');
  $('#page').insertAdjacentHTML('beforeend', `<div class="ticker" aria-hidden="true"><div class="tk a">${s}</div><div class="tk b">${s}</div></div>`);
}
const mini = document.createElement('div'); mini.className = 'mini'; mini.setAttribute('aria-hidden', 'true'); document.body.appendChild(mini);
const prog = document.createElement('div'); prog.className = 'progress'; prog.setAttribute('aria-hidden', 'true'); document.body.appendChild(prog);
let lastY = scrollY, vel = 0, sTick = false, tt = 0;
function onScroll() {
  const y = scrollY, max = Math.max(1, document.documentElement.scrollHeight - innerHeight), p = Math.min(1, y / max), full = html.dataset.motion === 'full';
  html.style.setProperty('--sp', p.toFixed(4)); html.style.setProperty('--sy', y.toFixed(1));
  html.classList.toggle('scrolled', y > 90);
  // the bar hides while going down and comes back when scrolling up
  if (Math.abs(y - lastY) > 4) html.classList.toggle('dock-away', y > lastY && y > 200);
  vel = vel * .6 + (y - lastY) * .4; lastY = y;
  const h1 = $('#page h1'); if (h1) { mini.textContent = h1.getAttribute('aria-label') || h1.textContent;
    const hd = $('#page .hdr'); if (full && hd) { hd.style.translate = `0 ${y * .3}px`; hd.style.opacity = Math.max(0, 1 - y / 240); } }
  if (full) { B('mover').style.rotate = Math.max(-14, Math.min(14, vel * .5)) + 'deg';      // the brain leans with the scroll
    $$('.ticker .tk').forEach((t, i) => t.style.translate = `${(i ? 1 : -1) * (y * .6 + tt) % 1600}px 0`); }
  sTick = false;
}
addEventListener('scroll', () => { if (!sTick) { sTick = true; requestAnimationFrame(onScroll); } }, { passive: true });
// the brain straightens up again when the scroll stops, and the ribbon keeps drifting slowly
setInterval(() => { if (Math.abs(vel) > .3) { vel *= .7; if (html.dataset.motion === 'full') B('mover').style.rotate = (vel * .5).toFixed(2) + 'deg'; } else B('mover').style.rotate = ''; }, 60);
(function drift() { if (html.dataset.motion === 'full' && !document.hidden) { tt += .35; const y = scrollY; $$('.ticker .tk').forEach((t, i) => t.style.translate = `${(i ? 1 : -1) * ((y * .6 + tt) % 1600)}px 0`); } requestAnimationFrame(drift); })();

/* soft light that follows the mouse, and buttons that pull toward it */
const glow = document.createElement('div'); glow.className = 'glow'; glow.setAttribute('aria-hidden', 'true'); document.body.appendChild(glow);
let gx = innerWidth / 2, gy = innerHeight / 2, tx = gx, ty = gy, magEl = null;
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return; tx = e.clientX; ty = e.clientY;
  glow.classList.toggle('big', !!e.target.closest('a, button, .chip, [role=button], input, select'));
  const m = html.dataset.motion === 'full' ? e.target.closest('.btn.fill, .dock a, .dock button, .iconbtn') : null;
  if (magEl && magEl !== m) { magEl.style.translate = ''; magEl = null; }
  if (m) { magEl = m; const r = m.getBoundingClientRect(); m.style.translate = `${(e.clientX - r.left - r.width / 2) * .25}px ${(e.clientY - r.top - r.height / 2) * .3}px`; }
}, { passive: true });
(function follow() { gx += (tx - gx) * .14; gy += (ty - gy) * .14; glow.style.transform = `translate(${gx}px,${gy}px)`; requestAnimationFrame(follow); })();

/* ---------- installable app (only when served online, not from a file) ---------- */
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => {});

/* ---------- the squirrel plans the day: messy text -> tasks -> a schedule by the hour ---------- */
const tstr = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
const ENL = { low: '🔋 נמוכה', mid: '🔋🔋 בינונית', high: '🔋🔋🔋 גבוהה' };
const enOf = s => !s ? 'mid' : s.indexOf('🔋🔋🔋') === 0 ? 'high' : s.indexOf('🔋🔋') === 0 ? 'mid' : 'low';
const PLCAT = [['sell', /לקוח|הזמנ|הדפס|משלוח|הצע|חשבונית|סובלימצ|ספל|חולצ|עיצוב|לעצב|לוגו|תשלום|מכיר|ספק|מלאי|כוס|מגנט|פאזל|קנבס/],
  ['others', /אמא|אבא|ילד|בעלי|לבעל|חבר|שכנ|סבתא|סבא|לגן|גננת|מורה|לאסוף|להסיע|משפחה|אחות|אח של|הורים|חתונה|שמחה/],
  ['me', /רופא|ספורט|הליכה|לנוח|מנוחה|לאכול|להתפלל|תפילה|מקלחת|ללמוד|לקרוא|תור |תור$|קוסמטיק|שיער|לעצמי/]];
function plParse(txt) {
  const parts = txt.replace(/\r/g, '').split(/\n|[,;•·]|\.(?!\d)|\s(?:וגם|ואז|ואחר כך|ואח"כ|אחרי זה|אח"כ|ובנוסף|וכן)(?=\s)|\sו(?=ל[א-ת]{2,})/);
  const out = [];
  parts.forEach(raw => {
    let s = ' ' + (raw || '').trim() + ' '; if (s.replace(/[\s\d\-–.]/g, '').length < 2) return;
    const it = { id: 'n' + uid(), isNew: true, cat: 'me', energy: 'mid', urgent: false, fixed: null, due: null, pref: null, est: null };
    let m;
    // how long
    const dur = [[/שעה וחצי/, 90], [/שעתיים/, 120], [/חצי שעה/, 30], [/רבע שעה/, 15], [/שלושת רבעי שעה/, 45]];
    for (const [re, v] of dur) if (re.test(s)) { it.est = v; s = s.replace(re, ' '); break; }
    if (it.est == null && (m = s.match(/(\d+(?:\.\d+)?)\s*שעות/))) { it.est = Math.round(+m[1] * 60); s = s.replace(m[0], ' '); }
    if (it.est == null && (m = s.match(/(\d+)\s*(?:דקות|דקה|דק'|דק|ד')/))) { it.est = +m[1]; s = s.replace(m[0], ' '); }
    if (it.est == null && /(^|\s)שעה(?!\s*\d)/.test(s)) { it.est = 60; s = s.replace(/(^|\s)שעה(?!\s*\d)/, ' '); }
    // part of the day
    const eve = /בערב|בלילה|ערב(\s|$)/.test(s), noon = /בצהריים|אחה"צ|אחר הצהריים/.test(s), morn = /בבוקר/.test(s);
    if (eve) it.pref = 'e'; else if (morn) it.pref = 'm';
    // when
    const hour = (h, mi) => { h = +h; mi = +(mi || 0); if (h < 12 && (eve || (noon && h < 7) || (!morn && h >= 1 && h <= 6))) h += 12; return h * 60 + mi; };
    if ((m = s.match(/(?:עד|לפני)\s*(?:השעה\s*)?(\d{1,2})(?::(\d{2}))?(?!\s*(?:דק|שעות|ד'))/))) { it.due = hour(m[1], m[2]); s = s.replace(m[0], ' '); }
    if ((m = s.match(/(?:בשעה|ב-|ב־|ב)?\s?(\d{1,2}):(\d{2})/))) { it.fixed = hour(m[1], m[2]); s = s.replace(m[0], ' '); }
    else if ((m = s.match(/(?:בשעה|ב-|ב־|ב)\s?(\d{1,2})(?!\s*(?:דק|שעות|ד'|\d))/))) { it.fixed = hour(m[1]); s = s.replace(m[0], ' '); }
    // how urgent, how hard
    if (/דחוף|חשוב|חובה|חייבת|חייב|מוכרח|קודם כל|הכי חשוב/.test(s)) it.urgent = true;
    if (/קשה|מסובך|כבד|ארוך|מלחיץ|מפחיד|גדול/.test(s)) it.energy = 'high'; else if (/קל|קצר|מהיר|רגע|פשוט|קטן/.test(s)) it.energy = 'low';
    for (const [c, re] of PLCAT) if (re.test(s)) { it.cat = c; break; }
    // what is left is the task itself
    s = s.replace(/דחוף|הכי חשוב|חשוב|חובה|קודם כל|היום|מחר|בבוקר|בערב|בלילה|בצהריים|אחה"צ|אחר הצהריים|השעה/g, ' ')
      .replace(/(^|\s)(?:ו?גם|אני|צריכה|צריך|חייבת|חייב|לא לשכוח|לזכור|אולי|ממש|עוד|קצת|יש לי|יש|מוכרחה|מוכרח|רגע|מהר|בקטנה)(?=\s)/g, ' ')
      .replace(/\s+/g, ' ').replace(/^[\s\-–:ו]+|[\s\-–:!?]+$/g, '').trim();
    if (s.length < 2) return;
    it.t = s; if (it.est == null) it.est = it.energy === 'low' ? 10 : it.energy === 'high' ? 45 : 20;
    out.push(it);
  });
  return out;
}
const fromTask = x => ({ id: x.id, isNew: false, t: x.t, cat: x.cat || 'me', energy: enOf(x.energy), urgent: false, fixed: toMin(x.time), due: null,
  pref: x.shift === 'e' ? 'e' : null, est: +x.est || (x.kind === 'event' ? 30 : 20), event: x.kind === 'event' });
const PLENC = { high: ['הקשה ראשון — אחר כך הכל קל יותר 💪', 'זה הגדול של היום. {תתחילי|תתחיל} רק 5 דקות', 'אני {מחזיקה|מחזיק} לך אצבעות'],
  low: ['זה קטן, {תעשי|תעשה} את זה בשנייה ✨', 'קליל! {תסמני|תסמן} וי {ותרגישי|ותרגיש} טוב', 'דקה וזה {מאחורייך|מאחוריך}'],
  urgent: ['זה החשוב — {ואת מסוגלת|ואתה מסוגל} 💛', 'קודם את זה, ואז נשימה'],
  any: ['צעד אחד בכל פעם', 'רק להתחיל — השאר יבוא', 'אני כאן איתך', 'עוד בלוט למחסן 🌰', '{את עושה|אתה עושה} את זה מצוין', 'לאט ובטוח']};
const PLBRK = ['💧 לשתות מים', '🙆 מתיחות קטנות', '🌬️ לנשום אוויר בחלון', '🚶 להסתובב רגע', '🍎 נשנוש קטן'];
function plWindows() {
  const st = S.settings, now = Math.ceil((nowMin() + 1) / 5) * 5;
  let W = [['m', toMin(st.mStart), toMin(st.mEnd)], ['e', toMin(st.eStart), toMin(st.eEnd)]].filter(w => w[1] != null && w[2] != null && w[2] > w[1]);
  if (!W.length) W = [['m', 8 * 60, 22 * 60]];
  return W.map(([id, a, b]) => ({ id, a: Math.max(a, now), b })).filter(w => w.b - w.a >= 10);
}
function plBuild(items) {
  const rows = [], over = [], W = plWindows(), now = nowMin();
  const fixed = items.filter(i => i.fixed != null && i.fixed >= now - 5), flex = items.filter(i => !fixed.includes(i));
  fixed.forEach(i => rows.push({ type: 'task', it: i, start: i.fixed, dur: i.est }));
  // free time = the windows minus the fixed blocks
  let free = []; W.forEach(w => { let segs = [{ id: w.id, a: w.a, b: w.b }];
    fixed.forEach(f => { const fa = f.fixed, fb = f.fixed + f.est; segs = segs.flatMap(s => fb <= s.a || fa >= s.b ? [s] : [{ id: s.id, a: s.a, b: fa }, { id: s.id, a: fb, b: s.b }].filter(x => x.b - x.a >= 5)); });
    free.push(...segs); });
  const rank = i => (i.due != null ? 0 : 1) * 1e6 + (i.urgent ? 0 : 1) * 1e5 + ({ high: 0, mid: 1, low: 2 })[i.energy] * 1e4 + (i.due || 0);
  flex.sort((x, y) => rank(x) - rank(y));
  let since = 0, count = 0;
  const pool = [...(S.treats.day || []), ...(S.treats.week || [])].map(x => x.t), treats = pool.length ? pool : DEF_TREATS.map(G);
  flex.forEach(i => {
    const seg = free.find(s => (!i.pref || s.id === i.pref) && s.b - s.a >= i.est && (i.due == null || s.a + i.est <= i.due)) || free.find(s => s.b - s.a >= i.est);
    if (!seg) { over.push(i); return; }
    rows.push({ type: 'task', it: i, start: seg.a, dur: i.est }); seg.a += i.est; count++; since += i.est;
    // something good after the work
    if (count % 3 === 0 && seg.b - seg.a >= 10) { rows.push({ type: 'treat', t: rnd(treats), start: seg.a, dur: 10 }); seg.a += 10; since = 0; }
    else if ((since >= 40 || i.est >= 25) && seg.b - seg.a >= 5) { const d = since >= 60 ? 10 : 5; rows.push({ type: 'break', t: rnd(PLBRK), start: seg.a, dur: d }); seg.a += d; since = 0; }
  });
  rows.sort((x, y) => x.start - y.start);
  rows.forEach(r => { if (r.type !== 'task') return; const i = r.it; r.enc = G(rnd(i.urgent || i.due != null ? PLENC.urgent : i.energy === 'high' ? PLENC.high : i.energy === 'low' ? PLENC.low : PLENC.any)); });
  // a break left at the very end is not needed
  while (rows.length && rows[rows.length - 1].type === 'break') rows.pop();
  return { rows, over };
}
const PL = { items: [], from: '' };
const PLI = { task: '', break: '☕', treat: '🎁' };
function plRender() {
  const { rows, over } = PL.res = plBuild(PL.items);
  $('#plList').innerHTML = rows.map((r, n) => r.type === 'task'
    ? `<li class="pl-row" data-pi="${r.it.id}"><input class="line pl-time" type="time" value="${tstr(r.start)}" aria-label="שעה"><div class="pl-main"><b>${ACORN}${esc(r.it.t)}${r.it.event ? ' 📅' : ''}</b><span class="pl-enc">${SQI} ${esc(r.enc)}</span></div>
       <label class="pl-dur"><input class="line" type="number" min="5" step="5" value="${r.dur}" aria-label="כמה דקות"> דק'</label><button class="btn small ghost" data-act="plDel" aria-label="הסרת ${esc(r.it.t)}">✕</button></li>`
    : `<li class="pl-row pl-${r.type}"><span class="pl-t">${tstr(r.start)}</span><div class="pl-main"><b>${PLI[r.type]} ${r.type === 'treat' ? 'פינוק: ' : 'הפסקה: '}${esc(r.t)}</b><span class="pl-enc">${r.dur} דקות</span></div></li>`).join('')
    || '<li class="note">אין עדיין משימות לסדר. {כתבי|כתוב} לי מה יש לך היום</li>';
  $('#plOver').innerHTML = over.length ? `לא נכנס בזמן שנשאר היום, ילך ל<b>סל המשימות</b>: ${over.map(i => esc(i.t)).join(' · ')}` : '';
  $('#plOver').hidden = !over.length;
}
function plOpen(step, text) {
  const dl = $('#planDlg'); $('#plStep1').hidden = step !== 1; $('#plStep2').hidden = step !== 2;
  if (step === 1) { $('#plDump').value = text || ''; setTimeout(() => $('#plDump').focus(), 80); }
  if (!dl.open) dl.showModal(); SND.pop();
}
function plStart(text, withOld) {
  const now = nowMin(), nw = plParse(text || ''), old = withOld ? dayTasks(today()).filter(x => !x.done && !(x.kind === 'event' && (toMin(x.time) == null || toMin(x.time) < now))).map(fromTask) : [];
  PL.items = [...old, ...nw]; plRender(); plOpen(2);
  buddy('eureka', nw.length ? `הבנתי ${nw.length} משימות. {תסתכלי|תסתכל} אם סידרתי נכון` : 'סידרתי לך את היום לפי שעות', 'think', true);
}
function plApprove() {
  const L = dayTasks(today()), { rows, over } = PL.res;
  rows.forEach(r => { if (r.type !== 'task') return; const i = r.it, time = tstr(r.start), sh = shiftOf(time) || (i.pref === 'e' ? 'e' : 'm');
    if (i.isNew) L.push({ id: i.id.slice(1), t: i.t, time, shift: sh, cat: i.cat, energy: ENL[i.energy], est: String(r.dur), enc: r.enc, planned: 1 });
    else { const x = L.find(y => y.id === i.id); if (x) { x.time = time; x.est = String(r.dur); x.enc = r.enc; x.planned = 1; if (x.kind !== 'event') x.shift = sh; } } });
  over.forEach(i => { if (i.isNew) L.push({ id: i.id.slice(1), t: i.t, shift: 'b', cat: i.cat, energy: ENL[i.energy], est: String(i.est) });
    else { const x = L.find(y => y.id === i.id); if (x && x.kind !== 'event') { x.shift = 'b'; x.time = ''; } } });
  S.plans = { [key(today())]: rows.map(r => ({ type: r.type, start: r.start, dur: r.dur, t: r.type === 'task' ? r.it.t : r.t, id: r.type === 'task' ? (r.it.isNew ? r.it.id.slice(1) : r.it.id) : null })) };
  save(); $('#planDlg').close(); SND.ding();
  if (location.hash !== '#day') location.hash = '#day'; else R.day();
  setTimeout(() => toast(G('הלו"ז מוכן!'), G('כל משימה {שתסיימי|שתסיים} מוסיפה בלוט למחסן. ובזמן — שני בלוטים!'), { sq: 'cheer' }), 500);
}
document.addEventListener('input', e => {
  const row = e.target.closest('#plList .pl-row[data-pi]'); if (!row) return;
  const it = PL.items.find(i => i.id === row.dataset.pi); if (!it) return;
  if (e.target.type === 'time') { if (e.target.value) it.fixed = toMin(e.target.value); } else { const v = +e.target.value; if (v > 0) it.est = v; }
});
document.addEventListener('change', e => { if (e.target.closest('#plList')) plRender(); });
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return; const a = el.dataset.act;
  if (!/^pl/.test(a)) return; e.stopPropagation();
  switch (a) {
    case 'plOpen': plOpen(1); break;
    case 'plArrange': plStart('', 'all'); break;
    case 'plGo': plStart($('#plDump').value, $('#plOld').checked); break;
    case 'plFromMorning': { const v = $('#mDump').value.trim(); if (!v) { buddy('curious', '{כתבי|כתוב} לי קודם מה יש לך היום, בלי סדר', 'think', true); return; } plStart(v, true); break; }
    case 'plBack': plOpen(1, $('#plDump').value); break;
    case 'plDel': { const id = el.closest('[data-pi]').dataset.pi; PL.items = PL.items.filter(i => i.id !== id); SND.swish(); plRender(); break; }
    case 'plOk': plApprove(); break;
    case 'plClose': $('#planDlg').close(); break;
    case 'plClear': S.plans = S.plans || {}; delete S.plans[key(today())]; save(); R.day(); break;
  }
}, true);
// the day screen: the squirrel's schedule + the acorn store
function acornsHTML() { return `<span class="acorn-store">${ACORN}<b>${S.acorns || 0}</b> בלוטים במחסן</span>`; }
function plTimeline() {
  const box = $('#planTL'); if (!box) return; if ($('#acornCount')) $('#acornCount').innerHTML = acornsHTML();
  const P = (S.plans || {})[key(today())]; if (!P || !P.length) { box.innerHTML = ''; return; }
  const T = dayTasks(today()), now = nowMin();
  box.innerHTML = `<details class="plan-card" open><summary><b>${SQI} הלו"ז ש{סקווירי סידרה|סקוויר סידר}</b><span class="note">${P.filter(r => r.type === 'task').length} משימות</span></summary><ol class="pl-tl">${P.map(r => {
    const t = r.id && T.find(x => x.id === r.id), done = t && t.done, cur = now >= r.start && now < r.start + r.dur;
    if (r.id && !t) return '';
    return `<li class="${done ? 'done' : ''} ${cur ? 'cur' : ''} pl-${r.type}"><span class="pl-t">${tstr(r.start)}</span><span class="pl-x">${r.type === 'task' ? ACORN : PLI[r.type]} ${esc(t ? t.t : r.t)}${cur ? ' <em>עכשיו</em>' : ''}${t && t.enc && !done ? `<small>${SQI} ${esc(t.enc)}</small>` : ''}</span></li>`; }).join('')}</ol>
    <button class="btn small ghost" data-act="plArrange">לסדר מחדש</button> <button class="btn small ghost" data-act="plClear">להסתיר את הלו"ז</button></details>`;
}
const _rDayPl = R.day; R.day = function () { _rDayPl(); plTimeline(); };
// acorns: every task that is done adds one; a task from the hourly plan done on time adds two. "done now" counts too
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act="toggle"],[data-act="doneNow"]'); if (!el) return; const li = el.closest('li[data-id]'), id = li ? li.dataset.id : S.current; if (!id) return;
  const from = el.getBoundingClientRect();
  setTimeout(() => { const t = dayTasks(today()).find(x => x.id === id); if (!t || t.kind === 'event') return;
    if (t.done && !t.acorns) { const P = (S.plans || {})[key(today())] || [], r = t.planned && P.find(x => x.id === t.id), ontime = !!r && nowMin() <= r.start + r.dur + 15;
      t.acorns = ontime ? 2 : 1; S.acorns = (S.acorns || 0) + t.acorns; save();
      if (window.acornFly) window.acornFly(from, t.acorns, ontime); }
    else if (!t.done && t.acorns) { S.acorns = Math.max(0, (S.acorns || 0) - t.acorns); t.acorns = 0; save(); if (window.hudDraw) window.hudDraw(); }
    if ($('#acornCount')) { $('#acornCount').innerHTML = acornsHTML(); plTimeline(); } }, 60);
}, true);
// breaks and treats arrive on time (tasks already have their own reminder)
setInterval(() => { const P = (S.plans || {})[key(today())]; if (!P) return; const m = nowMin();
  P.forEach(r => { if (r.type === 'task' || m < r.start || m > r.start + 1) return;
    once('pl-' + r.type + r.start, () => r.type === 'treat' ? notify('זמן פינוק! 🎁', esc(r.t) + ' · ' + r.dur + ' דקות. מגיע לך!', { sq: 'cheer' }) : notify('הפסקה קטנה ☕', esc(r.t) + ' · ' + r.dur + ' דקות', { sq: 'sit' })); });
  if ($('#planTL')) plTimeline(); }, 30000);

/* ===================== upgrades: finish times, steps, acorn shop, low energy, dopamine menu,
   working together, waiting time, closing the shift, week summary, voice, backup ===================== */
const easy = x => enOf(x.energy) === 'low' || (+x.est > 0 && +x.est <= 15);
const lowOn = () => S.lowDay === key(today());
const taskById = id => dayTasks(today()).find(x => x.id === id);
const CATN = { sell: 'למכירה', others: 'לאחרים', me: 'לעצמי', free: 'לא מכוון' };

/* --- 1. "when will I finish?" next to every estimate, and on the Now card --- */
const finAt = est => tstr((nowMin() + (+est || 0)) % 1440);
const _taskLiFin = taskLi;
taskLi = function (t) { const h = _taskLiFin(t); if (t.done || !(+t.est)) return h;
  return h.replace(`${t.est} דק' ✎</button>`, `${t.est} דק' ✎</button><span class="fin" data-fin="${t.est}" title="${G('אם {תתחילי|תתחיל} עכשיו')}">עד ${finAt(t.est)}</span>`); };
function nowFin() { const box = $('#nowTask'); if (!box) return; let f = $('#nowFin'); if (!f) { box.insertAdjacentHTML('afterend', '<div class="now-fin" id="nowFin"></div>'); f = $('#nowFin'); }
  const t = taskById(S.current); if (!t || t.done) { f.innerHTML = ''; return; }
  const left = T.run ? Math.ceil(T.left / 60) : +t.est; if (!left) { f.innerHTML = ''; return; }
  f.innerHTML = G(T.run ? `⏱️ בקצב הזה {תסיימי|תסיים} בערך ב-<b>${finAt(left)}</b>` : `⏱️ אם {תתחילי|תתחיל} עכשיו — {תסיימי|תסיים} בערך ב-<b>${finAt(left)}</b>`); }
// the next thing that has a fixed time today (a task, an event, a break or a treat from the plan)
function nextFixed(from) { const m = from == null ? nowMin() : from, L = [];
  dayTasks(today()).forEach(x => { const t = toMin(x.time); if (t != null && !x.done && t > m) L.push({ id: x.id, t: x.t, at: t, ev: x.kind === 'event' }); });
  ((S.plans || {})[key(today())] || []).forEach(r => { if (r.type !== 'task' && r.start > m) L.push({ id: r.type + r.start, t: r.type === 'treat' ? 'פינוק: ' + r.t : 'הפסקה', at: r.start }); });
  return L.sort((a, b) => a.at - b.at)[0] || null; }
// a gentle heads-up 5 minutes before switching, while working on something
setInterval(() => { if (!(T.run || S.current)) return; const n = nextFixed(); if (!n) return; const gap = n.at - nowMin();
  if (gap <= 5 && gap >= 4) once('tr-' + n.id + n.at, () => { SND.tick(); toast(G('בעוד 5 דקות: ' + esc(n.t)), G('זמן לסגור לאט לאט. {תרשמי|תרשום} במשפט איפה {עצרת|עצרת} ✍️'), { sq: 'point', ms: 12000 }); }); }, 30000);
setInterval(() => { $$('.fin[data-fin]').forEach(s => s.textContent = 'עד ' + finAt(s.dataset.fin)); nowFin(); if ($('#waitBox')) renderWait(); }, 60000);

/* --- 2. waiting time: "you have 1:40 until the meeting — this fits" --- */
function renderWait() { const box = $('#waitBox'); if (!box) return; const n = nextFixed(), m = nowMin();
  if (!n || n.at - m < 20 || n.at - m > 240) { box.hidden = true; return; }
  const gap = n.at - m, open = dayTasks(today()).filter(x => !x.done && x.kind !== 'event' && toMin(x.time) == null && x.id !== S.current);
  let fit = open.filter(x => (+x.est || 20) <= gap - 10); if (lowOn() && fit.some(easy)) fit = fit.filter(easy);
  fit.sort((a, b) => (+b.est || 20) - (+a.est || 20));
  box.hidden = false;
  box.innerHTML = `<div class="label">⏳ זמן המתנה</div><div class="wait-h">יש לך <b>${hm(gap)}</b> עד <b>${esc(n.t)}</b> <span class="note">(${tstr(n.at)})</span></div>
    <div class="track"><i style="width:${Math.min(100, Math.round(gap / 240 * 100))}%"></i></div>
    ${fit.length ? `<div class="note" style="margin-top:10px">{סקווירי בדקה|סקוויר בדק}. בזמן הזה נכנס:</div><div class="btns">${fit.slice(0, 3).map(x => `<button class="btn soft" data-act="waitGo" data-id="${x.id}">${esc(x.t)} · ${+x.est || 20} דק'</button>`).join('')}</div>`
      : `<div class="note" style="margin-top:10px">לא ממש נכנסת משימה. אולי משהו מתפריט הדופמין, או 2 דקות תנועה 🍃</div>`}`; }
const _rNowUp = R.now; R.now = function () { _rNowUp(); nowFin(); renderWait(); lowBadge(); };

/* --- 3. the squirrel breaks a task into steps --- */
const STEPLIB = [
  [/עיצוב|לעצב|לוגו|באנר|פלייר|גרפיק|מיתוג|כרטיס ביקור/, ['לקרוא שוב את הבקשה ולרשום 3 מילים על הסגנון', 'לאסוף השראה — 5 דקות בלבד', 'סקיצה ראשונה, בלי לשפוט', 'לבחור צבעים ופונט', 'להשלים גרסה ראשונה', 'לייצא ולשלוח ללקוחה', 'לתקן לפי ההערות']],
  [/סובלימצ|הזמנ|לקוח|ספל|חולצ|כוס|מגנט|פאזל|קנבס|הדפס|מכבש|כרית/, ['לפתוח את ההזמנה ולוודא פרטים (שם, כמות, מידות)', 'להכין את קובץ העיצוב', 'לשלוח ללקוחה לאישור', 'להדפיס על נייר סובלימציה', 'לכבוש במכבש', 'לבדוק את התוצאה', 'לארוז יפה', 'לעדכן את הלקוחה ולשלוח חשבונית']],
  [/כביסה|לקפל|כביסות/, ['לאסוף את הכביסה לסל אחד', 'למיין: לבן / צבעוני / עדין', 'להפעיל מכונה', 'לתלות או להכניס למייבש', 'לקפל — עם שיר ברקע', 'להחזיר לארונות']],
  [/מטבח|כלים|שיש|מדיח/, ['לפנות את השיש', 'כלים למדיח או לשטוף', 'לנגב שיש וכיריים', 'לטאטא', 'להוציא זבל']],
  [/נקיון|ניקיון|לנקות|לסדר|סידור|חדר|אבק|ארון|בלגן|לשטוף/, ['טיימר 10 דקות ומתחילים', 'לאסוף כל מה שלא במקום לסל אחד', 'זבל לשקית', 'בגדים לכביסה או לארון', 'לנגב משטחים', 'להחזיר את מה שבסל למקום']],
  [/שבת|חלות|חלה/, ['לכתוב תפריט קצר', 'לבדוק מה יש ולכתוב רשימת קניות', 'לקנות או להזמין משלוח', 'קודם את מה שלוקח הכי הרבה זמן', 'לבשל מנה אחרי מנה', 'לנקות תוך כדי', 'לערוך שולחן', 'פלטה, מיחם ובדיקה אחרונה']],
  [/קניות|סופר|לקנות/, ['לבדוק מה חסר', 'לכתוב רשימה לפי מחלקות', 'לקחת שקיות', 'לקנות רק מה שברשימה', 'לסדר במקרר ובארון']],
  [/לבשל|בישול|ארוחה|אוכל|לאפות|עוגה|צהריים|ערב לילדים/, ['להחליט מה מכינים', 'להוציא את כל המצרכים', 'לחתוך ולהכין', 'לבשל או לאפות', 'לנקות את השיש']],
  [/משלוח|חבילה|דואר|שליח/, ['לארוז ולסגור טוב', 'לכתוב שם וכתובת', 'לבחור שירות משלוח', 'להביא לדואר או לתאם שליח', 'לשלוח ללקוחה מספר מעקב']],
  [/בנק|טופס|טפסים|ניירת|ביטוח|קופת|ארנונה|חשבונית|מסמכ|מס /, ['לאסוף את כל המסמכים למקום אחד', 'לפתוח את הטופס או האתר', 'למלא חלק ראשון — רק 10 דקות', 'לסיים ולבדוק', 'לשלוח ולשמור אישור']],
  [/להתקשר|טלפון|לתאם|תור|לברר/, ['לרשום על מה מדברים (2–3 נקודות)', 'למצוא את המספר', 'רק לחייג!', 'לרשום מה סוכם']],
  [/סידורים|לאסוף|להחזיר|לקחת/, ['לרשום את כל הסידורים', 'לסדר לפי מסלול', 'לקחת את מה שצריך (תיק, קבלות)', 'לצאת — סידור אחרי סידור', 'לסמן מה בוצע']]];
const STEPGEN = ['להכין את מה שצריך', '5 דקות ראשונות — רק להתחיל', 'להמשיך עד האמצע', 'לסיים', 'לסדר אחרי'];
const _taskLiSt = taskLi;
taskLi = function (t) { return _taskLiSt(t).replace('<div class="note">טיפ: כל שלב', `<button class="btn small soft" data-act="stepAuto">${SQI} {פרקי|פרק} לי לשלבים</button><div class="note">טיפ: כל שלב`); };

/* --- 4. low energy mode --- */
function lowBadge() { const on = lowOn(); $$('[data-act="lowMode"]').forEach(b => { b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); }); }
const _rDayUp = R.day;
R.day = function () { _rDayUp(); lowBadge();
  const card = $('#dayTasksM') && $('#dayTasksM').closest('.card'); if (!card) return;
  const old = $('#lowNote'); if (old) old.remove(); if (!lowOn()) return;
  let hid = 0; $$('#dayTasksM > li[data-id], #dayTasksE > li[data-id], #dayTasksB > li[data-id]').forEach(li => { const t = taskById(li.dataset.id); if (t && !t.done && t.kind !== 'event' && !easy(t)) { li.hidden = true; hid++; } });
  $('.sq-tools', card).insertAdjacentHTML('afterend', `<div class="low-note" id="lowNote">🪫 מצב "אין לי כוח": רואים רק משימות קלות וקצרות${hid ? ` · עוד ${hid} מחכות לאחר כך` : ''} <button class="btn small ghost" data-act="lowMode">לחזור לרגיל</button></div>`); };

/* --- 5. dopamine menu --- */
const DM = { s: ['⚡ מנה ראשונה', '2–5 דקות של אנרגיה'], m: ['🍲 מנה עיקרית', '20–30 דקות שממלאות'], x: ['🎧 תוספות', 'תוך כדי עבודה'], d: ['🍰 קינוח', 'במידה, עם טיימר'] };
const DMDEF = { s: ['לשתות משהו קר', 'שיר אחד שאני {אוהבת|אוהב}', 'דקה במרפסת', '10 קפיצות', 'לשטוף פנים במים קרים'], m: ['הליכה קצרה', 'לקרוא פרק', 'לצייר משהו קטן', 'קפה בשקט', 'שיחה {עם חברה|עם חבר}'],
  x: ['מוזיקה ברקע', 'מסטיק', 'נר ריחני', 'לעבוד ליד חלון'], d: ['טלפון — עם טיימר 10 דקות', 'סרטון אחד', 'משהו מתוק קטן'] };
const dm = () => { if (!S.dmenu) { S.dmenu = {}; Object.keys(DMDEF).forEach(k => S.dmenu[k] = DMDEF[k].map(G)); } return S.dmenu; };
function renderDM() { const box = $('#dmBox'); if (!box) return; const D = dm();
  box.innerHTML = Object.keys(DM).map(k => `<div class="dm-col"><h4>${DM[k][0]}</h4><div class="note">${DM[k][1]}</div><ul class="tasks">${D[k].map((t, i) => `<li><span class="txt">${esc(t)}</span><button class="btn small ghost" data-act="dmDel" data-k="${k}" data-i="${i}" aria-label="מחיקה">✕</button></li>`).join('')}</ul>
    <div class="add"><input class="line" data-dmin="${k}" placeholder="עוד…" aria-label="הוספה ל${DM[k][0]}"><button class="btn small" data-act="dmAdd" data-k="${k}">+</button></div></div>`).join(''); }
const _rTreatsUp = R.treats; R.treats = function () { _rTreatsUp(); renderDM(); };
function dmSuggest() { const D = dm(), n = nextFixed(), free = n ? n.at - nowMin() : 120, k = free < 20 ? 's' : 'm', pick = rnd(D[k].length ? D[k] : DMDEF[k].map(G));
  toast(G(k === 's' ? '⚡ משהו קטן לאנרגיה' : '🍲 יש לך זמן למשהו טוב'), esc(pick) + (D.x.length ? G('<br><span class="note">ותוך כדי: ' + esc(rnd(D.x)) + '</span>') : ''), { sq: 'happy-eyes', ms: 12000 }); }
// the plan's breaks come from the first course of the menu
const _plBuildDM = plBuild;
plBuild = function (items) { const s = dm().s; if (s.length) { PLBRK.length = 0; s.forEach(x => PLBRK.push('⚡ ' + x)); } return _plBuildDM(items); };

/* --- 6. working together (body doubling) --- */
let together = false, togIv = null;
const TOG = ['{סקווירי ממיינת|סקוויר ממיין} בלוטים לידך 🌰', 'שנינו עובדים עכשיו. לא לקום 😊', 'אני כאן. {תמשיכי|תמשיך} בקצב שלך', 'עוד קצת. אני לא {הולכת|הולך} לשום מקום', '{את מתקדמת|אתה מתקדם} יפה!', 'נשימה, ועוד צעד קטן', 'גם אני {עייפה|עייף}, אבל ממשיכים ביחד'];
function setTogether(on) { together = on; const w = $('#fzWith'), b = $('#fzTog'); if (!w) return;
  w.hidden = !on; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); $('#focus').classList.toggle('together', on); clearInterval(togIv);
  if (on) { w.textContent = G(isM() ? 'סקוויר עובד לידך' : 'סקווירי עובדת לידך'); togIv = setInterval(() => { if (T.run) w.textContent = G(rnd(TOG)); }, 150000);
    if (!T.run) toggleTimer(); } }

/* --- 7. closing a shift: what I did, what moves, one good thing --- */
let closeId = 'e';
function closeShift(id) { if (!$('#closeDlg')) return; closeId = id; const L = dayTasks(today()).filter(x => x.kind !== 'event'), mine = x => id === 'e' || (x.shift || 'm') === 'm';
  const done = L.filter(x => x.done && mine(x)), left = L.filter(x => !x.done && x.shift !== 'b' && mine(x));
  $('#clTitle').textContent = id === 'm' ? 'סוגרים את הבוקר ☀️' : 'סוגרים את היום 🌙';
  $('#clDone').innerHTML = done.length ? done.map(x => `<li>✓ ${esc(x.t)}${x.acorns ? ' ' + ACORN.repeat(x.acorns) : ''}</li>`).join('') : `<li class="note">${G('גם יום בלי וי הוא יום. {הגעת|הגעת} עד לכאן 💛')}</li>`;
  const mv = id === 'm' ? [['e', '🌙 לערב'], ['b', '🧺 לסל']] : [['t', '☀️ למחר'], ['b', '🧺 לסל']];
  $('#clLeft').innerHTML = left.length ? left.map(x => `<li data-cl="${x.id}"><span class="txt">${esc(x.t)}</span>${mv.map(([k, l]) => `<button class="btn small soft" data-act="clMove" data-to="${k}">${l}</button>`).join('')}</li>`).join('') : '<li class="note">הכל סגור. אין מה להעביר 🎉</li>';
  $('#clLeftNote').hidden = !left.length; $('#clGood').value = ''; $('#clGoodL').textContent = id === 'm' ? 'דבר אחד טוב מהבוקר' : 'דבר אחד טוב מהיום';
  const dl = $('#closeDlg'); if (!dl.open) dl.showModal(); buddy('proud', '', 'heart'); }
setInterval(() => { if (!welcomed() || document.hidden) return; const st = S.settings, m = nowMin(), me = toMin(st.mEnd);
  if (me != null && m >= me - 10 && m < me + 90 && dayTasks(today()).some(x => (x.shift || 'm') === 'm' && x.kind !== 'event')) once('close-m', () => closeShift('m')); }, 60000);

/* --- 8. the week in one look --- */
function renderWeekSum() { const box = $('#wkSum'); if (!box) return;
  const ks = $$('#weekGrid .d[data-k]').map(d => d.dataset.k); if (!ks.length) { box.innerHTML = ''; return; }
  const days = ks.map(k => { const t = (S.tasks[k] || []).filter(x => x.kind !== 'event'); return { k, n: t.filter(x => x.done).length, all: t.length, ac: t.reduce((s, x) => s + (x.acorns || 0), 0), t }; });
  const all = days.flatMap(d => d.t), done = all.filter(x => x.done), max = Math.max(1, ...days.map(d => d.n)), ac = days.reduce((s, d) => s + d.ac, 0);
  const B = [['בבוקר', 5, 12], ['בצהריים', 12, 16], ['אחר הצהריים', 16, 19], ['בערב', 19, 24]], cnt = B.map(() => 0);
  done.forEach(x => { if (!x.doneAt) return; const h = new Date(x.doneAt).getHours(); B.forEach((b, i) => { if (h >= b[1] && h < b[2]) cnt[i]++; }); });
  const best = cnt.some(Boolean) ? B[cnt.indexOf(Math.max(...cnt))][0] : '';
  const mv = {}; all.forEach(x => { if (x.moved) mv[x.cat || 'me'] = (mv[x.cat || 'me'] || 0) + x.moved; }); const worst = Object.keys(mv).sort((a, b) => mv[b] - mv[a])[0];
  box.innerHTML = `<h3>הסיכום של השבוע ${SQI}</h3>
    <div class="ws-nums"><div><b>${done.length}</b><span>משימות {שסיימת|שסיימת}</span></div><div><b>${ac}</b><span>בלוטים ${ACORN}</span></div><div><b>${all.length - done.length}</b><span>עוד פתוחות</span></div></div>
    <div class="ws-bars">${days.map((d, i) => `<div class="ws-b"><i style="height:${Math.round(d.n / max * 100)}%"></i><span>${d.n || ''}</span><em>${'אבגדהוש'[new Date(d.k + 'T12:00').getDay()]}'</em></div>`).join('')}</div>
    <ul class="ws-ins">${best ? `<li>⏰ הכי הרבה {סיימת|סיימת} <b>${best}</b>. כדאי לשים שם את הדברים החשובים.</li>` : '<li>⏰ עוד אין מספיק נתונים על השעות הטובות שלך. זה יתמלא עם הזמן.</li>'}
    ${worst ? `<li>🔁 הכי הרבה נדחו משימות <b>${CATN[worst] || ''}</b>. אולי לפרק אותן לשלבים קטנים?</li>` : ''}
    <li>${SQI} ${done.length ? (done.length > 15 ? 'שבוע מטורף! {מגיע לך|מגיע לך} פינוק גדול' : 'כל וי כאן הוא צעד. {תהיי גאה|תהיה גאה}') : 'שבוע חדש, דף חדש. מתחילים בקטן'}</li></ul>`; }
const _rWeekUp = R.week; R.week = function () { _rWeekUp(); renderWeekSum(); };

/* --- 9. voice: speak instead of typing (only where the browser allows it) --- */
const SRC = window.SpeechRecognition || window.webkitSpeechRecognition;
const inFrame = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
const canMic = !!SRC && !inFrame && window.isSecureContext;
let rec = null;
function micShow() { $$('[data-mic]').forEach(b => b.hidden = !canMic); }
function micToggle(b) { if (rec) { rec.stop(); return; } const ta = $('#' + b.dataset.mic); if (!ta) return;
  try { rec = new SRC(); } catch (e) { b.hidden = true; return; }
  rec.lang = 'he-IL'; rec.continuous = true; rec.interimResults = false;
  rec.onresult = ev => { for (let i = ev.resultIndex; i < ev.results.length; i++) if (ev.results[i].isFinal) { const s = ev.results[i][0].transcript.trim(); if (s) ta.value = (ta.value.trim() ? ta.value.trim() + ', ' : '') + s; } };
  rec.onend = () => { rec = null; b.classList.remove('on'); b.textContent = '🎤 להכתיב'; };
  rec.onerror = () => { buddy('curious', 'לא הצלחתי לשמוע. {בדקי|בדוק} שהמיקרופון מאושר', 'think', true); };
  rec.start(); b.classList.add('on'); b.textContent = '⏹ לעצור'; SND.pop(); }
const _rMornUp = R.morning; R.morning = function () { _rMornUp(); micShow(); };

/* --- 10. backup --- */
function renderBackup() { const n = $('#bkLast'); if (!n) return; n.textContent = S.lastBackup ? 'גיבוי אחרון: ' + fG.format(new Date(S.lastBackup)) : 'עוד לא {שמרת|שמרת} גיבוי';
  $('#bkFileBtn').hidden = inFrame; }
const _rSetUp = R.settings; R.settings = function () { _rSetUp(); renderBackup(); };
function bkRestore(txt) { let o; try { o = JSON.parse(txt); } catch (e) { o = null; }
  if (!o || typeof o !== 'object' || !o.tasks || !o.settings) { buddy('curious', 'זה לא נראה כמו קוד גיבוי של האתר. {בדקי|בדוק} שהעתקת הכל', 'think', true); return false; }
  S = Object.assign(blank(), o); save(); SND.ding(); setTimeout(() => location.reload(), 300); return true; }

/* --- 11. the squirrel's house and the acorn shop (Eti's drawings) --- */
// positions are in the 960x640 scene; the squirrel box is where the squirrel stands in each room
const HROOMS = { living: { n: 'סלון', p: 0, sq: [371, 335, 177, 213] }, bedroom: { n: 'חדר שינה', p: 40, sq: [366, 333, 176, 212] }, garden: { n: 'גינה', p: 60, sq: [478, 420, 141, 171] } };
const HDECO = {
  living: [['clock', 'שעון בלוט', 8, 295, 250, 64, 82], ['picture', 'תמונה של עלה', 6, 618, 251, 62, 84], ['rug', 'שטיח קלוע', 12, 325, 399, 288, 161], ['books', 'מדף ספרים', 15, 634, 331, 152, 159],
    ['chair', 'כורסה', 18, 157, 330, 169, 186], ['table', 'שולחן גדם', 10, 529, 431, 87, 98], ['daisies', 'עציץ חינניות', 5, 543, 381, 58, 71, 'table'], ['basket', 'סלסלת בלוטים', 6, 282, 471, 73, 85]],
  bedroom: [['lantern', 'פנס', 6, 295, 145, 57, 103], ['picture', 'תמונה', 6, 618, 201, 56, 77], ['rug', 'שטיח', 12, 294, 415, 304, 147], ['lamp', 'מנורה', 10, 158, 297, 97, 172],
    ['bed', 'מיטה', 20, 553, 306, 197, 237], ['cushion', 'כרית', 5, 256, 462, 91, 73]],
  garden: [['swing', 'נדנדה', 15, 120, 323, 115, 161], ['fence', 'גדר', 8, 702, 414, 155, 119], ['flowers', 'פרחים', 5, 782, 442, 99, 100], ['mailbox', 'תיבת דואר', 10, 290, 431, 80, 121],
    ['mushrooms', 'פטריות', 5, 204, 500, 64, 71], ['watering-can', 'משפך', 6, 685, 511, 69, 68]] };
const HSETS = { caramel: ['כובע קסקט', 'מעיל פרווה', 'מגפי עור'], denim: ['כובע ג\'ינס', 'אוברול ג\'ינס', 'נעלי ג\'ינס'], forest: ['כובע גרב ירוק', 'מעיל ירוק', 'מגפי פרווה'],
  knit: ['ברט אדום', 'סוודר סרוג', 'נעלי בד'], lilac: ['פפיון לילך', 'קפוצ\'ון לילך', 'נעלי לילך'], puffer: ['מחממי אוזניים', 'מעיל פוך', 'מגפי שלג'],
  rain: ['כובע גשם', 'מעיל גשם', 'מגפי גשם'], stars: ['כובע לילה', 'פיג\'מת כוכבים', 'נעלי בית ארנבון'] };
const SLOTS = [['hats', 'כובעים', 8], ['clothes', 'בגדים', 15], ['pairs', 'נעליים', 10]];
const SHOP = [];
Object.keys(HSETS).forEach(s => SLOTS.forEach(([slot], i) => SHOP.push({ id: slot + '-' + s, k: 'wear', slot, n: HSETS[s][i], p: SLOTS[i][2] })));
Object.keys(HDECO).forEach(r => HDECO[r].forEach(([id, n, p, x, y, w, h, need]) => SHOP.push({ id: r + '-' + id, k: 'deco', room: r, n, p, x, y, w, h, need: need ? r + '-' + need : '' })));
Object.keys(HROOMS).forEach(r => { if (HROOMS[r].p) SHOP.push({ id: 'room-' + r, k: 'room', room: r, n: HROOMS[r].n, p: HROOMS[r].p }); });
const shopIt = id => SHOP.find(i => i.id === id);
const house = () => { const H = S.house = S.house || {};
  H.own = (H.own || []).filter(shopIt); if (!H.wear || typeof H.wear !== 'object') H.wear = {}; H.deco = (H.deco || []).filter(shopIt);
  if (!HROOMS[H.room] || (H.room !== 'living' && !H.own.includes('room-' + H.room))) H.room = 'living'; return H; };
const roomOpen = r => r === 'living' || house().own.includes('room-' + r);
const gdir = () => isM() ? 'm' : 'f';
const shopImg = it => it.img || (it.k === 'wear' ? `img/house/shop/${it.id}.png` : it.k === 'deco' ? `img/house/shop/${it.id}.png` : `img/house/rooms/${it.room}.jpg`);
const pc = (v, of) => (v / of * 100).toFixed(2) + '%';
let shopTab = 'wear';
function sqDressed(room) { const H = house(), [x, y, , h] = HROOMS[room].sq, k = h / 484;
  const st = `left:${pc(x - 59 * k, 960)};top:${pc(y - 15 * k, 640)};width:${pc(490 * k, 960)}`;
  return `<div class="hs-me" style="${st}"><img src="img/house/wear/base-${gdir()}.png" alt="${SQNAME()}">${['pairs', 'clothes', 'hats'].map(s => H.wear[s] ? `<img src="img/house/wear/${H.wear[s]}.png" alt="">` : '').join('')}</div>`; }
R.house = function () { const H = house(), room = H.room;
  $('#hsAcorns').innerHTML = acornsHTML();
  $('#hsRooms').innerHTML = Object.keys(HROOMS).map(r => `<button class="chip ${r === room ? 'on' : ''}" data-act="hsRoom" data-r="${r}" aria-pressed="${r === room}">${roomOpen(r) ? '' : '🔒 '}${HROOMS[r].n}</button>`).join('');
  const deco = HDECO[room].map(d => room + '-' + d[0]).filter(id => H.deco.includes(id)).map(shopIt);
  $('#hsScene').innerHTML = `<img class="hs-bg" src="img/house/rooms/${room}.jpg" alt="${HROOMS[room].n} של ${SQNAME()}">
    ${deco.map(it => `<img class="hs-deco" src="img/house/rooms/${it.id}.png" alt="${esc(it.n)}" style="left:${pc(it.x, 960)};top:${pc(it.y, 640)};width:${pc(it.w, 960)}">`).join('')}${sqDressed(room)}
    ${deco.length ? '' : `<div class="hs-empty">${G('הבית עוד ריק. {קני|קנה} רהיט ראשון בחנות למטה')}</div>`}`;
  $$('[data-shoptab]').forEach(b => { const on = b.dataset.shoptab === shopTab; b.classList.toggle('on', on); b.setAttribute('aria-pressed', on); });
  const list = shopTab === 'wear' ? SHOP.filter(i => i.k === 'wear').sort((a, b) => SLOTS.findIndex(s => s[0] === a.slot) - SLOTS.findIndex(s => s[0] === b.slot))
    : shopTab === 'deco' ? SHOP.filter(i => i.k === 'deco' && i.room === room) : SHOP.filter(i => i.k === 'room');
  let head = '';
  $('#hsShop').innerHTML = (shopTab === 'deco' && !roomOpen(room) ? `<p class="note">${G('ה' + HROOMS[room].n + ' עוד נעול. {פתחי|פתח} אותו בלשונית "חדרים"')}</p>` : '') + list.map(it => {
    const own = H.own.includes(it.id), on = it.k === 'wear' ? H.wear[it.slot] === it.id : it.k === 'deco' ? H.deco.includes(it.id) : H.room === it.room;
    let sec = ''; if (it.k === 'wear' && it.slot !== head) { head = it.slot; sec = `<h4 class="shop-sec">${SLOTS.find(s => s[0] === it.slot)[1]}</h4>`; }
    const needOk = !it.need || H.own.includes(it.need), lock = it.k === 'deco' && !roomOpen(it.room);
    const btn = own ? `<button class="btn small ${on ? 'fill' : 'soft'}" data-act="shopUse" data-id="${it.id}">${it.k === 'wear' ? (on ? 'להוריד' : 'ללבוש') : it.k === 'deco' ? (on ? 'להוציא מהבית' : 'לשים בבית') : (on ? 'כאן עכשיו' : 'לעבור לכאן')}</button>`
      : !needOk ? `<span class="note">צריך קודם ${esc(shopIt(it.need).n)}</span>`
      : `<button class="btn small soft" data-act="shopBuy" data-id="${it.id}" ${(S.acorns || 0) < it.p || lock ? 'disabled' : ''}>${ACORN} ${it.p}</button>`;
    return `${sec}<div class="shop-it ${own ? 'own' : ''} ${it.k === 'room' ? 'room' : ''}"><div class="shop-pic"><img src="${shopImg(it)}" alt="" loading="lazy"></div><b>${esc(it.n)}</b>${btn}</div>`; }).join(''); };
document.addEventListener('error', e => { const i = e.target; if (!i || i.tagName !== 'IMG' || !i.closest('#hsShop,#hsScene')) return; i.style.visibility = 'hidden'; }, true);

/* --- all the new buttons --- */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act],[data-mic],[data-shoptab]'); if (!el) return;
  if (el.dataset.mic) { e.stopPropagation(); micToggle(el); return; }
  if (el.dataset.shoptab) { e.stopPropagation(); shopTab = el.dataset.shoptab; SND.pop(); R.house(); return; }
  const a = el.dataset.act, li = el.closest('li[data-id]'), task = li && taskById(li.dataset.id), stop = () => e.stopPropagation();
  switch (a) {
    case 'stepAuto': { stop(); if (!task) return; const lib = (STEPLIB.find(([re]) => re.test(task.t)) || [0, STEPGEN])[1], have = (task.steps || []).map(s => s.t);
      const add = lib.map(G).filter(s => !have.includes(s)); task.steps = [...(task.steps || []), ...add.map(t => ({ id: uid(), t }))]; openSteps.add(task.id); save(); R.day(); SND.ding();
      buddy('eureka', add.length ? `פירקתי ל-${add.length} שלבים קטנים. {מחקי|מחק} מה שלא מתאים` : 'כבר יש לך את כל השלבים 👍', 'think', true); break; }
    case 'lowMode': { stop(); S.lowDay = lowOn() ? '' : key(today()); save(); SND.pop(); if (lowOn()) buddy('empathetic', 'זה בסדר. היום רק דברים קטנים 💛', 'heart', true); else buddy('proud', 'חזרנו לרגיל 💪', 'thumb', true);
      if ($('#dayTasksM')) R.day(); else if ($('#nowTask')) R.now(); else lowBadge(); break; }
    case 'waitGo': { stop(); S.current = el.dataset.id; save(); R.now(); buddy('proud', 'יאללה, יש לך זמן בדיוק לזה ⏳', 'point', true); break; }
    case 'dmAdd': { stop(); const k = el.dataset.k, i = $(`[data-dmin="${k}"]`), v = i.value.trim(); if (!v) return; dm()[k].push(v); save(); renderDM(); SND.pop(); setTimeout(() => $(`[data-dmin="${k}"]`).focus(), 30); break; }
    case 'dmDel': { stop(); dm()[el.dataset.k].splice(+el.dataset.i, 1); save(); renderDM(); SND.swish(); break; }
    case 'dmSuggest': stop(); dmSuggest(); break;
    case 'together': { stop(); if (!$('#focus').classList.contains('show')) { openFocus(); setTimeout(() => setTogether(true), 400); } else setTogether(!together); break; }
    case 'closeOpen': { stop(); const me = toMin(S.settings.mEnd); closeShift(me != null && nowMin() < me ? 'm' : 'e'); break; }
    case 'clMove': { stop(); const row = el.closest('[data-cl]'), t = taskById(row.dataset.cl); if (!t) return; const to = el.dataset.to;
      if (to === 'e') t.shift = 'e'; else if (to === 'b') { t.shift = 'b'; t.time = ''; }
      else if (to === 't') { S.tasks[key(today())] = dayTasks(today()).filter(x => x !== t); t.time = ''; (S.tasks[key(addDays(today(), 1))] = S.tasks[key(addDays(today(), 1))] || []).push(t); }
      save(); SND.swish(); row.classList.add('gone'); setTimeout(() => { row.remove(); if (!$('#clLeft [data-cl]')) { $('#clLeft').innerHTML = '<li class="note">הכל במקום 🎉</li>'; $('#clLeftNote').hidden = true; } }, 250); break; }
    case 'clDone': { stop(); const g = $('#clGood').value.trim(); if (g) S.wins.push({ t: g, d: fG.format(today()) });
      let extra = ''; once('closed-' + closeId, () => { S.acorns = (S.acorns || 0) + 1; extra = ' +1 בלוט על הסגירה 🌰'; });
      save(); $('#closeDlg').close(); if ($('#dayTasksM')) R.day();
      toast(closeId === 'm' ? 'הבוקר סגור ☀️' : 'היום סגור 🌙', G((closeId === 'm' ? 'עכשיו נשימה, ו{ממשיכה|ממשיך} כשמוכן' : 'לילה טוב. מחר יום חדש') + extra), { sq: closeId === 'm' ? 'thumb' : 'sleepy' }); break; }
    case 'clClose': stop(); $('#closeDlg').close(); break;
    case 'bkFile': { stop(); try { const b = new Blob([JSON.stringify(S)], { type: 'application/json' }), a2 = document.createElement('a');
      a2.href = URL.createObjectURL(b); a2.download = 'luz-backup-' + key(today()) + '.json'; document.body.appendChild(a2); a2.click(); a2.remove(); S.lastBackup = Date.now(); save(); renderBackup(); buddy('proud', 'שמרתי גיבוי בקובץ 💾', 'thumb', true); } catch (er) { } break; }
    case 'bkCopy': { stop(); const txt = JSON.stringify(S), ta = $('#bkIn');
      const ok = () => { S.lastBackup = Date.now(); save(); renderBackup(); buddy('proud', 'הקוד הועתק. {הדביקי|הדבק} אותו במייל לעצמך או בפתק 📋', 'thumb', true); };
      if (navigator.clipboard) navigator.clipboard.writeText(txt).then(ok, () => { ta.value = txt; ta.select(); buddy('curious', 'לא הצלחתי להעתיק לבד. הקוד מסומן בתיבה, {העתיקי|העתק} עם Ctrl+C', 'think', true); });
      else { ta.value = txt; ta.select(); } break; }
    case 'bkRestore': { stop(); const v = $('#bkIn').value.trim(); if (!v) { buddy('curious', '{הדביקי|הדבק} קודם את קוד הגיבוי בתיבה, או {בחרי|בחר} קובץ', 'think', true); return; }
      if (!el.classList.contains('sure')) { el.classList.add('sure'); el.textContent = G('בטוח? זה יחליף את כל מה שיש עכשיו'.replace('בטוח', '{בטוחה|בטוח}')); setTimeout(() => { el.classList.remove('sure'); el.textContent = 'שחזור'; }, 6000); return; }
      bkRestore(v); break; }
    case 'shopBuy': { stop(); const it = SHOP.find(i => i.id === el.dataset.id), H = house(); if (!it || H.own.includes(it.id)) return;
      if ((S.acorns || 0) < it.p) { buddy('curious', `צריך עוד ${it.p - (S.acorns || 0)} בלוטים. כל משימה מהלו"ז מקרבת 🌰`, 'think', true); return; }
      S.acorns -= it.p; H.own.push(it.id); if (it.k === 'wear') H.wear[it.slot] = it.id; else if (it.k === 'deco') H.deco.push(it.id); else { H.room = it.room; shopTab = 'deco'; } save(); SND.ding(); R.house();
      if (it.k === 'room') celebrate('trophy', 'יש עכשיו ' + it.n + ' חדש בבית! 🏡'); $('#hsScene').scrollIntoView({ behavior: 'smooth', block: 'center' });
      buddy('eureka', it.k === 'wear' ? `תודה! ${it.n} עליי` : it.k === 'deco' ? `תודה! ${it.n} בבית` : `יש לנו ${it.n}! בואי נקשט אותו`.replace('בואי', '{בואי|בוא}'), 'cheer', true); break; }
    case 'shopUse': { stop(); const it = SHOP.find(i => i.id === el.dataset.id), H = house(); if (!it) return;
      if (it.k === 'wear') H.wear[it.slot] = H.wear[it.slot] === it.id ? '' : it.id;
      else if (it.k === 'deco') { if (H.deco.includes(it.id)) H.deco = H.deco.filter(x => x !== it.id && shopIt(x).need !== it.id); else H.deco = [...H.deco, it.id]; H.room = it.room; }
      else H.room = it.room;
      save(); SND.pop(); R.house(); break; }
    case 'hsRoom': { stop(); const r = el.dataset.r, H = house(); if (!roomOpen(r)) { shopTab = 'room'; R.house(); buddy('curious', `${HROOMS[r].n} נפתח ב-${HROOMS[r].p} בלוטים 🌰`, 'think', true); return; }
      H.room = r; save(); SND.pop(); R.house(); break; }
  }
}, true);
document.addEventListener('change', e => { if (e.target.id !== 'bkFileIn') return; const f = e.target.files[0]; if (!f) return;
  const r = new FileReader(); r.onload = () => { $('#bkIn').value = r.result; buddy('proud', 'הקובץ נטען. {לחצי|לחץ} "שחזור" כדי להחזיר את הנתונים', 'point', true); }; r.readAsText(f); });
// remember when a task was finished (for the week summary); "done now" too
document.addEventListener('click', e => { const el = e.target.closest('[data-act="toggle"],[data-act="doneNow"]'); if (!el) return;
  const li = el.closest('li[data-id]'), id = li ? li.dataset.id : S.current; if (!id) return;
  setTimeout(() => { const t = taskById(id); if (!t) return; if (t.done && !t.doneAt) { t.doneAt = Date.now(); save(); } else if (!t.done && t.doneAt) { delete t.doneAt; save(); } }, 80); }, true);
// the acorn count leads to the house
const _plOpenMic = plOpen; plOpen = function (s, t) { _plOpenMic(s, t); micShow(); };

document.addEventListener('click', e => { if (e.target.closest('#focusClose') && together) setTogether(false); });
/* ===================== the squirrel gets to know the user — from her own data, suggestions only ===================== */
const LRN = () => (S.learn = S.learn || { off: false, hide: {}, since: 0, used: {}, ok: {}, said: {} });
const normT = s => (s || '').replace(/[0-9:.,!?'"״׳()\-–]/g, ' ').replace(/\s+/g, ' ').trim();
const lHid = id => !!LRN().hide[id];
// every task from the last 6 weeks (after "start learning again"), with its day
function lAll() { const L = LRN(), from = key(addDays(today(), -42)), out = [];
  Object.keys(S.tasks).forEach(k => { if (k < from || k > key(today())) return; (S.tasks[k] || []).forEach(x => { if (x.kind === 'event') return; if (L.since && (x.doneAt || new Date(k + 'T12:00').getTime()) < L.since) return; out.push({ x, k }); }); });
  return out; }
// 1. how long things really take: by task name, then by kind of time
function lDur() { const by = {}, cat = {};
  lAll().forEach(({ x }) => { if (!x.done || (x.spent || 0) < 180) return; const n = normT(x.t), m = x.spent / 60;
    (by[n] = by[n] || []).push(m); if (+x.est) (cat[x.cat || 'me'] = cat[x.cat || 'me'] || []).push(m / +x.est); });
  const avg = a => a.reduce((s, v) => s + v, 0) / a.length, r5 = v => Math.max(5, Math.round(v / 5) * 5);
  const names = {}; Object.keys(by).forEach(n => { if (by[n].length >= 2) names[n] = { min: r5(avg(by[n])), n: by[n].length }; });
  const cats = {}; Object.keys(cat).forEach(c => { if (cat[c].length >= 3) cats[c] = { r: avg(cat[c]), n: cat[c].length }; });
  return { names, cats }; }
function lGuess(name, c) { if (LRN().off) return null; const D = lDur(), n = normT(name);
  if (D.names[n] && !lHid('dur:' + n)) return { min: D.names[n].min, why: `לפי ${D.names[n].n} פעמים קודמות` };
  return null; }
// 2. the good hours: when hard / long tasks get finished
function lHours() { const h = Array(24).fill(0); let n = 0;
  lAll().forEach(({ x }) => { if (!x.done || !x.doneAt) return; const hard = enOf(x.energy) === 'high' || +x.est >= 40; const hr = new Date(x.doneAt).getHours(); h[hr] += hard ? 2 : 1; n++; });
  if (n < 8) return null; let best = 0, at = 8; for (let i = 6; i <= 21; i++) { const s = h[i] + h[i + 1] + h[i + 2]; if (s > best) { best = s; at = i; } }
  return { from: at, to: at + 3, n }; }
// 3. tasks that come back: same name on 3+ days; a weekday if it repeats there
function lRecur() { const by = {};
  lAll().forEach(({ x, k }) => { const n = normT(x.t); if (n.length < 3) return; const r = by[n] = by[n] || { t: x.t, days: new Set(), dow: {}, cat: x.cat, est: x.est, energy: x.energy };
    if (!r.days.has(k)) { r.days.add(k); const d = new Date(k + 'T12:00').getDay(); r.dow[d] = (r.dow[d] || 0) + 1; } r.t = x.t; r.cat = x.cat || r.cat; r.est = x.est || r.est; });
  return Object.keys(by).filter(n => by[n].days.size >= 3 && !lHid('rec:' + n)).map(n => { const r = by[n], d = Object.keys(r.dow).sort((a, b) => r.dow[b] - r.dow[a])[0];
    return { n, t: r.t, cat: r.cat, est: r.est, energy: r.energy, times: r.days.size, dow: r.dow[d] >= 2 && r.dow[d] / r.days.size >= .6 ? +d : null }; }).sort((a, b) => b.times - a.times); }
// 4. what helps to start: a helper counts when a task is finished within 90 minutes after it
const HELPN = { five: 'רק 5 דקות', together: 'לעבוד ביחד', stepAuto: 'פירוק לשלבים', countdown: 'ספירה לאחור', pick: '{שסקווירי תבחר|שסקוויר יבחר}', plArrange: 'לו"ז לפי שעות', plGo: 'לו"ז לפי שעות', lowMode: 'מצב אין לי כוח' };
let lastHelp = null;
function lHelp() { const L = LRN(), u = L.used, o = L.ok; const rows = Object.keys(u).filter(k => u[k] >= 3 && !lHid('help:' + k)).map(k => ({ k, n: HELPN[k], used: u[k], ok: o[k] || 0, r: (o[k] || 0) / u[k] })).sort((a, b) => b.r - a.r);
  return rows.length && rows[0].ok >= 2 ? rows : []; }
// 5. how many tasks really fit in a day
function lCap() { const days = {}; lAll().forEach(({ x, k }) => { if (k === key(today())) return; days[k] = days[k] || 0; if (x.done) days[k]++; });
  const v = Object.values(days).filter(n => n > 0); if (v.length < 5 || lHid('cap')) return null; v.sort((a, b) => a - b); return { med: v[Math.floor(v.length / 2)], n: v.length }; }
// 6. what keeps getting postponed
const lStuck = () => dayTasks(today()).filter(x => !x.done && (x.moved || 0) >= 3 && !lHid('stuck:' + x.id) && !(LRN().said['stuck:' + x.id] === key(today())));

/* suggestions on the day screen (2 at a time at most) */
function learnBox() { const box = $('#learnBox'); if (!box) return; if (LRN().off) { box.innerHTML = ''; return; }
  const L = LRN(), T = dayTasks(today()), out = [], dow = today().getDay(), tk = key(today());
  const st = lStuck()[0];
  if (st) out.push(`<div class="lrn" data-lid="stuck:${st.id}">${SQI}<div><b>"${esc(st.t)}" עברה לסל כבר ${st.moved} פעמים.</b><span>זה קורה. מה הכי יעזור?</span>
    <div class="btns"><button class="btn small soft" data-act="lrStuckSteps" data-id="${st.id}">לפרק לשלבים</button><button class="btn small soft" data-act="lrStuckHelp" data-id="${st.id}">לבקש עזרה</button><button class="btn small soft" data-act="lrStuckDrop" data-id="${st.id}">לוותר עליה</button><button class="btn small ghost" data-act="lrLater">אחר כך</button></div></div></div>`);
  const cap = lCap(), open = T.filter(x => !x.done && x.kind !== 'event' && x.shift !== 'b');
  if (cap && open.length >= cap.med + 3 && open.length >= cap.med * 1.5 && L.said.cap !== tk) {
    const extra = open.length - cap.med;
    out.push(`<div class="lrn" data-lid="cap">${SQI}<div><b>בדרך כלל {את מסיימת|אתה מסיים} בערך ${cap.med} משימות ביום. היום יש ${open.length}.</b><span>להעביר ${extra} פחות דחופות לסל? ככה היום ירגיש {אפשרי|אפשרי}.</span>
      <div class="btns"><button class="btn small fill" data-act="lrCap" data-n="${extra}">כן, להעביר לסל</button><button class="btn small ghost" data-act="lrLater" data-say="cap">להשאיר הכל</button></div></div></div>`); }
  if (out.length < 2 && L.said.rec !== tk) { const have = new Set(T.map(x => normT(x.t))), rec = lRecur().filter(r => !have.has(r.n) && (r.dow === dow || (r.dow == null && r.times >= 8))).sort((p, q) => (q.dow === dow) - (p.dow === dow)).slice(0, 3);
    if (rec.length) out.push(`<div class="lrn" data-lid="rec">${SQI}<div><b>דברים {שאת עושה|שאתה עושה} בדרך כלל${rec[0].dow === dow ? ` ביום ${DAYS[dow]}` : ''}. להוסיף להיום?</b>
      <div class="btns">${rec.map(r => `<button class="btn small soft" data-act="lrRecAdd" data-n="${esc(r.n)}">+ ${esc(r.t)}</button>`).join('')}<button class="btn small ghost" data-act="lrLater" data-say="rec">לא היום</button></div></div></div>`); }
  box.innerHTML = out.slice(0, 2).join(''); }
const _rDayLrn = R.day; R.day = function () { _rDayLrn(); learnBox(); };

/* "usually it takes you…" — when a task is added, and in the plan */
function durOffer(t) { const g = lGuess(t.t, t.cat); if (!g || !g.min) return; const est = +t.est || 0; if (est && Math.abs(g.min - est) / est < .25) return;
  toast(G(est ? `בדרך כלל זה לוקח לך ${g.min} דקות, לא ${est}` : `בדרך כלל זה לוקח לך ${g.min} דקות`), G(`"${esc(t.t)}" · ${g.why}. לעדכן?`), { sq: 'think', ms: 14000,
    actions: [{ label: `לעדכן ל-${g.min}`, fn: () => { t.est = String(g.min); save(); if ($('#dayTasksM')) R.day(); } }, { label: 'להשאיר', fn: () => {} }] }); }
// the plan dialog shows the learned time next to each task
const _plRenderL = plRender;
plRender = function () { _plRenderL(); if (LRN().off) return;
  $$('#plList .pl-row[data-pi]').forEach(row => { const it = PL.items.find(i => i.id === row.dataset.pi); if (!it) return; const g = lGuess(it.t, it.cat);
    if (g && Math.abs(g.min - it.est) / it.est >= .25) row.querySelector('.pl-main').insertAdjacentHTML('beforeend', `<button class="lrn-chip" data-act="lrPlanDur" data-min="${g.min}">${SQI} בדרך כלל ${g.min} דק' — לעדכן?</button>`); });
  const pb = $('#plBest'); if (pb) pb.remove();
  if (PL.best) $('#plList').insertAdjacentHTML('beforebegin', `<p class="note" id="plBest">${SQI} משימות קשות שמתי בשעות הטובות שלך (${PL.best})</p>`); };
// hard tasks go to the good hours (one after another) when the user said yes to it
const _plBuildL = plBuild;
plBuild = function (items) { const hb = !LRN().off && LRN().useBest && !lHid('hours') ? lHours() : null; PL.best = '';
  const soft = {}; if (hb) { let cur = Math.max(hb.from * 60, Math.ceil((nowMin() + 1) / 5) * 5); const end = hb.to * 60;
    items.filter(i => i.fixed == null && i.energy === 'high' && i.pref !== 'e').sort((p, q) => (q.urgent ? 1 : 0) - (p.urgent ? 1 : 0)).forEach(i => { if (cur + i.est <= end) { soft[i.id] = cur; cur += i.est + 5; } });
    if (Object.keys(soft).length) PL.best = hb.from + ':00–' + hb.to + ':00'; }
  const r = _plBuildL(items.map(i => soft[i.id] != null ? Object.assign({}, i, { fixed: soft[i.id], _soft: 1 }) : i));
  r.rows.forEach(x => { if (x.it && x.it._soft) { const o = items.find(i => i.id === x.it.id); if (o) x.it = o; } });
  r.over = r.over.map(i => items.find(o => o.id === i.id) || i); return r; };

/* the settings card: what I learned about you */
function learnCard() { const box = $('#learnList'); if (!box) return; const L = LRN(); $('#learnOff').checked = !L.off; const rows = [];
  if (!L.off) {
    const D = lDur(); Object.keys(D.names).filter(n => !lHid('dur:' + n)).slice(0, 6).forEach(n => rows.push(['dur:' + n, `⏱️ "${esc(n)}" לוקח לך בדרך כלל <b>${D.names[n].min} דקות</b>`]));
    Object.keys(D.cats).forEach(c => { const r = D.cats[c].r; if (Math.abs(r - 1) >= .2 && !lHid('cat:' + c)) rows.push(['cat:' + c, `⏱️ משימות ${CATN[c]} לוקחות לך ${r > 1 ? `<b>פי ${r.toFixed(1)}</b> ממה {שאת מעריכה|שאתה מעריך}` : `<b>פחות</b> ממה {שאת מעריכה|שאתה מעריך}`}`]); });
    const hb = lHours(); if (hb && !lHid('hours')) rows.push(['hours', `⏰ השעות הכי טובות שלך: <b>${hb.from}:00–${hb.to}:00</b> <label class="lrn-use"><input type="checkbox" data-lset="useBest" ${L.useBest ? 'checked' : ''}> לשים שם משימות קשות כשאני {מסדרת|מסדר} לו"ז</label>`]);
    lRecur().slice(0, 5).forEach(r => rows.push(['rec:' + r.n, `🔁 "${esc(r.t)}" חוזרת ${r.dow != null ? `בדרך כלל ביום <b>${DAYS[r.dow]}</b>` : `<b>${r.times} פעמים</b>`}`]));
    const cap = lCap(); if (cap) rows.push(['cap', `📋 ביום רגיל {את מסיימת|אתה מסיים} בערך <b>${cap.med} משימות</b>`]);
    lHelp().slice(0, 3).forEach(h => rows.push(['help:' + h.k, `🚀 מה שעוזר לך להתחיל: <b>${G(h.n)}</b> (${h.ok} מתוך ${h.used} פעמים)`]));
  }
  box.innerHTML = L.off ? '<li class="note">הלמידה כבויה. שום דבר לא נאסף ולא מוצע.</li>' : rows.length ? rows.map(([id, h]) => `<li data-lid="${esc(id)}"><span>${h}</span><button class="btn small ghost" data-act="lrForget" aria-label="לשכוח את זה">לשכוח</button></li>`).join('')
    : '<li class="note">עוד אין מספיק נתונים. אחרי כמה ימים של שימוש {אתחיל|אתחיל} להכיר אותך 🌱</li>'; }
const _rSetLrn = R.settings; R.settings = function () { _rSetLrn(); learnCard(); };
// tell about a new finding once, gently
setInterval(() => { if (LRN().off || document.hidden || !welcomed()) return; const L = LRN(), hb = lHours();
  if (hb && !L.said.hoursAsk && !lHid('hours') && !L.useBest) { L.said.hoursAsk = 1; save();
    toast(G('{למדתי|למדתי} משהו עלייך'.replace('עלייך', '{עלייך|עליך}')), G(`הכי טוב לך לעבוד על דברים קשים בין ${hb.from}:00 ל-${hb.to}:00. לשים שם את המשימות הקשות כשאני {מסדרת|מסדר} לו"ז?`), { sq: 'think', sticky: true,
      actions: [{ label: 'כן, מעולה', fn: () => { LRN().useBest = true; save(); } }, { label: 'לא עכשיו', fn: () => {} }] }); } }, 5 * 60000);

/* clicks */
document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]'); if (!el) return; const a = el.dataset.act, L = LRN();
  // what helps to start: remember the helper; a task finished soon after counts for it
  if (HELPN[a] && !L.off) { L.used[a] = (L.used[a] || 0) + 1; lastHelp = { k: a, at: Date.now() }; save(); }
  if ((a === 'toggle' || a === 'doneNow') && lastHelp && Date.now() - lastHelp.at < 90 * 60000) setTimeout(() => { const li = el.closest('li[data-id]'), t = li ? taskById(li.dataset.id) : null;
    if (a === 'doneNow' || (t && t.done)) { L.ok[lastHelp.k] = (L.ok[lastHelp.k] || 0) + 1; lastHelp = null; save(); } }, 120);
  if (!/^lr/.test(a)) return; e.stopPropagation(); const tk = key(today());
  switch (a) {
    case 'lrLater': { const c = el.closest('[data-lid]'); if (el.dataset.say) L.said[el.dataset.say] = tk; else if (c) L.said[c.dataset.lid] = tk; save(); SND.pop(); learnBox(); break; }
    case 'lrCap': { const n = +el.dataset.n, open = dayTasks(today()).filter(x => !x.done && x.kind !== 'event' && x.shift !== 'b' && !x.time && x.id !== S.current);
      const pr = x => (x.planned ? 2 : 0) + (enOf(x.energy) === 'high' ? 0 : 1); open.sort((p, q) => pr(p) - pr(q)); open.slice(0, n).forEach(x => { x.shift = 'b'; });
      L.said.cap = tk; save(); SND.swish(); R.day(); buddy('empathetic', 'העברתי לסל. עכשיו היום בגודל {שלך|שלך} 💛', 'heart', true); break; }
    case 'lrRecAdd': { const r = lRecur().find(x => x.n === el.dataset.n); if (!r) return; dayTasks(today()).push({ id: uid(), t: r.t, cat: r.cat || 'me', est: r.est || '', energy: r.energy || '', shift: shiftOf(tstr(nowMin())) || 'm' });
      save(); SND.ding(); R.day(); break; }
    case 'lrStuckSteps': { const t = taskById(el.dataset.id); if (!t) return; t.shift = (shiftNow() && shiftNow().id) || 'm'; L.said['stuck:' + t.id] = tk; save(); R.day();
      setTimeout(() => { const li = $(`li[data-id="${t.id}"]`); if (li) { const b = li.querySelector('[data-act=stepsToggle]'); if (b && !openSteps.has(t.id)) b.click(); setTimeout(() => { const s = $(`li[data-id="${t.id}"] [data-act=stepAuto]`); if (s) s.click(); }, 200); } }, 200); break; }
    case 'lrStuckHelp': { const t = taskById(el.dataset.id); if (!t) return; L.said['stuck:' + t.id] = tk; save(); shareText(G(`היי, אני {תקועה|תקוע} עם "${t.t}". {תוכלי|תוכל} לעזור לי עם זה? 🙏`), 'בקשת עזרה'); learnBox(); break; }
    case 'lrStuckDrop': { const t = taskById(el.dataset.id); if (!t) return; S.tasks[key(today())] = dayTasks(today()).filter(x => x !== t); save(); SND.swish(); R.day(); buddy('proud', 'שחררנו. גם זה צעד 🍃', 'heart', true); break; }
    case 'lrPlanDur': { const row = el.closest('[data-pi]'), it = PL.items.find(i => i.id === row.dataset.pi); if (it) { it.est = +el.dataset.min; plRender(); SND.pop(); } break; }
    case 'lrForget': { const id = el.closest('[data-lid]').dataset.lid; L.hide[id] = 1; save(); SND.swish(); learnCard(); break; }
    case 'lrReset': { if (!el.classList.contains('sure')) { el.classList.add('sure'); el.textContent = G('{בטוחה|בטוח}? ללמוד מחדש מהיום'); setTimeout(() => { el.classList.remove('sure'); el.textContent = 'להתחיל ללמוד מחדש'; }, 6000); return; }
      Object.assign(L, { hide: {}, since: Date.now(), used: {}, ok: {}, said: {}, useBest: false }); save(); learnCard(); buddy('caring', 'מתחילים להכיר מחדש 🌱', 'wave', true); break; }
  }
}, true);
document.addEventListener('change', e => { const L = LRN();
  if (e.target.id === 'learnOff') { L.off = !e.target.checked; save(); learnCard(); return; }
  if (e.target.dataset && e.target.dataset.lset === 'useBest') { L.useBest = e.target.checked; save(); } });
// a new task: offer the learned time; a known name fills in its kind and time
document.addEventListener('click', e => { const el = e.target.closest('[data-act="addTask"]'); if (!el) return; const n = normT($('#taskIn') && $('#taskIn').value);
  setTimeout(() => { const t = dayTasks(today()).slice().reverse().find(x => normT(x.t) === n); if (t) durOffer(t); }, 150); }, true);
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target || e.target.id !== 'taskIn') return; const n = normT(e.target.value);
  setTimeout(() => { const t = dayTasks(today()).slice().reverse().find(x => normT(x.t) === n); if (t) durOffer(t); }, 150); }, true);
function taskDatalist() { const inp = $('#taskIn'); if (!inp || LRN().off) return; let dl = $('#lrnNames'); if (!dl) { document.body.insertAdjacentHTML('beforeend', '<datalist id="lrnNames"></datalist>'); dl = $('#lrnNames'); }
  dl.innerHTML = lRecur().slice(0, 30).map(r => `<option value="${esc(r.t)}"></option>`).join(''); inp.setAttribute('list', 'lrnNames'); }
const _rDayDl = R.day; R.day = function () { _rDayDl(); taskDatalist(); };
document.addEventListener('change', e => { if (e.target.id !== 'taskIn') return; const r = lRecur().find(x => normT(x.t) === normT(e.target.value)); if (!r) return;
  if (r.cat && $('#taskCat')) $('#taskCat').value = r.cat; if (r.est && $('#taskEst') && !$('#taskEst').value) $('#taskEst').value = r.est;
  if (r.energy && $('#taskEnergy')) $('#taskEnergy').value = r.energy; buddy('curious', 'מילאתי את הפרטים כמו בפעם הקודמת. אפשר לשנות', 'think', true); });

/* =====================================================================
   12. first visit: sign-in window, short slides about everything, and a tip on the first visit to each screen
   ===================================================================== */
const GATE = 'luz-gate';
window.luzGateDone = () => { localStorage.setItem(GATE, '1'); const g = $('#gate'); if (g && g.open) g.close(); if (!welcomed()) welcome(); };
const _welcomeG = welcome;
welcome = function () { if (welcomed()) return false;
  if (window.SKVIR_FIREBASE && !localStorage.getItem(GATE)) { const g = $('#gate'); if (!g.open) g.showModal(); return true; }
  return _welcomeG(); };
$('#gate').addEventListener('cancel', e => { e.preventDefault(); window.luzGateDone(); });

const INTRO = [
  { p: 'wave', t: 'שלום, אני {סקווירי|סקוויר}! 🌰', x: 'אני {מלווה|מלווה} אותך בכל האתר: {מזכירה, מעודדת וחוגגת|מזכיר, מעודד וחוגג} איתך כל הצלחה. הנה סיבוב קצר על כל מה שיש כאן. אפשר לדלג בכל רגע ולחזור להסבר הזה מההגדרות.' },
  { p: 'point', t: 'עכשיו ⏱️', x: 'המסך הכי חשוב: משימה אחת בלבד, בלי רעש. קשה להחליט? "{תבחרי|תבחר} בשבילי" ואני {בוחרת|בוחר}. יש טיימר עם רעשי רקע לריכוז, ו"סיימתי!" כשגמרת. וכשקשה: "הלכתי לאיבוד", "יום חלש", "רגע להירגע", "2 דקות תנועה" ו"אין לי כוח".' },
  { p: 'thumb', t: 'היום ☀️', x: 'כל המשימות והאירועים של היום, לפי משמרת בוקר וערב. אפשר להוסיף שעה וכמה זמן זה ייקח, ואני {מסדרת|מסדר} לך לו"ז. יש גם שגרות קבועות, אתגר 21 יום, ו"אם… אז…" לרגעים שבהם קל להיתקע.' },
  { p: 'stand-curious', t: 'השבוע והחודש 📅', x: 'מבט רחב על מה שמחכה. לחיצה על יום פותחת אותו, ואפשר להוסיף בו משימות ואירועים. בחודש יש גם אבני דרך לחלומות.' },
  { p: 'heart', t: 'חלומות 🌱', x: 'מה שחשוב לך באמת. כל חלום מתחלק לצעדים קטנים וגדל כמו צמח. יש גם "איזו אני אהיה", משל הבמבוק ומעגל ההשפעה.' },
  { p: 'stand-focused', t: 'תכנון בוקר 🌅', x: '5 דקות בבוקר: כמה אנרגיה יש לך, 3 הדברים של היום, איזה פינוק מחכה בסוף ולמה זה חשוב לך. אפשר גם להקליט בקול, ולשלוח את התכנית לחברה.' },
  { p: 'think', t: 'סקירה וזיכרון 📝', x: 'בסקירה השבועית: יומן ההצלחות, שאלות לסוף השבוע, והשוואה בין כמה זמן חשבת שייקח לכמה שלקח. בזיכרון: איפה דברים נמצאים, ותזכורות עם תמונה או לפי אירוע, כדי שהראש לא יצטרך לזכור הכל.' },
  { p: 'cheer', t: 'פינוקים, בלוטים והבית שלי 🏡', x: 'על כל משימה {שגמרת את מקבלת|שגמרת אתה מקבל} בלוט, ועל משימה בזמן שניים. בבלוטים {את קונה|אתה קונה} פינוקים {שכתבת|שכתבת} לעצמך, או לי בגדים, רהיטים וחדרים חדשים בבית.' },
  { p: 'stand-empathetic', t: 'אני {לומדת|לומד} {אותך|אותך} 💡', x: 'עם הזמן אני {רואה|רואה} כמה זמן משימות לוקחות באמת, באילו שעות הכי טוב לך ומה נדחה שוב ושוב, ו{מציעה|מציע} הצעות. {את מחליטה|אתה מחליט} אם לקבל. הכל אפשר לראות ולשנות בהגדרות.' },
  { p: 'stand-proud', t: 'ההגדרות ⚙️', x: 'שם ומשמרות, מראה, צלילים והתראות, מוזיקה ומשפטי השראה, אילו מסכים יופיעו בתחתית, גיבוי, חשבון לסנכרון בין המחשב לטלפון, ושיתוף עם חברה בוואטסאפ או במייל.' },
  { p: 'jump', t: '{מוכנה|מוכן}? 🎉', x: 'בפעם הראשונה {שתיכנסי|שתיכנס} לכל מסך, אסביר עליו בקצרה. אפשר גם לעשות עכשיו סיור מודרך על המסך עצמו. הצעד הראשון: להוסיף כמה משימות ב"היום", או לעשות תכנון בוקר.', last: true }
];
let inI = 0;
function startIntro() { $$('dialog[open]').forEach(d => d.close()); inI = 0; introShow(); $('#intro').showModal(); }
function introShow() { const s = INTRO[inI];
  $('#inArt').innerHTML = sqMini(s.p, 'in-sq', 150); $('#inT').innerHTML = s.t; $('#inP').innerHTML = s.x;
  $('#inDots').innerHTML = INTRO.map((_, i) => `<i class="${i === inI ? 'on' : ''}"></i>`).join('');
  $('#inNext').textContent = s.last ? 'יאללה!' : 'הבא'; $('#inBack').style.visibility = inI ? '' : 'hidden';
  $('#inTour').classList.toggle('hidden', !s.last); $('#inSkip').classList.toggle('hidden', !!s.last);
  const c = $('#intro'); c.classList.remove('in'); void c.offsetWidth; c.classList.add('in'); }
function introEnd(tour) { $('#intro').close(); S.toured = 1; save();
  if (tour) return setTimeout(startTour, 300);
  SND.tada(); burst(innerWidth / 2, innerHeight / 2, 50); buddy('proud', 'אני פה אם צריך 💛', 'wave'); scrTip(); }

/* one short explanation the first time each screen is opened */
const TIPS = {
  day: ['thumb', 'זה המסך של "היום"', 'למעלה: המשימה של עכשיו והטיימר. למטה: כל המשימות של היום. {כתבי|כתוב} משימה {ולחצי|ולחץ} Enter, ו▶ ליד משימה מעלה אותה ל"עכשיו".'],
  week: ['stand-curious', 'זה המסך של "השבוע"', 'כל הימים של השבוע במבט אחד. לחיצה על יום פותחת אותו להוספת משימות ואירועים.'],
  month: ['stand-curious', 'זה המסך של "החודש"', 'לוח החודש, ואבני הדרך: לאן כל חלום יגיע עד סוף החודש.'],
  dreams: ['heart', 'כאן גרים החלומות', '{כתבי|כתוב} חלום {וחלקי|וחלק} אותו לצעדים קטנים. כל צעד מגדל את הצמח שלו 🌱'],
  morning: ['stand-focused', 'תכנון בוקר, 5 דקות', '{סמני|סמן} כמה אנרגיה יש, {בחרי|בחר} 3 דברים להיום ופינוק לסוף, ו{לחצי|לחץ} "יאללה".'],
  review: ['think', 'הסקירה השבועית', 'פעם בשבוע: מה הצליח, מה למדת, ואיך ההערכות שלך מול מה שקרה באמת.'],
  treats: ['cheer', 'הפינוקים שלך', '{כתבי|כתוב} פינוקים {שאת אוהבת|שאתה אוהב} וכמה בלוטים כל אחד עולה. כשיש מספיק, {לחצי|לחץ} על המחיר וזה שלך! ☆ הופך פינוק ליעד.'],
  house: ['wave', 'ברוכים הבאים לבית שלי!', 'בבלוטים {שאספת|שאספת} אפשר לקנות לי בגדים, רהיטים וחדרים חדשים. מה שקנית אפשר ללבוש ולהחליף מתי שרוצים.'],
  memory: ['think', 'הזיכרון שלך', '{רשמי|רשום} איפה דברים נמצאים, {והוסיפי|והוסף} תזכורות עם תמונה או לפי אירוע ("כשאני {יוצאת|יוצא} מהבית…").'],
  settings: ['stand-proud', 'ההגדרות', 'כאן {משנה|משנה} שם, משמרות, מראה וצלילים, {מתחברת|מתחבר} לחשבון, ו{רואה|רואה} מה למדתי {עלייך|עליך}. ההסבר על האתר נמצא כאן תמיד.']
};
function scrTip() { const name = (location.hash || '#day').slice(1).replace(/^now$/, 'day'), T = TIPS[name], pg = $('#page');
  if (!T || !S.toured || S.tipsOff || (S.tips || {})[name] || !pg || $('.scr-tip', pg) || $('#intro').open || $('#welcome').open || $('#gate').open) return;
  const hd = $('.hdr', pg); (hd || pg).insertAdjacentHTML(hd ? 'afterend' : 'afterbegin', `<div class="scr-tip" data-tip="${name}">${sqMini(T[0], '', 74)}<div><b>${T[1]}</b><p>${T[2]}</p>
    <div class="btns"><button class="btn small fill" data-act="tipOk">הבנתי</button><button class="btn small ghost" data-act="tipsOff">בלי הסברים</button></div></div></div>`); }
const _renderTip = render; render = function () { _renderTip(); scrTip(); };

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; const a = el.dataset.act;
  if (a === 'gateSkip') { e.stopPropagation(); window.luzGateDone(); }
  else if (a === 'intro') { e.stopPropagation(); startIntro(); }
  else if (a === 'inNext') { e.stopPropagation(); if (INTRO[inI].last) introEnd(false); else { inI++; SND.tick(); introShow(); } }
  else if (a === 'inBack') { e.stopPropagation(); if (inI) { inI--; SND.tick(); introShow(); } }
  else if (a === 'inEnd') { e.stopPropagation(); introEnd(false); }
  else if (a === 'inTour') { e.stopPropagation(); introEnd(true); }
  else if (a === 'tipOk' || a === 'tipsOff') { e.stopPropagation(); const t = el.closest('.scr-tip'); S.tips = S.tips || {}; S.tips[t.dataset.tip] = 1; if (a === 'tipsOff') S.tipsOff = 1; save(); SND.pop();
    t.classList.add('out'); setTimeout(() => t.remove(), 300); if (a === 'tipsOff') toast('בסדר, בלי הסברים. אפשר להחזיר אותם בהגדרות'); }
  else if (a === 'tipsReset') { e.stopPropagation(); S.tips = {}; S.tipsOff = 0; save(); SND.pop(); toast('ההסברים יחזרו בכל מסך'); scrTip(); } }, true);
$('#intro').addEventListener('cancel', e => { e.preventDefault(); introEnd(false); });
$('#intro').addEventListener('keydown', e => { if (e.key === 'ArrowLeft') $('#inNext').click(); else if (e.key === 'ArrowRight') $('#inBack').click(); });
/* =====================================================================
   13. choosing the task for "now" from today's list
   ===================================================================== */
let pickOpen = false;
function renderNowPick() { const box = $('#nowPick'); if (!box) return;
  const all = dayTasks(today()), open = all.filter(x => !x.done && x.kind !== 'event').sort(byTime), cur = all.find(x => x.id === S.current && !x.done);
  if (!open.length) { box.innerHTML = `<p class="note">אין עדיין משימות להיום. <a href="#day">{הוסיפי|הוסף} משימות במסך "היום"</a></p>`; return; }
  const chips = open.filter(x => !cur || x.id !== cur.id).map(x => `<button class="chip pick-chip" data-act="nowSet" data-id="${x.id}">${x.time ? `<bdi>${x.time}</bdi> · ` : ''}${esc(x.t)}${x.est ? ` <span class="note">${x.est} דק'</span>` : ''}</button>`).join('');
  if (cur && !pickOpen) { box.innerHTML = open.length > 1 ? `<button class="btn small ghost" data-act="pickToggle">להחליף משימה ▾</button>` : ''; return; }
  box.innerHTML = `<div class="mini-lbl">${cur ? '{בחרי|בחר} משימה אחרת:' : 'או {בחרי|בחר} בעצמך מהרשימה של היום:'}</div><div class="pick-list">${chips}</div>`; }
function nowSet(id) { const t = taskById(id); if (!t) return; S.current = id; pickOpen = false; save(); SND.pop();
  if ($('#nowTask')) { R.now(); const b = $('#nowTask'); b.classList.remove('land'); void b.offsetWidth; b.classList.add('land'); }
  buddy('proud', '"' + t.t + '" — {בואי|בוא} נתחיל 💪', 'point', true); }
const _rNowPick = R.now; R.now = function () { _rNowPick(); renderNowPick(); };

/* the "today" list: ▶ sends a task straight to "now" */
const _taskLiNow = taskLi; taskLi = function (t) { const h = _taskLiNow(t); if (t.done || t.kind === 'event') return h;
  return h.replace('<button class="btn small ghost" data-act="del"', `<button class="btn small ghost now-go" data-act="nowGo" aria-label="לעשות עכשיו: ${esc(t.t)}" title="לעשות עכשיו">▶</button><button class="btn small ghost" data-act="del"`); };

document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (!el) return; const a = el.dataset.act;
  if (a === 'nowSet') { e.stopPropagation(); nowSet(el.dataset.id); }
  else if (a === 'pickToggle') { e.stopPropagation(); pickOpen = !pickOpen; renderNowPick(); }
  else if (a === 'nowGo') { e.stopPropagation(); const li = el.closest('li[data-id]'); if (!li) return; nowSet(li.dataset.id); if ($('#nowTask')) scrollTo({ top: 0, behavior: 'smooth' }); else location.hash = '#day'; } }, true);

/* =====================================================================
   14. how long a task took + data arriving from another device
   ===================================================================== */
// time on a task = the timer's seconds, or the time it was the "now" task (each stretch up to 4 hours)
const MAXSEG = 4 * 3600 * 1000;
let curSeen = S.current, curAt = (S.current && S.curAt) || Date.now();
function curCheck() { if (S.current === curSeen) return; const prev = curSeen && taskById(curSeen), n = Date.now();
  if (prev && !prev.done && n - curAt < MAXSEG) prev.worked = (prev.worked || 0) + (n - curAt);
  curSeen = S.current; curAt = n; S.curAt = S.current ? n : 0; save(); }
setInterval(curCheck, 1000);
const tookMin = t => t.took || (t.spent >= 60 ? Math.round(t.spent / 60) : 0);
const tookTxt = m => { if (m < 1) return 'פחות מדקה'; if (m < 60) return m + " דק'"; const h = Math.floor(m / 60), r = m % 60;
  return (h === 1 ? 'שעה' : h === 2 ? 'שעתיים' : h + ' שעות') + (r ? ' ו-' + r + " דק'" : ''); };
document.addEventListener('click', e => { const el = e.target.closest('[data-act="toggle"],[data-act="doneNow"]'); if (!el) return;
  const li = el.closest('li[data-id]'), id = li ? li.dataset.id : S.current, isNow = el.dataset.act === 'doneNow'; if (!id) return;
  const n = Date.now(), live = curSeen === id && n - curAt < MAXSEG ? n - curAt : 0;
  setTimeout(() => { const t = taskById(id); if (!t) return;
    if (t.done && !t.took) { const ms = Math.max((t.spent || 0) * 1000, (t.worked || 0) + live);
      if (ms >= 30000) { t.took = Math.max(1, Math.round(ms / 60000)); save(); if (!isNow) render(); }
      if (t.took && isNow) setTimeout(() => buddy('proud', `לקח לך ${tookTxt(t.took)}${+t.est ? ` (חשבת ${t.est} דק')` : ''} ⏱`, 'thumb', true), 2600); }
    else if (!t.done && t.took) { delete t.took; save(); } }, 120); }, true);
const _taskLiTook = taskLi; taskLi = function (t) { const h = _taskLiTook(t), m = t.done && tookMin(t); if (!m) return h;
  return h.replace('<span class="mv">', `<span class="energy took" title="כמה זמן זה לקח">⏱ ${tookTxt(m)}</span><span class="mv">`); };

// the account sent newer data (another device): show it without reloading the page
window.luzReplace = json => { let d; try { d = JSON.parse(json); } catch (e) { return false; }
  S = Object.assign(blank(), d); curSeen = S.current; curAt = (S.current && S.curAt) || Date.now();
  applyLook(); regender(); render(); return true; };

// an image that a filter on the computer replaced with an empty one: hide it instead of showing a white square
const blankImg = i => { if (i.complete && i.naturalWidth) i.classList.toggle('img-blank', i.naturalWidth <= 4 && i.naturalHeight <= 4); };
document.addEventListener('load', e => { if (e.target.tagName === 'IMG') blankImg(e.target); }, true);
setTimeout(() => document.querySelectorAll('img').forEach(blankImg), 2500);
// the small squirrel next to buttons is a background picture: check it the same way
addEventListener('load', () => { const g = isM() ? 'm' : 'f', t = new Image(); t.onload = () => { if (t.naturalWidth <= 4 && t.naturalHeight <= 4) html.classList.add('sqi-blank-' + g); }; t.src = 'img/squirrel/' + g + '/stand-caring.png'; }, { once: true });

/* =====================================================================
   15. the acorn counter at the top + a goal from the shop + an acorn that flies to it
   ===================================================================== */
const hud = document.createElement('button'); hud.className = 'acorn-hud'; hud.id = 'acornHud'; hud.type = 'button';
hud.addEventListener('click', () => { location.hash = '#house'; });
($('.quick') || document.body).appendChild(hud);
let goalIt = () => { const g = S.goal && shopIt(S.goal); return g && !house().own.includes(g.id) ? g : null; };
let hudKey = '';
function hudDraw(force) { const n = S.acorns || 0, g = goalIt(), k = n + '|' + (g ? g.id : '') + '|' + isM();
  if (!force && k === hudKey) return; hudKey = k;
  const left = g ? Math.max(0, g.p - n) : 0, pct = g ? Math.min(100, Math.round(n / g.p * 100)) : 0;
  hud.classList.toggle('ready', !!g && !left); hud.classList.toggle('has-goal', !!g);
  hud.setAttribute('aria-label', G(`${n} בלוטים. ${g ? (left ? `עוד ${left} ל${g.n}` : `אפשר לקנות ${g.n}!`) : '{לחצי|לחץ} לבית של ' + SQNAME()}`));
  hud.title = g ? `היעד: ${g.n}` : G('הבית של ' + SQNAME() + ': כאן קונים בבלוטים');
  hud.innerHTML = `${ACORN}<b class="hud-n">${n}</b>${g ? `<span class="hud-goal"><img src="${shopImg(g)}" alt=""><span class="hud-t">${left ? 'עוד ' + left : 'אפשר לקנות!'}</span><i class="hud-bar"><i style="width:${pct}%"></i></i></span>` : ''}`; }
window.hudDraw = () => hudDraw(true);
setInterval(() => hudDraw(), 800); hudDraw(true);

// the acorn flies from the button that was pressed to the counter
window.acornFly = (from, n, ontime) => { const to = hud.getBoundingClientRect(); n = n || 1;
  for (let i = 0; i < n; i++) setTimeout(() => {
    const a = document.createElement('img'); a.src = 'img/acorn.png'; a.className = 'acorn-fly'; a.alt = '';
    const x0 = from.left + from.width / 2 - 18, y0 = from.top + from.height / 2 - 18, x1 = to.left + 14, y1 = to.top + to.height / 2 - 18;
    a.style.left = x0 + 'px'; a.style.top = y0 + 'px'; document.body.appendChild(a);
    const reduce = html.dataset.motion === 'off' || matchMedia('(prefers-reduced-motion: reduce)').matches;
    const anim = a.animate([{ transform: 'translate(0,0) scale(1) rotate(0)', opacity: 1 },
      { transform: `translate(${(x1 - x0) / 2}px,${Math.min(y0, y1) - y0 - 90}px) scale(1.5) rotate(-25deg)`, opacity: 1, offset: .45 },
      { transform: `translate(${x1 - x0}px,${y1 - y0}px) scale(.7) rotate(10deg)`, opacity: .9 }], { duration: reduce ? 1 : 900, easing: 'cubic-bezier(.5,0,.3,1)' });
    anim.onfinish = () => { a.remove(); hudDraw(true); hud.classList.remove('bump'); void hud.offsetWidth; hud.classList.add('bump'); SND.pop(); }; }, i * 220);
  const g = goalIt(), left = g ? g.p - (S.acorns || 0) : 0;
  setTimeout(() => toast(`+${n} ${n > 1 ? 'בלוטים' : 'בלוט'} למחסן! 🌰`, g ? (left > 0 ? `עוד ${left} ל${g.n}` : G(`יש מספיק ל${g.n}! {לחצי|לחץ} על הבלוטים למעלה`)) : (ontime ? 'וגם בזמן!' : G('אפשר לקנות בהם דברים לבית של ' + SQNAME())), { img: 'img/acorn.png', sq: 'happy-eyes', ms: 3500 }), 950); };

// the shop: "this is my goal"
const _rHouseGoal = R.house; R.house = function () { _rHouseGoal(); const H = house();
  $$('#hsShop .shop-it').forEach(card => { const buy = card.querySelector('[data-act="shopBuy"]'); if (!buy) return; const id = buy.dataset.id, on = S.goal === id;
    card.classList.toggle('goal', on);
    card.insertAdjacentHTML('beforeend', `<button class="btn small ghost goal-b" data-act="goalSet" data-id="${id}" aria-pressed="${on}">${on ? '⭐ היעד שלי' : '☆ לבחור כיעד'}</button>`); });
  hudDraw(true); };
document.addEventListener('click', e => { const el = e.target.closest('[data-act="goalSet"]'); if (!el) return; e.stopPropagation();
  const id = el.dataset.id, it = shopIt(id); S.goal = S.goal === id ? '' : id; save(); R.house(); hudDraw(true);
  if (S.goal) buddy('proud', `יופי! עכשיו כל משימה מקרבת ל${it.n} 🌰`, 'thumb', true); }, true);

/* =====================================================================
   16. the "about" page: opens first on the first visit, and from the settings
   ===================================================================== */
const ABOUT = 'luz-about';
const _welcomeAbout = welcome;
welcome = function () { if (welcomed()) return false;
  if (!localStorage.getItem(ABOUT)) { const d = $('#about'); if (!d.open) { d.showModal(); d.querySelector('.about-body').scrollTop = 0; } return true; }
  return _welcomeAbout(); };
function aboutDone() { const d = $('#about'), first = !localStorage.getItem(ABOUT); localStorage.setItem(ABOUT, '1'); if (d.open) d.close(); if (first && !welcomed()) welcome(); }
$('#about').addEventListener('cancel', e => { e.preventDefault(); aboutDone(); });
document.addEventListener('click', e => { const el = e.target.closest('[data-act="aboutGo"],[data-act="aboutOpen"]'); if (!el) return; e.stopPropagation();
  if (el.dataset.act === 'aboutGo') aboutDone(); else { const d = $('#about'); d.showModal(); d.querySelector('.about-body').scrollTop = 0; } }, true);

/* =====================================================================
   17. "now" and "today" are one screen: the task of now on top, the list below
   ===================================================================== */
let dayDraw = false;
const _rNowOne = R.now, _rDayOne = R.day;
function markCur() { $$('.tasks li[data-id]').forEach(li => li.classList.toggle('cur', li.dataset.id === S.current)); }
function shiftLeft() { const sh = shiftNow(); if (!sh || sh.state !== 'in') return; const e = $(sh.id === 'e' ? '#eHours' : '#mHours');
  if (e && !e.querySelector('.left-n')) e.insertAdjacentHTML('beforeend', ` <span class="left-n">· נשארו <b>${hm(sh.left)}</b></span>`); }
R.day = function () { dayDraw = true;
  try { if ($('#nowTask')) _rNowOne(); _rDayOne(); } finally { dayDraw = false; }
  markCur(); shiftLeft(); };
// old code that asks to redraw "now" redraws the whole screen, so the list stays in step
R.now = function () { if (!dayDraw && $('#dayTasksM')) return R.day(); _rNowOne(); markCur(); };
// a user who kept "now" in the bottom bar gets "today" in its place
if (Array.isArray(S.settings.dock) && S.settings.dock.includes('now')) {
  S.settings.dock = [...new Set(S.settings.dock.map(n => n === 'now' ? 'day' : n))]; save(); applyDock(); }
document.addEventListener('click', e => { const el = e.target.closest('[data-act="helpToggle"]'); if (!el) return; e.stopPropagation();
  const box = $('#helpMore'); if (!box) return; box.hidden = !box.hidden; el.setAttribute('aria-expanded', !box.hidden); el.classList.toggle('on', !box.hidden); SND.pop(); }, true);

// "עוד כלים" over the list of today
document.addEventListener('click', e => { const el = e.target.closest('[data-act="toolsToggle"]'); if (!el) return; e.stopPropagation();
  const box = el.parentElement.querySelector('.tools-more'); if (!box) return; box.hidden = !box.hidden; el.setAttribute('aria-expanded', !box.hidden); el.textContent = box.hidden ? 'עוד כלים ▾' : 'פחות ▴'; SND.pop(); }, true);

/* =====================================================================
   19. a library of common tasks: a click, a time, and it is on the list
   ===================================================================== */
const LIB = [
  ['', 'בית', 'others', [['לשטוף כלים', 15], ['לסדר את המטבח', 20], ['להפעיל כביסה', 10], ['לתלות כביסה', 15], ['לקפל כביסה', 20], ['לטאטא', 15], ['לשטוף רצפה', 25], ['לסדר חדר', 20], ['להוציא זבל', 5], ['להחליף מצעים', 15], ['לנקות שירותים ואמבטיה', 20], ['לסדר ארון', 30]]],
  ['', 'אוכל וקניות', 'others', [['לבשל ארוחת צהריים', 45], ['להכין ארוחת ערב', 40], ['להכין סנדוויצ\'ים', 15], ['לכתוב רשימת קניות', 10], ['לעשות קניות', 60], ['להזמין משלוח מהסופר', 20], ['לסדר את הקניות', 15], ['להכין אוכל למקפיא', 60]]],
  ['', 'ילדים ומשפחה', 'others', [['להכין תיקים', 10], ['לקלח את הילדים', 30], ['להשכיב לישון', 30], ['לעזור בשיעורי בית', 30], ['לאסוף מהגן', 20], ['לחתום על אישורים', 5], ['להתקשר להורים', 15], ['לקנות מתנה', 30]]],
  ['', 'עבודה', 'sell', [['לענות למיילים', 20], ['לענות להודעות', 15], ['להחזיר טלפונים', 15], ['לשלוח הצעת מחיר', 20], ['להוציא חשבוניות', 15], ['לעדכן לקוחות', 15], ['לארוז הזמנות', 30], ['לשלוח משלוחים', 20], ['לגבות תשלומים', 15], ['לסדר את שולחן העבודה', 10], ['לתכנן את השבוע', 15]]],
  ['', 'שבת וחג', 'others', [['רשימת קניות לשבת', 10], ['לבשל לשבת', 120], ['לאפות חלות', 60], ['לנקות לשבת', 60], ['לגהץ בגדי שבת', 30], ['לערוך שולחן', 15], ['להכין פלטה ומיחם', 10]]],
  ['', 'סידורים', 'others', [['לשלם חשבונות', 15], ['לקבוע תור', 10], ['ללכת לדואר', 30], ['לסדר בבנק', 30], ['למלא טפסים', 20], ['לתדלק', 15], ['להחזיר מוצר לחנות', 30]]],
  ['', 'בשבילי', 'me', [['תפילה', 15], ['ארוחת בוקר בישיבה', 15], ['לשתות מים', 2], ['הליכה', 30], ['לנוח 20 דקות', 20], ['לקרוא', 20], ['להתקשר לחברה', 15], ['ספורט', 30], ['מקלחת רגועה', 20]]]
];
let libCat = 0, libDay = 0, libOpen = -1;
const libDlg = document.createElement('dialog'); libDlg.id = 'lib'; libDlg.className = 'about lib'; libDlg.setAttribute('aria-labelledby', 'libT');
libDlg.innerHTML = `<h2 id="libT">מאגר משימות</h2>
  <div class="note lib-sub">{לחצי|לחץ} על משימה ו{בחרי|בחר} מתי. אפשר כמה ברצף.</div>
  <div class="chips lib-days"><span class="mini-lbl">להוסיף ל:</span><button class="chip on" data-libday="0">היום</button><button class="chip" data-libday="1">מחר</button></div>
  <div class="chips lib-cats" id="libCats"></div>
  <div class="about-body lib-list" id="libList"></div>
  <button class="btn fill about-go" data-act="libClose">סיימתי</button>`;
document.body.appendChild(libDlg);
function libCats() { const mine = typeof lRecur === 'function' ? lRecur().slice(0, 14) : [];
  return (mine.length ? [['', 'המשימות שלי', 'me', mine.map(r => [r.t, +r.est || 20, r.cat])]] : []).concat(LIB); }
function libRender() { const C = libCats(); if (libCat >= C.length) libCat = 0; const [, , cat, items] = C[libCat], d = addDays(today(), libDay), have = new Set(dayTasks(d).map(x => normT(x.t)));
  $('#libCats').innerHTML = C.map(([ic, nm], i) => `<button class="chip ${i === libCat ? 'on' : ''}" data-libcat="${i}">${nm}</button>`).join('');
  $$('[data-libday]').forEach(b => b.classList.toggle('on', +b.dataset.libday === libDay));
  $('#libList').innerHTML = items.map(([t, est, c], i) => { const got = have.has(normT(t));
    return `<div class="lib-it ${got ? 'got' : ''} ${i === libOpen ? 'open' : ''}" data-i="${i}"><button class="lib-name" data-act="libPick" aria-expanded="${i === libOpen}">${esc(t)} <span class="note">${est} דק'</span></button>
      ${i === libOpen ? `<div class="lib-when"><button class="btn small soft" data-libw="m">בבוקר</button><button class="btn small soft" data-libw="e">בערב</button><button class="btn small soft" data-libw="b">בלי זמן</button>
        <span class="lib-at"><input type="time" class="line" aria-label="בשעה"><button class="btn small fill" data-libw="t">בשעה</button></span></div>` : ''}</div>`; }).join('');
  }
function libAdd(i, w) { const C = libCats(), [, , cat, items] = C[libCat], [t, est, c] = items[i], d = addDays(today(), libDay), st = S.settings;
  let time = '', shift = w;
  if (w === 't') { time = ($('#libList .lib-at input') || {}).value || ''; if (!time) { $('#libList .lib-at input').focus(); return; } shift = time >= (st.eStart || '16:00') ? 'e' : 'm'; }
  dayTasks(d).push({ id: uid(), t, time, shift, cat: c || cat, energy: '', est: String(est) }); save(); SND.pop();
  libOpen = -1; libRender(); if ($('#dayTasksM')) R.day();
  toast('נוסף ' + (libDay ? 'למחר' : 'להיום'), t + (time ? ' · ' + time : ''), { ms: 2500 }); }
document.addEventListener('click', e => { const el = e.target.closest('[data-act="libOpen"],[data-act="libClose"],[data-act="libPick"],[data-libcat],[data-libday],[data-libw]'); if (!el) return; e.stopPropagation();
  const a = el.dataset.act;
  if (a === 'libOpen') { libOpen = -1; libRender(); libDlg.showModal(); }
  else if (a === 'libClose') libDlg.close();
  else if (a === 'libPick') { const i = +el.closest('.lib-it').dataset.i; libOpen = libOpen === i ? -1 : i; libRender(); const t = $('#libList .lib-it.open'); if (t) t.scrollIntoView({ block: 'nearest' }); }
  else if (el.dataset.libcat != null) { libCat = +el.dataset.libcat; libOpen = -1; libRender(); $('#libList').scrollTop = 0; }
  else if (el.dataset.libday != null) { libDay = +el.dataset.libday; libOpen = -1; libRender(); }
  else if (el.dataset.libw) libAdd(+el.closest('.lib-it').dataset.i, el.dataset.libw); }, true);
// the button next to "add a task"
const _rDayLib = R.day; R.day = function () { _rDayLib(); const q = $('.quick-add'); if (q && !q.querySelector('[data-act="libOpen"]'))
  q.insertAdjacentHTML('beforeend', '<button class="btn soft lib-btn" data-act="libOpen" title="מאגר משימות נפוצות" aria-label="מאגר משימות נפוצות">מאגר</button>'); };

/* =====================================================================
   20. "pour it all out" understands days and fixed habits too:
       "מחר", "ביום שלישי", "20/12" go to that day; "כל יום שני" becomes a routine
   ===================================================================== */
const WD = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'], WDRE = WD.join('|'), WLET = { 'א': 0, 'ב': 1, 'ג': 2, 'ד': 3, 'ה': 4, 'ו': 5 };
function plWhen(s) {
  s = ' ' + s + ' '; let day = null, rec = null, m; const dow = today().getDay();
  // fixed habits
  if ((m = s.match(new RegExp(`(?:בכל|כל|בימי|ימי)\\s+(?:יום\\s+|ימי\\s+)?((?:(?:ו|,\\s*|\\s)?(?:${WDRE})(?=[\\s,.!?ו]|$)\\s*)+)`)))) {
    const days = [...new Set((m[1].match(new RegExp(WDRE, 'g')) || []).map(n => WD.indexOf(n)))].sort();
    if (days.length) { rec = { days }; s = s.replace(m[0], ' '); } }
  if (!rec && (m = s.match(/(?:בכל|כל)\s+(יום\s+חול|יום|בוקר|ערב|לילה)(?=[\s,.!?]|$)/))) {
    rec = { days: /חול/.test(m[1]) ? [0, 1, 2, 3, 4] : null, pref: /ערב|לילה/.test(m[1]) ? 'e' : /בוקר/.test(m[1]) ? 'm' : null }; s = s.replace(m[0], ' '); }
  if (!rec) {
    // a date: 20/12, 20.12.26, ב-20/12
    if ((m = s.match(/(?:ב[-־]?|ביום\s+|ל[-־]?)?(\d{1,2})[./](\d{1,2})(?:[./](\d{2,4}))?(?!\d)/)) && +m[2] >= 1 && +m[2] <= 12 && +m[1] >= 1 && +m[1] <= 31) {
      const t = today(); let y = m[3] ? (+m[3] < 100 ? 2000 + +m[3] : +m[3]) : t.getFullYear(), d = new Date(y, +m[2] - 1, +m[1]);
      if (!m[3] && d < t) d = new Date(y + 1, +m[2] - 1, +m[1]);
      day = d; s = s.replace(m[0], ' '); }
    else if (/מחרתיים/.test(s)) { day = addDays(today(), 2); s = s.replace(/מחרתיים/, ' '); }
    else if (/(^|\s)מחר(?=[\s,.!?]|$)/.test(s)) { day = addDays(today(), 1); s = s.replace(/(^|\s)מחר(?=[\s,.!?]|$)/, ' '); }
    else if ((m = s.match(/בעוד\s+(שבוע|(\d+)\s+ימים|יומיים)/))) { day = addDays(today(), m[2] ? +m[2] : m[1] === 'יומיים' ? 2 : 7); s = s.replace(m[0], ' '); }
    else if ((m = s.match(new RegExp(`(?:ב?יום\\s+|(?:^|\\s)ב)(${WDRE})(?=[\\s,.!?]|$)`))) || (m = s.match(/ב?יום\s+([א-ו])['׳]/))) {
      const w = WD.includes(m[1]) ? WD.indexOf(m[1]) : WLET[m[1]]; const off = (w - dow + 7) % 7;
      if (off) day = addDays(today(), off); s = s.replace(m[0], ' '); }
  }
  return { s, day, rec };
}
const _plParseW = plParse;
plParse = function (txt) {
  const out = []; let carry = null;      // a line like "מחר:" or "ביום שלישי" counts for the lines under it
  (txt || '').replace(/\r/g, '').split(/\n|;|•/).forEach(line => {
    if (!line.trim()) { carry = null; return; }
    let base = null; const hd = line.match(/^\s*(.{2,25}?)\s*:(?!\d)(.*)$/);
    if (hd) { const w = plWhen(hd[1]); if ((w.day || w.rec) && w.s.replace(/[\s\-–—!?]/g, '').length < 2) { base = { day: w.day, rec: w.rec }; line = hd[2]; if (!line.trim()) { carry = base; return; } } }
    const parts = line.split(/,|\.(?!\d)|·/);
    parts.forEach(part => { const w = plWhen(part), b = base || carry;
      if ((w.day || w.rec) && w.s.replace(/[\s:\-–—!?]/g, '').length < 2) { if (parts.length === 1) carry = { day: w.day, rec: w.rec }; else base = { day: w.day, rec: w.rec }; return; }
      const day = w.day || (w.rec ? null : b && b.day), rec = w.rec || (w.day ? null : b && b.rec);
      _plParseW(w.s).forEach(it => { if (day) it.day = key(day); if (rec) { it.rec = rec; if (rec.pref && !it.pref) it.pref = rec.pref; } out.push(it); }); });
  });
  return out;
};
PL.later = [];
const _plStartW = plStart;
plStart = function (text, withOld) { _plStartW(text, withOld);
  PL.later = PL.items.filter(i => i.isNew && (i.day || i.rec)); PL.items = PL.items.filter(i => !PL.later.includes(i)); plRender();
  const n = PL.later.length; if (n) buddy('eureka', `סידרתי את היום, ועוד ${n} ${n === 1 ? 'דבר הולך' : 'דברים הולכים'} לימים אחרים או לשגרה. {תסתכלי|תסתכל} למטה`, 'think', true); };
const dayName = k => { const d = new Date(k + 'T12:00'), off = Math.round((d - today()) / 864e5);
  return (off === 1 ? 'מחר' : off === 2 ? 'מחרתיים' : 'יום ' + WD[d.getDay()]) + ' ' + d.getDate() + '/' + (d.getMonth() + 1); };
const recName = r => !r.days ? (r.pref === 'e' ? 'כל ערב' : r.pref === 'm' ? 'כל בוקר' : 'כל יום') : r.days.length === 5 && r.days.join() === '0,1,2,3,4' ? 'כל יום חול' : 'כל יום ' + r.days.map(d => WD[d]).join(' ו');
const _plRenderW = plRender;
plRender = function () { _plRenderW();
  let box = $('#plLater'); if (!box) { $('#plOver').insertAdjacentHTML('afterend', '<div class="pl-later" id="plLater"></div>'); box = $('#plLater'); }
  const L = PL.later || []; box.hidden = !L.length; if (!L.length) { box.innerHTML = ''; return; }
  const items = L.slice().sort((a, b) => (a.rec ? 1 : 0) - (b.rec ? 1 : 0) || (a.day || '').localeCompare(b.day || '') || (a.fixed || 0) - (b.fixed || 0));
  box.innerHTML = `<h3>לימים אחרים ולשגרה</h3><ul class="pl-list">${items.map(i => `<li class="pl-row pl-lt" data-li="${i.id}"><span class="pl-t">${i.rec ? 'קבוע' : 'יום'}</span>
    <div class="pl-main"><b>${esc(i.t)}</b><span class="pl-enc">${i.rec ? recName(i.rec) + ' · שגרה קבועה' : dayName(i.day) + (i.fixed != null ? ' · ' + tstr(i.fixed) : '')}</span></div>
    <button class="btn small ghost" data-act="plLaterDel" aria-label="הסרת ${esc(i.t)}">✕</button></li>`).join('')}</ul>`; };
document.addEventListener('click', e => { const el = e.target.closest('[data-act="plLaterDel"]'); if (!el) return; e.stopPropagation();
  const id = el.closest('[data-li]').dataset.li; PL.later = PL.later.filter(i => i.id !== id); SND.swish(); plRender(); }, true);
const _plApproveW = plApprove;
plApprove = function () { const L = PL.later || []; let nd = 0, nr = 0;
  L.forEach(i => { if (i.rec) { S.routines.push({ id: uid(), created: key(today()), t: i.t, must: false, shift: i.pref === 'e' ? 'e' : 'm', days: i.rec.days && i.rec.days.length < 7 ? i.rec.days : null }); nr++; return; }
    const time = i.fixed != null ? tstr(i.fixed) : '', sh = time ? (shiftOf(time) || (i.fixed >= 16 * 60 ? 'e' : 'm')) : (i.pref === 'e' ? 'e' : 'm');
    dayTasks(new Date(i.day + 'T12:00')).push({ id: i.id.slice(1), t: i.t, time, shift: sh, cat: i.cat, energy: ENL[i.energy], est: String(i.est) }); nd++; });
  PL.later = [];
  _plApproveW();
  if (nd || nr) setTimeout(() => toast('נשמר גם לימים אחרים', [nd ? `${nd} משימות נכנסו ללוח` : '', nr ? `${nr} שגרות קבועות נוספו` : ''].filter(Boolean).join(' · '), { sq: 'proud', ms: 6000 }), 1400); };

/* =====================================================================
   21. calendar: the month shows the tasks on the phone too, and the week can be seen by hours
   ===================================================================== */
const _monthCal = R.month;
R.month = function () { _monthCal();
  $$('#monthGrid .c[data-k]').forEach(c => { const g = c.querySelector('.g'), d = new Date(c.dataset.k + 'T12:00'); if (g && c.querySelector('.c-items')) g.textContent = d.getDate();
    const m = c.querySelector('.c-items .more'); if (m) m.textContent = '+' + m.textContent.replace(/\D/g, '');
    // on a narrow screen the hour takes the little room there is
    if (innerWidth <= 860) $$('.c-items i:not(.more)', c).forEach(i => { i.title = i.textContent; i.textContent = i.textContent.replace(/^\d{1,2}:\d{2}\s/, ''); }); }); };
const WH = { from: 7, to: 23, px: .8 };
function weekHours() { const grid = $('#weekGrid'); if (!grid) return; let box = $('#weekHours');
  const on = S.settings.weekView === 'hours'; grid.hidden = on;
  $$('[data-wview]').forEach(b => { b.classList.toggle('on', (b.dataset.wview === 'hours') === on); b.setAttribute('aria-pressed', (b.dataset.wview === 'hours') === on); });
  if (!on) { if (box) box.remove(); return; }
  if (!box) { grid.insertAdjacentHTML('afterend', '<div class="wh-wrap" id="weekHours"></div>'); box = $('#weekHours'); }
  const ks = $$('#weekGrid .d[data-k]').map(d => d.dataset.k), tk = key(today());
  const all = ks.map(k => (S.tasks[k] || []).slice()), timed = all.map(l => l.filter(x => toMin(x.time) != null)), loose = all.map(l => l.filter(x => toMin(x.time) == null));
  let from = WH.from, to = WH.to; timed.flat().forEach(x => { const a = toMin(x.time), b = a + (+x.est || 30); from = Math.min(from, Math.floor(a / 60)); to = Math.max(to, Math.ceil(b / 60)); });
  to = Math.min(24, to); const H = 60 * WH.px, hours = [...Array(to - from).keys()].map(i => from + i);
  const col = (k, l) => { const s = l.map(x => ({ x, a: toMin(x.time), b: toMin(x.time) + Math.max(+x.est || 30, 28) })).sort((p, q) => p.a - q.a), lanes = [];
    s.forEach(it => { let i = lanes.findIndex(e => e <= it.a); if (i < 0) { i = lanes.length; lanes.push(0); } lanes[i] = it.b; it.lane = i; });
    // items that overlap share the width
    s.forEach(it => { it.n = Math.max(...s.filter(o => o.a < it.b && o.b > it.a).map(o => o.lane)) + 1; });
    return `<div class="wh-col ${k === tk ? 'today' : ''}" data-act="ddOpen" data-k="${k}" style="height:${(to - from) * H}px">${s.map(it => `<div class="wh-it cat-b-${it.x.cat || 'me'} ${it.x.done ? 'done' : ''} ${it.x.kind === 'event' ? 'ev' : ''}" style="top:${(it.a - from * 60) * WH.px}px;height:${(it.b - it.a) * WH.px - 2}px;inset-inline-start:${it.lane / it.n * 100}%;width:${100 / it.n}%"><b>${it.x.time}</b> ${esc(it.x.t)}</div>`).join('')}</div>`; };
  box.innerHTML = `<div class="wh" style="--days:${ks.length}">
    <div class="wh-hd"></div>${ks.map(k => { const d = new Date(k + 'T12:00'); return `<div class="wh-hd ${k === tk ? 'today' : ''}"><b>${DAYS[d.getDay()]}</b><span>${d.getDate()}/${d.getMonth() + 1}</span></div>`; }).join('')}
    <div class="wh-lbl">בלי שעה</div>${ks.map((k, i) => `<div class="wh-loose" data-act="ddOpen" data-k="${k}">${loose[i].map(x => `<i class="${x.done ? 'done' : ''}"><i class="dot cat-${x.cat || 'me'}"></i>${esc(x.t)}</i>`).join('')}</div>`).join('')}
    <div class="wh-hrs">${hours.map(h => `<div style="height:${H}px">${pad(h)}:00</div>`).join('')}</div>${ks.map((k, i) => col(k, timed[i])).join('')}
  </div>`;
  const now = new Date(), nk = ks.indexOf(tk), m = now.getHours() * 60 + now.getMinutes();
  if (nk >= 0 && m >= from * 60 && m < to * 60) $$('#weekHours .wh-col')[nk].insertAdjacentHTML('beforeend', `<span class="wh-now" style="top:${(m - from * 60) * WH.px}px"></span>`);
  // on a phone the week is wider than the screen: start at today
  const tc = $('#weekHours .wh-hd.today'); if (tc && box.scrollWidth > box.clientWidth) { const r = tc.getBoundingClientRect(), br = box.getBoundingClientRect(); box.scrollLeft += (r.left + r.width / 2) - (br.left + br.width / 2); } }
const _weekCal = R.week;
R.week = function () { _weekCal(); const b = $('#page .hdr .btns');
  if (b && !$('#wView')) b.insertAdjacentHTML('afterbegin', '<span class="chips wview" id="wView"><button class="chip" data-wview="list">רשימה</button><button class="chip" data-wview="hours">לפי שעות</button></span>');
  weekHours(); };
document.addEventListener('click', e => { const el = e.target.closest('[data-wview]'); if (!el) return; e.stopPropagation();
  S.settings.weekView = el.dataset.wview; save(); SND.pop(); weekHours(); }, true);

/* =====================================================================
   22. one coin: acorns. treats you wrote for yourself are bought with them
   ===================================================================== */
const TRP = { day: 10, week: 25, month: 60 }, TRK = ['day', 'week', 'month'];
// the old points still add up quietly, but no longer open a "you earned a treat" every 50
addPoints = function (n) { S.points = (S.points || 0) + n; save(); return false; };
function trFix() { let ch = false; S.treats = S.treats || {}; TRK.forEach(k => { S.treats[k] = S.treats[k] || [];
  S.treats[k].forEach(t => { if (!t.id) { t.id = uid(); ch = true; } if (!t.p) { t.p = TRP[k]; ch = true; } }); }); if (ch) save(); }
const trFind = id => { for (const k of TRK) { const t = (S.treats[k] || []).find(x => x.id === id); if (t) return [t, k]; } return []; };
// a treat can be the goal on the counter at the top
const _goalShop = goalIt;
goalIt = () => { if (S.goal && S.goal.startsWith('tr:')) { const [t] = trFind(S.goal.slice(3)); return t ? { id: S.goal, n: t.t, p: +t.p, img: 'img/cast/gift-calm.png', treat: 1 } : null; } return _goalShop(); };
document.addEventListener('click', e => { if (!e.target.closest('#acornHud') || !(S.goal || '').startsWith('tr:')) return; e.stopPropagation(); location.hash = '#treats'; }, true);
R.treats = function () { trFix(); const n = S.acorns || 0, g = goalIt();
  countUp($('#trAcorns'), n);
  $('#trGoal').innerHTML = g ? `<div class="note">היעד: <b>${esc(g.n)}</b> · ${g.p > n ? 'עוד ' + (g.p - n) + ' ' + ACORN : 'יש מספיק!'}</div><div class="track light"><i style="width:${Math.min(100, Math.round(n / g.p * 100))}%"></i></div>`
    : `<div class="note">{בחרי|בחר} פינוק כיעד, והמונה למעלה יראה כמה נשאר.</div>`;
  $$('[data-treats]').forEach(u => { const k = u.dataset.treats;
    u.innerHTML = S.treats[k].map(t => { const can = n >= t.p, goal = S.goal === 'tr:' + t.id;
      return `<li data-tid="${t.id}" class="${goal ? 'tr-goal-li' : ''}"><span class="txt">${esc(t.t)}</span>
        <button class="btn small ${can ? 'fill' : 'soft'} tr-buy" data-act="trBuy" aria-label="לקנות ${esc(t.t)} ב־${t.p} בלוטים" title="${can ? 'לקנות!' : 'עוד ' + (t.p - n) + ' בלוטים'}">${ACORN} ${t.p}</button>
        <button class="btn small ghost" data-act="trGoal" aria-pressed="${goal}" title="${goal ? 'היעד שלי' : 'לבחור כיעד'}" aria-label="${goal ? 'לבטל יעד' : 'לבחור כיעד'}">${goal ? 'היעד שלי' : 'יעד'}</button>
        <button class="btn small ghost" data-act="trPrice" title="שינוי מחיר" aria-label="שינוי המחיר של ${esc(t.t)}">מחיר</button>
        <button class="btn small ghost" data-act="trDel" aria-label="מחיקת ${esc(t.t)}">✕</button></li>`; }).join('')
      || `<li class="note">עוד אין כאן פינוקים. {כתבי|כתוב} אחד למטה</li>`; });
  const B = (S.bought || []).slice(-6).reverse();
  $('#trLog').innerHTML = B.map(b => `<li>${esc(b.t)} <span class="note">· ${b.p} ${ACORN} · ${fG.format(new Date(b.d + 'T12:00'))}</span></li>`).join('') || `<li class="note">כאן יופיעו הפינוקים {שקנית|שקנית}. מגיע לך!</li>`;
  renderDM(); };
function trAdd(k) { const i = $(`[data-tin="${k}"]`), v = i.value.trim(); if (!v) { i.focus(); return; }
  const p = Math.max(1, Math.min(999, Math.round(+$(`[data-tp="${k}"]`).value || TRP[k])));
  S.treats[k].push({ id: uid(), t: v, p }); save(); i.value = ''; R.treats(); SND.pop(); i.focus(); }
document.addEventListener('keydown', e => { if (e.key !== 'Enter' || !e.target.dataset) return; const k = e.target.dataset.tin || e.target.dataset.tp; if (k && $('#trAcorns')) { e.preventDefault(); e.stopPropagation(); trAdd(k); } }, true);
document.addEventListener('click', e => { const el = e.target.closest('[data-act^="tr"]'); if (!el || !$('#trAcorns')) return; const a = el.dataset.act;
  if (!['trAdd', 'trBuy', 'trGoal', 'trPrice', 'trDel'].includes(a)) return; e.stopPropagation();
  if (a === 'trAdd') return trAdd(el.dataset.k);
  const id = el.closest('[data-tid]').dataset.tid, [t, k] = trFind(id); if (!t) return;
  if (a === 'trBuy') { const n = S.acorns || 0;
    if (n < t.p) { buddy('curious', `עוד ${t.p - n} בלוטים ל"${t.t}". כל משימה מקרבת`, 'think', true); return; }
    S.acorns = n - t.p; S.bought = (S.bought || []).concat({ t: t.t, p: t.p, d: key(today()) }).slice(-50);
    if (S.goal === 'tr:' + id) S.goal = ''; save(); SND.ding(); hudDraw(true); R.treats();
    const r = el.getBoundingClientRect(); burst(r.left + r.width / 2, r.top + r.height / 2, 40);
    setTimeout(() => celebrate('gift', G('"' + t.t + '" — {קנית|קנית} את זה בעבודה קשה. {תיהני|תיהנה}!')), 300); }
  else if (a === 'trGoal') { S.goal = S.goal === 'tr:' + id ? '' : 'tr:' + id; save(); SND.pop(); hudDraw(true); R.treats();
    if (S.goal) buddy('proud', `יופי! עכשיו כל משימה מקרבת ל"${t.t}"`, 'thumb', true); }
  else if (a === 'trPrice') { const li = el.closest('li'), b = li.querySelector('.tr-buy');
    b.outerHTML = `<label class="tr-p tr-edit">${ACORN}<input class="line" type="number" min="1" max="999" value="${t.p}" aria-label="מחיר חדש בבלוטים"></label>`;
    const inp = li.querySelector('.tr-edit input'); inp.focus(); inp.select();
    const done = () => { const v = Math.round(+inp.value); if (v >= 1) { t.p = Math.min(999, v); save(); } R.treats(); };
    inp.addEventListener('change', done); inp.addEventListener('blur', done); inp.addEventListener('keydown', ev => { if (ev.key === 'Enter') { ev.preventDefault(); ev.stopPropagation(); inp.blur(); } }); }
  else if (a === 'trDel') { S.treats[k] = S.treats[k].filter(x => x.id !== id); if (S.goal === 'tr:' + id) S.goal = ''; save(); SND.swish(); hudDraw(true); R.treats(); } }, true);
CEL.gift = ['פינוק!', 'מגיע לך'];

/* =====================================================================
   23. a calmer first visit: the "about" page in short pages, a short form, and no tour of 11 pages
   ===================================================================== */
const abDlg = $('#about'), abBody = abDlg.querySelector('.about-body');
const abGroups = [[]]; [...abBody.children].forEach(n => { if (n.tagName === 'H3') abGroups.push([]); abGroups[abGroups.length - 1].push(n); });
if (abGroups.length > 5) { const last = abGroups.pop(); abGroups[abGroups.length - 1].push(...last); }     // saving + last tip: one page
abBody.innerHTML = ''; abGroups.forEach(g => { const s = document.createElement('section'); s.className = 'ab-s'; g.forEach(n => s.appendChild(n)); abBody.appendChild(s); });
abDlg.querySelector('.about-go').insertAdjacentHTML('beforebegin', '<div class="ab-nav"><button class="btn" data-act="abBack">הקודם</button><div class="in-dots" id="abDots" aria-hidden="true"></div><button class="btn fill" data-act="abNext">הבא</button></div>');
let abI = 0;
function abGo(i) { const S2 = $$('.ab-s', abDlg); abI = Math.max(0, Math.min(S2.length - 1, i)); const last = abI === S2.length - 1;
  S2.forEach((s, j) => s.hidden = j !== abI); abBody.scrollTop = 0;
  $('#abDots').innerHTML = S2.map((_, j) => `<i class="${j === abI ? 'on' : ''}"></i>`).join('');
  abDlg.querySelector('[data-act="abBack"]').style.visibility = abI ? '' : 'hidden';
  abDlg.querySelector('[data-act="abNext"]').hidden = last; abDlg.querySelector('.about-go').hidden = !last;
  abDlg.classList.toggle('ab-first', !abI); }
new MutationObserver(() => { if (abDlg.open) abGo(0); }).observe(abDlg, { attributes: true, attributeFilter: ['open'] });
abGo(0);
document.addEventListener('click', e => { const el = e.target.closest('[data-act="abNext"],[data-act="abBack"]'); if (!el) return; e.stopPropagation(); SND.tick(); abGo(abI + (el.dataset.act === 'abNext' ? 1 : -1)); }, true);
abDlg.addEventListener('keydown', e => { if (e.key === 'ArrowLeft') abGo(abI + 1); else if (e.key === 'ArrowRight') abGo(abI - 1); });
// the welcome form: name and how to speak to you. Shifts and city are there, folded, with a ready answer
(() => { const w = $('#welcome'), sh = $$('.field', w).filter(f => f.querySelector('[data-w="mStart"],[data-w="eStart"],[data-w="city"]')); if (!sh.length) return;
  const det = document.createElement('details'); det.className = 'more-tools wel-more'; det.innerHTML = '<summary>שעות ועיר (אפשר לשנות גם אחר כך בהגדרות)</summary>';
  sh[0].before(det); sh.forEach(f => det.appendChild(f));
  [['mStart', '08:00'], ['mEnd', '13:00'], ['eStart', '16:00'], ['eEnd', '22:00']].forEach(([k, v]) => { const i = $(`[data-w="${k}"]`, w); if (i && !i.value) i.value = v; }); })();
// after the form: no 11-page tour and no "good morning" on the very first day. The screen's own short tip is enough
document.addEventListener('click', e => { if (!e.target.closest('#welcomeGo')) return; S.toured = 1; S.lastOpen = key(today()); }, true);

/* =====================================================================
   24. the bottom bar: four places. היום · תכנון · הבית · עוד
       screens of the same place get a small row of tabs at the top
   ===================================================================== */
const PLACES = [['day', 'היום', ['day']], ['week', 'תכנון', ['week', 'month', 'dreams']], ['house', 'הבית', ['house', 'treats']], ['more', 'עוד', ['more', 'morning', 'review', 'memory', 'settings']]];
const SUBS = { week: 'השבוע', month: 'החודש', dreams: 'חלומות', house: 'הבית של {סקווירי|סקוויר}', treats: 'פינוקים', morning: 'תכנון בוקר', review: 'סקירה', memory: 'זיכרון', settings: 'הגדרות' };
const placeOf = n => (PLACES.find(p => p[2].includes(n)) || PLACES[0]);
const dockA = n => $(`#dock a[href="#${n}"]`);
// "עוד" gets the gear of the settings, and a screen of its own
(() => { const st = dockA('settings'); if (st && !dockA('more')) { const a = st.cloneNode(true); a.setAttribute('href', '#more'); a.dataset.key = ''; a.querySelector('span').textContent = 'עוד'; a.setAttribute('aria-label', 'עוד'); a.title = 'עוד'; $('#dock').appendChild(a); }
  const w = dockA('week'); if (w) { w.querySelector('span').textContent = 'תכנון'; w.setAttribute('aria-label', 'תכנון'); w.title = 'תכנון: שבוע, חודש וחלומות'; }
  const h = dockA('house'); if (h) { h.setAttribute('aria-label', 'הבית'); h.title = 'הבית של ' + SQNAME() + ' ופינוקים'; } })();
const icoOf = n => { const a = dockA(n); return a ? a.querySelector('svg').outerHTML : ''; };
const tMore = document.createElement('template'); tMore.id = 't-more';
tMore.innerHTML = `<div class="hdr"><div><h1 class="split">עוד</h1><div class="date">כל מה שלא צריך כל יום</div></div></div>
  <div class="more-grid">${['morning', 'review', 'memory', 'settings'].map(n => `<a class="card more-it" href="#${n}">${icoOf(n)}<b>${SUBS[n]}</b></a>`).join('')}</div>
  <div class="card more-help"><h3>הסבר על האתר</h3><div class="btns"><button class="btn soft" data-act="aboutOpen">על האתר</button><button class="btn soft" data-act="intro">ההסבר על כל האפשרויות</button><button class="btn soft" data-act="tour">סיור מודרך על המסך</button></div></div>`;
document.body.appendChild(tMore);
R.more = function () {};
applyDock = function () { const keep = PLACES.map(p => p[0]); $$('#dock a').forEach(a => { a.hidden = !keep.includes(a.getAttribute('href').slice(1)); });
  PLACES.forEach(([n]) => { const a = dockA(n); if (a) $('#dock').appendChild(a); }); requestAnimationFrame(movePill); };
applyDock();
const dc = $('.dock-card'); if (dc) dc.remove();
function placeMark() { let name = (location.hash || '#day').slice(1); if (name === 'now') name = 'day';
  const [pl, , kids] = placeOf(name);
  $$('#dock a').forEach(a => { const on = a.getAttribute('href') === '#' + pl; a.classList.toggle('on', on); on ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'); });
  movePill();
  const hdr = $('#page .hdr'); if (!hdr || $('#page .subnav') || kids.length < 2 || name === 'more') return;
  const tabs = kids.filter(k => k !== 'more');
  hdr.insertAdjacentHTML('beforebegin', `<nav class="chips subnav" aria-label="${placeOf(name)[1]}">${pl === 'more' ? `<a class="chip" href="#more">עוד</a>` : ''}${tabs.map(k => `<a class="chip ${k === name ? 'on' : ''}" href="#${k}" ${k === name ? 'aria-current="page"' : ''}>${SUBS[k]}</a>`).join('')}</nav>`); }
const _renderPlace = render;
render = function () { _renderPlace(); placeMark(); };
placeMark();

// every minute: refresh the time left on the "now" screen, but never while typing or while a window is open
const midAction = () => !!$('dialog[open], #page details[open], .tour.show, .focus.show') || !!(document.activeElement && document.activeElement.matches('input, textarea, select, [contenteditable]'));
applyLook(); setInterval(() => { applyLook(); if ($('#nowTask') && !midAction()) R.day(); }, 60 * 1000);
idle(); render();
if (document.fonts) document.fonts.ready.then(movePill);
if (!welcome() && !greeted) setTimeout(() => buddy('caring', (S.settings.name ? 'היי ' + S.settings.name + '! ' : '') + rnd(SAY.hi), 'wave'), 900);
})();
