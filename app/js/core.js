// Shared core: data helpers, league settings, player items, scoring, rankings (VOR), roster logic.

const D = window.FF_DATA, LATEST = String(D.latest);
const K = {}; D.keys.forEach((k, i) => K[k] = i);
const $ = (s, r = document) => r.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const f1 = x => (Math.round(x * 10) / 10).toFixed(1);
const SEASONS = [...new Set(D.teams.map(t => String(t.season)))].sort().reverse();

/* ---------- Settings ---------- */
const BASE = { pyd: .04, ptd: 4, int: -2, pcomp: 0, pinc: 0, patt: 0, pfd: 0, p40: 0, sackt: 0, ryd: .1, rtd: 6, ratt: 0, rfd: 0, r40: 0, rec: 1, recyd: .1, rectd: 6, tgt: 0, recfd: 0, rec40: 0, fl: -2, fum: 0, two: 2, sttd: 6, fg19: 3, fg29: 3, fg39: 3, fg49: 4, fg59: 5, fg60: 5, m19: -1, m29: -1, m39: -1, m49: -1, m59: -1, m60: -1, pat: 1, patmiss: 0, dsack: 1, dint: 2, dfr: 2, dtd: 6, saf: 2, blk: 2, dff: 0, dsolo: 0, dast: 0, dtfl: 0, dqbh: 0, dpd: 0, dpa0: 5, dpa6: 4, dpa13: 3, dpa17: 1, dpa27: 0, dpa34: -1, dpa45: -3, dpa46: -5, dya99: 5, dya199: 3, dya299: 2, dya349: 0, dya399: -1, dya449: -3, dya499: -5, dya500: -6 };
const PRESETS = { ppr: { name: 'PPR', rec: 1 }, half: { name: 'Half PPR', rec: .5 }, std: { name: 'Standard', rec: 0 } };
const LABELS = { pyd: 'Passing yard', ptd: 'Passing TD', int: 'Interception thrown', pcomp: 'Completion', pinc: 'Incompletion', patt: 'Pass attempt', pfd: 'Passing 1st down', p40: '40+ yd pass bonus (per play)', sackt: 'Sack taken', ryd: 'Rushing yard', rtd: 'Rushing TD', ratt: 'Rush attempt', rfd: 'Rushing 1st down', r40: '40+ yd rush bonus (per play)', rec: 'Reception', recyd: 'Receiving yard', rectd: 'Receiving TD', tgt: 'Target', recfd: 'Receiving 1st down', rec40: '40+ yd reception bonus (per play)', fl: 'Fumble lost', fum: 'Fumble (any)', two: '2-pt conversion (pass/rush/rec)', sttd: 'Return / Special Teams TD', fg19: 'FG made 0-19', fg29: 'FG made 20-29', fg39: 'FG made 30-39', fg49: 'FG made 40-49', fg59: 'FG made 50-59', fg60: 'FG made 60+', m19: 'FG missed 0-19', m29: 'FG missed 20-29', m39: 'FG missed 30-39', m49: 'FG missed 40-49', m59: 'FG missed 50-59', m60: 'FG missed 60+', pat: 'XP made', patmiss: 'XP missed', dsack: 'Sack', dint: 'Interception', dfr: 'Fumble recovery', dtd: 'Defensive TD', saf: 'Safety', blk: 'Blocked kick (punt/XP/FG)', dff: 'Forced fumble', dsolo: 'Solo tackle', dast: 'Assisted tackle', dtfl: 'Tackle for loss', dqbh: 'QB hit', dpd: 'Pass defended', dpa0: '0 pts allowed', dpa6: '1-6 pts allowed', dpa13: '7-13 pts allowed', dpa17: '14-17 pts allowed', dpa27: '18-27 pts allowed', dpa34: '28-34 pts allowed', dpa45: '35-45 pts allowed', dpa46: '46+ pts allowed', dya99: '< 100 yds allowed', dya199: '100-199 yds allowed', dya299: '200-299 yds allowed', dya349: '300-349 yds allowed', dya399: '350-399 yds allowed', dya449: '400-449 yds allowed', dya499: '450-499 yds allowed', dya500: '500+ yds allowed' };
const SLOT_LABELS = { QB: 'QB', RB: 'RB', WR: 'WR', TE: 'TE', FLEX: 'FLEX (RB/WR/TE)', K: 'K', DEF: 'DEF', BN: 'Bench' };
const DEFAULT_SET = { preset: 'ppr', sc: { ...BASE, rec: 1 }, teams: 12, pick: 1, slots: { QB: 1, RB: 2, WR: 2, TE: 1, FLEX: 1, K: 1, DEF: 1, BN: 6 } };
let S = load('ff_settings', DEFAULT_SET);
S = { ...DEFAULT_SET, ...S, sc: { ...BASE, ...S.sc }, slots: { ...DEFAULT_SET.slots, ...S.slots } };
let ROSTER = load('ff_roster', []).map(id => id === 'DEF_LA' ? 'DEF_LAR' : id);
function load(k, d) { try { return JSON.parse(localStorage.getItem(k)) || d; } catch (e) { return d; } }
const save = () => { localStorage.setItem('ff_settings', JSON.stringify(S)); localStorage.setItem('ff_roster', JSON.stringify(ROSTER)); };
function detectPreset() {
  for (const [k, p] of Object.entries(PRESETS)) {
    if (Object.keys(BASE).every(x => Math.abs(S.sc[x] - (x === 'rec' ? p.rec : BASE[x])) < 1e-9)) return k;
  }
  return 'custom';
}
const presetName = () => S.preset === 'custom' ? 'Custom' : PRESETS[S.preset].name;

/* ---------- Items (players + defenses) ---------- */
const ITEMS = [], BYID = {};
D.players.forEach(p => { p.isDef = false; ITEMS.push(p); BYID[p.id] = p; });
const TEAMS_BY = {};
D.teams.forEach(t => { (TEAMS_BY[t.team] = TEAMS_BY[t.team] || {})[String(t.season)] = t; });
Object.keys(TEAMS_BY).forEach(tm => {
  if (!TEAMS_BY[tm][LATEST]) return;
  const d = { id: 'DEF_' + tm, n: tm + ' Defense', pos: 'DEF', team: tm, st: 'ACT', exp: 0, hs: '', isDef: true, s: {} };
  ITEMS.push(d); BYID[d.id] = d;
});
function stat(p, season, key) { const r = p.s[season]; return r ? r[K[key]] : 0; }
const IDX = o => { const m = {}; o.forEach((k, i) => m[k] = i); return m; };
const OFFIDX = IDX(D.cfg.pass.concat(D.cfg.rush, D.cfg.rec)), KIDX = IDX(D.cfg.k), DEFIDX = IDX(D.cfg.def);
function rv(p, s, name) { const a = p.x && p.x[s]; if (!a) return 0; const v = a[(p.pos === 'K' ? KIDX : OFFIDX)[name]]; return v == null ? 0 : v; }
function pts(p, season = LATEST) {
  const c = S.sc;
  if (p.isDef) {
    const t = TEAMS_BY[p.team] && TEAMS_BY[p.team][season]; if (!t || !t.x) return 0;
    const d = n => t.x[DEFIDX[n]] || 0;
    const yaSum = (t.ya || []).reduce((a, v) => a + defYaPts(v, c), 0);
    return t.sack * c.dsack + t.int * c.dint + t.fum * c.dfr + t.td * c.dtd + t.saf * c.saf + t.blk * c.blk +
      d('DEF_FF') * c.dff + d('SOLO_TACKLES') * c.dsolo + d('TACKLE_ASSISTS') * c.dast + d('DEF_TFL') * c.dtfl + d('DEF_QB_HITS') * c.dqbh + d('DEF_PASS_DEFENDS') * c.dpd + yaSum;
  }
  const r = p.s[season]; if (!r) return 0;
  const g = k => r[K[k]], x = n => rv(p, season, n);
  if (p.pos === 'K') {
    return x('FG_MADE_0-19') * c.fg19 + x('FG_MADE_20-29') * c.fg29 + x('FG_MADE_30-39') * c.fg39 + x('FG_MADE_40-49') * c.fg49 + x('FG_MADE_50-59') * c.fg59 + x('FG_MADE_60+') * c.fg60 +
      x('FG_MISSED_0-19') * c.m19 + x('FG_MISSED_20-29') * c.m29 + x('FG_MISSED_30-39') * c.m39 + x('FG_MISSED_40-49') * c.m49 + x('FG_MISSED_50-59') * c.m59 + x('FG_MISSED_60+') * c.m60 +
      x('PAT_MADE') * c.pat + x('PAT_MISSED') * c.patmiss + g('fl') * c.fl + g('fl') * 0;
  }
  return g('pyd') * c.pyd + g('ptd') * c.ptd + g('int') * c.int + g('comp') * c.pcomp + (g('att') - g('comp')) * c.pinc + g('att') * c.patt +
    x('PASS_FIRST_DOWNS') * c.pfd + x('PASS_40') * c.p40 + g('sack') * c.sackt +
    g('ryd') * c.ryd + g('rtd') * c.rtd + g('car') * c.ratt + x('RUSH_FIRST_DOWNS') * c.rfd + x('RUSH_40') * c.r40 +
    g('rec') * c.rec + g('recyd') * c.recyd + g('rectd') * c.rectd + g('tgt') * c.tgt + x('REC_FIRST_DOWNS') * c.recfd + x('REC_40') * c.rec40 +
    g('fl') * c.fl + (x('SACK_FUM') + x('RUSH_FUM') + x('REC_FUM')) * c.fum + g('two') * c.two + g('sttd') * c.sttd;
}
function defPaPts(pa, c) {
  if (pa == null) return 0;
  return pa === 0 ? c.dpa0 : pa <= 6 ? c.dpa6 : pa <= 13 ? c.dpa13 : pa <= 17 ? c.dpa17 : pa <= 27 ? c.dpa27 : pa <= 34 ? c.dpa34 : pa <= 45 ? c.dpa45 : c.dpa46;
}
function defYaPts(ya, c) {
  if (ya == null) return 0;
  return ya < 100 ? c.dya99 : ya < 200 ? c.dya199 : ya < 300 ? c.dya299 : ya < 350 ? c.dya349 : ya < 400 ? c.dya399 : ya < 450 ? c.dya449 : ya < 500 ? c.dya499 : c.dya500;
}
function wkPts(p, vals, extra = 0, ya = null) {
  const c = S.sc;
  if (p.isDef) {
    const d = name => vals[DEFIDX[name]] || 0;
    const blk = d('DEF_PUNT_BLOCKS') + d('DEF_PAT_BLOCKS') + d('DEF_FG_BLOCKS');
    return d('DEF_SACKS') * c.dsack + d('DEF_INTS') * c.dint + d('FUM_RECOVERY_OPP') * c.dfr +
      (d('DEF_TDS') + d('FUM_RECOVERY_TDS')) * c.dtd + d('DEF_SAFETIES') * c.saf + blk * c.blk +
      d('DEF_FF') * c.dff + d('SOLO_TACKLES') * c.dsolo + d('TACKLE_ASSISTS') * c.dast + d('DEF_TFL') * c.dtfl +
      d('DEF_QB_HITS') * c.dqbh + d('DEF_PASS_DEFENDS') * c.dpd + defPaPts(extra, c) + defYaPts(ya, c);
  }
  const x = name => vals[(p.pos === 'K' ? KIDX : OFFIDX)[name]] || 0;
  if (p.pos === 'K') {
    const fl = x('SACK_FUM_LOST') + x('RUSH_FUM_LOST') + x('REC_FUM_LOST');
    return x('FG_MADE_0-19') * c.fg19 + x('FG_MADE_20-29') * c.fg29 + x('FG_MADE_30-39') * c.fg39 +
      x('FG_MADE_40-49') * c.fg49 + x('FG_MADE_50-59') * c.fg59 + x('FG_MADE_60+') * c.fg60 +
      x('FG_MISSED_0-19') * c.m19 + x('FG_MISSED_20-29') * c.m29 + x('FG_MISSED_30-39') * c.m39 +
      x('FG_MISSED_40-49') * c.m49 + x('FG_MISSED_50-59') * c.m59 + x('FG_MISSED_60+') * c.m60 +
      x('PAT_MADE') * c.pat + x('PAT_MISSED') * c.patmiss + fl * c.fl;
  }
  const fl = x('SACK_FUM_LOST') + x('RUSH_FUM_LOST') + x('REC_FUM_LOST');
  const two = x('PASS_2PT_CONV') + x('RUSH_2PT_CONV') + x('REC_2PT_CONV');
  return x('PASS_YDS') * c.pyd + x('PASS_TDS') * c.ptd + x('OFF_INTS') * c.int + x('COMPS') * c.pcomp +
    (x('ATTS') - x('COMPS')) * c.pinc + x('ATTS') * c.patt + x('PASS_FIRST_DOWNS') * c.pfd + x('PASS_40') * c.p40 +
    x('OFF_SACKS') * c.sackt + x('RUSH_YDS') * c.ryd + x('RUSH_TDS') * c.rtd + x('CAR') * c.ratt +
    x('RUSH_FIRST_DOWNS') * c.rfd + x('RUSH_40') * c.r40 + x('RECS') * c.rec + x('REC_YDS') * c.recyd + x('REC_TDS') * c.rectd +
    x('TRGTS') * c.tgt + x('REC_FIRST_DOWNS') * c.recfd + x('REC_40') * c.rec40 + fl * c.fl +
    (x('SACK_FUM') + x('RUSH_FUM') + x('REC_FUM')) * c.fum + two * c.two + (extra || 0) * c.sttd;
}
const games = (p, s = LATEST) => p.isDef ? 17 : stat(p, s, 'g');
const ppg = (p, s = LATEST) => { const g = games(p, s); return g ? pts(p, s) / g : 0; };
const careerSeasons = p => p.isDef ? Object.keys(TEAMS_BY[p.team] || {}) : Object.keys(p.s);
const totGames = p => careerSeasons(p).reduce((a, s) => a + games(p, s), 0);
const totPts = p => careerSeasons(p).reduce((a, s) => a + pts(p, s), 0);
const cs = (p, k) => careerSeasons(p).reduce((a, s) => a + stat(p, s, k), 0);
const csDef = (p, k) => careerSeasons(p).reduce((a, s) => a + (TEAMS_BY[p.team][s][k] || 0), 0);
const _NOW_D = new Date(), _MON = _NOW_D.getMonth() + 1, _DAY = _NOW_D.getDate();
// Time factor: NFL season runs Sept 1 - Jan 15; out-of-season model activates Jan 16 - Aug 31
const IS_SEASON_WINDOW = (_MON >= 9) || (_MON === 1 && _DAY <= 15);
const IN_SEASON = Boolean(D.wkSeason) && IS_SEASON_WINDOW;
const curGames = p => p.isDef ? ((D.teamWeeks && D.teamWeeks[p.team]) || []).length : (p.w || []).length;
function curSeasonPpg(p) {
  const wks = p.isDef ? ((D.teamWeeks && D.teamWeeks[p.team]) || []) : (p.w || []);
  if (!wks.length) return 0;
  return p.isDef
    ? wks.reduce((s, w) => s + wkPts(p, w[2], w[3], w[4]), 0) / wks.length
    : wks.reduce((s, w) => s + wkPts(p, w[3], w[4]), 0) / wks.length;
}
// Out-of-season equation: recency-weighted PPG (lambda = 0.70) * position-specific context multiplier
function outSeasonPpg(p) {
  const ss = careerSeasons(p);
  if (!ss.length) return 0;
  let num = 0, den = 0;
  ss.forEach(s => {
    const g = games(p, s); if (!g) return;
    const w = Math.pow(0.70, Math.max(0, D.latest - Number(s))) * g;
    num += w * ppg(p, s); den += w;
  });
  const base = den ? num / den : 0;
  const mult = p.isDef ? ((D.defMults && D.defMults[p.team]) || 1) : (p.om || 1);
  return base * mult;
}
const avgPpg = p => IN_SEASON ? curSeasonPpg(p) : outSeasonPpg(p);
function rosPpg(p) {
  if (!IN_SEASON) return outSeasonPpg(p);
  const pre = outSeasonPpg(p), cur = curSeasonPpg(p), gp = curGames(p);
  const alpha = gp ? Math.min(0.70, gp * 0.08) : 0;
  return pre > 0 ? pre * (1 - alpha) + cur * alpha : cur;
}
function wkOppMult(p, w) {
  const opp = D.sched && D.sched[p.team] && D.sched[p.team][String(w)];
  if (!opp) return 0; // BYE
  return (D.oppMults && D.oppMults[opp] && D.oppMults[opp][p.pos]) || 1.0;
}
// Fraction of remaining weeks (nextWeek..18) this player would start on My Team (bye fill-ins + favorable matchups)
function teamStartPct(p) {
  if (!IN_SEASON || !ROSTER.length || !D.sched || !D.nextWeek) return 1;
  const w0 = D.nextWeek, rem = Math.max(1, 18 - w0 + 1);
  const others = ROSTER.filter(id => id !== p.id).map(id => BYID[id]).filter(Boolean);
  const isFlex = ['RB', 'WR', 'TE'].includes(p.pos);
  let starts = 0;
  for (let w = w0; w <= 18; w++) {
    const pm = wkOppMult(p, w);
    if (!pm) continue; // player is on bye
    const pScore = rosPpg(p) * pm;
    // Active (non-bye) teammates at p's position in week w
    const posScores = others.filter(o => o.pos === p.pos && wkOppMult(o, w) > 0)
      .map(o => rosPpg(o) * wkOppMult(o, w)).sort((a, b) => b - a);
    const need = S.slots[p.pos] || 0;
    if (posScores.length < need || (need > 0 && pScore > posScores[need - 1])) { starts++; continue; }
    if (isFlex && S.slots.FLEX > 0) {
      const flexPool = [];
      ['RB', 'WR', 'TE'].forEach(fp => {
        const arr = others.filter(o => o.pos === fp && wkOppMult(o, w) > 0)
          .map(o => rosPpg(o) * wkOppMult(o, w)).sort((a, b) => b - a);
        arr.slice(S.slots[fp] || 0).forEach(v => flexPool.push(v));
      });
      flexPool.sort((a, b) => b - a);
      if (flexPool.length < S.slots.FLEX || pScore > flexPool[S.slots.FLEX - 1]) starts++;
    }
  }
  return starts / rem;
}
// Dynamic VOR projection: blends pre-season model + in-season form, remaining games (bye-aware), and availability
function vorProj(p) {
  if (!IN_SEASON) return outSeasonPpg(p) * 17;
  const blended = rosPpg(p), gp = curGames(p);
  const tmGames = ((D.teamWeeks && D.teamWeeks[p.team]) || []).length;
  const remGames = Math.max(1, 17 - tmGames); // teams that already had their bye have 1 more game left
  const avail = tmGames ? Math.min(1, (gp + 1.5) / (tmGames + 1.5)) : 1;
  return blended * remGames * avail;
}
const proj = p => vorProj(p);const TEAM_NAMES = {"ARI": "Arizona Cardinals", "ATL": "Atlanta Falcons", "BAL": "Baltimore Ravens", "BUF": "Buffalo Bills", "CAR": "Carolina Panthers", "CHI": "Chicago Bears", "CIN": "Cincinnati Bengals", "CLE": "Cleveland Browns", "DAL": "Dallas Cowboys", "DEN": "Denver Broncos", "DET": "Detroit Lions", "GB": "Green Bay Packers", "HOU": "Houston Texans", "IND": "Indianapolis Colts", "JAX": "Jacksonville Jaguars", "KC": "Kansas City Chiefs", "LAR": "Los Angeles Rams", "LAC": "Los Angeles Chargers", "LV": "Las Vegas Raiders", "MIA": "Miami Dolphins", "MIN": "Minnesota Vikings", "NE": "New England Patriots", "NO": "New Orleans Saints", "NYG": "New York Giants", "NYJ": "New York Jets", "PHI": "Philadelphia Eagles", "PIT": "Pittsburgh Steelers", "SEA": "Seattle Seahawks", "SF": "San Francisco 49ers", "TB": "Tampa Bay Buccaneers", "TEN": "Tennessee Titans", "WAS": "Washington Commanders"};
function matches(p, q) {
  q = q.toLowerCase().trim(); if (!q) return true;
  if (!p._hay) p._hay = (p.n + ' ' + p.team + ' ' + (TEAM_NAMES[p.team] || '') + (p.isDef ? ' defense dst d/st def' : '')).toLowerCase();
  return q.split(/\s+/).every(w => p._hay.includes(w));
}
const posTag = x => `<span class="pos ${x}">${x}</span>`;
const _BYES = (() => {
  const m = {}, tw = D.teamWeeks || {};
  const allTW = Object.values(tw).flat();
  const maxW = allTW.length ? Math.max(...allTW.map(w => w[0])) : 0;
  if (!maxW) return m;
  for (const [tm, wks] of Object.entries(tw)) {
    const played = new Set(wks.map(w => w[0]));
    let miss = null;
    for (let w = 1; w <= maxW; w++) if (!played.has(w)) { miss = w; break; }
    m[tm] = miss != null ? miss : (maxW < 14 ? `${maxW + 1}–14` : '–');
  }
  return m;
})();
const byeOf = p => (D.byes && D.byes[p.team]) ?? _BYES[p.team] ?? '–';
function nextMatchup(p) {
  const wk = D.nextWeek || '';
  if (!wk) return null;
  if (byeOf(p) === wk) return { wk, opp: 'BYE', mult: 0 };
  const opp = D.nextOpp && D.nextOpp[p.team];
  if (!opp) return null;
  const mult = (D.oppMults && D.oppMults[opp] && D.oppMults[opp][p.pos]) || 1.0;
  return { wk, opp, mult };
}
// Average opponent matchup grade (% above/below league avg) for a week range (e.g. playoffs 15-17)
function sosGrade(p, wStart = 15, wEnd = 17) {
  if (!D.sched || !D.sched[p.team]) return 0;
  let sum = 0, cnt = 0;
  for (let w = wStart; w <= wEnd; w++) {
    const opp = D.sched[p.team][String(w)];
    if (!opp) continue;
    sum += (D.oppMults && D.oppMults[opp] && D.oppMults[opp][p.pos]) || 1.0;
    cnt++;
  }
  return cnt ? Math.round((sum / cnt - 1) * 100) : 0;
}
const nameCell = p => `${p.hs ? `<img class="hs" loading="lazy" src="${esc(p.hs)}" onerror="this.style.visibility='hidden'">` : '<span class="hs" style="display:inline-block"></span>'}${esc(p.n)}`;

/* ---------- Rankings / VOR ---------- */
let _rkKey = '', _rkCache = null;
function rankings() {
  const key = JSON.stringify([S.sc, S.teams, S.slots, IN_SEASON ? ROSTER : []]);
  if (_rkCache && _rkKey === key) return _rkCache;
  const base = {}, byPos = {};
  ITEMS.forEach(p => { const ap = avgPpg(p); (byPos[p.pos] = byPos[p.pos] || []).push({ p, ap, v: vorProj(p) }); });
  const T = S.teams, sl = S.slots, fx = sl.FLEX;
  const cnt = { QB: sl.QB * T, RB: (sl.RB + fx * .4) * T, WR: (sl.WR + fx * .4) * T, TE: (sl.TE + fx * .2) * T, K: sl.K * T, DEF: sl.DEF * T };
  const useTeam = IN_SEASON && ROSTER.length > 0;
  const out = [];
  for (const pos in byPos) {
    const arr = byPos[pos].sort((a, b) => b.v - a.v);
    const idx = Math.max(0, Math.min(arr.length - 1, Math.round(cnt[pos] || T) ));
    const bl = arr[idx] ? arr[idx].v : 0;
    arr.forEach(x => {
      const rawVor = x.v - bl;
      const sp = useTeam ? teamStartPct(x.p) : 1;
      const vor = (useTeam && rawVor > 0) ? rawVor * (0.25 + 0.75 * sp) : rawVor;
      out.push({ p: x.p, pts: x.v, ppg: x.ap, projPpg: rosPpg(x.p), rawVor, vor, startPct: Math.round(sp * 100) });
    });
  }
  out.sort((a, b) => b.vor - a.vor);
  out.forEach((x, i) => { x.rank = i + 1; base[x.p.id] = x; });
  _rkKey = key; _rkCache = { list: out, map: base };
  return _rkCache;
}

/* ---------- Roster logic ---------- */
function lineup(ids = ROSTER) {
  const players = ids.map(id => BYID[id]).filter(Boolean).sort((a, b) => proj(b) - proj(a));
  const used = new Set(), slots = [];
  ['QB', 'RB', 'WR', 'TE', 'K', 'DEF'].forEach(pos => {
    for (let i = 0; i < S.slots[pos]; i++) {
      const p = players.find(x => x.pos === pos && !used.has(x.id));
      if (p) used.add(p.id); slots.push({ slot: pos, p });
    }
  });
  for (let i = 0; i < S.slots.FLEX; i++) {
    const p = players.find(x => ['RB', 'WR', 'TE'].includes(x.pos) && !used.has(x.id));
    if (p) used.add(p.id); slots.push({ slot: 'FLEX', p });
  }
  const bench = players.filter(x => !used.has(x.id));
  return { slots, bench, total: slots.reduce((s, x) => s + (x.p ? avgPpg(x.p) : 0), 0) };
}

function canAdd(id) {
  const old = ROSTER; ROSTER = [...old, id];
  const over = lineup().bench.length > S.slots.BN; ROSTER = old; return !over;
}
