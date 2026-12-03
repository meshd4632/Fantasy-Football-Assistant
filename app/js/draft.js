// MOCK DRAFT tab.

/* Mock draft */
let DR = load('ff_draft', null); if (DR) DR.R = rankings().map;
const DRF = { pos: 'ALL', q: '' };
const saveDraft = () => DR ? localStorage.setItem('ff_draft', JSON.stringify({ picks: DR.picks, avail: DR.avail, rounds: DR.rounds, me: DR.me, T: DR.T })) : localStorage.removeItem('ff_draft');
const totalRounds = () => Object.values(S.slots).reduce((a, b) => a + b, 0);
const teamAt = i => { const T = S.teams, r = Math.floor(i / T), p = i % T; return r % 2 ? T - 1 - p : p; };
function newDraft() {
  stopAnim(); const R = rankings(); DR = { picks: [], avail: [...R.list].sort((a, b) => b.rawVor - a.rawVor).map(x => x.p.id), R: R.map, rounds: totalRounds(), me: S.pick - 1, T: S.teams }; saveDraft();
}
function teamCounts(t) { const c = { QB: 0, RB: 0, WR: 0, TE: 0, K: 0, DEF: 0 }; DR.picks.forEach((id, i) => { if (teamAt(i) === t) c[BYID[id].pos]++; }); return c; }
function aiPick(t) {
  const c = teamCounts(t), rd = Math.floor(DR.picks.length / DR.T), sl = S.slots, last = DR.rounds - 2;
  let cand = DR.avail.map(id => BYID[id]).map(p => ({ p, s: DR.R[p.id].rawVor * (c[p.pos] < sl[p.pos] ? 1.1 : 1) }));
  cand.sort((a, b) => b.s - a.s);
  if (!cand.length) cand = DR.avail.map(id => ({ p: BYID[id] }));
  return cand[Math.floor(Math.pow(Math.random(), 2.2) * Math.min(5, cand.length))].p.id;
}
function draftPick(id) { DR.picks.push(id); DR.avail.splice(DR.avail.indexOf(id), 1); saveDraft(); }
const done = () => DR.picks.length >= DR.rounds * DR.T;
let DT = null;
function stopAnim() { clearTimeout(DT); DT = null; }
function renderKeep() {
  const a = document.activeElement, id = a && a.id, st = a && a.selectionStart;
  const sc = ['drAvail', 'board'].map(i => { const e = document.getElementById(i); return e ? e.scrollTop : 0; });
  const sl = ['drAvail', 'board'].map(i => { const e = document.getElementById(i); return e ? e.scrollLeft : 0; });
  rDraft();
  ['drAvail', 'board'].forEach((i, k) => { const e = document.getElementById(i); if (e) { e.scrollTop = sc[k]; e.scrollLeft = sl[k]; } });
  if (id && id === 'drq') { const e = document.getElementById(id); e.focus(); try { e.setSelectionRange(st, st); } catch (x) { } }
}
// CPU picks one per second until it's the user's turn (or the draft ends)
function animate() {
  stopAnim();
  const tick = () => {
    if (!DR || done() || teamAt(DR.picks.length) === DR.me) { DT = null; if (page === 'draft') renderKeep(); return; }
    draftPick(aiPick(teamAt(DR.picks.length)));
    if (page === 'draft') renderKeep();
    DT = setTimeout(tick, 1000);
  };
  DT = setTimeout(tick, 1000);
}
function simTo(stopAtMe) { while (!done() && !(stopAtMe && teamAt(DR.picks.length) === DR.me)) draftPick(aiPick(teamAt(DR.picks.length))); }
// Final team comparison: sum of each team's starters' career PPG (same method as My Team)
function standingsHtml() {
  const teams = Array.from({ length: DR.T }, (_, t) => {
    const ids = DR.picks.filter((id, i) => teamAt(i) === t);
    return { t, total: lineup(ids).total };
  }).sort((a, b) => b.total - a.total);
  const mine = teams.find(x => x.t === DR.me);
  return `<div class="card"><h2>Final Team Rankings <span class="mut">— total starters PPG (sum of ${IN_SEASON ? D.wkSeason : 'career'} PPG)</span></h2>
  <p>You finished <b class="acc">#${teams.indexOf(mine) + 1}</b> of ${DR.T} with <b class="acc">${f1(mine.total)}</b> PPG.</p>
  <table><thead><tr><th>Rank</th><th>Team</th><th>Starters PPG</th><th>vs. You</th></tr></thead><tbody>
  ${teams.map((x, i) => `<tr style="${x.t === DR.me ? 'outline:2px solid var(--acc);outline-offset:-2px;font-weight:700' : ''}"><td>${i + 1}</td><td>${x.t === DR.me ? '⭐ ' : ''}Team ${x.t + 1}${x.t === DR.me ? ' (You)' : ''}</td><td>${f1(x.total)}</td><td>${x.t === DR.me ? '–' : (x.total - mine.total >= 0 ? '+' : '') + f1(x.total - mine.total)}</td></tr>`).join('')}
  </tbody></table></div>`;
}
function rDraft() {
  if (!DR || DR.T !== S.teams || DR.rounds !== totalRounds() || DR.me !== S.pick - 1) { newDraft(); animate(); }
  else if (!DR.R) DR.R = rankings().map;
  const n = DR.picks.length, onClock = done() ? -1 : teamAt(n), mine = onClock === DR.me;
  if (!done() && !mine && !DT) animate();
  const my = DR.picks.map((id, i) => [id, i]).filter(x => teamAt(x[1]) === DR.me);
  app.innerHTML = `<h1>Mock Draft</h1><div class="card bar"><b>${done() ? 'Draft complete!' : `Round ${Math.floor(n / DR.T) + 1}, Pick ${n % DR.T + 1} · ${mine ? '<span class="acc">YOU ARE ON THE CLOCK</span>' : 'Team ' + (onClock + 1) + ' picking'}`}</b>
    <span class="mut">${DR.T} teams · slot #${DR.me + 1} · ${DR.rounds} rounds · snake · ${presetName()} values</span>
    <label>Draft pick # <select id="dPick">${Array.from({ length: DR.T }, (_, i) => `<option value="${i + 1}" ${i === DR.me ? 'selected' : ''}>${i + 1}</option>`).join('')}</select></label><button class="btn" id="dNew">New draft</button>${!done() && mine ? '<button class="btn" id="dAuto">Auto-pick for me</button>' : ''}${!done() ? '<button class="btn" id="dEnd">Sim to end</button>' : ''}${!done() && !mine ? '<span class="mut">CPU is picking…</span>' : ''}
    <button class="btn pri" id="dSave">Save my team to roster</button></div>
  <div class="grid g2" style="margin-bottom:14px"><div class="card" style="display:flex;flex-direction:column;height:100%;margin-bottom:0"><h2>Available</h2><div class="bar"><input id="drq" placeholder="Search..." value="${esc(DRF.q)}">${['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF'].map(x => `<button class="btn sm ${DRF.pos === x ? 'on' : ''}" data-drpos="${x}">${x}</button>`).join('')}</div><div class="tw" id="drAvail" style="flex:1 1 0;min-height:360px;max-height:none"></div></div>
  <div class="card" style="margin-bottom:0"><h2>My picks (${my.length})</h2>${my.map(([id, i]) => `<div class="slot">${posTag(BYID[id].pos)}<span class="nm"><a href="#" data-pl="${id}" style="color:inherit">${esc(BYID[id].n)}</a> <span class="mut">${BYID[id].team} · Bye ${byeOf(BYID[id])}</span></span><span class="mut">R${Math.floor(i / DR.T) + 1}.${i % DR.T + 1}</span></div>`).join('') || '<p class="mut">No picks yet.</p>'}</div></div>
  ${done() ? standingsHtml() : ''}
  <div class="card"><h2>Draft Board</h2><div class="board" id="board"></div></div>`;
  $('#drq').oninput = e => { DRF.q = e.target.value; drAvail(mine); };
  drAvail(mine); drBoard(n);
  const b = id => $(id) && ($(id));
  b('#dNew') && (b('#dNew').onclick = () => { newDraft(); animate(); rDraft(); });
  b('#dAuto') && (b('#dAuto').onclick = () => { const c = DR.avail.map(i => BYID[i]); draftPick(aiPick(DR.me)); animate(); rDraft(); });
  $('#dPick').onchange = e => { S.pick = +e.target.value; save(); drawTabs(); newDraft(); animate(); rDraft(); };
  b('#dEnd') && (b('#dEnd').onclick = () => { stopAnim(); simTo(false); rDraft(); });
  b('#dSave').onclick = () => { if (!my.length) return alert('Draft some players first.'); ROSTER = my.map(x => x[0]); const dropped = [];
    for (let lu = lineup(); lu.bench.length > S.slots.BN; lu = lineup()) { const w = lu.bench[lu.bench.length - 1]; dropped.push(w.n); ROSTER = ROSTER.filter(i => i !== w.id); }
    save(); alert('Roster saved! See the My Team page.' + (dropped.length ? '\nBench limit (' + S.slots.BN + ') exceeded, so these lowest-PPG players were not kept: ' + dropped.join(', ') : '')); };
}
function drAvail(mine) {
  const q = DRF.q.toLowerCase().trim();
  const rows = DR.avail.map(id => BYID[id]).filter(p => (DRF.pos === 'ALL' || p.pos === DRF.pos) && matches(p, q)).slice(0, 60);
  $('#drAvail').innerHTML = `<table><thead><tr><th>#</th><th>Player</th><th>Pos</th><th>Team</th><th class="num">Bye</th><th class="num">PPG</th><th class="num">VOR</th><th></th></tr></thead><tbody>${rows.map(p => `<tr><td>${DR.R[p.id].rank}</td><td><a href="#" data-pl="${p.id}" style="color:inherit">${esc(p.n)}</a></td><td>${posTag(p.pos)}</td><td>${p.team}</td><td class="num">${byeOf(p)}</td><td class="num">${f1(avgPpg(p))}</td><td class="num">${f1(DR.R[p.id].rawVor)}</td><td>${mine ? `<button class="btn sm pri" data-draft="${p.id}">Draft</button>` : ''}</td></tr>`).join('')}</tbody></table>`;
}
function drBoard(n) {
  let h = '<table><thead><tr><th>Rd</th>' + Array.from({ length: DR.T }, (_, i) => `<th>${i === DR.me ? '⭐ ' : ''}Team ${i + 1}</th>`).join('') + '</tr></thead><tbody>';
  for (let r = 0; r < DR.rounds; r++) {
    h += `<tr><td>${r + 1}</td>`;
    for (let t = 0; t < DR.T; t++) {
      const i = r * DR.T + (r % 2 ? DR.T - 1 - t : t), id = DR.picks[i], p = id && BYID[id];
      h += `<td class="${t === DR.me ? 'me' : ''} ${i === n ? 'cur' : ''}">${p ? `${posTag(p.pos)} ${esc(p.n)}` : i === n ? '<span class="acc">on the clock</span>' : ''}</td>`;
    }
    h += '</tr>';
  }
  $('#board').innerHTML = h + '</tbody></table>';
}
