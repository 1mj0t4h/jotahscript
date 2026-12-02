import { t, applyI18n, setLang, filterLanguage, langFromFilter, uiLang } from './i18n.js';
import { loadLibrary, parseLrc } from './library.js';
import { songResult, runText, openRanking, askToSave, recordSong, loadCrowns, loadSongStats, openPlayer, rateSong, sendFeedback, loadAdmin, deleteFeedback, isOwner } from './account.js';
import { blobSvg, COLORS } from './avatar.js';
import { confetti } from './fx.js';

const $ = (id) => document.getElementById(id);
const WORD_CHAR = /[\p{L}\p{N}]/u;
const MAX_SECONDS_PER_WORD = 0.7;
const MAX_VOICE_SECONDS = 1.2;
const SEEK_STEP = 3;
const SPEEDS = [0.5, 0.6, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1];
const DEFAULT_SPEED = 0.85;
const SPEED_KEY = 'jotahscript.speed';
const WAIT_KEY = 'jotahscript.wait';

// Phones and tablets type through a hidden input that keeps the on-screen keyboard open.
const TOUCH = window.matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0 && !window.matchMedia('(pointer: fine)').matches;
document.documentElement.classList.toggle('touch', TOUCH);
const typeInput = $('type-input');
const SENTINEL = '\u200b'.repeat(6);
let lastInput = SENTINEL;
let composing = false;
let keyboardWanted = false;

// Voice mode: speech recognition marks a word as correct when the spoken word matches it.
const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
const VOICE_LANGS = { english: 'en-US', spanish: 'es-ES', portuguese: 'pt-BR' };
const VOICE_LOOKAHEAD = 3;
let recognition = null;
let voiceOn = false;
let voiceConsumed = [];
let voiceUnmatched = 0;

let waitMode = true;
try { waitMode = localStorage.getItem(WAIT_KEY) !== '0'; } catch {}

let player = null;
let playerReady = false;
let song = null;
let state = null;
let rafId = 0;

window.addEventListener('hashchange', route);
route();

async function route() {
  const match = location.hash.match(/^#\/play\/(.+)$/);
  if (!match) return showHome();
  const target = (await loadLibrary()).find((s) => s.id === match[1]);
  if (target) openSong(target);
  else location.hash = '';
}

async function showHome() {
  stopSong();
  $('panel').classList.remove('playing');
  $('result').classList.add('hidden');
  setTouchPlay(false);
  document.body.classList.add('on-home');
  window.scrollTo(0, 0);
  const songs = await loadLibrary();
  $('song-list').innerHTML = songs.map((s, i) => `
    <a class="song-row" href="#/play/${s.id}" data-search="${escapeHtml(searchText(s))}" data-lang="${escapeHtml(s.language)}">
      <span class="n">${i + 1}</span>
      <img src="https://i.ytimg.com/vi/${s.youtubeId}/mqdefault.jpg" alt="" loading="lazy">
      <span class="info">
        <span class="t">${escapeHtml(s.title)}</span>
        <span class="a">${escapeHtml(s.artist)}</span>
      </span>
      <span class="crown-slot" data-crown></span>
      <span class="players" data-players role="button"></span>
      <span class="lang">${languageLabel(s.language)}${s.copyrighted ? `<span class="copy" title="${escapeHtml(t('copyright', { artist: s.artist }))}">©</span>` : ''}</span>
    </a>`).join('');
  applyFilters();
  // Paint what we already know right away (no flicker on language change), then refresh.
  if (lastStats) paintPlayers(lastStats);
  if (lastCrowns) paintCrowns(lastCrowns);
  showCrowns();
  showPlayers();
}

// Up to 3 player balls and how many people finished each song; a gray ball and 0 when nobody has.
let lastStats = null;
let lastCrowns = null;

async function showPlayers() {
  lastStats = await loadSongStats();
  paintPlayers(lastStats);
}

function paintPlayers(stats) {
  for (const row of $('song-list').querySelectorAll('.song-row')) {
    const st = stats[row.getAttribute('href').replace('#/play/', '')];
    const n = st?.players || 0;
    const faces = n ? (st.faces || []).filter((c) => COLORS[c]).slice(0, 3) : ['gray'];
    const cell = row.querySelector('[data-players]');
    cell.classList.toggle('none', !n);
    cell.title = `${t('players.title', { n })} · ${t('players.top')}`;
    cell.innerHTML = `<span class="faces">${(faces.length ? faces : ['gray']).map((c) => blobSvg(c)).join('')}</span><b>${n}</b>`;
  }
}

// Clicking a song's players opens that song's top 3 this week.
$('song-list').addEventListener('click', (e) => {
  const cell = e.target.closest('[data-players]');
  if (!cell) return;
  e.preventDefault();
  e.stopPropagation();
  openRanking({ song: cell.closest('.song-row').getAttribute('href').replace('#/play/', '') });
}, true);

// Clicking a song's crown opens that player's profile instead of the song.
$('song-list').addEventListener('click', (e) => {
  const crown = e.target.closest('.crown[data-uid]');
  if (!crown || !crown.dataset.uid) return;
  e.preventDefault();
  e.stopPropagation();
  openPlayer(crown.dataset.uid);
}, true);

// A crown with the @username of this week's best score on each song.
async function showCrowns() {
  lastCrowns = await loadCrowns();
  paintCrowns(lastCrowns);
}

function paintCrowns(crowns) {
  for (const row of $('song-list').querySelectorAll('.song-row')) {
    const c = crowns[row.getAttribute('href').replace('#/play/', '')];
    row.querySelector('.crown')?.remove();
    if (!c?.username) continue;
    const el = document.createElement('span');
    el.className = 'crown';
    el.dataset.uid = c.uid || '';
    el.setAttribute('role', 'button');
    el.title = t('crown.title', { user: c.username, run: runText(c) });
    el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z"/></svg><span>@${escapeHtml(c.username)}</span><b>${c.wpm} wpm</b>`;
    row.querySelector('[data-crown]').append(el);
  }
}

// Every name a language goes by in English, Spanish and Portuguese, so any of them finds it in the search box.
const LANGUAGE_NAMES = {
  english: 'english inglés inglês',
  spanish: 'spanish español espanhol castellano castelhano',
  portuguese: 'portuguese portugués português brasileño brasileiro'
};
// Language names shown in the list, in the page's own language.
const LANGUAGE_LABELS_BY_UI = {
  en: { english: 'English', spanish: 'Spanish', portuguese: 'Portuguese' },
  es: { english: 'Inglés', spanish: 'Español', portuguese: 'Portugués' },
  pt: { english: 'Inglês', spanish: 'Espanhol', portuguese: 'Português' }
};
const LANGUAGE_LABELS = new Proxy({}, { get: (_, key) => (LANGUAGE_LABELS_BY_UI[uiLang()] || LANGUAGE_LABELS_BY_UI.en)[key] });

function languageLabel(language) {
  if (!language) return '';
  const flag = document.querySelector(`.flag[data-lang="${language}"] svg`);
  return `${flag ? flag.outerHTML : ''}<span>${escapeHtml(LANGUAGE_LABELS[language.toLowerCase()] || language)}</span>`;
}

function normalize(text) {
  return String(text).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
}

function searchText(s) {
  return normalize([s.title, s.artist, s.language, LANGUAGE_NAMES[s.language.toLowerCase()] || ''].join(' '));
}

let page = 0;

function rowsPerPage() {
  const row = $('song-list').querySelector('.song-row:not(.hidden)') || $('song-list').firstElementChild;
  const rowHeight = row ? row.getBoundingClientRect().height + 4 : 68;
  return Math.max(1, Math.floor($('song-list').parentElement.clientHeight / rowHeight));
}

function applyFilters() {
  const terms = normalize($('search').value).split(/\s+/).filter(Boolean);
  const rows = [...$('song-list').children];
  const matches = rows.filter((row) => terms.every((t) => row.dataset.search.includes(t)));
  // Measure with one row visible so the row height is known.
  rows.forEach((row) => row.classList.add('hidden'));
  if (matches[0]) matches[0].classList.remove('hidden');
  const perPage = rowsPerPage();
  const pages = Math.max(1, Math.ceil(matches.length / perPage));
  page = Math.min(page, pages - 1);
  const first = page * perPage;
  matches.slice(first, first + perPage).forEach((row) => row.classList.remove('hidden'));
  if (matches[0] && (first > 0)) matches[0].classList.add('hidden');

  $('no-results').classList.toggle('hidden', matches.length > 0 || !rows.length);
  $('page-info').textContent = matches.length
    ? t('pageInfo', { a: first + 1, b: Math.min(first + perPage, matches.length), n: matches.length })
    : '';
  $('first-page').disabled = $('prev-page').disabled = page === 0;
  $('last-page').disabled = $('next-page').disabled = page >= pages - 1;
  $('page-numbers').innerHTML = Array.from({ length: pages }, (_, i) =>
    `<button class="page-btn${i === page ? ' active' : ''}" data-page="${i}">${i + 1}</button>`).join('');
}

function goToPage(p) {
  page = Math.max(0, p);
  applyFilters();
  window.scrollTo(0, 0);
}

$('prev-page').addEventListener('click', () => goToPage(page - 1));
$('next-page').addEventListener('click', () => goToPage(page + 1));
$('first-page').addEventListener('click', () => goToPage(0));
$('last-page').addEventListener('click', () => goToPage(Infinity));
// Keep focus off the pager buttons so the browser never scrolls to them.
document.querySelector('.pager').addEventListener('mousedown', (e) => { if (e.target.closest('button')) e.preventDefault(); });
$('page-numbers').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-page]');
  if (btn) goToPage(Number(btn.dataset.page));
});
window.addEventListener('resize', () => { if (!$('panel').classList.contains('playing')) applyFilters(); });

$('search').addEventListener('input', () => goToPage(0));
for (const flag of document.querySelectorAll('.flag')) {
  flag.addEventListener('click', () => {
    setLang(langFromFilter(flag.dataset.lang));
  });
}
// The selected flag only sets the interface language (English by default); songs are filtered with the search box.
function syncFlags() {
  const current = filterLanguage();
  for (const f of document.querySelectorAll('.flag')) {
    const on = f.dataset.lang === current;
    f.classList.toggle('active', on);
    f.setAttribute('aria-pressed', on);
  }
}
document.addEventListener('accountdeleted', () => { lastStats = null; lastCrowns = null; if (!$('panel').classList.contains('playing')) showHome(); });
document.addEventListener('langchange', () => {
  syncFlags();
  if (!$('panel').classList.contains('playing')) showHome();
});
applyI18n();
syncFlags();

async function openSong(s) {
  stopSong();
  song = s;
  $('result').classList.add('hidden');
  $('panel').classList.add('playing');
  setTouchPlay(true);
  const lang = LANGUAGE_LABELS[(s.language || '').toLowerCase()] || s.language;
  $('song-title').innerHTML = `<b>${escapeHtml(s.title)}</b><span>${escapeHtml(s.artist)}</span>${lang ? `<small>(${escapeHtml(lang)})</small>` : ''}`;
  $('lines').innerHTML = '';
  setStatus(t('st.loading'));
  loadPlayer(s.youtubeId);

  try {
    const lrc = await s.findLyrics(await videoDuration(s.youtubeId));
    if (song !== s) return;
    if (!lrc) throw new Error('Lyrics not found');
    buildState(parseLrc(lrc));
    renderLines();
    syncTapHint();
    if (!isPlaying()) setStatus(t(TOUCH ? 'st.startTouch' : 'st.start'));
    rafId = requestAnimationFrame(tick);
  } catch (err) {
    setStatus(t('st.notFound'));
  }
}

async function videoDuration(videoId) {
  for (let i = 0; i < 40; i++) {
    if (playerReady && player.getVideoData()?.video_id === videoId && player.getDuration() > 0) return player.getDuration();
    await new Promise((r) => setTimeout(r, 200));
  }
  return 0;
}

function stopSong() {
  stopVoice();
  cancelAnimationFrame(rafId);
  if (playerReady) player.pauseVideo();
  state = null;
}

function buildState(lrcLines) {
  const words = [];
  const lines = [];
  lrcLines.forEach((line, i) => {
    const tokens = line.text.split(/\s+/)
      .map((w) => w.replace(/[^\p{L}\p{N}'’-]/gu, ''))
      .filter((w) => WORD_CHAR.test(w));
    if (!tokens.length) return;
    const next = lrcLines[i + 1] ? lrcLines[i + 1].time : line.time + tokens.length * MAX_SECONDS_PER_WORD;
    const span = Math.min(next - line.time, tokens.length * MAX_SECONDS_PER_WORD);
    const lineWords = [];
    const weights = tokens.map((text) => [...text].filter((c) => WORD_CHAR.test(c)).length + 1);
    const total = weights.reduce((a, b) => a + b, 0);
    let elapsed = 0;
    tokens.forEach((text, j) => {
      const chars = [...text];
      const time = line.time + (span * elapsed) / total;
      elapsed += weights[j];
      words.push({
        text,
        chars,
        letters: chars.map((c, k) => (WORD_CHAR.test(c) ? k : -1)).filter((k) => k >= 0),
        time,
        line: lines.length,
        typed: '',
        status: 'pending'
      });
      lineWords.push(words.length - 1);
    });
    lines.push({ time: line.time, words: lineWords });
  });

  state = {
    words,
    lines,
    current: 0,
    shown: 0,
    keystrokes: 0,
    correctKeys: 0,
    startedAt: null,
    finished: false
  };
}

function renderLines() {
  $('lines').innerHTML = state.lines.map((line, li) => `
    <div class="line" data-line="${li}">${line.words.map((wi) => `<span class="word" data-w="${wi}"></span>`).join('')}</div>`).join('');
  state.words.forEach((_, i) => renderWord(i));
  placeCaret();
}

function wordEl(i) {
  return $('lines').querySelector(`[data-w="${i}"]`);
}

function renderWord(i) {
  const w = state.words[i];
  const el = wordEl(i);
  if (!el) return;
  const typed = [...w.typed];
  let html = '';
  w.chars.forEach((c, k) => {
    const li = w.letters.indexOf(k);
    let cls = 'letter';
    if (li >= 0 && li < typed.length) cls += sameLetter(typed[li], c) ? ' correct' : ' incorrect';
    else if (li >= 0 && w.status === 'done') cls += ' incorrect';
    html += `<span class="${cls}">${escapeHtml(c)}</span>`;
  });
  el.innerHTML = html;
  el.className = 'word'
    + (i < state.shown ? ' shown' : '')
    + (i === state.voice ? ' voice' : '')
    + (w.status === 'done' ? ' done' : '')
    + (w.status === 'missed' ? ' missed' : '')
    + (w.status === 'done' && !isCorrect(w) ? ' error-word' : '');
}

function sameLetter(a, b) {
  return a.localeCompare(b, undefined, { sensitivity: 'base' }) === 0;
}

function isCorrect(w) {
  const typed = [...w.typed];
  return typed.length === w.letters.length && w.letters.every((k, i) => sameLetter(typed[i], w.chars[k]));
}

function placeCaret() {
  let caret = $('lines').querySelector('.caret');
  if (!caret) {
    caret = document.createElement('div');
    caret.className = 'caret';
    $('lines').appendChild(caret);
  }
  const w = state.words[state.current];
  if (!w || state.finished) { caret.style.display = 'none'; return; }
  caret.style.display = '';
  const el = wordEl(state.current);
  const spans = el.querySelectorAll('.letter');
  const typedLen = [...w.typed].length;
  if (typedLen < w.letters.length) {
    const span = spans[w.letters[typedLen]];
    caret.style.left = `${el.offsetLeft + span.offsetLeft}px`;
    caret.style.width = `${span.offsetWidth}px`;
  } else {
    const span = spans[spans.length - 1];
    caret.style.left = `${el.offsetLeft + span.offsetLeft + span.offsetWidth}px`;
    caret.style.width = '12px';
  }
  caret.style.top = `${el.offsetTop + (el.offsetHeight - caret.offsetHeight) / 2}px`;

  const lineEl = $('lines').querySelector(`[data-line="${w.line}"]`);
  const prev = lineEl.previousElementSibling;
  const top = prev && prev.classList.contains('line') ? prev.offsetTop : lineEl.offsetTop;
  $('lines').style.transform = `translateY(${-top}px)`;
  if (state.waiting) showWaitHint();
}

function tick() {
  rafId = requestAnimationFrame(tick);
  if (!state || !playerReady) return;
  const t = currentTime();

  while (state.shown < state.words.length && state.words[state.shown].time <= t) {
    if (waitMode && state.current < state.shown) {
      if (isPlaying()) {
        state.waiting = true;
        player.pauseVideo();
      }
      break;
    }
    state.shown++;
    renderWord(state.shown - 1);
  }

  const last = state.words[state.shown - 1];
  const next = state.words[state.shown];
  const voice = last && t - last.time < MAX_VOICE_SECONDS && (!next || t < next.time) ? state.shown - 1 : -1;
  if (voice !== state.voice) {
    if (state.voice >= 0) wordEl(state.voice)?.classList.remove('voice');
    if (voice >= 0) wordEl(voice)?.classList.add('voice');
    state.voice = voice;
  }

  const duration = player.getDuration() || 1;
  $('bar').style.width = `${Math.min(100, (player.getCurrentTime() / duration) * 100)}%`;
}

function currentTime() {
  return player.getCurrentTime() + getOffset();
}

function onKey(e) {
  if (!$('panel').classList.contains('playing')) return;
  // Typing inside an open dialog (feedback, profile...) is not for the song.
  if (document.querySelector('dialog[open]')) return;
  if (e.key === 'Escape') { act('home'); return; }
  if (!state) return;
  // Text from the on-screen keyboard arrives through the input event, so only real shortcuts count here.
  const fromInput = e.target === typeInput;
  const shortcut = { Enter: 'play', '-': 'slower', '=': 'faster', '+': 'faster', ArrowLeft: 'back', ArrowRight: 'fwd' }[e.key];
  if (shortcut && !e.ctrlKey && !e.metaKey && !e.altKey && !(fromInput && /^[-=+]$/.test(e.key))) { e.preventDefault(); act(shortcut); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'r') { e.preventDefault(); act('restart'); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'y') { e.preventDefault(); act('wait'); return; }
  if (e.ctrlKey && e.key.toLowerCase() === 'm') { e.preventDefault(); act('voice'); return; }
  if (fromInput || e.ctrlKey || e.metaKey || e.altKey) return;
  if (e.key === 'Backspace' || e.key === ' ' || (e.key.length === 1 && WORD_CHAR.test(e.key))) {
    e.preventDefault();
    typeKey(e.key);
  }
}

// Applies one typed key (a letter, a space or Backspace) to the lyrics.
function typeKey(key) {
  if (!state || state.finished) return;
  let w = state.words[state.current];
  if (!w) return;

  if (key === 'Backspace') {
    if (!w.typed && state.current > 0) {
      renderWord(state.current);
      state.current--;
      w = state.words[state.current];
      w.status = 'pending';
    }
    w.typed = [...w.typed].slice(0, -1).join('');
    renderWord(state.current);
    placeCaret();
    return;
  }

  if (key === ' ') {
    if (w.typed) nextWord();
    return;
  }

  if ([...key].length !== 1 || !WORD_CHAR.test(key)) return;
  if (state.startedAt === null) state.startedAt = performance.now();

  if ([...w.typed].length >= w.letters.length) {
    if (state.current + 1 >= state.words.length) return;
    state.keystrokes++;
    nextWord();
    w = state.words[state.current];
  }

  const pos = [...w.typed].length;
  state.keystrokes++;
  if (sameLetter(key, w.chars[w.letters[pos]])) state.correctKeys++;
  w.typed += key;
  renderWord(state.current);
  placeCaret();
  const caret = $('lines').querySelector('.caret');
  caret.classList.add('typing-now');
  clearTimeout(typeKey.timer);
  typeKey.timer = setTimeout(() => caret.classList.remove('typing-now'), 500);
}

// ---------- On-screen keyboard ----------
// The hidden input always holds a few invisible characters so Backspace has something to delete;
// each change is compared with the previous value and replayed as keys, then the field is reset.

function resetTypeInput() {
  typeInput.value = SENTINEL;
  lastInput = SENTINEL;
  try { typeInput.setSelectionRange(SENTINEL.length, SENTINEL.length); } catch {}
}

function replayInput() {
  const value = typeInput.value.normalize('NFC');
  const prev = lastInput;
  lastInput = value;
  let p = 0;
  while (p < value.length && p < prev.length && value[p] === prev[p]) p++;
  let deleted = [...prev.slice(p)];
  const inserted = [...value.slice(p)];
  // Keyboards that turn a double space into ". " delete the space first: keep it.
  if (deleted.length && deleted.every((c) => /\s/.test(c)) && inserted.some((c) => /\s/.test(c))) deleted = [];
  deleted.forEach(() => typeKey('Backspace'));
  for (const c of inserted) {
    if (c === '\n') act('play');
    else if (/\s/.test(c)) typeKey(' ');
    else typeKey(c);
  }
}

typeInput.addEventListener('compositionstart', () => { composing = true; });
typeInput.addEventListener('compositionend', () => { composing = false; replayInput(); resetTypeInput(); });
typeInput.addEventListener('input', () => {
  replayInput();
  if (!composing) resetTypeInput();
});
typeInput.addEventListener('focus', () => { keyboardWanted = true; resetTypeInput(); syncTapHint(); });
typeInput.addEventListener('blur', () => { syncTapHint(); });

// Opens the keyboard. Must run inside a tap so mobile browsers allow it.
function focusTyping() {
  if (!TOUCH || !state || state.finished) return;
  keyboardWanted = true;
  typeInput.focus({ preventScroll: true });
}

function syncTapHint() {
  const show = TOUCH && $('panel').classList.contains('playing') && !!state && !state.finished && document.activeElement !== typeInput;
  $('tap-to-type').classList.toggle('hidden', !show);
  $('typing').classList.toggle('kb-off', show);
}

$('tap-to-type').addEventListener('click', () => {
  focusTyping();
  if (playerReady && !isPlaying() && state && !state.waiting) togglePlay();
  syncTapHint();
});

// While playing on a phone the game fills the visible area above the keyboard.
function setTouchPlay(on) {
  document.documentElement.classList.toggle('play-touch', TOUCH && on);
  if (!on) {
    keyboardWanted = false;
    if (document.activeElement === typeInput) typeInput.blur();
  }
  syncViewport();
  syncTapHint();
}

function syncViewport() {
  const vv = window.visualViewport;
  const root = document.documentElement.style;
  root.setProperty('--vvh', `${vv ? vv.height : window.innerHeight}px`);
  root.setProperty('--vvt', `${vv && document.documentElement.classList.contains('play-touch') ? vv.offsetTop : 0}px`);
  if (document.documentElement.classList.contains('play-touch') && window.scrollY) window.scrollTo(0, 0);
  if (state && $('panel').classList.contains('playing')) requestAnimationFrame(() => state && placeCaret());
}
window.visualViewport?.addEventListener('resize', syncViewport);
window.visualViewport?.addEventListener('scroll', syncViewport);
window.addEventListener('resize', syncViewport);
syncViewport();

function nextWord() {
  const done = state.current;
  state.words[done].status = 'done';
  renderWord(done);
  state.current++;
  if (state.current >= state.words.length) finish();
  else renderWord(state.current);
  placeCaret();
  catchUpTo(done);
  if (state.waiting && state.current >= state.shown) resumeFromWait();
}

// Typing drives playback: when the player finishes a word the song hasn't reached yet,
// jump the song to that word so it is heard right as it is completed.
function catchUpTo(i) {
  if (!playerReady || state.finished) return;
  const target = state.words[i].time - getOffset();
  if (target <= player.getCurrentTime() + 0.25) return;
  player.seekTo(Math.max(0, target), true);
  state.waiting = false;
  if (!isPlaying()) player.playVideo();
}

function resumeFromWait() {
  state.waiting = false;
  if (playerReady) player.playVideo();
}

function toggleWaitMode() {
  waitMode = !waitMode;
  try { localStorage.setItem(WAIT_KEY, waitMode ? '1' : '0'); } catch {}
  updateWaitLabel();
  if (!waitMode && state?.waiting) resumeFromWait();
}

function updateWaitLabel() {
  const btn = $('ctl-wait');
  btn.classList.toggle('on', waitMode);
  btn.setAttribute('aria-pressed', waitMode);
}

function stats() {
  const doneWords = state.words.filter((w) => w.status === 'done' && isCorrect(w));
  const chars = doneWords.reduce((n, w) => n + w.letters.length + 1, 0);
  const minutes = state.startedAt === null ? 0 : (performance.now() - state.startedAt) / 60000;
  return {
    wpm: minutes > 0.05 ? Math.round(chars / 5 / minutes) : 0,
    acc: state.keystrokes ? Math.round((state.correctKeys / state.keystrokes) * 100) : 100,
    words: doneWords.length
  };
}

function finish() {
  if (state.finished) return;
  state.finished = true;
  const s = stats();
  const result = songResult({ ...scoreInput(), wpm: s.wpm });
  const time = runText(result).replace(/^\d+ wpm \((.*)\)$/, '$1') || `${result.secs}s`;
  $('res-wpm').textContent = time;
  $('res-acc').textContent = `${s.acc}%`;
  $('res-words').textContent = `${s.words}/${state.words.length}`;
  $('res-song').innerHTML = `${escapeHtml(song.title)}${song.artist ? ` <span>· ${escapeHtml(song.artist)}</span>` : ''}`;
  // Stars for accuracy (green letters).
  const stars = !result.wpm ? 0 : result.accuracy >= 0.95 ? 3 : result.accuracy >= 0.8 ? 2 : 1;
  $('res-stars').innerHTML = [0, 1, 2].map((i) => `<svg viewBox="0 0 24 24" class="${i < stars ? 'on' : ''}" style="--d:${0.35 + i * 0.18}s"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3l-5.9 3.3 1.3-6.6-4.9-4.6 6.6-.8z"/></svg>`).join('');
  $('res-save').innerHTML = `<span class="res-chip wait">${escapeHtml(t('res.saving'))}</span>`;
  $('res-badge').className = 'res-badge';
  $('res-rank').classList.add('hidden');
  renderHearts(0);
  $('res-rate-msg').textContent = '';
  const overlay = $('result');
  overlay.classList.remove('hidden', 'celebrate');
  void overlay.offsetWidth;
  overlay.classList.add('celebrate');
  countUp($('res-score'), result.wpm);
  if (result.wpm > 0) confetti(stars);
  if (document.activeElement === typeInput) typeInput.blur();
  syncTapHint();
  const finished = state;
  recordSong({ songId: song.id, result }).then((r) => {
    if (state !== finished) return;
    showSaveResult(r);
    if (r.status === 'saved') { showCrowns(); showPlayers(); }
    if (r.status === 'guest' || r.status === 'setup') setTimeout(askToSave, 900);
  });
}

// The run finished while logged out was saved after logging in.
document.addEventListener('pendingsaved', (e) => {
  const r = e.detail;
  if (r.status === 'saved') { showCrowns(); showPlayers(); }
  if (!$('result').classList.contains('hidden') && song?.id === r.songId) showSaveResult(r);
});
document.addEventListener('click', (e) => { if (e.target.closest('[data-save-run]')) askToSave(); });

const ICON = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  crown: '<path d="M3 8l4.5 4L12 5l4.5 7L21 8l-2 11H5z" fill="currentColor" stroke="none"/>',
  fire: '<path d="M12 3c1 3.5 5 5.5 5 10a5 5 0 0 1-10 0c0-2 1-3.5 2-4.5 0 2 1 3 2 3 0-3-1-5.5 1-8.5z"/>',
  star: '<path d="M12 3l2.6 5.6 6 .7-4.5 4.1 1.2 6L12 16.4 6.7 19.4l1.2-6L3.4 9.3l6-.7z"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 8v.01M12 11v5"/>'
};

function chip(kind, icon, text) {
  return `<span class="res-chip ${kind}"><svg viewBox="0 0 24 24" aria-hidden="true">${ICON[icon]}</svg>${escapeHtml(text)}</span>`;
}

function showSaveResult(r) {
  const chips = [];
  if (r.status === 'saved') {
    chips.push(chip('ok', 'check', t('res.save.saved')));
    if (r.crown) chips.push(chip('gold', 'crown', t('res.crown')));
    if (r.best) chips.push(chip('gold', 'star', t('res.best')));
    if (r.streak > 1) chips.push(chip('fire', 'fire', t('res.streak', { n: r.streak })));
    if (r.rank >= 1 && r.rank <= 3) {
      $('res-badge').className = `res-badge place-${r.rank}`;
      $('res-badge').querySelector('.res-place').textContent = r.rank;
      confetti(3, true);
    } else if (r.crown) confetti(3, true);
    if (r.rank) {
      const rank = $('res-rank');
      rank.textContent = r.rank <= 3 ? t(`res.rank${r.rank}`) : t('res.rank', { n: r.rank });
      rank.className = `res-rank${r.rank <= 3 ? ` top place-${r.rank}` : ''}`;
    }
  } else if (r.status === 'guest' || r.status === 'setup') {
    chips.push(`<div class="res-unsaved"><p><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3l9.5 17H2.5z"/><path d="M12 10v4M12 17v.01"/></svg>${escapeHtml(t('res.unsaved'))}</p>
      <button type="button" class="google-btn" data-save-run><svg viewBox="0 0 24 24" aria-hidden="true"><path fill="#4285F4" d="M23.5 12.3c0-.8-.1-1.6-.2-2.3H12v4.5h6.5a5.5 5.5 0 0 1-2.4 3.6v3h3.8c2.3-2.1 3.6-5.2 3.6-8.8z"/><path fill="#34A853" d="M12 24c3.2 0 6-1.1 7.9-2.9l-3.8-3c-1.1.7-2.4 1.2-4.1 1.2-3.1 0-5.8-2.1-6.7-5H1.4v3.1A12 12 0 0 0 12 24z"/><path fill="#FBBC05" d="M5.3 14.3a7.2 7.2 0 0 1 0-4.6V6.6H1.4a12 12 0 0 0 0 10.8z"/><path fill="#EA4335" d="M12 4.8c1.8 0 3.3.6 4.6 1.8l3.4-3.4A12 12 0 0 0 1.4 6.6l3.9 3.1c.9-2.9 3.6-4.9 6.7-4.9z"/></svg>${escapeHtml(t(r.status === 'setup' ? 'res.saveProfile' : 'res.saveGoogle'))}</button></div>`);
  } else {
    chips.push(chip(r.status === 'error' ? 'bad' : 'info', 'info', t(`res.save.${r.status}`)));
  }
  $('res-save').innerHTML = chips.join('');
}

// ---------- Rating the song (1-5 hearts) ----------
const HEART = '<path d="M12 20.5s-8-4.9-8-11.2A4.6 4.6 0 0 1 12 6.4a4.6 4.6 0 0 1 8 2.9c0 6.3-8 11.2-8 11.2z"/>';
let hearts = 0;

function renderHearts(value, preview = 0) {
  hearts = value;
  const box = $('res-hearts');
  if (!box.children.length) {
    box.innerHTML = [1, 2, 3, 4, 5].map((n) => `<button type="button" role="radio" data-heart="${n}" aria-label="${n}"><svg viewBox="0 0 24 24" aria-hidden="true">${HEART}</svg></button>`).join('');
  }
  const shown = preview || value;
  for (const b of box.children) {
    const n = Number(b.dataset.heart);
    b.classList.toggle('on', n <= shown);
    b.setAttribute('aria-checked', n === value);
  }
}

renderHearts(0);
$('res-hearts').addEventListener('mouseover', (e) => { const b = e.target.closest('[data-heart]'); if (b) renderHearts(hearts, Number(b.dataset.heart)); });
$('res-hearts').addEventListener('mouseleave', () => renderHearts(hearts));
$('res-hearts').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-heart]');
  if (!b || !song) return;
  const n = Number(b.dataset.heart);
  renderHearts(n);
  b.classList.remove('pop'); void b.offsetWidth; b.classList.add('pop');
  const r = await rateSong(song.id, n);
  $('res-rate-msg').textContent = t(r === 'saved' ? 'rate.thanks' : r === 'guest' ? 'rate.guest' : 'rate.error');
  $('res-rate-msg').className = `res-rate-msg ${r === 'saved' ? 'ok' : 'bad'}`;
});

// ---------- Suggestions and bug reports ----------
function openFeedback() {
  const title = song ? `${song.title}${song.artist ? ` · ${song.artist}` : ''}` : 'jotahscript';
  $('fb-intro').textContent = t('fb.intro', { song: title });
  $('fb-msg').classList.add('hidden');
  $('fb-send').disabled = false;
  $('fb-count').textContent = `${$('fb-text').value.length}/1000`;
  $('feedback-dialog').showModal();
  setTimeout(() => $('fb-text').focus(), 50);
}

function fbMessage(key, ok = false) {
  const m = $('fb-msg');
  m.textContent = t(key);
  m.className = `login-msg${ok ? ' ok' : ' error'}`;
}

document.addEventListener('click', (e) => { if (e.target.closest('[data-feedback]')) openFeedback(); });
$('fb-text').addEventListener('input', () => { $('fb-count').textContent = `${$('fb-text').value.length}/1000`; });
$('feedback-form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = $('fb-text').value.trim();
  if (!text) return fbMessage('fb.empty');
  const kind = document.querySelector('input[name="fb-kind"]:checked')?.value || 'idea';
  $('fb-send').disabled = true;
  const r = await sendFeedback({ songId: song?.id || '', songTitle: song ? `${song.title} · ${song.artist || ''}` : '', kind, text });
  $('fb-send').disabled = false;
  if (r === 'saved') {
    $('fb-text').value = '';
    $('fb-count').textContent = '0/1000';
    fbMessage('fb.sent', true);
    setTimeout(() => { if ($('feedback-dialog').open) $('feedback-dialog').close(); }, 1400);
  } else fbMessage(`fb.${r}`);
});

// ---------- Owner panel (Ctrl + Q). The Firestore rules only let the owner's account read this. ----------
async function openAdmin() {
  if (!isOwner()) return;
  const body = $('admin-body');
  body.innerHTML = `<p class="admin-empty">${escapeHtml(t('admin.loading'))}</p>`;
  if (!$('admin-dialog').open) $('admin-dialog').showModal();
  let data;
  try { data = await loadAdmin(); } catch (err) { console.warn(err); }
  if (!data) { body.innerHTML = `<p class="admin-empty">${escapeHtml(t('admin.error'))}</p>`; return; }
  const songs = new Map((await loadLibrary()).map((s) => [s.id, s]));
  const bySong = new Map();
  for (const r of data.ratings) {
    const x = bySong.get(r.song) || { sum: 0, n: 0 };
    x.sum += r.hearts; x.n++;
    bySong.set(r.song, x);
  }
  const ratingRows = [...bySong].sort((a, b) => b[1].sum / b[1].n - a[1].sum / a[1].n).map(([id, x]) => {
    const s = songs.get(id);
    const avg = x.sum / x.n;
    return `<li class="admin-rating"><span class="admin-song">${escapeHtml(s ? s.title : id)}<small>${escapeHtml(s?.artist || '')}</small></span>
      <span class="admin-hearts">${[1, 2, 3, 4, 5].map((n) => `<svg viewBox="0 0 24 24" class="${n <= Math.round(avg) ? 'on' : ''}">${HEART}</svg>`).join('')}</span>
      <b>${avg.toFixed(1)}</b><small>${escapeHtml(t('admin.votes', { n: x.n }))}</small></li>`;
  }).join('');
  const date = (ts) => (ts?.toDate ? ts.toDate() : null)?.toLocaleString(document.documentElement.lang, { dateStyle: 'medium', timeStyle: 'short' }) || '';
  const fbRows = data.feedback.map((f) => `<li class="admin-fb" data-id="${escapeHtml(f.id)}">
      <div class="admin-fb-head"><span class="admin-kind ${f.kind}">${escapeHtml(t(`fb.${f.kind}`))}</span><b>@${escapeHtml(f.username)}</b><span class="admin-date">${escapeHtml(date(f.createdAt))}</span>
        <button type="button" class="admin-del" data-del="${escapeHtml(f.id)}" title="${escapeHtml(t('admin.delete'))}" aria-label="${escapeHtml(t('admin.delete'))}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/></svg></button></div>
      ${f.songTitle ? `<div class="admin-fb-song">${escapeHtml(f.songTitle)}</div>` : ''}
      <p>${escapeHtml(f.text)}</p></li>`).join('');
  body.innerHTML = `
    <section><h3>${escapeHtml(t('admin.feedback'))} <span class="admin-count">${data.feedback.length}</span></h3>
      ${fbRows ? `<ul class="admin-list">${fbRows}</ul>` : `<p class="admin-empty">${escapeHtml(t('admin.empty'))}</p>`}</section>
    <section><h3>${escapeHtml(t('admin.ratings'))} <span class="admin-count">${data.ratings.length}</span></h3>
      ${ratingRows ? `<ul class="admin-list">${ratingRows}</ul>` : `<p class="admin-empty">${escapeHtml(t('admin.empty'))}</p>`}</section>`;
}

$('admin-body').addEventListener('click', async (e) => {
  const b = e.target.closest('[data-del]');
  if (!b) return;
  b.disabled = true;
  try { await deleteFeedback(b.dataset.del); b.closest('.admin-fb').remove(); } catch (err) { console.warn(err); b.disabled = false; }
});

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'q' && isOwner()) {
    e.preventDefault();
    e.stopPropagation();
    openAdmin();
  }
}, true);

// Animates the score from 0 up to its value.
function countUp(el, value) {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (reduce || !value) { el.textContent = value; return; }
  const start = performance.now();
  const ms = 1100;
  const step = (now) => {
    const k = Math.min(1, (now - start) / ms);
    el.textContent = Math.round(value * (1 - Math.pow(1 - k, 3)));
    if (k < 1 && !$('result').classList.contains('hidden')) requestAnimationFrame(step);
    else el.textContent = value;
  };
  requestAnimationFrame(step);
}


// Green letters over all letters of the song, and how long the lyrics last against the time it took.
function scoreInput() {
  let correctLetters = 0;
  let totalLetters = 0;
  for (const w of state.words) {
    const typed = [...w.typed];
    totalLetters += w.letters.length;
    w.letters.forEach((k, i) => { if (i < typed.length && sameLetter(typed[i], w.chars[k])) correctLetters++; });
  }
  const words = state.words;
  return {
    correctLetters,
    totalLetters,
    lyricsSeconds: words.length ? words[words.length - 1].time - words[0].time : 0,
    elapsedSeconds: state.startedAt === null ? 0 : (performance.now() - state.startedAt) / 1000
  };
}

function restart() {
  if (!state) return;
  $('result').classList.add('hidden');
  state.words.forEach((w) => { w.typed = ''; w.status = 'pending'; });
  Object.assign(state, { current: 0, shown: 0, keystrokes: 0, correctKeys: 0, startedAt: null, finished: false, waiting: false });
  state.words.forEach((_, i) => renderWord(i));
  placeCaret();
  if (playerReady) { player.seekTo(0, true); player.playVideo(); }
  focusTyping();
  syncTapHint();
}

function seek(delta) {
  if (!state || !playerReady) return;
  const duration = player.getDuration() || 0;
  const to = Math.max(0, Math.min(Math.max(0, duration - 1), player.getCurrentTime() + delta));
  player.seekTo(to, true);

  const t = to + getOffset();
  let shown = state.words.findIndex((w) => w.time > t);
  if (shown < 0) shown = state.words.length;
  // Typing resumes at the start of the line being sung at the new position.
  const lineStart = shown > 0 ? state.lines[state.words[shown - 1].line].words[0] : 0;

  if (delta > 0 && lineStart > state.current) {
    for (let i = state.current; i < lineStart; i++) {
      if (state.words[i].status !== 'done') state.words[i].status = 'missed';
    }
    state.current = lineStart;
  } else if (delta < 0 && lineStart < state.current) {
    for (let i = lineStart; i < state.words.length; i++) {
      state.words[i].typed = '';
      state.words[i].status = 'pending';
    }
    state.current = lineStart;
    state.finished = false;
    $('result').classList.add('hidden');
  }

  state.shown = shown;
  state.voice = -1;
  state.words.forEach((_, i) => renderWord(i));
  placeCaret();
  if (state.waiting) resumeFromWait();
}

function togglePlay() {
  if (!playerReady) return;
  if (state) state.waiting = false;
  if (isPlaying()) player.pauseVideo();
  else player.playVideo();
}

function isPlaying() {
  return playerReady && player.getPlayerState() === YT.PlayerState.PLAYING;
}

function loadPlayer(videoId) {
  if (player) {
    if (playerReady) player.loadVideoById(videoId);
    return;
  }
  const create = () => {
    player = new YT.Player('yt', {
      videoId,
      playerVars: { autoplay: 1, controls: 0, disablekb: 1, fs: 0, iv_load_policy: 3, rel: 0, modestbranding: 1, playsinline: 1 },
      events: {
        onPlaybackRateChange: (e) => { $('speed').textContent = `${Math.round(e.data * 100)}%`; },
        onReady: () => { playerReady = true; applySpeed(); player.playVideo(); },
        onStateChange: (e) => {
          if (!state) return;
          if (e.data === YT.PlayerState.PLAYING) {
            setStatus('');
            window.focus();
            if (player.getPlaybackRate() !== getSpeed()) applySpeed();
          }
          if (e.data === YT.PlayerState.PAUSED) {
            if (state.waiting) showWaitHint();
            else setStatus(t(TOUCH ? 'st.pausedTouch' : 'st.paused'));
          }
          if (e.data === YT.PlayerState.ENDED) {
            if (state.current >= state.words.length) finish();
            else setStatus(t('st.ended'));
          }
        }
      }
    });
  };
  if (window.YT && window.YT.Player) create();
  else window.onYouTubeIframeAPIReady = create;
}

function getOffset() {
  return song?.offset || 0;
}

function getSpeed() {
  try {
    const v = Number(localStorage.getItem(SPEED_KEY));
    return SPEEDS.includes(v) ? v : DEFAULT_SPEED;
  } catch {
    return DEFAULT_SPEED;
  }
}

function changeSpeed(direction) {
  const i = SPEEDS.indexOf(getSpeed());
  const next = SPEEDS[Math.max(0, Math.min(SPEEDS.length - 1, i + direction))];
  try { localStorage.setItem(SPEED_KEY, String(next)); } catch {}
  applySpeed();
}

function applySpeed() {
  const speed = getSpeed();
  if (playerReady) player.setPlaybackRate(speed);
  $('speed').textContent = `${Math.round(speed * 100)}%`;
}

// Tells a stuck player exactly what is missing: the rest of the word or the space after it.
function showWaitHint() {
  const w = state.words[state.current];
  if (!w) return;
  const word = w.chars.join('');
  const typedLen = [...w.typed].length;
  if (typedLen >= w.letters.length) {
    $('status').innerHTML = t('st.waitSpace');
  } else if (typedLen > 0) {
    const rest = w.letters.slice(typedLen).map((k) => w.chars[k]).join('');
    $('status').innerHTML = t('st.waitFinish', { word: escapeHtml(word), rest: escapeHtml(rest) });
  } else {
    $('status').innerHTML = t(voiceOn ? 'st.waitWordVoice' : 'st.waitWord', { word: escapeHtml(word) });
  }
}

function setStatus(text) {
  $('status').textContent = text;
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

document.addEventListener('keydown', onKey);
window.addEventListener('blur', () => {
  if (!state || TOUCH) return;
  $('typing').classList.add('blur');
});
window.addEventListener('focus', () => {
  $('typing').classList.remove('blur');
  if (state && isPlaying()) setStatus('');
});
$('typing').addEventListener('click', () => { if (TOUCH) focusTyping(); else window.focus(); });
$('shield').addEventListener('click', () => { togglePlay(); if (keyboardWanted) focusTyping(); });
const ACTIONS = {
  voice: () => {}, // Voice mode is not available yet.
  wait: () => toggleWaitMode(),
  play: () => togglePlay(),
  back: () => seek(-SEEK_STEP),
  fwd: () => seek(SEEK_STEP),
  restart: () => restart(),
  home: () => { location.hash = ''; },
  slower: () => changeSpeed(-1),
  faster: () => changeSpeed(1)
};

// Runs a control action and flashes its button green for a moment.
function act(name) {
  ACTIONS[name]();
  const btn = $(`ctl-${name}`);
  if (!btn || name === 'voice' || name === 'wait') return;
  btn.classList.remove('flash');
  void btn.offsetWidth;
  btn.classList.add('flash');
  clearTimeout(btn.flashTimer);
  btn.flashTimer = setTimeout(() => btn.classList.remove('flash'), 250);
}

$('add-song').addEventListener('click', () => $('add-dialog').showModal());
document.addEventListener('click', (e) => { if (e.target.closest('[data-terms]')) $('terms-dialog').showModal(); });
$('add-dialog').addEventListener('click', (e) => { if (e.target === e.currentTarget) e.currentTarget.close(); });

$('theme-toggle').addEventListener('click', (e) => {
  const light = document.documentElement.dataset.theme !== 'light';
  if (light) document.documentElement.dataset.theme = 'light';
  else delete document.documentElement.dataset.theme;
  try { localStorage.setItem('jotahscript.theme', light ? 'light' : 'dark'); } catch {}
  e.currentTarget.blur();
});

for (const btn of document.querySelectorAll('.ctl[data-action]')) {
  btn.addEventListener('mousedown', (e) => e.preventDefault());
  btn.addEventListener('click', () => {
    const keepKeyboard = keyboardWanted && btn.dataset.action !== 'home';
    act(btn.dataset.action);
    if (keepKeyboard) focusTyping();
  });
}
updateWaitLabel();
$('again').addEventListener('click', restart);
$('home-btn').addEventListener('click', () => { location.hash = ''; });


function plainWord(text) {
  return String(text).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '');
}

function toggleVoice() {
  if (voiceOn) { stopVoice(); return; }
  if (!SpeechRecognition) {
    setStatus(t('st.noSpeech'));
    return;
  }
  voiceOn = true;
  startRecognition();
  updateVoiceLabel();
}

function startRecognition() {
  recognition = new SpeechRecognition();
  recognition.lang = VOICE_LANGS[(song?.language || '').toLowerCase()] || 'en-US';
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 5;
  voiceConsumed = [];
  voiceUnmatched = 0;
  recognition.onresult = onSpeech;
  recognition.onerror = (e) => {
    if (e.error === 'no-speech' || e.error === 'aborted') return;
    const messages = {
      'not-allowed': 'Permiso de micrófono denegado. Actívalo en el candado de la barra de direcciones.',
      'service-not-allowed': 'El navegador no permite el reconocimiento de voz aquí. Prueba con Chrome.',
      'audio-capture': 'No se encontró ningún micrófono.',
      network: 'No se pudo conectar al servicio de voz del navegador.'
    };
    setHeard(messages[e.error] || `Error de voz: ${e.error}`, true);
    if (e.error !== 'network') stopVoice(true);
  };
  // Chrome stops listening after a pause; keep it going while voice mode is on.
  recognition.onend = () => { if (voiceOn) startRecognition(); };
  try { recognition.start(); } catch {}
}

function stopVoice(keepMessage = false) {
  voiceOn = false;
  if (!keepMessage) setHeard('');
  if (recognition) {
    recognition.onend = null;
    try { recognition.abort(); } catch {}
    recognition = null;
  }
  updateVoiceLabel();
}

function updateVoiceLabel() {
  const btn = $('ctl-voice');
  btn.classList.toggle('on', voiceOn);
  btn.setAttribute('aria-pressed', voiceOn);
}

function onSpeech(e) {
  if (!state || state.finished) return;
  for (let r = e.resultIndex; r < e.results.length; r++) {
    const result = e.results[r];
    const alternatives = [...result].map((alt) => alt.transcript.trim().split(/\s+/).map(plainWord).filter(Boolean));
    const spoken = alternatives[0];
    let k = voiceConsumed[r] || 0;
    while (k < spoken.length) {
      const used = matchSpoken(spoken, k, alternatives);
      // The last word of an interim result may still change: keep it unless it matched.
      if (!used && !result.isFinal && k === spoken.length - 1) break;
      if (!used) voiceUnmatched++;
      k += used || 1;
    }
    voiceConsumed[r] = k;
  }
}

// Only voice errors are shown; what the recognizer heard stays hidden.
function setHeard(text, isError = false) {
  const el = $('heard');
  el.textContent = text;
  el.classList.toggle('error', isError);
}

// Lenient comparison: speech engines often differ by a letter or an apostrophe.
function similar(a, b) {
  if (a === b) return true;
  if (Math.min(a.length, b.length) < 3) return false;
  return editDistance(a, b) <= (Math.max(a.length, b.length) >= 6 ? 2 : 1);
}

// Rough sound-alike key: consonants only, with similar sounds grouped (t/d, k/g, p/b, f/v, s/z…).
const SOUND_GROUPS = { d: 't', g: 'k', c: 'k', q: 'k', b: 'p', v: 'f', z: 's', x: 's', j: 'y', ñ: 'n' };
function soundKey(word) {
  return [...word.replace(/ph/g, 'f').replace(/gh/g, '').replace(/ck/g, 'k').replace(/th/g, 't')]
    .filter((c) => !'aeiouyhw'.includes(c))
    .map((c) => SOUND_GROUPS[c] || c)
    .join('')
    .replace(/(.)\1+/g, '$1');
}

// Very forgiving check, used only for the word the player is expected to say next.
function soundsLike(a, b) {
  if (similar(a, b)) return true;
  const ka = soundKey(a);
  const kb = soundKey(b);
  if (!ka || !kb) return a[0] === b[0] || editDistance(a, b) <= Math.ceil(Math.max(a.length, b.length) / 2);
  if (ka === kb) return true;
  return Math.max(ka.length, kb.length) >= 2 && editDistance(ka, kb) <= 1
    && editDistance(a, b) <= Math.max(2, Math.ceil(Math.max(a.length, b.length) * 0.6));
}

function editDistance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

function matchSpoken(spoken, k, alternatives = [spoken]) {
  if (!state || state.finished) return 0;
  const limit = Math.min(state.words.length, Math.max(state.shown, state.current + 1), state.current + VOICE_LOOKAHEAD);
  for (let i = state.current; i < limit; i++) {
    const w = state.words[i];
    const target = plainWord(w.letters.map((c) => w.chars[c]).join(''));
    // The expected word gets a forgiving, sound-alike match; words further ahead must be close.
    const same = i === state.current ? soundsLike : similar;
    let used = 0;
    for (const alt of alternatives) {
      if (alt[k] && same(alt[k], target)) { used = 1; break; }
      if (alt[k] && alt[k + 1] && similar(alt[k] + alt[k + 1], target)) { used = 2; break; }
    }
    if (!used) continue;
    // Words skipped over count as said when the player did say something for each of them.
    const skipped = i - state.current;
    for (let j = state.current; j < i; j++) {
      if (voiceUnmatched >= skipped) completeWord(state.words[j]);
      else state.words[j].status = 'missed';
      renderWord(j);
    }
    voiceUnmatched = 0;
    state.current = i;
    if (state.startedAt === null) state.startedAt = performance.now();
    completeWord(w);
    nextWord();
    return used;
  }
  return 0;
}

function completeWord(w) {
  w.typed = w.letters.map((k) => w.chars[k]).join('');
  w.status = 'done';
  state.keystrokes += w.letters.length;
  state.correctKeys += w.letters.length;
}
