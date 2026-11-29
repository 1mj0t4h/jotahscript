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
  try {
    const res = await fetch(`https://www.youtube.com/oembed?url=${encodeURIComponent(`https://www.youtube.com/watch?v=${youtubeId}`)}&format=json`);
    if (res.ok) videoTitle = (await res.json()).title;
  } catch {}

  const parsed = parseTitle(videoTitle);
  const song = {
    id: youtubeId,
    youtubeId,
    artist: entry.artist || parsed.artist,
    title: entry.track || parsed.track || videoTitle || youtubeId,
    language: entry.language || '',
    offset: entry.offset || 0,
    difficulty: entry.difficulty || null,
    lyrics: null
  };

  song.lyrics = fetchLyrics(song.artist, song.title).catch(() => null);
  if (!song.difficulty) song.difficulty = estimateDifficulty(await song.lyrics);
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

async function fetchLyrics(artist, track) {
  if (artist && track) {
    const params = new URLSearchParams({ artist_name: artist, track_name: track });
    const res = await fetch(`https://lrclib.net/api/get?${params}`);
    if (res.ok) {
      const data = await res.json();
      if (data.syncedLyrics) return data.syncedLyrics;
    }
  }
  const query = [artist, track].filter(Boolean).join(' ');
  const res = await fetch(`https://lrclib.net/api/search?${new URLSearchParams({ q: query })}`);
  const list = res.ok ? await res.json() : [];
  const synced = list.filter((d) => d.syncedLyrics);
  const hit = synced.find((d) => !VERSION_WORDS.test(d.trackName)) || synced[0];
  if (!hit) throw new Error('No synced lyrics found');
  return hit.syncedLyrics;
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

function estimateDifficulty(lrc) {
  if (!lrc) return 'medium';
  const lines = parseLrc(lrc).filter((l) => l.text);
  if (lines.length < 2) return 'medium';
  const words = lines.reduce((n, l) => n + l.text.split(/\s+/).length, 0);
  const minutes = (lines[lines.length - 1].time - lines[0].time) / 60;
  const wpm = words / Math.max(minutes, 0.5);
  if (wpm < 70) return 'easy';
  if (wpm < 110) return 'medium';
  return 'hard';
}
