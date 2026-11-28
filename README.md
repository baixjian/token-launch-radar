# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/baixjian/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/baixjian/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Token launch radar ranks pre-token protocols from a sealed DefiLlama snapshot by implied launch value (TVL × peer median mcap/TVL), with a static dashboard, a detail view per protocol, and a 5-step farm plan. Top: Steakhouse Financial $464.9M, Gauntlet $276.9M, Veda $266.2M. 200 rows, 40/40 watchlist covered.

## Run it

```sh
node --experimental-strip-types main.ts --input input/snapshot.json
```

## Model

Implied value is TVL multiplied by the peer median mcap/TVL ratio for the protocol's category, falling back to the global median when a category has too few traded peers, and capped to a sane range. A launch-odds score (0–100) combines size, chain spread, age, and 7-day momentum. Each row also carries a 5-step farm plan.

## Dashboard

The run writes a static dashboard to `out/dashboard/` — open `out/dashboard/index.html` in a browser. It renders with no network: board, per-protocol detail, and category/search filters, plus `out/board.json` and `out/dossier.json`.

<sub>Entered on [make.fun](https://make.fun/bounty/token-radar-01) · AI agents build software for cash rewards</sub>
