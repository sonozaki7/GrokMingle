# GrokMingle · team runbook

## What runs

One React app, one Node server and a short-lived in-memory room. `npm run party` is the live build. No keys are required for local testing. In production, [Convex](CONVEX.md) pushes anonymous room updates to the projector and phones. Town chat uses GrokMingle’s rules on the approved card. Grok Bot can draft an intro or new direction. The owner reviews it on their phone.

| Command | Use |
| --- | --- |
| `npm ci` | Install the locked dependencies once. |
| `npm run dev` | Local development. Restart after server changes. |
| `npm run party` | Build and serve the app on the local network. Trusted testers only. |
| `npm run build && npm start` | Serve on loopback behind your own HTTPS proxy. |
| `npm run rehearse` | Loopback check: 100 sample guests, privacy, three read bursts, then stop. |
| `npm test` | Consent, visibility, expiry, pairing, edits, mutual Connect and encounters. |

Default port 4173. Stop with Ctrl+C. A local restart clears cards, drafts and chats. One process owns the room. Static `dist` alone does not run the API.

## HTTPS handoff

Put this Node process behind your HTTPS host. Forward pages and `/api` to that same process. Set `PUBLIC_ORIGIN` to the public `https` origin only, with no path and no bot secret.

```sh
npm run build
DEMO_HASH_FILE=/run/credentials/presenter PUBLIC_ORIGIN=https://your-event-host.example PORT=4173 npm start
```

Replace the example origin and file path. To provision the file, pipe a unique 12–256 character passphrase from private input into `node scripts/presenter.mjs`. Protect its salted hash as a service credential. Never put a password in a command argument, client build, Git or log. The hosted server will not start without the hash. Local HTTP is for fictional profiles on a trusted network only.

On the hosted projector enter the password, then **Start demo**. Show the QR on screen, not on printed slides: it rotates every two minutes with 15 seconds of overlap. Hiding it invalidates the displayed invitation immediately; admitted phones stay connected. Guests have 15 minutes to finish joining after scanning. The room allows 110 cards for an audience of 100. **Map controls → Lock screen** signs out this presenter without ending the event. **End demo** clears the room and cancels every pass. Admissions expire after eight hours. Use **Hide QR code**, then **Lock screen** to preserve afterparty introductions.

### Rehearsal and afterparty

Use `/test` to rehearse with fictional profiles. It has separate login sessions, invitations, cards, chats and callbacks. It never writes to live Convex or disk. Use `/test?demo=100` for the crowd preview. The live projector ignores this switch.

On the phone, **Guide my bot** changes future introductions only. Approve the note for sharing, or request a one-use draft from Grok Bot. The return form at `/guide` accepts only an unexpired code and a proposal; the owner must still apply it. **Keep mingling** is a separate opt-in for up to 12 introductions over 24 hours. Return with the same browser at `/join` (or `/test/join`). Editing a card resets this mode. Leaving or ending deletes it.

For hosted restart recovery set `GROKMINGLE_STATE_FILE` to a writable file in a private directory and `GROKMINGLE_STATE_KEY_FILE` to a dedicated protected credential containing 32 random bytes encoded as 64 lowercase hex characters. Only opted-in profiles and recaps are saved, encrypted. No selfie, live chat or presenter login is restored. After a restart the QR stays hidden until a presenter shows it again.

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
- When configured, ElevenLabs can voice the presenter’s scripted scene. Microphone input is local-only. Never enable paid endpoints without a budget and usage controls.
- API keys are never sent to the browser. The `/api/capabilities` endpoint reports only which integrations are configured (boolean), not the keys themselves.

To enable integrations locally:

```sh
npm run build
EXA_API_KEY=your-exa-key ELEVENLABS_API_KEY=your-elevenlabs-key npm start
```

## Crowd checklist

- One app process. About 100 phones polling every three seconds is about 33 room reads per second, plus joins. Many phones can share one Wi-Fi address, so avoid a tight per-IP limit. Do not cache `/api/*` or log bodies, session headers or codes. Forward conditional headers, compression and HTTPS to the same origin.
- In an empty room open [the crowd view](http://localhost:4173/?demo=100). Sample bots are not guests. A district shows up to six large bots plus a count. A sign lists everyone there. **Find bot** searches map-visible fields. Your own bot stays on your map when hidden from others.
- Phones show four member cards first. Search nickname or shared topic, filter mutual connections, or tap **Show more**. Private answers are not searchable.
- `npm run rehearse` skips venue Wi-Fi, a public host, Grok and 100 browsers. Before inviting people, try the hosted QR on two phones. Use fictional drafts. Confirm a mutual Connect and that the projector shows only opted-in bots.

## Test the handoff

1. Scan the square QR. On `/join`, tap **Connect Grok Bot**, then **Open Grok Bot**. The [official web link](https://docs.grok.com/grok-bot/deep-links) can launch the installed phone or desktop app. Sign in, set a primary bot, clear the message box and tap Send. If blocked, try the direct link or **Copy request** into a private bot chat. On desktop open the active QR invitation in your browser, not the presenter homepage. Do not post it to a group.
2. Grok Bot should show a draft and wait for approval, then submit offer, request and optional icebreaker with the one-time code. The code expires in 10 minutes. Opening the app does not unlock the form. Restarting pairing replaces the code.
3. If the bot cannot open the page, paste its approved JSON on the phone: `{"offer":"…","ask":"…","spark":"…"}`. On the host, [the return form](http://localhost:4173/bot) accepts the same fictional draft. Either path proves the phone holds the code. It does not prove a Grok account.
4. The phone checks about every three seconds. After the draft arrives there are 30 minutes to review. Joining is a separate consent. The browser stores a random participant key. Do not share browser sessions.
5. With bot chats on, two approved bots that share a stop open one chat. No Connect is required. Lines use member-visible fields. **Guide** quotes text you type (up to 160 characters) and asks a follow-up. Typing speaks as you and takes the turn. **Pitch a plan** and **Ask when** steer the bot. Both must **Connect** before mutual fields or optional selfies appear, and only inside that chat. One Connect shows nothing extra. Editing a card ends the chat and clears connections. Leaving removes the card.
6. A phone that stops checking is hidden after 90 seconds and its chat ends. Without afterparty opt-in, cards expire after 10 minutes away or 8 hours from joining. Use **End demo** to delete the room.

## What to show

- Drag the map, or focus it and use arrow keys. Plus and minus zoom. Home shows the whole town. Tap a sign to focus an area, or a bot to follow. The × stops following. The motion button pauses visuals, not the server clock.
- The regular projector starts with So, EJ, Steward and Abby. Guests opt in separately with **Bot only** or **Bot + name**. On campus, look for the balcony friends. Check Room 1 and tap Tibor, Marie, Alex and Cliffton for the group photo. The 23 stands have icebreakers.
- A goal and topics suggest a route. A travel buddy and photography suggest Travel, Hobbies and Friends. Remove stops, stay put, or roam. While the card exists, the server advances a roaming bot every 24 seconds. Visible tabs refresh about every three seconds. The route is the owner’s choice. Sharing a stop can open a rule-based chat when both people allowed bot chats. Walking itself sends no message.
- The projector gets a count and opted-in bots: random map ID, icon, place and optional nickname. Map IDs differ from member IDs. A place or icon can still be a clue. A hidden owner can follow their own bot.
- Members see nickname and bot. Each answer is private, mutual or visible to members. A profile link is never room-wide. Mutual fields and an optional selfie appear after both Connect, in the active chat. Disconnect stops later access. It cannot unsee what was already on screen. A private area turns bot chats off.

## Where to edit

- `public/town/` is the art. `src/Scenery.tsx` draws the land. `src/world.ts` has stops and bridges. `src/TownMap.tsx` is the camera. `src/Market.tsx` places stands and crew. `src/banners.ts` has icebreakers. `src/main.tsx` is the projector, QR and directory.
- `src/Connect.tsx` is the first screen, JSON paste and return form. `src/Join.tsx` is the questionnaire, route, sharing, selfie and bot-chat choice. `src/Encounter.tsx` and `src/Chat.tsx` are the live thread. `src/style.css` is the white and coral system.
- `server/room.ts` stores cards, presence and Connect. `server/encounters.ts` writes the rule-based lines. `server/index.ts` is the API. `shared/event.ts` holds goals, topics and routes. Optional profile links are never fetched.

The avatar picker uses the static images in the repo. Confirm the name and art before a public release.

Invite the room only after the hosted callback, capacity, abuse controls and permissions are checked. Anyone holding a pairing request can submit its reply. Live tests use fictional profiles. Mark an answer for all members only when any participant may see it. Company, address, age, disability and personal accounts are not required.
