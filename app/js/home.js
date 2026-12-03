// HOME tab (news & trends, roster snapshot, top 10).

/* ---------- News ---------- */
function buildNews() {
  const news = [], all = ITEMS.filter(p => !p.isDef).map(p => ({ p, v: pts(p), g: games(p) }));
  const top = [...all].sort((a, b) => b.v - a.v);
  const L = `(${presetName()}, ${LATEST})`;
  if (top[0]) news.push({ t: 'HOT', c: 'hot', h: `${top[0].p.n} (${top[0].p.team}) is the #1 overall scorer`, b: `${f1(top[0].v)} pts ${L} in ${top[0].g} games.` });
  ['QB', 'RB', 'WR', 'TE', 'K'].forEach(pos => {
    const x = top.find(a => a.p.pos === pos); if (x) news.push({ t: pos, c: '', h: `${x.p.n} leads all ${pos}s`, b: `${f1(x.v)} pts, ${f1(x.v / Math.max(1, x.g))} per game ${L}.` });
  });
  const defs = ITEMS.filter(p => p.isDef).map(p => ({ p, v: pts(p) })).sort((a, b) => b.v - a.v);
  if (defs[0]) news.push({ t: 'DEF', c: '', h: `${defs[0].p.n} is the top fantasy defense`, b: `${f1(defs[0].v)} pts ${L} (sacks, takeaways, TDs, safeties, blocks).` });
  const prev = String(+LATEST - 1);
  const ch = all.filter(a => a.g >= 8 && a.p.s[prev] && games(a.p, prev) >= 8 && a.p.pos !== 'K' && a.v > 80).map(a => ({ ...a, d: ppg(a.p) - ppg(a.p, prev) })).sort((a, b) => b.d - a.d);
  ch.slice(0, 3).forEach(x => news.push({ t: 'RISER', c: 'hot', h: `${x.p.n} (${x.p.pos}, ${x.p.team}) jumped +${f1(x.d)} PPG`, b: `${f1(ppg(x.p))} PPG in ${LATEST} vs ${f1(ppg(x.p, prev))} in ${prev}.` }));
  ch.slice(-3).reverse().forEach(x => news.push({ t: 'FALLER', c: 'down', h: `${x.p.n} (${x.p.pos}, ${x.p.team}) fell ${f1(x.d)} PPG`, b: `${f1(ppg(x.p))} PPG in ${LATEST} vs ${f1(ppg(x.p, prev))} in ${prev}.` }));
  top.filter(a => a.p.exp <= 1 && a.p.pos !== 'K').slice(0, 3).forEach(x => news.push({ t: 'ROOKIE', c: 'warn', h: `Rookie watch: ${x.p.n} (${x.p.pos}, ${x.p.team})`, b: `${f1(x.v)} pts in ${x.g} games ${L}.` }));
  ROSTER.map(id => BYID[id]).filter(p => p && ['RES', 'INA', 'CUT', 'RET'].includes(p.st)).forEach(p =>
    news.push({ t: 'ALERT', c: 'down', h: `Roster alert: ${p.n} status is ${p.st}`, b: 'Consider an alternative at this position.' }));
  const rec = top.filter(a => a.p.pos === 'WR' || a.p.pos === 'TE' || a.p.pos === 'RB').sort((a, b) => stat(b.p, LATEST, 'rec') - stat(a.p, LATEST, 'rec'))[0];
  if (rec) news.push({ t: 'STAT', c: '', h: `${rec.p.n} led the league with ${stat(rec.p, LATEST, 'rec')} receptions`, b: `${stat(rec.p, LATEST, 'recyd')} yards and ${stat(rec.p, LATEST, 'rectd')} TDs.` });
  const pas = top.sort((a, b) => stat(b.p, LATEST, 'pyd') - stat(a.p, LATEST, 'pyd'))[0];
  if (pas) news.push({ t: 'STAT', c: '', h: `${pas.p.n} threw for a league-high ${stat(pas.p, LATEST, 'pyd')} yards`, b: `${stat(pas.p, LATEST, 'ptd')} TDs, ${stat(pas.p, LATEST, 'int')} INTs.` });
  return news;
}

let LIVE_NEWS = (() => {
  try {
    const c = JSON.parse(localStorage.getItem('ff_news_cache') || 'null');
    return c && Array.isArray(c.items) ? c.items : [];
  } catch (e) { return []; }
})();

function fmtNewsDate(s) {
  if (!s) return '';
  const iso = /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}/.test(s) ? s.replace(' ', 'T') + 'Z' : s;
  const d = new Date(iso);
  if (isNaN(d)) return s;
  const pad = n => String(n).padStart(2, '0');
  let h = d.getHours();
  const ap = h >= 12 ? 'PM' : 'AM';
  h = h % 12 || 12;
  return `${pad(d.getMonth() + 1)}/${pad(d.getDate())}/${d.getFullYear()} ${h}:${pad(d.getMinutes())} ${ap}`;
}

async function loadLiveNews(force = false) {
  try {
    const c = JSON.parse(localStorage.getItem('ff_news_cache') || 'null');
    if (!force && c && Date.now() - c.ts < 15 * 60 * 1000 && c.items.length) {
      LIVE_NEWS = c.items; return;
    }
    const url = 'https://api.rss2json.com/v1/api.json?rss_url=' + encodeURIComponent('https://www.espn.com/espn/rss/nfl/news');
    const res = await fetch(url);
    if (!res.ok) return;
    const data = await res.json();
    if (data.status !== 'ok' || !Array.isArray(data.items)) return;
    LIVE_NEWS = data.items.slice(0, 15).map(it => ({
      src: 'ESPN',
      h: it.title || '',
      b: String(it.description || '').replace(/<[^>]+>/g, '').trim().slice(0, 200),
      u: it.link || '',
      d: it.pubDate || ''
    })).filter(x => x.h);
    localStorage.setItem('ff_news_cache', JSON.stringify({ ts: Date.now(), items: LIVE_NEWS }));
    if (typeof marquee === 'function') marquee();
    if (typeof page !== 'undefined' && page === 'home') rHome();
  } catch (e) { /* keep cached or static D.news if offline */ }
}

function classifyNews(n) {
  const txt = `${n.h} ${n.b}`.toLowerCase();
  if (/\b(injur\w*|out|ir|injured reserve|concussion|acl|mcl|hamstring|ankle|knee|shoulder|questionable|doubtful|surgery|pup|fracture|sprain|strain|illness|dnp|ruled out|week-to-week|day-to-day)\b/.test(txt)) return 'inj';
  const neg = (txt.match(/\b(suspend\w*|fine[ds]?|arrest\w*|bench\w*|cut|waiv\w*|releas\w*|loss|lose|lost|fire[ds]?|struggl\w*|concern\w*|slump|setback|eject\w*|demot\w*|unlikely|eliminat\w*|trouble)\b/g) || []).length;
  const pos = (txt.match(/\b(win\w*|won|beat\w*|return\w*|activat\w*|healthy|clear\w*|sign\w*|exten\w*|record|breakout|surge\w*|lead\w*|mvp|playoff\w*|clinch\w*|career-high|dominan\w*|promot\w*|boost\w*|upgrad\w*|rally|star)\b/g) || []).length;
  return neg > pos ? 'neg' : 'pos';
}

/* Home */
function rHome() {
  const lu = lineup(), R = rankings();
  const realNews = LIVE_NEWS.length ? LIVE_NEWS : (D.news || []);
  const groups = { pos: [], neg: [], inj: [] };
  realNews.forEach(n => groups[classifyNews(n)].push(n));

  const renderGroup = (items, tagCls, tagLbl, emptyMsg) => items.length
    ? items.map(n => `<div class="news"><span class="tag ${tagCls}">${tagLbl}</span><div><a href="${esc(n.u)}" target="_blank" rel="noopener" style="color:inherit;text-decoration:none"><b>${esc(n.h)}</b></a><div class="mut">${esc(n.b)}${n.d ? ' · ' + esc(fmtNewsDate(n.d)) : ''}</div></div></div>`).join('')
    : `<p class="mut">${emptyMsg}</p>`;

  app.innerHTML = `<h1>Home</h1><div class="grid g2">
  <div>
    <div class="card"><h2 style="display:flex;justify-content:space-between;align-items:center"><span>📰 News</span><button class="btn sm" id="refNews">Refresh</button></h2>
      <h3 style="margin:8px 0 4px" class="acc">Positive News (${groups.pos.length})</h3>
      ${renderGroup(groups.pos, 'hot', 'POS', 'No positive news in current feed.')}
      <h3 style="margin:14px 0 4px" class="bad">Negative News (${groups.neg.length})</h3>
      ${renderGroup(groups.neg, 'down', 'NEG', 'No negative news in current feed.')}
      <h3 style="margin:14px 0 4px;color:var(--warn)">Injury Reports (${groups.inj.length})</h3>
      ${renderGroup(groups.inj, 'warn', 'INJ', 'No injury reports in current feed.')}
    </div>
  </div>
  <div>
    <div class="card"><h2>My Team</h2>${ROSTER.length ? `<p>Starters total: <b class="acc">${f1(lu.total)}</b> PPG (sum of ${IN_SEASON ? D.wkSeason : 'career'} PPG, ${presetName()})</p>` +
      lu.slots.map(x => `<div class="slot ${x.p ? '' : 'empty'}">${posTag(x.slot)}<span class="nm">${x.p ? esc(x.p.n) + ' <span class="mut">' + x.p.team + '</span>' : 'Empty'}</span><b>${x.p ? f1(avgPpg(x.p)) + ' PPG' : ''}</b></div>`).join('')
      : '<p class="mut">No players yet. Add players in the Database or run a Mock Draft.</p>'}</div>
    <div class="card"><h2>Top 10 Overall (${presetName()})</h2><table>${R.list.slice(0, 10).map(x => `<tr class="clk" data-pl="${x.p.id}"><td>${x.rank}</td><td>${esc(x.p.n)}</td><td>${posTag(x.p.pos)}</td><td>${x.p.team}</td><td class="num">${f1(x.ppg)} PPG</td></tr>`).join('')}</table></div>
  </div></div>`;
  const rb = $('#refNews'); if (rb) rb.onclick = () => loadLiveNews(true);
}
