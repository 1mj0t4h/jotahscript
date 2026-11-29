# jotahscript

A simple web app to practice a language through music. A song plays and its lyrics appear word by word, in sync with the audio. Type each word as fast as you can to train listening, reading and writing at the same time.

## Run locally

Requires Node.js 18 or newer. No dependencies.

```bash
npm start
```

Then open http://localhost:5173.

## Controls

| Key | Action |
| --- | --- |
| Enter | Play / pause |
| Letters | Type the current word |
| Space | Go to the next word |
| Backspace | Delete the last letter |
| Tab | Restart the song |
| Ctrl + Y | Assisted mode: pause the song until you type the word being sung (on by default) |
| `-` / `+` | Slow down or speed up playback (85% by default) |
| `[` / `]` | Shift the lyrics timing by 0.25 s |
| Esc | Back to the song list |

## How it works

- Audio and video are played through the YouTube IFrame Player API.
- Time-synced lyrics are loaded at runtime from the public [LRCLIB](https://lrclib.net) API. When several versions exist, the one whose duration best matches the video is used. Line timestamps are spread across the words of each line to reveal them one by one.

## Adding songs

Songs are listed in `public/songs.js`. Each entry only needs a YouTube link:

```js
export const songs = [
  { url: 'https://www.youtube.com/watch?v=vUJis1UBI5w', language: 'English' },
  { url: 'https://youtu.be/VIDEO_ID' }
];
```

The title and artist are read from the video, and the synced lyrics are looked up automatically. Lyric videos titled `Artist - Song` work best.

Optional fields:

| Field | Description |
| --- | --- |
| `artist`, `track` | Override the detected names when the lyrics are not found. |
| `language` | Label shown on the song card. |
| `offset` | Default lyrics timing shift in seconds. |

## License

MIT
