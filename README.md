# Seahawks 2026 Defense Explorer

Interactive explorer for the **2026 Seattle Seahawks defense**, built on real data from ESPN's public stats APIs.

**Live:** https://curdinalpha.github.io/seahawks-defense-2026/

![screenshot](screenshot.png)

## What's in it
- Headline numbers with league ranks (points allowed/game, sacks, takeaways, TFL, opponent 3rd-down and red-zone rates)
- Game-by-game chart: points allowed, yards allowed, pass vs rush split, "havoc" (sacks + takeaways). Click a bar to open the game's defensive box score
- Sortable / filterable season player table (tackles, TFL, sacks, QB hits, PD, INT, forced fumbles, fumble recoveries, run stuffs), per-game toggle
- Per-player game log chart
- Pressure leaderboard (sacks + QB hits + TFL)
- Scatter vs all 32 teams on any two per-game metrics
- 2026 vs 2024 / 2025 Seahawks defense, per game

## Data
All numbers come from ESPN public JSON endpoints (no key), pulled by [`fetch_data.py`](fetch_data.py):
- `site.api.espn.com/.../teams/26/schedule?season=2026` – games & results
- `site.api.espn.com/.../summary?event=<id>` – per-game box scores (team + player defense)
- `sports.core.api.espn.com/.../seasons/2026/types/2/athletes/<id>/statistics` – season player stats (incl. forced fumbles)
- `sports.core.api.espn.com/.../seasons/2026/types/2/teams/<id>/statistics` – every team's defensive stats + ESPN ranks
- `site.api.espn.com/apis/v2/sports/football/nfl/standings?season=2026` – points against
- 2024/2025 team records & stats for the historical comparison

The fetch timestamp is shown on the page and stored in `data/seahawks-defense-2026.json`. `node validate.js` cross-checks the snapshot (box-score points allowed == standings, box-score sacks == team season sacks, pass + rush yards == total).

## Run / refresh
```
python3 fetch_data.py      # refresh data/seahawks-defense-2026.json
node validate.js           # sanity checks
python3 -m http.server     # open http://localhost:8000
```
Static HTML/JS + Chart.js, no build step. MIT licensed. An AI agent helped build this.
