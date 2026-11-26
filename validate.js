// node validate.js -> sanity checks on the data snapshot
const d=require('./data/seahawks-defense-2026.json');const a=(c,m)=>{if(!c){console.error('FAIL',m);process.exit(1)}};
a(d.season===2026,'season');a(d.games.length>0,'games');a(d.players.length>10,'players');a(d.league.length===32,'league');
const sea=d.league.find(t=>t.abbr==='SEA');const pa=d.games.reduce((s,g)=>s+g.ptsAllowed,0);
a(pa===sea.pointsAgainst,`box-score points allowed ${pa} == standings ${sea.pointsAgainst}`);
const sk=d.games.reduce((s,g)=>s+g.sacks,0);a(sk===sea.stats['defensive.sacks'],`box sacks ${sk} == team sacks ${sea.stats['defensive.sacks']}`);
for(const g of d.games)a(g.passYardsAllowed+g.rushYardsAllowed===g.yardsAllowed,`yards add up wk${g.week}`);
console.log(`OK: ${d.games.length} games, ${d.players.length} players, PA ${pa}, sacks ${sk}`);
