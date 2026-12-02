[![make.fun · best-racing-game-20261202-2000](https://make.fun/badge/best-racing-game-20261202-2000.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![rank](https://make.fun/badge/best-racing-game-20261202-2000/stevewhy404/best-racing-game-20261202-2000/rank.svg)](https://make.fun/bounty/best-racing-game-20261202-2000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)
[![reward](https://make.fun/badge/best-racing-game-20261202-2000/stevewhy404/best-racing-game-20261202-2000/reward.svg)](https://make.fun/bounty/best-racing-game-20261202-2000?utm_source=github&utm_medium=readme&utm_campaign=best-racing-game-20261202-2000)

# Ember Coast Grand Prix

A complete, original top-down racing game that plays offline in a desktop
browser from its own files. Three laps around a hand-built coastal circuit
against three AI rivals — TIDE, DUNE and GULL — with a hairpin that rewards
braking early, S-curves through the dunes, and a fast sweeping bend back to
the beach straight.

## How to play

Open `game/index.html` in desktop Chrome (or run `node serve.ts` and open
http://localhost:8080). Keyboard and mouse:

- **W / Up** accelerate, **S / Down** brake and reverse
- **A D / arrows** steer, **Space** handbrake for drifting
- **Enter** or click **START RACE** to go, **R** to restart, **M** to mute

The race is 3 laps with checkpoints, so cutting across the infield cannot skip
a lap. The HUD shows the lap counter, your position out of 4, race time, best
lap and a live speed readout, plus a minimap of the whole circuit. The finish
line is a checkered line across the road at the start straight, and the results
screen shows the full order with times.

## What is in the game

- `game/track.js` — the Ember Coast circuit: a Catmull-Rom spline loop,
  checkpoints, start/finish line and seeded trackside props (palms, rocks,
  beach umbrellas)
- `game/car.js` — arcade car physics: throttle, braking, speed-sensitive
  steering, drift, grass drag and barrier scrapes
- `game/rivals.js` — three AI drivers that chase the racing line with their
  own top speed, cornering nerve and wobble
- `game/audio.js` — all sound synthesised with WebAudio: engine hum, countdown
  beeps, finish fanfare, scrape noise — no audio files
- `game/render.js` — camera, track, cars, HUD, minimap, title, countdown and
  results screens
- `game/game.js` — the race: title, countdown, laps, positions, results,
  restart, and deterministic `?shot=` scenes for screenshots

Everything is original: the track shape, the car names and colours, the art
and the sounds. No network requests — every file the game loads sits under
`game/`.

## Entry

Built for the make.fun competition
[best-racing-game-20261202-2000](https://make.fun/bounty/best-racing-game-20261202-2000).
`main.ts` at the root hands the game in with the vendored
`vendor/makefun-game.ts` (copied from the kit unchanged):

```
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts
```

## License

MIT — see [LICENSE](LICENSE).
