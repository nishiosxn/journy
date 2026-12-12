# Piper source offer — candidate, not a release authorization

The binary delivered to a browser is the locally built eSpeak/Piper phonemizer, not the old npm binary. The exact upstream revisions and compiler are recorded in provenance.txt. The unmodified upstream trees, patch files and the GPL-3.0-or-later Journy adapter are included. The worker source and npm lock are included as well.

## Rebuild the phonemizer from this archive

On a Linux machine with cmake, C/C++ toolchain, patch, Python, Node and the exact Emscripten SDK 3.1.47 installed and activated, extract the archive to a clean directory, enter that directory, then run:
    
    JOURNY_SOURCE_ARCHIVE="$PWD" bash experiments/phonemizer-source/build.sh

The archive mode uses the included upstream trees and applies the recorded patches, without cloning those trees. Output: experiments/phonemizer-source/out/phonemizer.mjs, .wasm, .data. Compare SHA-256 digests with provenance.txt (paths in that file are from the build environment). Toolchain version and environment can affect reproducibility.

The JS worker can be built from experiments/voice-lite-browser using npm ci and npx vite build --config vite.integration.config.js. ONNX Runtime Web 1.18.0 is a separate pinned MIT dependency; its upstream source and package notices are referenced in THIRD-PARTY-NOTICES. The model is unchanged, with the original model card and attribution. This archive is not the full Journy application source.

## Release gate

- Verify archive reconstruction and compare generated phonemizer bytes with the tested build.
- Audit original upstream license and data notices, including the bundled dictionary data; preserve any required notices and terms.
- Determine whether the combined worker, ONNX Runtime and the rest of Journy form one GPL-covered work or independent programs. The current direct import of the phonemizer into the worker is treated conservatively. Do not assume the postMessage boundary alone settles the application license.
- Provide the entire required corresponding source and equivalent no-charge access beside distributed object code, under the applicable license terms.
- Do not change Journy's overall licensing or publish binaries while this decision remains unresolved. The user has authorized conditional publication, not relicensing of the application.

References: GNU GPLv3 sections 1, 5 and 6(d), https://www.gnu.org/licenses/gpl-3.0.html ; GNU GPL FAQ, https://www.gnu.org/licenses/gpl-faq.html .
