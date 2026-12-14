# Production transition — Journy V1.2.1 administrative
Status: PREPARATION ONLY. No production execution authorized. Current Render service remains the existing address. Base production voice fixes 7eb9e2f retained. All execution steps require the owner's express release approval and final CI success.

## Gate A — inventory and backup
- Confirm target Convex project/deployment is the actual EU production deployment, and Render's currently live commit. Confirm no payment method, no paid plan, and enough free database/file bandwidth and storage for a single manual export. If insufficient, stop, do not upgrade or delete backups.
- Ensure all family devices have synchronized, no pending local edits/conflicts, no unsaved forms. Never clear browser/PWA storage, service worker caches or accounts to force a migration.
- Through the authenticated Convex Dashboard, take a manual backup including file storage; download it to private local encrypted storage. Alternatively, using the existing authenticated project and verified target: `npx convex export --prod --include-file-storage --path <private-path>/journy-pre-v121.zip`. Check ZIP integrity, counts for users, access, families, records, images, auth components and storage references. The backup must never be attached to a public GitHub run or repository. Keep auth configuration, environment variables, existing scheduled work inventory and exact previous source commits privately; database export alone does not include them.
- No account names, photos, keys, or backup contents in CI logs. Record only counts and integrity proof locally. Test backup/restore on fictitious disposable local data, not a copy of the real family in public CI.

## Gate B — additive server, before frontend
- From the exact verified candidate, run `npx convex deploy --dry-run` with the authenticated target confirmed. Review actual schema and functions. Do not disable schema validation or bypass deployment warnings. No production writes before explicit authorization.
- Deploy only the additive compatible backend after approval. Keep JOURNY_BIRTHDAY_V3 off; do not prepare a family yet. No reset, import, replacement, reconfiguration of authentication, or scheduled-task changes. Verify existing protocol 2 accounts still work, photos/appointments/birthdays remain present, and owner/reader/senior rules on isolated fixtures; check real existing account session read-only.
- If the production backend cannot be authenticated/identified, stop.

## Gate C — frontend, same Render service
- Build exact tested commit using the existing Render-free configuration and current public Convex origin. Verify existing calendar-v2 setting is preserved, update mechanism and PWA identity unchanged. Publish to the existing address, not a new service. Confirm live commit and app version.
- On actual PC, phone and tablet, update without deleting storage; verify login, synchronization, senior profile and voice. Confirm other family devices have upgraded too. Normal administration works before contact and role activation. Older clients remain compatible until preparation.

## Gate D — per-family guarded activation
- Only after every device is updated and synchronized and the owner explicitly approves the reviewed release including activation, call the internal preparation on the intended family only. Record returned since time privately. Do not change any other family. Older protocols will then be blocked.
- Wait for actual elapsed 24h05 (not simulated). Inspect status and pending edits, verify access again; enable JOURNY_BIRTHDAY_V3 only if approved and free quotas confirmed. Field/role writes remain server-gated by family timestamp and protocol 3; setting the flag alone does not activate other families.
- Verify contact fields and role changes on an authorized fictitious or approved test account, never modify the real senior's data or any real person's role merely as a test. No new passwords or real birthdays without explicit instructions.

## Rollback
Before preparation, frontend rollback to previous compatible version is possible; keep additive backend if it is healthy. Before the first extended contact or permission write, internal preparation can be cancelled if needed. After first such write, v2 cannot safely parse/handle the data; do not restore an incompatible frontend or strip contact fields. Keep a v3-compatible fix-forward or rollback candidate. Never restore the pre-release database automatically: that would overwrite later changes. Any data restoration requires separate explicit approval and a recovery plan preserving post-backup changes.

References: https://docs.convex.dev/database/backup-restore ; https://docs.convex.dev/cli/reference/export ; https://docs.convex.dev/cli/reference/deploy ; https://docs.convex.dev/production/overview

## In-place local proof
The exact candidate backend from 6a5ee67 was upgraded over the populated previous backend 7eb9e2f in a single disposable Convex deployment. CI 49285899976 passed: 4 existing accounts, unchanged sessions and login IDs, 2 isolated families, 7 records, identical photo bytes, reminder acknowledgment, both protocols before activation, and activation locked. The subsequent accessibility label correction affects only frontend. This is not a production backup or a production test.
