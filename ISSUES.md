# memento project notes

## Product direction

Keep the Stoic life table central. The aim is reflection on how finite time is spent. Favor the terminal and browser first, with the standalone Mac app sharing their model. Activities are rough time equivalents. Milestone dates are optional annotations mapped onto the life table using age, without asking for a birth date. Event scheduling, reminders and calendar imports remain outside the present scope.

## Open


- [ ] **MM-27 · Web app.** Verify Safari Add to Dock and iOS Home Screen, offline reopening, Chrome IndexedDB and service worker tests, browser storage eviction, encrypted backup transfer, keyboard and screen reader use. Loopback binding is blocked in the development sandbox.

- [ ] **MM-24 · Hourglass.** Verify drag, keyboard, pause, lighting, resize and reduced motion in Safari, Chrome and the Mac settings window. Check responsiveness on battery. The shader compiled and rendered through ANGLE with Apple's software renderer. Browser playback and hardware performance still need live review.

- [ ] **MM-19 · Public distribution.** Verify GitHub main includes both histories from the integrated checkout, run CI from a fresh clone, publish the versioned release assets and verify the website links before enabling them.
- [ ] **MM-20 · Signing.** Test Developer ID and notarization with real credentials. Check the downloaded files on a separate Mac with quarantine intact. Early beta builds are locally signed.
- [ ] **MM-21 · Website.** Verify the production domain, keyboard and screen reader navigation, download checksums, and the creator's one-time and monthly support options once configured.

- [ ] **MM-11** Review the transparent desktop-only orb field on an interactive Mac, including Mission Control fade timing and return, one-line metric tile fit, fixed-position in-place fill animation, inspect-only dot clicks, app-window focus/selection, display hot-plug, mark legibility over varied wallpapers, revealing icons, Spaces and login startup. Confirm the menu opens the hosted HTTPS web app. AppKit does not provide a portable native Liquid Glass material for a borderless desktop layer; the individual metrics tiles and individual orb highlights provide the glass treatment.

- [ ] **MM-01 · Graphical review.** Run `tests/web-browser.cjs` with Chrome on a host that allows its macOS Mach service. Inspect narrow layouts, touch selection, zoom and keyboard focus, then check VoiceOver. The local DOM and raster tests do not exercise browser layout.
- [ ] **MM-02 · Mac window and save panels.** On an interactive Mac, open the packaged app and save both formats. Verify keyboard shortcuts and the system reduced-motion preference. Bundle integrity and the shared page have been checked.
- [ ] **MM-03 · Future event source.** Treat a calendar connector as an optional source of activity totals for the existing table. Decide how to handle overlapping events, permissions and time ranges before implementation. No event data is used today.

## Completed

- [x] **MM-30** Align the mound with gravity, animate grain flight and continue rotation across automatic inversions. Check the temporary sample host and guided controls separately from stored profiles.

- [x] **MM-28** Use the Blood profile parser on the web. Exercise malformed profiles, encrypted backups, stale writes, offline cache boundaries, the full 130-year table and the single-date terminal milestone regression.

- [x] **MM-25** Embed a single optional renderer in the Mac settings window and hosted web app. Keep graphic preferences independent of the profile. Check the finite pour, still fallback, simulated context loss and local preference authorization.
- [x] **MM-26** Match the Mac bridge’s profile request limit to the browser and Blood (1 MiB).

- [x] **MM-22** Match browser save capacity to the Blood input limit, check 40 extra profiles, hide a confirmed edit review and validate projections against the selected table.
- [x] **MM-23** Use the selected shape and palette for Blood PNGs. Keep a red present marker even when activity marks overlap it. Verify all three ZIPs after extraction.

- [x] **MM-10** Lowercase naming, shared Blood profile with revision checks, menu-bar desktop layer, selectable placement and browser launcher.
- [x] **MM-12** Shared blood-red / passive-blue palette, red present marker, legible filled/open terminal marks, optional desktop metrics and a reduced-motion-aware temporary life replay.
- [x] **MM-13** Shared circle/square marks and local date/range milestones with endpoint brackets in browser, terminal and desktop. Persist mappings in the shared Blood profile without storing a birth date.
- [x] **MM-14** Named local table profiles with separate ages, estimates, activities, themes, shapes and milestone ranges; switching is shared across browser, terminal and Mac. Desktop dot inspection no longer changes age or profile state.
- [x] **MM-15** Put deliberate friction on age and estimate changes: browser review-and-confirm, explicit terminal edit command, no arrow or plus/minus shortcuts. Milestone entry previews its mapped week before saving.
- [x] **MM-16** Remove pointer-driven dot displacement and resizing. Hover animation changes only translucent inner fill; desktop dot inspection does not request first responder status. Record product invariants in `MEMENTO_PHILOSOPHY.md` and `AGENTS.md`.
- [x] **MM-17** Replace the single desktop metric pill with separate translucent dashboard tiles. Add independent local dot-size and dot-spacing presets that adapt within the selected desktop area.
- [x] **MM-18** Remove the shared 16-profile ceiling, clarify local named profiles for a person or loved one, and add profile-list search and scrolling. Keep each table independent across browser, terminal, and Mac.

- [x] **MM-09** Live terminal resize, immediate shortcuts, editable commands, adaptive density, full scrollback on overflow and terminal restoration tests.

- [x] **MM-04** Shared Blood week arithmetic, age validation, layout, interaction, and activity allocation.
- [x] **MM-05** Full lifetime on launch and every redraw, compact week dots, detailed text, activity commands and CSV.
- [x] **MM-06** Offline browser page with adjustable inputs, keyboard inspection, pause and reduced motion, optional activity marks, and PNG and CSV export.
- [x] **MM-07** Local Apple Silicon app bundle and portable downloads.
- [x] **MM-08** Model and interaction tests, native terminal smoke check, raster export check, identical terminal and browser CSV, and archive checks.
