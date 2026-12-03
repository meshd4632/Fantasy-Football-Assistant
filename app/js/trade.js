// TRADE ANALYZER tab: evaluate trades using VOR, Starters PPG impact, and Durability %.

let TR_GIVE = [];
let TR_GET = [];
let TR_Q = '', TR_POS = 'ALL';

function rTrade() {
  const R = rankings().map;
  TR_GIVE = TR_GIVE.filter(id => ROSTER.includes(id));
  TR_GET = TR_GET.filter(id => !ROSTER.includes(id) && BYID[id]);

  const sumVor = ids => ids.reduce((s, id) => s + (R[id] ? R[id].vor : 0), 0);
  const sumPpg = ids => ids.reduce((s, id) => s + (BYID[id] ? avgPpg(BYID[id]) : 0), 0);
  const giveVor = sumVor(TR_GIVE), getVor = sumVor(TR_GET), vorDiff = getVor - giveVor;
  const givePpg = sumPpg(TR_GIVE), getPpg = sumPpg(TR_GET);

  const curLu = lineup(ROSTER);
  const afterIds = ROSTER.filter(id => !TR_GIVE.includes(id)).concat(TR_GET);
  const afterLu = lineup(afterIds);
  const starterDiff = afterLu.total - curLu.total;

  const verdict = (!TR_GIVE.length && !TR_GET.length)
    ? '<span class="mut">Select players to give and receive.</span>'
    : vorDiff > 5
      ? `<span class="acc">Favorable (+${f1(vorDiff)} VOR)</span>`
      : vorDiff < -5
        ? `<span class="bad">Unfavorable (${f1(vorDiff)} VOR)</span>`
        : `<span style="color:var(--warn)">Even (${vorDiff >= 0 ? '+' : ''}${f1(vorDiff)} VOR)</span>`;

  const myPlayers = ROSTER.map(id => BYID[id]).filter(Boolean).sort((a, b) => R[a.id].rank - R[b.id].rank);
  const itemRow = (id, side) => {
    const p = BYID[id]; if (!p) return '';
    const sg = IN_SEASON ? sosGrade(p, 15, 17) : 0;
    const sosTxt = IN_SEASON ? ` · W15-17 <span class="${sg >= 3 ? 'acc' : sg <= -3 ? 'bad' : ''}">${sg > 0 ? '+' : ''}${sg}%</span>` : '';
    return `<div class="slot">${posTag(p.pos)}<span class="nm"><a href="#" data-pl="${id}" style="color:inherit">${esc(p.n)}</a> <span class="mut">${p.team} · #${R[id].rank}${sosTxt}</span></span><b>${f1(avgPpg(p))} PPG</b><button class="btn sm" data-trrm="${side}:${id}">✕</button></div>`;
  };

  app.innerHTML = `<h1>Trade Analyzer</h1>
  <div class="card bar" style="justify-content:space-between">
    <div>
      <span class="stat"><b>${f1(giveVor)}</b>Give VOR (${f1(givePpg)} PPG)</span>
      <span class="stat"><b>${f1(getVor)}</b>Receive VOR (${f1(getPpg)} PPG)</span>
      <span class="stat"><b class="${starterDiff >= 0 ? 'acc' : 'bad'}">${starterDiff >= 0 ? '+' : ''}${f1(starterDiff)}</b>Starters PPG Impact</span>
      <span class="stat"><b>${verdict}</b>Trade Verdict</span>
    </div>
    <button class="btn sm" id="trClear">Clear trade</button>
  </div>

  <div class="grid g2">
    <div>
      <div class="card"><h2>You Give (${TR_GIVE.length})</h2>
        ${TR_GIVE.map(id => itemRow(id, 'give')).join('') || '<p class="mut">Click "+ Give" on your players below.</p>'}
      </div>
      <div class="card" style="margin-bottom:0"><h2>My Team</h2>
        <div class="tw" style="max-height:360px">${myPlayers.length ? `<table>${myPlayers.filter(p => !TR_GIVE.includes(p.id)).map(p => `<tr><td>${posTag(p.pos)}</td><td><a href="#" data-pl="${p.id}" style="color:inherit">${esc(p.n)}</a></td><td>${p.team}</td><td class="num">${f1(avgPpg(p))} PPG</td><td class="num">${f1(R[p.id].vor)}</td><td><button class="btn sm" data-trgive="${p.id}">+ Give</button></td></tr>`).join('')}</table>` : '<p class="mut" style="padding:10px">Your roster is empty.</p>'}</div>
      </div>
    </div>
    <div>
      <div class="card"><h2>You Receive (${TR_GET.length})</h2>
        ${TR_GET.map(id => itemRow(id, 'get')).join('') || '<p class="mut">Search and add players below.</p>'}
      </div>
      <div class="card" style="margin-bottom:0"><h2>Available Players</h2>
        <div class="bar"><input id="trQ" placeholder="Search player or defense..." value="${esc(TR_Q)}" style="flex:1;min-width:140px">${['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF'].map(x => `<button class="btn sm ${TR_POS === x ? 'on' : ''}" data-trpos="${x}">${x}</button>`).join('')}</div>
        <div class="tw" id="trRes" style="max-height:320px"></div>
      </div>
    </div>
  </div>`;

  const upd = () => {
    const q = $('#trQ').value.toLowerCase().trim();
    const res = ITEMS.filter(p => !ROSTER.includes(p.id) && !TR_GET.includes(p.id) && (TR_POS === 'ALL' || p.pos === TR_POS) && matches(p, q)).sort((a, b) => R[a.id].rank - R[b.id].rank).slice(0, 80);
    $('#trRes').innerHTML = `<table>${res.map(p => { const sg = IN_SEASON ? sosGrade(p, 15, 17) : 0; return `<tr><td>${posTag(p.pos)}</td><td><a href="#" data-pl="${p.id}" style="color:inherit">${esc(p.n)}</a></td><td>${p.team}</td><td class="num">${f1(avgPpg(p))} PPG</td><td class="num">${f1(R[p.id].vor)}</td>${IN_SEASON ? `<td class="num"><span class="${sg >= 3 ? 'acc' : sg <= -3 ? 'bad' : 'mut'}">${sg > 0 ? '+' : ''}${sg}%</span></td>` : ''}<td><button class="btn sm pri" data-trget="${p.id}">+ Receive</button></td></tr>`; }).join('')}</table>`;
  };
  $('#trQ').oninput = e => { TR_Q = e.target.value; upd(); };
  document.querySelectorAll('[data-trpos]').forEach(b => b.onclick = () => { TR_POS = b.dataset.trpos; rTrade(); });
  upd();
  $('#trClear').onclick = () => { TR_GIVE = []; TR_GET = []; rTrade(); };
  app.onclick = e => {
    const gv = e.target.closest('[data-trgive]'), gt = e.target.closest('[data-trget]'), rm = e.target.closest('[data-trrm]');
    if (gv) { TR_GIVE.push(gv.dataset.trgive); rTrade(); }
    else if (gt) { TR_GET.push(gt.dataset.trget); rTrade(); }
    else if (rm) {
      const [side, id] = rm.dataset.trrm.split(':');
      if (side === 'give') TR_GIVE = TR_GIVE.filter(x => x !== id);
      else TR_GET = TR_GET.filter(x => x !== id);
      rTrade();
    }
  };
}
