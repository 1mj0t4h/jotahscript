// Login (Google or a magic link sent by email), player stats and the public ranking, on Firebase.
import { t, applyI18n, uiLang } from './i18n.js';
import { firebaseConfig } from './firebase-config.js';
import { loadLibrary } from './library.js';
import { confetti } from './fx.js';
import { COLORS, BANNERS, SOCIALS, HANDLE, colorOf, blobSvg, bannerSvg, cleanHandle, socialLinks } from './avatar.js';

const SDK = 'https://www.gstatic.com/firebasejs/11.10.0';
const EMAIL_KEY = 'jotahscript.loginEmail';
const BOARDS = { streak: 'bestStreak', songs: 'songsCompleted' };
const DAY = 86400000;
const $ = (id) => document.getElementById(id);

let fb = null;       // { auth, db, ...sdk functions } once loaded
let user = null;     // Firebase user
let profile = null;  // users/{uid} document data
let board = 'streak';
let weekBest = 0;
// Until Firebase says who is signed in and their profile is read, the account button shows
// the last known name and avatar (saved on this device) or a loading placeholder, never "Login".
const CACHE_KEY = 'jotahscript.account';
// Weekly boards live in boards/{week}. (The older weeks/{week} boards used a score capped at 1000.)
const BOARD = 'boards';

/** "54 wpm (6m 30s)" */
export function runText(run) {
  if (!run || !run.wpm) return '';
  const m = Math.floor((run.secs || 0) / 60);
  const sec = (run.secs || 0) % 60;
  return `${run.wpm} wpm (${m ? `${m}m ` : ''}${sec}s)`;
}
let loading = !!firebaseConfig;

const ready = firebaseConfig ? load().catch((err) => { console.warn('Firebase did not load', err); return null; }) : Promise.resolve(null);

async function load() {
  const [app, authSdk, store] = await Promise.all([
    import(`${SDK}/firebase-app.js`),
    import(`${SDK}/firebase-auth.js`),
    import(`${SDK}/firebase-firestore-lite.js`)
  ]);
  const firebase = app.initializeApp(firebaseConfig);
  fb = { ...authSdk, ...store, auth: authSdk.getAuth(firebase), db: store.getFirestore(firebase) };
  fb.auth.languageCode = uiLang();
  authSdk.onAuthStateChanged(fb.auth, onUser);
  finishEmailLink();
  return fb;
}

// ---------- Login ----------

const USERNAME = /^[a-z0-9_]{3,20}$/;
const ICONS = {
  streak: '<svg viewBox="0 0 24 24"><path d="M12 2c1 3.5 5 5.8 5 11a5 5 0 0 1-10 0c0-2.4 1-4 2.5-5.5.2 1.6 1 2.6 2 3C11 7.5 11.2 4.5 12 2z"/></svg>',
  songs: '<svg viewBox="0 0 24 24"><path d="M9 18V5l11-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="17" cy="16" r="3"/></svg>',
  week: '<svg viewBox="0 0 24 24"><path d="M13 2 4 14h7l-1 8 9-12h-7z"/></svg>',
  best: '<svg viewBox="0 0 24 24"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/><path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3"/></svg>'
};

// Public name: only what the player chose. The email is never stored in the database.
function publicName() {
  return profile?.name || user?.displayName || '';
}

// p: a users/ or weeks/ document (or the signed-in profile); seed: its uid, for the default color.
function avatarHtml(p, seed) {
  return `<span class="avatar">${blobSvg(colorOf(p, seed))}</span>`;
}

async function onUser(u) {
  user = u;
  profile = null;
  weekBest = 0;
  loading = !!u;
  renderAccountButton();
  if (!u) { saveCache(null); return; }
  try {
    const snap = await fb.getDoc(fb.doc(fb.db, 'users', u.uid));
    profile = snap.exists() ? snap.data() : null;
    // A new player (or one from before usernames existed) picks a name and @username first.
    if (!profile?.username) showEditor(true);
  } catch (err) {
    console.warn('Could not load the player profile', err);
  }
  loading = false;
  renderAccountButton();
}

function readCache() {
  try { return JSON.parse(localStorage.getItem(CACHE_KEY)); } catch { return null; }
}

function saveCache(value) {
  try {
    if (value) localStorage.setItem(CACHE_KEY, JSON.stringify(value));
    else localStorage.removeItem(CACHE_KEY);
  } catch {}
}

function renderAccountButton() {
  const btn = $('account-btn');
  btn.classList.toggle('loading', loading);
  btn.setAttribute('aria-busy', loading);
  if (loading) {
    const cached = readCache();
    btn.classList.toggle('signed-in', !!cached);
    btn.innerHTML = cached
      ? `${avatarHtml(cached, cached.uid)}<span class="acct-name">${escapeHtml(cached.name)}</span>`
      : '<span class="skeleton-dot"></span><span class="skeleton-bar"></span>';
    btn.title = t('rank.loading');
    return;
  }
  if (!user) {
    btn.classList.remove('signed-in');
    btn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/></svg><span class="acct-name">${t('login.label')}</span>`;
    btn.title = t('login.label');
    return;
  }
  const name = publicName() || t('profile.you');
  if (profile?.username) saveCache({ uid: user.uid, name, color: colorOf(profile, user.uid) });
  btn.classList.add('signed-in');
  btn.innerHTML = `${avatarHtml(profile, user.uid)}<span class="acct-name">${escapeHtml(name)}</span>`;
  btn.title = name;
}

function openAccount() {
  if (loading) return;
  if (!firebaseConfig) { showLogin(t('login.notReady'), true); return; }
  if (!user) showLogin();
  else if (!profile?.username) showEditor(true);
  else showProfile();
}

function showView(id) {
  for (const v of ['login-view', 'editor-view', 'profile-view']) $(v).classList.toggle('hidden', v !== id);
  if (!$('login-dialog').open) $('login-dialog').showModal();
}

function showLogin(message = '', error = false) {
  $('login-form').classList.toggle('hidden', !firebaseConfig);
  $('login-google').classList.toggle('hidden', !firebaseConfig);
  $('login-or').classList.toggle('hidden', !firebaseConfig);
  setLoginMsg(message, error);
  showView('login-view');
}

async function showProfile() {
  const p = profile || {};
  const name = publicName();
  $('profile-avatar').innerHTML = avatarHtml(p, user.uid);
  const banner = bannerSvg(p.banner || 'doodle', colorOf(p, user.uid), user.uid);
  $('profile-banner').innerHTML = banner;
  $('profile-backdrop').innerHTML = bannerSvg(p.banner || 'doodle', colorOf(p, user.uid), `${user.uid}:bg`, 640);
  $('profile-name').textContent = name;
  $('profile-socials').innerHTML = socialLinks(p.socials);
  $('profile-username').textContent = p.username ? `@${p.username}` : '';
  $('profile-email').textContent = user.email || '';
  $('profile-joined').textContent = joinedText(p);
  $('profile-stats').innerHTML = statsHtml(p, weekBest);
  showView('profile-view');
  // This week's best score, read after the dialog is open.
  try {
    const snap = await fb.getDoc(fb.doc(fb.db, BOARD, String(weekNumber()), 'players', user.uid));
    const d = snap.exists() ? snap.data() : null;
    const best = d ? d.runs?.[d.bestSong]?.wpm || 0 : 0;
    if (best !== weekBest) { weekBest = best; if ($('login-dialog').open && !$('profile-view').classList.contains('hidden')) showProfile(); }
  } catch {}
}

function joinedText(p) {
  const joined = p.joined?.toDate?.() || (p.joined?.seconds ? new Date(p.joined.seconds * 1000) : null);
  return joined ? t('profile.joined', { date: joined.toLocaleDateString(document.documentElement.lang, { month: 'long', year: 'numeric' }) }) : '';
}

function statsHtml(p, week) {
  const streak = currentStreak(p);
  return [
    { icon: 'streak', value: streak, label: t('profile.streak'), extra: t('profile.bestStreakShort', { n: p.bestStreak || 0 }) },
    { icon: 'songs', value: p.songsCompleted || 0, label: t('profile.songs') },
    { icon: 'week', value: week, label: t('profile.week') },
    { icon: 'best', value: p.bestWpm || 0, label: t('profile.score') }
  ].map((c) => `<div class="stat-card stat-${c.icon}${c.icon === 'streak' && !streak ? ' off' : ''}"><span class="stat-icon">${ICONS[c.icon]}</span><span class="stat-text"><b>${c.value}</b><span>${escapeHtml(c.label)}</span>${c.extra ? `<small>${escapeHtml(c.extra)}</small>` : ''}</span></div>`).join('');
}

// ---------- Song ratings, feedback and the owner's panel ----------

// The site owner's Firebase Auth account. The Firestore rules only let this account read feedback.
const OWNER_UID = 'nsAoUCeuQQTvkfIVVYZplReoloI2';
export const isOwner = () => !!user && user.uid === OWNER_UID;
export const isSignedIn = () => !!user && !!profile?.username;

export async function rateSong(songId, hearts) {
  const sdk = await ready;
  if (!sdk || !user) return 'guest';
  const song = String(songId).slice(0, 120);
  try {
    await sdk.setDoc(sdk.doc(sdk.db, 'ratings', `${user.uid}_${song}`), { uid: user.uid, song, hearts, updatedAt: sdk.serverTimestamp() });
    return 'saved';
  } catch (err) {
    console.warn('Could not save the rating', err);
    return 'error';
  }
}

export async function sendFeedback({ songId, songTitle, kind, text }) {
  const sdk = await ready;
  if (!sdk || !user) return 'guest';
  if (!profile?.username) return 'setup';
  try {
    await sdk.addDoc(sdk.collection(sdk.db, 'feedback'), {
      uid: user.uid,
      username: profile.username,
      song: String(songId || '').slice(0, 120),
      songTitle: String(songTitle || '').slice(0, 200),
      kind: kind === 'bug' ? 'bug' : 'idea',
      text: String(text).trim().slice(0, 1000),
      createdAt: sdk.serverTimestamp()
    });
    return 'saved';
  } catch (err) {
    console.warn('Could not send the feedback', err);
    return 'error';
  }
}

/** Everything players sent, for the owner only (the rules reject anyone else). */
export async function loadAdmin() {
  const sdk = await ready;
  if (!sdk || !isOwner()) return null;
  const [fb, ratings] = await Promise.all([
    sdk.getDocs(sdk.query(sdk.collection(sdk.db, 'feedback'), sdk.orderBy('createdAt', 'desc'), sdk.limit(200))),
    sdk.getDocs(sdk.query(sdk.collection(sdk.db, 'ratings'), sdk.limit(1000)))
  ]);
  return {
    feedback: fb.docs.map((d) => ({ id: d.id, ...d.data() })),
    ratings: ratings.docs.map((d) => d.data())
  };
}

export async function deleteFeedback(id) {
  const sdk = await ready;
  if (!sdk || !isOwner()) return;
  await sdk.deleteDoc(sdk.doc(sdk.db, 'feedback', id));
}

// ---------- Deleting the account ----------

// First week with boards (the week of 2026-11-30); every week since then is checked when deleting.
const FIRST_WEEK = weekNumber(Date.UTC(2026, 10, 30));

function openDelete() {
  if (!profile?.username) return;
  $('del-label').textContent = t('del.confirm', { user: profile.username });
  $('del-confirm').value = '';
  $('del-confirm').placeholder = profile.username;
  $('del-go').disabled = true;
  $('del-msg').classList.add('hidden');
  $('delete-dialog').showModal();
  setTimeout(() => $('del-confirm').focus(), 50);
}

/** Removes everything stored about the player, then their sign-in account. */
async function deleteAccount(e) {
  e.preventDefault();
  const sdk = await ready;
  if (!sdk || !user || !profile?.username) return;
  if ($('del-confirm').value.trim().replace(/^@/, '').toLowerCase() !== profile.username) return;
  const go = $('del-go');
  go.disabled = true;
  go.textContent = t('del.working');
  const showError = (key) => { const m = $('del-msg'); m.textContent = t(key); m.classList.remove('hidden'); go.textContent = t('del.go'); go.disabled = false; };
  const uid = user.uid;
  try {
    const refs = [];
    const mine = (path, field = 'uid') => sdk.getDocs(sdk.query(sdk.collection(sdk.db, ...path), sdk.where(field, '==', uid)));
    // Weekly rows and crowns, in both the current and the older boards.
    for (let wk = FIRST_WEEK; wk <= weekNumber(); wk++) {
      for (const board of ['boards', 'weeks']) {
        refs.push(sdk.doc(sdk.db, board, String(wk), 'players', uid));
        (await mine([board, String(wk), 'songs'])).forEach((d) => refs.push(d.ref));
      }
    }
    // Songs they finished (the per-song player lists).
    const songs = new Set((await import('./library.js').then((m) => m.loadLibrary()).catch(() => [])).map((s) => s.id));
    for (const id of songs) refs.push(sdk.doc(sdk.db, 'plays', id, 'players', uid));
    (await mine(['ratings'])).forEach((d) => refs.push(d.ref));
    (await mine(['feedback'])).forEach((d) => refs.push(d.ref));
    for (let i = 0; i < refs.length; i += 400) {
      const batch = sdk.writeBatch(sdk.db);
      refs.slice(i, i + 400).forEach((r) => batch.delete(r));
      await batch.commit();
    }
    // The profile and its @username last.
    const last = sdk.writeBatch(sdk.db);
    last.delete(sdk.doc(sdk.db, 'users', uid));
    last.delete(sdk.doc(sdk.db, 'usernames', profile.username));
    await last.commit();
  } catch (err) {
    console.warn('Could not delete the account data', err);
    return showError('del.error');
  }
  // The sign-in account. Firebase asks for a recent sign-in; with Google we can ask again right here.
  try {
    await sdk.deleteUser(user);
  } catch (err) {
    if (err?.code === 'auth/requires-recent-login' && user.providerData.some((p) => p.providerId === 'google.com')) {
      try {
        await sdk.reauthenticateWithPopup(user, new sdk.GoogleAuthProvider());
        await sdk.deleteUser(user);
      } catch (err2) {
        console.warn('Could not delete the sign-in account', err2);
        await sdk.signOut(sdk.auth).catch(() => {});
      }
    } else {
      console.warn('Could not delete the sign-in account', err);
      await sdk.signOut(sdk.auth).catch(() => {});
    }
  }
  profile = null;
  try { localStorage.removeItem(CACHE_KEY); } catch {}
  $('delete-dialog').close();
  $('login-dialog').close();
  go.textContent = t('del.go');
  renderAccountButton();
  document.dispatchEvent(new CustomEvent('accountdeleted'));
}

// ---------- Public profile of any player ----------

/** Opens a read-only profile card for a player (from the ranking, the podium or a song's crown). */
export async function openPlayer(uid) {
  if (!uid) return;
  if (user && uid === user.uid && profile?.username) { showProfile(); return; }
  const dlg = $('player-dialog');
  const card = $('player-card');
  card.innerHTML = `<div class="player-loading"><span class="sk-avatar"></span><span class="sk-line"></span><span class="sk-line short"></span></div>`;
  if (!dlg.open) dlg.showModal();
  try {
    const sdk = await ready;
    const [snap, weekSnap] = await Promise.all([
      sdk.getDoc(sdk.doc(sdk.db, 'users', uid)),
      sdk.getDoc(sdk.doc(sdk.db, BOARD, String(weekNumber()), 'players', uid))
    ]);
    if (!snap.exists()) throw new Error('No player');
    const p = snap.data();
    const wd = weekSnap.exists() ? weekSnap.data() : null;
    const week = wd ? wd.runs?.[wd.bestSong]?.wpm || 0 : 0;
    const color = colorOf(p, uid);
    card.innerHTML = `
      <div class="profile-backdrop" aria-hidden="true">${bannerSvg(p.banner || 'doodle', color, `${uid}:bg`, 640)}</div>
      <div class="profile-cover">
        <div class="profile-banner">${bannerSvg(p.banner || 'doodle', color, uid)}</div>
        <span class="profile-avatar">${avatarHtml(p, uid)}</span>
      </div>
      <div class="profile-head">
        <div class="profile-ids">
          <h2>${escapeHtml(p.name || '?')}</h2>
          <p class="profile-username">@${escapeHtml(p.username || '')}</p>
          <p class="profile-joined">${escapeHtml(joinedText(p))}</p>
        </div>
      </div>
      <div class="profile-socials">${socialLinks(p.socials)}</div>
      <h3 class="profile-section">${escapeHtml(t('profile.stats'))}</h3>
      <div class="profile-stats">${statsHtml(p, week)}</div>
      <div class="player-foot"></div>`;
  } catch (err) {
    card.innerHTML = `<div class="rank-empty"><span class="empty-q">?</span>${blobSvg('gray')}<b>${escapeHtml(t('player.missing'))}</b></div>`;
    console.warn(err);
  }
}

function showEditor(first = false) {
  $('editor-title').textContent = t(first ? 'edit.titleNew' : 'edit.title');
  $('editor-intro').textContent = t(first ? 'edit.introNew' : 'edit.intro');
  $('edit-cancel').classList.toggle('hidden', first);
  // Editing keeps the dialog short: the title only shows when creating the profile.
  $('editor-head').classList.toggle('hidden', !first);
  $('delete-btn').classList.toggle('hidden', first);
  $('edit-name').value = profile?.name && profile?.username ? profile.name : (user?.displayName || '').slice(0, 40);
  $('edit-username').value = profile?.username || '';
  editColor = colorOf(profile, user.uid);
  editBanner = BANNERS.includes(profile?.banner) ? profile.banner : 'doodle';
  renderPickers();
  $('edit-socials').innerHTML = Object.entries(SOCIALS).map(([key, so]) => `
    <label class="social-input" title="${so.label}"><svg viewBox="0 0 24 24" aria-hidden="true">${so.icon}</svg><span class="social-prefix">${so.prefix}</span>
      <input data-social="${key}" placeholder="${escapeHtml(t('edit.socialPlaceholder'))}" aria-label="${so.label}" value="${escapeHtml(profile?.socials?.[key] || '')}" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="60">
    </label>`).join('');
  setEditMsg('');
  showView('editor-view');
  $('edit-name').focus();
}

let editColor = 'orange';
let editBanner = 'doodle';

function renderPickers() {
  $('edit-preview').innerHTML = `<span class="edit-banner">${bannerSvg(editBanner, editColor, user.uid)}</span><span class="avatar">${blobSvg(editColor)}</span>`;
  $('edit-colors').innerHTML = Object.entries(COLORS).map(([name, hex]) =>
    `<button type="button" class="swatch${name === editColor ? ' on' : ''}" data-color="${name}" style="--c:${hex}" aria-label="${name}" aria-pressed="${name === editColor}"></button>`).join('');
  $('edit-banners').innerHTML = BANNERS.map((b) =>
    `<button type="button" class="banner-pick${b === editBanner ? ' on' : ''}" data-banner="${b}" aria-label="${escapeHtml(t(`banner.${b}`))}" title="${escapeHtml(t(`banner.${b}`))}" aria-pressed="${b === editBanner}">${bannerSvg(b, editColor, user.uid)}</button>`).join('');
}

function setEditMsg(text) {
  const el = $('edit-msg');
  el.textContent = text;
  el.classList.toggle('hidden', !text);
}

async function saveProfile(e) {
  e.preventDefault();
  const sdk = await ready;
  if (!sdk || !user) return;
  const name = $('edit-name').value.trim().replace(/\s+/g, ' ').slice(0, 40);
  const username = $('edit-username').value.trim().replace(/^@/, '').toLowerCase();
  if (!name) return setEditMsg(t('edit.nameRequired'));
  if (!USERNAME.test(username)) return setEditMsg(t('edit.usernameRule'));
  const socials = {};
  for (const input of $('edit-socials').querySelectorAll('[data-social]')) {
    const handle = cleanHandle(input.value);
    if (handle === null) { input.focus(); return setEditMsg(t('edit.socialRule', { net: SOCIALS[input.dataset.social].label })); }
    if (handle) socials[input.dataset.social] = handle;
  }
  const save = $('edit-save');
  save.disabled = true;
  try {
    const old = profile?.username || '';
    if (username !== old) {
      const taken = await sdk.getDoc(sdk.doc(sdk.db, 'usernames', username));
      if (taken.exists() && taken.data().uid !== user.uid) { setEditMsg(t('edit.taken')); return; }
    }
    const ref = sdk.doc(sdk.db, 'users', user.uid);
    const photo = '';
    const batch = sdk.writeBatch(sdk.db);
    if (!profile) {
      batch.set(ref, { name, username, photo, color: editColor, banner: editBanner, socials, streak: 0, bestStreak: 0, lastDay: 0, songsCompleted: 0, bestScore: 0, bestSong: '', joined: sdk.serverTimestamp(), updatedAt: sdk.serverTimestamp() });
    } else {
      batch.update(ref, { name, username, photo, color: editColor, banner: editBanner, socials, ...(profile.joined ? {} : { joined: sdk.serverTimestamp() }) });
    }
    if (username !== old) {
      batch.set(sdk.doc(sdk.db, 'usernames', username), { uid: user.uid });
      if (old) batch.delete(sdk.doc(sdk.db, 'usernames', old));
    }
    await batch.commit();
    profile = (await sdk.getDoc(ref)).data();
    renderAccountButton();
    showProfile();
  } catch (err) {
    setEditMsg(t('edit.error'));
    console.warn(err);
  } finally {
    save.disabled = false;
  }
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
/**
 * A finished run: words per minute, seconds it took, and the rank key ("pace"):
 * net speed = wpm × share of green letters, × 10. Faster with fewer mistakes ranks higher.
 */
export function songResult({ wpm, correctLetters, totalLetters, elapsedSeconds }) {
  const accuracy = totalLetters ? correctLetters / totalLetters : 0;
  const w = Math.max(0, Math.min(1000, Math.round(wpm)));
  const secs = Math.max(1, Math.min(14400, Math.round(elapsedSeconds)));
  return { wpm: w, secs, accuracy, pace: Math.max(0, Math.min(10000, Math.round(wpm * accuracy * 10))) };
}

/** This week's crown of every song: { songId: { username, score } }. Empty when nobody has played. */
export async function loadCrowns() {
  const sdk = await ready;
  if (!sdk) return {};
  try {
    const snap = await sdk.getDocs(sdk.collection(sdk.db, BOARD, String(weekNumber()), 'songs'));
    return Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
  } catch (err) {
    console.warn('Could not load the song crowns', err);
    return {};
  }
}

/** How many players finished each song: { songId: { players, faces: [color, …] } }. */
export async function loadSongStats() {
  const sdk = await ready;
  if (!sdk) return {};
  try {
    const snap = await sdk.getDocs(sdk.collection(sdk.db, 'songStats'));
    return Object.fromEntries(snap.docs.map((d) => [d.id, d.data()]));
  } catch (err) {
    console.warn('Could not load song stats', err);
    return {};
  }
}

/** Saves a finished song for the signed-in player. Returns 'saved', 'guest' or 'error'. */
// Keeps only the networks the site supports, so an old saved field never blocks a save.
function cleanSocials(socials) {
  if (!socials || typeof socials !== 'object') return undefined;
  return Object.fromEntries(Object.entries(socials).filter(([k, v]) => SOCIALS[k] && typeof v === 'string' && HANDLE.test(v)));
}

/** Saves a finished song. Returns { status: 'saved' | 'guest' | 'setup' | 'error', crown, best, streak, first, rank }. */
export async function recordSong({ songId, result }) {
  const score = result.pace;
  const run = { wpm: result.wpm, secs: result.secs };
  const sdk = await ready;
  if (!sdk || !user) return { status: 'guest' };
  if (!profile?.username) return { status: 'setup' };
  const extra = { crown: false, best: false, first: false, streak: 0, rank: 0, weekScore: score };
  const ref = sdk.doc(sdk.db, 'users', user.uid);
  const weekRef = sdk.doc(sdk.db, BOARD, String(weekNumber()), 'players', user.uid);
  const song = String(songId).slice(0, 120);
  try {
    const next = await sdk.runTransaction(sdk.db, async (tx) => {
      const snap = await tx.get(ref);
      const weekSnap = await tx.get(weekRef);
      const crownRef = sdk.doc(sdk.db, BOARD, String(weekNumber()), 'songs', song);
      const crownSnap = await tx.get(crownRef);
      // Players per song (all time): one plays/{song}/players/{uid} doc each, and a counter with 3 faces.
      const playRef = sdk.doc(sdk.db, 'plays', song, 'players', user.uid);
      const statRef = sdk.doc(sdk.db, 'songStats', song);
      const playSnap = await tx.get(playRef);
      const statSnap = playSnap.exists() ? null : await tx.get(statRef);
      const p = snap.exists() ? snap.data() : null;
      if (!p?.username) throw new Error('No profile');
      // This week's board: the best score of each song, reset every Monday (UTC).
      const w = weekSnap.exists() ? weekSnap.data() : null;
      const old = w?.scores?.[song] ?? -1;
      extra.weekScore = Math.max(old, score);
      if (score > old) {
        const best = Math.max(w?.best ?? 0, score);
        tx.set(weekRef, {
          name: p.name,
          username: p.username,
          photo: '',
          color: colorOf(p, user.uid),
          scores: { ...(w?.scores || {}), [song]: score },
          runs: { ...(w?.runs || {}), [song]: run },
          lastSong: song,
          best,
          bestSong: best === score ? song : w.bestSong,
          updatedAt: sdk.serverTimestamp()
        });
        // The song's crown: whoever has its highest score this week.
        if (score > (crownSnap.exists() ? crownSnap.data().score : -1)) {
          extra.crown = !crownSnap.exists() || crownSnap.data().uid !== user.uid;
          tx.set(crownRef, { uid: user.uid, username: p.username, color: colorOf(p, user.uid), score, wpm: run.wpm, secs: run.secs });
        }
      }
      extra.first = !playSnap.exists();
      const play = { color: colorOf(p, user.uid), wpm: run.wpm, secs: run.secs, pace: score };
      if (playSnap.exists() && score > (playSnap.data().pace ?? -1)) tx.set(playRef, play);
      if (!playSnap.exists()) {
        const color = play.color;
        const stat = statSnap.exists() ? statSnap.data() : { players: 0, faces: [] };
        tx.set(playRef, play);
        tx.set(statRef, { players: stat.players + 1, faces: [color, ...(stat.faces || [])].slice(0, 3) });
      }
      const today = localDay();
      let streak;
      if (today === p.lastDay) streak = p.streak;
      else if (today === p.lastDay + 1) streak = p.streak + 1;
      else streak = 1;
      const better = run.wpm > (p.bestWpm || 0);
      extra.best = better;
      extra.streak = streak;
      const socials = cleanSocials(p.socials);
      const data = {
        ...p,
        ...(socials ? { socials } : {}),
        streak,
        bestStreak: Math.max(p.bestStreak, streak),
        lastDay: Math.max(today, p.lastDay),
        songsCompleted: p.songsCompleted + 1,
        bestWpm: better ? run.wpm : (p.bestWpm || 0),
        updatedAt: sdk.serverTimestamp()
      };
      tx.set(ref, data);
      return data;
    });
    profile = next;
    weekBest = Math.max(weekBest, run.wpm);
    // Position on this song's board this week: how many players have a higher score, plus one.
    try {
      const field = new sdk.FieldPath('scores', song);
      const above = await sdk.getDocs(sdk.query(sdk.collection(sdk.db, BOARD, String(weekNumber()), 'players'), sdk.where(field, '>', extra.weekScore), sdk.limit(100)));
      extra.rank = above.size + 1;
    } catch (err) {
      console.warn('Could not load the song position', err);
    }
    return { status: 'saved', ...extra };
  } catch (err) {
    console.warn('Could not save the song result', err);
    return { status: 'error' };
  }
}

// ---------- Ranking ----------

/** Opens the ranking; { song } jumps to that song's weekly top. */
export async function openRanking(opts = {}) {
  if (opts.song) { board = 'week'; weekSong = opts.song; }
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

// Song picker for the weekly board: a styled list with its own scroll instead of the browser's select.
let weekSong = '';

async function fillSongSelect() {
  const songs = await loadLibrary();
  const items = [{ id: '', title: t('rank.allSongs'), artist: '' }, ...songs];
  const current = items.find((s) => s.id === weekSong) || items[0];
  $('week-song-label').innerHTML = current.id
    ? `<b>${escapeHtml(current.title)}</b><small>${escapeHtml(current.artist)}</small>`
    : `<b>${escapeHtml(current.title)}</b>`;
  $('week-song-menu').innerHTML = items.map((s) => `
    <li role="option" data-song="${escapeHtml(s.id)}" aria-selected="${s.id === weekSong}">
      ${s.id ? `<img src="https://i.ytimg.com/vi/${escapeHtml(s.youtubeId)}/default.jpg" alt="" loading="lazy">` : '<span class="all-icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 21h8M12 17v4M7 4h10v5a5 5 0 0 1-10 0z"/></svg></span>'}
      <span><b>${escapeHtml(s.title)}</b>${s.artist ? `<small>${escapeHtml(s.artist)}</small>` : ''}</span>
    </li>`).join('');
}

function toggleSongMenu(open) {
  const menu = $('week-song-menu');
  const show = open ?? menu.classList.contains('hidden');
  menu.classList.toggle('hidden', !show);
  $('week-song').setAttribute('aria-expanded', show);
  if (show) menu.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
}

async function showBoard(name) {
  board = name;
  document.querySelectorAll('.rank-tab').forEach((b) => b.setAttribute('aria-selected', b.dataset.board === name));
  const weekly = name === 'week';
  $('week-bar').classList.toggle('hidden', !weekly);
  const list = $('ranking-list');
  if (!firebaseConfig) { list.innerHTML = emptyBoard(t('login.notReady'), ''); return; }
  list.innerHTML = loadingBoard();
  try {
    const sdk = await ready;
    let q;
    let value;
    if (weekly) {
      $('week-reset').innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8"/><path d="M3 3v5h5"/></svg>${escapeHtml(resetText())}`;
      await fillSongSelect();
      const song = weekSong;
      const field = song ? new sdk.FieldPath('scores', song) : 'best';
      q = sdk.query(sdk.collection(sdk.db, BOARD, String(weekNumber()), 'players'), sdk.where(field, '>', 0), sdk.orderBy(field, 'desc'), sdk.limit(20));
      value = (p) => {
        const run = p.runs?.[song || p.bestSong];
        return { big: run?.wpm ?? 0, small: run ? runText(run).replace(/^\d+ /, '') : '' };
      };
    } else {
      const field = BOARDS[name];
      q = sdk.query(sdk.collection(sdk.db, 'users'), sdk.where(field, '>', 0), sdk.orderBy(field, 'desc'), sdk.limit(20));
      value = (p) => ({ big: p[field], small: t(`rank.unit.${name}`) });
    }
    const key = weekly ? `week:${weekSong}` : name;
    showBoard.key = key;
    const rows = (await sdk.getDocs(q)).docs.filter((d) => d.data().username);
    if (showBoard.key !== key || board !== name) return;
    if (!rows.length) {
      // Nobody this week yet: show who has finished this song before, so the players count always leads somewhere.
      const played = weekly && weekSong ? await playedBefore(sdk, weekSong) : '';
      if (showBoard.key !== key || board !== name) return;
      list.innerHTML = played || emptyBoard(t('rank.emptyTitle'), t('rank.emptyText'));
      return;
    }
    const players = rows.map((d) => ({ id: d.id, p: d.data(), v: value(d.data()) ?? 0, me: !!user && d.id === user.uid }));
    const podium = [players[1], players[0], players[2]].map((x, i) => {
      if (!x) return '<div class="podium-spot empty"></div>';
      const place = [2, 1, 3][i];
      return `<div class="podium-spot place-${place}${x.me ? ' me' : ''}" data-uid="${escapeHtml(x.id)}" role="button" tabindex="0">
        ${place === 1 ? '<svg class="podium-crown" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>' : ''}
        ${avatarHtml(x.p, x.id)}
        <span class="podium-name">${escapeHtml(x.p.name || '?')}</span>
        <span class="podium-user">@${escapeHtml(x.p.username)}</span>
        <span class="podium-step"><b>${x.v.big}</b><small>${escapeHtml(x.v.small)}</small><i>${place}</i></span>
      </div>`;
    }).join('');
    const rest = players.slice(3).map((x, i) => `<li class="rank-row${x.me ? ' me' : ''}" data-uid="${escapeHtml(x.id)}" role="button" tabindex="0"><span class="rank-n">${i + 4}</span>${avatarHtml(x.p, x.id)}<span class="rank-name">${escapeHtml(x.p.name || '?')}<small>@${escapeHtml(x.p.username)}</small></span><b class="rank-value">${x.v.big}<small>${escapeHtml(x.v.small)}</small></b></li>`).join('');
    list.innerHTML = `<div class="podium rise">${podium}</div>${rest ? `<ol class="rank-list">${rest}</ol>` : ''}`;
    // The winner celebrates every time the podium shows up.
    setTimeout(() => { if (list.querySelector('.podium-spot.place-1')) confetti(1, true, 'rank-confetti'); }, 450);
  } catch (err) {
    list.innerHTML = emptyBoard(t('rank.error'), '');
    console.warn(err);
  }
}

// Nobody yet: a gray ball wondering where everyone is.
// Players who finished a song at any time (plays/{song}/players), with their profiles.
async function playedBefore(sdk, song) {
  try {
    const snap = await sdk.getDocs(sdk.query(sdk.collection(sdk.db, 'plays', song, 'players'), sdk.limit(10)));
    if (snap.empty) return '';
    const plays = snap.docs.map((d) => ({ id: d.id, run: d.data() })).sort((a, b) => (b.run.pace ?? -1) - (a.run.pace ?? -1));
    const users = await Promise.all(plays.map((x) => sdk.getDoc(sdk.doc(sdk.db, 'users', x.id))));
    const rows = users.map((u, i) => ({ u, run: plays[i].run })).filter(({ u }) => u.exists() && u.data().username).map(({ u, run }, i) => {
      const p = u.data();
      const time = run.wpm ? runText(run).replace(/^\d+ wpm \((.*)\)$/, '$1') : '';
      return `<li class="rank-row${user && u.id === user.uid ? ' me' : ''}" data-uid="${escapeHtml(u.id)}" role="button" tabindex="0"><span class="rank-n">${!run.wpm ? '–' : i < 3 ? `<svg class="mini-crown place-${i + 1}" viewBox="0 0 24 24" aria-label="${i + 1}"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg>` : i + 1}</span>${avatarHtml(p, u.id)}<span class="rank-name">${escapeHtml(p.name || '?')}<small>@${escapeHtml(p.username)}</small></span><b class="rank-value">${run.wpm ? `${run.wpm}<small>wpm (${escapeHtml(time)})</small>` : `<small>${escapeHtml(t('rank.noTime'))}</small>`}</b></li>`;
    }).join('');
    if (!rows) return '';
    return `<div class="played-before"><p><b>${escapeHtml(t('rank.noneWeek'))}</b>${escapeHtml(t('rank.playedBefore'))}</p><ol class="rank-list">${rows}</ol></div>`;
  } catch (err) {
    console.warn('Could not load who played this song', err);
    return '';
  }
}

function emptyBoard(title, text) {
  return `<div class="rank-empty"><span class="empty-q">?</span>${blobSvg('gray')}<b>${escapeHtml(title)}</b>${text ? `<span>${escapeHtml(text)}</span>` : ''}</div>`;
}

function loadingBoard() {
  return `<div class="podium loading">${[2, 1, 3].map((n) => `<div class="podium-spot place-${n}"><span class="sk-avatar"></span><span class="sk-line"></span><span class="podium-step"></span></div>`).join('')}</div>`;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ---------- Wiring ----------

$('account-btn').addEventListener('click', openAccount);
$('ranking-btn').addEventListener('click', openRanking);
$('week-song').addEventListener('click', () => toggleSongMenu());
$('ranking-list').addEventListener('click', (e) => { const el = e.target.closest('[data-uid]'); if (el) openPlayer(el.dataset.uid); });
$('ranking-list').addEventListener('keydown', (e) => { const el = e.target.closest('[data-uid]'); if (el && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openPlayer(el.dataset.uid); } });
$('week-song-menu').addEventListener('click', (e) => {
  const li = e.target.closest('[data-song]');
  if (!li) return;
  weekSong = li.dataset.song;
  toggleSongMenu(false);
  showBoard('week');
});
document.addEventListener('click', (e) => { if (!e.target.closest('.song-picker')) toggleSongMenu(false); });
$('ranking-dialog').addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && !$('week-song-menu').classList.contains('hidden')) { e.preventDefault(); toggleSongMenu(false); }
});
$('rank-info-btn').addEventListener('click', () => {
  const open = $('rank-info').classList.toggle('hidden') === false;
  $('rank-info-btn').setAttribute('aria-expanded', open);
});
$('login-google').addEventListener('click', loginWithGoogle);
$('login-form').addEventListener('submit', sendEmailLink);
$('logout-btn').addEventListener('click', logout);
$('editor-view').addEventListener('submit', saveProfile);
$('edit-btn').addEventListener('click', () => showEditor(false));
$('edit-colors').addEventListener('click', (e) => { const b = e.target.closest('[data-color]'); if (b) { editColor = b.dataset.color; renderPickers(); } });
$('edit-banners').addEventListener('click', (e) => { const b = e.target.closest('[data-banner]'); if (b) { editBanner = b.dataset.banner; renderPickers(); } });
$('edit-cancel').addEventListener('click', showProfile);
$('delete-btn').addEventListener('click', openDelete);
$('del-cancel').addEventListener('click', () => $('delete-dialog').close());
$('del-confirm').addEventListener('input', () => {
  $('del-go').disabled = $('del-confirm').value.trim().replace(/^@/, '').toLowerCase() !== profile?.username;
});
$('delete-form').addEventListener('submit', deleteAccount);
$('edit-username').addEventListener('input', (e) => { e.target.value = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 20); });
document.querySelectorAll('.rank-tab').forEach((b) => b.addEventListener('click', () => showBoard(b.dataset.board)));
document.querySelectorAll('.closable').forEach((dlg) => dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); }));
document.addEventListener('langchange', () => {
  if (fb) fb.auth.languageCode = uiLang();
  renderAccountButton();
  applyI18n($('login-dialog'));
  if (user && $('login-dialog').open && !$('profile-view').classList.contains('hidden')) showProfile();
  if ($('ranking-dialog').open) showBoard(board);
});
renderAccountButton();
ready.then((sdk) => { if (!sdk && loading) { loading = false; renderAccountButton(); } });
