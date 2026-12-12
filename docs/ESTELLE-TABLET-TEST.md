# Journy Estelle — isolated tablet trial

This candidate is based on cc4b27e; it never uses the production Convex URL, login sessions or family database. The test build disables cloud sync; use fictional appointments only. It is not a public release. Existing production remains untouched.

## What changed
- Estelle fixed French INT8 voice, one local worker, one inference job at a time.
- Optional installation verifies SHA-256 of every resource; selects one supported ORT WASM runtime.
- Compact FP16 embedding table and voice preset; float32 conversion only for requested token rows and per-synthesis state. No quality-changing quantization beyond the validated model.
- Prepare the next three reminders first, then birthdays, day summaries and event taps within eight unique entries / 8 MiB decoded audio. Text and audio are memory-only; worker terminated on family changes, backgrounding and after 15 seconds of idle time. Browser runtime may still retain process allocations.
- Immediate existing French system voice fallback if audio is not ready, suspended, unsupported or synthesis fails. No cloning or network inference.
- Existing Piper experiment stays untouched, no GPL Piper binaries included in the Estelle pack.

## Test on your iPad (private LAN, after CI is green)
1. Use a fresh clone on a PC, not an existing production working copy. Install Git, Node 22, Git Bash (Windows), and mkcert from https://github.com/FiloSottile/mkcert. No account or payment required.
2. Run `git clone --branch work/pocket-estelle-integration --single-branch https://github.com/nishiosxn/journy.git journy-estelle-test`, then `cd journy-estelle-test`.
3. Run `mkcert -install` on your own PC. Identify its private IPv4 address with `ipconfig` on Windows. Run `bash scripts/prepare-pocket-preview.sh YOUR_PC_PRIVATE_IPV4` from Git Bash (Linux/macOS also supported by the script; Windows build is not yet physically verified). The script builds the app with cloud disabled, downloads pinned pack assets and starts HTTPS bound only to that private IP on port 8443.
4. For this test only, transfer the PUBLIC `rootCA.pem` from the directory printed by `mkcert -CAROOT` to the iPad, using a trusted local method. Install it in iPad Settings > General > VPN & Device Management, then enable full trust in Settings > General > About > Certificate Trust Settings. Never transfer rootCA-key.pem or any private key; never trust a CA downloaded from the Internet. Allow private LAN firewall access to 8443 only if needed. No port forwarding.
5. On the same Wi-Fi open https://YOUR_PC_PRIVATE_IPV4:8443/ in Safari. No certificate warning is acceptable. Add to home screen under Journy Test. Family > Settings > Confort et souvenirs > Installer Estelle > Écouter Estelle. Return to senior, test a fictional appointment. Test offline reload and playback after installation, then reconnect. Do not log into a real family or import a backup.
6. Stop server with Ctrl+C. Remove only the test shortcut and its own site storage; remove temporary CA trust on iPad after the test. Do not clear the production site's data.

## Release limits
No public URL exists until an explicitly isolated host is prepared and validated. No production deploy, Convex changes, paid services or changes to overall licensing. The LAN procedure is prepared but physical iPad, Windows certificate setup, real memory pressure, and naturalness/intelligibility have not been tested. The existing model evidence is CI 48978552798; the integration requires its own CI and license review. See POCKET-THIRD-PARTY-NOTICES.txt. Fixed voice only; identify speech as synthetic and do not impersonate a person, clone without consent or pass it off as genuine recordings. No final legal opinion is claimed.
