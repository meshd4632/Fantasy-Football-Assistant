// PROJ VS ACTUAL tab: compares My Team's projected 2026 weekly points vs actual points earned.

let TRK_WK = null;

function starterWkActual(p, w) {
  if (p.isDef) {
    const row = ((D.teamWeeks && D.teamWeeks[p.team]) || []).find(x => x[0] === w);
    return { played: Boolean(row), bye: !row, oppTeam: row ? row[1] : '', opp: row ? row[1] : 'BYE', pts: row ? wkPts(p, row[2], row[3], row[4]) : 0 };
  }
  const teamPlayed = ((D.teamWeeks && D.teamWeeks[p.team]) || []).find(x => x[0] === w);
  const row = (p.w || []).find(x => x[0] === w);
  if (row) return { played: true, bye: false, oppTeam: row[2], opp: `${row[1]} vs ${row[2]}`, pts: wkPts(p, row[3], row[4]) };
  const oppTm = teamPlayed ? teamPlayed[1] : '';
  return { played: false, bye: !teamPlayed, oppTeam: oppTm, opp: teamPlayed ? `${p.team} vs ${oppTm} (DNP)` : 'BYE', pts: 0 };
}

function isByeWk(p, w) {
  return !((D.teamWeeks && D.teamWeeks[p.team]) || []).some(x => x[0] === w);
}

// Dynamic weekly projection: blends pre-season model with prior-week 2026 form, scaled by opponent matchup multiplier
function wkProjPts(p, w, oppTeam) {
  const pre = outSeasonPpg(p);
  const prior = p.isDef
    ? ((D.teamWeeks && D.teamWeeks[p.team]) || []).filter(x => x[0] < w).map(x => wkPts(p, x[2], x[3], x[4]))
    : (p.w || []).filter(x => x[0] < w).map(x => wkPts(p, x[3], x[4]));
  let base = pre;
  if (prior.length) {
    const priorAvg = prior.reduce((a, b) => a + b, 0) / prior.length;
    const alpha = Math.min(0.55, prior.length * 0.08);
    base = pre > 0 ? pre * (1 - alpha) + priorAvg * alpha : priorAvg;
  }
  const mult = (D.oppMults && oppTeam && D.oppMults[oppTeam] && D.oppMults[oppTeam][p.pos]) || 1.0;
  return base * mult;
}

function rTracker() {
  const wkYear = D.wkSeason || '2026';
  const allTW = Object.values(D.teamWeeks || {}).flat();
  const maxW = allTW.length ? Math.max(...allTW.map(w => w[0])) : 0;

  if (!ROSTER.length) {
    app.innerHTML = `<h1>Projected vs. Actual (${wkYear})</h1>
      <div class="card"><p class="mut">Your roster is empty. Add players in <b>My Team</b> or run a <b>Mock Draft</b> to compare projected vs. actual weekly points.</p></div>`;
    return;
  }
  if (!maxW) {
    app.innerHTML = `<h1>Projected vs. Actual (${wkYear})</h1>
      <div class="card"><p class="mut">No ${wkYear} weekly stats available yet.</p></div>`;
    return;
  }

  if (!TRK_WK || TRK_WK > maxW) TRK_WK = maxW;
  const baseStarters = new Set(lineup(ROSTER).slots.map(s => s.p && s.p.id).filter(Boolean));

  const weeks = [];
  for (let w = 1; w <= maxW; w++) {
    // Sub in bench players automatically when a normal starter is on a bye week
    const activeIds = ROSTER.filter(id => BYID[id] && !isByeWk(BYID[id], w));
    const wkLu = lineup(activeIds);
    const byes = ROSTER.map(id => BYID[id]).filter(p => p && isByeWk(p, w));
    let projSum = 0, actSum = 0;
    const detail = wkLu.slots.map(s => {
      if (!s.p) return { slot: s.slot, p: null, proj: 0, act: 0, opp: 'All on BYE', mult: 1, sub: false };
      const st = starterWkActual(s.p, w);
      const pr = st.bye ? 0 : wkProjPts(s.p, w, st.oppTeam);
      const mult = (D.oppMults && st.oppTeam && D.oppMults[st.oppTeam] && D.oppMults[st.oppTeam][s.p.pos]) || 1.0;
      projSum += pr;
      actSum += st.pts;
      return { slot: s.slot, p: s.p, proj: pr, act: st.pts, opp: st.opp, mult, sub: !baseStarters.has(s.p.id) };
    });
    weeks.push({ w, proj: projSum, act: actSum, diff: actSum - projSum, detail, byes });
  }

  const totProj = weeks.reduce((a, x) => a + x.proj, 0);
  const totAct = weeks.reduce((a, x) => a + x.act, 0);
  const totDiff = totAct - totProj;
  const beat = weeks.filter(x => x.diff >= 0).length;
  const best = weeks.reduce((a, b) => b.act > a.act ? b : a, weeks[0]);

  const W = 920, H = 260, m = { l: 44, r: 16, t: 16, b: 30 };
  const ymax = Math.ceil(Math.max(20, ...weeks.map(x => Math.max(x.proj, x.act))) / 20) * 20;
  const gw = (W - m.l - m.r) / maxW, bw = Math.max(6, Math.min(18, gw * 0.34));
  const Y = v => H - m.b - (H - m.t - m.b) * v / ymax;
  let svg = `<svg viewBox="0 0 ${W} ${H}" style="width:100%;height:auto;background:var(--card2);border-radius:10px">`;
  for (let v = 0; v <= ymax; v += Math.max(20, Math.round(ymax / 5 / 10) * 10)) {
    svg += `<line x1="${m.l}" x2="${W - m.r}" y1="${Y(v)}" y2="${Y(v)}" stroke="#555555"/><text x="${m.l - 6}" y="${Y(v) + 4}" fill="#888888" font-size="11" text-anchor="end">${v}</text>`;
  }
  weeks.forEach((x, i) => {
    const cx = m.l + gw * (i + 0.5);
    const py = Y(x.proj), ay = Y(x.act);
    svg += `<rect x="${cx - bw - 1}" y="${py}" width="${bw}" height="${H - m.b - py}" fill="#888888" rx="2"><title>Wk ${x.w} Projected: ${f1(x.proj)}</title></rect>`;
    svg += `<rect x="${cx + 1}" y="${ay}" width="${bw}" height="${H - m.b - ay}" fill="${x.diff >= 0 ? 'var(--acc)' : 'var(--bad)'}" rx="2"><title>Wk ${x.w} Actual: ${f1(x.act)}</title></rect>`;
    svg += `<text x="${cx}" y="${H - 10}" fill="#888888" font-size="11" text-anchor="middle">W${x.w}</text>`;
  });
  svg += `</svg>`;

  const sel = weeks[TRK_WK - 1];
  app.innerHTML = `<h1>Projected vs. Actual (${wkYear})</h1>
  <div class="card">
    <div class="bar" style="justify-content:space-between">
      <div>
        <span class="stat"><b>${f1(totProj)}</b>Total Projected</span>
        <span class="stat"><b>${f1(totAct)}</b>Total Actual</span>
        <span class="stat"><b class="${totDiff >= 0 ? 'acc' : 'bad'}">${totDiff >= 0 ? '+' : ''}${f1(totDiff)}</b>Net Diff</span>
        <span class="stat"><b>${beat}/${maxW}</b>Weeks Beat Proj</span>
        <span class="stat"><b>Wk ${best.w} (${f1(best.act)})</b>Best Week</span>
      </div>
      <span class="mut">${presetName()} · Opponent-adjusted + prior-week form + bye fill-ins</span>
    </div>
    ${svg}
    <p class="mut" style="margin:6px 0 0;font-size:12px">Gray = Projected · Green/Red = Actual (beat/missed projection). Click any week row below to inspect starters.</p>
  </div>

  <div class="grid g2">
    <div class="card"><h2>Weekly Summary (${wkYear})</h2>
      <div class="tw"><table><thead><tr><th>Week</th><th class="num">Projected</th><th class="num">Actual</th><th class="num">Diff</th><th class="num">Byes</th></tr></thead><tbody>
        ${weeks.map(x => `<tr class="clk" data-twk="${x.w}" style="${x.w === TRK_WK ? 'outline:2px solid var(--acc);outline-offset:-2px' : ''}"><td>Wk ${x.w}</td><td class="num">${f1(x.proj)}</td><td class="num"><b>${f1(x.act)}</b></td><td class="num"><span class="${x.diff >= 0 ? 'acc' : 'bad'}">${x.diff >= 0 ? '+' : ''}${f1(x.diff)}</span></td><td class="num">${x.byes.length || '–'}</td></tr>`).join('')}
        <tr style="font-weight:700;background:var(--card2)"><td>Total</td><td class="num">${f1(totProj)}</td><td class="num">${f1(totAct)}</td><td class="num"><span class="${totDiff >= 0 ? 'acc' : 'bad'}">${totDiff >= 0 ? '+' : ''}${f1(totDiff)}</span></td><td></td></tr>
      </tbody></table></div>
    </div>
    <div class="card"><h2>Week ${sel.w} Starter Breakdown</h2>
      ${sel.byes.length ? `<p class="mut" style="margin:0 0 8px">On Bye: ${sel.byes.map(p => `${esc(p.n)} (${p.pos})`).join(', ')}</p>` : ''}
      <div class="tw"><table><thead><tr><th>Slot</th><th>Player</th><th>Matchup</th><th class="num">Proj</th><th class="num">Actual</th><th class="num">Diff</th></tr></thead><tbody>
        ${sel.detail.map(d => {
          const df = d.act - d.proj;
          const mTxt = d.mult !== 1 ? ` <span class="mut">(${d.mult > 1 ? '+' : ''}${Math.round((d.mult - 1) * 100)}%)</span>` : '';
          return `<tr><td>${posTag(d.slot)}</td><td>${d.p ? `<a href="#" data-pl="${d.p.id}" style="color:inherit">${esc(d.p.n)}</a>${d.sub ? ' <span class="acc" title="Filled in from bench for a bye">(Sub)</span>' : ''}` : '<span class="mut">Empty</span>'}</td><td class="mut">${d.opp}${mTxt}</td><td class="num">${f1(d.proj)}</td><td class="num"><b>${f1(d.act)}</b></td><td class="num"><span class="${df >= 0 ? 'acc' : 'bad'}">${df >= 0 ? '+' : ''}${f1(df)}</span></td></tr>`;
        }).join('')}
        <tr style="font-weight:700;background:var(--card2)"><td>Total</td><td></td><td></td><td class="num">${f1(sel.proj)}</td><td class="num">${f1(sel.act)}</td><td class="num"><span class="${sel.diff >= 0 ? 'acc' : 'bad'}">${sel.diff >= 0 ? '+' : ''}${f1(sel.diff)}</span></td></tr>
      </tbody></table></div>
    </div>
  </div>`;

  document.querySelectorAll('[data-twk]').forEach(tr => tr.onclick = () => { TRK_WK = +tr.dataset.twk; rTracker(); });
}
