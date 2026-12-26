# Clash Berlin

A phone lane-battle card game on a rainy Berlin night. Original units and art, synthesized sound.
"Clash" is a Supercell brand: rename before any store release.
You (red) against a computer rival (violet). 3 minutes, then sudden-death overtime.

## Run

```sh
npm install
npm run build     # writes dist/index.html, one self-contained file
npm test          # plays 2000 simulated matches and checks the progression rules
node shots.mjs screens 0,9 63   # same moment at chosen graphics levels (needs Playwright)
```

## The game

- 50 characters plus the Tower Zap spell; you take 8 into a match
- Menu: Battle, Cards (collection, upgrades, deck), Chests and shop, Daily reward and quests
- Trophies unlock Berlin districts; coins and diamonds come from playing only, no real-money purchases
- Progress is saved in the browser (`localStorage`)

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

Code: `src/sim.js` (rules and AI), `src/roster.js` (characters), `src/meta.js` (progression), `src/menu.js`, `src/render.js`, `src/models.js`, `src/sound.js`, `src/main.js`.
Test stills also take `&deck=a,b,...` and `&zap=frames`.
- Friends tab (hosted version only): accounts, invite link, live 1v1, leaderboard. Friend matches use level 1 cards

## Hosting the online version

Vercel project with this folder as root, plus an Upstash Redis store (sets `KV_REST_API_URL` and `KV_REST_API_TOKEN`).
`node server/dev.js` runs it all locally on port 8787 with in-memory storage.


