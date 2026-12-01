// Login (Google or a magic link sent by email), player stats and the public ranking, on Firebase.
import { t, applyI18n } from './i18n.js';
import { firebaseConfig } from './firebase-config.js';
import { loadLibrary } from './library.js';

const SDK = 'https://www.gstatic.com/firebasejs/11.10.0';
const EMAIL_KEY = 'jotahscript.loginEmail';
const BOARDS = { streak: 'bestStreak', songs: 'songsCompleted' };
const DAY = 86400000;
const $ = (id) => document.getElementById(id);

let fb = null;       // { auth, db, ...sdk functions } once loaded
let user = null;     // Firebase user
let profile = null;  // users/{uid} document data
let board = 'streak';

const ready = firebaseConfig ? load().catch((err) => { console.warn('Firebase did not load', err); return null; }) : Promise.resolve(null);

async function load() {
  const [app, authSdk, store] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore-lite.js`)
  ]);
  const firebase = app.initializeApp(firebaseConfig);
  fb = { ...authSdk, ...store, auth: authSdk.getAuth(firebase), db: store.getFirestore(firebase) };
  fb.auth.useDeviceLanguage();
  authSdk.onAuthStateChanged(fb.auth, onUser);
  finishEmailLink();
  return fb;
}

// ---------- Login ----------

function displayName(u) {
  return (u.displayName || (u.email || '').split('@')[0] || 'Player').slice(0, 40);
}

async function onUser(u) {
  user = u;
  profile = null;
  renderAccountButton();
  if (!u) return;
  try {
    const ref = fb.doc(fb.db, 'users', u.uid);
    const snap = await fb.getDoc(ref);
    const name = displayName(u);
    const photo = (u.photoURL || '').slice(0, 500);
    if (!snap.exists()) {
      profile = { name, photo, streak: 0, bestStreak: 0, lastDay: 0, songsCompleted: 0, bestScore: 0, bestSong: '' };
      await fb.setDoc(ref, { ...profile, updatedAt: fb.serverTimestamp() });
    } else {
      profile = snap.data();
      if (profile.name !== name || profile.photo !== photo) {
        await fb.updateDoc(ref, { name, photo });
        Object.assign(profile, { name, photo });
      }
    }
  } catch (err) {
    console.warn('Could not load the player profile', err);
  }
  renderAccountButton();
}

function renderAccountButton() {
  const btn = $('account-btn');
  if (!user) {
    btn.classList.remove('signed-in');
    btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span>${t('login.label')}</span>`;
    btn.title = t('login.label');
    return;
  }
  const name = profile?.name || displayName(user);
  const photo = user.photoURL;
  btn.classList.add('signed-in');
  btn.innerHTML = `${photo ? `<img src="${escapeHtml(photo)}" alt="" referrerpolicy="no-referrer">` : `<span class="avatar-letter">${escapeHtml(name[0].toUpperCase())}</span>`}<span>${escapeHtml(name)}</span>`;
  btn.title = name;
}

function openAccount() {
  if (!firebaseConfig) { showLogin(t('login.notReady'), true); return; }
  if (user) showProfile();
  else showLogin();
}

function showLogin(message = '', error = false) {
  const dlg = $('login-dialog');
  $('login-form').classList.toggle('hidden', !firebaseConfig);
  $('login-google').classList.toggle('hidden', !firebaseConfig);
  $('login-or').classList.toggle('hidden', !firebaseConfig);
  $('profile-view').classList.add('hidden');
  $('login-view').classList.remove('hidden');
  setLoginMsg(message, error);
  if (!dlg.open) dlg.showModal();
}

function showProfile() {
  $('login-view').classList.add('hidden');
  $('profile-view').classList.remove('hidden');
  const p = profile || {};
  const name = p.name || displayName(user);
  $('profile-avatar').innerHTML = user.photoURL ? `<img src="${escapeHtml(user.photoURL)}" alt="" referrerpolicy="no-referrer">` : escapeHtml(name[0].toUpperCase());
  $('profile-name').textContent = name;
  $('profile-email').textContent = user.email || '';
  $('profile-streak').textContent = currentStreak(p);
  $('profile-best-streak').textContent = p.bestStreak || 0;
  $('profile-songs').textContent = p.songsCompleted || 0;
  $('profile-score').textContent = p.bestScore || 0;
  if (!$('login-dialog').open) $('login-dialog').showModal();
}

function setLoginMsg(text, error = false) {
  const el = $('login-msg');
  el.textContent = text;
  el.classList.toggle('error', error);
  el.classList.toggle('hidden', !text);
}

async function loginWithGoogle() {
  const sdk = await ready;
  if (!sdk) return;
  try {
    await sdk.signInWithPopup(sdk.auth, new sdk.GoogleAuthProvider());
    $('login-dialog').close();
  } catch (err) {
    if (err.code !== 'auth/popup-closed-by-user' && err.code !== 'auth/cancelled-popup-request') setLoginMsg(t('login.error'), true);
    console.warn(err);
  }
}

async function sendEmailLink(e) {
  e.preventDefault();
  const sdk = await ready;
  const email = $('login-email').value.trim();
  if (!sdk || !email) return;
  const pending = $('login-form').dataset.confirm === '1';
  try {
    if (pending) {
      await sdk.signInWithEmailLink(sdk.auth, email, location.href);
      cleanEmailLinkUrl();
      $('login-form').dataset.confirm = '';
      $('login-dialog').close();
      return;
    }
    await sdk.sendSignInLinkToEmail(sdk.auth, email, { url: location.origin + location.pathname, handleCodeInApp: true });
    try { localStorage.setItem(EMAIL_KEY, email); } catch {}
    setLoginMsg(t('login.sent', { email }));
  } catch (err) {
    setLoginMsg(t('login.error'), true);
    console.warn(err);
  }
}

// Coming back from the email link: finish the login with the address saved when the link was sent.
async function finishEmailLink() {
  if (!fb.isSignInWithEmailLink(fb.auth, location.href)) return;
  let email = '';
  try { email = localStorage.getItem(EMAIL_KEY) || ''; } catch {}
  if (!email) {
    $('login-form').dataset.confirm = '1';
    showLogin(t('login.confirm'));
    return;
  }
  try {
    await fb.signInWithEmailLink(fb.auth, email, location.href);
    try { localStorage.removeItem(EMAIL_KEY); } catch {}
  } catch (err) {
    showLogin(t('login.error'), true);
    console.warn(err);
  }
  cleanEmailLinkUrl();
}

function cleanEmailLinkUrl() {
  history.replaceState(null, '', location.pathname + location.hash);
}

async function logout() {
  const sdk = await ready;
  if (sdk) await sdk.signOut(sdk.auth);
  $('login-dialog').close();
}

// ---------- Stats ----------

// Local calendar day as a number (days since 1970-01-01 in the player's time zone).
function localDay(date = new Date()) {
  return Math.floor((date.getTime() - date.getTimezoneOffset() * 60000) / 86400000);
}

// A streak only counts while it is alive: today or yesterday was the last day played.
function currentStreak(p) {
  return p.lastDay >= localDay() - 1 ? (p.streak || 0) : 0;
}

/**
 * Score of a finished song, from 0 to 1000:
 *   accuracy  = green letters / letters in the song
 *   timeIndex = how long the lyrics last / how long it took to type them (max 1)
 *   score     = 1000 × accuracy × timeIndex
 */
export function songScore({ correctLetters, totalLetters, lyricsSeconds, elapsedSeconds }) {
  const accuracy = totalLetters ? correctLetters / totalLetters : 0;
  const timeIndex = elapsedSeconds > 0 ? Math.min(1, (lyricsSeconds + 5) / elapsedSeconds) : 0;
  return Math.max(0, Math.min(1000, Math.round(1000 * accuracy * timeIndex)));
}

/** Saves a finished song for the signed-in player. Returns 'saved', 'guest' or 'error'. */
export async function recordSong({ songId, score }) {
  const sdk = await ready;
  if (!sdk || !user) return 'guest';
  const ref = sdk.doc(sdk.db, 'users', user.uid);
  const weekRef = sdk.doc(sdk.db, 'weeks', String(weekNumber()), 'players', user.uid);
  const song = String(songId).slice(0, 120);
  try {
    const next = await sdk.runTransaction(sdk.db, async (tx) => {
      const snap = await tx.get(ref);
      const weekSnap = await tx.get(weekRef);
      if (!snap.exists()) throw new Error('No profile');
      const p = snap.data();
      // This week's board: the best score of each song, reset every Monday (UTC).
      const w = weekSnap.exists() ? weekSnap.data() : null;
      const old = w?.scores?.[song] ?? -1;
      if (score > old) {
        const best = Math.max(w?.best ?? 0, score);
        tx.set(weekRef, {
          name: p.name,
          photo: p.photo,
          scores: { ...(w?.scores || {}), [song]: score },
          lastSong: song,
          best,
          bestSong: best === score ? song : w.bestSong,
          updatedAt: sdk.serverTimestamp()
        });
      }
      const today = localDay();
      let streak;
      if (today === p.lastDay) streak = p.streak;
      else if (today === p.lastDay + 1) streak = p.streak + 1;
      else streak = 1;
      const better = score > p.bestScore;
      const data = {
        ...p,
        streak,
        bestStreak: Math.max(p.bestStreak, streak),
        lastDay: Math.max(today, p.lastDay),
        songsCompleted: p.songsCompleted + 1,
        bestScore: better ? score : p.bestScore,
        bestSong: better ? song : p.bestSong,
        updatedAt: sdk.serverTimestamp()
      };
      tx.set(ref, data);
      return data;
    });
    profile = next;
    return 'saved';
  } catch (err) {
    console.warn('Could not save the song result', err);
    return 'error';
  }
}

// ---------- Ranking ----------

async function openRanking() {
  const dlg = $('ranking-dialog');
  if (!dlg.open) dlg.showModal();
  await showBoard(board);
}

// Weeks start on Monday 00:00 UTC. Day 0 (1970-01-01) was a Thursday.
function weekNumber(ms = Date.now()) {
  return Math.floor((Math.floor(ms / DAY) + 3) / 7);
}

function resetText() {
  const left = ((weekNumber() + 1) * 7 - 3) * DAY - Date.now();
  const days = Math.floor(left / DAY);
  const hours = Math.floor((left % DAY) / 3600000);
  return t('rank.resets', { d: days, h: hours });
}

async function fillSongSelect() {
  const select = $('week-song');
  const current = select.value;
  const songs = await loadLibrary();
  select.innerHTML = `<option value="">${escapeHtml(t('rank.allSongs'))}</option>`
    + songs.map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.title)} · ${escapeHtml(s.artist)}</option>`).join('');
  select.value = current;
}

async function showBoard(name) {
  board = name;
  $('week-song').addEventListener('change', () => showBoard('week'));
document.querySelectorAll('.rank-tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.board === name));
  const weekly = name === 'week';
  $('week-bar').classList.toggle('hidden', !weekly);
  const list = $('ranking-list');
  if (!firebaseConfig) { list.innerHTML = `<li class="rank-empty">${t('login.notReady')}</li>`; return; }
  list.innerHTML = `<li class="rank-empty">${t('rank.loading')}</li>`;
  try {
    const sdk = await ready;
    let q;
    let value;
    let unit = t(`rank.unit.${name}`);
    if (weekly) {
      $('week-reset').textContent = resetText();
      await fillSongSelect();
      const song = $('week-song').value;
      const field = song ? new sdk.FieldPath('scores', song) : 'best';
      q = sdk.query(sdk.collection(sdk.db, 'weeks', String(weekNumber()), 'players'), sdk.where(field, '>', 0), sdk.orderBy(field, 'desc'), sdk.limit(20));
      value = (p) => (song ? p.scores?.[song] : p.best);
    } else {
      const field = BOARDS[name];
      q = sdk.query(sdk.collection(sdk.db, 'users'), sdk.where(field, '>', 0), sdk.orderBy(field, 'desc'), sdk.limit(20));
      value = (p) => p[field];
    }
    const key = weekly ? `week:${$('week-song').value}` : name;
    showBoard.key = key;
    const rows = (await sdk.getDocs(q)).docs;
    if (showBoard.key !== key || board !== name) return;
    if (!rows.length) { list.innerHTML = `<li class="rank-empty">${t(weekly ? 'rank.emptyWeek' : 'rank.empty')}</li>`; return; }
    list.innerHTML = rows.map((docSnap, i) => {
      const p = docSnap.data();
      const me = user && docSnap.id === user.uid;
      const avatar = p.photo ? `<img src="${escapeHtml(p.photo)}" alt="" referrerpolicy="no-referrer" loading="lazy">` : `<span class="avatar-letter">${escapeHtml((p.name || '?')[0].toUpperCase())}</span>`;
      return `<li class="rank-row${me ? ' me' : ''}"><span class="rank-n">${i + 1}</span>${avatar}<span class="rank-name">${escapeHtml(p.name || '?')}</span><b class="rank-value">${value(p) ?? 0}</b><span class="rank-unit">${unit}</span></li>`;
    }).join('');
  } catch (err) {
    list.innerHTML = `<li class="rank-empty">${t('rank.error')}</li>`;
    console.warn(err);
  }
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Wiring ----------

$('account-btn').addEventListener('click', openAccount);
$('ranking-btn').addEventListener('click', openRanking);
$('login-google').addEventListener('click', loginWithGoogle);
$('login-form').addEventListener('submit', sendEmailLink);
$('logout-btn').addEventListener('click', logout);
document.querySelectorAll('.rank-tab').forEach((b) => b.addEventListener('click', () => showBoard(b.dataset.board)));
document.querySelectorAll('.closable').forEach((dlg) => dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }));
document.addEventListener('langchange', () => {
  renderAccountButton();
  applyI18n($('login-dialog'));
  if ($('ranking-dialog').open) showBoard(board);
});
renderAccountButton();
