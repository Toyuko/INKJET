# Mobile client demo — route inventory

All Expo Router screens under `apps/mobile/app`.

## Tabs

| Route | File | Purpose |
|-------|------|---------|
| `/` | `(tabs)/index.tsx` | Home |
| `/shop` | `(tabs)/shop.tsx` | Catalogue categories + search |
| `/printers` | `(tabs)/printers.tsx` | My Printers list |
| `/support` | `(tabs)/support.tsx` | Support centre |
| `/account` | `(tabs)/account.tsx` | Account hub |

## Auth

| Route | File | Purpose |
|-------|------|---------|
| `/sign-in` | `(auth)/sign-in.tsx` | Email/password |
| `/sign-up` | `(auth)/sign-up.tsx` | Register + ABN |
| `/verify-email` | `(auth)/verify-email.tsx` | Email verification + finish onboarding |
| `/reset` | `reset.tsx` | Password reset deep link |

## Shop / commerce

| Route | File | Purpose |
|-------|------|---------|
| `/shop/[category]` | `shop/[category].tsx` | Category products + prices when allowed |
| `/product/[slug]` | `product/[slug].tsx` | Product detail |
| `/quote/request` | `quote/request.tsx` | Quote cart submit |
| `/quotes` | `quotes/index.tsx` | Quote list |
| `/quotes/[id]` | `quotes/[id].tsx` | Quote detail / accept / decline |
| `/rfq` | `rfq.tsx` | Request any machine |
| `/spare-parts` | `spare-parts.tsx` | Spare parts browser |
| `/trial` | `trial.tsx` | Trial / sample print |
| `/trade-in` | `trade-in.tsx` | Trade-in request |
| `/rewards` | `rewards.tsx` | Loyalty / vouchers |

## Printers / console

| Route | File | Purpose |
|-------|------|---------|
| `/printers/register` | `printers/register.tsx` | Registration + warranty preview |
| `/printers/[id]` | `printers/[id].tsx` | Printer detail |
| `/scan` | `scan.tsx` | Camera QR / MAC |
| `/q/[code]` | `q/[code].tsx` | HTTPS QR resolver |
| `/console` | `console/index.tsx` | Printer Console list |
| `/console/add` | `console/add.tsx` | Add by MAC |
| `/console/[id]` | `console/[id].tsx` | Live status |
| `/console/web` | `console/web.tsx` | Embedded Web Console |
| `/console/gateways` | `console/gateways.tsx` | Gateway devices |

## Support / media

| Route | File | Purpose |
|-------|------|---------|
| `/support/care-guide` | `support/care-guide.tsx` | Cartridge Care Guide |
| `/support/error-lookup` | `support/error-lookup.tsx` | U2 / SPH lights |
| `/support/report` | `support/report.tsx` | New ticket |
| `/support/ticket/[id]` | `support/ticket/[id].tsx` | Ticket detail |
| `/support/downloads` | `support/downloads.tsx` | Documents |
| `/support/software` | `support/software.tsx` | NexLink / Xonnect / firmware |
| `/watch` | `watch.tsx` | YouTube |
| `/video-upload` | `video-upload.tsx` | Reward video upload |
| `/software` | `software/index.tsx` | Software hub |
| `/software/nexlink` | `software/nexlink.tsx` | NexLink |

## Account / team / inbox

| Route | File | Purpose |
|-------|------|---------|
| `/account/add-business` | `account/add-business.tsx` | ABN business create |
| `/account/team-members` | `account/team-members.tsx` | Permissions |
| `/account/payments` | `account/payments.tsx` | Stripe methods |
| `/team` | `team/index.tsx` | Team requests |
| `/team/new` | `team/new.tsx` | New request |
| `/team/[id]` | `team/[id].tsx` | Request detail |
| `/chat/[type]/[id]` | `chat/[type]/[id].tsx` | Chat thread |
| `/inbox` | `inbox.tsx` | Notifications |
| `/join/[token]` | `join/[token].tsx` | Team invite |

## Agent / growth deep links

| Route | File | Purpose |
|-------|------|---------|
| `/agent` | `agent/index.tsx` | Agent portal |
| `/agent/apply` | `agent/apply.tsx` | Application |
| `/agent/lead` | `agent/lead.tsx` | Lead registration |
| `/agent/website-kit` | `agent/website-kit.tsx` | Embed kit |
| `/r/[code]` | `r/[code].tsx` | Referral |
| `/s/[code]` | `s/[code].tsx` | Share link |

## Navigation contract

Customer demo uses the five tabs only for primary navigation. Secondary screens open from stack headers. Agent portal is reached from Account when the business type/role is agent or distributor.
