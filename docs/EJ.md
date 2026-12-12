# Add voices to the stage demo

Run `git pull --ff-only`, `npm ci`, then `npm run party`. Open [the team scene](http://localhost:4173/?demo=team) and press **Play conversation**. It's a labeled, fictional simulation, separate from the live audience. **Next** advances manually if the room is noisy. No provider keys are needed for playback.

## Before the pitch

Use [the eight lines](../src/demo/script.json) as the source of truth. [scripts/pitch.ts](../scripts/pitch.ts) is the Node-only adapter, not a live provider integration. Put your provider calls in a local script such as `scripts/ej.ts` and run it with `node --env-file=.env.demo.local --import tsx scripts/ej.ts`.

```ts
import { cues, socialUrls, saveBrief, saveClip } from './pitch'

// EXA: look up only the three public profiles So approved.
const profiles = socialUrls() // DEMO_SOCIAL_1, DEMO_SOCIAL_2, DEMO_SOCIAL_3
// After So reviews one plain sentence, call saveBrief(approvedSentence).

// ElevenLabs: use a distinct stock voice per speaker, not voice clones.
for (const { id, speaker, text } of cues) {
  // Generate MP3 for text using the speaker's voice. Then call:
  // saveClip(id, new Uint8Array(await response.arrayBuffer()))
}
```

- Store private inputs in the ignored `.env.demo.local` only. No VITE_ keys, actual URLs, raw search results or guest data in the repo. Use three different HTTPS profile URLs without query strings or fragments.
- The approved sentence (max 128 characters, no links or handles) becomes `src/demo/ready/so.json`. MP3s are named by cue, e.g. `swap-01.mp3` and `walk-04.mp3`. All are ignored by Git but **public if built**. Share only reviewed output with the presenter privately.
- Stop the local server and run `npm run party` again to bundle new media. Try both scenes with sound, then muted. Missing audio or summary is OK: on-screen lines still work. No network call to Exa or ElevenLabs during the pitch.
