The Blood package is in `core/`. Keep every script, build, tool and scratch
file inside this workspace. Use `.build/` for local tools and caches.
Run `blood guide` for syntax/laws, `blood guide std` for typed stdlib signatures, and `blood guide list` for all topics.
Run `node build.mjs check` to check, lint and test with local caches.

memento is a local, private life-in-weeks app. Keep the terminal and
browser experiences first-class. The standalone Mac host packages the web view.
Always render every week from birth through the estimate. Never paginate or
truncate the life table, including after settings or activity changes.
Keep week accounting, activity projections, navigation and geometry in Blood.
Make activities easy to compare and export. Never collect birth dates, telemetry
or health data. Keep the estimate disclaimer and motion controls accessible.
Use lowercase memento for all naming and avoid spaces in distributed filenames.
The desktop and terminal share the Blood profile in ~/.memento/profile.json,
AES-256-GCM encrypted on macOS with its key in the login Keychain.
The public web app uses the same Blood schema in isolated encrypted IndexedDB.
Keep plaintext personal data out of cookies, network requests, logs and offline caches.
Read WEB.md and keep the separate storage and transfer rules visible. Keep desktop
coverage reversible. Use workspace MEMENTO_DIR overrides for development data.
Use blood-red by default and keep the present marker red in both themes. Share
theme changes through the profile. The Mac desktop field stays transparent;
elapsed orbs are filled, remaining orbs are outlined, and metrics are optional.
Keep replay animations temporary and honor reduced-motion preferences.
Read README.md and ISSUES.md for build steps, decisions and open work.
Read MEMENTO_PHILOSOPHY.md before changing product interactions or animation.
Inspection is read-only; age/estimate edits require deliberate review. Dots
never move or resize during hover or animation: only an in-place inner fill or
light may pulse. The desktop overlay must stay below app windows and must not
take their focus or interfere with window selection. Do not call static checks
proof of Mission Control or live window behavior.
This workspace uses the integrated history in `.build/publish.git` because
its original Git metadata is read-only. Public clones use ordinary Git. Use `./memento-git status`, `./memento-git log`, and other normal Git
subcommands through that wrapper; keep `.build/` inside this workspace.
