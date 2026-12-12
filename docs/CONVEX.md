# Convex · live town updates

**One room, one QR.** Use the usual presenter page, not the Convex dashboard, for the audience. Join two test phones with the current QR and opt both into the map. Open Map controls. A one-sided Connect does not light a lantern. A mutual connection counts once; undoing it or leaving removes it. End demo to revoke the QR and close the stream.

The Node service controls admission, Grok Bot handoff, matching, private cards and conversations. Convex broadcasts changes to the projector and joined phones. A change prompts each screen to fetch its own authorized view. Ordinary refreshes remain active for movement, presence and fallback if the network drops.

Convex stores only a random event channel, revision, timestamp, active mutual count and closed flag. Neither profiles nor chats, photos, one-time codes, contacts, participant IDs or passwords are published. A lantern requires both participants to be active and opt into the map. Closed events stop returning a value immediately when the close event arrives. Rows expire after three minutes on close or nine hours if the host disappears. The room itself remains in memory and does not survive a Node restart.

## Release notes

- Normal builds use `npm ci`, `npm test` and `npm run build`. No Convex account is needed for local UI work. Do not expose signing keys in Vite.
- Deploy functions from the repository root with the project owner’s authenticated Convex CLI. Confirm the selected team, project and production URL with `npx convex deploy --dry-run` before `npx convex deploy`. The dashboard project has different development and production URLs.
- The hosted Node service needs `GROKMINGLE_CONVEX_URL` (the production HTTPS .convex.cloud URL) and `GROKMINGLE_PULSE_KEY_FILE` (a private service credential containing 32 random bytes as lowercase hex). Allow HTTPS and WSS to that exact deployment in the site's connect policy. Include the tracked convex/_generated files in the release.
- The Convex server variable `PULSE_SIGNING_KEY` is the lowercase hex SHA-256 of that trimmed ASCII credential. Pipe the digest directly into the CLI's `convex env set PULSE_SIGNING_KEY --prod` input; it is itself secret. Do not print it, put it in a command argument, or commit it. No Convex administration key belongs on the web server.
- Only signed, recent updates are accepted. Retries are bounded, stale revisions are ignored, and bursts are combined. To check delivery, watch the production pulses table change during a test connection. A deployment URL alone does not prove the app is publishing. If the service logs a Convex warning, check the two deployment targets, signing configuration and clock; the regular room still works.
