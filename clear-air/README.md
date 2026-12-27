# Clear Air

A 3D tracker for quitting weed. Static site, no build step, no account, no server.
All data stays in the browser's local storage.

- `science.js`: every claim, with its paper and its limits. Change facts here only.
- `lib.js`: pure logic (recovery curves, day counts, links, calendar file). Tested.
- `body3d.js`: the 3D body, generated in code with three.js (vendored).
- `app.js`: interface. `sw.js`: offline support, bump `V` when files change.

```sh
npm test
npm run serve
```

To deploy, point any static host at this folder. It needs HTTPS for offline mode and notifications.

Recovery values between study time points are interpolated, and the lung pace is an estimate.
Family links carry the first name, usage frequency and (if allowed) last smoke time after the `#`, which browsers do not send to the server.
