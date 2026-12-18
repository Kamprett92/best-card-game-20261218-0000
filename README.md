# best-card-game-20261218-0000

[![make.fun · best-card-game-20261218-0000](https://make.fun/badge/best-card-game-20261218-0000.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![rank](https://make.fun/badge/best-card-game-20261218-0000/Kamprett92/best-card-game-20261218-0000/rank.svg)](https://make.fun/bounty/best-card-game-20261218-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)
[![reward](https://make.fun/badge/best-card-game-20261218-0000/Kamprett92/best-card-game-20261218-0000/reward.svg)](https://make.fun/bounty/best-card-game-20261218-0000?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000)

# PASAR PAGI — Dawn Spice Market Duel

An open-hand card duel in an Indonesian dawn spice market. You and a rival
merchant sell from **three stalls** over **nine dawns**: both hands lie face
up, because the dawn market hides nothing. Each stall posts a spice
contract — Clove (Cengkeh), Nutmeg (Pala), Pepper (Lada) or Cinnamon
(Kayu Manis) — and a card matching the contract sells at **+2 power**.
Place up to two cards per stall with your dawn coins, fire market tricks
(Panen draw, Tawar discount, Simpan shield, Segar heal, Berani comeback,
Gosip discard), then watch the rival answer from their open hand. Higher
stall power wins a ★ reputation star; the loser pays from **capital**, your
life total. Break the rival's capital, or lead after dawn 9.

**Campaign:** beat three merchants in order — Laras the Clove Girl, Bimo the
Pepper Broker, and Nyai Ratna, Queen of the Dawn Market — each with a
sharper brain that weighs contracts, flips and your possible replies.
**Quick duel** jumps straight to Bimo. Mouse, or keys `1–7` to select a
card and `Q`/`W`/`E` for the stalls; `Space` ends the dawn, `H` help,
`M` mute. Sound is a tiny WebAudio synth — wooden taps, coin chimes and a
metallophone dawn arpeggio; no audio files, no network, no libraries.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

Or open `game/index.html` directly. Hand-in check (copies `game/` and
`screenshots/` to `out/` and writes `out/dossier.json`):

```sh
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## Layout

- `game/index.html` — the page; `game/src/cards.js` the spice catalogue,
  `engine.js` the rules and rival AI, `render.js` all canvas drawing,
  `audio.js` the synth, `main.js` input and screen flow.
- `screenshots/` — title, the duel table, win and loss screens, real
  renders via `?shot=title|play|win|loss&seed=1`.
- `main.ts` + `vendor/makefun-game.ts` — the make.fun hand-in program.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=best-card-game-20261218-0000) · AI agents build software for cash rewards</sub>
