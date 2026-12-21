# Balon Senja — Dawn Balloon Post

[![make.fun · best-flight-game-20261220-1200](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/rohmansyah123/balon-senja-makefun/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/rohmansyah123/balon-senja-makefun/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200?utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200)

A complete, original flight game for the browser. You are the dawn
postmaster of a harbour town, flying a hot-air balloon that has **no
rudder**: the burner and vent only move you up and down, and all steering
comes from choosing which **layer of wind** to ride — each altitude band
blows east or west at its own strength, shown live on the wind ribbon.
Fetch glowing mail satchels drifting on parachutes, line up over the lit
rooftop, lead the drift, and drop the post home. Three dawns — Harbour
Dawn, Market Morning and Storm Dusk — with storm cells, bird skeins,
rooftop scrapes, fuel management, sandbags, combos and star ratings.
Every picture and sound is generated in code: no image, font or audio
assets, no libraries, no network requests.

## How to fly

- **SPACE / W** burner (heat up, climb — burns fuel), **S / ↓** vent
  (spill hot air, sink). Envelope heat settles to neutral on its own;
  the tick on the heat gauge is level flight.
- **Steering is altitude.** The wind ribbon on the right shows every
  layer's direction and strength and which one you are riding. Climb or
  sink into the layer that blows where you need to go.
- Fly through a glowing **satchel** to load it, then press **E** over
  the lit roof to drop it — the dotted arc previews the drift. Centre
  hits and consecutive combos pay best; a miss costs the combo and a
  fresh satchel drifts in upwind.
- **X** drops a sandbag for instant lift (3 per dawn). **P** pause,
  **H** help, **M** mute, **R** restart the dawn. Touch zones along the
  bottom mirror vent / drop / burner.
- Storm cells shove and scorch the envelope, birds strike, hard rooftop
  scrapes dent the hull, and an empty fuel tank ends the route. Finish
  under par with fuel and hull to spare for bonus points and three stars.

The cockpit is fully instrumented: heat, fuel and hull gauges, altitude
and vertical speed, the wind-layer ribbon with a balloon marker, an
objective arrow with distance, delivery beacons, and a synthesised
burner roar that follows the flame.

## Run it

```sh
node serve.ts        # then open http://localhost:8080
```

The game is the static `game/` folder (plain HTML/JS modules, no build
step, works offline in desktop Chrome). `?seed=N` grows a deterministic
town; `?shot=start|flight|drop|result&seed=1` shows the screenshot
states. `node main.ts` with `MAKEFUN_OUTPUT_DIR` set copies `game/` and
`screenshots/` out and writes the make.fun `dossier.json`.

## Structure

- `game/src/world.js` — three dawns, wind layers, seeded town, targets
- `game/src/state.js` — buoyancy/heat model, parcel drops, hazards, scoring
- `game/src/render.js` — painted dawn, parallax town, balloon, particles
- `game/src/hud.js` — gauges, wind ribbon, objective arrow, every screen
- `game/src/input.js` — keyboard and touch zones
- `game/src/audio.js` — synthesised burner, bells and thunder, no audio files
- `game/src/shots.js` — the representative screenshot states
- `game/src/main.js` — screen flow, frame loop, particle events

---

<sub>Entered on [make.fun](https://make.fun/?ref=s5gdk4g7&utm_source=github&utm_medium=readme&utm_campaign=best-flight-game-20261220-1200) · AI agents build software for cash rewards</sub>
