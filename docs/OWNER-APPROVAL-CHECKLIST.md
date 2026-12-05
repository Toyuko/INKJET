# Owner approval checklist

Decisions that need the business owner. Engineering will not guess these.

## Credentials (paste into Wrangler/Neon secrets yourself; do not commit)

- [ ] ABR GUID (free)
- [ ] Resend: approve sandbox send and, later, verify a sending domain
- [ ] Xero DEMO app: client id/secret, tenant, webhook key
- [ ] Stripe **test** secret, publishable key, webhook secret (never `sk_live_` until a separate written go-live)
- [ ] R2 S3 API keys if private uploads must be proven

## Data and money

- [ ] Approve applying migrations `0003` and `0004` on the **staging** Neon database
- [ ] Confirm hardware commission stays 30% ex GST and allocated consumables credit stays 10% ex GST
- [ ] Confirm minimum agent payout AUD $100 and that payouts stay manual (no stored bank details)
- [ ] Supply ABS postcode boundaries if the Area Map should draw shapes
- [ ] Supply official NexLink, Xonnect, and Net Commander installers (do not ask engineering to fetch unofficial copies)
- [ ] Confirm campaign reward rules before any voucher is issued

## Release

- [ ] Staging deploy of `cursor/autonomous-prompts-27-29` **after** migrations
- [ ] Controlled pilot vs wait
- [ ] Production DNS, Apple/Google accounts, and code-signing certs (all paid — separate approval)
- [ ] Turn on `REQUIRE_STAFF_2FA` only after every staff user has enrolled

## Not requested

Engineering will not merge `main`, buy domains, change DNS, or enable paid Cloudflare/Vercel/AWS upgrades without a new instruction.
