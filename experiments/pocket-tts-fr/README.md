# Pocket TTS French — isolated preflight

Candidate: Vincweb/pocket-tts-french-onnx revision 84541283b060685dbc7f9f9d8066f4b00235820c (6-layer INT8 French model derived from Kyutai). Fixed Estelle preset, no voice cloning. Model card declares CC BY 4.0 and credits Kyutai, conversion by Vincweb. Estelle's reference recording is identified as developpeuse-3.wav (CC0 per Kyutai voice catalog). Code of original Pocket TTS is MIT; ONNX Runtime is MIT. Verify the complete distributed dependencies, license notices, model/tokenizer/voice provenance, applicable use terms and commercial rights before any release. Do not copy upstream runtime source without a verified license.

Sources:
https://huggingface.co/Vincweb/pocket-tts-french-onnx
https://huggingface.co/kyutai/pocket-tts
https://huggingface.co/kyutai/tts-voices
https://github.com/kyutai-labs/pocket-tts
https://huggingface.co/Supertone/supertonic-3

Piper reference from CI 48974890992: 93,151,810 installed bytes; real integrated playback, offline restart, privacy and senior regressions passed. CI 48974147135 real generation 0.65–1.18 s for four fictional sentences, desktop Linux runners; not an iPad benchmark. Keep Piper proof intact.

This experiment first tests exact model files, ONNX Runtime WASM session creation and offline graph reinitialization in Chromium/WebKit, using only local origin, no accounts or real text, no artifact distribution. It does NOT generate speech yet. Next gate: build or license-audit a French tokenizer and generation loop, synthesize identical fictional phrases, test naturalness/intelligibility, numbers and dates, peak/RMS, speed, memory, offline playback and physical iPad. Model bundle is about 121 MB upstream before runtime, so not automatically superior to Piper. No production or backend changes. No paid services. Supertonic 3 is another candidate but its weights use OpenRAIL-M with use restrictions and a larger pack; validate independently. Do not choose a license based only on package metadata.
