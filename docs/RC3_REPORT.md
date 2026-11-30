# Journy RC3 comfort — validation report

Release candidate eed210f1733e7d27b301bf8578fa5f8b8b062703. 127 checks (91 PASS + 36 responsive), no known npm audit vulnerability, no errors reported. https://github.com/nishiosxn/journy/actions/runs/46495126339
Visual check: five viewports on Chromium/WebKit, editor without scroll on default view, 24-hour time, corrected 1024x600. https://github.com/nishiosxn/journy/actions/runs/46495197956
Migration RC2 → RC3 (before final UI-only correction): 2 passes on compiled builds with synthetic photo, member identifiers and names, events, messages, prefs and reminder ledger conserved. https://github.com/nishiosxn/journy/actions/runs/46493764589
Large backup >25 MB round trip and offline restore, three imported images, five messages, album rotation, voice mock, first relative removal: validated on both browsers.

Piper separate native CPU experiment: GPL-3.0 engine, Siwis model card CC BY 4.0, model 63,221,984 bytes, load 0.247 s, synthesis 0.096/0.107/0.086 s for three fictitious phrases. https://github.com/nishiosxn/journy/actions/runs/46492802166
No browser inference or physical performance verified; Piper not integrated in release. Voice system default fallback may be remote depending on OS/browser.

RC3 Render plan exe-dc6st495efls73fs6mo0 updates only existing site branch and pinned build command, no new service. Requires explicit approval; no deployment. RC2 remains public, old releases unchanged. Public audit prepared on audit/rc3-public-prepared. Storage remains local, photos not hosted. Persistent storage request is not a guarantee. Images within IndexedDB snapshot rather than separate blobs, concurrent edits across tabs not transactional; backup prior to update recommended. 120 MB backup limit, 50 photos per import, browser capacity and RAM constrain actual use. No physical tests performed.
