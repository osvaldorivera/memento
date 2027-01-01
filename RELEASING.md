# Shipping a memento beta

Use a clean Apple Silicon checkout with the prerequisites in the README.
The Blood package version drives the app display version, release folder,
tag and release notes. Increment the bundle build number for new builds.
Never package a personal profile. The release command uses isolated fixtures.

1. Install dependencies with `npm ci` and commit the release source. In a
   normal clone use Git directly. The original development workspace uses
   `./memento-git` to reach the integrated branch. Verify the intended remote
   and fetch its main branch. Check it is an ancestor of the candidate.
2. For an ad-hoc signed, unnotarized beta, leave both signing variables unset. For distribution,
   set `MEMENTO_SIGN_ID` to the Developer ID Application identity and
   `MEMENTO_NOTARY_PROFILE` to the name of an existing notarytool keychain
   profile. Keep credentials outside the repository. Run `npm run release`.
3. The command checks and builds the source, exercises the packaged views,
   verifies signatures and prepares two binary ZIPs, a static web ZIP and a source ZIP.
   With both variables set, it submits the two native archives to Apple, staples the
   app and repacks it before computing digests. Review the notary results.
   ZIPs themselves do not support stapling. Verify each final download on a
   different Mac. Use the versioned folder printed at the end.
4. Run the hands-on checks below. Record the OS, hardware, browser,
   build and outcome for the manual checks below in ISSUES.md. Include
   outstanding limitations in the release description.
5. Push the reviewed branch without force. Confirm the target commit on
   GitHub. Create a prerelease draft tagged v followed by the package version,
   targeting that commit. Use release.md as the body, upload the four ZIPs
   and sha256sums.txt. Verify the draft before publishing. Download the
   public files and compare them using `shasum -a 256 -c sha256sums.txt`.
6. Update the website release configuration after checking the published
   URLs. To retract direct links, disable the published switch and redeploy.
   Preserve the previous release and never replace an existing tag silently.

## Hands-on checks

- Run `npm run test:web` with Chrome and a local listener available. Test Safari
  installation, separate Dock storage, a complete offline restart after caching,
  update activation, backup transfer, a wrong passphrase and confirmed erasure.
  Serve only the contents of the web folder over HTTPS on a trusted origin.
  Keep the manifest, script, worker and page together. See [web notes](WEB.md).

- Use Chrome and Safari at 320, 390, 768 and 1366 CSS pixels, at 200% zoom
  and on touch where available. Verify focus order, Escape, inspection via
  keyboard, VoiceOver labels, reduced motion, editing and export.
- Open the app and a Finder window above the desktop field. Move, select,
  switch, resize and close windows across each edge. Verify no selection
  changes after inspecting a dot. Repeat with Mission Control, Spaces, full
  screen windows and fast transitions. Check return after each transition.
- Try every coverage preset, size, spacing and metric setting with light
  and dark wallpapers. Disconnect the active display. Confirm visibility,
  login startup, Reveal desktop icons, quit, save panels and browser launch.
- Verify the desktop and terminal share settings. Confirm a web edit stays
  separate. With a fictional profile, enable cloud saves, edit while offline,
  reconnect and verify deletion. Inspect and replay without changing the
  saved revision or the present boundary.
