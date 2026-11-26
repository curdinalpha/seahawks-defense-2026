const {chromium}=require(process.env.PW||'playwright-core');
(async()=>{const url=process.argv[2],out=process.argv[3];
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--no-sandbox']});
const p=await b.newPage({viewport:{width:1400,height:900},deviceScaleFactor:1});
const errs=[];p.on('pageerror',e=>errs.push(e.message));p.on('console',m=>{if(m.type()=='error')errs.push(m.text())});
await p.goto(url,{waitUntil:'networkidle',timeout:60000});await p.waitForTimeout(2500);
const info=await p.evaluate(()=>({sub:document.querySelector('#sub').textContent,kpis:[...document.querySelectorAll('.kpi .v')].map(x=>x.textContent),rows:document.querySelectorAll('#playerTable tr').length,games:document.querySelectorAll('#gameTable tr').length}));
console.log(JSON.stringify(info),'errors:',errs);
if(out){await p.screenshot({path:out.replace('.png','-full.png'),fullPage:true});await p.screenshot({path:out,fullPage:true,clip:{x:0,y:0,width:1400,height:1650}})}
await b.close()})();
