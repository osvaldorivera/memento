# Getting started with memento

These archives target Apple Silicon. Use macOS 15 or later for the desktop app.
Check the signing status in the release notes before installing. A locally signed
beta has no Apple notarization. Gatekeeper may block it. If that happens, use
the source build instructions in the repository or wait for a notarized build.

Download the checksum file alongside your archive. In Terminal, from the folder
containing both, run `shasum -a 256 memento-terminal.zip` (substitute your
archive name) and compare the entire digest with its entry in `sha256sums.txt`.

- **Terminal** — Extract the ZIP into its own folder, open the enclosed memento
  directory in Terminal and run `./memento`. Press ? for help, S for settings,
  P for profiles and Q to quit. For a permanent shortcut, keep this folder
  and link its executable from a directory on your PATH.
- **Web** — Open [memento](https://memento.observer/app/) in your browser.
  In Safari choose File → Add to Dock, then open the Dock app before entering
  details. Keep a separate backup.
- **3D graphics** — Switch 3D off for a still. Drag freely, use F to flip,
  Q/E to roll and Space to pause. The full table works without WebGL.
- **Desktop** — Move memento.app to Applications and open it. Use the hourglass
  menu to configure coverage, reveal icons or quit. Login startup is optional.

The terminal and desktop share ~/.memento/profile.json on this Mac. It is encrypted
with AES-256; the key is the `observer.memento.profile` item in your login
Keychain. Copying the file without that item will not open it, and older memento
versions cannot read it. `./memento --profile` prints a readable copy; keep it
private. Save a backup before moving between versions. Exports can contain
personal information. Each mark represents one week. The lifespan estimate
is a reflection prompt and cannot predict how long someone will live.
