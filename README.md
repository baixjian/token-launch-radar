# Token Launch Radar — formal entry (token-radar-01)

Local build only. **Not submitted, not pushed to any GitHub repo.**

Built from the official make.fun kit at
`~/workspace/token-radar-kit/token-radar-01-kit/`, starter as the base,
against the sealed snapshot `input/snapshot.json`
(758 protocols, watchlist 40 slugs, floor $50,000,000, as of 2026-11-14).

## Model — radar-2 (lib/model.ts)

The starter's flat 0.25×TVL multiple was replaced with a peer multiple
computed from the sealed snapshot itself:

- `peerRatio` = median `mcap_usd / tvl_usd` of traded protocols in the same
  category (market cap > 0, TVL ≥ $1M), when at least 5 such protocols exist;
  otherwise the global median over all traded protocols. Ratios are capped
  to [0.05, 3.0].
- Sealed snapshot: global median 0.2138 (n=128 traded). Category medians
  used include Dexs 0.3424 (n=11), RWA 0.2748 (n=9), Lending 0.1324 (n=15),
  Yield 0.1914 (n=9), Canonical Bridge 0.7464 (n=8).
- `implied = round(tvl × peerRatio × (1 + clamp(change_7d, -60, 120)/100 × 0.5)
  × (0.6 + min(age_days, 1095)/1095 × 0.4))`, at least $1.
- `launch_odds` (0–100, heuristic only): 10 base + up to 40 size (log TVL
  $1M–$1B) + up to 20 chain spread (≤5 chains) + up to 15 age (≤3y) + up to
  15 seven-day momentum (-20% to +30%).
- Farm plan: 5 steps per row, 20–600 chars each, derived from the
  protocol's category, chains, TVL and age — no name is special-cased.
- `vendor/makefun-board.ts` is the kit's file byte-for-byte (sha256
  9ca51b6e5cd84fe46cb0efa61e2ea99365a1fb0e21f2b75e6007f977f0dc326e);
  it was not edited.

`dashboard/app.js` was updated to match: its in-page recompute of implied
value now uses each row's `peer_ratio`, the model panel states the
peer-ratio formula, and the detail view shows peer ratio and launch odds.
Verified: the dashboard recompute matches `board.json` on all 200 rows.

## Build

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node --experimental-strip-types main.ts \
  --input ~/workspace/token-radar-kit/token-radar-01-kit/input/snapshot.json
```

Node 24 on this VM; the entry itself uses the standard library only.

## Verified output (out/)

- `board.json`: 200 rows — 40 watchlist + 160 early — ranks sequential,
  implied values strictly decreasing, all > 0; watchlist covered 40/40.
- `data.js`: same 200 rows plus 24 live-token protocols.
- `dashboard/`: 3 local files, no external network references.
- `screenshots/`: 3 starter placeholder images (1-board, 2-detail,
  3-filtered) — **must be replaced with real screenshots of this entry
  before submission**.
- `dossier.json`: built by `vendor/makefun-board.ts`
  (schema `makefun/dossier/v1`, 3 images, ~30.7k chars of text).

## Known limitations

- Risk Curators and Onchain Capital Allocators dominate the top: their
  categories have too few traded protocols in the sealed snapshot, so they
  fall back to the global median (0.2138) and rank on TVL alone. They are
  vault curators, not standalone protocols.
- USDD ranks 4th (CDP, global peer) — it is on the house watchlist, so the
  board must cover it; the model does not exclude it.
- Launch odds are a documented heuristic, not a prediction.

## Still needed for a real submission

- A public GitHub repo created after the competition opened, OSI licence,
  with this entry at the root; the kit's `init` / anchor flow.
- 3 real screenshots of this entry's dashboard (board, detail, filtered).
- Transcript bundle via the kit CLI (`node cli/makefun.mjs bundle`) from
  the sessions that built this entry.
- Submission via the kit CLI with the connected make.fun account
  (@hazel-marten-90-8220), before 2026-12-14 10:00 UTC. At most 5
  submissions a day, 10 in total; the last one before the deadline is final.
