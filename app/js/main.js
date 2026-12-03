// Navigation (bottom ticker), global events, startup. Loaded last.

/* ---------- Pages ---------- */
const PAGES = [['home', 'Home'], ['roster', 'My Team'], ['database', 'Database'], ['draft', 'Mock Draft'], ['matchup', 'Matchup'], ['tracker', 'Proj vs Actual'], ['trade', 'Trade'], ['settings', 'League Settings']];
const app = $('#app');
let page = 'home';

function go(p) { page = p; if (location.hash !== '#' + p) history.replaceState(null, '', '#' + p); drawTabs(); render(); window.scrollTo(0, 0); }
function step(d) { const i = PAGES.findIndex(x => x[0] === page); go(PAGES[(i + d + PAGES.length) % PAGES.length][0]); }
function drawTabs() {
  $('#tabs').innerHTML = PAGES.map(([k, n]) => `<button data-p="${k}" class="${k === page ? 'act' : ''}">${n}</button>`).join('');
  $('#leagueBadge').textContent = `${presetName()} · ${S.teams} teams`;
}
function render() { ({ home: rHome, roster: rRoster, database: rDb, draft: rDraft, matchup: rMatchup, tracker: rTracker, trade: rTrade, settings: rSettings })[page](); }

/* ---------- Events ---------- */
document.addEventListener('click', e => {
  const t = e.target.closest('[data-p],[data-add],[data-rm],[data-pl],[data-dpos],[data-sort],[data-preset],[data-drpos],[data-draft],#reset');
  if (!t) return;
  const d = t.dataset;
  if (d.p) return go(d.p);
  if (d.add) { if (!ROSTER.includes(d.add)) { if (!canAdd(d.add)) return alert('Roster full: your bench is limited to ' + S.slots.BN + ' players. Drop someone first (or raise Bench in League Settings).'); ROSTER.push(d.add); } save(); $('#modal').classList.add('hidden'); return page === 'database' ? dbTable() : render(); }
  if (d.rm) { ROSTER = ROSTER.filter(x => x !== d.rm); save(); $('#modal').classList.add('hidden'); return render(); }
  if (d.dpos) { DB.pos = d.dpos; DB.sort = 'rank'; DB.dir = 1; DB.limit = 150; return rDb(); }
  if (d.sort) { DB.dir = DB.sort === d.sort ? -DB.dir : (['n', 'pos', 'team', 'st', 'rank'].includes(d.sort) ? 1 : -1); DB.sort = d.sort; return dbTable(); }
  if (d.preset) {
    if (d.preset !== 'custom') { S.sc = { ...BASE, rec: PRESETS[d.preset].rec }; } S.preset = d.preset; save(); drawTabs(); return rSettings();
  }
  if (d.drpos) { DRF.pos = d.drpos; return rDraft(); }
  if (d.draft) { if (teamAt(DR.picks.length) === DR.me && !done()) { draftPick(d.draft); animate(); rDraft(); } return; }
  if (t.id === 'reset') { if (confirm('Reset all settings?')) { S = JSON.parse(JSON.stringify(DEFAULT_SET)); DR = null; save(); drawTabs(); rSettings(); } return; }
  if (d.pl) { e.preventDefault(); if (e.target.closest('button')) return; showPlayer(d.pl); }
});
document.addEventListener('change', onSetting);
$('#modalX').onclick = () => $('#modal').classList.add('hidden');
$('#modal').onclick = e => { if (e.target.id === 'modal') $('#modal').classList.add('hidden'); };
$('#prev').onclick = () => step(-1); $('#next').onclick = () => step(1);
document.addEventListener('keydown', e => {
  if (['INPUT', 'SELECT', 'TEXTAREA'].includes(e.target.tagName)) return;
  if (e.key === 'ArrowLeft') step(-1); else if (e.key === 'ArrowRight') step(1); else if (e.key === 'Escape') $('#modal').classList.add('hidden');
});

/* marquee */
function marquee() {
  const live = (typeof LIVE_NEWS !== 'undefined' && LIVE_NEWS.length) ? LIVE_NEWS : (D.news || []);
  const items = live.map(n => ({ t: n.src, h: n.h })).concat(buildNews());
  $('#marqueeTrack').innerHTML = items.map(n => `<b class="acc">${esc(n.t)}</b> ${esc(n.h)}`).join(' &nbsp;•&nbsp; ');
}

S.preset = S.preset || detectPreset();
const h = location.hash.slice(1); if (PAGES.some(x => x[0] === h)) page = h;
drawTabs(); render(); marquee();
loadLiveNews();
