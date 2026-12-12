# Journy voice comparison — verified 2026-12-12

## Evidence

- Piper integrated reference: CI 48974890992 (93,151,810 installed bytes; both browsers passed real playback, offline restart, family scope and senior regressions).
- Piper reproducible build: CI 48976884582 (Chromium/WebKit success; all three phonemizer files reproduced byte-for-byte).
- Piper benchmark: CI 48977668628, commit f99b4e0, job 150642793037, success. WAV archive 16617973963.
- Pocket Estelle: CI 48978552798, commit d436986, job 150645659352, success. WAV archive 16619085755.
- Both archives expire 2026-12-15 around 13:00 UTC. They contain fictional text only, not model binaries or family data.

## Measured results

Four identical input announcements, including a date/time with digits. Pocket normalizes numbers to spoken French; tokenizer parity, valid decoded PCM, non-silence, no saturation and EOS checks passed. All four online phrases and two offline phrases passed on both Chromium and WebKit. Offline restart uses one cached SIMD runtime. No external inference.

| Measurement | Piper Chromium | Pocket Chromium | Piper WebKit | Pocket WebKit |
|---|---:|---:|---:|---:|
| Cold load (ms) | 1201.6 | 1764.6 | 1254 | 1672 |
| Phrase 1 (ms) | 820.7 | 2948.4 | 813 | 3147 |
| Phrase 2 (ms) | 823.7 | 3004.4 | 890 | 3132 |
| Phrase 3 (ms) | 1057.5 | 3975 | 1128 | 4192 |
| Date/time (ms) | 670.4 | 2546.6 | 759 | 2686 |
| Cold browser process RSS baseline (bytes) | 611008512 | 611381248 | 557010944 | 550027264 |
| Cold browser process RSS peak (bytes) | 1174159360 | 1223069696 | 1189638144 | 1202954240 |
| Cold RSS delta (bytes) | 563150848 | 611688448 | 632627200 | 652926976 |
| Installed asset bytes (separate tests) | 93151810 | 132173331 | 93151810 | 132173331 |

Pocket offline after reload peak aggregate RSS 1,676,992,512 bytes Chromium and 1,494,970,368 WebKit. These are not comparable with Piper cold peaks; no matched Piper offline RSS measure. Separate Linux CI runs, approximate aggregate RSS counts shared pages more than once, not actual iPad app RAM. Timing is generation of full audio, not playback start; Pocket is roughly 3.7x slower on these runs. No listening score, pronunciation transcription or physical tablet proof. Pocket waveform peak/RMS and active fraction passed; zero clipping in tested samples, which does not establish intelligibility or naturalness.

## Recommendation

Piper is the best measured performance reference, smaller and faster, and more extensively integrated. Its GPL scope for combined browser distribution remains unresolved, despite reproducible binaries. Do not distribute that candidate as proprietary software without clearance.

Pocket is the preferred next integration candidate for a standalone free offline Journy intended for future commercial distribution, conditional on actual listening (especially dates, numbers, names and intelligibility for older adults), iPad memory/stability tests and full distribution license audit. Model card declares CC BY 4.0; upstream Kyutai code MIT; Estelle reference recording identified as CC0; browser tokenizer @huggingface/tokenizers 0.1.3 declares Apache-2.0; ORT MIT. Preserve complete attributions and notices, verify all actual distributed artifacts and applicable terms. No application license change. Pocket pack is about 39 MB larger. Pre-generate short announcements, retain immediate system-voice fallback, do not persist text/audio or transmit family data, isolate worker lifetime per family, avoid concurrent sessions and cache one WASM variant. Test on a real iPad before deployment. No change to production, Convex, accounts or data; no paid services.

Audio:
https://github.com/nishiosxn/journy/actions/runs/48977668628/artifacts/16617973963
https://github.com/nishiosxn/journy/actions/runs/48978552798/artifacts/16619085755
