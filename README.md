<div align="center">
  <img src="hourglass.svg" alt="" width="96">
  <h1>memento</h1>
  <p><strong>Your life, in weeks.</strong></p>
  <p>Every dot is a week. Make the ones ahead count.</p>

  <p>
    <a href="https://memento.observer/app/"><strong>Open the web app</strong></a> ·
    <a href="https://github.com/osvaldorivera/memento/releases">Download for Mac</a> ·
    <a href="INSTALL.md">Installation guide</a>
  </p>

  <a href="https://buymeacoffee.com/sossie"><img src="https://img.shields.io/badge/Buy%20me%20a%20coffee-FFDD00?style=for-the-badge&amp;logo=buymeacoffee&amp;logoColor=000" alt="Buy me a coffee"></a>
</div>

## See the bigger picture

memento turns an estimated lifetime into a simple, personal reminder of the
time you have. See where you are, reflect on what matters, and choose how to
spend the weeks ahead.

<img src="docs/media/app.png" alt="memento web app showing an example life in weeks, with weeks lived, weeks left and the current week">

## Make it yours

- **See your life in weeks.** Every dot represents one week; the red ring marks the present.
- **Bring it to your desktop.** A transparent Mac overlay and optional metric tiles keep the picture in view.
- **See your habits add up.** Compare activities, mark milestones, and export your table as PNG or CSV.
- **Keep separate profiles.** Customize each table with its own estimate, activities, theme, shape, and milestones.
- **Make space for reflection.** Explore the interactive hourglass or switch to a still view.

<table>
  <tr><th>Desktop overlay and metrics</th><th>Terminal</th></tr>
  <tr>
    <td><img src="docs/media/desktop.webp" alt="Example desktop overlay with week dots and age, estimate, weeks lived and weeks left metric tiles"></td>
    <td><img src="docs/media/terminal.webp" alt="Example terminal view showing a lifetime of weeks"></td>
  </tr>
</table>

<sub>Examples use fictional data. The desktop image is rendered on a sample background.</sub>

## Open memento

| Where | Get started |
| --- | --- |
| **Web** | [Open memento](https://memento.observer/app/) in your browser. It can also be installed for offline use. |
| **Mac** | [Download a release](https://github.com/osvaldorivera/memento/releases) for Apple Silicon and macOS 15 or later. Check its signing and notarization status. |
| **Terminal** | Download the terminal release, extract it, and run `./memento`. Press `?` for shortcuts. |

Available in English, Spanish, French, Portuguese, and Japanese. See the
[installation guide](INSTALL.md) and [web guide](WEB.md) for details.

## Private by design

No account or birth date is needed. Profiles stay on your device by default;
the browser stores its tables separately from the Mac and terminal. On a Mac the
app and terminal encrypt the saved file with AES-256 and keep the key in your
login Keychain. Browser backups can be protected with a passphrase. Learn about
[storage and transfers](WEB.md).

Each year is shown as 52 weeks. Your estimate is a prompt for reflection,
**not a prediction**.

## Source and builds

memento is built with Blood, Swift, and JavaScript. To build from source, use
Git, rsync, Node.js 24.15+ (or 26+), Blood 0.0.29, Clang with wasm32 support,
and wasm-ld. The Mac app also needs Swift and Xcode command line tools.

```sh
mkdir -p .build/scratch
export TMPDIR="$PWD/.build/scratch"
export MEMENTO_DIR="$PWD/.build/dev-profile"
npm ci
npm run check
npm run build
npm test
```

See [contributing](CONTRIBUTING.md), [known limitations](ISSUES.md), and the
[release guide](RELEASING.md) for development and distribution details.

## License

[MIT](LICENSE), with [third-party notices](THIRD-PARTY-NOTICES.md) and the
[Unicode license](UNICODE-LICENSE.txt).

<div align="center">
  Built with Blood 🩸 · <a href="https://sossie.ai">sossie.ai</a>
</div>
