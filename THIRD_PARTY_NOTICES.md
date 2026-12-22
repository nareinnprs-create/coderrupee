# Third-Party Notices

CoderRupee is an independent fork maintained by Opraiz Technology Pvt Ltd. It is not affiliated with,
sponsored by, or endorsed by Anomaly or the OpenCode project. Upstream names, logos, and trademarks
remain the property of their respective owners; CoderRupee ships its own brand assets.

This file summarizes the third-party code, data, fonts, and skills redistributed with CoderRupee.
Full license texts for bundled Office engines, fonts, and Rust crates are shown in the in-app
**Settings > About > Third-party notices** dialog; additional notices live alongside the assets they
cover. The CoderRupee MIT license is preserved in `LICENSE`.

## 1. CoderRupee

MIT License, Copyright (c) 2026 Opraiz Technology Pvt Ltd. Developer: Narein Rao. R&D by:
opraizfoundry. See `LICENSE` for the full text.

## 2. OpenCode (Anomaly) - MIT

CoderRupee incorporates behavior and code ported from OpenCode
(https://github.com/anomalyco/opencode), including the Desktop 2.6.6 parity pass.

```
MIT License

Copyright (c) 2025 opencode (anomalyco)

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

The same notice is reproduced in `THIRDPARTY_LICENSES.txt`.

## 3. models.dev catalog - MIT

The bundled offline fallback catalog `packages/core/src/models-dev-snapshot.json` is a normalized
snapshot of the models.dev catalog (https://models.dev, https://github.com/sst/models.dev), with
upstream-only fields stripped for CoderRupee's schema. At runtime CoderRupee refreshes the catalog
from models.dev and falls back to this snapshot when the network is unavailable.

```
MIT License

Copyright (c) 2025 models.dev

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
```

## 4. Figma skills (Figma Developer Terms)

`packages/plugins/figma/skills/` is copied unchanged from Figma's `mcp-server-guide` repository and
is governed by the Figma Developer Terms. See `packages/plugins/figma/skills/NOTICE.md` and
`packages/plugins/figma/skills-source.json` for the source revision and notice.

## 5. Bundled fonts, Office engines, and Rust crates

- **Office previews:** BetterOffice (Apache-2.0), eigenpal docx editor (Apache-2.0), the Office
  preview font families (SIL OFL 1.1), and their Rust dependencies. The generated lists and full
  license texts ship in `packages/app/src/settings/about/notices/`.
- **UI/terminal fonts and Nerd Fonts icon sets:** see the font license files alongside the bundled
  font assets and the notices in the app's third-party notices dialog.
- **Other dependencies:** npm, Bun, and Rust dependency licenses remain with their respective
  packages and lockfiles (`bun.lock`, crate manifests).
