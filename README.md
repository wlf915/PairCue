# PairCue

**[Open the live demo](https://wlf915.github.io/PairCue/)** · [简体中文](README.zh-CN.md) · [Offline file](index.html) · [Example PNG](docs/strip.png)

**Line up two recordings on the same action and export one comparison for a pull request.** Drop in two videos, mark the click in each, then export a video, looping GIF or six-frame PNG. Everything runs in a single HTML file.

![A double click adds two cameras before a fix and only one after it. Both clips share the same event clock.](docs/double-click.gif)

The example is a fictional storefront drawn in code. The first click happens at 1.500 s on the left and 2.500 s on the right. Both clocks keep their original speed.

## Try it in under a minute

1. Open [PairCue](https://wlf915.github.io/PairCue/) in a recent desktop Chrome or Edge. For offline use, click the download icon in the header or use **Download raw file** on [index.html](index.html). No server, account, package install or API key is needed.
2. Press **Space** to replay the sample. Try **PNG strip** to see three moments from each take, or **GIF** for a README.
3. Open two local clips, or drop them onto A and B. Drag each colored cue to the same event. Enter seconds or nudge by 40 ms. **Swap clips** moves both recordings and their cues while keeping label positions.
4. Set the time before and after the event. Edit the labels. Preview at 0.25×, 0.5× or 1×. Check the actual file size, download the result, then attach it yourself. **Copy notes** gives you Markdown with the two cue times.

![PairCue in desktop Chrome with two labeled recordings and a shared playhead](docs/workspace.png)

## What you get

| Output | Good for | Behavior |
| --- | --- | --- |
| MP4 or WebM | PRs and issues | Tries H.264 first, then VP9 or VP8. Up to 60 s. 30 fps through 30 s, 20 fps above that. |
| GIF | README demos | Up to 12 s. Starts at 880 px wide and 10 fps. May retry at lower resolution and fps. |
| PNG strip | Reports and reviews | Two rows and three timestamps. When the window spans the cue, the middle column shows the cue. |
| Markdown | Review notes | Both cue times and the actual overlap. Excludes filenames. |

PairCue checks the encoded byte count before offering a file. If it cannot fit within **9,500,000 bytes**, it asks for a shorter interval. This leaves headroom for the [10 MB attachment limit on free GitHub repositories](https://docs.github.com/en/get-started/writing-on-github/working-with-advanced-formatting/attaching-files). GitHub attachments and files committed to a repository are separate mechanisms.

## How alignment works

At relative time `t`, the requested source positions are `cueA + t` and `cueB + t`. The selected window is intersected with the valid time range of both clips. Clocks start at the first visible video sample. The decoded frame at or immediately before each requested position is used. A constant-rate export can repeat or skip source frames. The last encoded frame can extend the selected duration by less than one output frame.

- One manual cue corrects a constant offset. It cannot correct drift, edits, variable playback speed or a poorly chosen event.
- Labels show requested playback times, not a measurement of latency or camera synchronization. Very short windows may require a PNG or a wider interval.
- Local MP4, MOV, WebM and Matroska video support depends on the browser’s WebCodecs decoder. A compatible container does not ensure a compatible codec. Outputs are silent. Preview speed does not change the export.
- No analytics, cloud uploads, remote fonts or project storage. The app blocks network connections via its content security policy. A refresh clears your selections. Visible identifiers and custom labels still appear in your export. Check them before sharing.

Keyboard shortcuts include **Space** for playback, **0** for the shared event, **← / →** for 40 ms steps and **Escape** to dismiss a dialog or cancel an export. When a cue slider has focus, arrows adjust that cue.

## Develop and test

Node.js 20+ is only needed for development.

```sh
npm ci
npm run build
npm test
npx playwright install chromium
npm run test:browser
```

The browser test runs offline. It creates two synthetic videos with different rates, aspect ratios and event times, imports them through the UI, and decodes the exported comparison on both sides of the event. It also exercises GIF and PNG output, cancellation, invalid input, swapping and narrow screens. If Chrome is installed, use `BROWSER_CHANNEL=chrome npm run test:browser` on macOS or Linux. Generated test files stay in `tests/output/`.

For a codec report, include the browser version, container, codec if known, and the failing action. A short synthetic reproducer is enough. Please keep sensitive clips out of public issues.

## License and components

PairCue code and original demo art are [MIT licensed](LICENSE). The app bundles [Mediabunny 1.66.8](https://www.npmjs.com/package/mediabunny/v/1.66.8) under MPL-2.0 and [gifenc 1.0.3](https://www.npmjs.com/package/gifenc/v/1.0.3) under MIT. The offline app includes license texts and source locations under **Licenses**. See [third-party notices](THIRD_PARTY.md).
