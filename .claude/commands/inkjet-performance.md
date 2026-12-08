---
description: Measure INKJET performance — Worker bundle/cold start, Neon query patterns, Next.js bundle, mobile lists
argument-hint: "[api | web | db | mobile | all]"
---
Area: $ARGUMENTS (default: all). Measure before recommending; every claim needs a number or a file:line.

- **Worker**: `pnpm --filter @ijp/api cf:check`, record total + gzip size; inspect `.wrangler/dry-run` for the largest contributors (aws-sdk, pdf-lib, stripe, better-auth). Check `cf-entry.ts` dynamic imports keep cold paths lazy. Look for per-request work that could be module-level.
- **DB (Neon HTTP)**: each query is a round trip — find N+1 loops (`for ... await db.select`), missing `inArray` batching, missing indexes on FK/filter columns in `packages/db/src/schema`, unbounded selects without `limit`/pagination in list routes.
- **Web**: `pnpm --filter @ijp/web build` and read the route table (size / First Load JS); flag client components that could be server components, large JSON imports (`src/data/catalogue-seed.json`) into client bundles, missing `next/image`.
- **Mobile**: FlatList usage (keyExtractor, memoised renderItem), react-query staleTime, image caching via expo-image.
Rank findings by expected impact/effort; implement only what the user approves, then re-measure.
