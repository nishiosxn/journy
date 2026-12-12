# Estelle — distribution review for non-commercial tablet demonstration (2026-12-12)

The candidate code is eda62b6b66db967915ce36686832c0019ee3a673, proven green on both browsers in CI 48990223103; adb59bf adds documentation only. This branch is a deployment wrapper, not a change to the tested application or its general license.

## Evidence and scope

The exact model card was downloaded, checked against SHA-256 1e1ff9ffe57fd91b9306817acfe7007f356750ffbd4b9e381fa13b4574c33374 and printed in CI 48978552798. It identifies the original as kyutai/pocket-tts-without-voice-cloning/languages/french/model.safetensors@1e08e6a23401048648a9fdcfde2f89348215c2a7; the derivative is Vincweb's ONNX INT8 export at 84541283b060685dbc7f9f9d8066f4b00235820c. Both declare CC BY 4.0. Original attribution, conversion and model card must be retained. No further modification to weights or preset in Journy. Estelle is a predefined voice state from unmute-prod-website/developpeuse-3.wav. Kyutai's catalog explicitly makes its own recordings in that directory CC0 except three named recordings, none of which is developpeuse-3.wav.

- https://huggingface.co/Vincweb/pocket-tts-french-onnx
- https://huggingface.co/kyutai/pocket-tts-without-voice-cloning
- https://huggingface.co/kyutai/tts-voices/blob/main/README.md
- https://creativecommons.org/licenses/by/4.0/legalcode
- https://creativecommons.org/publicdomain/zero/1.0/
- https://github.com/kyutai-labs/pocket-tts/blob/main/LICENSE

The reference software is MIT; the browser implementation is Journy's own code. ORT 1.18.0 is MIT (upstream LICENSE and ThirdPartyNotices from tag v1.18.0 included), tokenizer 0.1.3 Apache-2.0 (package or exact upstream license, npm metadata and lock included). Pack build verifies hashes and includes licenses and credits. No Piper/eSpeak files. CC BY permits redistribution and commercial use subject to attribution, notices and identification of modifications; other rights and model use terms still apply. The test only uses the fixed predefined voice and synthetic announcements, no cloning feature, no impersonation, deception or presentation as authentic human recordings. No commercial legal opinion or blanket clearance of all future Journy features; existing weather service is non-commercial. Keep test non-commercial, fictitious data only, no production sign-in. This review does not change application licensing.

## Hosting

GitHub Pages is available free for public repositories for non-commercial project demonstrations, with published usage limits. Do not use it as commercial SaaS hosting. Standard public repository Actions runners are free. The Pages deployment artifact is retained only one day. The workflow refuses to replace an already responding Pages site, does not enable Pages or change repository settings, and does not touch Render, Convex, main, other repositories or any account data. It requires the user to select GitHub Actions under Settings > Pages if not enabled. The distinct origin from Render still shares the github.io hostname with other project sites; use the app's own scoped service worker and storage, and no real family data. No secrets required. Do not remove or change any other Pages site.

Docs: https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits ; https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site ; https://docs.github.com/en/actions/concepts/billing-and-usage .

## Hosting preflight outcome

Workflow 48991132536 and read-only diagnostic 48991209358: GitHub Pages is already enabled in workflow mode, HTTPS enforced. The root https://nishiosxn.github.io/journy/ responded HTTP 200; its HTML title is "Journy — Démonstration V0.7.1", with an application element. This is an existing older Journy deployment, not a free address or Estelle. The guards aborted both deployments before building/uploading any Pages artifact. No change to the existing site, main, Render or Convex. Do not remove the guard or replace this legacy demo. The next safe hosted route is a separate Render static-site origin after verifying zero-cost bandwidth/build allowance and billing settings (no payment method or effective zero overage cap; ensure other projects will not be suspended), or a new independently configured free hosting project. A GitHub Pages site on a separate project path still shares an origin with older Journy and requires independent storage/cache isolation before use. No live Estelle URL has been established. The private HTTPS LAN preview remains prepared without hosting charges.
