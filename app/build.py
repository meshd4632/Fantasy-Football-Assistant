"""Builds data.js for the app from player_season_stats.csv, player_bios.csv, and team_season_stats.csv."""
import json
import os
import pandas as pd

from datetime import date
from model import compute_model, compute_opp_mults

HERE = os.path.dirname(os.path.abspath(__file__))
CSV = os.path.join(os.path.dirname(HERE), 'data_files')  # CSV files live in data_files/
FANTASY_POS = {'QB', 'RB', 'WR', 'TE', 'K'}

def n(v):
    v = pd.to_numeric(v, errors='coerce')
    return 0 if pd.isna(v) else round(float(v), 2)

def nn(v):
    v = pd.to_numeric(v, errors='coerce')
    return None if pd.isna(v) else round(float(v), 3)

def tm(v):
    return 'LAR' if v == 'LA' else v

S = pd.read_csv(os.path.join(CSV, 'player_season_stats.csv'))
B = pd.read_csv(os.path.join(CSV, 'player_bios.csv'))
T = pd.read_csv(os.path.join(CSV, 'team_season_stats.csv'))

S['recent_team'] = S['recent_team'].map(tm)
B['team'] = B['team'].map(tm)
T['team'] = T['team'].map(tm)

# Keep only fantasy-relevant players present in player_bios.csv
B = B[B['position'].isin(FANTASY_POS) & B['gsis_id'].notna()]
bios = {r.gsis_id: r for r in B.itertuples()}
S = S[S['player_id'].isin(bios) & S['position'].isin(FANTASY_POS)]

latest = int(S['season'].max())
T = T[T['season'] >= latest - 4]  # keep only the last 5 seasons for team defenses

KEYS = ['g', 'comp', 'att', 'pyd', 'ptd', 'int', 'car', 'ryd', 'rtd', 'tgt', 'rec', 'recyd', 'rectd',
        'fl', 'two', 'fg39', 'fg49', 'fg50', 'fgmiss', 'pat', 'sack', 'sttd']

# Maps UI display keys (expected by app/js/*.js) -> nflreadpy CSV column names
SRC_COLS = {
    'COMPS': 'completions', 'ATTS': 'attempts', 'PASS_YDS': 'passing_yards', 'PASS_TDS': 'passing_tds',
    'OFF_INTS': 'passing_interceptions', 'OFF_SACKS': 'sacks_suffered', 'SACK_YDS_LOST': 'sack_yards_lost',
    'SACK_FUM': 'sack_fumbles', 'SACK_FUM_LOST': 'sack_fumbles_lost', 'PASS_AIR_YDS': 'passing_air_yards',
    'PASS_YDS_AFT_CATCH': 'passing_yards_after_catch', 'PASS_FIRST_DOWNS': 'passing_first_downs',
    'PASS_EPA': 'passing_epa', 'PASS_CPOE': 'passing_cpoe', 'PASS_2PT_CONV': 'passing_2pt_conversions',
    'PACR': 'pacr', 'PASS10': 'passing_10', 'PASS_16': 'passing_16', 'PASS_20': 'passing_20', 'PASS_40': 'passing_40',
    'CAR': 'carries', 'RUSH_YDS': 'rushing_yards', 'RUSH_TDS': 'rushing_tds', 'RUSH_FUM': 'rushing_fumbles',
    'RUSH_FUM_LOST': 'rushing_fumbles_lost', 'RUSH_FIRST_DOWNS': 'rushing_first_downs', 'RUSH_EPA': 'rushing_epa',
    'RUSH_2PT_CONV': 'rushing_2pt_conversions', 'RUSH_10': 'rushing_10', 'RUSH_12': 'rushing_12',
    'RUSH_20': 'rushing_20', 'RUSH_40': 'rushing_40',
    'TRGTS': 'targets', 'RECS': 'receptions', 'REC_YDS': 'receiving_yards', 'REC_TDS': 'receiving_tds',
    'REC_FUM': 'receiving_fumbles', 'REC_FUM_LOST': 'receiving_fumbles_lost', 'REC_AIR_YDS': 'receiving_air_yards',
    'REC_YDS_AFT_CATCH': 'receiving_yards_after_catch', 'REC_FIRST_DOWNS': 'receiving_first_downs',
    'REC_EPA': 'receiving_epa', 'REC_2PT_CONV': 'receiving_2pt_conversions', 'REC_10': 'receiving_10',
    'REC_16': 'receiving_16', 'REC_20': 'receiving_20', 'REC_40': 'receiving_40', 'RACR': 'racr',
    'TRGT_SHARE': 'target_share', 'AIR_YDS_SHARE': 'air_yards_share', 'WOPR': 'wopr',
    'FG_MADE': 'fg_made', 'FG_ATT': 'fg_att', 'FG_MISSED': 'fg_missed', 'FG_BLOCKED': 'fg_blocked',
    'FG_LONG': 'fg_long', 'FG_PCT': 'fg_pct', 'FG_MADE_0-19': 'fg_made_0_19', 'FG_MADE_20-29': 'fg_made_20_29',
    'FG_MADE_30-39': 'fg_made_30_39', 'FG_MADE_40-49': 'fg_made_40_49', 'FG_MADE_50-59': 'fg_made_50_59',
    'FG_MADE_60+': 'fg_made_60_', 'FG_MISSED_0-19': 'fg_missed_0_19', 'FG_MISSED_20-29': 'fg_missed_20_29',
    'FG_MISSED_30-39': 'fg_missed_30_39', 'FG_MISSED_40-49': 'fg_missed_40_49', 'FG_MISSED_50-59': 'fg_missed_50_59',
    'FG_MISSED_60+': 'fg_missed_60_', 'PAT_MADE': 'pat_made', 'PAT_ATT': 'pat_att', 'PAT_MISSED': 'pat_missed',
    'PAT_BLOCKED': 'pat_blocked', 'PAT_PCT': 'pat_pct', 'GWFG_MADE': 'gwfg_made', 'GWFG_ATT': 'gwfg_att',
    'GWFG_MISSED': 'gwfg_missed', 'GWFG_BLOCKED': 'gwfg_blocked',
    'SOLO_TACKLES': 'def_tackles_solo', 'TACKLES_W_ASSIST': 'def_tackles_with_assist',
    'TACKLE_ASSISTS': 'def_tackle_assists', 'DEF_TFL': 'def_tackles_for_loss', 'DEF_TFL_YDS': 'def_tackles_for_loss_yards',
    'DEF_FF': 'def_fumbles_forced', 'DEF_SACKS': 'def_sacks', 'DEF_SACK_YDS': 'def_sack_yards',
    'DEF_QB_HITS': 'def_qb_hits', 'DEF_INTS': 'def_interceptions', 'DEF_INT_YDS': 'def_interception_yards',
    'DEF_PASS_DEFENDS': 'def_pass_defended', 'DEF_TDS': 'def_tds', 'DEF_FUM': 'def_fumbles',
    'DEF_SAFETIES': 'def_safeties', 'DEF_PUNT_BLOCKS': 'def_punt_blocks', 'DEF_PAT_BLOCKS': 'def_pat_blocks',
    'DEF_FG_BLOCKS': 'def_fg_blocks', 'DEF_2PT_ATTS': 'def_2pt_atts', 'DEF_2PT_MADE': 'def_2pt_made',
    'FUM_RECOVERY_OPP': 'fumble_recovery_opp', 'FUM_RECOVERY_YDS_OPP': 'fumble_recovery_yards_opp',
    'FUM_RECOVERY_TDS': 'fumble_recovery_tds',
}

CFG = {
    'pass': ['COMPS', 'ATTS', 'PASS_YDS', 'PASS_TDS', 'OFF_INTS', 'OFF_SACKS', 'SACK_YDS_LOST', 'SACK_FUM', 'SACK_FUM_LOST',
             'PASS_AIR_YDS', 'PASS_YDS_AFT_CATCH', 'PASS_FIRST_DOWNS', 'PASS_EPA', 'PASS_CPOE', 'PASS_2PT_CONV', 'PACR',
             'PASS10', 'PASS_16', 'PASS_20', 'PASS_40'],
    'rush': ['CAR', 'RUSH_YDS', 'RUSH_TDS', 'RUSH_FUM', 'RUSH_FUM_LOST', 'RUSH_FIRST_DOWNS', 'RUSH_EPA', 'RUSH_2PT_CONV',
             'RUSH_10', 'RUSH_12', 'RUSH_20', 'RUSH_40'],
    'rec': ['TRGTS', 'RECS', 'REC_YDS', 'REC_TDS', 'REC_FUM', 'REC_FUM_LOST', 'REC_AIR_YDS', 'REC_YDS_AFT_CATCH',
            'REC_FIRST_DOWNS', 'REC_EPA', 'REC_2PT_CONV', 'REC_10', 'REC_16', 'REC_20', 'REC_40', 'RACR', 'TRGT_SHARE',
            'AIR_YDS_SHARE', 'WOPR'],
    'k': ['FG_MADE', 'FG_ATT', 'FG_MISSED', 'FG_BLOCKED', 'FG_LONG', 'FG_PCT', 'FG_MADE_0-19', 'FG_MADE_20-29', 'FG_MADE_30-39',
          'FG_MADE_40-49', 'FG_MADE_50-59', 'FG_MADE_60+', 'FG_MISSED_0-19', 'FG_MISSED_20-29', 'FG_MISSED_30-39',
          'FG_MISSED_40-49', 'FG_MISSED_50-59', 'FG_MISSED_60+', 'PAT_MADE', 'PAT_ATT', 'PAT_MISSED', 'PAT_BLOCKED',
          'PAT_PCT', 'GWFG_MADE', 'GWFG_ATT', 'GWFG_MISSED', 'GWFG_BLOCKED'],
    'def': ['SOLO_TACKLES', 'TACKLES_W_ASSIST', 'TACKLE_ASSISTS', 'DEF_TFL', 'DEF_TFL_YDS', 'DEF_FF', 'DEF_SACKS', 'DEF_SACK_YDS',
            'DEF_QB_HITS', 'DEF_INTS', 'DEF_INT_YDS', 'DEF_PASS_DEFENDS', 'DEF_TDS', 'DEF_FUM', 'DEF_SAFETIES',
            'DEF_PUNT_BLOCKS', 'DEF_PAT_BLOCKS', 'DEF_FG_BLOCKS', 'DEF_2PT_ATTS', 'DEF_2PT_MADE', 'FUM_RECOVERY_OPP',
            'FUM_RECOVERY_YDS_OPP', 'FUM_RECOVERY_TDS'],
}
OFF = CFG['pass'] + CFG['rush'] + CFG['rec']

players = {}
# Start from player_bios.csv so 2026 rookies and players without prior stats are included
for pid, b in bios.items():
    players[pid] = {
        'id': pid,
        'n': b.full_name if isinstance(b.full_name, str) else '',
        'pos': b.position,
        'team': b.team if isinstance(b.team, str) else '',
        's': {},
        'st': b.status if isinstance(b.status, str) else 'ACT',
        'exp': n(b.years_exp),
        'hs': b.headshot_url if isinstance(b.headshot_url, str) else '',
        'col': b.college if isinstance(b.college, str) else '',
        'ht': n(b.height),
        'wt': n(b.weight),
        'bd': b.birth_date if isinstance(b.birth_date, str) else ''
    }

for _, r in S.sort_values('season').iterrows():
    pid = r['player_id']
    p = players[pid]
    two = n(r['passing_2pt_conversions']) + n(r['rushing_2pt_conversions']) + n(r['receiving_2pt_conversions'])
    vals = [n(r['games']), n(r['completions']), n(r['attempts']), n(r['passing_yards']), n(r['passing_tds']), n(r['passing_interceptions']),
            n(r['carries']), n(r['rushing_yards']), n(r['rushing_tds']), n(r['targets']), n(r['receptions']), n(r['receiving_yards']),
            n(r['receiving_tds']), n(r['sack_fumbles_lost']) + n(r['rushing_fumbles_lost']) + n(r['receiving_fumbles_lost']), two,
            n(r['fg_made_0_19']) + n(r['fg_made_20_29']) + n(r['fg_made_30_39']), n(r['fg_made_40_49']),
            n(r['fg_made_50_59']) + n(r['fg_made_60_']), n(r['fg_missed']), n(r['pat_made']), n(r['sacks_suffered']), n(r['special_teams_tds'])]
    if not p['n'] and isinstance(r['player_display_name'], str):
        p['n'] = r['player_display_name']
    if not p['hs'] and isinstance(r['headshot_url'], str):
        p['hs'] = r['headshot_url']
    sk = str(int(r['season']))
    p['s'][sk] = vals
    p.setdefault('tm', {})[sk] = r['recent_team']
    cols = CFG['k'] if p['pos'] == 'K' else OFF
    p.setdefault('x', {})[sk] = [nn(r[SRC_COLS[c]]) for c in cols]

def_mults = compute_model(CSV, players, T, bios, latest, date.today().year)
plist = list(players.values())

# Current-season weekly stats (player + team defense)
PW = pd.read_csv(os.path.join(CSV, 'player_weekly_stats.csv'), low_memory=False)
TW = pd.read_csv(os.path.join(CSV, 'team_weekly_stats.csv'))
wk_season = int(PW['season'].max())
PW = PW[(PW['season'] == wk_season) & PW['player_id'].isin(players)].copy()
PW['team'] = PW['team'].map(tm)
PW['opponent_team'] = PW['opponent_team'].map(tm)
for _, r in PW.sort_values('week').iterrows():
    p = players[r['player_id']]
    cols = CFG['k'] if p['pos'] == 'K' else OFF
    p.setdefault('w', []).append([
        int(r['week']),
        r['team'] if isinstance(r['team'], str) else '',
        r['opponent_team'] if isinstance(r['opponent_team'], str) else '',
        [nn(r[SRC_COLS[c]]) for c in cols],
        n(r['special_teams_tds'])
    ])

TW = TW[TW['season'] == wk_season].copy()
TW['team'] = TW['team'].map(tm)
TW['opponent_team'] = TW['opponent_team'].map(tm)

# Look up weekly Points Allowed from schedule scores + Yards Allowed from opponent's offensive stats
pa_map = {}
sched_path_early = os.path.join(CSV, f'nfl_schedule_{wk_season}.csv')
if os.path.exists(sched_path_early):
    sc_df = pd.read_csv(sched_path_early, usecols=['week', 'game_type', 'home_team', 'away_team', 'home_score', 'away_score'])
    sc_df = sc_df[sc_df['game_type'] == 'REG'].copy()
    sc_df['home_team'] = sc_df['home_team'].map(tm)
    sc_df['away_team'] = sc_df['away_team'].map(tm)
    for _, sr in sc_df.iterrows():
        if pd.notna(sr['home_score']) and pd.notna(sr['away_score']):
            w_i = int(sr['week'])
            pa_map[(w_i, sr['home_team'])] = int(sr['away_score'])
            pa_map[(w_i, sr['away_team'])] = int(sr['home_score'])

off_yds_map = {}
for _, r in TW.iterrows():
    off_yds_map[(int(r['week']), r['team'])] = n(r['passing_yards']) + n(r['rushing_yards'])

team_weeks = {}
for _, r in TW.sort_values('week').iterrows():
    w_i = int(r['week'])
    opp_tm = r['opponent_team'] if isinstance(r['opponent_team'], str) else ''
    pa = pa_map.get((w_i, r['team']))
    ya = off_yds_map.get((w_i, opp_tm))
    team_weeks.setdefault(r['team'], []).append([
        w_i,
        opp_tm,
        [nn(r[SRC_COLS[c]]) for c in CFG['def']],
        pa,
        ya
    ])

opp_mults = compute_opp_mults(CSV, latest, wk_season)

byes = {}
sched = {}
next_week = 1
next_opp = {}
sched_path = os.path.join(CSV, f'nfl_schedule_{wk_season}.csv')
if os.path.exists(sched_path):
    sdf = pd.read_csv(sched_path, usecols=['week', 'game_type', 'home_team', 'away_team'])
    sdf = sdf[sdf['game_type'] == 'REG'].copy()
    sdf['home_team'] = sdf['home_team'].map(tm)
    sdf['away_team'] = sdf['away_team'].map(tm)
    all_weeks = set(sdf['week'].dropna().astype(int))
    played = {}
    for _, r in sdf.iterrows():
        w = int(r['week'])
        ht, at = r['home_team'], r['away_team']
        played.setdefault(ht, set()).add(w)
        played.setdefault(at, set()).add(w)
        sched.setdefault(ht, {})[str(w)] = at
        sched.setdefault(at, {})[str(w)] = ht
    for tcode, ws in played.items():
        miss = sorted(all_weeks - ws)
        if miss:
            byes[tcode] = miss[0]
    max_pw = int(PW['week'].max()) if len(PW) else 0
    next_week = max_pw + 1 if (max_pw + 1) in all_weeks else (max(all_weeks) if all_weeks else 1)
    for _, r in sdf[sdf['week'] == next_week].iterrows():
        next_opp[r['home_team']] = r['away_team']
        next_opp[r['away_team']] = r['home_team']

news_items = []
news_path = os.path.join(CSV, 'nfl_news.csv')
if os.path.exists(news_path):
    ndf = pd.read_csv(news_path).fillna('')
    for _, r in ndf.head(20).iterrows():
        news_items.append({
            'src': str(r['source']),
            'h': str(r['title']),
            'b': str(r['summary']),
            'u': str(r['link']),
            'd': str(r['published'])[:16],
        })

# Precompute weekly Yards Allowed list per (season, team) from team_weekly_stats.csv for 2021-2025 DEF scoring
TW_ALL = pd.read_csv(os.path.join(CSV, 'team_weekly_stats.csv'), usecols=['season', 'week', 'season_type', 'team', 'opponent_team', 'passing_yards', 'rushing_yards'])
TW_ALL = TW_ALL[(TW_ALL['season'] >= latest - 4) & (TW_ALL['season_type'] == 'REG')].copy()
TW_ALL['team'] = TW_ALL['team'].map(tm)
TW_ALL['opponent_team'] = TW_ALL['opponent_team'].map(tm)
off_yds_hist = {(int(r['season']), int(r['week']), r['team']): n(r['passing_yards']) + n(r['rushing_yards']) for _, r in TW_ALL.iterrows()}
ya_by_season_team = {}
for _, r in TW_ALL.iterrows():
    ya_val = off_yds_hist.get((int(r['season']), int(r['week']), r['opponent_team']))
    if ya_val is not None:
        ya_by_season_team.setdefault((int(r['season']), r['team']), []).append(ya_val)

teams = []
for _, r in T.iterrows():
    s_i = int(r['season'])
    teams.append({
        'season': s_i, 'team': r['team'],
        'sack': n(r['def_sacks']), 'int': n(r['def_interceptions']),
        'fum': n(r['fumble_recovery_opp']), 'td': n(r['def_tds']) + n(r['fumble_recovery_tds']),
        'saf': n(r['def_safeties']), 'blk': n(r['def_punt_blocks']) + n(r['def_pat_blocks']) + n(r['def_fg_blocks']),
        'tfl': n(r['def_tackles_for_loss']), 'ff': n(r['def_fumbles_forced']),
        'qbh': n(r['def_qb_hits']), 'pd': n(r['def_pass_defended']),
        'pyd': n(r['passing_yards']), 'ryd': n(r['rushing_yards']),
        'x': [nn(r[SRC_COLS[c]]) for c in CFG['def']],
        'ya': ya_by_season_team.get((s_i, r['team']), [])
    })

with open(os.path.join(HERE, 'data.js'), 'w', encoding='utf-8') as f:
    f.write('window.FF_DATA=' + json.dumps({'latest': latest, 'wkSeason': wk_season, 'keys': KEYS, 'cfg': CFG, 'players': plist, 'teams': teams, 'teamWeeks': team_weeks, 'defMults': def_mults, 'oppMults': opp_mults, 'byes': byes, 'sched': sched, 'nextWeek': next_week, 'nextOpp': next_opp, 'news': news_items},
                                           separators=(',', ':')) + ';')
print(len(plist), 'players;', len(teams), 'team rows; latest', latest)
