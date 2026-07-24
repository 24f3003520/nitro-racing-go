# Nitro Racing GO

A polished, browser-based top-down arcade racer built with vanilla HTML5 Canvas and JavaScript — no build step, no dependencies, no external assets.

## Play

Open `index.html` in a browser, or serve the folder locally:

```
python3 -m http.server 8080
```

then visit `http://localhost:8080`.

## Features

- Smooth spline-based race track with curbs, checkpoints, and start/finish line
- Drift-capable car physics with grip/slip simulation
- Nitro boost with particle flame trail and procedural engine/nitro sound (Web Audio, no audio files)
- AI opponents with curvature-aware steering, throttle, and rubber-banding
- Rotating chase camera that always keeps your car facing "up" on screen
- Full menu flow: main menu, controls, countdown, HUD (speed/nitro gauges, position, lap, timer, minimap), pause, and results/podium screens
- Configurable lap count and opponent count
- Fully responsive UI

## Controls

| Key | Action |
|---|---|
| `↑` / `W` | Accelerate |
| `↓` / `S` | Brake / Reverse |
| `←` `→` / `A` `D` | Steer |
| `Shift` / `Space` | Nitro boost |
| `P` / `Esc` | Pause |

## Project structure

```
index.html          Markup + screen scaffolding
style.css            All visual styling (dark neon racing UI theme)
src/
  audio.js           Procedural WebAudio engine/nitro/SFX
  particles.js        Nitro flame + tire smoke particle system
  track.js             Spline track generation, collision, drawing, minimap
  car.js                Player/AI car physics, steering, rendering
  input.js              Keyboard input handling
  ui.js                  HUD + menu DOM updates
  main.js                Game state machine, camera, game loop
```
