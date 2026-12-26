# Clash Berlin

A phone lane-battle card game on a rainy Berlin night. Original units and art, synthesized sound.
"Clash" is a Supercell brand: rename before any store release.
You (red) against a computer rival (violet). 3 minutes, then sudden-death overtime.

## Run

```sh
npm install
npm run build     # writes dist/index.html, one self-contained file
npm test          # plays 200 simulated matches
node shots.mjs screens 0,9 63   # same moment at chosen graphics levels (needs Playwright)
```

Tap the LEVEL button in game to switch graphics levels 0-9 and compare frame rates.
`?shot=63&level=8` renders a repeatable still; add `&noblur` to switch motion blur off.

| LEVEL | adds |
| --- | --- |
| 0 | flat shapes |
| 1 | directional lighting |
| 2 | shadows |
| 3 | street surfaces |
| 4 | night and lamps |
| 5 | puddles and reflections |
| 6 | glow |
| 7 | haze and lamp shafts |
| 8 | rain, ripples, splashes, spray, motion blur, weighted camera |
| 9 | ACES tone map, teal/amber grade, vignette, grain, corner fringing |

Code: `src/sim.js` (rules and AI), `src/render.js` (graphics), `src/models.js`, `src/main.js` (input, HUD).
