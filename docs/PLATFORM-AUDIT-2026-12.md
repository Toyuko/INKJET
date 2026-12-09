# INKJETPRINT platform audit: December 2026 (stage 1 of the transformation brief)

Date: 2026-12-08 · Branch: `Claude` (uncommitted) · Scope: stages 1–4 of the brief (audit, critical bugs, security, architecture), plus a design-token foundation. The visual redesign (stages 6–10) has **not** been done yet. See "Not done, and why".

Evidence rule: every finding below was read in the source, and every result comes from a command that was actually run. Scores are given only where there is evidence. Areas that were not measured are marked **not scored**.

---

## 1. Checks run

| Check | Before | After |
|---|---|---|
| `pnpm typecheck` (8 packages, `--force`) | pass | pass |
| `pnpm test` (`--force`) | 135 tests: 126 pass, 9 skipped, 0 fail | 149 tests: 140 pass, 9 skipped, 0 fail (+14 new API regression tests) |
| `pnpm --filter @ijp/api cf:check` (wrangler `--dry-run`, no upload) | — | pass, 5,825 KiB / **1,108 KiB gzip** (free-plan limit is 3 MB) |
| `pnpm --filter @ijp/web build` | — | pass, 66 static pages |
| `cargo check` (desktop `src-tauri`) | — | pass |

The 9 skipped API tests are live-HTTP cases that need `IJP_API_BASE_URL`. **Not run:** ESLint, Playwright, axe/Lighthouse, DB integration tests. None of these are set up in the repo, so this report makes no claim that they pass.

---

## 2. Findings and fixes (most severe first)

### Fixed: high

| # | Area | Defect | Fix |
|---|---|---|---|
| H1 | RFQs (`POST /v1/rfqs`) | **Cross-tenant write.** An agent could create an RFQ for *any* `forBusinessId`, with no lead or ownership check. Quotes already enforced an accepted lead, but RFQs did not. | Requires an accepted lead for that customer, the same rule as agent quotes. |
| H2 | Quote accept | When `pay` was `card`/`becs` and the payment method was missing or belonged to another business, the quote was **already accepted, an order was created and a Xero accept was queued**, and only then did the call fail. The result was a stuck accepted quote with an unpaid order. | The payment method is resolved before the status transition. Stripe failures are now logged instead of being caught silently. |
| H3 | Admin products (`GET /v1/admin/products`) | Every staff member (not only admins) received **RRP and distributor buy prices**, which contradicts the portal's rule that only admins see price data. | Non-admin staff get `rrpCents`/`buyCents` set to `null`. `POST /admin/products` with prices now requires an admin, matching `PATCH`. |
| H4 | Admin quote edit (`PATCH /v1/admin/quotes/:id`) | Any staff member, with no area check, could rewrite lines on **accepted, invoiced or paid** quotes, with qty 0 or negative totals. A missing quote returned 200. | Requires the `quotes` area. Lines are locked once a quote is accepted or closed. Qty ≥ 1, total ≥ 0, length limits, 404 when missing, and an audit record with before/after totals. |
| H5 | Pricing replace (`PUT /v1/admin/pricing/:table`) | The body was cast without validation, then `DELETE` all rows and `INSERT`. On Workers/neon-http there is no transaction, so a bad row **wiped the price groups, contracts, breaks, freight or block list**. | The input is validated (array of rows, at most 5,000). The previous rows are snapshotted and restored if the insert fails. |
| H6 | Customer quote view (`GET /v1/quotes/:id`) | The raw quote row was returned, including `routeReasons` (staff router reasons, e.g. area-check / allocation hits, "price not set") and `assignedStaffUserId`. | `withoutStaffQuoteFields()` strips them on both branches. Unit-tested. |

### Fixed: medium

- **Admin area scoping.** Trade-in valuation (`approvals`), lead approval (`agents`), video approval (`videos`), quote detail and RFQs/RFQ files (`quotes`) had no area guard. Trade-in valuation also returned 200 for a missing id.
- **Staff fleet view** listed Site Gateways (names, PC names) for businesses that had **not** opted in to share printer status. Gateways now follow the same opt-in as printers.
- **Printer Console.** `PATCH /console/printers/:id` accepted another business's `equipmentId`/`siteId`/`lineId`. `POST` and gateway create/patch didn't check site or line either. A shared `assertOwnRefs()` now checks all of them. A MAC change is checked for duplicates. History `?days=abc` produced `NaN` and an invalid query, so it is now clamped to 1–90. Command-log `at` must be ISO-8601 (it used to insert `Invalid Date`). Gateway `lastIp` now uses the trusted client IP instead of raw `X-Forwarded-For`.
- **Support tickets** could reference another business's `equipmentId`/`consolePrinterId`. Both are now checked.
- **Upload ownership**: trade-in `mediaKeys` and ad-campaign `proofKeys` weren't checked with `ownsUploadKey`. They are now.
- **Stripe webhook** marked the event as processed *before* handling it, so if a handler threw, Stripe's retry was dropped as a duplicate. The marker is now written after the handlers run (they are idempotent).
- **Desktop (Tauri)**: `open_web_console` checked the host with string trimming. It now uses the parsed URL host, and allows only http/https on private addresses. `udp_broadcast` accepted any destination, so it is now limited to broadcast or private addresses. Network timeouts are capped at 30 s.

### Fixed: web
- **The web `proxy.ts` never ran** (found 2026-12-09). It sat at `apps/web/proxy.ts`, but with a `src/app` layout Next.js only loads `src/proxy.ts`, so the build had an empty proxy manifest and `/account`, `/admin` and `/agent/portal` rendered for signed-out visitors with no redirect. The API still enforced access, so no data was exposed. Moved to `apps/web/src/proxy.ts`. Verified: `/account/orders` with no cookie now returns 307 to `/sign-in?next=…`.
- Site-wide `canonical: "/"` in the root layout was inherited by every page without its own (for example `/nexlink`), which tells search engines those pages duplicate the homepage. It has been removed. Each public page sets its own canonical.
- `--green-dark` (used for link and green text) measured **3.99:1** on white, which fails WCAG AA. It is now `#3f7a0c` (**5.25:1**).
- Added a global `:focus-visible` ring, a skip-to-content link with `id="main"`, `prefers-reduced-motion`, and 44px touch targets on coarse pointers.
- Added design tokens for spacing, type scale, radius, elevation, focus and motion in `globals.css`. These are the foundation for the redesign.

### Open: needs a decision or more work (not fixed)

| # | Severity | Issue | Why not fixed now |
|---|---|---|---|
| O1 | High (staging), **confirmed 2026-12-09, fixed in code** | Rate limits behind the Vercel rewrite were keyed per Vercel egress IP, not per visitor (two requests via the website created buckets for two different non-client IPs; a direct request created one for the real client IP). | **Fixed in code, inactive until you set the secret.** `apps/web/src/proxy.ts` rewrites `/v1/*` and `/api/auth/*` with `x-ijp-client-ip` (visitor IP from Vercel's own headers) and `x-ijp-edge-key` (`EDGE_PROXY_SECRET`), and always strips client-sent copies. The API trusts the IP only on a constant-time secret match (`packages/shared/src/edgeProxy.ts`, `lib/security.ts`). Verified locally end to end with `next start` and an echo server. **To activate:** set the same ≥ 32-char `EDGE_PROXY_SECRET` in Vercel env and `wrangler secret put`, then redeploy both. |
| O1b | Medium (staging), **fixed** | The KV limiter wrote on every request (the free plan allows about 1,000 KV writes a day) and threw if KV failed. | It now fails open on KV read/write errors, and requests already over the limit no longer write. The get-then-put race remains (KV has no atomic increment), so bursts can still slightly exceed a limit. |
| O2 | Medium | Payout requests and agent pin limits are read-then-insert with no lock. Concurrent requests can exceed the eligible balance or `MAX_ACTIVE_PINS`. | neon-http has no interactive transactions. The fix is a DB constraint, or a guarded `INSERT … SELECT` with a migration. |
| O3 | Medium | Two concurrent quote requests can both claim the same voucher (the check and the `update` are separate). | Same pattern as O2: add `isNull(usedOnQuoteId)` to the update and reject on a short count. |
| O4 | Medium | `POST /console/printers/:id/authorize` returns a random `ticket` that is never stored or verified, so Start/Stop authorisation is effectively enforced only on the device. | This is a protocol design decision (decision 44: nothing in the cloud starts or stops a printer). Signed, short-lived tickets would need device changes. |
| O5 | Policy | Agents see full customer quotes (lines and totals) via `GET /quotes/:id`, and the agent dashboard sums `subtotalCents`. Meanwhile `/agents/earnings` deliberately hides the customer sell price. | This is inconsistent, but it's a business rule (decision 61 scope). It belongs in `OUTSTANDING-DECISIONS.md` and shouldn't be decided silently. |
| O6 | Low | Admin quote edit computes GST as a flat 10% (it ignores export 0% and freight lines). Staff `notes` overwrite the customer's notes and are visible to the customer. | A product decision about how quote notes and GST should behave. |
| O7 | Low | `DELETE /payments/methods/:id` doesn't detach the method in Stripe. A presigned PUT advertises `maxBytes` but doesn't enforce it. Public `/share/:code` and `/r/:code` counters have no rate limit. Catalogue search doesn't escape `%`/`_`. | Small follow-ups. |
| O8 | Low | Team-group chats are readable by every member of the business, not only the group's members. Joining by invite doesn't require a verified email. | Need confirmation of the intended privacy model. |

---

## 3. Architecture notes (observed, unchanged)

- Strong points: the single pricing engine (`services/pricing.ts`) with price-privacy tests; the lazy env/DB/queue proxies that make one codebase run on Node and Workers; consistent zod validation at the boundary; all webhooks verify signatures; staff-only settings keys are admin-gated.
- Weak points: route handlers are long, dense single lines, which makes review hard and hides defects like H1/H4. Most API "security" tests assert source patterns rather than exercising HTTP with a database. No ESLint or Prettier. `admin.ts` mixes about 59 handlers with uneven guards. Splitting it by area, with a guard per sub-router, would prevent a repeat of the unguarded-handler class of bugs.

---

## 4. Not done, and why

- **Visual redesign of the public site, customer, agent and admin portals (stages 6–10).** The brief asks for "professional product photography". The repo has partial catalogue images (`docs/MISSING-PRODUCT-IMAGES.md`), and I won't invent product shots or business metrics. A credible redesign also needs your sign-off on the visual direction. The token layer added here is the base that redesign will build on.
- **Playwright, ESLint, Lighthouse, accessibility automation.** Not installed. Per the project rules, adding them is proposed and not done without approval.
- **Live hardware tests.** No printer commands were sent. Console fixes were verified by typecheck, unit tests and `cargo check` only.
- **Staging verification of O1.** That needs requests against the deployed Worker.

---

## 5. Scores (out of 10, evidence-based)

| Area | Score | Evidence |
|---|---|---|
| Code quality | 6 | Strict TS and zod everywhere, typecheck clean. Dense one-line handlers and no linter. |
| Architecture | 7 | Clean Node/Workers split, shared rules package, typed client. `admin.ts` is monolithic. |
| Security | 6 (after fixes) | Sound fundamentals. This audit found 1 cross-tenant write, staff price exposure and a data-loss path (all fixed). O1–O4 remain. |
| Performance | not scored | Only the Worker bundle was measured (1.1 MB gzip, within the free plan). No Web Vitals or API latency were measured. |
| Public website UX/UI | not scored | Reviewed through code and CSS only (contrast/a11y fixes). No visual or browser review yet. |
| Customer portal UX/UI | not scored | Same as above. |
| Agent portal UX/UI | not scored | Same as above. |
| Admin dashboard UX/UI | not scored | Same as above. |
| Hardware integration reliability | not scored | No hardware testing. Protocol package has 13 passing unit tests. |
| Testing coverage | 4 | 149 tests, almost all unit or source-pattern. No DB integration, HTTP or e2e tests. |
| Production readiness | 3 | Production doesn't exist. Staging only. O1–O5 and the outstanding decisions are open. |
