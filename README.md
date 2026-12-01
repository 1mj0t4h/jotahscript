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
| Letters | Type the current word |
| Space | Go to the next word |
| Backspace | Delete the last letter |
| Enter | Play / pause |
| ← / → | Go back / forward 3 s |
| Ctrl + R | Restart the song |
| Ctrl + Y | Wait mode: pause the song until you type the word being sung (on by default) |
| `-` / `+` | Slow down or speed up playback |
| Esc | Back to the song list |

Typing ahead of the song jumps playback to the word you just finished, so you always hear it as you complete it.

## Accounts and ranking

Login (Google or a magic link by email), player stats and the public ranking use Firebase (project `jotahscript`).

- `public/firebase-config.js` holds the public web config.
- `firestore.rules` only lets players write their own `users/{uid}` document, one finished song at a time (at most once a minute), with a streak that grows by one day at most and a score between 0 and 1000.
- Score of a song (0–1000) = green letters ÷ letters in the song × time index (how long the lyrics last ÷ how long it took to type them, max 1).

Deploy the site to https://jotahscript.web.app and the rules with `npm run deploy` (needs `npx firebase-tools login`).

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

The title and artist are read from the video, and the synced lyrics are looked up automatically. Prefer the official audio upload from the artist or label (or the auto-generated "Artist - Topic" upload), and set `artist` and `track` explicitly.

Optional fields:

| Field | Description |
| --- | --- |
| `artist`, `track` | Override the detected names when the lyrics are not found. |
| `language` | Label shown on the song card. |
| `offset` | Default lyrics timing shift in seconds. |

## Legal and content

jotahscript is an open, non-commercial project made for learning and fun. It is not affiliated with, endorsed by or sponsored by any artist, record label, YouTube or LRCLIB.

- **No third-party content is stored in this repository.** It only contains code and a list of YouTube links (`public/songs.js`).
- **Audio and video** are played with the official [YouTube IFrame Player API](https://developers.google.com/youtube/iframe_api_reference), from the uploads hosted on YouTube. The player stays visible on the page; nothing is downloaded, recorded or extracted. Use of the player is subject to the [YouTube Terms of Service](https://www.youtube.com/t/terms).
- **Lyrics** are requested at runtime by the visitor's browser from the public [LRCLIB](https://lrclib.net) API and are never saved by this project. Lyrics remain the property of their songwriters and publishers.
- **Thumbnails** are loaded directly from YouTube.
- When adding songs, link the official upload from the artist or label whenever possible.

If you own the rights to any content shown here and want it removed, please [open an issue](https://github.com/1mj0t4h/jotahscript/issues) and it will be taken down promptly.

## License

The source code is released under the [MIT License](LICENSE). The license covers only the code in this repository. It does not cover songs, lyrics, videos, thumbnails or any other third-party content, which belong to their respective owners.
