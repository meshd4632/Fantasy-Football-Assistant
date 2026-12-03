"""Out-of-season predictive model helpers (position-specific multipliers + durability %)."""
import os
import pandas as pd

def _clamp(v, lo, hi):
    return max(lo, min(hi, v))

def _safe(v, default=0.0):
    v = pd.to_numeric(v, errors='coerce')
    return default if pd.isna(v) else float(v)

def compute_model(csv_dir, players, teams_df, bios, latest, cur_year):
    """
    Computes per-player:
      - dur: Durability % (0-100) from player_injuries.csv + games played (None for rookies)
      - om:  Position-specific out-of-season Talent PPG multiplier (around 1.0)
      - ob:  Compact breakdown list [team_mult, age_mult, eff_mult, td_mult]
    And per-team defense (def_mults[team]):
      - om:  Defense stability multiplier (pass-rush stickiness + turnover regression)
    """
    S = pd.read_csv(os.path.join(csv_dir, 'player_season_stats.csv'))
    S = S[S['season'] >= latest - 4].copy()

    # 1. Starter Availability % per team-week from player_weekly_stats.csv (last 2 seasons)
    pw_path = os.path.join(csv_dir, 'player_weekly_stats.csv')
    team_health = {}
    if os.path.exists(pw_path):
        pw = pd.read_csv(pw_path, usecols=['player_id', 'season', 'week', 'team', 'position', 'fantasy_points'], low_memory=False)
        pw = pw[(pw['season'] >= latest - 1) & pw['position'].isin(['QB', 'RB', 'WR', 'TE'])]
        # Identify top 5 starters per team-season by total fantasy points
        totals = pw.groupby(['season', 'team', 'player_id'])['fantasy_points'].sum().reset_index()
        starters = totals.sort_values('fantasy_points', ascending=False).groupby(['season', 'team']).head(5)
        starter_keys = set(zip(starters['season'], starters['team'], starters['player_id']))
        pw['is_st'] = [((r.season, r.team, r.player_id) in starter_keys) for r in pw.itertuples()]
        st_wk = pw[pw['is_st']].groupby(['season', 'team', 'week'])['player_id'].nunique()
        team_health = (st_wk / 5.0).groupby(level=1).mean().to_dict()

    # 2. Team context from team_season_stats.csv (latest season)
    T = teams_df[teams_df['season'] == latest].copy()
    T['dropbacks'] = T['attempts'] + T['sacks_suffered']
    T['sack_rate'] = T['sacks_suffered'] / T['dropbacks'].replace(0, 1)
    T['rush_ypc'] = T['rushing_yards'] / T['carries'].replace(0, 1)
    T['pass_rate'] = T['attempts'] / (T['attempts'] + T['carries']).replace(0, 1)
    T['drives_pg'] = (T['passing_first_downs'] + T['rushing_first_downs']) / T['games'].replace(0, 1)

    lg_sack = T['sack_rate'].mean() or 0.065
    lg_ypc = T['rush_ypc'].mean() or 4.3
    lg_pr = T['pass_rate'].mean() or 0.56
    lg_drv = T['drives_pg'].mean() or 20.0

    # Primary QB efficiency per team (latest season)
    qbs = S[(S['season'] == latest) & (S['position'] == 'QB') & (S['attempts'] >= 100)]
    qb_epa_by_tm = {}
    if len(qbs):
        top_qb = qbs.sort_values('attempts', ascending=False).groupby('recent_team').first()
        for tm_code, row in top_qb.iterrows():
            att = max(1.0, _safe(row['attempts']))
            qb_epa_by_tm[tm_code] = _safe(row['passing_epa']) / att

    tm_ctx = {}
    for _, r in T.iterrows():
        tcode = r['team']
        ol_pass = _clamp(1.0 + (lg_sack - _safe(r['sack_rate'], lg_sack)) * 1.5, 0.90, 1.10)
        ol_run = _clamp(1.0 + (_safe(r['rush_ypc'], lg_ypc) - lg_ypc) * 0.05, 0.92, 1.08)
        pass_env = _clamp(1.0 + (_safe(r['pass_rate'], lg_pr) - lg_pr) * 0.4, 0.94, 1.06)
        drv_mult = _clamp(1.0 + (_safe(r['drives_pg'], lg_drv) - lg_drv) / lg_drv * 0.35, 0.90, 1.10)
        qb_epa = qb_epa_by_tm.get(tcode, 0.0)
        qb_mult = _clamp(1.0 + qb_epa * 0.25, 0.90, 1.10)
        hlth = _clamp(0.95 + 0.05 * team_health.get(tcode, 0.85), 0.94, 1.03)
        tm_ctx[tcode] = {'ol_pass': ol_pass, 'ol_run': ol_run, 'pass_env': pass_env, 'drv': drv_mult, 'qb': qb_mult, 'hlth': hlth}

    # 3. Durability % from player_injuries.csv + games played (last 3 seasons)
    inj_path = os.path.join(csv_dir, 'player_injuries.csv')
    inj_miss = {}
    if os.path.exists(inj_path):
        inj = pd.read_csv(inj_path, usecols=['season', 'gsis_id', 'report_status', 'practice_status'], low_memory=False)
        inj = inj[(inj['season'] >= latest - 2) & inj['gsis_id'].notna()]
        bad = inj['report_status'].isin(['Out', 'Doubtful']) | (inj['practice_status'] == 'Did Not Participate In Practice')
        inj_miss = inj[bad].groupby('gsis_id').size().to_dict()

    gp_recent = S[S['season'] >= latest - 2].groupby('player_id').agg(
        gp=('games', 'sum'), seasons=('season', 'nunique')
    ).to_dict('index')

    # Latest season per-player efficiency metrics
    s_lat = S[S['season'] == latest].set_index('player_id').to_dict('index')

    def age_mult(pos, bd):
        if not isinstance(bd, str) or len(bd) < 4:
            return 1.0
        try:
            age = cur_year - int(bd[:4])
        except ValueError:
            return 1.0
        if pos == 'RB':
            return _clamp(1.03 if age <= 24 else (1.0 if age <= 26 else 1.0 - (age - 26) * 0.045), 0.78, 1.04)
        if pos == 'WR':
            return _clamp(1.02 if age <= 26 else (1.0 if age <= 29 else 1.0 - (age - 29) * 0.035), 0.82, 1.03)
        if pos == 'TE':
            return _clamp(1.02 if 25 <= age <= 29 else (0.98 if age < 25 else 1.0 - (age - 29) * 0.03), 0.85, 1.03)
        if pos == 'QB':
            return _clamp(1.01 if 25 <= age <= 32 else (0.98 if age < 25 else 1.0 - (age - 32) * 0.02), 0.86, 1.02)
        return 1.0

    for pid, p in players.items():
        pos = p['pos']
        tm_c = tm_ctx.get(p['team'], {'ol_pass': 1.0, 'ol_run': 1.0, 'pass_env': 1.0, 'drv': 1.0, 'qb': 1.0, 'hlth': 1.0})

        # Durability %
        ginfo = gp_recent.get(pid)
        if ginfo and ginfo['seasons'] > 0:
            avail = _clamp(ginfo['gp'] / (17.0 * ginfo['seasons']), 0.0, 1.0)
            pen = min(0.25, inj_miss.get(pid, 0) * 0.012)
            p['dur'] = int(round(_clamp((avail * 0.85 + (1.0 - pen) * 0.15) * 100, 15, 99)))
        else:
            p['dur'] = None  # rookies / no recent season games

        # Position-specific multipliers
        lat = s_lat.get(pid, {})
        gp_l = max(1.0, _safe(lat.get('games'), 1.0))
        a_m = age_mult(pos, p.get('bd'))
        t_m, e_m, td_m = 1.0, 1.0, 1.0

        if pos == 'QB':
            t_m = (tm_c['ol_pass'] * 0.6 + tm_c['hlth'] * 0.4)
            rush_pg = _safe(lat.get('rushing_yards')) / gp_l
            cpoe = _safe(lat.get('passing_cpoe'))
            e_m = _clamp(1.0 + (rush_pg - 15.0) * 0.0015 + cpoe * 0.004, 0.90, 1.12)
            td_rate = _safe(lat.get('passing_tds')) / max(1.0, _safe(lat.get('passing_first_downs'), 1.0))
            td_m = _clamp(1.0 + (0.14 - td_rate) * 0.25, 0.94, 1.06)
        elif pos == 'RB':
            t_m = (tm_c['ol_run'] * 0.6 + tm_c['hlth'] * 0.4)
            touches_pg = (_safe(lat.get('carries')) + _safe(lat.get('targets'))) / gp_l
            rec_pg = _safe(lat.get('receptions')) / gp_l
            e_m = _clamp(1.0 + (touches_pg - 12.0) * 0.005 + (rec_pg - 2.0) * 0.012, 0.90, 1.12)
            td_rate = _safe(lat.get('rushing_tds')) / max(1.0, _safe(lat.get('rushing_first_downs'), 1.0))
            td_m = _clamp(1.0 + (0.16 - td_rate) * 0.22, 0.94, 1.06)
        elif pos == 'WR':
            t_m = (tm_c['qb'] * 0.5 + tm_c['pass_env'] * 0.3 + tm_c['ol_pass'] * 0.2)
            wopr = _safe(lat.get('wopr'), 0.35)
            e_m = _clamp(1.0 + (wopr - 0.35) * 0.18, 0.90, 1.12)
            td_rate = _safe(lat.get('receiving_tds')) / max(1.0, _safe(lat.get('receiving_first_downs'), 1.0))
            td_m = _clamp(1.0 + (0.14 - td_rate) * 0.22, 0.94, 1.06)
        elif pos == 'TE':
            t_m = (tm_c['qb'] * 0.55 + tm_c['pass_env'] * 0.25 + tm_c['hlth'] * 0.2)
            tshare = _safe(lat.get('target_share'), 0.12)
            e_m = _clamp(1.0 + (tshare - 0.12) * 0.35, 0.91, 1.10)
            td_rate = _safe(lat.get('receiving_tds')) / max(1.0, _safe(lat.get('receiving_first_downs'), 1.0))
            td_m = _clamp(1.0 + (0.16 - td_rate) * 0.22, 0.94, 1.06)
        elif pos == 'K':
            t_m = tm_c['drv']
            fg_pct = _safe(lat.get('fg_pct'), 0.84)
            e_m = _clamp(1.0 + (fg_pct - 0.84) * 0.25, 0.93, 1.07)

        # Small-sample shrinkage for players with < 6 games in latest season
        shrink = 1.0 if gp_l >= 6 or not lat else (0.75 + 0.25 * (gp_l / 6.0))
        om = round(_clamp(t_m * a_m * e_m * td_m * shrink, 0.72, 1.25), 3)
        p['om'] = om
        p['ob'] = [round(t_m, 3), round(a_m, 3), round(e_m, 3), round(td_m, 3)]

    # 4. Team Defense stability multipliers (pressure stickiness + TD regression)
    def_mults = {}
    if len(T):
        lg_sk = T['def_sacks'].mean() or 40.0
        lg_qbh = T['def_qb_hits'].mean() or 90.0
        lg_dtd = (T['def_tds'] + T['fumble_recovery_tds']).mean() or 2.5
        for _, r in T.iterrows():
            press = _clamp(1.0 + ((_safe(r['def_sacks']) - lg_sk) / lg_sk * 0.08 + (_safe(r['def_qb_hits']) - lg_qbh) / lg_qbh * 0.05), 0.92, 1.08)
            td_reg = _clamp(1.0 + (lg_dtd - (_safe(r['def_tds']) + _safe(r['fumble_recovery_tds']))) * 0.015, 0.94, 1.06)
            def_mults[r['team']] = round(_clamp(press * td_reg, 0.88, 1.12), 3)
    return def_mults

def compute_opp_mults(csv_dir, latest, wk_season):
    """Computes opponent defensive matchup multipliers by position (QB, RB, WR, TE, K, DEF)."""
    def tm(v):
        return 'LAR' if v == 'LA' else v

    opp_mult = {}
    pw_path = os.path.join(csv_dir, 'player_weekly_stats.csv')
    if os.path.exists(pw_path):
        pw = pd.read_csv(pw_path, usecols=['season', 'week', 'opponent_team', 'position', 'fantasy_points_ppr'], low_memory=False)
        pw = pw[(pw['season'] >= latest) & pw['position'].isin(['QB', 'RB', 'WR', 'TE', 'K']) & pw['opponent_team'].notna()]
        pw['opponent_team'] = pw['opponent_team'].map(tm)
        # Sum fantasy points allowed per (opponent_team, season, week, position)
        wk_sum = pw.groupby(['opponent_team', 'season', 'week', 'position'])['fantasy_points_ppr'].sum().reset_index()
        pos_avg = wk_sum.groupby('position')['fantasy_points_ppr'].mean().to_dict()
        tm_avg = wk_sum.groupby(['opponent_team', 'position'])['fantasy_points_ppr'].mean()
        for (opp_tm, pos), val in tm_avg.items():
            lg = pos_avg.get(pos, 1.0) or 1.0
            # Shrink slightly toward 1.0 so small samples don't swing wildly
            ratio = 1.0 + (val / lg - 1.0) * 0.65
            opp_mult.setdefault(opp_tm, {})[pos] = round(_clamp(ratio, 0.80, 1.20), 3)

    tw_path = os.path.join(csv_dir, 'team_weekly_stats.csv')
    if os.path.exists(tw_path):
        tw = pd.read_csv(tw_path, usecols=['season', 'team', 'passing_yards', 'rushing_yards', 'sacks_suffered', 'passing_interceptions', 'sack_fumbles_lost', 'rushing_fumbles_lost', 'receiving_fumbles_lost'])
        tw = tw[(tw['season'] >= latest) & tw['team'].notna()].copy()
        tw['team'] = tw['team'].map(tm)
        tw['give'] = (tw['sacks_suffered'].fillna(0) * 1.0 +
                      (tw['passing_interceptions'].fillna(0) + tw['sack_fumbles_lost'].fillna(0) +
                       tw['rushing_fumbles_lost'].fillna(0) + tw['receiving_fumbles_lost'].fillna(0)) * 2.0 +
                      (340.0 - (tw['passing_yards'].fillna(340) + tw['rushing_yards'].fillna(0))) * 0.015)
        lg_give = tw['give'].mean() or 6.0
        for opp_tm, val in tw.groupby('team')['give'].mean().items():
            ratio = 1.0 + (val / lg_give - 1.0) * 0.65
            opp_mult.setdefault(opp_tm, {})['DEF'] = round(_clamp(ratio, 0.80, 1.20), 3)

    return opp_mult
