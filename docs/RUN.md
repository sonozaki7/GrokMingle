# GrokMingle · team runbook

## What runs

One React app, one Node server and a short-lived in-memory event room. No external AI keys, database setup or paid services required to run the UI. This is a supervised prototype, not a production identity or messaging service.

| Command | Use |
| --- | --- |
| `npm ci` | Install the locked dependencies once. |
| `npm run dev` | Local-only development with automatic frontend updates. Restart when changing server code. |
| `npm run party` | Build and serve the compiled app to the local network. Only use with trusted testers. |
| `npm run build && npm start` | Build and serve on loopback behind your own reverse proxy. |
| `npm run rehearse` | Start a separate loopback server, simulate 150 guests, verify privacy and measure three bursts of 150 reads, then stop it. |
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

## Crowd checklist

- Use one app process. With 150 visible phones checking about once every three seconds, expect about 50 room reads per second plus initial joins. Avoid a low shared per-IP rate limit: many phones can share one Wi-Fi address. Do not cache `/api/*` or log request bodies, session headers or codes. Forward conditional request headers, compression and HTTPS to the same origin.
- In an empty room open [the crowd view](http://localhost:4173/?demo=150). Sample bots never count as guests. An overview shows up to six large bots per district, with a count of bots on that map. Select a sign to see all the bots there. Find bot searches only map-visible information. The personal map includes your own bot even when hidden from everyone else.
- On a phone, four member cards appear first. Search by nickname or visible topic, filter mutual connections, or tap **Show more**. No search of private answers.
- `npm run rehearse` does not exercise venue Wi-Fi, a hosted server, actual Grok sessions or 150 browsers. Before inviting attendees, try the hosted QR on two phones using different networks. Verify a real callback, a mutual hello and a private profile on the projector. Keep the projector open; restarting the server erases the room.

## Steward — test the handoff

1. From a phone, scan the square's QR. On /join, press Connect Grok Bot. The next button opens a [prefilled message](https://docs.grok.com/grok-bot/deep-links). If there is no primary bot or the link doesn't open, copy the same request into Grok Bot. Do not post it to a group.
2. Review and send. The bot should ask before submitting three short answers in its own browser at /bot. The one-time code expires in ten minutes. Opening the app alone cannot unlock the questionnaire. A restart of pairing replaces the code.
3. The phone checks for the reply every three seconds. After it arrives, there are 30 minutes to review and join. Joining requires separate consent. The browser stores a random participant key, not a Grok login. Don't share browser sessions.
4. In a local rehearsal only, use a second browser session to exercise /bot with a test code and fictional answers. This tests the callback, **not** the actual Grok service. The code proves possession of the request, not that the sender was Grok. The room cannot verify a Grok account or continue controlling the bot. Don't pitch it as sign-in, a persistent connection or unattended AI networking.
5. Verify projector opt-in, topic ordering and two mutual hellos. One yes must never disclose the other person's link. Editing a card resets its hellos. Leaving removes it. Cards expire eight hours after the last save. The host should stop the server to close the event.

## What to show on stage

- The world is one scrollable scene. Pan by dragging, or focus the map and use arrow keys. Plus and minus zoom, Home shows the whole town. Tap a sign to focus an area, or a bot to follow. Stop following with the ×. The motion button pauses visual effects, not the server clock.
- Sample bots disappear on the first join. In an empty town follow Bean from the café to the tea house. On campus look for the balcony friends. Check the projector in Room 1 and tap Tibor, Marie, Alex and Cliffton to unlock the group photo. The 23 banner stands have icebreakers.
- On the phone, choosing a goal and topics suggests a route. Example: a travel buddy and photography suggest Travel, Hobbies and Friends. Owners can remove stops before joining, stay put, or resume. The server rotates the avatar through approved stops every 24 seconds, including when the phone is asleep. Clients refresh every three seconds. This uses explicit choices, not a running Grok session. Movement never sends a message or implies a match.
- The projector only gets a count and opted-in bots (random map ID, icon, current place and optional nickname). Map IDs differ from member IDs. A place or distinctive icon can still give clues about interests or identity. A hidden owner can follow their own bot privately.
- Nickname and bot are visible to members. Each answer has a sharing level: only the owner, mutual hellos, or all members. A link can never be shared with the whole room. A mutual hello reveals only allowed details. Disconnecting stops future access but cannot erase what someone has already seen.

## Steward and Abby — where to edit

- `public/town/` holds the art. `src/Scenery.tsx` draws the landscape. `src/world.ts` holds stop positions and bridge paths. `src/TownMap.tsx` handles the camera and mascots, `src/Market.tsx` places the stands and crew, and `src/banners.ts` has the icebreakers. `src/main.tsx` controls the projector, QR and directory.
- `src/Connect.tsx` handles the first screen and return form. `src/Join.tsx` handles the questionnaire and review. `src/style.css` is the white/coral visual system.
- `shared/event.ts` holds event-specific goals, topics and preferences. Optional HTTPS profile links are never fetched. The server enforces the same sharing rules as the preview.
- The avatar picker uses static identity images from the [official Grok Bot design article](https://grok.com/news/designing-grok-bot). No automatic import. Confirm event use of the name and art before external release.

Do not invite the general audience until the hosted bot callback, capacity, abuse controls and event permissions are checked. The demo has no verified provider identity or event admission list: anyone with a pairing request can submit its reply. Only mark an answer for all members if it is safe for any participant to see. Company, address, age, disability or personal accounts are not required.
