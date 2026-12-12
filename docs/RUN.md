# GrokMingle starter · team runbook

## What runs

One React app, one Node server and a short-lived in-memory event room. No external AI keys, database setup or paid services required to run the UI. This is a supervised prototype, not a production identity or messaging service.

| Command | Use |
| --- | --- |
| `npm ci` | Install the locked dependencies once. |
| `npm run dev` | Local-only development with automatic frontend updates. Restart when changing server code. |
| `npm run party` | Build and serve the compiled app to the local network. Only use with trusted testers. |
| `npm run build && npm start` | Build and serve on loopback behind your own reverse proxy. |
| `npm test` | Check consent, visibility, expiry, pairing, edits and mutual hellos. |

Default port 4173. Stop with Ctrl+C. A restart clears all cards, draft requests and hellos. Do not load-balance across processes; each process has a separate room. Static hosting of dist alone does not run the API.

## So — HTTPS handoff

Put the Node service behind your HTTPS host. Forward both page paths and /api to this same service. Set PUBLIC_ORIGIN to the actual externally reachable HTTPS origin, not a path or a bot secret. A local reverse proxy can use:

```sh
npm run build
PUBLIC_ORIGIN=https://your-event-host.example PORT=4173 npm start
```

Replace the example address before use. The projector gets its QR from the server, not an arbitrary browser Host header. Re-download the QR when changing hosts. Treat the local HTTP version as a test with fictional details only.

## Optional integrations — Exa and ElevenLabs

GrokMingle supports optional sponsor integrations that enhance the experience when API keys are provided. The core join → pair → mutual-match flow works without them.

| Variable | Purpose | Required |
| --- | --- | --- |
| `EXA_API_KEY` | Exa API key for fetching project highlights from attendee-supplied URLs | No |
| `ELEVENLABS_API_KEY` | ElevenLabs API key for text-to-speech and speech-to-text features | No |
| `ELEVENLABS_VOICE_ID` | Custom ElevenLabs voice ID (defaults to multilingual stock voice) | No |

**Privacy rules:**
- Exa only fetches URLs the attendee explicitly enters. It never searches by name or infers identity.
- Fetched highlights are shown to the owner first so they can review/clear before sharing.
- ElevenLabs audio plays privately on the phone view only. The same text is always visible on screen.
- API keys are never sent to the browser. The `/api/capabilities` endpoint reports only which integrations are configured (boolean), not the keys themselves.

To enable integrations locally:

```sh
npm run build
EXA_API_KEY=your-exa-key ELEVENLABS_API_KEY=your-elevenlabs-key npm start
```

## Steward — test the handoff

1. From a phone, scan the square's QR. On /join, press Connect Grok Bot. The next button opens a [prefilled message](https://docs.grok.com/grok-bot/deep-links). If there is no primary bot or the link doesn't open, copy the same request into Grok Bot. Do not post it to a group.
2. Review and send. The bot should ask before submitting three short answers in its own browser at /bot. The one-time code expires in ten minutes. Opening the app alone cannot unlock the questionnaire. A restart of pairing replaces the code.
3. The phone checks for the reply every three seconds. After it arrives, there are 30 minutes to review and join. Joining requires separate consent. The browser stores a random participant key, not a Grok login. Don't share browser sessions.
4. In a local rehearsal only, use a second browser session to exercise /bot with a test code and fictional answers. This tests the callback, **not** the actual Grok service. The code proves possession of the request, not that the sender was Grok. The room cannot verify a Grok account or continue controlling the bot. Don't pitch it as sign-in, a persistent connection or unattended AI networking.
5. Verify projector opt-in, topic ordering and two mutual hellos. One yes must never disclose the other person's link. Editing a card resets its hellos. Leaving removes it. Cards expire eight hours after the last save. The host should stop the server to close the event.

## Steward and Abby — where to edit

- `public/town/` has the square and four town crew sprites. `src/Market.tsx` positions the stands, characters and nameplates. Edit `src/banners.ts` for banner names and questions. `src/main.tsx` controls the square, QR and member directory. Sample bots are labeled and disappear after the first signup.
- `src/Connect.tsx` handles the first screen and return form. `src/Join.tsx` handles the questionnaire and review. `src/style.css` is the white/coral visual system.
- `shared/event.ts` holds event-specific goals, topics and preferences. Optional HTTPS profile links are never fetched. The public square receives only the count and selected nicknames, icon choices and random IDs.
- The avatar picker uses static identity images from the [official Grok Bot design article](https://grok.com/news/designing-grok-bot). No automatic import. Confirm event use of the name and art before external release.

Do not invite the general audience until the hosted bot callback, capacity, abuse controls and event permissions are checked. The demo has no verified provider identity or event admission list: anyone with a pairing request can submit its reply. All joined participants can see approved card answers. Company, address, age, disability or personal accounts are not required.
