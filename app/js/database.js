// DATABASE tab: player table, position drop-off chart, player detail window.

/* Database */
const DB = { pos: 'ALL', q: '', season: LATEST, sort: 'rank', dir: 1, limit: 75 };
let _dbTimer = null;
const COLS = {
  gen: [['Pass Yd', p => cs(p, 'pyd')], ['Pass TD', p => cs(p, 'ptd')], ['INT', p => cs(p, 'int')], ['Rush Yd', p => cs(p, 'ryd')], ['Rush TD', p => cs(p, 'rtd')], ['Rec', p => cs(p, 'rec')], ['Rec Yd', p => cs(p, 'recyd')], ['Rec TD', p => cs(p, 'rectd')]],
  K: [['FG 0-39', p => cs(p, 'fg39')], ['FG 40-49', p => cs(p, 'fg49')], ['FG 50+', p => cs(p, 'fg50')], ['FG Miss', p => cs(p, 'fgmiss')], ['XP', p => cs(p, 'pat')]],
  DEF: ['sack', 'int', 'fum', 'td', 'saf', 'blk', 'tfl', 'qbh', 'pd'].map(k => [{ sack: 'Sacks', int: 'INT', fum: 'Fum Rec', td: 'TD', saf: 'Safety', blk: 'Blocks', tfl: 'TFL', qbh: 'QB Hits', pd: 'PD' }[k], p => { return csDef(p, k); }])
};
function dbRows() {
  const R = rankings().map, q = DB.q.toLowerCase().trim();
  const cols = DB.pos === 'DEF' ? COLS.DEF : DB.pos === 'K' ? COLS.K : COLS.gen;
  let rows = ITEMS.filter(p => (DB.pos === 'ALL' || p.pos === DB.pos) && matches(p, q));
  const val = (p, key) => key === 'pts' ? totPts(p) : key === 'ppg' ? R[p.id].ppg : key === 'proj' ? R[p.id].projPpg : key === 'vor' ? R[p.id].vor : key === 'sos' ? sosGrade(p, 15, 17) : key === 'bye' ? (typeof byeOf(p) === 'number' ? byeOf(p) : 99) : key === 'dur' ? (p.dur || 0) : key === 'ht' ? (p.ht || 0) : key === 'wt' ? (p.wt || 0) : key === 'age' ? (ageOf(p) || 0) : key === 'exp' ? p.exp : key === 'gp' ? totGames(p) : key === 'rank' ? R[p.id].rank : key === 'n' ? p.n : key === 'pos' ? p.pos : key === 'team' ? p.team : key === 'st' ? p.st : (cols[+key.slice(1)] || [0, () => 0])[1](p);
  rows.sort((a, b) => { const x = val(a, DB.sort), y = val(b, DB.sort); return (x > y ? 1 : x < y ? -1 : 0) * DB.dir; });
  return { rows, cols, R };
}
function rDb() {
  app.innerHTML = `<h1>Database</h1><div class="card"><h2>Position Drop-offs</h2><div class="bar"><span id="chLegend" class="bar"></span><label class="mut">Min ${IN_SEASON ? D.wkSeason + ' ' : 'career '}games <input id="chMin" type="number" min="0" value="${CH.min}" style="width:70px"></label></div><div id="chart"></div><p class="mut">Each line is the top 50 at that position by ${IN_SEASON ? D.wkSeason : 'career'} PPG. White rings mark replacement level for your league settings (the baseline VOR rank uses). Hover points for names.</p></div><div class="bar">
    <input id="dq" placeholder="Search name or team..." value="${esc(DB.q)}">
    ${['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF'].map(x => `<button class="btn sm ${DB.pos === x ? 'on' : ''}" data-dpos="${x}">${x}</button>`).join('')}
    <span class="mut">Scoring: ${presetName()}</span></div><div class="tw" id="dbt" style="max-height:525px"></div>`;
  $('#dq').oninput = e => { DB.q = e.target.value; DB.limit = 75; clearTimeout(_dbTimer); _dbTimer = setTimeout(dbTable, 120); };
  $('#chMin').oninput = e => { CH.min = Math.max(0, +e.target.value || 0); drawChart(); };
  drawChart();
  dbTable();
}
const fmtHt = i => i ? `${Math.floor(i / 12)}'${i % 12}"` : '';
const _NOW = new Date(), _NY = _NOW.getFullYear(), _NM = _NOW.getMonth() + 1, _ND = _NOW.getDate();
const ageOf = p => {
  if (p._age !== undefined) return p._age;
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(p.bd || '');
  if (!m) return (p._age = '');
  let a = _NY - +m[1];
  if (_NM < +m[2] || (_NM === +m[2] && _ND < +m[3])) a--;
  return (p._age = a);
};
function dbTable() {
  const { rows, R } = dbRows();
  const th = (k, n, cls = '') => `<th class="${cls}" data-sort="${k}">${n}${DB.sort === k ? (DB.dir < 0 ? ' ▼' : ' ▲') : ''}</th>`;
  const durTh = IN_SEASON ? '' : th('dur', 'Dur %', 'num');
  const sosCell = p => { const g = sosGrade(p, 15, 17); return `<span class="${g >= 3 ? 'acc' : g <= -3 ? 'bad' : 'mut'}">${g > 0 ? '+' : ''}${g}%</span>`; };
  $('#dbt').innerHTML = `<table><thead><tr>${th('rank', 'Rank')}${th('n', 'Player')}${th('pos', 'Pos')}${th('team', 'Team')}${th('bye', 'Bye', 'num')}${th('st', 'Status')}${th('ht', 'Height', 'num')}${th('wt', 'Weight', 'num')}${th('age', 'Age', 'num')}${th('exp', 'Exp (yrs)', 'num')}${th('ppg', IN_SEASON ? 'PPG' : 'Talent PPG', 'num')}${th('proj', 'Proj PPG', 'num')}${th('vor', 'VOR', 'num')}${IN_SEASON ? th('sos', 'W15-17 SoS', 'num') : ''}${durTh}<th></th></tr></thead><tbody>
  ${rows.slice(0, DB.limit).map(p => `<tr class="clk" data-pl="${p.id}"><td>${R[p.id].rank}</td><td>${nameCell(p)}</td><td>${posTag(p.pos)}</td><td>${p.team}</td><td class="num">${byeOf(p)}</td><td>${p.st}</td><td class="num">${fmtHt(p.ht)}</td><td class="num">${p.wt || ''}</td><td class="num">${ageOf(p)}</td><td class="num">${p.isDef ? '' : p.exp}</td><td class="num">${f1(R[p.id].ppg)}</td><td class="num">${f1(R[p.id].projPpg)}</td><td class="num">${f1(R[p.id].vor)}</td>${IN_SEASON ? `<td class="num">${sosCell(p)}</td>` : ''}${IN_SEASON ? '' : `<td class="num">${p.dur != null ? p.dur + '%' : '–'}</td>`}
  <td>${ROSTER.includes(p.id) ? '<span class="acc">✓ Rostered</span>' : `<button class="btn sm pri" data-add="${p.id}">+ Add</button>`}</td></tr>`).join('')}</tbody></table>
  ${rows.length > DB.limit ? `<div style="padding:10px;text-align:center"><button class="btn" id="more">Show more (${rows.length - DB.limit} left)</button></div>` : ''}`;
  const m = $('#more'); if (m) m.onclick = () => { DB.limit += 100; dbTable(); };
}


/* Position drop-off chart */
const CH = { min: 0, off: {} };
const CH_COL = { QB: '#ff0000', RB: '#ff8800', WR: '#ffff00', TE: '#00ff00', K: '#0000ff', DEF: '#880088' };
function drawChart() {
  const POS = ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'], N = 50, sl = S.slots, T = S.teams, fx = sl.FLEX;
  const repl = { QB: sl.QB * T, RB: (sl.RB + fx * .4) * T, WR: (sl.WR + fx * .4) * T, TE: (sl.TE + fx * .2) * T, K: sl.K * T, DEF: sl.DEF * T };
  const curves = {}, projCurves = {};
  const elig = ITEMS.filter(p => (IN_SEASON ? curGames(p) : totGames(p)) >= CH.min);
  const actVal = p => IN_SEASON ? curSeasonPpg(p) : (totGames(p) ? totPts(p) / totGames(p) : 0);
  const projVal = p => IN_SEASON ? rosPpg(p) : outSeasonPpg(p);
  POS.forEach(pos => {
    const pool = elig.filter(p => p.pos === pos);
    curves[pos] = pool.map(p => ({ p, v: actVal(p) })).sort((a, b) => b.v - a.v).slice(0, N);
    projCurves[pos] = pool.map(p => ({ p, v: projVal(p) })).sort((a, b) => b.v - a.v).slice(0, N);
  });
  const shown = POS.filter(x => !CH.off[x]);
  const W = 920, H = 360, m = { l: 46, r: 16, t: 14, b: 34 };
  const tops = shown.flatMap(x => [(curves[x][0] || { v: 0 }).v, (projCurves[x][0] || { v: 0 }).v]);
  const rawMax = Math.max(4, ...tops);
  const ystep = rawMax <= 12 ? 2 : rawMax <= 22 ? 4 : 5;
  const ymax = Math.ceil(rawMax / ystep) * ystep;
  const X = i => m.l + (W - m.l - m.r) * i / (N - 1), Y = v => H - m.b - (H - m.t - m.b) * v / ymax;
  let s = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:var(--card2);border-radius:10px">`;
  for (let v = 0; v <= ymax; v += ystep) s += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#555555"/><text x="${m.l - 6}" y="${Y(v) + 4}" fill="#555555" font-size="11" text-anchor="end">${v}</text>`;
  for (let i = 0; i <= N; i += 5) { const r = i === 0 ? 1 : i; s += `<text x="${X(r - 1)}" y="${H - 12}" fill="#555555" font-size="11" text-anchor="middle">${r}</text>`; }
  s += `<text x="${W / 2}" y="${H - 1}" fill="#555555" font-size="11" text-anchor="middle">Position rank (Solid = Actual ${IN_SEASON ? D.wkSeason : 'Career'} PPG · Dashed = Projected PPG)</text><text x="12" y="${H / 2}" fill="#555555" font-size="11" transform="rotate(-90 12 ${H / 2})" text-anchor="middle">PPG</text>`;
  shown.forEach(pos => {
    const c = curves[pos], pc = projCurves[pos], col = CH_COL[pos];
    s += `<polyline fill="none" stroke="${col}" stroke-width="2" stroke-dasharray="6 4" opacity="0.8" points="${pc.map((x, i) => X(i) + ',' + Y(x.v)).join(' ')}"/>`;
    pc.forEach((x, i) => { s += `<circle cx="${X(i)}" cy="${Y(x.v)}" r="2.2" fill="${col}" opacity="0.8"><title>${pos}${i + 1} (Proj): ${x.p.n} (${x.p.team}) - ${f1(x.v)} PPG</title></circle>`; });
    s += `<polyline fill="none" stroke="${col}" stroke-width="2.5" points="${c.map((x, i) => X(i) + ',' + Y(x.v)).join(' ')}"/>`;
    c.forEach((x, i) => { s += `<circle cx="${X(i)}" cy="${Y(x.v)}" r="3" fill="${col}"><title>${pos}${i + 1} (Actual): ${x.p.n} (${x.p.team}) - ${f1(x.v)} PPG</title></circle>`; });
    const ri = Math.round(repl[pos]);
    if (c[ri]) s += `<circle cx="${X(ri)}" cy="${Y(c[ri].v)}" r="6" fill="none" stroke="#ffffff" stroke-width="2"><title>${pos} replacement level (rank ${ri + 1}): ${f1(c[ri].v)} PPG</title></circle>`;
  });
  $('#chart').innerHTML = s + '</svg>';
  $('#chLegend').innerHTML = POS.map(x => `<button class="btn sm" data-ch="${x}" style="border-color:${CH_COL[x]};${CH.off[x] ? 'opacity:.4' : ''}">${x}</button>`).join('');
  document.querySelectorAll('[data-ch]').forEach(b => b.onclick = () => { CH.off[b.dataset.ch] = !CH.off[b.dataset.ch]; drawChart(); });
}

/* Detail modal */
const BLANK_CAREER = ['PASS_CPOE', 'PACR', 'RACR', 'TRGT_SHARE', 'AIR_YDS_SHARE', 'WOPR'];
const fmtCell = (key, v) => v === null || v === undefined ? '–' : /_PCT$/.test(key) ? (v * 100).toFixed(1) + '%' : Number.isInteger(v) ? v : (Math.round(v * 100) / 100);
function statTable(title, keys, seasons, getRow, labelFirst = 'Season', teamOf, extraLabel = 'Team', totalLabel = 'Career') {
  // getRow(season) -> array of values aligned with keys (or undefined)
  const rows = seasons.map(s => ({ s, r: getRow(s) })).filter(x => x.r);
  if (!rows.length) return '';
  const career = keys.map((k, i) => {
    if (BLANK_CAREER.includes(k)) return null;
    if (k === 'FG_LONG') return Math.max(...rows.map(x => x.r[i] || 0));
    if (/_PCT$/.test(k)) {
      const pre = k.startsWith('FG') ? 'FG' : 'PAT', m = keys.indexOf(pre + '_MADE'), a = keys.indexOf(pre + '_ATT');
      const A = rows.reduce((t, x) => t + (x.r[a] || 0), 0); return A ? rows.reduce((t, x) => t + (x.r[m] || 0), 0) / A : null;
    }
    const vals = rows.map(x => x.r[i]).filter(v => v !== null && v !== undefined);
    return vals.length ? vals.reduce((a, b) => a + b, 0) : null;
  });
  return `<h3 style="margin-top:14px">${title}</h3><div class="tw"><table><thead><tr><th>${labelFirst}</th>${teamOf ? `<th>${extraLabel}</th>` : ''}${keys.map(k => `<th class="num" style="cursor:default">${k.replace(/_/g, ' ')}</th>`).join('')}</tr></thead><tbody>
  ${rows.map(x => `<tr><td>${x.s}</td>${teamOf ? `<td>${teamOf(x.s) || ''}</td>` : ''}${keys.map((k, i) => `<td class="num">${fmtCell(k, x.r[i])}</td>`).join('')}</tr>`).join('')}
  <tr style="font-weight:700;background:var(--card2)"><td>${totalLabel}</td>${teamOf ? '<td></td>' : ''}${career.map((v, i) => `<td class="num">${fmtCell(keys[i], v)}</td>`).join('')}</tr></tbody></table></div>`;
}
function modalDetailHtml(p, mode) {
  const C = D.cfg, nP = C.pass.length, nR = C.rush.length;
  if (mode === 'week') {
    const wk = D.wkSeason || '2026';
    const allTW = Object.values(D.teamWeeks || {}).flat();
    const maxW = allTW.length ? Math.max(...allTW.map(w => w[0])) : 0;
    if (!maxW) return `<p class="mut">No ${wk} weekly stats recorded yet.</p>`;
    const ws = Array.from({ length: maxW }, (_, i) => i + 1);
    if (p.isDef) {
      const wks = (D.teamWeeks && D.teamWeeks[p.team]) || [];
      const byW = {}; wks.forEach(w => byW[w[0]] = w);
      const zeros = Array(C.def.length).fill(0);
      const getR = w => byW[w] ? byW[w][2] : zeros;
      const opp = w => byW[w] ? byW[w][1] : 'BYE';
      const tot = wks.reduce((s, w) => s + wkPts(p, w[2], w[3], w[4]), 0);
      const wFant = `<h3 style="margin-top:14px">${wk} Weekly Fantasy Points</h3><div class="tw"><table><thead><tr><th>Week</th><th>Opp</th><th class="num">PA</th><th class="num">YA</th><th class="num">Fantasy Pts (${presetName()})</th></tr></thead><tbody>
        ${ws.map(w => `<tr><td>Wk ${w}</td><td>${opp(w)}</td><td class="num">${byW[w] && byW[w][3] != null ? byW[w][3] : '–'}</td><td class="num">${byW[w] && byW[w][4] != null ? byW[w][4] : '–'}</td><td class="num"><b>${f1(byW[w] ? wkPts(p, byW[w][2], byW[w][3], byW[w][4]) : 0)}</b></td></tr>`).join('')}
        <tr style="font-weight:700;background:var(--card2)"><td>${wk} Total</td><td>${wks.length} GP</td><td></td><td></td><td class="num">${f1(tot)} (${f1(wks.length ? tot / wks.length : 0)} PPG)</td></tr></tbody></table></div>`;
      return wFant + statTable(`${wk} Weekly Defensive Stats`, C.def, ws, getR, 'Week', opp, 'Opp', `${wk} Total`);
    }
    const wks = p.w || [];
    const byW = {}; wks.forEach(w => byW[w[0]] = w);
    const teamWkMap = {}; ((D.teamWeeks && D.teamWeeks[p.team]) || []).forEach(w => teamWkMap[w[0]] = w[1]);
    const zeros = Array(p.pos === 'K' ? C.k.length : nP + nR + C.rec.length).fill(0);
    const getR = w => byW[w] ? byW[w][3] : zeros;
    const opp = w => byW[w] ? `${byW[w][1]} vs ${byW[w][2]}` : (teamWkMap[w] ? `${p.team} vs ${teamWkMap[w]} (DNP)` : 'BYE');
    const tot = wks.reduce((s, w) => s + wkPts(p, w[3], w[4]), 0);
    const wFant = `<h3 style="margin-top:14px">${wk} Weekly Fantasy Points</h3><div class="tw"><table><thead><tr><th>Week</th><th>Matchup</th><th class="num">Fantasy Pts (${presetName()})</th></tr></thead><tbody>
      ${ws.map(w => `<tr><td>Wk ${w}</td><td>${opp(w)}</td><td class="num"><b>${f1(byW[w] ? wkPts(p, byW[w][3], byW[w][4]) : 0)}</b></td></tr>`).join('')}
      <tr style="font-weight:700;background:var(--card2)"><td>${wk} Total</td><td>${wks.length} GP</td><td class="num">${f1(tot)} (${f1(wks.length ? tot / wks.length : 0)} PPG)</td></tr></tbody></table></div>`;
    if (p.pos === 'K') return wFant + statTable(`${wk} Special Teams`, C.k, ws, getR, 'Week', opp, 'Matchup', `${wk} Total`);
    return wFant +
      statTable(`${wk} Passing`, C.pass, ws, w => getR(w).slice(0, nP), 'Week', opp, 'Matchup', `${wk} Total`) +
      statTable(`${wk} Rushing`, C.rush, ws, w => getR(w).slice(nP, nP + nR), 'Week', opp, 'Matchup', `${wk} Total`) +
      statTable(`${wk} Receiving`, C.rec, ws, w => getR(w).slice(nP + nR), 'Week', opp, 'Matchup', `${wk} Total`);
  }
  const ss = p.isDef ? Object.keys(TEAMS_BY[p.team] || {}).sort() : Object.keys(p.s).sort();
  const fant = ss.length
    ? `<div class="tw"><table><thead><tr><th>Season</th>${p.isDef ? '' : '<th>Team</th><th class="num">GP</th>'}<th class="num">Fantasy Pts (${presetName()})</th><th class="num">PPG</th></tr></thead><tbody>
      ${ss.map(s => `<tr><td>${s}</td>${p.isDef ? '' : `<td>${p.tm && p.tm[s] ? p.tm[s] : ''}</td><td class="num">${stat(p, s, 'g')}</td>`}<td class="num"><b>${f1(pts(p, s))}</b></td><td class="num">${f1(ppg(p, s))}</td></tr>`).join('')}
      <tr style="font-weight:700;background:var(--card2)"><td>Career</td>${p.isDef ? '' : `<td></td><td class="num">${totGames(p)}</td>`}<td class="num">${f1(totPts(p))}</td><td class="num">${f1(avgPpg(p))}</td></tr></tbody></table></div>`
    : '<p class="mut">No prior season stats recorded.</p>';
  if (p.isDef) return fant + statTable('Defensive Stats', C.def, ss, s => (TEAMS_BY[p.team][s] || {}).x);
  const tm = s => p.tm && p.tm[s];
  if (p.pos === 'K') return fant + statTable('Special Teams', C.k, ss, s => p.x && p.x[s], 'Season', tm);
  return fant + statTable('Passing', C.pass, ss, s => p.x && p.x[s] && p.x[s].slice(0, nP), 'Season', tm) +
    statTable('Rushing', C.rush, ss, s => p.x && p.x[s] && p.x[s].slice(nP, nP + nR), 'Season', tm) +
    statTable('Receiving', C.rec, ss, s => p.x && p.x[s] && p.x[s].slice(nP + nR), 'Season', tm);
}
function showPlayer(id) {
  const p = BYID[id]; if (!p) return;
  const wk = D.wkSeason || '2026';
  const ppgLabel = IN_SEASON ? `${D.wkSeason} PPG` : `Talent PPG ${f1(avgPpg(p))}${p.dur != null ? ' · Durability ' + p.dur + '%' : ''}`;
  const bio = p.isDef
    ? `Team defense · ${IN_SEASON ? ppgLabel + ' ' + f1(avgPpg(p)) : ppgLabel}`
    : `${p.team} · Status ${p.st} · ${p.exp} yrs exp${p.col ? ' · ' + esc(p.col) : ''}${ageOf(p) !== '' ? ' · Age ' + ageOf(p) : ''} · ${IN_SEASON ? ppgLabel + ' ' + f1(avgPpg(p)) : ppgLabel}`;
  const title = p.isDef
    ? `<h2>${esc(p.n)}</h2>`
    : `<h2>${p.hs ? `<img class="hs" style="width:56px;height:56px" src="${esc(p.hs)}">` : ''}${esc(p.n)} ${posTag(p.pos)}</h2>`;
  const toggle = `<span style="display:flex;gap:6px"><button class="btn sm on" data-md="season">In-Depth Season Stats</button><button class="btn sm" data-md="week">${wk} Weekly Stats</button></span>`;
  const subRow = `<div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:8px;margin-bottom:10px"><span class="mut">${bio}</span>${toggle}</div>`;
  const act = `<p style="margin-top:12px">${ROSTER.includes(id) ? `<button class="btn" data-rm="${id}">Drop from roster</button>` : `<button class="btn pri" data-add="${id}">Add to roster</button>`}</p>`;
  $('#modalBody').innerHTML = title + subRow + `<div id="modalDetail">${modalDetailHtml(p, 'season')}</div>` + act;
  document.querySelectorAll('[data-md]').forEach(b => b.onclick = () => {
    document.querySelectorAll('[data-md]').forEach(x => x.classList.toggle('on', x === b));
    $('#modalDetail').innerHTML = modalDetailHtml(p, b.dataset.md);
  });
  $('#modal').classList.remove('hidden');
}
