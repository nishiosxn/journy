# ADR — Piper isolation and commercial distribution (candidate, 2026-12-12)

Status: proposed, not a legal clearance or release authorization. No change to Journy's application license, backend, production, accounts or data.

## Context and evidence

Commit 260b158, CI 48974890992: integrated Piper playback and offline reload succeeded on Chromium and WebKit, 93,151,810 installed bytes. The browser directly imports GPL-linked eSpeak code into a worker, with ONNX inference in that worker. The application invokes it through postMessage. This is a useful privacy boundary, but is not by itself proof of separate works for copyright licensing. The archive reproduction gate at 87c7f63 / CI 48976629273 must also pass; no results assumed here.

GPLv3 permits commercial use and sale, but covered distributed works must meet applicable source and downstream licensing obligations. GPLv3 section 1 defines Corresponding Source; section 5 distinguishes aggregates from combined works; section 6(d) addresses network distribution of object code with equivalent access to source. Mere interaction with software over a network without transfer of a copy is not conveying under GPLv3 section 0. This is not an AGPL analysis. The FSF FAQ discusses both the communication mechanism and the semantics, not just process boundaries.

References:
- https://www.gnu.org/licenses/gpl-3.0.html (sections 0, 1, 5, 6)
- https://www.gnu.org/licenses/gpl-faq.html#MereAggregation
- https://www.gnu.org/licenses/gpl-faq.html#GPLAndPlugins
- https://gcc.gnu.org/onlinedocs/gcc-12.4.0/libstdc%2B%2B/manual/manual/appendix_gpl.html (GPLv3 text)
- https://opensource.org/faq

## Proposed architecture and tradeoffs

1. Keep the existing Journy app independent of Piper: built-in system speech always usable; no import, bundle, mandatory download, shared memory, internal phoneme IDs or model APIs from GPL components. Do not copy GPL worker code into a proprietary frontend.
2. Keep the Piper engine as its own separately buildable, usable, documented text-to-WAV application, with full GPL-compatible corresponding source for that engine and its covered dependencies. It must accept generic plain text and return WAV, be usable without Journy, and not rely on Journy's accounts, appointment objects, family IDs or private storage.
3. For strongest practical separation, make it an independently administered local TTS service with a documented, provider-neutral HTTP interface. A generic frontend may choose an explicitly configured provider, send only text, receive standard audio/wav, cancel requests and fall back immediately to system speech. Use HTTPS on a trusted local network, explicit origin allowlist, no default remote endpoint, no text logging, no shared DB and no external network requests. Do not transmit appointment contents until the user expressly enables a trusted provider. The engine is not served as JavaScript/WASM from Journy. If a binary is distributed separately, fulfill its GPL obligations regardless of integration. This arrangement reduces license coupling; independent legal review remains necessary.
4. A separate, independently usable browser TTS companion PWA is another possible local variant: distinct origin, its own service worker, storage, release/source offer and optional generic text/WAV message protocol. It must not import or expose Journy internals. Do not assume iframe, origin separation, or postMessage alone decides GPL scope. Safari storage partitioning, background suspension, offline startup, and audio gesture restrictions are separate release gates. Do not integrate or publish this variant without real device proof and license review.
5. The local service route requires another powered device (e.g. existing PC) or independently hosted service, and cannot promise offline playback on a disconnected iPad. Do not provision paid hosting, expose family text to a public service, or weaken current offline capability. For the original goal (standalone iPad, free, offline, retain application licensing), the preferred long-term route if independent companion separation cannot be established is a fully reviewed permissively licensed local TTS engine or phonemizer/model combination, with quality, size, source and browser benchmarks comparable to current Piper. Do not assume any alternative's model weights have the same license as its code.

## Release gates

- Current Piper integration stays private-test-only; no automatic publication from green CI alone.
- Verify archive-only rebuild, pinned hashes, complete notices and actual source download before binary distribution.
- Review scope of GPL and all relevant third-party/data licenses, including independent program boundary, ONNX Runtime notices, eSpeak dictionary files and SIWIS model card/attribution. Source for covered build scripts and modifications must be available under applicable license.
- Confirm rights for any code proposed for separate GPL distribution; do not relicense Journy application without explicit owner approval.
- Test exact release candidate on Chromium/WebKit, actual physical iPad, online/offline playback and fallback, storage isolation, alarms and all senior regressions. Use fictional data only.
- Existing Convex project, login sessions, data, hosting plan and production configuration remain unchanged until all gates pass. No cost commitment. No release authorization implied by this ADR.

Decision: preserve the validated Piper work and source provenance; do not ship the coupled browser integration as proprietary software on an unverified assumption. A separately managed generic TTS service is the clearest Piper separation option but does not satisfy all tablet requirements; evaluate an independent offline companion or permissive engine before replacing system speech in production.
