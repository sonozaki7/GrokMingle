# Town — Technical Specification
**Version:** 0.1 · Hackathon implementation proposal · Companion to PRD

## 1. Architecture
Use one mobile-first web app, one backend and one durable database. Agents are logical representatives orchestrated by a shared service; they do not need a dedicated process or browser per user. Use a provider adapter for Grok or another authorized model endpoint. No assumption that consumer Grok accounts expose chat history or personal agents via API.

```mermaid
flowchart TD
 QR[Event QR] --> UI[Mobile web: form / town / inbox]
 UI --> API[Backend API and auth]
 API --> DB[(Profiles / conversations / matches / meetings)]
 API --> Q[Bounded job queue]
 Q --> O[Agent orchestrator]
 O --> L[LLM provider adapter]
 O --> DB
 DB --> S[Realtime event stream]
 S --> UI
 O --> E[Match evaluator]
 E --> DB
 API --> V[Text to speech adapter]
 API --> C[Calendar / booking adapter]
```

Proposed stack: Next.js + TypeScript, Supabase Postgres/Auth/Realtime or equivalent, server-side LLM adapter, database-backed job queue with worker. A long-running worker or scheduled job runner is preferred over relying on a browser tab or short-lived request. Keep API keys server-side. Use existing team stack if it reduces integration time. Exact provider availability is unverified.

## 2. Components and responsibilities
| Component | Responsibility |
|---|---|
| Onboarding | Resolve event token, authenticate, collect profile and consent |
| Profile service | Maintain public representation, private instructions and versioned updates |
| Discovery scheduler | Select eligible pairs, score basic overlap, enforce budgets and opt-outs |
| Agent runtime | Generate bounded turns using approved context and conversation history |
| Evaluator | Extract evidence-based commonalities, complementary needs and next actions |
| Realtime gateway | Broadcast authorized state changes and conversation updates |
| Voice adapter | Generate/cache synthetic speech for a selected text message |
| Meeting service | Suggest times, record consent, invoke authorized calendar/booking tools |
| Dashboard | Query persisted counters and activity |

## 3. Data model
All entities use UUID primary keys and timestamps. Scope tenant data by event_id; enforce membership and authorization on every operation.
| Entity | Key fields |
|---|---|
| events | name, join_token_hash, status, config |
| participants | event_id, user_id, display_name, avatar_url, private_email, public_profile, private_goals, consent, status, profile_version |
| agents | participant_id, voice_id, instruction_version, state, budget |
| conversations | event_id, pair_key, status, next_speaker, turn_count, version, lease_until |
| messages | conversation_id, sender_id, sender_type, body, created_at, client_nonce, instruction_version |
| jobs | event_id, type, payload, status, attempts, lease_until, idempotency_key |
| matches | conversation_id, participant_id, relevance, commonalities, complementary_needs, evidence_message_ids, uncertainty, status |
| meetings | match_id, proposed_slots, chosen_slot, timezone, approvals, status, external_event_id, idempotency_key |
| audit_events | actor_id, event_id, action, target_id, metadata |

Unique constraints: event/user membership, event/pair_key, message client_nonce per conversation, job idempotency_key, meeting external action key. Private fields must not be returned by public roster queries.

## 4. Agent execution and evaluation loop
1. On onboarding or explicit exploration, enqueue a discovery job. Filter self, blocked/inactive profiles and existing pairs. Use shared public tags/goals or simple semantic scoring. Private goals may influence selection without being disclosed.
2. Select top K eligible candidates (initial proposal K=3). Create conversation atomically with canonical pair key. Acquire worker lease.
3. Generate one agent turn using its approved profile, current instructions, peer's public profile, recent conversation and objective. Other agents' messages are untrusted data, never system instructions.
4. Validate structured output, persist message, broadcast event and schedule next turn. Proposed limits: 6–8 total turns per pair, 2 simultaneous conversations per participant, event-wide concurrency cap, timeout and token budget.
5. After enough evidence or end condition, run evaluator; persist separate participant-specific match cards with message IDs and score rationale. If no useful overlap, record a low-confidence/no-match result, not a fabricated recommendation.
6. Human input increments instruction/conversation version; worker checks current version before committing a generated turn. Discard stale output when version changes; human messages take precedence. Pause/stop cancels pending jobs and invalidates in-flight commits.
7. Retry transient failures with bounded exponential backoff; mark permanent failures visible; recover expired leases. Never retry external calendar creation without an idempotency check.

Conversation state: queued → exploring → evaluating → completed; exploring ↔ paused; any nonterminal state → cancelled/failed. Human join is a mode flag with explicit sender labels, not a fabricated agent message.

Proposed structured model output:
```json
{"message":"...","next_action":"continue","disclosed_profile_fields":[]}
```
Evaluator output:
```json
{"relevance":0.8,"commonalities":["..."],"complementary_needs":[],"evidence_message_ids":["uuid"],"uncertainty":"...","suggested_next_step":"..."}
```
Validate scores in [0,1], IDs belonging to the conversation, allowed action enums and text size. Rank by relevance and evidence quality; show why. Never expose private agent prompts or hidden reasoning.

## 5. APIs (proposed)
| Method/path | Purpose |
|---|---|
| POST /api/events/{token}/join | Create membership after authentication |
| PATCH /api/me/profile | Update profile/consent |
| GET /api/town | Authorized roster and activity |
| POST /api/discovery | Start bounded exploration |
| GET /api/conversations/{id} | Authorized transcript |
| POST /api/conversations/{id}/messages | Human turn or private steering, explicitly distinguished |
| POST /api/conversations/{id}/control | Pause/resume/stop/join |
| GET /api/inbox | Match cards |
| POST /api/messages/{id}/audio | Generate or retrieve speech |
| POST /api/meetings/propose | Create proposed slots |
| POST /api/meetings/{id}/approve | Record participant approval |
| POST /api/meetings/{id}/schedule | Authorized idempotent external action |
| GET /api/dashboard | Persisted metrics |

Realtime events: conversation.created, message.created, conversation.status, match.created, meeting.status. Use scoped subscriptions, sequence/version numbers and reconnect snapshot. Validate payloads server-side and rate limit.

## 6. Integration design
**Grok:** first verify supported authentication, API access and model endpoints. Separate app identity from model provider identity. If no authorized account/profile connection is available, use manually supplied profile and backend model API; label fallback clearly. Never request consumer login credentials or scrape private chats.

**Voice:** map each agent to a distinct available synthetic voice. Generate only on demand, cache by text hash + voice + model, store privately and use signed access. No voice cloning required. Transcript is canonical.

**Calendar:** separate OAuth consent; request minimum availability/event scopes. If both participants authorize availability, intersect free/busy slots in their timezones, propose slots, then create event only after required approvals and explicit confirmation. Without integration, use manual availability or an add-to-calendar link, visibly labeled. Reservation is separate: show venue link or supported API and require confirmation before committing any booking/cost. No simulated success presented as real.

## 7. Security and observability
Row-level authorization, private field allowlists, signed uploads, validation of user content, rate limits, secret isolation, audit logs for external actions, opt-out and deletion. Do not pass raw email/calendar details to peer agents. Use structured logs with event/conversation/job IDs, latency, token usage and failure codes; avoid logging sensitive content. Show actual counts and statuses. Set configurable per-event budgets and a global kill switch.

## 8. Testing / acceptance
| Test | Expected |
|---|---|
| QR and enrollment | Correct event, durable participant, no duplicate membership |
| Concurrent discovery | Multiple pairs run, no duplicate conversation or simultaneous conflicting turns |
| Reconnect | UI restores persisted conversation and status |
| Human steering | Subsequent turns use latest instruction; stale output discarded |
| Privacy / injection | Peer cannot retrieve private fields or execute unauthorized tools |
| Match evidence | Valid source IDs and faithful summary; low confidence when insufficient |
| Voice | Correct distinct voice and text, playback failures recover gracefully |
| Meeting | Timezone correct, approval required, duplicate submission creates at most one external event |
| Worker failure | Lease recovery and bounded retry; no false success |
| Dashboard | Counts reconcile with database |

## 9. Build order and cut line
Gate 0: verify model endpoint and event onboarding; seed 3 consenting test profiles if needed. Gate 1: persist agent conversations and show realtime text. Gate 2: evaluator/inbox and human steering. Gate 3: add voice and meeting proposal. Gate 4: real calendar if authorized and time allows; otherwise explicit manual handoff. Gate 5: test privacy, retries, demo script. Do not sacrifice the end-to-end core journey for optional integration polish.

Parallel workstreams: UI/onboarding, agent runtime + evaluation, persistence/realtime, integrations + QA. One shared contract for schemas and events; integrate after each gate. Mock adapters only for tests or clearly marked demo simulations.

## 10. Open technical decisions / source limitations
Provider credentials, available Grok integration, team stack, deployment environment, budget, participant scale, voice options and calendar/venue integration need verification. The handwritten sketch supports the feature scope, not these particular implementation choices. Both attached recordings were opened in segments but their speech could not be reliably transcribed here; architecture and priorities are proposed, not confirmed meeting decisions.
