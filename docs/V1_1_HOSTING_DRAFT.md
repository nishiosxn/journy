# Journy V1.1 RC1 — isolated hosting draft (do not deploy)

## Verified public conditions — 2026-12-01
- Convex Free has hard resource caps (not Starter pay-as-you-go), including 1M calls/month, 0.5 GB DB, 1 GB/month DB I/O, 1 GB file storage and 1 GB/month file egress. Limits are per team unless specified. Sources: https://docs.convex.dev/production/state/limits and https://www.convex.dev/pricing.
- Ireland, aws-eu-west-1, is explicitly available on Free (https://news.convex.dev/we-finally-got-our-eu-visa/; https://docs.convex.dev/production/regions). The 30% surcharge applies to paid usage; do not activate a paid plan. No account-specific billing state was inspected. Convex Free normally does not require a credit card; if signup or project creation asks for a card, stop.
- Render static sites are free, use HTTPS and share workspace pipeline/bandwidth quotas. Without a payment method, usage exhaustion can suspend services or builds rather than bill (https://render.com/docs/free; https://render.com/docs/static-sites; https://render.com/docs/your-first-deploy). Verify billing and remaining usage in the existing workspace before creating any site. No custom domain, compute service, database, disk, additional paid build resources or previews.
- Read-only inventory confirmed existing journy-beta site is on release/v1.0-rc3.4 with manual deployment. Do not edit that site, its environment, its branch or its domain. No service created. New name proposal journy-v11-rc1, actual hostname subject to availability.

## One manual approval sequence (future, only with explicit permission)
1. User signs in to Convex Dashboard (https://dashboard.convex.dev/) and selects a dedicated Free team/project in Ireland. Verify plan is exactly Free, no payment method and correct region; never use another project's deployment, a temporary preview or Starter. Capture non-secret confirmation only. Do not provide login credentials or admin/deploy keys in chat. No account can be created or checked from the current connected tools.
2. After approval, create dedicated production backend and generate typed bindings; review exact target and use Convex CLI dry-run before deployment. Refer to https://docs.convex.dev/cli/reference/deployment and https://docs.convex.dev/production/overview; confirm pinned CLI supports commands. Set JOURNY_APP_ORIGIN to actual dedicated Render HTTPS origin in backend production environment. Never set local test flags. No Supabase.
3. Render: in My Workspace inspect billing (no payment method; enough included usage) then create only one separate **Static Site**, using repository nishiosxn/journy and branch work/v1.1-convex-sync, pin exact green commit. Creating site triggers initial publication, so this step is prohibited until explicitly authorized. Auto deploy Off; PR previews Off; publish directory dist; build command npm ci --no-audit --no-fund && npm run build:rc1. Set SKIP_INSTALL_DEPS=true to avoid duplicate installation. Use existing free build plan only. Set env variables in new site's settings as below; verify actual site URL before enabling private photo CORS.
4. Frontend build is intentionally fail-closed. Set these non-secret values in the new site's build environment:
   - JOURNY_PLAN=free
   - JOURNY_REGION=aws-eu-west-1
   - JOURNY_NO_PAYMENT_METHOD=confirmed (only after checking both dashboards)
   - JOURNY_STATIC_HOST=render-free
   - JOURNY_RC_SHA=exact 40-character verified commit SHA
   - JOURNY_APP_ORIGIN=actual https://journy-v11-...onrender.com origin
   - VITE_JOURNY_SYNC_PREVIEW=true
   - VITE_CONVEX_URL=actual https://...convex.cloud origin (no trailing slash)
   No secrets or backend deploy key in Render build. check:rc1 validates strings, exact commit and expected origins, not real provider billing/region; refuses legacy RC3.4 origin, local test flags, extra VITE variables and deployment credentials. CI verifies with fictional URL only. No script deploys anything.
5. On explicit authorization only, publish new site, verify exact CORS, confirm no personal data in artifact, test with fictional accounts across distinct networks. Data private by authenticated server authorization; static bundle URL itself public. Before personal data, review DPA and privacy/health-data considerations. Test actual tablet with local voice available, secure backup, restore, quotas and offline reboot. Retain RC3.4 unchanged. Abort on any payment requirement, unknown ownership, wrong region, nonzero billing exposure or failed tests.

## State
Configuration draft only; no new Convex account, no Render site, no backend deployment, no card, no spending. Actual dashboard verification and remote end-to-end testing pending.


## Invitation-only initialization (RC1 follow-up)
After the dedicated production backend is explicitly authorized and deployed, use the authenticated Convex Dashboard internal function admission:issueOwnerCode with SHA-256 digest of a locally generated random 24-byte hexadecimal code. Never publish or log the raw code. It expires in 24 h and is consumed transactionally at successful registration. The first owner can create one family; new relatives use owner-issued one-time codes at signup and immediately receive the invited role. Existing accounts can join by raw code. No public owner grant endpoint. Limits: 50 lifetime accounts per deployment, 12 active members per family, 10 invitations per rolling 24 h per family, 4 memberships per existing account, 8 administrator-issued bootstrap grants. Password library retains its rate limiting. These do not prevent arbitrary network requests or denial of service; inspect quotas and disable exposure if abuse occurs. The adapter uses the pinned Convex mutation _handler to wrap signup in the same transaction, with tests before upgrades. Existing preview accounts retain memberships; no automatic owner grant to old standalone accounts. No actual code issued to cloud.

To generate the bootstrap code locally (not in CI or chat), run Node 22:

```sh
node --input-type=module -e 'import {randomBytes,createHash} from "node:crypto";const c=randomBytes(24).toString("hex");console.log("Code privé:",c);console.log("Digest:",createHash("sha256").update(c).digest("hex"))'
```

Keep the code privately; pass only the digest to the internal dashboard function. Remove any copied raw code from shared clipboard/history after enrollment. Registration UI forwards the invitation at account creation; a relative does not need to join again. Owner-only family creation is hidden for other accounts. After the first owner creates the family, invite each relative with the desired role.
