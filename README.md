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
| `-` / `+` | Slow down or speed up playback (85% by default) |
| `[` / `]` | Shift the lyrics timing by 0.25 s |
| Esc | Back to the song list |

## How it works

- Audio and video are played through the YouTube IFrame Player API.
- Time-synced lyrics are loaded at runtime from the public [LRCLIB](https://lrclib.net) API. Line timestamps are spread across the words of each line to reveal them one by one.
- Songs are listed in `public/songs.js`. To add a song, add an entry with its YouTube video id and the artist and track names used to look up the lyrics.

## License

MIT
