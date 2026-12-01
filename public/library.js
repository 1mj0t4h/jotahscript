import { songs } from './songs.js';

const NOISE = /\s*(official\s+(music\s+)?video|official\s+audio|lyric\s+video|lyrics?|letra)\s*$/i;
const VERSION_WORDS = /\b(live|acoustic|remix|sped up|slowed|paused|instrumental|karaoke|cover|version)\b/i;

let cache = null;

export function loadLibrary() {
  if (!cache) cache = Promise.all(songs.map(resolveSong)).then((list) => list.filter(Boolean));
  return cache;
}

export function videoIdFromUrl(url) {
  const m = String(url).match(/(?:v=|youtu\.be\/|embed\/|shorts\/)([\w-]{11})/);
  return m ? m[1] : null;
}

async function resolveSong(entry) {
  const youtubeId = videoIdFromUrl(entry.url);
  if (!youtubeId) return null;

  let videoTitle = '';
  let channel = '';
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}&format=json`);
    if (res.ok) ({ title: videoTitle, author_name: channel } = await res.json());
  } catch {}

  const parsed = parseTitle(videoTitle);
  if (!parsed.artist && / - Topic$/.test(channel)) parsed.artist = channel.replace(/ - Topic$/, '');
  const song = {
    id: youtubeId,
    youtubeId,
    artist: entry.artist || parsed.artist,
    title: entry.track || parsed.track || videoTitle || youtubeId,
    language: entry.language || '',
    copyrighted: entry.copyrighted !== false,
    offset: entry.offset || 0
  };

  let candidates = null;
  song.findLyrics = async (videoDuration) => {
    if (!candidates) candidates = fetchCandidates(song.artist, song.title, videoTitle).catch(() => []);
    return pickLyrics(await candidates, videoDuration);
  };
  return song;
}

function parseTitle(title) {
  const clean = title
    .replace(/[([{][^)\]}]*[)\]}]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(NOISE, '');
  const parts = clean.split(/\s[-–—|]\s/);
  if (parts.length >= 2) return { artist: parts[0].trim(), track: parts.slice(1).join(' ').trim() };
  return { artist: '', track: clean };
}

async function fetchJson(url) {
  try {
    const res = await fetch(url);
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  }
}

async function fetchCandidates(artist, track, videoTitle) {
  const requests = [];
  if (artist && track) requests.push(fetchJson(`https://lrclib.net/api/get?${new URLSearchParams({ artist_name: artist, track_name: track })}`).then((d) => (d ? [d] : [])));
  requests.push(fetchJson(`https://lrclib.net/api/search?${new URLSearchParams({ q: [artist, track].filter(Boolean).join(' ') })}`));
  if (videoTitle) requests.push(fetchJson(`https://lrclib.net/api/search?${new URLSearchParams({ q: videoTitle })}`));

  const seen = new Set();
  const all = (await Promise.all(requests)).flat().filter((d) => d && d.syncedLyrics && !seen.has(d.id) && seen.add(d.id));
  const wantsVersion = VERSION_WORDS.test(track);
  const preferred = all.filter((d) => wantsVersion || !VERSION_WORDS.test(`${d.trackName} ${d.albumName}`));
  return preferred.length ? preferred : all;
}

function pickLyrics(candidates, videoDuration) {
  if (!candidates.length) return null;
  if (!videoDuration) return candidates[0].syncedLyrics;
  const distance = (d) => (d.duration ? Math.abs(d.duration - videoDuration) : Infinity);
  return candidates.reduce((best, d) => (distance(d) < distance(best) ? d : best)).syncedLyrics;
}

export function parseLrc(text) {
  const lines = [];
  for (const raw of text.split(/\r?\n/)) {
    const m = raw.match(/^\[(\d+):(\d+(?:\.\d+)?)\](.*)$/);
    if (!m) continue;
    lines.push({ time: Number(m[1]) * 60 + Number(m[2]), text: m[3].trim() });
  }
  return lines.sort((a, b) => a.time - b.time);
}
