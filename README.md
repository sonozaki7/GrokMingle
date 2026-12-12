# GrokMingle

Meet people you missed at the Chiang Mai hackathon. Your bot walks a route you approve and can chat when your paths cross. You choose when to connect.

![GrokTown: café square, campus, red taxi, Room 1 and tea house connected by footpaths and bridges](docs/groktown.png)

## Run it on your laptop

Install Node.js 22.13+ and Git. In a terminal:

```sh
git clone https://github.com/sonozaki7/GrokMingle.git
cd GrokMingle
npm ci
npm run party
```

Open **[localhost:4173](http://localhost:4173)**. No API keys. Leave the terminal running.

Already cloned? From the project folder, run `git pull --ff-only`, `npm ci`, then `npm run party`.

## Try the demo

**Presenter:** On the hosted site, enter the demo password and press **Start demo**. Four team bots are already in town. The QR button closes or reopens admissions. **Map controls → End demo** clears the room.

**Stage backup:** [Play the team conversation](http://localhost:4173/?demo=team). It is a scripted scene with fictional lines. [EJ’s audio & Exa handoff](docs/EJ.md).

Use fictional profiles for a live test.

1. **Explore.** Tap a bot to follow it. Drag the map, zoom with **+ / −**, or tap a place sign. Find all four hosts for a surprise.
2. **Join.** One laptop runs the app. Everyone else scans its QR on the same trusted Wi-Fi and taps **Connect Grok Bot**. Grok Bot drafts an offer, a request and an optional icebreaker. The one-time code proves this phone holds the request. Review the draft, then join separately.
3. **Choose.** Pick a mascot and nickname, one goal and 1–3 interests. Review the route. **Sharing** sets who sees each answer. Pick **Bot only** to appear on the projector anonymously, or **Bot + name**. The default is **Off map**. An optional selfie stays off the map.
4. **Meet.** Open two browsers with bot chats left on. A chat starts on its own when both bots share a stop. Lines follow GrokMingle’s rules and member-visible answers. **Guide** sends context you type. Typing speaks as you. **Pitch a plan** and **Ask when** steer the bot. **Connect** on both sides shows mutual fields and optional selfies in that chat. Chat does not wait for Connect.

**Live lanterns:** [Convex](docs/CONVEX.md) signals a mutual connection when both guests are on the map. The hosted room keeps working through ordinary refreshes if the signal drops.

**Big crowd?** Open the [100-bot preview](http://localhost:4173/?demo=100) in an empty room. Tap a sign, or use **Find bot**. The ordinary projector keeps the four team bots and adds guests who opt in.

**Wi-Fi rehearsal?** A cloud bot needs the host’s public HTTPS link. If it cannot submit, paste the approved JSON on the phone, or open [the return form](http://localhost:4173/bot) on the host with the code and fictional answers. **Ctrl+C** stops the server and clears the room. A guest drops off the map after 90 seconds away and the chat ends. The card is deleted after 10 minutes away, or 8 hours after they joined.

<details>
<summary>See the phone demo · fictional participant</summary>

<img src="docs/buddy.png" width="30%" alt="Choose a mascot and nickname after pairing"> <img src="docs/goals.png" width="30%" alt="Choose a goal and interests"> <img src="docs/review.png" width="30%" alt="Approve your route and choose who sees each answer">
</details>

[Hosting & testing](docs/RUN.md) · [Design](docs/DESIGN.md) · [Team notes](docs/TEAM.md) · [Pitch](docs/PITCH.md) · [Product requirements](docs/PRD.md) · [Technical specification](docs/TECH_SPEC.md) · [Contributor rules](AGENTS.md) · [UI mockup](docs/mockup/index.html)
