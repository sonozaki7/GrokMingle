# GrokMingle · team and event notes

[Run the demo](../README.md) · [Current behavior](RUN.md) · [Design](DESIGN.md) · [Pitch](PITCH.md)

Grok Bot Hackathon · Chiang Mai · 12 December 2026

**[Team rule](../AGENTS.md): human contributors only.** Prefer Grok as a tool, never an author. Use your own GitHub-linked email. Run `npm ci` once after pulling to enable commit and push checks. Existing custom hooks are preserved; chain the two checks manually in that case. Team members: send a pull request with human-authored commits. The GitHub check must pass before merging to main. The owner can push directly.

These are planning notes, not a list of shipped features. The prototype uses a local Node server. Bot-to-bot conversations, verified bot identity, automatic avatar import and sponsor services are not live.

## Why we're building this

We came to a room full of people we'd love to meet, then spent the day staring at our laptops. At 6 pm we'll know our teammates. Who else did we miss?

We're throwing an afterparty for our bots. **GrokTown** is a sunny Chiang Mai market where each visitor sends their own Grok Bot to find someone worth meeting. The bot asks a question a profile alone can't answer. Both people get a reason to say hello, and they choose whether to connect.

**Example:** So built a prototype and needs someone to try it in Thai. Maya can test it but needs help getting her own demo online. Their bots find out both have 15 minutes after the pitches. Each phone gets the same suggestion: *“Swap a Thai walkthrough for deployment help by the coffee table?”* If both say yes, their phones show a matching lantern and meeting spot. If either passes, no meeting card is created. This is an example, not a recorded match.

## Start here — four people, one demo

These are starting assignments so we can work in parallel. So owns the final integration, production code and hosting. Tell the team before editing someone else's area.

| Who | Owns | Do this first |
| --- | --- | --- |
| **[So](https://github.com/sonozaki7)** | Backend, Convex integration | Set up the app and Convex, then give everyone one shared test room and a working preview address. [Build guide](BUILD.md) |
| **Steward** | Town design and UX (with Abby) | Mock the town screen and test the bot handoff. [Town brief](DESIGN.md#steward-and-abby--the-town) |
| **[Abby](https://github.com/abhsu8)** | Town design and UX (with Steward), phone experience, story, presentation and audience onboarding | Mock the join and introduction screens. Ask a first-time visitor to try them without coaching. [Phone brief](DESIGN.md#abby--the-phone) · [Pitch guide](PITCH.md) |
| **[EJ](https://github.com/eunej)** | Exa integration, ElevenLabs integration | Integrate sponsor APIs: Exa for public portfolio lookup and ElevenLabs for audio introductions. [Sponsor tracks](PITCH.md#where-the-sponsors-fit) |

## What we need to finish

### So
- [ ] Pick the app structure and tell everyone which files they own. Give Steward and Abby sample data so design needn't wait for the bots.
- [ ] Save the approved introductions, messages and decisions privately. Send only safe activity signals to the town.
- [ ] Connect both screens, check access controls, host the preview and give Abby the final join link.
- [ ] Own the final release, submission check and decision on whether the afterparty stays open.
- [x] [Public repository](https://github.com/sonozaki7/GrokMingle) created today and verified without signing in. Keep it public through judging.

### Steward
- [ ] Work with Abby on town design and UX: colors, type, icons and button styles.
- [ ] Build the town view with Abby. Show arrival, conversation, waiting and a mutual introduction.
- [ ] Test joining from a real phone and a separate bot account. Make the manual option work if the app link fails.
- [ ] Test two phones with So. Verify a pass or a single yes never reveals contact details.

### Abby
- [ ] Own the join form, sharing preview, introduction card, yes/pass controls and meeting card.
- [ ] Work with Steward on town design and UX. Check the projector view with real activity.
- [ ] Confirm submission instructions and branding permission with the organizers. Recruit two willing testers and check permission to show their example.
- [ ] Prepare the pitch, QR code, readable short address and backup. Run two timed rehearsals with everyone.

### EJ
- [ ] Integrate Exa: with permission, find a relevant project on a public portfolio and link the source beside a specific conversation starter. Don't infer identity or expertise from a name.
- [ ] Integrate ElevenLabs: a private, short Thai or English audio introduction with the same text visible. Use a stock voice.
- [ ] Test both integrations end-to-end with the team. Deliver fallback behavior if the APIs are unavailable.

## Today's finish line — ICT (Chiang Mai time)

| Target | What should work |
| --- | --- |
| 10:30–12:30 | **Sprint 1.** Confirm the bot connection route, agree on screen data, show a first town and phone mockup. |
| 12:30–13:15 | **Lunch.** |
| 13:15–15:00 | **Sprint 2.** One pair goes from joining to an introduction on two phones. Try a pass, a match and a reconnect. Test the hosted version on phone data. |
| 15:00–15:25 | Rehearse the 3-minute pitch, record a backup and check the submission requirements. |
| 15:25–15:30 | Fix blockers only. So confirms the submitted version and working link. **Code freeze at 15:30.** |
| 15:30–17:15 | **Pitches** — 3 minutes per team, strictly timed, including setup. |
| 17:15–17:45 | Jury deliberation. |
| 17:45–18:00 | Jury feedback, winners and goodbye. |

**Success is one useful introduction that both people actually want.** The audience launch is the surprise, not a dependency. Keep the town lightweight. Skip automatic X messages, calendar booking and overnight automation today.

## Official rules

1. Use Grok Bot / Grok Build for your project.
2. Code must be on a **public** repo; code and repo not created before today.
3. All code must be written today; no prepared code or assets are permitted.
4. Last code and project submission is **3:30 PM ICT**; pushing changes after that disqualifies.
5. Only submitted projects count and can be voted on.
6. To qualify for a specific sponsor track, build a project that uses that provider's tools.
7. Organizers reserve the right to disqualify teams who violated the rules, even after awarding winnings.

Teams: 2–4 people per team, 30 teams total.

### Pre-submission checklist

- [x] [Public repository](https://github.com/sonozaki7/GrokMingle) created today and verified without signing in. Keep it public through judging.
- [ ] Confirm the submission link and all required fields with the host.
- [ ] Verify the working demo link is accessible from outside the venue Wi-Fi.
- [ ] No credentials, private links or personal data in the repo.

## Judging criteria

| Criterion | Score | What judges look for |
| --- | --- | --- |
| **Creativity** | 1–5 | How original the idea is, separate from how finished it looks. |
| **Usefulness** | 1–5 | Whether the project would actually help someone. |
| **Demo** | 1–5 | What the team actually shows in the 3-minute pitch. |

Use fresh work made at the event. Do not commit credentials, ticket links, the guest list, private conversations or personal contact details. The [official event page](https://luma.com/exh101mk) lists teams of 2–4 and a 3-minute pitch. Follow the host's live instructions if the schedule changes.
