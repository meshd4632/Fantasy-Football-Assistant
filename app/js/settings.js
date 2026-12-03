// LEAGUE SETTINGS tab.

/* Settings */
function rSettings() {
  const num = (grp, k, lab) => `<label>${lab}<input type="number" step="any" data-${grp}="${k}" value="${grp === 'sc' ? S.sc[k] : S[grp][k]}"></label>`;
  const grp = (title, ks, note) => `<div class="card"><h2>${title}</h2><div class="frm">${ks.map(k => num('sc', k, LABELS[k])).join('')}</div>${note ? `<p class="mut">${note}</p>` : ''}</div>`;
  app.innerHTML = `<h1>League Settings</h1>
  <div class="card"><h2>Scoring Format</h2><div class="presets">${Object.entries(PRESETS).map(([k, p]) => `<button class="btn ${S.preset === k ? 'on' : ''}" data-preset="${k}">${p.name}</button>`).join('')}<button class="btn ${S.preset === 'custom' ? 'on' : ''}" data-preset="custom">Custom</button></div>
  <p class="mut">PPR = 1 pt per reception · Half PPR = 0.5 · Standard = 0. Editing any value below switches to Custom. Bonuses that need game-by-game data (300-yd / 100-yd games), points/yards allowed tiers and return scoring aren't in the CSV files, so they aren't available.</p></div>
  <div class="grid g2">
  ${grp('Passing', ['pyd', 'ptd', 'int', 'pcomp', 'pinc', 'patt', 'pfd', 'p40', 'sackt'])}
  ${grp('Rushing', ['ryd', 'rtd', 'ratt', 'rfd', 'r40'])}
  ${grp('Receiving', ['rec', 'recyd', 'rectd', 'tgt', 'recfd', 'rec40'])}
  ${grp('Misc (all offensive players)', ['fl', 'fum', 'two', 'sttd'])}
  ${grp('Kicking', ['fg19', 'fg29', 'fg39', 'fg49', 'fg59', 'fg60', 'm19', 'm29', 'm39', 'm49', 'm59', 'm60', 'pat', 'patmiss'])}
  ${grp('Team Defense', ['dsack', 'dint', 'dfr', 'dtd', 'saf', 'blk', 'dff', 'dsolo', 'dast', 'dtfl', 'dqbh', 'dpd', 'dpa0', 'dpa6', 'dpa13', 'dpa17', 'dpa27', 'dpa34', 'dpa45', 'dpa46', 'dya99', 'dya199', 'dya299', 'dya349', 'dya399', 'dya449', 'dya499', 'dya500'])}
  <div class="card"><h2>League & Roster</h2><div class="frm"><label>Teams<input type="number" data-lg="teams" value="${S.teams}"></label><label>Your draft slot<input type="number" data-lg="pick" value="${S.pick}"></label>
  ${Object.keys(S.slots).map(k => num('slots', k, SLOT_LABELS[k])).join('')}</div></div></div>
  <button class="btn" id="reset">Reset to defaults</button>`;
}
function onSetting(e) {
  const t = e.target; if (t.tagName !== 'INPUT') return;
  const v = parseFloat(t.value); if (isNaN(v)) return;
  if (t.dataset.sc) { S.sc[t.dataset.sc] = v; S.preset = detectPreset(); }
  else if (t.dataset.slots) S.slots[t.dataset.slots] = Math.max(0, Math.round(v));
  else if (t.dataset.lg === 'teams') { S.teams = Math.max(2, Math.min(20, Math.round(v))); S.pick = Math.min(S.pick, S.teams); DR = null; }
  else if (t.dataset.lg === 'pick') { S.pick = Math.max(1, Math.min(S.teams, Math.round(v))); DR = null; }
  else return;
  save(); drawTabs();
  document.querySelectorAll('[data-preset]').forEach(b => b.classList.toggle('on', b.dataset.preset === S.preset));
}
