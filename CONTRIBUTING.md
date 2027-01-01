# Contributing to memento

Start with [the product principles](MEMENTO_PHILOSOPHY.md) and the
[build steps](README.md#source-and-builds). Use a branch and a small pull
request. Explain the user-visible effect, checks run and anything that
needs an interactive Mac. Include a regression case for behavior changes.

Keep calculations in Blood and use the same profile across all three views.
For development, set `MEMENTO_DIR="$PWD/.build/dev-profile"` and
`TMPDIR="$PWD/.build/scratch"` after creating those directories. Use
fictional data in issues, exports and screenshots. Never include your
profile file, a browser session address or signing materials.

The check command runs Blood check, lint and tests. The build generates
`blood.js`, the terminal executable and downloads. It uses the workspace
linker when available or `BLOOD_WASM_LD` when set. With Chrome installed,
run `CHROME="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" npm run test:web`
for browser storage and offline checks.

## Hourglass rendering

Blood drives the interactive hourglass, and Three.js r188 renders
`hourglass/scene.glsl` as a WebGL 2 pass. The viewer falls back to a still
when WebGL 2 is unavailable. The vendored `MementoThree` IIFE was built
with esbuild 0.28.2 from three 0.188.0; preserve the upstream license banner
when regenerating it.

With FFmpeg installed, run `node hourglass/render.mjs --film` to refresh
the offline turn, then rebuild to embed the refreshed posters. The `--hero`,
`--mark`, and `--flip` options render the website poster, header strip, and
two-inversion video respectively.

Run `node build.mjs coverage` for the runtime line inventory, or append 50,
60, or 70 to enforce a source threshold. `node build.mjs phase 50` also runs
the app build, integration suite, and local site preflight; set `MEMENTO_SITE`
if the promotional checkout is outside the default workspace. These checks do
not replace the interactive Mac checks in [the release guide](RELEASING.md).

## Preparing the first release

Stop other builds and tests, then run `npm run prepare-release`. The command
untracks machine-local files, runs the Blood checks, builds and tests, and
removes local test folders, caches, review copies, old beta packages and
generated review images and logs. Test folders may contain profile data.
It preserves the active build tools, current app and website outputs, installed
dependencies, and local profiles outside the test folders. Run
`npm run prepare-release -- --preview` to list the cleanup targets without
changing anything.

The command reports a failure if the checks cannot run or fail; cleanup still
runs. Install the README prerequisites and rerun it before releasing. Review
and commit the source, then follow [the release guide](RELEASING.md). The
command does not commit, publish, or verify that the source contains no secrets.

Report a bug with the view, version, OS, exact steps and expected result.
For desktop issues include display arrangement and Spaces settings. Identify
whether you used the default or reduced motion preference.
