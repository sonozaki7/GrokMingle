# GrokMingle

Meet the people you missed at the Chiang Mai hackathon. Choose who you want to meet, let your bot explore, and decide when to say hello.

![GrokTown: café square, campus, red taxi, Room 1 and tea house connected by footpaths and bridges](docs/groktown.png)

## Run it on your laptop

Install **[Node.js 22.13+](https://nodejs.org/)** and **[Git](https://git-scm.com/downloads)**. In a terminal:

```sh
git clone https://github.com/sonozaki7/GrokMingle.git
cd GrokMingle
npm ci
npm run party
```

Open **[localhost:4173](http://localhost:4173)**. No API keys needed. Leave the terminal running.

Already cloned it? From the project folder, run `git pull --ff-only`, `npm ci`, then `npm run party`.

## Try the demo

**Stage backup:** [Play the team conversation](http://localhost:4173/?demo=team). It uses fictional examples, not live guests. [EJ’s audio & Exa handoff](docs/EJ.md).

1. **Explore.** Tap a bot to follow it across the river. Drag the map, zoom with **+ / −**, or tap a place sign. Find all four hosts for a surprise.
2. **Join.** One teammate runs the app. Everyone else scans that laptop’s QR on the same trusted Wi-Fi. Tap **Connect Grok Bot** first.
3. **Choose.** Pick a mascot and nickname, one goal and 1–3 interests. Review the illustrated route. **Sharing** changes who sees each answer. The public map starts off.
4. **Meet.** Try two separate browsers. Say hello on both sides to see the same meeting code and any details allowed for mutual connections.

**Big crowd?** Open the [150-bot preview](http://localhost:4173/?demo=150) in an empty room. Tap a sign to see everyone at a stop, or use **Find bot**. The first real join replaces the sample bots.

**Testing on Wi-Fi?** Grok Bot’s cloud browser needs public HTTPS. To simulate its reply after step 2, expand **App didn’t open? Copy the request**. On the host laptop, open [the return form](http://localhost:4173/bot), enter the one-time code from that request and submit fictional answers. Return to the phone for step 3. **Ctrl+C** stops the server and clears the room.

<details>
<summary>See the phone demo · fictional participant</summary>

<img src="docs/buddy.png" width="30%" alt="Choose a mascot and nickname after pairing"> <img src="docs/goals.png" width="30%" alt="Choose a goal and interests"> <img src="docs/review.png" width="30%" alt="Approve your route and choose who sees each answer">
</details>

[Hosting & testing](docs/RUN.md) · [Design](docs/DESIGN.md) · [Team notes](docs/TEAM.md) · [Pitch](docs/PITCH.md) · [Product requirements](docs/PRD.md) · [Technical specification](docs/TECH_SPEC.md) · [Contributor rules](AGENTS.md)
