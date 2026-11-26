const GREEN='#69be28',NAVY='#002244',GRAY='#a5acaf',BLUE='#4a90d9',RED='#e86a6a';
Chart.defaults.color='#c9d6e2';Chart.defaults.borderColor='#22364a';Chart.defaults.font.family='system-ui,sans-serif';
const $=s=>document.querySelector(s);
const fmt=(v,d=1)=>v==null||isNaN(v)?'–':(Number.isInteger(v)?v:(+v).toFixed(d));
const GROUP={DE:'DL',DT:'DL',NT:'DL',LB:'LB',OLB:'LB',ILB:'LB',MLB:'LB',CB:'DB',S:'DB',SS:'DB',FS:'DB',DB:'DB'};
let D,gameChart,playerChart;

fetch('data/seahawks-defense-2026.json').then(r=>r.json()).then(d=>{D=d;init()}).catch(e=>{$('#sub').textContent='Failed to load data: '+e});

function init(){
  const G=D.games,n=G.length;
  const w=G.filter(g=>g.result=='W').length,l=G.filter(g=>g.result=='L').length;
  const sum=k=>G.reduce((a,g)=>a+g[k],0);
  $('#sub').textContent=`2026 regular season · ${n} games played · ${w}-${l} · data fetched ${new Date(D.fetchedAtUTC).toUTCString().replace(' GMT',' UTC')}`;
  const L=D.league.map(t=>({...t,gp:t.stats['defensive.teamGamesPlayed']||1}));
  const paRank=rankOf(L,t=>t.pointsAgainst/t.gp,true);
  const sea=L.find(t=>t.abbr=='SEA');
  const take=sum('takeawaysInt')+sum('takeawaysFum');
  const k=[
    ['Points allowed / game',fmt(sum('ptsAllowed')/n),`#${paRank} of 32`],
    ['Yards allowed / game',fmt(sum('yardsAllowed')/n),`${fmt(sum('yardsAllowed')/sum('oppPlays'),2)} yds/play`],
    ['Sacks',sum('sacks'),`#${sea.ranks['defensive.sacks']} in NFL`],
    ['Takeaways',take,`${sum('takeawaysInt')} INT · ${sum('takeawaysFum')} FUM`],
    ['Tackles for loss',sea.stats['defensive.tacklesForLoss'],`#${sea.ranks['defensive.tacklesForLoss']} in NFL`],
    ['Opp 3rd down',fmt(100*sum('oppThirdConv')/sum('oppThirdAtt'))+'%',`${sum('oppThirdConv')}/${sum('oppThirdAtt')}`],
    ['Opp red zone TD',fmt(100*sum('oppRZConv')/Math.max(1,sum('oppRZAtt')))+'%',`${sum('oppRZConv')}/${sum('oppRZAtt')} trips`],
    ['Held to ≤17 pts',G.filter(g=>g.ptsAllowed<=17).length+' / '+n,`record in those: ${G.filter(g=>g.ptsAllowed<=17&&g.result=='W').length}-${G.filter(g=>g.ptsAllowed<=17&&g.result!='W').length}`],
  ];
  $('#kpis').innerHTML=k.map(([l,v,r])=>`<div class="kpi"><div class="l">${l}</div><div class="v">${v}</div><div class="r">${r}</div></div>`).join('');
  drawGameChart('pts');
  $('#gameMetric').onclick=e=>{const b=e.target.closest('button');if(!b)return;segOn('#gameMetric',b);drawGameChart(b.dataset.m)};
  gameTable();playerTable();pressure();league(L);ranks(L,sea,paRank);hist();sources();
  showGame(G.length-1);
  const top=D.players.find(p=>GROUP[p.pos]);if(top)showPlayer(top.id);
}
function segOn(sel,b){document.querySelectorAll(sel+' button').forEach(x=>x.classList.toggle('on',x==b))}
function rankOf(L,f,asc){const s=[...L].sort((a,b)=>asc?f(a)-f(b):f(b)-f(a));return s.findIndex(t=>t.abbr=='SEA')+1}
const label=g=>`W${g.week} ${g.home?'vs':'@'} ${g.opp}`;

function drawGameChart(m){
  const G=D.games,labels=G.map(label);let ds,stacked=false;
  const col=G.map(g=>g.result=='W'?GREEN:RED);
  if(m=='pts')ds=[{type:'bar',label:'Points allowed',data:G.map(g=>g.ptsAllowed),backgroundColor:col},{type:'line',label:'Seahawks points',data:G.map(g=>g.ptsFor),borderColor:GRAY,backgroundColor:GRAY,tension:.3}];
  if(m=='yds')ds=[{type:'bar',label:'Total yards allowed',data:G.map(g=>g.yardsAllowed),backgroundColor:col},{type:'line',label:'Opp yards/play ×50',data:G.map(g=>g.oppYPP*50),borderColor:GRAY,tension:.3}];
  if(m=='split'){stacked=true;ds=[{label:'Pass yds allowed',data:G.map(g=>g.passYardsAllowed),backgroundColor:BLUE},{label:'Rush yds allowed',data:G.map(g=>g.rushYardsAllowed),backgroundColor:GREEN}]}
  if(m=='havoc'){stacked=true;ds=[{label:'Sacks',data:G.map(g=>g.sacks),backgroundColor:GREEN},{label:'Interceptions',data:G.map(g=>g.takeawaysInt),backgroundColor:BLUE},{label:'Fumbles recovered',data:G.map(g=>g.takeawaysFum),backgroundColor:GRAY}]}
  gameChart&&gameChart.destroy();
  gameChart=new Chart($('#gameChart'),{type:'bar',data:{labels,datasets:ds},options:{responsive:true,
    scales:{x:{stacked},y:{stacked,beginAtZero:true}},
    plugins:{tooltip:{callbacks:{afterTitle:it=>{const g=D.games[it[0].dataIndex];return `${g.result} ${g.ptsFor}-${g.ptsAllowed} · ${new Date(g.date).toLocaleDateString()}`},
      label:c=>m=='yds'&&c.datasetIndex==1?`Opp yards/play: ${fmt(c.raw/50,2)}`:`${c.dataset.label}: ${c.raw}`}}},
    onClick:(e,els)=>{if(els.length)showGame(els[0].index)}}});
}

function gameTable(){
  const t=$('#gameTable');
  t.innerHTML=`<tr><th>Game</th><th>Res</th><th>Score</th><th>Yds</th><th>Pass</th><th>Rush</th><th>Y/P</th><th>Sk</th><th>TO</th><th>3rd</th></tr>`+
   D.games.map((g,i)=>`<tr class="click" data-i="${i}"><td>${label(g)}</td><td class="${g.result}">${g.result}</td><td>${g.ptsFor}-${g.ptsAllowed}</td><td>${g.yardsAllowed}</td><td>${g.passYardsAllowed}</td><td>${g.rushYardsAllowed}</td><td>${g.oppYPP}</td><td>${g.sacks}</td><td>${g.takeawaysInt+g.takeawaysFum}</td><td>${g.oppThirdConv}/${g.oppThirdAtt}</td></tr>`).join('');
  t.onclick=e=>{const r=e.target.closest('tr[data-i]');if(r)showGame(+r.dataset.i)};
}
function showGame(i){
  const g=D.games[i];document.querySelectorAll('#gameTable tr').forEach(r=>r.classList.toggle('sel',r.dataset.i==i));
  $('#gameDetailTitle').innerHTML=`${label(g)} <span class="${g.result}">${g.result} ${g.ptsFor}-${g.ptsAllowed}</span> <a style="font-size:12px" target="_blank" href="https://www.espn.com/nfl/game/_/gameId/${g.eventId}">ESPN box ↗</a>`;
  const byId=Object.fromEntries(D.players.map(p=>[p.id,p]));
  const rows=Object.entries(g.players).map(([id,s])=>({p:byId[id],s})).sort((a,b)=>(b.s.totalTackles||0)-(a.s.totalTackles||0));
  $('#gameDetail').innerHTML=`<p class="hint" style="margin:0 0 6px">${g.oppName} offense: ${g.oppFirstDowns} first downs, ${g.oppCmp}/${g.oppAtt} passing, ${g.rushAttAllowed} rushes, ${g.oppPlays} plays, TOP ${g.oppTOP}.</p><table><tr><th>Player</th><th>Tot</th><th>Solo</th><th>Sk</th><th>TFL</th><th>PD</th><th>QBH</th><th>INT</th></tr>`+
   rows.map(({p,s})=>`<tr class="click" data-id="${p.id}"><td><span class="pname">${p.name} <span class="pos">${p.pos||''}</span></span></td><td>${s.totalTackles??0}</td><td>${s.soloTackles??0}</td><td>${s.sacks??0}</td><td>${s.tacklesForLoss??0}</td><td>${s.passesDefended??0}</td><td>${s.QBHits??0}</td><td>${s.interceptions??''}</td></tr>`).join('')+'</table>';
  $('#gameDetail').onclick=e=>{const r=e.target.closest('tr[data-id]');if(r)showPlayer(r.dataset.id)};
}

const PCOLS=[['name','Player'],['pos','Pos'],['gp','GP'],['totalTackles','Tkl'],['soloTackles','Solo'],['tacklesForLoss','TFL'],['sacks','Sacks'],['QBHits_box','QB hits'],['passesDefended','PD'],['interceptions','INT'],['defensiveFumblesForced','FF'],['fumblesRecovered','FR'],['stuffs','Stuffs']];
let sortKey='totalTackles',sortDir=-1,posF='ALL';
function playerTable(){
  $('#posFilter').onclick=e=>{const b=e.target.closest('button');if(!b)return;segOn('#posFilter',b);posF=b.dataset.p;renderPlayers()};
  $('#q').oninput=renderPlayers;$('#perGame').onchange=renderPlayers;renderPlayers();
}
function pval(p,k,pg){if(k=='name')return p.name;if(k=='pos')return p.pos||'';if(k=='gp')return p.season.gamesPlayed||p.gamesInBox;const v=p.season[k]||0;return pg?v/Math.max(1,p.season.gamesPlayed||p.gamesInBox):v}
function renderPlayers(){
  const q=$('#q').value.toLowerCase(),pg=$('#perGame').checked;
  let ps=D.players.filter(p=>(q?p.name.toLowerCase().includes(q):GROUP[p.pos])&&(posF=='ALL'||GROUP[p.pos]==posF));
  ps.sort((a,b)=>{const x=pval(a,sortKey,pg),y=pval(b,sortKey,pg);return (typeof x=='string'?x.localeCompare(y):x-y)*sortDir});
  const t=$('#playerTable');
  t.innerHTML='<tr>'+PCOLS.map(([k,l])=>`<th data-k="${k}" class="${k==sortKey?'sorted':''}">${l}${k==sortKey?(sortDir<0?' ▾':' ▴'):''}</th>`).join('')+'</tr>'+
   ps.map(p=>`<tr class="click" data-id="${p.id}">`+PCOLS.map(([k])=>k=='name'?`<td><span class="pname"><img loading="lazy" src="${p.headshot||''}" onerror="this.style.visibility='hidden'">${p.name} <span class="pos">#${p.jersey||''}</span></span></td>`:`<td>${typeof pval(p,k,pg)=='number'?fmt(pval(p,k,pg),pg&&!['gp'].includes(k)?2:1):pval(p,k,pg)}</td>`).join('')+'</tr>').join('');
  t.onclick=e=>{const th=e.target.closest('th');if(th){const k=th.dataset.k;sortDir=k==sortKey?-sortDir:(k=='name'||k=='pos'?1:-1);sortKey=k;renderPlayers();return}
    const r=e.target.closest('tr[data-id]');if(r)showPlayer(r.dataset.id)};
}
function showPlayer(id){
  const p=D.players.find(x=>x.id==id);if(!p)return;
  $('#playerTitle').innerHTML=`${p.name} <span class="pos">${p.pos||''} #${p.jersey||''}${p.age?' · age '+p.age:''}${p.exp!=null?' · yr '+(p.exp+1):''}</span>`;
  const G=D.games,labels=G.map(label),s=k=>G.map(g=>g.players[id]?(+g.players[id][k]||0):null);
  playerChart&&playerChart.destroy();
  playerChart=new Chart($('#playerChart'),{type:'bar',data:{labels,datasets:[
    {label:'Tackles',data:s('totalTackles'),backgroundColor:BLUE,yAxisID:'y'},
    {type:'line',label:'Sacks',data:s('sacks'),borderColor:GREEN,backgroundColor:GREEN,yAxisID:'y2',spanGaps:true},
    {type:'line',label:'QB hits',data:s('QBHits'),borderColor:GRAY,backgroundColor:GRAY,yAxisID:'y2',spanGaps:true},
    {type:'line',label:'Passes defended',data:s('passesDefended'),borderColor:'#f0b429',backgroundColor:'#f0b429',yAxisID:'y2',spanGaps:true}]},
   options:{scales:{y:{beginAtZero:true,title:{display:true,text:'tackles'}},y2:{beginAtZero:true,position:'right',grid:{drawOnChartArea:false},ticks:{stepSize:1}}}}});
  $('#playerLog').innerHTML=`<p class="hint">Blank = did not record a defensive stat that week (box score). Season: ${fmt(p.season.totalTackles)} tkl, ${fmt(p.season.sacks)} sk, ${fmt(p.season.interceptions)} INT, ${fmt(p.season.passesDefended)} PD, ${fmt(p.season.defensiveFumblesForced)} FF.</p>`;
}
function pressure(){
  const ps=D.players.filter(p=>GROUP[p.pos]).map(p=>({p,v:(p.season.sacks||0)+(p.season.QBHits_box||0)+(p.season.tacklesForLoss||0)})).sort((a,b)=>b.v-a.v).slice(0,10);
  new Chart($('#pressureChart'),{type:'bar',data:{labels:ps.map(x=>x.p.name),datasets:[
    {label:'Sacks',data:ps.map(x=>x.p.season.sacks||0),backgroundColor:GREEN},
    {label:'QB hits',data:ps.map(x=>x.p.season.QBHits_box||0),backgroundColor:BLUE},
    {label:'TFL',data:ps.map(x=>x.p.season.tacklesForLoss||0),backgroundColor:GRAY}]},
    options:{indexAxis:'y',scales:{x:{stacked:true},y:{stacked:true}},onClick:(e,els)=>{if(els.length)showPlayer(ps[els[0].index].p.id)}}});
}
const LM={pa:['Points allowed / g',t=>t.pointsAgainst/t.gp],sacks:['Sacks / g',t=>t.stats['defensive.sacks']/t.gp],ints:['Interceptions / g',t=>t.stats['defensiveInterceptions.interceptions']/t.gp],
  take:['Takeaways / g',t=>(t.stats['defensiveInterceptions.interceptions']+t.stats['general.fumblesRecovered'])/t.gp],tfl:['TFL / g',t=>t.stats['defensive.tacklesForLoss']/t.gp],
  pd:['Passes defended / g',t=>t.stats['defensive.passesDefended']/t.gp],stuffs:['Run stuffs / g',t=>t.stats['defensive.stuffs']/t.gp],winp:['Win %',t=>(t.wins+.5*(t.ties||0))/Math.max(1,t.wins+t.losses+(t.ties||0))]};
let leagueChart;
function league(L){
  for(const s of ['#xAxis','#yAxis'])$(s).innerHTML=Object.entries(LM).map(([k,[l]])=>`<option value="${k}">${l}</option>`).join('');
  $('#xAxis').value='sacks';$('#yAxis').value='pa';
  const draw=()=>{const fx=LM[$('#xAxis').value],fy=LM[$('#yAxis').value];leagueChart&&leagueChart.destroy();
    const pts=L.map(t=>({x:fx[1](t),y:fy[1](t),t}));
    leagueChart=new Chart($('#leagueChart'),{type:'scatter',data:{datasets:[{label:'NFL',data:pts.filter(p=>p.t.abbr!='SEA'),backgroundColor:'#5d7186',pointRadius:5},
      {label:'Seattle',data:pts.filter(p=>p.t.abbr=='SEA'),backgroundColor:GREEN,borderColor:NAVY,borderWidth:2,pointRadius:9}]},
      options:{scales:{x:{title:{display:true,text:fx[0]}},y:{title:{display:true,text:fy[0]}}},plugins:{tooltip:{callbacks:{label:c=>`${c.raw.t.abbr}: ${fmt(c.raw.x,2)}, ${fmt(c.raw.y,2)}`}}}},
      plugins:[{id:'lbl',afterDatasetsDraw(ch){const ctx=ch.ctx;ctx.font='10px sans-serif';ctx.fillStyle='#93a4b4';ch.data.datasets.forEach((ds,i)=>ch.getDatasetMeta(i).data.forEach((pt,j)=>{ctx.fillStyle=i?GREEN:'#93a4b4';ctx.fillText(ds.data[j].t.abbr,pt.x+7,pt.y+3)}))}}]});};
  $('#xAxis').onchange=$('#yAxis').onchange=draw;draw();
}
function ranks(L,sea,paRank){
  const items=[['Points allowed / game',paRank],['Sacks',sea.ranks['defensive.sacks']],['Tackles for loss',sea.ranks['defensive.tacklesForLoss']],['Run stuffs',sea.ranks['defensive.stuffs']],
    ['Interceptions',sea.ranks['defensiveInterceptions.interceptions']],['Forced fumbles',sea.ranks['general.defensiveFumblesForced']],['Fumble recoveries',sea.ranks['general.fumblesRecovered']],['Passes defended',sea.ranks['defensive.passesDefended']]];
  $('#ranks').innerHTML=items.map(([l,r])=>`<div class="rank"><span>${l}</span><div class="bar"><i style="width:${(33-r)/32*100}%"></i></div><b>#${r}</b></div>`).join('')+'<p class="hint">ESPN league ranks (ties share a rank). Points-allowed rank computed from standings, per game.</p>';
}
function hist(){
  const H=D.history,G=D.games,n=G.length,sea=D.league.find(t=>t.abbr=='SEA');
  const cur={games:n,pointsAgainst:G.reduce((a,g)=>a+g.ptsAllowed,0),sacks:sea.stats['defensive.sacks'],interceptions:sea.stats['defensiveInterceptions.interceptions'],tacklesForLoss:sea.stats['defensive.tacklesForLoss'],defensiveFumblesForced:sea.stats['general.defensiveFumblesForced']};
  const yrs=[['2024',H['2024']],['2025',H['2025']],['2026',cur]];
  const m=[['Pts allowed','pointsAgainst'],['Sacks','sacks'],['TFL','tacklesForLoss'],['INT','interceptions'],['Forced fum','defensiveFumblesForced']];
  new Chart($('#histChart'),{type:'bar',data:{labels:m.map(x=>x[0]+' / g'),datasets:yrs.map(([y,h],i)=>({label:y+(y=='2026'?` (${n} g)`:` (${h.wins}-${h.losses})`),data:m.map(([,k])=>+(h[k]/h.games).toFixed(2)),backgroundColor:[GRAY,BLUE,GREEN][i]}))},options:{scales:{y:{beginAtZero:true}}}});
}
function sources(){
  $('#fetched').innerHTML=`Data fetched <b>${D.fetchedAtUTC.replace('T',' ').replace('+00:00',' UTC')}</b> from ESPN public APIs (stats by ESPN / NFL Game Statistics &amp; Information System).`;
  $('#srcList').innerHTML=D.sources.map(s=>`<li>${s}</li>`).join('');
}
