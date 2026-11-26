#!/usr/bin/env python3
"""Fetch real 2026 Seattle Seahawks defensive data from ESPN's public JSON APIs.
Usage: python3 fetch_data.py   -> writes data/seahawks-defense-2026.json
No API key needed. Only stdlib."""
import json, urllib.request, datetime, time, os, concurrent.futures as cf

SEASON, TEAM = 2026, '26'  # ESPN team id 26 = Seattle Seahawks
SITE = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl'
CORE = 'https://sports.core.api.espn.com/v2/sports/football/leagues/nfl'

def get(url, tries=4):
    for i in range(tries):
        try:
            r = urllib.request.Request(url, headers={'User-Agent': 'Mozilla/5.0 seahawks-defense-explorer'})
            return json.load(urllib.request.urlopen(r, timeout=30))
        except Exception as e:
            if i == tries - 1: raise
            time.sleep(1.5 * (i + 1))

def num(v):
    try:
        if isinstance(v, str) and '-' in v and v[0] != '-': return v
        f = float(v); return int(f) if f.is_integer() else f
    except Exception: return v

def statmap(cats, names=None):
    out = {}
    for c in cats:
        if names and c['name'] not in names: continue
        for s in c['stats']:
            out[f"{c['name']}.{s['name']}"] = {'v': s.get('value'), 'rank': s.get('rank'), 'rankDisplay': s.get('rankDisplayValue')}
    return out

def main():
    fetched = datetime.datetime.now(datetime.timezone.utc).isoformat(timespec='seconds')
    sched = get(f'{SITE}/teams/{TEAM}/schedule?season={SEASON}')
    games, players = [], {}
    for ev in sched['events']:
        comp = ev['competitions'][0]
        if comp['status']['type']['name'] != 'STATUS_FINAL': continue
        summ = get(f"{SITE}/summary?event={ev['id']}")
        bs = summ['boxscore']
        sea = next(c for c in comp['competitors'] if c['team']['id'] == TEAM)
        opp = next(c for c in comp['competitors'] if c['team']['id'] != TEAM)
        tstats = {t['team']['id']: {s['name']: s['displayValue'] for s in t['statistics']} for t in bs['teams']}
        o = tstats[opp['team']['id']]; s_ = tstats[TEAM]
        sacks, sackyds = (int(x) for x in o['sacksYardsLost'].split('-'))
        ca = o['completionAttempts'].split('/')
        third = o['thirdDownEff'].split('-')
        rz = o['redZoneAttempts'].split('-')
        g = {
            'week': ev['week']['number'], 'date': ev['date'], 'eventId': ev['id'],
            'home': sea['homeAway'] == 'home', 'opp': opp['team']['abbreviation'], 'oppName': opp['team']['displayName'],
            'oppLogo': (opp['team'].get('logos') or [{}])[0].get('href'),
            'ptsFor': int(sea['score']['value']), 'ptsAllowed': int(opp['score']['value']),
            'yardsAllowed': int(o['totalYards']), 'passYardsAllowed': int(o['netPassingYards']),
            'rushYardsAllowed': int(o['rushingYards']), 'rushAttAllowed': int(o['rushingAttempts']),
            'oppPlays': int(o['totalOffensivePlays']), 'oppYPP': float(o['yardsPerPlay']),
            'oppCmp': int(ca[0]), 'oppAtt': int(ca[1]), 'sacks': sacks, 'sackYards': sackyds,
            'takeawaysInt': int(o['interceptions']), 'takeawaysFum': int(o['fumblesLost']),
            'oppThirdConv': int(third[0]), 'oppThirdAtt': int(third[1]),
            'oppRZConv': int(rz[0]), 'oppRZAtt': int(rz[1]), 'oppFirstDowns': int(o['firstDowns']),
            'oppDrives': int(o.get('totalDrives') or 0), 'oppTOP': o['possessionTime'],
            'seaYards': int(s_['totalYards']), 'seaTurnovers': int(s_['turnovers']),
            'defTD': int(s_.get('defensiveTouchdowns') or 0),
            'players': {},
        }
        g['result'] = 'W' if g['ptsFor'] > g['ptsAllowed'] else ('L' if g['ptsFor'] < g['ptsAllowed'] else 'T')
        for p in bs['players']:
            if p['team']['id'] != TEAM: continue
            for cat in p['statistics']:
                if cat['name'] not in ('defensive', 'interceptions'): continue
                for a in cat['athletes']:
                    aid = a['athlete']['id']
                    players.setdefault(aid, {'id': aid, 'name': a['athlete']['displayName'], 'jersey': a['athlete'].get('jersey'),
                                             'headshot': (a['athlete'].get('headshot') or {}).get('href')})
                    row = g['players'].setdefault(aid, {})
                    for k, v in zip(cat['keys'], a['stats']):
                        row[k] = num(v)
        games.append(g)

    # season stats per defender (incl. forced fumbles, which the box score lacks) + position
    def athlete(aid):
        st = get(f'{CORE}/seasons/{SEASON}/types/2/athletes/{aid}/statistics')
        info = get(f'{CORE}/seasons/{SEASON}/athletes/{aid}')
        m = {}
        for c in st['splits']['categories']:
            for s in c['stats']:
                if c['name'] in ('defensive', 'defensiveInterceptions', 'general'):
                    m[s['name']] = s.get('value')
        return aid, m, info.get('position', {}).get('abbreviation'), info.get('experience', {}).get('years'), info.get('age')
    with cf.ThreadPoolExecutor(8) as ex:
        for aid, m, pos, exp, age in ex.map(athlete, list(players)):
            p = players[aid]; p['pos'] = pos; p['exp'] = exp; p['age'] = age
            p['season'] = {k: m.get(k) for k in ['gamesPlayed', 'totalTackles', 'soloTackles', 'assistTackles', 'sacks', 'sackYards',
                           'tacklesForLoss', 'stuffs', 'passesDefended', 'interceptions', 'interceptionYards',
                           'interceptionTouchdowns', 'fumblesForced', 'defensiveFumblesForced', 'fumblesRecovered', 'QBHits',
                           'defensiveTouchdowns']}
    # QB hits only exist in box scores -> sum them
    for p in players.values():
        p['season']['QBHits_box'] = sum(int(g['players'].get(p['id'], {}).get('QBHits', 0) or 0) for g in games)
        p['gamesInBox'] = sum(1 for g in games if p['id'] in g['players'])

    # league context: every team's 2026 defensive season stats + points against
    teams = get(f'{SITE}/teams')['sports'][0]['leagues'][0]['teams']
    stand = get(f'https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season={SEASON}')
    pa = {}
    for conf in stand['children']:
        for e in conf['standings']['entries']:
            sm = {s['name']: s.get('value') for s in e['stats']}
            pa[e['team']['id']] = {'pointsAgainst': sm.get('pointsAgainst'), 'pointsFor': sm.get('pointsFor'),
                                   'wins': sm.get('wins'), 'losses': sm.get('losses'), 'ties': sm.get('ties')}
    def teamstats(t):
        t = t['team']
        st = get(f"{CORE}/seasons/{SEASON}/types/2/teams/{t['id']}/statistics")
        sm = statmap(st['splits']['categories'], ('defensive', 'defensiveInterceptions', 'general'))
        keep = ['defensive.sacks', 'defensive.tacklesForLoss', 'defensive.passesDefended', 'defensive.stuffs',
                'defensiveInterceptions.interceptions', 'general.defensiveFumblesForced', 'general.fumblesRecovered',
                'defensive.defensiveTouchdowns', 'defensive.teamGamesPlayed', 'defensive.totalTackles']
        return {'id': t['id'], 'abbr': t['abbreviation'], 'name': t['displayName'], 'color': t.get('color'),
                'logo': (t.get('logos') or [{}])[0].get('href'), **pa.get(t['id'], {}),
                'stats': {k: sm.get(k, {}).get('v') for k in keep}, 'ranks': {k: sm.get(k, {}).get('rank') for k in keep}}
    with cf.ThreadPoolExecutor(8) as ex:
        league = list(ex.map(teamstats, teams))

    # historical: Seahawks 2025 & 2024 season team defense (same endpoints)
    hist = {}
    for yr in (2024, 2025):
        st = get(f'{CORE}/seasons/{yr}/types/2/teams/{TEAM}/statistics')
        sm = statmap(st['splits']['categories'], ('defensive', 'defensiveInterceptions', 'general'))
        rec = get(f'{CORE}/seasons/{yr}/types/2/teams/{TEAM}/record')
        tot = next((i for i in rec['items'] if i.get('type') == 'total'), rec['items'][0])
        rm = {s['name']: s.get('value') for s in tot['stats']}
        hist[yr] = {'sacks': sm['defensive.sacks']['v'], 'interceptions': sm['defensiveInterceptions.interceptions']['v'],
                    'tacklesForLoss': sm['defensive.tacklesForLoss']['v'], 'passesDefended': sm['defensive.passesDefended']['v'],
                    'defensiveFumblesForced': sm['general.defensiveFumblesForced']['v'], 'fumblesRecovered': sm['general.fumblesRecovered']['v'],
                    'games': sm['defensive.teamGamesPlayed']['v'], 'pointsAgainst': rm.get('pointsAgainst'),
                    'wins': rm.get('wins'), 'losses': rm.get('losses')}

    out = {'season': SEASON, 'team': 'Seattle Seahawks', 'fetchedAtUTC': fetched,
           'sources': [f'{SITE}/teams/{TEAM}/schedule?season={SEASON}', f'{SITE}/summary?event=<id> (box score per game)',
                       f'{CORE}/seasons/{SEASON}/types/2/athletes/<id>/statistics', f'{CORE}/seasons/{SEASON}/types/2/teams/<id>/statistics',
                       f'https://site.api.espn.com/apis/v2/sports/football/nfl/standings?season={SEASON}',
                       f'{CORE}/seasons/<2024|2025>/types/2/teams/{TEAM}/record'],
           'games': games, 'players': sorted(players.values(), key=lambda p: -(p['season'].get('totalTackles') or 0)),
           'league': league, 'history': hist}
    os.makedirs('data', exist_ok=True)
    json.dump(out, open('data/seahawks-defense-2026.json', 'w'), indent=1)
    print(f"{len(games)} games, {len(players)} defenders, {len(league)} teams -> data/seahawks-defense-2026.json")

if __name__ == '__main__':
    main()
