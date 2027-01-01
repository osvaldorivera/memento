# memento on the web

## Start without an account

Open [memento](https://memento.observer/app/) over HTTPS. Profiles are saved locally. Opening a file directly gives a temporary preview.

The first visit shows an example. Choose **Set my age & estimate**, review
the change and confirm. The table shows every week. The estimate is a
reflection tool and cannot predict lifespan. Each profile has its own
age, estimate, activities, milestones, color and shape. No birth date is used.

## Install and transfer

- In [Safari on macOS Sonoma or later](https://support.apple.com/en-us/104996),
  choose **File → Add to Dock** from the web app. Open it from the Dock
  before entering details. Safari and the Dock app keep separate storage.
- In [Safari on iPhone](https://support.apple.com/guide/iphone/open-as-web-app-iphea86e5236/ios),
  use Share → Add to Home Screen. Enable Open as Web App if offered.
- On other platforms use the browser's install menu. The in-app install
  button only appears when the browser offers an
  [installation event](https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event).

Open the installed app online and wait for **Ready for offline use** in
the installation guide before disconnecting. To move tables, choose **My data**
in the original web app, create a backup with a long unique passphrase, then
open **My data** in the destination. Enter the same passphrase, select the
file, review the profile count and active estimate, and confirm replacement.
Back up any destination tables you want to keep first. Restore replaces
all tables. It does not merge them. There is no passphrase recovery service.
PNG and CSV exports are unencrypted and are not restorable backups.

## Storage and limits

- The static site serves the app and its public assets. Profile data stays in this browser or in backups you export.
- The two Mac views use the local Blood profile. The web app runs
  Blood through WebAssembly, with the same schema and validation. It cannot
  automatically read the native profile, another origin or a separate
  browser installation. Its 3D switch uses separate local storage.
- [Web Crypto](https://www.w3.org/TR/webcrypto/) generates a non-extractable
  AES-256-GCM key. IndexedDB stores the browser key and authenticated
  ciphertext. Each save uses a fresh [96-bit random IV](https://developer.mozilla.org/en-US/docs/Web/API/AesGcmParams)
  and a 128-bit tag. An atomic revision comparison prevents stale writes.
- This is automatic local encryption. Anyone with access to the unlocked
  browser profile, malicious same-origin code or a compromised device may
  read the data. Avoid untrusted scripts anywhere on the origin. No claim of
  forward secrecy, quantum-proof protection or guaranteed secure deletion.
- Backup format v1 uses the ASCII header `memento1` as authenticated data,
  a 16-byte random salt, a 12-byte fresh IV and AES-256-GCM ciphertext with
  the tag appended. Key derivation uses PBKDF2-HMAC-SHA-256 with 600,000
  iterations, following [OWASP's PBKDF2 guidance](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html).
  The browser does not need the original device key to restore this file.
- Storage may be [evicted or cleared](https://webkit.org/blog/14403/updates-to-storage-policy/).
  Browser private sessions can be short-lived. When storage is unavailable,
  the app identifies a temporary session and never falls back to plaintext
  disk storage. **Erase all tables here** removes the active local record
  and its key. Other installations and downloaded exports are unaffected.

## Deploy and verify

Use a stable HTTPS origin, serve JavaScript and manifest MIME types correctly
and allow the scoped worker and manifest. The web build includes
[a manifest and icons](https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable)
and a [service worker](https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers).
Keep the shell and worker on the same path and deploy them together. A new
worker waits for old tabs to close. Only public shell assets are cached.
The page works without the service worker while online.

Run `npm run check`, `npm run build` and `npm test`. The web suite uses
the packaged Blood module, Web Crypto, a storage double and simulated DOM
and worker events. Run `npm run test:web` with Chrome, setting `CHROME` if
needed, to exercise real browser storage, reload offline and erase. Check
installation and transfer on Safari separately.
