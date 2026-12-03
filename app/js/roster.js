// MY TEAM tab.

let ROS_POS = 'ALL', ROS_Q = '';

/* Roster */
function rRoster() {
  const lu = lineup(), R = rankings().map;
  const muBadge = p => {
    const m = nextMatchup(p);
    if (!m) return '';
    if (m.opp === 'BYE') return ` · <span style="color:var(--warn)">Wk ${m.wk} BYE</span>`;
    const pct = Math.round((m.mult - 1) * 100);
    const cls = pct >= 4 ? 'acc' : pct <= -4 ? 'bad' : 'mut';
    return ` · <span class="${cls}">Wk ${m.wk} vs ${m.opp}${pct ? ` (${pct > 0 ? '+' : ''}${pct}%)` : ''}</span>`;
  };
  const row = (slot, p) => `<div class="slot ${p ? '' : 'empty'}">${posTag(slot)}<span class="nm">${p ? `<a href="#" data-pl="${p.id}" style="color:inherit">${esc(p.n)}</a> <span class="mut">${p.team} · ${p.pos} · ${games(p)} GP</span>${muBadge(p)}` : 'Empty'}</span>${p ? `<b>${f1(avgPpg(p))} PPG</b><button class="btn sm" data-rm="${p.id}">Drop</button>` : ''}</div>`;
  const total = ROSTER.length, cap = Object.values(S.slots).reduce((a, b) => a + b, 0);

  // Waiver wire: top unrostered players who upgrade a starter slot (or top available overall)
  const minStarter = {};
  lu.slots.forEach(s => {
    if (s.slot === 'FLEX') return;
    const v = s.p ? avgPpg(s.p) : 0;
    if (minStarter[s.slot] === undefined || v < minStarter[s.slot]) minStarter[s.slot] = v;
  });
  const waivers = ITEMS
    .filter(p => !ROSTER.includes(p.id) && (minStarter[p.pos] !== undefined ? avgPpg(p) > minStarter[p.pos] : true))
    .sort((a, b) => R[a.id].rank - R[b.id].rank)
    .slice(0, 8);

  app.innerHTML = `<h1>My Team</h1><div class="grid g2"><div>
    <div class="card"><h2 style="display:flex;justify-content:space-between;align-items:center"><span>Starters <span class="mut">— ${f1(lu.total)} PPG (sum of ${IN_SEASON ? D.wkSeason : 'career'} PPG), ${presetName()}</span></span><button class="btn sm" id="clearR">Clear team</button></h2>${lu.slots.map(x => row(x.slot, x.p)).join('')}</div>
    <div class="card"><h2>Bench (${lu.bench.length}/${S.slots.BN})</h2>${lu.bench.map(p => row('BN', p)).join('') || '<p class="mut">Empty</p>'}
    <p class="mut">${total}/${cap} roster spots used.</p></div>
    <div class="card" style="margin-bottom:0"><h2>Waiver Wire Targets <span class="mut">— upgrades over current starters</span></h2>
      ${waivers.length ? `<table>${waivers.map(p => `<tr><td>${posTag(p.pos)}</td><td><a href="#" data-pl="${p.id}" style="color:inherit">${esc(p.n)}</a></td><td>${p.team}</td><td class="num">${f1(avgPpg(p))} PPG</td><td class="num">${R[p.id].startPct}% start</td><td><button class="btn sm pri" data-add="${p.id}">+ Add</button></td></tr>`).join('')}</table>` : '<p class="mut">No higher-PPG free agents available.</p>'}
    </div></div>
    <div class="card" style="display:flex;flex-direction:column;height:100%;margin-bottom:0"><h2>Add a player</h2><div class="bar"><input id="addQ" placeholder="Search player or defense..." value="${esc(ROS_Q)}" style="flex:1;min-width:140px">${['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF'].map(x => `<button class="btn sm ${ROS_POS === x ? 'on' : ''}" data-rpos="${x}">${x}</button>`).join('')}</div><div class="tw" id="addRes" style="flex:1 1 0;min-height:360px;max-height:none"></div></div></div>`;
  const upd = () => {
    const q = $('#addQ').value.toLowerCase().trim();
    const res = ITEMS.filter(p => !ROSTER.includes(p.id) && (ROS_POS === 'ALL' || p.pos === ROS_POS) && matches(p, q)).sort((a, b) => R[a.id].rank - R[b.id].rank);
    $('#addRes').innerHTML = `<table>${res.map(p => `<tr><td>${posTag(p.pos)}</td><td><a href="#" data-pl="${p.id}" style="color:inherit">${esc(p.n)}</a></td><td>${p.team}</td><td class="num">${f1(avgPpg(p))} PPG</td><td><button class="btn sm pri" data-add="${p.id}">Add</button></td></tr>`).join('')}</table>`;
  };
  $('#addQ').oninput = e => { ROS_Q = e.target.value; upd(); }; upd();
  document.querySelectorAll('[data-rpos]').forEach(b => b.onclick = () => { ROS_POS = b.dataset.rpos; rRoster(); });
  $('#clearR').onclick = () => { if (confirm('Clear your whole roster?')) { ROSTER = []; save(); render(); } };
}
