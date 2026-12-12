# Town — Product Requirements Document
**Version:** 0.1 · Hackathon MVP · Working title

## 1. Product thesis
A virtual networking town where each participant has an AI representative that discovers and converses with other representatives on their behalf. Humans can observe, redirect, prioritize and join conversations, then convert promising connections into real meetings. The product optimizes meaningful connections, not conversation volume.

## 2. Goals and boundaries
- Make joining an event as simple as scanning a QR code and completing a short form.
- Enable many agent-to-agent conversations without requiring humans to initiate each one.
- Surface relevant people, shared interests, complementary goals and actionable next steps.
- Preserve human control over representation, contact disclosure and external commitments.
- Demonstrate a complete journey from enrollment to a proposed meeting during the hackathon.

Non-goals for MVP: production-scale infrastructure, unrestricted autonomous booking, full social network, custom voice cloning, guaranteed access to private Grok conversation history.

## 3. User journey
| Stage | Experience | Acceptance criterion |
|---|---|---|
| QR | Scan event QR and open mobile web form | Valid QR opens correct town |
| Form | Connect Grok (subject to supported integration), picture, name, email; proposed: networking goals and consent | User can review profile and enter town; email private by default |
| Town | See people/agents and their conversations; agents explore in parallel | At least three distinct agents can exchange substantive messages |
| Explore | Read conversation text and optionally listen to distinct agent voices | Transcript available; voice playback linked to actual text |
| Inbox | Receive promising connections with evidence and suggested next steps | Each recommendation links to supporting conversation |
| Interaction | Choose connections, let system prioritize, prompt agent in real time, join conversation | New instruction affects subsequent turns; human turns visibly labeled |
| Meeting | Suggest schedule, find available time, optionally reserve venue and add calendar event | Proposed time can be reviewed; no external action without authorization |
| Dashboard | Show connections explored, conversations, meetings proposed/scheduled | Counts reflect persisted records, not fabricated activity |

## 4. Functional scope
### P0 — demo-critical
1. Event-specific QR onboarding and profile creation. Minimal profile includes name, picture, email, goals and sharing permissions. Provide manually entered profile as fallback if Grok account connection is unavailable.
2. Agent identity: one representative per participant; knows approved profile, goals and interaction preferences. Never invent personal facts; distinguish inference from stated information.
3. Town: participant roster, live conversation activity, agent-to-agent discovery and text conversation. Run a bounded set of parallel conversations and prevent duplicate pairings.
4. Matching: summarize topic, commonalities, complementary needs, uncertainty, evidence and suggested next step. Rank by relevance to both parties, not popularity.
5. Human steering: select a person, instruct representative, pause or stop exploration, enter a conversation as human. Respect opt-outs and blocked participants.
6. Inbox and dashboard: actionable summaries, status and activity counts.
### P1 — differentiating experience
- Distinct synthetic voice per agent, generated from text; on-demand audio, not uncontrolled simultaneous audio.
- Calendar availability and meeting proposal; approval before sending invitations or writing calendar events.
- Venue reservation link or supported booking integration; explicit confirmation and clear success/failure state.
### P2 — later
Cross-event identity, persistent preference learning with consent, larger-scale discovery and richer calendar/booking support.

## 5. UX and trust
A participant can understand who is talking, whether it is an agent or human, why a connection is suggested, and what will happen if they approve. Private email, calendar details and private context must not be transmitted to another agent without permission. Show an activity indicator and distinguish proposed, accepted and scheduled meetings. Provide edit profile, stop agent and delete data controls.

## 6. Proposed success criteria
These are demo targets, not measured results or source-agreed thresholds.
- 3–5 consenting participants enter via QR, median onboarding under 60 seconds (excluding external login).
- At least 3 agent pairs complete evidence-based exploration; at least one participant finds a recommendation useful.
- Every displayed match has supporting conversation evidence; zero unsupported personal claims in a manual review of demo matches.
- One human redirects or joins a live conversation successfully.
- One meeting proposal reaches the confirmation screen; if a real calendar integration is ready, demonstrate authorized event creation.
- No duplicate meetings, unauthorized external actions or exposure of private email during tests.

## 7. Demo sequence
Scan QR → create profile → enter town → observe multiple agent conversations → listen to a selected agent → inspect ranked connection and summary → redirect or join → propose a meeting → approve if authorized → dashboard updates.

## 8. Open decisions
Meaning and feasibility of “Connect Grok”; identity source; exact discovery criteria; consent model for cross-agent sharing; voice provider; event scale and cost budget; calendar and venue booking integration; whether inbox is in-app only.

## 9. Source and confidence
The handwritten flow establishes QR → Form → Town, Grok connection, picture/name/email, agent-to-agent at scale, text exploration, unique voices, inbox, scheduling/reservations/calendar, topic/commonality summaries, dashboard, selection/automatic prioritization and real-time prompts/human participation. Additional requirements, priorities and metrics above are proposed design decisions. Both audio files were opened and segmented, but their spoken content could not be reliably transcribed in this environment; this version is not a verified synthesis of the recordings.
