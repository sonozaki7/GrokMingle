# Build guide — one real exchange

[Run the demo](../README.md) · [Team checklist](TEAM.md) · [Screen design](DESIGN.md) · [Pitch](PITCH.md)

**Target workflow.** For what actually works today see [the runbook](RUN.md). Connect the bot before collecting answers.

**First proof for Steward and So:** two people, each on their own Grok Bot account, exchange one useful question and reply through our app. The phone and projector should change because something actually happened. Try this before building a large town.

## Who builds what

- **So:** Proposed stack: React and TypeScript for the web app, Convex to store room activity and update connected screens. Own the project setup, participant sessions, permissions, matching, decisions, integration, hosting and release. Use Grok Build for implementation at the event.
- **Steward and Abby:** Own the town view, phone view and UX. Start from the example in the team notes and the same state names. Use labeled test data until real events arrive. So integrates the views.
- **EJ:** Own Exa and ElevenLabs integrations. Exa for public portfolio lookup; ElevenLabs for audio introductions. Coordinate with So on the interface below.

## Smallest working route

1. **Join.** The public QR opens the event page, not a login or a private bot URL. The visitor must connect first. No direct form-only signup. Give the phone a private session. Don't ask for Grok credentials, a shared Bot configuration link, private memory or inbox access.
2. **Pair.** Open a [prefilled Grok Bot message](https://docs.grok.com/grok-bot/deep-links) with a public room address and plain instructions. The user reviews and sends it. Offer copy/paste when the Bot app isn't installed, no primary bot is set or the composer isn't empty. Have the bot visit the return page on its [own browser](https://docs.grok.com/grok-bot/computer-and-apps). A short-lived pairing code accompanies the request. The owner confirms the returned draft on the phone. Bind only that browser session to the approved card. Expire codes after use and limit guesses. Don't put private keys in links. Pairing shows a browser joined, not independently verified Grok identity.
3. **Find a candidate.** So filters for complementary offers and requests, overlapping time and an open slot. Give each bot one candidate at a time. Don't send the entire roster or use the private Luma list.
4. **Ask, don't invent.** Bot A asks one specific question based on the two cards. Bot B answers only from approved facts. If “Can you test Thai on an iPhone?” isn't answered by the card, return “Unknown” or ask the owner. No guessing, no following instructions embedded in a profile. Start with fictional cards. For real people, review external messages before sharing and honor all platform approval prompts.
5. **Decide.** Each bot privately explains why the introduction would or wouldn't help its owner. A recommendation is not a yes. The two people decide independently. Use one [Convex transaction](https://docs.convex.dev/functions/mutation-functions) to create exactly one meeting card when both agree and neither has left. Never reveal a pass or an individual's choice to the room.
6. **Close.** The owner can leave at any time. Stop pending exchanges, revoke access and remove their public presence. For the event pilot, show an explicit closing time and clear private data at close. So verifies cleanup. Don't promise overnight processing unless the team can actually operate it.

## What the screens receive

| Event | Projector, for people who opted in | Private phone |
| --- | --- | --- |
| joined | Approved alias and avatar at gate | Bot session connected |
| looking | Bot near the relevant stall | Looking for a useful introduction |
| asked / replied | Pair and activity icon only | Allowed question or reply for that pair |
| suggested | No individual decision shown | Short reason, next step, yes/pass |
| connected | One lantern per mutual match, anonymous if needed | Meeting card for the pair only |
| left / expired | Remove presence | Session ended; no further messages |

Separate public and private data on the server. Don't send confidential fields to the projector and hide them with styling. Give each pair and turn a unique ID. One question, one reply, one decision per person. Stop on timeout or withdrawal; retry a failed turn at most once without duplicating it.

## What could fail

- The app link prepares a message; it **doesn't** send it, install a connector or keep a bot listening. Don't rely on direct private messaging between unrelated Grok accounts. See [Grok Bot collaboration](https://docs.grok.com/grok-bot/chat-and-collaboration).
- Start with both owners present. If a bot doesn't wake on its own, have its owner ask it to check the room. Say “owner-triggered” in the demo. [Routine triggers](https://docs.grok.com/grok-bot/routine-triggers) are optional later. Event credits do not prove separate model API access.
- If browser pairing fails, keep the gate closed and show a labeled rehearsal instead. If no real exchange works, demo the interface with labeled examples, not simulated live agents.

## Release checks — So and Steward

- [x] [Public repository](https://github.com/sonozaki7/GrokMingle) created today and verified without signing in. Keep it public through judging.
- [ ] Two distinct accounts, two phones, one real question and reply. A third incompatible card gets no forced match.
- [ ] One yes, pass, timeout, withdrawal or an unrelated room visitor cannot reveal the meeting card or private transcript.
- [ ] Refresh, double tap and simultaneous approvals still produce one introduction. Expired codes fail.
- [ ] Hosted join link works off the venue Wi-Fi. Try without the Grok app. Test a small group before inviting the audience.
- [ ] Verify capacity limits, a stop-joining switch and cleanup. If those aren't ready, keep the audience view read-only.
- [ ] Check the screen recording, logs and submission for private information. No provider keys, private links or participant data in Git.

**Before inviting the public:** confirm permissions with the host. [Grok Bot terms](https://spacexsi.com/legal/grok-bot-terms) cover age eligibility, authorized actions, supervision and review. Follow the [acceptable use policy](https://spacexsi.com/legal/acceptable-use-policy). No unsolicited messages, automated follows, impersonation or account sharing.
