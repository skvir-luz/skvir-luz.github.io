/* Sign in (Google or email + password) and keep the data in the account.
   Optional: without signing in the site works as before, saved only on this device.
   The data of a signed-in user lives in Firestore at users/<uid> = { data: '<the whole S as JSON>', updated: <ms> }. */
const CFG = window.SKVIR_FIREBASE;
const KEY = 'luz-v1', OWNER = 'luz-owner';
const V = '10.12.2';
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const local = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { return null; } };
const meaningful = d => !!d && (Object.values(d.tasks || {}).some(l => l && l.length) || (d.wins || []).length > 0 || (d.acorns || 0) > 0 || (d.dump || []).length > 0);
const when = ms => { if (!ms) return ''; const m = Math.round((Date.now() - ms) / 60000); return m < 1 ? 'עכשיו' : m < 60 ? `לפני ${m} דק'` : m < 1440 ? `לפני ${Math.round(m / 60)} שע'` : new Date(ms).toLocaleDateString('he-IL'); };
const HEB = { 'auth/invalid-email': 'המייל לא נראה תקין', 'auth/missing-password': 'חסרה סיסמה', 'auth/weak-password': 'הסיסמה קצרה מדי (לפחות 6 תווים)',
  'auth/email-already-in-use': 'כבר יש חשבון עם המייל הזה. {נסי|נסה} "כניסה"', 'auth/invalid-credential': 'המייל או הסיסמה לא נכונים', 'auth/wrong-password': 'הסיסמה לא נכונה',
  'auth/user-not-found': 'אין חשבון עם המייל הזה. {נסי|נסה} "הרשמה"', 'auth/too-many-requests': 'יותר מדי ניסיונות. {נסי|נסה} שוב בעוד כמה דקות',
  'auth/network-request-failed': 'אין חיבור לאינטרנט, או שסינון האינטרנט חוסם את הכניסה', 'auth/popup-closed-by-user': 'החלון של Google נסגר לפני הכניסה. {נסי|נסה} שוב',
  'auth/cancelled-popup-request': 'החלון של Google נסגר לפני הכניסה. {נסי|נסה} שוב', 'auth/unauthorized-domain': 'הכתובת הזו עוד לא מאושרת ב-Firebase',
  'auth/web-storage-unsupported': 'הדפדפן חוסם שמירת נתונים (אולי גלישה בסתר). {נסי|נסה} בחלון רגיל', 'auth/operation-not-allowed': 'סוג הכניסה הזה לא פעיל כרגע',
  'auth/user-disabled': 'החשבון הזה הושבת', 'auth/internal-error': 'משהו השתבש בחיבור ל-Google. {נסי|נסה} שוב, או {היכנסי|היכנס} עם מייל וסיסמה' };
const errText = e => HEB[e && e.code] || 'משהו השתבש. {נסי|נסה} שוב' + (e && e.code ? ` (${e.code.replace('auth/', '')})` : '');
// Google does not allow signing in from inside other apps (Facebook, Instagram and the like)
const inApp = /FBAN|FBAV|Instagram|Line\/|Snapchat|TikTok|; wv\)/i.test(navigator.userAgent);

let A = null, user = null, lastSync = 0, state = 'off', msg = '', pushT = 0, busy = false;

// drawing the box again keeps what was already typed (and where the cursor was)
function render() { document.querySelectorAll('#accBox, #gateAcc').forEach(b => {
    const m = b.querySelector('.acc-mail'), p = b.querySelector('.acc-pass'), mv = m ? m.value : '', pv = p ? p.value : '', fo = document.activeElement, fm = fo === m, fp = fo === p;
    b.dataset.r = 1; b.innerHTML = view();
    const m2 = b.querySelector('.acc-mail'), p2 = b.querySelector('.acc-pass');
    if (m2) { m2.value = mv; if (fm) m2.focus(); } if (p2) { p2.value = pv; if (fp) p2.focus(); } });
  const w = $('#welAcc'); if (w) w.innerHTML = user ? `✓ {מחוברת|מחובר} לחשבון <bdi>${esc(user.email || user.displayName || '')}</bdi>. הלו"ז יישמר בו אוטומטית.` : ''; }
function view() {
  if (!CFG) return '<p class="note">הכניסה לחשבון עוד לא מחוברת באתר הזה.</p>';
  if (state === 'loading') return '<p class="note">רגע, בודקים...</p>';
  if (user) { return `<div class="acc-me">${user.photoURL ? `<img src="${esc(user.photoURL)}" alt="" referrerpolicy="no-referrer">` : '<span class="acc-av">👤</span>'}
      <div><b>${esc(user.displayName || user.email)}</b><span class="note">${esc(user.email || '')}</span></div></div>
      <p class="acc-st">${state === 'err' ? '⚠️ ' + esc(msg) : busy ? '⏳ שומר...' : `☁️ הכל שמור בחשבון ${lastSync ? '· ' + when(lastSync) : ''}`}</p>
      <p class="note">{את יכולה|אתה יכול} להיכנס מכל מחשב או טלפון ולראות את אותו לו"ז.</p>
      <button class="btn small ghost" data-acc="out">יציאה מהחשבון</button>`; }
  return `<p class="note acc-intro">אפשר להשתמש בלי להיכנס, ואז הכל נשמר רק במכשיר הזה. עם חשבון: גיבוי אוטומטי, ואותו לו"ז במחשב ובטלפון.</p>
    ${inApp ? '<p class="acc-msg">האתר נפתח בתוך אפליקציה, ושם Google לא מאפשרת להיכנס. {פתחי|פתח} את הקישור בכרום או בספארי, או {היכנסי|היכנס} עם מייל וסיסמה.</p>' : ''}
    <button class="btn fill acc-g" data-acc="google"><svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z"/><path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z"/><path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-7.9l-6.5 5C9.5 39.6 16.2 44 24 44z"/><path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z"/></svg>כניסה עם Google</button>
    <div class="acc-or"><span>או עם מייל</span></div>
    <form class="acc-form" data-acc-form>
      <input type="email" class="line acc-mail" placeholder="מייל" autocomplete="email" dir="ltr" required>
      <input type="password" class="line acc-pass" placeholder="סיסמה (לפחות 6 תווים)" autocomplete="current-password" dir="ltr" required>
      <div class="btns"><button class="btn soft" type="submit" data-acc="in">כניסה</button><button class="btn ghost" type="button" data-acc="up">הרשמה</button><button class="btn ghost small" type="button" data-acc="reset">שכחתי סיסמה</button></div>
    </form>${msg ? `<p class="acc-msg">${esc(msg)}</p>` : ''}`; }

function say(t) { msg = t; render(); }
// signed in from the first-visit window: close it and go on to getting to know each other
function gateDone() { const g = $('#gate'); if (user && g && g.open && window.luzGateDone) window.luzGateDone(); }

/* the dialog when both this device and the account already have data */
function choose(remote) { return new Promise(res => {
  const d = document.createElement('div'); d.className = 'acc-dlg';
  d.innerHTML = `<div class="card"><h3>יש נתונים בשני מקומות</h3><p>בחשבון יש לו"ז ששמרת ${when(remote.updated)}, וגם במכשיר הזה יש נתונים. מה לשמור?</p>
    <div class="btns"><button class="btn fill" data-k="remote">את מה שבחשבון</button><button class="btn soft" data-k="local">את מה שבמכשיר הזה</button></div>
    <p class="note">מה שלא {תבחרי|תבחר} יימחק.</p></div>`;
  d.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; d.remove(); res(b.dataset.k); });
  document.body.appendChild(d); }); }

/* ---------- sync ----------
   BASE = the account's "updated" stamp that this device last had in hand; SUM = a fingerprint of the content at that moment.
   - the account changed since BASE  → somebody else (another device) saved: take theirs.
   - the content here differs from SUM → there is something new here: send it.
   Saving only checks the account first (in one transaction), so an old device can never write over newer data.
   While the site is open, changes from another device arrive live, without reloading the page. */
const BASE = 'luz-base', SUM = 'luz-sum';
const base = () => +localStorage.getItem(BASE) || 0;
const body = d => { if (!d) return ''; const c = Object.assign({}, d); delete c.updated; return JSON.stringify(c); };
const hash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) | 0; return String(h) + ':' + s.length; };
const dirty = () => { const d = local(); return !!d && hash(body(d)) !== localStorage.getItem(SUM); };
function mark(updated, dataStr) { localStorage.setItem(BASE, String(updated || 0)); try { localStorage.setItem(SUM, hash(body(JSON.parse(dataStr)))); } catch (e) {} }
let synced = false, inflight = 0, waiting = null, unsub = null;

async function pull() { const s = await A.getDoc(A.doc(A.db, 'users', user.uid)); return s.exists() ? s.data() : null; }
async function push() { if (!user || !synced || !A) return; const d = local(); if (!d) return;
  if (!dirty()) { state = 'ok'; render(); return; }
  busy = true; render(); const data = JSON.stringify(d); let newer = null, up = 0;
  try { const ref = A.doc(A.db, 'users', user.uid);
    await A.runTransaction(A.db, async tx => { const s = await tx.get(ref), r = s.exists() ? s.data() : null; newer = null;
      if (r && (r.updated || 0) > base()) { newer = r; return; }
      up = Math.max(Date.now(), base() + 1); inflight = up; tx.set(ref, { data, updated: up }); });
    if (newer) { busy = false; take(newer); return; }
    mark(up, data); lastSync = Date.now(); state = 'ok'; msg = ''; }
  catch (e) { state = 'err'; msg = 'לא הצלחתי לשמור בחשבון. אנסה שוב בעוד רגע'; clearTimeout(pushT); pushT = setTimeout(push, 20000); }
  busy = false; render(); }
/* merging two copies (this device + the account), so that nothing done on either one is lost:
   tasks of every day are joined by id, and a task marked done on one of them stays done;
   successes, things bought for the house and the higher number of acorns and points are kept. Everything else comes from the newer copy. */
function merge(a, b) { const n = (a.updated || 0) >= (b.updated || 0) ? a : b, m = n === a ? b : a, o = JSON.parse(JSON.stringify(n));
  o.tasks = o.tasks || {};
  Object.keys(m.tasks || {}).forEach(d => { const L = o.tasks[d] = o.tasks[d] || [], by = {}; L.forEach(x => { by[x.id] = x; });
    (m.tasks[d] || []).forEach(y => { const x = by[y.id]; if (!x) { L.push(JSON.parse(JSON.stringify(y))); return; }
      if (y.done && !x.done) ['done', 'doneAt', 'took', 'acorns'].forEach(k => { if (y[k] !== undefined) x[k] = y[k]; });
      if ((y.spent || 0) > (x.spent || 0)) x.spent = y.spent; if ((y.worked || 0) > (x.worked || 0)) x.worked = y.worked;
      if (y.steps && !x.steps) x.steps = y.steps; }); });
  const seen = new Set((o.wins || []).map(w => w.t + '|' + w.d)); o.wins = (o.wins || []).concat((m.wins || []).filter(w => !seen.has(w.t + '|' + w.d)));
  o.acorns = Math.max(a.acorns || 0, b.acorns || 0); o.points = Math.max(a.points || 0, b.points || 0);
  if (m.house && m.house.own) { o.house = o.house || {}; o.house.own = Array.from(new Set((o.house.own || []).concat(m.house.own))); }
  return o; }
// put the account's data on screen. If this device has something the account doesn't, the two are merged first.
// In the middle of something: wait until it is done
function take(r) { if (busyNow()) { waiting = r; return; } waiting = null;
  const mine = local(); let data = r.data, again = false;
  if (mine && dirty()) { try { data = JSON.stringify(merge(mine, JSON.parse(r.data))); again = body(JSON.parse(data)) !== body(JSON.parse(r.data)); } catch (e) { data = r.data; } }
  localStorage.setItem(KEY, data); localStorage.setItem(OWNER, user.uid); mark(r.updated, r.data); lastSync = Date.now(); state = 'ok';
  if (window.luzReplace && window.luzReplace(data)) render(); else location.reload();
  if (again) { clearTimeout(pushT); pushT = setTimeout(push, 800); } }
setInterval(() => { if (waiting && !busyNow()) take(waiting); }, 1500);
function apply(remote) { localStorage.setItem(KEY, remote.data); localStorage.setItem(OWNER, user.uid); mark(remote.updated, remote.data); location.reload(); }
// live: another device saved
function listen() { if (unsub || !A.onSnapshot) return;
  unsub = A.onSnapshot(A.doc(A.db, 'users', user.uid), s => { if (!s.exists() || s.metadata.hasPendingWrites) return; const r = s.data();
    if ((r.updated || 0) > base() && r.updated !== inflight) take(r); }, () => {}); }

// after signing in: decide whose data stays
async function settle() { state = 'loading'; render();
  let remote; try { remote = await pull(); } catch (e) { state = 'err'; msg = 'אין חיבור לחשבון כרגע. הנתונים נשמרים במכשיר'; render(); return; }
  const mine = local(), owner = localStorage.getItem(OWNER);
  if (owner && owner !== user.uid) { if (remote) return apply(remote); localStorage.removeItem(KEY); localStorage.setItem(OWNER, user.uid); return location.reload(); }
  if (!remote) { localStorage.setItem(OWNER, user.uid); state = 'ok'; if (mine) await pushNow(); else { localStorage.setItem(BASE, '0'); synced = true; listen(); render(); } return; }
  if (owner === user.uid) { const r = remote.updated || 0;
    // a device from before this sync method, or the account changed on another device: merge both
    if (!localStorage.getItem(BASE) || r > base()) { if (!localStorage.getItem(BASE)) localStorage.removeItem(SUM);
      synced = true; listen(); take(remote); render(); return; }
    synced = true; listen(); state = 'ok'; lastSync = Date.now(); if (dirty()) await push(); else render(); return; }
  // first sign-in on this device
  if (!meaningful(mine)) return apply(remote);
  const k = await choose(remote); if (k === 'remote') return apply(remote);
  localStorage.setItem(OWNER, user.uid); await pushNow(); }
// send this device's data now (forced: the account has nothing newer that should stay)
async function pushNow() { localStorage.setItem(OWNER, user.uid); localStorage.removeItem(SUM);
  try { const s = await A.getDoc(A.doc(A.db, 'users', user.uid)); localStorage.setItem(BASE, String(s.exists() ? s.data().updated || 0 : 0)); } catch (e) {}
  synced = true; listen(); await push(); }

// the app calls this after every save
window.luzSaved = () => { if (!user || !synced || localStorage.getItem(OWNER) !== user.uid) return; clearTimeout(pushT); pushT = setTimeout(push, 1200); };
// leaving the page or switching apps: save right away, don't wait
const flush = () => { if (user && synced && dirty()) { clearTimeout(pushT); push(); } };
addEventListener('pagehide', flush);

// in the middle of something (an open window, or typing): never reload the page then
const busyNow = () => !!document.querySelector('dialog[open], .tour.show, .focus.show, .acc-dlg') || !!(document.activeElement && document.activeElement.matches('input, textarea, select, [contenteditable]'));
// a button pressed before the sign-in code finished loading waits for it, instead of doing nothing
async function whenReady() { if (A) return true; if (!CFG) return false; say('רגע, החיבור נטען...'); await ready;
  if (!A) { say('אין חיבור לחשבון כרגע. {בדקי|בדוק} את האינטרנט ו{נסי|נסה} שוב'); return false; } msg = ''; render(); return true; }
async function start() {
  if (!CFG) { render(); return; }
  const [app, auth, fs] = await Promise.all([import(`https://www.gstatic.com/firebasejs/${V}/firebase-app.js`), import(`https://www.gstatic.com/firebasejs/${V}/firebase-auth.js`), import(`https://www.gstatic.com/firebasejs/${V}/firebase-firestore.js`)]);
  const fa = app.initializeApp(CFG), au = auth.getAuth(fa); au.languageCode = 'he';
  A = { au, auth, db: fs.getFirestore(fa), doc: fs.doc, getDoc: fs.getDoc, setDoc: fs.setDoc, increment: fs.increment, getDocs: fs.getDocs, collection: fs.collection, runTransaction: fs.runTransaction, onSnapshot: fs.onSnapshot };
  countVisit();
  auth.getRedirectResult(au).catch(e => say(errText(e)));
  auth.onAuthStateChanged(au, u => { user = u; msg = ''; markMe(); statsAt = 0; renderStats(); if (u) settle().finally(gateDone); else { state = 'off'; render(); } });
  // coming back to the tab: take newer data from another device
  document.addEventListener('visibilitychange', async () => { if (!user || !synced || localStorage.getItem(OWNER) !== user.uid) return;
    if (document.hidden) return flush();
    try { const r = await pull(); if (r && (r.updated || 0) > base()) take(r); else if (dirty()) push(); } catch (e) {} });
}

document.addEventListener('click', async e => { const b = e.target.closest('[data-acc]'); if (!b) return; const k = b.dataset.acc; if (k === 'in') return; e.preventDefault();
  if (!(await whenReady())) return;
  const box = b.closest('#accBox, #gateAcc') || document, mail = (box.querySelector('.acc-mail') || {}).value?.trim(), pass = (box.querySelector('.acc-pass') || {}).value;
  try {
    if (k === 'google') { const p = new A.auth.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' });
      try { await A.auth.signInWithPopup(A.au, p); } catch (er) { if (er.code === 'auth/popup-blocked' || er.code === 'auth/operation-not-supported-in-this-environment') await A.auth.signInWithRedirect(A.au, p); else throw er; } }
    else if (k === 'up') { if (!mail || !pass) return say('{כתבי|כתוב} מייל וסיסמה, ואז "הרשמה"'); await A.auth.createUserWithEmailAndPassword(A.au, mail, pass); }
    else if (k === 'reset') { if (!mail) return say('{כתבי|כתוב} את המייל שלך למעלה, ואז "שכחתי סיסמה"'); await A.auth.sendPasswordResetEmail(A.au, mail); say('שלחתי מייל עם קישור לסיסמה חדשה 📩'); }
    else if (k === 'out') { clearTimeout(pushT); await push(); if (unsub) unsub(); synced = false; await A.auth.signOut(A.au); localStorage.removeItem(KEY); localStorage.removeItem(OWNER); localStorage.removeItem(BASE); localStorage.removeItem(SUM); localStorage.removeItem('luz-gate'); location.reload(); }
  } catch (er) { say(errText(er)); } });
document.addEventListener('submit', async e => { if (!e.target.matches('[data-acc-form]')) return; e.preventDefault();
  if (!(await whenReady())) return;
  const f = e.target; try { await A.auth.signInWithEmailAndPassword(A.au, f.querySelector('.acc-mail').value.trim(), f.querySelector('.acc-pass').value); } catch (er) { say(errText(er)); } });
/* ---------- an anonymous visit counter: no cookies and nothing that identifies anyone, only numbers per day ----------
   stats/<yyyy-mm-dd> = { visits, visitors, devices } and stats/all = the same since the start. Anyone can only add 1; only the site owner can read. */
const ADMIN = 'h24Q7aYGkGQ9auA5diRXWj4nlP62';
const dayKey = (d = new Date()) => d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
function countVisit() { try {
  if (location.hostname !== 'skvir-luz.github.io' || localStorage.getItem(OWNER) === ADMIN || localStorage.getItem('luz-me') || sessionStorage.getItem('luz-visit')) return;
  sessionStorage.setItem('luz-visit', '1');
  const d = dayKey(), first = !localStorage.getItem('luz-dev'), newDay = localStorage.getItem('luz-day') !== d;
  localStorage.setItem('luz-dev', '1'); localStorage.setItem('luz-day', d);
  const inc = { visits: A.increment(1) }; if (newDay) inc.visitors = A.increment(1); if (first) inc.devices = A.increment(1);
  A.setDoc(A.doc(A.db, 'stats', d), inc, { merge: true }).catch(() => {}); A.setDoc(A.doc(A.db, 'stats', 'all'), inc, { merge: true }).catch(() => {});
} catch (e) {} }
// the site owner's own devices are not counted
function markMe() { if (user && user.uid === ADMIN) localStorage.setItem('luz-me', '1'); }

let statsAt = 0;
async function renderStats() { const card = $('#statsCard'), box = $('#statsBox'); if (!card || !box) return;
  const me = user && user.uid === ADMIN; card.classList.toggle('hidden', !me); box.dataset.r = 1; if (!me || !A) return;
  if (Date.now() - statsAt < 3000) return; statsAt = Date.now(); box.innerHTML = '<p class="note">רגע, סופרת...</p>';
  try { const all = {}; (await A.getDocs(A.collection(A.db, 'stats'))).forEach(s => all[s.id] = s.data());
    const sum = (n, f) => { let t = 0; for (let i = 0; i < n; i++) { const x = all[dayKey(new Date(Date.now() - i * 864e5))]; t += (x && x[f]) || 0; } return t; };
    const tot = all.all || {}, row = (l, n) => `<tr><td>${l}</td><td><b>${sum(n, 'visits')}</b></td><td><b>${sum(n, 'visitors')}</b></td></tr>`;
    box.innerHTML = `<table class="stats-t"><tr><th></th><th>כניסות</th><th>מבקרות שונות</th></tr>${row('היום', 1)}${row('7 ימים', 7)}${row('30 יום', 30)}
      <tr><td>מההתחלה</td><td><b>${tot.visits || 0}</b></td><td><b>${tot.devices || 0}</b></td></tr></table>
      <p class="note">נספרות רק כניסות לאתר החי, בלי שלך. "מבקרות שונות" = מכשירים שונים (בטלפון ובמחשב של אותה אחת נספרות פעמיים). בלי עוגיות ובלי פרטים מזהים.</p>
      <button class="btn small ghost" data-stats="1">רענון</button>`; }
  catch (e) { box.innerHTML = '<p class="note">לא הצלחתי לקרוא את המספרים כרגע.</p>'; } }
document.addEventListener('click', e => { if (e.target.closest('[data-stats]')) { statsAt = 0; renderStats(); } });

// the settings page is drawn again on every visit
new MutationObserver(() => { const b = $('#accBox'), g = $('#gateAcc'), s = $('#statsBox'); if ((b && !b.dataset.r) || (g && !g.dataset.r)) render(); if (s && !s.dataset.r) renderStats(); }).observe(document.body, { childList: true, subtree: true });

const ready = start().catch(() => { state = 'err'; msg = 'אין חיבור לחשבון כרגע. הנתונים נשמרים במכשיר'; render(); });
