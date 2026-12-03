// MATCHUP tab: compare My Team against a custom Opponent team.

let OPP = load('ff_opp', []).map(id => id === 'DEF_LA' ? 'DEF_LAR' : id);
let MU_WK = 0, MU_POS = 'ALL', MU_Q = ''; // 0 = Season Avg, 1..maxW = specific 2026 week
const saveOpp = () => localStorage.setItem('ff_opp', JSON.stringify(OPP));

function canAddOpp(id) {
  return lineup([...OPP, id]).bench.length <= S.slots.BN;
}

// Per-game career stat snippet for a player or team defense
function pSnippet(p) {
  const g = totGames(p) || 1;
  if (p.isDef) {
    return `${f1(csDef(p, 'sack') / g)} sk/g · ${f1((csDef(p, 'int') + csDef(p, 'fum')) / g)} to/g · ${csDef(p, 'td')} TD`;
  }
  const latestPpg = p.s[LATEST] ? f1(ppg(p, LATEST)) : '–';
  if (p.pos === 'QB') return `${g} GP · ${f1(cs(p, 'pyd') / g)} pass yd/g · ${f1(cs(p, 'ptd') / g)} TD/g · ${LATEST}: ${latestPpg}`;
  if (p.pos === 'RB') return `${g} GP · ${f1(cs(p, 'ryd') / g)} rush yd/g · ${f1(cs(p, 'rec') / g)} rec/g · ${LATEST}: ${latestPpg}`;
  if (p.pos === 'K') return `${g} GP · ${f1((cs(p, 'fg39') + cs(p, 'fg49') + cs(p, 'fg50')) / g)} FG/g · ${cs(p, 'fg50')} 50+`;
  return `${g} GP · ${f1(cs(p, 'rec') / g)} rec/g · ${f1(cs(p, 'recyd') / g)} yd/g · ${LATEST}: ${latestPpg}`;
}

// Aggregate starters' stats (per-game career avg when wk=0, or actual week totals when wk>0)
function teamProfile(lu, wk = 0) {
  const sum = fn => lu.slots.reduce((a, s) => a + (s.p ? fn(s.p) : 0), 0);
  if (wk > 0) {
    const wVal = (p, name) => {
      if (p.isDef) {
        const row = ((D.teamWeeks && D.teamWeeks[p.team]) || []).find(x => x[0] === wk);
        return row ? (row[2][DEFIDX[name]] || 0) : 0;
      }
      const row = (p.w || []).find(x => x[0] === wk);
      if (!row || p.pos === 'K') return 0;
      return row[3][OFFIDX[name]] || 0;
    };
    return {
      pyd: sum(p => wVal(p, 'PASS_YDS')),
      ptd: sum(p => wVal(p, 'PASS_TDS')),
      ryd: sum(p => wVal(p, 'RUSH_YDS')),
      rtd: sum(p => wVal(p, 'RUSH_TDS')),
      rec: sum(p => wVal(p, 'RECS')),
      recyd: sum(p => wVal(p, 'REC_YDS')),
      rectd: sum(p => wVal(p, 'REC_TDS')),
      defTo: sum(p => p.isDef ? wVal(p, 'DEF_INTS') + wVal(p, 'FUM_RECOVERY_OPP') : 0),
      defSk: sum(p => p.isDef ? wVal(p, 'DEF_SACKS') : 0),
      benchPpg: lu.bench.reduce((a, p) => a + starterWkActual(p, wk).pts, 0)
    };
  }
  const pg = (p, k) => { const g = totGames(p); return g && !p.isDef ? cs(p, k) / g : 0; };
  const dpg = (p, k) => { const g = totGames(p); return g && p.isDef ? csDef(p, k) / g : 0; };
  return {
    pyd: sum(p => pg(p, 'pyd')),
    ptd: sum(p => pg(p, 'ptd')),
    ryd: sum(p => pg(p, 'ryd')),
    rtd: sum(p => pg(p, 'rtd')),
    rec: sum(p => pg(p, 'rec')),
    recyd: sum(p => pg(p, 'recyd')),
    rectd: sum(p => pg(p, 'rectd')),
    defTo: sum(p => dpg(p, 'int') + dpg(p, 'fum')),
    defSk: sum(p => dpg(p, 'sack')),
    benchPpg: lu.bench.reduce((a, p) => a + avgPpg(p), 0)
  };
}

function playerStd(p) {
  if (!p) return 0;
  const wks = p.isDef ? ((D.teamWeeks && D.teamWeeks[p.team]) || []).map(w => wkPts(p, w[2], w[3], w[4])) : (p.w || []).map(w => wkPts(p, w[3], w[4]));
  const mu = avgPpg(p);
  if (wks.length < 3) return mu * 0.32;
  const mean = wks.reduce((a, b) => a + b, 0) / wks.length;
  const v = wks.reduce((a, b) => a + (b - mean) ** 2, 0) / wks.length;
  return Math.max(1.5, Math.sqrt(v));
}

function simMatchup(myList, oppList) {
  const N = 1000, myScores = [], oppScores = [];
  let myWins = 0;
  // Seeded PRNG so win% doesn't flicker on unrelated re-renders
  let seed = 1337;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return (seed + 0.5) / 4294967296; };
  const norm = () => Math.sqrt(-2 * Math.log(rnd())) * Math.cos(2 * Math.PI * rnd());
  for (let i = 0; i < N; i++) {
    let m = 0, o = 0;
    for (const x of myList) if (x.mean > 0) m += Math.max(0, x.mean + x.std * norm());
    for (const x of oppList) if (x.mean > 0) o += Math.max(0, x.mean + x.std * norm());
    myScores.push(m); oppScores.push(o);
    if (m > o) myWins++; else if (m === o) myWins += 0.5;
  }
  myScores.sort((a, b) => a - b); oppScores.sort((a, b) => a - b);
  return {
    winPct: Math.round((myWins / N) * 100),
    myFloor: myScores[Math.floor(N * 0.1)], myCeil: myScores[Math.floor(N * 0.9)],
    oppFloor: oppScores[Math.floor(N * 0.1)], oppCeil: oppScores[Math.floor(N * 0.9)]
  };
}

function rMatchup() {
  const allTW = Object.values(D.teamWeeks || {}).flat();
  const maxPlayedW = allTW.length ? Math.max(...allTW.map(w => w[0])) : 0;
  const maxSchedW = D.sched ? Math.max(18, ...Object.values(D.sched).flatMap(m => Object.keys(m).map(Number))) : 18;
  const maxW = IN_SEASON ? Math.max(maxPlayedW, maxSchedW) : 0;
  if (!IN_SEASON || MU_WK > maxW) MU_WK = 0;

  const isWk = IN_SEASON && MU_WK > 0;
  const isFutureWk = isWk && MU_WK > maxPlayedW;
  const isByeForWk = (p, w) => {
    if (D.sched && D.sched[p.team]) return !D.sched[p.team][String(w)];
    return w <= maxPlayedW ? isByeWk(p, w) : byeOf(p) === w;
  };
  const myIds = isWk ? ROSTER.filter(id => BYID[id] && !isByeForWk(BYID[id], MU_WK)) : ROSTER;
  const oppIds = isWk ? OPP.filter(id => BYID[id] && !isByeForWk(BYID[id], MU_WK)) : OPP;
  const my = lineup(myIds);
  const opp = lineup(oppIds);
  const R = rankings().map;

  const slotScore = (p) => {
    if (!p) return { val: 0, sub: '', proj: 0 };
    if (!isWk) return { val: avgPpg(p), sub: pSnippet(p), proj: avgPpg(p) };
    if (isFutureWk) {
      const oppTm = (D.sched && D.sched[p.team] && D.sched[p.team][String(MU_WK)]) || '';
      const pr = oppTm ? wkProjPts(p, MU_WK, oppTm) : 0;
      const mult = (D.oppMults && oppTm && D.oppMults[oppTm] && D.oppMults[oppTm][p.pos]) || 1.0;
      const pct = Math.round((mult - 1) * 100);
      const sub = oppTm ? `${p.team} vs ${oppTm}${pct ? ` (${pct > 0 ? '+' : ''}${pct}%)` : ''}` : 'BYE';
      return { val: pr, sub, proj: pr };
    }
    const st = starterWkActual(p, MU_WK);
    const pr = st.bye ? 0 : wkProjPts(p, MU_WK, st.oppTeam);
    return { val: st.pts, sub: `Proj ${f1(pr)} · ${st.opp}`, proj: pr };
  };

  let myTotal = 0, oppTotal = 0, myProjTot = 0, oppProjTot = 0;
  let myWins = 0, oppWins = 0, bestEdge = null, worstEdge = null;

  const rows = my.slots.map((ms, i) => {
    const os = opp.slots[i] || { slot: ms.slot, p: null };
    const mp = ms.p, op = os.p;
    const msData = slotScore(mp), osData = slotScore(op);
    myTotal += msData.val; oppTotal += osData.val;
    myProjTot += msData.proj; oppProjTot += osData.proj;
    const d = msData.val - osData.val;
    if (mp || op) {
      if (d > 0.05) myWins++; else if (d < -0.05) oppWins++;
      if (!bestEdge || d > bestEdge.d) bestEdge = { slot: ms.slot, d, mp, op };
      if (!worstEdge || d < worstEdge.d) worstEdge = { slot: ms.slot, d, mp, op };
    }
    const pCell = (p, data, isOpp, won) => {
      if (!p) return '<span class="mut">Empty</span>';
      const rk = R[p.id] ? `#${R[p.id].rank}` : '';
      const rm = isOpp ? ` <button class="btn sm" data-opprm="${p.id}" title="Remove">✕</button>` : '';
      return `<div style="text-align:left;${won ? 'border-left:3px solid var(--acc);padding-left:6px' : ''}">
        <div>${p.hs ? `<img class="hs" style="width:22px;height:22px;margin-right:5px" src="${esc(p.hs)}" onerror="this.style.display='none'">` : ''}<a href="#" data-pl="${p.id}" style="color:inherit"><b>${esc(p.n)}</b></a> <span class="mut">${p.team} · ${p.pos} · ${rk}</span>${rm}</div>
        <div class="mut" style="font-size:12px"><b style="color:var(--txt)">${f1(data.val)} ${isWk ? 'pts' : 'PPG'}</b> · ${data.sub}</div>
      </div>`;
    };
    const dTxt = (!mp && !op) ? '–' : `<span class="${d > 0 ? 'acc' : d < 0 ? 'bad' : 'mut'}"><b>${d >= 0 ? '+' : ''}${f1(d)}</b></span>`;
    return `<tr><td>${pCell(mp, msData, false, d > 0.05)}</td><td>${posTag(ms.slot)}</td><td>${pCell(op, osData, true, d < -0.05)}</td><td>${dTxt}</td></tr>`;
  }).join('');

  const diff = myTotal - oppTotal;
  const unit = isWk ? 'pts' : 'PPG';
  const verdict = !ROSTER.length && !OPP.length
    ? '<span class="mut">Add players to My Team and Opponent to compare.</span>'
    : Math.abs(diff) < 0.05
      ? '<span class="acc">Tied matchup</span>'
      : diff > 0
        ? `<span class="acc">You lead by +${f1(diff)} ${unit}</span>`
        : `<span class="bad">Opponent leads by +${f1(-diff)} ${unit}</span>`;

  const totBoth = myTotal + oppTotal;
  const myPct = totBoth > 0 ? Math.round((myTotal / totBoth) * 100) : 50;
  const myProf = teamProfile(my, isFutureWk ? 0 : MU_WK), oppProf = teamProfile(opp, isFutureWk ? 0 : MU_WK);
  const suf = (isWk && !isFutureWk) ? '' : ' / G';
  const compRows = [
    ['Passing Yds' + suf, myProf.pyd, oppProf.pyd],
    ['Passing TDs' + suf, myProf.ptd, oppProf.ptd],
    ['Rushing Yds' + suf, myProf.ryd, oppProf.ryd],
    ['Rushing TDs' + suf, myProf.rtd, oppProf.rtd],
    ['Receptions' + suf, myProf.rec, oppProf.rec],
    ['Receiving Yds' + suf, myProf.recyd, oppProf.recyd],
    ['Receiving TDs' + suf, myProf.rectd, oppProf.rectd],
    ['DEF Sacks' + suf, myProf.defSk, oppProf.defSk],
    ['DEF Takeaways' + suf, myProf.defTo, oppProf.defTo],
    [(isWk && !isFutureWk) ? 'Bench Total Pts' : 'Bench Total PPG', myProf.benchPpg, oppProf.benchPpg]
  ].map(([lab, a, b]) => {
    const d = a - b;
    return `<tr><td style="text-align:left">${lab}</td><td><b>${f1(a)}</b></td><td><b>${f1(b)}</b></td><td><span class="${d > 0.05 ? 'acc' : d < -0.05 ? 'bad' : 'mut'}">${d >= 0 ? '+' : ''}${f1(d)}</span></td></tr>`;
  }).join('');

  const sim = (!isWk || isFutureWk) && (ROSTER.length || OPP.length)
    ? simMatchup(my.slots.map(s => ({ mean: s.p ? slotScore(s.p).val : 0, std: playerStd(s.p) })), opp.slots.map(s => ({ mean: s.p ? slotScore(s.p).val : 0, std: playerStd(s.p) })))
    : null;
  const wkOpts = `<option value="0" ${MU_WK === 0 ? 'selected' : ''}>Overall (Season Avg)</option>` +
    Array.from({ length: maxW }, (_, i) => i + 1).map(w => `<option value="${w}" ${MU_WK === w ? 'selected' : ''}>${D.wkSeason || '2026'} Week ${w}${w > maxPlayedW ? ' (Proj)' : ''}</option>`).join('');

  const hasDraft = typeof DR !== 'undefined' && DR && DR.picks && DR.picks.length > 0;
  const draftOpts = hasDraft
    ? Array.from({ length: DR.T }, (_, t) => {
        const cnt = DR.picks.filter((_, i) => teamAt(i) === t).length;
        return t === DR.me || !cnt ? '' : `<option value="${t}">Draft Team ${t + 1} (${cnt})</option>`;
      }).join('')
    : '';

  app.innerHTML = `<h1>Matchup</h1>
  <div class="card">
    <div class="bar" style="justify-content:space-between;margin-bottom:8px">
      <div>
        <span class="stat"><b>${f1(myTotal)}</b>${isWk ? (isFutureWk ? `My Wk ${MU_WK} Proj` : `My Wk ${MU_WK} Pts (Proj ${f1(myProjTot)})`) : 'My Starters PPG'}</span>
        <span class="stat"><b>${f1(oppTotal)}</b>${isWk ? (isFutureWk ? `Opp Wk ${MU_WK} Proj` : `Opp Wk ${MU_WK} Pts (Proj ${f1(oppProjTot)})`) : 'Opponent Starters PPG'}</span>
        <span class="stat"><b>${myWins} – ${oppWins}</b>Slots Won</span>
        ${sim ? `<span class="stat"><b class="${sim.winPct >= 50 ? 'acc' : 'bad'}">${sim.winPct}%</b>Win Prob</span>` : ''}
        <span class="stat"><b>${verdict}</b>${isWk ? (isFutureWk ? `Week ${MU_WK} Projection` : `Week ${MU_WK} Result`) : 'Projection'}</span>
      </div>
      <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
        ${draftOpts ? `<span style="display:flex;gap:4px;align-items:center"><select id="muDraftTm">${draftOpts}</select><button class="btn sm" id="muLoadDraft">Load draft team</button></span>` : ''}
        ${IN_SEASON ? `<label class="mut">Week <select id="muWk">${wkOpts}</select></label>` : ''}
        <button class="btn sm" id="clearOpp">Clear opponent</button>
      </div>
    </div>
    <div style="height:8px;border-radius:99px;background:var(--bad);overflow:hidden;margin-bottom:6px"><div style="height:100%;width:${sim ? sim.winPct : myPct}%;background:var(--acc)"></div></div>
    <div class="mut" style="font-size:12px;display:flex;justify-content:space-between;flex-wrap:wrap;gap:8px">
      <span>${sim ? `Floor / Ceiling — You: <b>${f1(sim.myFloor)}–${f1(sim.myCeil)}</b> · Opp: <b>${f1(sim.oppFloor)}–${f1(sim.oppCeil)}</b>` : `My share: ${myPct}% vs Opponent: ${100 - myPct}%`}</span>
      <span>${bestEdge && bestEdge.d > 0 ? `Best edge: <b class="acc">${bestEdge.slot} (+${f1(bestEdge.d)} ${unit})</b>` : ''}${bestEdge && bestEdge.d > 0 && worstEdge && worstEdge.d < 0 ? ' · ' : ''}${worstEdge && worstEdge.d < 0 ? `Biggest gap: <b class="bad">${worstEdge.slot} (${f1(worstEdge.d)} ${unit})</b>` : ''}</span>
    </div>
  </div>

  <div class="card"><h2>Player vs. Player Comparison <span class="mut">— ${isWk ? `${D.wkSeason || '2026'} Week ${MU_WK} · ` : ''}${presetName()}</span></h2>
    <div class="tw"><table><thead><tr><th>My Team</th><th>Slot</th><th>Opponent</th><th>Edge</th></tr></thead><tbody>${rows}</tbody></table></div>
  </div>

  <div class="grid g2">
    <div>
      <div class="card"><h2>Team Stat Breakdown <span class="mut">(${(isWk && !isFutureWk) ? `Week ${MU_WK} totals` : 'starters per-game pace'})</span></h2>
        <table><thead><tr><th>Category</th><th>My Team</th><th>Opponent</th><th>Diff</th></tr></thead><tbody>${compRows}</tbody></table>
      </div>
      <div class="card" style="margin-bottom:0"><h2>Opponent Bench (${opp.bench.length}/${S.slots.BN})</h2>
        ${opp.bench.map(p => `<div class="slot">${posTag('BN')}<span class="nm"><a href="#" data-pl="${p.id}" style="color:inherit">${esc(p.n)}</a> <span class="mut">${p.team} · ${p.pos}</span></span><b>${f1((isWk && !isFutureWk) ? starterWkActual(p, MU_WK).pts : avgPpg(p))} ${unit}</b><button class="btn sm" data-opprm="${p.id}">Drop</button></div>`).join('') || '<p class="mut">Empty</p>'}
      </div>
    </div>
    <div class="card" style="display:flex;flex-direction:column;height:100%;margin-bottom:0"><h2>Add player to Opponent</h2>
      <div class="bar"><input id="oppQ" placeholder="Search player or defense..." value="${esc(MU_Q)}" style="flex:1;min-width:140px">${['ALL', 'QB', 'RB', 'WR', 'TE', 'K', 'DEF'].map(x => `<button class="btn sm ${MU_POS === x ? 'on' : ''}" data-mupos="${x}">${x}</button>`).join('')}</div>
      <div class="tw" id="oppRes" style="flex:1 1 0;min-height:360px;max-height:none"></div>
    </div>
  </div>`;

  const upd = () => {
    const q = $('#oppQ').value.toLowerCase().trim();
    const res = ITEMS.filter(p => !OPP.includes(p.id) && !ROSTER.includes(p.id) && (MU_POS === 'ALL' || p.pos === MU_POS) && matches(p, q)).sort((a, b) => R[a.id].rank - R[b.id].rank);
    $('#oppRes').innerHTML = `<table>${res.map(p => `<tr><td>${posTag(p.pos)}</td><td><a href="#" data-pl="${p.id}" style="color:inherit">${esc(p.n)}</a></td><td>${p.team}</td><td class="num">${f1(avgPpg(p))} PPG</td><td><button class="btn sm pri" data-oppadd="${p.id}">Add</button></td></tr>`).join('')}</table>`;
  };
  $('#oppQ').oninput = e => { MU_Q = e.target.value; upd(); }; upd();
  document.querySelectorAll('[data-mupos]').forEach(b => b.onclick = () => { MU_POS = b.dataset.mupos; rMatchup(); });
  const wkSel = $('#muWk'); if (wkSel) wkSel.onchange = e => { MU_WK = +e.target.value; rMatchup(); };
  const ldBtn = $('#muLoadDraft'); if (ldBtn) ldBtn.onclick = () => {
    const t = +$('#muDraftTm').value;
    OPP = DR.picks.filter((id, i) => teamAt(i) === t && BYID[id]);
    for (let lu = lineup(OPP); lu.bench.length > S.slots.BN; lu = lineup(OPP)) {
      const w = lu.bench[lu.bench.length - 1];
      OPP = OPP.filter(i => i !== w.id);
    }
    saveOpp(); rMatchup();
  };
  $('#clearOpp').onclick = () => { if (confirm('Clear opponent team?')) { OPP = []; saveOpp(); render(); } };
  app.onclick = e => {
    const a = e.target.closest('[data-oppadd]'), r = e.target.closest('[data-opprm]');
    if (a) {
      const id = a.dataset.oppadd;
      if (!OPP.includes(id)) {
        if (!canAddOpp(id)) return alert('Opponent roster full: bench is limited to ' + S.slots.BN + ' players.');
        OPP.push(id); saveOpp(); rMatchup();
      }
    } else if (r) {
      OPP = OPP.filter(x => x !== r.dataset.opprm); saveOpp(); rMatchup();
    }
  };
}
