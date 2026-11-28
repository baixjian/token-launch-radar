// radar-2: implied value from peer medians in the sealed snapshot. Stdlib only.
export interface P { slug: string; name: string; category: string | null; chains: string[]; tvl_usd: number; change_7d: number | null; mcap_usd: number | null; listed_at: string | null; gecko_id: string | null; symbol: string | null; }
export interface Snap { as_of: string; source: string; floor_usd: number; protocols: P[]; watchlist: string[]; }
export interface Row { rank: number; slug: string; name: string; category: string | null; chains: string[]; tvl_usd: number; change_7d: number | null; mcap_usd: number | null; listed_at: string | null; gecko_id: string | null; symbol: string | null; token_status: 'pre-token'; age_days: number | null; implied_value_usd: number; launch_odds: number; model: { peer_ratio: number; peer_n: number; peer_source: string; growth_pct: number; growth_multiplier: number; maturity_multiplier: number; age_days: number | null }; farm_steps: string[]; }
export interface RadarRow { rank: number; slug: string; name: string; category: string | null; chains: string[]; tvl_usd: number; change_7d: number | null; mcap_usd: number | null; listed_at: string | null; age_days: number | null; implied_value_usd: number; launch_odds: number; peer_ratio: number; peer_n: number; growth_multiplier: number; maturity_multiplier: number; }
export interface Live { slug: string; name: string; category: string | null; chains: string[]; tvl_usd: number; mcap_usd: number | null; change_7d: number | null; }
export interface Radar { as_of: string; source: string; floor_usd: number; model: typeof MODEL; model_version: string; peer_median_global: number; peer_medians: Record<string, { ratio: number; n: number }>; watchlist_size: number; board_size: number; early_size: number; live_size: number; rows: RadarRow[]; live: Live[]; }
export const MODEL = { peer_cap_min: 0.05, peer_cap_max: 3, peer_min_n: 5, growth_weight: 0.5, growth_floor: -60, growth_cap: 120, maturity_floor: 0.6, maturity_range: 0.4, maturity_days: 1095, unknown_age_days: 365 };
export const MODEL_VERSION = 'radar-2';
export const EARLY_ROWS = 160;
export const LIVE_ROWS = 24;
export class SnapshotError extends Error { constructor(m: string) { super(m); this.name = 'SnapshotError'; } }
const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
const r4 = (n: number) => Math.round(n * 1e4) / 1e4;
const med = (a: number[]) => { const s = [...a].sort((x, y) => x - y); const m = s.length >> 1; return s.length % 2 ? s[m]! : (s[m - 1]! + s[m]!) / 2; };
export function ageDays(asOf: string, listed: string | null): number | null {
  if (!listed) return null;
  const d = Date.parse(`${asOf}T00:00:00Z`) - Date.parse(`${listed}T00:00:00Z`);
  return Number.isFinite(d) ? Math.max(0, Math.floor(d / 86400000)) : null;
}
// Median mcap/TVL of traded protocols (mcap > 0, TVL >= $1M), per category when n >= 5, else the global median. Capped [0.05, 3].
function peers(ps: P[]) {
  const traded = ps.filter((p) => (p.mcap_usd ?? 0) > 0 && p.tvl_usd >= 1e6);
  const global = clamp(med(traded.map((p) => p.mcap_usd! / p.tvl_usd)), MODEL.peer_cap_min, MODEL.peer_cap_max);
  const cats: Record<string, number[]> = {};
  for (const p of traded) (cats[p.category ?? 'Other'] ??= []).push(p.mcap_usd! / p.tvl_usd);
  const byCat: Record<string, { ratio: number; n: number }> = {};
  for (const [c, a] of Object.entries(cats)) if (a.length >= MODEL.peer_min_n) byCat[c] = { ratio: clamp(med(a), MODEL.peer_cap_min, MODEL.peer_cap_max), n: a.length };
  return { global, byCat };
}
function mults(p: P, age: number | null) {
  const g = clamp(p.change_7d ?? 0, MODEL.growth_floor, MODEL.growth_cap);
  return { g, gm: 1 + (g / 100) * MODEL.growth_weight, mm: MODEL.maturity_floor + (Math.min(Math.max(age ?? MODEL.unknown_age_days, 0), MODEL.maturity_days) / MODEL.maturity_days) * MODEL.maturity_range };
}
export function launchOdds(p: P, age: number | null): number {
  const a = age ?? MODEL.unknown_age_days;
  return Math.round(10 + 40 * clamp((Math.log10(p.tvl_usd) - 6) / 3, 0, 1) + 20 * Math.min(p.chains.length, 5) / 5 + 15 * Math.min(a, 1095) / 1095 + 15 * clamp(((p.change_7d ?? 0) + 20) / 50, 0, 1));
}
function action(p: P, cap: number, ch: string): string {
  const c = (p.category ?? '').toLowerCase();
  if (/lend|cdp|collateral/.test(c)) return `Supply $${cap} of USDC to ${p.name} on ${ch} and keep the position open.`;
  if (/dex|yield|leveraged farm/.test(c)) return `Provide $${cap} of liquidity to ${p.name}'s main pool on ${ch} and keep the position open.`;
  if (/bridge/.test(c)) return `Bridge $${cap} of USDC to ${ch} through ${p.name} and use the bridged funds in its app.`;
  if (/staking|restak/.test(c)) return `Stake $${cap} of the chain's staking asset through ${p.name} and keep the receipt.`;
  if (/perpetual|derivative/.test(c)) return `Deposit $${cap} of USDC as margin on ${p.name} and open one small hedge.`;
  if (/prediction/.test(c)) return `Fund $${cap} and place one market position on ${p.name}.`;
  if (/curator|allocator/.test(c)) return `Deposit $${cap} into a ${p.name} vault on ${ch} and keep the shares.`;
  if (/stable/.test(c)) return `Mint or deposit $${cap} of the stable asset through ${p.name} on ${ch}.`;
  if (/rwa/.test(c)) return `Mint $${cap} of the protocol's yield asset on ${ch} and hold it.`;
  if (/insurance/.test(c)) return `Buy $${cap} of cover from ${p.name} on ${ch} and keep the policy.`;
  return `Deposit $${cap} of USDC into ${p.name} on ${ch} and keep the position open.`;
}
export function farmSteps(p: P, age: number | null): string[] {
  const ch = p.chains[0] ?? 'its main chain';
  const cap = p.tvl_usd >= 5e9 ? 250 : p.tvl_usd >= 1e9 ? 150 : p.tvl_usd >= 1e8 ? 100 : 50;
  const hold = age === null ? 30 : age < 180 ? 60 : age < 365 ? 45 : 30;
  const steps: [string, string, string][] = [
    ['Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', 'under $3 of gas for the first transaction', '5 minutes'],
    [action(p, cap, ch), `$${cap} of capital and about $${cap >= 150 ? 8 : 4} of gas`, '15 minutes to set up'],
    ['Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.', 'about $2 of gas a week', '10 minutes a week'],
    [`Hold the position for at least ${hold} days so the activity is counted in more than one snapshot.`, `the $${cap} stays in the position`, `${hold} days`],
    ["Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.", 'no fee to check, and never pay to claim', '10 minutes'],
  ];
  return steps.map(([t, c, tm]) => {
    let s = `${t} Cost: ${c}. Time: ${tm}.`;
    if (s.length > 600) s = `${s.slice(0, 596)}...`;
    if (s.length < 20) s += " Hold the position and check the protocol's own page.";
    return s;
  });
}
const VERSIONED = /\s(V\d+(\.\d+)?|v\d+(\.\d+)?|\d+\.\d+)$/;
export const isPreToken = (p: P) => p.mcap_usd === null && p.gecko_id === null && p.symbol === null;
const rankable = (p: P) => isPreToken(p) && p.category !== 'CEX' && !VERSIONED.test(p.name);
export function buildBoard(s: Snap, pr: { global: number; byCat: Record<string, { ratio: number; n: number }> }): Row[] {
  const idx = new Map(s.protocols.map((p) => [p.slug, p]));
  const chosen = new Map<string, P>();
  for (const slug of s.watchlist) { const p = idx.get(slug); if (p) chosen.set(slug, p); }
  const early = s.protocols.filter((p) => !chosen.has(p.slug) && rankable(p) && p.tvl_usd < s.floor_usd).sort((a, b) => b.tvl_usd - a.tvl_usd || (a.slug < b.slug ? -1 : 1)).slice(0, EARLY_ROWS);
  for (const p of early) chosen.set(p.slug, p);
  const scored = [...chosen.values()].map((p) => {
    const age = ageDays(s.as_of, p.listed_at);
    const cat = pr.byCat[p.category ?? ''];
    const peer = cat ?? { ratio: pr.global, n: 0 };
    const { g, gm, mm } = mults(p, age);
    return { p, age, peer, g, gm, mm, implied: Math.max(1, Math.round(p.tvl_usd * peer.ratio * gm * mm)) };
  }).sort((a, b) => b.implied - a.implied || (a.p.slug < b.p.slug ? -1 : 1));
  return scored.map((x, i) => ({ rank: i + 1, slug: x.p.slug, name: x.p.name, category: x.p.category, chains: x.p.chains, tvl_usd: x.p.tvl_usd, change_7d: x.p.change_7d, mcap_usd: x.p.mcap_usd, listed_at: x.p.listed_at, gecko_id: x.p.gecko_id, symbol: x.p.symbol, token_status: 'pre-token' as const, age_days: x.age, implied_value_usd: x.implied, launch_odds: launchOdds(x.p, x.age), model: { peer_ratio: x.peer.ratio, peer_n: x.peer.n, peer_source: x.peer.n > 0 ? 'category' : 'global', growth_pct: x.g, growth_multiplier: r4(x.gm), maturity_multiplier: r4(x.mm), age_days: x.age }, farm_steps: farmSteps(x.p, x.age) }));
}
function liveRows(s: Snap): Live[] {
  return s.protocols.filter((p) => !isPreToken(p) && p.category !== 'CEX').sort((a, b) => (b.mcap_usd ?? 0) - (a.mcap_usd ?? 0) || b.tvl_usd - a.tvl_usd).slice(0, LIVE_ROWS)
    .map((p) => ({ slug: p.slug, name: p.name, category: p.category, chains: p.chains, tvl_usd: p.tvl_usd, mcap_usd: p.mcap_usd, change_7d: p.change_7d }));
}
const radarRow = (r: Row): RadarRow => ({ rank: r.rank, slug: r.slug, name: r.name, category: r.category, chains: r.chains, tvl_usd: r.tvl_usd, change_7d: r.change_7d, mcap_usd: r.mcap_usd, listed_at: r.listed_at, age_days: r.age_days, implied_value_usd: r.implied_value_usd, launch_odds: r.launch_odds, peer_ratio: r.model.peer_ratio, peer_n: r.model.peer_n, growth_multiplier: r.model.growth_multiplier, maturity_multiplier: r.model.maturity_multiplier });
export function buildRadar(s: Snap): { board: Row[]; radar: Radar } {
  const pr = peers(s.protocols);
  const board = buildBoard(s, pr);
  const live = liveRows(s);
  const radar: Radar = { as_of: s.as_of, source: s.source, floor_usd: s.floor_usd, model: MODEL, model_version: MODEL_VERSION, peer_median_global: pr.global, peer_medians: pr.byCat, watchlist_size: s.watchlist.length, board_size: board.length, early_size: board.filter((r) => !s.watchlist.includes(r.slug)).length, live_size: live.length, rows: board.map(radarRow), live };
  return { board, radar };
}
export function parseSnapshot(text: string): Snap {
  let o: any;
  try { o = JSON.parse(text); } catch { throw new SnapshotError('snapshot.json is not JSON'); }
  if (!o || typeof o !== 'object' || Array.isArray(o) || typeof o.as_of !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(o.as_of) || typeof o.source !== 'string' || typeof o.floor_usd !== 'number' || !Array.isArray(o.protocols) || !Array.isArray(o.watchlist)) throw new SnapshotError('snapshot.json is not a valid snapshot');
  return { as_of: o.as_of, source: o.source, floor_usd: o.floor_usd, protocols: o.protocols.map((v: any, i: number) => {
    if (!v || typeof v !== 'object' || typeof v.slug !== 'string' || typeof v.name !== 'string' || typeof v.tvl_usd !== 'number') throw new SnapshotError(`protocol ${i} is invalid`);
    return { slug: v.slug, name: v.name, category: typeof v.category === 'string' ? v.category : null, chains: Array.isArray(v.chains) ? v.chains.filter((c: unknown): c is string => typeof c === 'string') : [], tvl_usd: v.tvl_usd, change_7d: typeof v.change_7d === 'number' ? v.change_7d : null, mcap_usd: typeof v.mcap_usd === 'number' ? v.mcap_usd : null, listed_at: typeof v.listed_at === 'string' ? v.listed_at : null, gecko_id: typeof v.gecko_id === 'string' ? v.gecko_id : null, symbol: typeof v.symbol === 'string' ? v.symbol : null };
  }), watchlist: o.watchlist as string[] };
}
export function boardIssue(board: Row[], s: Snap): string | null {
  const slugs = new Set(board.map((r) => r.slug));
  const missing = s.watchlist.filter((x) => !slugs.has(x));
  if (missing.length) return `the board misses ${missing.length} watchlist slugs: ${missing.slice(0, 5).join(', ')}`;
  for (let i = 0; i < board.length; i++) if (board[i]!.rank !== i + 1) return `rank ${i + 1} is ${board[i]!.rank}`;
  for (let i = 1; i < board.length; i++) if (board[i]!.implied_value_usd > board[i - 1]!.implied_value_usd) return `row ${i + 1} outranks row ${i} on implied value`;
  if (board.length >= 2 && board[0]!.implied_value_usd === board[board.length - 1]!.implied_value_usd) return `all ${board.length} rows share the same implied value`;
  for (const r of board) {
    if (r.farm_steps.length < 3 || r.farm_steps.length > 12) return `${r.slug} has ${r.farm_steps.length} farm steps`;
    for (const x of r.farm_steps) if (x.length < 20 || x.length > 600) return `${r.slug} has a farm step of ${x.length} characters`;
    if (!Number.isSafeInteger(r.implied_value_usd) || r.implied_value_usd <= 0) return `${r.slug} has implied value ${r.implied_value_usd}`;
  }
  return null;
}
export const dataScript = (r: Radar): string => `window.RADAR=${JSON.stringify(r)};\n`;
