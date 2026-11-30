# RC3.2 — Piper: source and redistribution gate

## Evidence
The source-built prototype at 5ae7968ae4e2dd88b88f45a23110ee593ebb3f62, workflow 46511004828, job 142173987045, succeeded. Artifact 15422237783 was downloaded and inspected: it contains both upstream source archives, their GPL texts, build script, Emscripten revision c0bb220cb6e6f4e0fabb6f6db9efd53390ef5e56, hashes, dependency lock, model card, and benchmark JSON. The artifact is evidence, not a durable public source-delivery mechanism.

| Engine | Cold | Warm | Offline | Restart with server stopped |
|---|---:|---:|---:|---:|
| Chromium | 2602 ms | 766 ms | 562 ms | 2663 ms |
| WebKit | 3230 ms | 717 ms | 551 ms | 2953 ms |

Both produced nonzero PCM; no external browser requests. Fallback calls were checked using a mocked native speech API; audio quality, autoplay and actual tablets are not certified.

## Components and source
- Piper phonemize 5f92f0be450da6d26bf0321f814411b1369f1e49 and eSpeak NG ed530aa113046142eb5115cf2fc9157854d0ffe1: GPL-3.0-or-later. Native phoneme data compiled from the same pinned source. Build source is recorded; retain source archives, build instructions and notices durably alongside any distributed binaries.
- ONNX Runtime Web 1.18.0: MIT, preserve its license and the version-specific third-party notices. Review binary dependencies and retain their required notices.
- Model fr_FR-siwis-medium: Piper voices repository MIT, dataset SIWIS CC BY 4.0, model card names Hi-Fi TTS reader 92 as its base (CC BY 4.0). Retain exact model card and attribution, model and metadata hashes.
- References: https://www.gnu.org/licenses/gpl-3.0.en.html (especially sections 1, 5 and 6); https://www.gnu.org/licenses/gpl-faq.html (combined programs versus aggregation); https://github.com/csukuangfj/piper-phonemize/tree/5f92f0be450da6d26bf0321f814411b1369f1e49 ; https://github.com/csukuangfj/espeak-ng/tree/ed530aa113046142eb5115cf2fc9157854d0ffe1 ; https://github.com/microsoft/onnxruntime/tree/v1.18.0 ; https://huggingface.co/rhasspy/piper-voices/tree/main/fr/fr_FR/siwis/medium ; https://datashare.is.ed.ac.uk/handle/10283/2353 .

## Rights decision and next integration
Journy is public on GitHub but no project-wide license is declared. Do not equate public visibility with open source permission. A GPL worker communicating with an app is not automatically a legally independent aggregate. No application license change or redistribution authorization is inferred. Conservative route: obtain explicit rights-holder decision to release the combined code under GPLv3-compatible terms (verify ownership/third-party compatibility), or preserve existing rights and keep the voice as an independently installable separate program with a documented simple interface, subject to legal review. Do not assert the latter architecture alone guarantees separation. The validated RC3.2 without Piper remains ready and may be published only after explicit approval.

After the rights decision, build a distinct integration branch, preserve existing storage keys and PWA shell, use opt-in separate versioned cache, same-origin local assets and durable corresponding source access (without requiring GitHub login), no family data transmitted, CSP and worker error/timeouts, stop/cancel, audio playback failure fallback, all manual/automatic speech paths, both browsers with actual offline restart and all existing regressions, real visual captures. No publication or modification of the frozen release candidate without approval.
