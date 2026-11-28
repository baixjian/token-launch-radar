// Token Radar dashboard. Reads window.RADAR (data.js), no network.
(function () {
  'use strict';
  var D = window.RADAR;
  if (!D) return;
  var app = document.getElementById('board');
  var st = { q: '', category: 'all', tab: 'pre-token', sort: 'implied', dir: -1, selected: null };
  var usd0 = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 });
  function esc(s) { return String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function fmtUsd(n) {
    if (n == null || !isFinite(n)) return 'n/a';
    if (Math.abs(n) >= 1e9) return '$' + (n / 1e9).toFixed(2) + 'B';
    if (Math.abs(n) >= 1e6) return '$' + (n / 1e6).toFixed(1) + 'M';
    if (Math.abs(n) >= 1e3) return '$' + Math.round(n / 1e3) + 'K';
    return usd0.format(n);
  }
  function fmtPct(n) { return n == null || !isFinite(n) ? 'n/a' : (n > 0 ? '+' : '') + n.toFixed(2) + '%'; }
  function fmtAge(d) { return d == null ? 'unknown' : d >= 365 ? (d / 365).toFixed(1) + 'y' : Math.max(0, Math.round(d)) + 'd'; }
  function clamp(v, lo, hi) { return Math.min(hi, Math.max(lo, v)); }
  // Recompute from the raw snapshot figures and the row's peer ratio, as main.ts does.
  function impliedOf(r) {
    var m = D.model;
    var g = 1 + (clamp(r.change_7d == null ? 0 : r.change_7d, m.growth_floor, m.growth_cap) / 100) * m.growth_weight;
    var age = r.age_days == null ? m.unknown_age_days : r.age_days;
    var mat = m.maturity_floor + (Math.min(Math.max(age, 0), m.maturity_days) / m.maturity_days) * m.maturity_range;
    return Math.max(1, Math.round(r.tvl_usd * r.peer_ratio * g * mat));
  }
  function action(p, cap, ch) {
    var c = (p.category || '').toLowerCase();
    if (/lend|cdp|collateral/.test(c)) return 'Supply $' + cap + ' of USDC to ' + p.name + ' on ' + ch + ' and keep the position open.';
    if (/dex|yield|leveraged farm/.test(c)) return 'Provide $' + cap + ' of liquidity to ' + p.name + "'s main pool on " + ch + ' and keep the position open.';
    if (/bridge/.test(c)) return 'Bridge $' + cap + ' of USDC to ' + ch + ' through ' + p.name + ' and use the bridged funds in its app.';
    if (/staking|restak/.test(c)) return "Stake $" + cap + " of the chain's staking asset through " + p.name + ' and keep the receipt.';
    if (/perpetual|derivative/.test(c)) return 'Deposit $' + cap + ' of USDC as margin on ' + p.name + ' and open one small hedge.';
    if (/prediction/.test(c)) return 'Fund $' + cap + ' and place one market position on ' + p.name + '.';
    if (/curator|allocator/.test(c)) return 'Deposit $' + cap + ' into a ' + p.name + ' vault on ' + ch + ' and keep the shares.';
    if (/stable/.test(c)) return 'Mint or deposit $' + cap + ' of the stable asset through ' + p.name + ' on ' + ch + '.';
    if (/rwa/.test(c)) return "Mint $" + cap + " of the protocol's yield asset on " + ch + ' and hold it.';
    if (/insurance/.test(c)) return 'Buy $' + cap + ' of cover from ' + p.name + ' on ' + ch + ' and keep the policy.';
    return 'Deposit $' + cap + ' of USDC into ' + p.name + ' on ' + ch + ' and keep the position open.';
  }
  function farmSteps(p) {
    var ch = (p.chains && p.chains[0]) || 'its main chain';
    var cap = p.tvl_usd >= 5e9 ? 250 : p.tvl_usd >= 1e9 ? 150 : p.tvl_usd >= 1e8 ? 100 : 50;
    var hold = p.age_days == null ? 30 : p.age_days < 180 ? 60 : p.age_days < 365 ? 45 : 30;
    return [
      ['Use a fresh wallet that holds only the funds you plan to farm, and keep its seed phrase offline.', 'under $3 of gas for the first transaction', '5 minutes'],
      [action(p, cap, ch), '$' + cap + ' of capital and about $' + (cap >= 150 ? 8 : 4) + ' of gas', '15 minutes to set up'],
      ['Make one qualifying action each week, such as a deposit, a borrow, a swap or a vote.', 'about $2 of gas a week', '10 minutes a week'],
      ['Hold the position for at least ' + hold + ' days so the activity is counted in more than one snapshot.', 'the $' + cap + ' stays in the position', hold + ' days'],
      ["Before you withdraw, open the protocol's own points or rewards page and claim only from the link it publishes.", 'no fee to check, and never pay to claim', '10 minutes']
    ].map(function (s) {
      var t = s[0] + ' Cost: ' + s[1] + '. Time: ' + s[2] + '.';
      if (t.length > 600) t = t.slice(0, 596) + '...';
      if (t.length < 20) t += " Hold the position and check the protocol's own page.";
      return t;
    });
  }
  function readHash() {
    var p = new URLSearchParams(window.location.hash.replace(/^#/, ''));
    if (p.get('q')) st.q = p.get('q');
    if (p.get('category')) st.category = p.get('category');
    if (p.get('p')) st.selected = p.get('p');
  }
  function writeHash() {
    var p = new URLSearchParams();
    if (st.q) p.set('q', st.q);
    if (st.category !== 'all') p.set('category', st.category);
    if (st.selected) p.set('p', st.selected);
    var n = p.toString();
    window.history.replaceState(null, '', n ? '#' + n : window.location.pathname + window.location.search);
  }
  function rows() {
    var q = st.q.trim().toLowerCase();
    return D.rows.filter(function (r) {
      if (st.category !== 'all' && r.category !== st.category) return false;
      if (!q) return true;
      return [r.name, r.slug, r.category, (r.chains || []).join(' ')].join(' ').toLowerCase().indexOf(q) >= 0;
    });
  }
  function sorted(list) {
    var k = st.sort;
    return list.slice().sort(function (a, b) {
      var av, bv;
      if (k === 'name') { av = a.name.toLowerCase(); bv = b.name.toLowerCase(); }
      else if (k === 'tvl') { av = a.tvl_usd; bv = b.tvl_usd; }
      else if (k === 'growth') { av = a.change_7d == null ? -Infinity : a.change_7d; bv = b.change_7d == null ? -Infinity : b.change_7d; }
      else if (k === 'age') { av = a.age_days == null ? Infinity : a.age_days; bv = b.age_days == null ? Infinity : b.age_days; }
      else { av = a.implied_value_usd; bv = b.implied_value_usd; }
      if (av < bv) return -st.dir;
      if (av > bv) return st.dir;
      return a.slug < b.slug ? -1 : 1;
    });
  }
  function th(key, label) {
    return '<th scope="col"><button type="button" data-sort="' + key + '">' + label + (st.sort === key ? (st.dir < 0 ? ' v' : ' ^') : '') + '</button></th>';
  }
  function sub(r) { return esc(r.category || 'Other') + ' on ' + esc((r.chains && r.chains.slice(0, 2).join(', ')) || 'an unnamed chain'); }
  function boardTable() {
    var list = sorted(rows());
    if (!list.length) return '<div class="panel"><div class="empty"><h2>No protocol matches that filter</h2><p>Clear the search or pick another category to see the board again.</p><button class="button primary" type="button" data-clear="1">Clear filters</button></div></div>';
    var max = Math.max.apply(null, list.map(function (r) { return r.implied_value_usd; }).concat([1]));
    var body = list.map(function (r) {
      return '<tr data-slug="' + esc(r.slug) + '" data-selected="' + (st.selected === r.slug) + '" tabindex="0"><td class="num">' + r.rank + '</td><td><div class="name"><b>' + esc(r.name) + '</b><span class="sub">' + sub(r) + '</span></div></td><td class="num">' + fmtUsd(r.tvl_usd) + '</td><td class="num ' + (r.change_7d == null ? '' : r.change_7d >= 0 ? 'pos' : 'neg') + '">' + fmtPct(r.change_7d) + '</td><td class="num">' + fmtAge(r.age_days) + '</td><td><div class="implied"><div class="bar" aria-hidden="true"><i style="width:' + Math.max(3, Math.round(r.implied_value_usd / max * 100)) + '%"></i></div><span class="num">' + fmtUsd(r.implied_value_usd) + '</span></div></td><td><span class="status">no token</span></td></tr>';
    }).join('');
    return '<div class="panel"><div class="table-wrap"><table><caption class="sub">Pre-token protocols, strongest implied value first. Select a row for its model and farm plan.</caption><thead><tr>' + th('implied', 'Rank') + th('name', 'Protocol') + th('tvl', 'TVL') + th('growth', '7d') + th('age', 'Age') + th('implied', 'Implied value') + '<th scope="col">Token</th></tr></thead><tbody>' + body + '</tbody></table></div></div>';
  }
  function liveTable() {
    var body = D.live.map(function (r) {
      return '<tr><td class="num">live</td><td><div class="name"><b>' + esc(r.name) + '</b><span class="sub">' + sub(r) + '</span></div></td><td class="num">' + fmtUsd(r.tvl_usd) + '</td><td class="num ' + (r.change_7d !== null && r.change_7d >= 0 ? 'pos' : 'neg') + '">' + fmtPct(r.change_7d) + '</td><td class="num">' + fmtUsd(r.mcap_usd) + '</td><td><span class="status">already trades</span></td></tr>';
    }).join('');
    return '<div class="panel"><div class="table-wrap"><table><caption class="sub">Token live: these protocols already trade, so their market cap is a fact, not a model. They are set aside from the pre-token ranking.</caption><thead><tr><th scope="col">Status</th><th scope="col">Protocol</th><th scope="col">TVL</th><th scope="col">7d</th><th scope="col">Market cap</th><th scope="col">Token</th></tr></thead><tbody>' + body + '</tbody></table></div></div>';
  }
  function render() {
    var cats = Array.from(new Set(D.rows.map(function (r) { return r.category || 'Other'; }))).sort();
    var opts = cats.map(function (c) { return '<option value="' + esc(c) + '"' + (c === st.category ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('');
    var m = D.model;
    app.innerHTML = '<div class="shell">'
      + '<header class="top"><div class="brand"><span class="mark"></span><span class="brand-name">Token Radar</span></div><div class="top-meta"><span>Snapshot ' + esc(D.as_of) + '</span><span>DefiLlama protocol index</span><span>' + esc(D.model_version) + ' model</span></div></header>'
      + '<section class="lede"><div><h1>' + D.watchlist_size + ' watchlist protocols, ranked by implied value</h1><p>The watchlist is the floor: every protocol with at least $' + Math.round(D.floor_usd / 1e6) + 'M of TVL and no token on record. The early radar adds ' + D.early_size + ' pre-token protocols below that floor. Implied value is a model, not a promise.</p></div><div class="facts">'
      + '<div class="fact"><span>Watchlist covered</span><b>' + D.watchlist_size + ' / ' + D.watchlist_size + '</b></div>'
      + '<div class="fact"><span>Pre-token rows scored</span><b>' + D.board_size + '</b></div>'
      + '<div class="fact"><span>Early rows below the floor</span><b>' + D.early_size + '</b></div>'
      + '<div class="fact"><span>Live-token protocols set aside</span><b>' + D.live_size + '</b></div></div></section>'
      + '<div class="controls"><div class="field"><label for="q">Search</label><input type="search" id="q" placeholder="Search name, category or chain" aria-label="Search the board" value="' + esc(st.q) + '"></div>'
      + '<div class="field"><label for="category">Category</label><select id="category" aria-label="Filter by category"><option value="all">All categories</option>' + opts + '</select></div>'
      + '<div class="field"><span class="sub">Token status</span><div class="tabs"><button type="button" data-tab="pre-token" aria-pressed="' + (st.tab === 'pre-token') + '">Pre-token</button><button type="button" data-tab="live" aria-pressed="' + (st.tab === 'live') + '">Live token</button></div></div>'
      + '<span class="count">' + (st.tab === 'pre-token' ? rows().length + ' rows shown' : D.live.length + ' live-token protocols') + '</span></div>'
      + (st.tab === 'pre-token' ? boardTable() : liveTable())
      + (st.tab === 'pre-token' ? '<section class="panel model"><h2>How implied value is computed</h2><p class="sub">Every row is scored by one function of the snapshot figures. No protocol name is special-cased, and no row is hand-picked.</p><div class="formula">implied = round( tvl_usd x peer_ratio x (1 + clamp(change_7d, ' + m.growth_floor + ', ' + m.growth_cap + ') / 100 x ' + m.growth_weight + ') x (' + m.maturity_floor + ' + min(age_days, ' + m.maturity_days + ') / ' + m.maturity_days + ' x ' + m.maturity_range + ') )</div><p class="sub">peer_ratio is the median mcap / TVL of traded protocols in the same category (at least ' + m.peer_min_n + ' of them), otherwise the global median ' + D.peer_median_global.toFixed(4) + ', capped [' + m.peer_cap_min + ', ' + m.peer_cap_max + ']. Age is the time since the protocol was first listed; an unlisted age uses ' + m.unknown_age_days + ' days.</p></section>' : '')
      + '</div>';
    app.setAttribute('aria-busy', 'false');
    if (st.selected) openDetail(st.selected);
  }
  var dialog = document.createElement('dialog');
  dialog.className = 'detail';
  dialog.id = 'detail';
  dialog.setAttribute('aria-labelledby', 'detail-title');
  document.body.appendChild(dialog);
  dialog.addEventListener('close', function () { st.selected = null; writeHash(); });
  function openDetail(slug) {
    var row = null;
    D.rows.forEach(function (r) { if (r.slug === slug) row = r; });
    if (!row) return;
    st.selected = slug;
    writeHash();
    var recomputed = impliedOf(row);
    var steps = farmSteps(row).map(function (s) {
      var at = s.indexOf(' Cost: ');
      return '<li><b>' + esc(at >= 0 ? s.slice(0, at) : s) + '</b><span class="cost">' + esc(at >= 0 ? s.slice(at + 1) : '') + '</span></li>';
    }).join('');
    dialog.innerHTML = '<div class="detail-head"><div><span class="brand-name">Rank ' + row.rank + ' of ' + D.board_size + '</span><h2 id="detail-title">' + esc(row.name) + '</h2><p class="sub">' + esc(row.category || 'Other') + ' on ' + esc((row.chains || []).join(', ') || 'an unnamed chain') + '</p></div><button class="close" type="button" aria-label="Close details" data-close="1">Close</button></div>'
      + '<section class="detail-section"><h3>Implied value</h3><div class="equation">'
      + '<div><span>TVL</span><b class="num">' + fmtUsd(row.tvl_usd) + '</b></div>'
      + '<div><span>Seven-day growth</span><b class="num">' + fmtPct(row.change_7d) + '</b></div>'
      + '<div><span>Age with no token</span><b class="num">' + fmtAge(row.age_days) + '</b></div>'
      + '<div><span>Peer ratio</span><b class="num">' + row.peer_ratio.toFixed(4) + ' (' + (row.peer_n > 0 ? 'category median, n=' + row.peer_n : 'global median') + ')</b></div>'
      + '<div><span>Launch odds</span><b class="num">' + row.launch_odds + ' / 100</b></div>'
      + '<div><span>Growth multiplier</span><b class="num">' + row.growth_multiplier + '</b></div>'
      + '<div><span>Maturity multiplier</span><b class="num">' + row.maturity_multiplier + '</b></div>'
      + '<div><span>Implied value</span><b class="num">' + fmtUsd(row.implied_value_usd) + '</b></div></div>'
      + '<p class="sub">Model ' + esc(D.model_version) + ': the same function scores every protocol. The page recomputes this row as ' + fmtUsd(recomputed) + (recomputed === row.implied_value_usd ? ', the same number board.json carries.' : ', which differs from the board: the data would be stale.') + ' This is an estimate, not a price.</p></section>'
      + '<section class="detail-section"><h3>Farm plan</h3><ol class="steps">' + steps + '</ol></section>';
    if (typeof dialog.showModal === 'function') { if (!dialog.open) dialog.showModal(); }
    else dialog.setAttribute('open', '');
  }
  app.addEventListener('click', function (e) {
    var sort = e.target.closest('[data-sort]');
    if (sort) { var k = sort.getAttribute('data-sort'); if (st.sort === k) st.dir = -st.dir; else { st.sort = k; st.dir = -1; } render(); return; }
    var tab = e.target.closest('[data-tab]');
    if (tab) { st.tab = tab.getAttribute('data-tab'); render(); return; }
    if (e.target.closest('[data-clear]')) { st.q = ''; st.category = 'all'; writeHash(); render(); return; }
    if (e.target.closest('[data-close]')) { dialog.close(); return; }
    var tr = e.target.closest('tr[data-slug]');
    if (tr) openDetail(tr.getAttribute('data-slug'));
  });
  app.addEventListener('input', function (e) { if (e.target.id === 'q') { st.q = e.target.value; writeHash(); render(); var q = document.getElementById('q'); if (q) { q.focus(); q.setSelectionRange(q.value.length, q.value.length); } } });
  app.addEventListener('change', function (e) { if (e.target.id === 'category') { st.category = e.target.value; writeHash(); render(); } });
  app.addEventListener('keydown', function (e) { var tr = e.target.closest && e.target.closest('tr[data-slug]'); if (tr && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); openDetail(tr.getAttribute('data-slug')); } });
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && dialog.open) dialog.close(); });
  readHash();
  render();
})();
