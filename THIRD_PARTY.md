# Bundled software

The file `index.html` is rebuilt from the pinned dependencies in `package-lock.json`. No runtime CDN is needed. The app's **Licenses** dialog contains each applicable license and a path to the MPL-covered source.

| Package | Version | License | Unmodified source with license |
| --- | --- | --- | --- |
| [Mediabunny](https://github.com/Vanilagy/mediabunny) | 1.66.8 | Mozilla Public License 2.0 | [Registry tarball including src/ and LICENSE](https://registry.npmjs.org/mediabunny/-/mediabunny-1.66.8.tgz) |
| [gifenc](https://github.com/mattdesl/gifenc) | 1.0.3 | MIT | [Registry tarball including src/ and LICENSE.md](https://registry.npmjs.org/gifenc/-/gifenc-1.0.3.tgz) |

Mediabunny is bundled without source modifications. Its files retain MPL-2.0 terms. PairCue calls it via its public API. The MIT license for PairCue does not change the licenses of the included components. The browser supplies the underlying video codecs. esbuild and Playwright are used only during development.
