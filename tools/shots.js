// Screenshots + smoke test at phone size. node tools/shots.js <outdir>
const {chromium}=require('playwright'), path=require('path');
(async()=>{
  const out=process.argv[2], url='file://'+path.join(__dirname,'../dist/index.html');
  const b=await chromium.launch(); const errs=[];
  const p=await b.newPage({viewport:{width:390,height:780},deviceScaleFactor:1,hasTouch:true});
  p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  await p.goto(url); await p.waitForTimeout(400); await p.screenshot({path:out+'/0_intro.png'});
  await p.click('[data-a=close]');
  for(let i=0;i<30;i++) await p.click('.launch');
  await p.click('[data-a="fac:radio"]'); await p.waitForTimeout(400); await p.screenshot({path:out+'/1_start.png'});
  // mid-game save
  await p.evaluate(()=>{ Object.assign(S.res,{cr:5e11,metal:4e9,ice:3e9,sci:5e7,he3:5e4,am:0});
    for(const k in S.res) S.life[k]=S.res[k];
    ['karman','leo','moon','neo','mars','belt','mercury','jupiter','saturn'].forEach(m=>S.done[m]=1);
    Object.assign(S.fac,{radio:60,solar:80,lab:40,factory:30,sats:30,orblab:20,regolith:30,icedrill:25,fission:25,colony:12,sabatier:10,marsmine:10,mirror:8,forge:5,europa:4});
    S.tech={p1:1,p2:1,p3:1,p4:1,i1:1,i2:1,l1:1}; S.ship={engine:3,hull:4,hab:3,reactor:3,cargo:5,nav:2,comms:2};
    S.st={iss:7,gate:4,ares:2,ceres:2}; S.drones=60; G.autoFill(); for(let i=0;i<5;i++) G.recruit(); S.last=Date.now(); });
  const go=async(tab,sub,name)=>{ await p.evaluate(([t,s])=>{ui.tab=t; if(s) ui.sub[t]=s; $('#modal').style.display='none'; $('#toasts').innerHTML=''; render();},[tab,sub]); await p.waitForTimeout(350); await p.screenshot({path:out+'/'+name+'.png'}); };
  await go('base','fac','2_base'); await go('base','mine','3_mining'); await go('base','up','4_upgrades');
  await go('map','mis','5_missions'); await go('ship','ship','7_ship'); await go('map','sol','8_bases');
  await go('lab',null,'9_lab'); await go('hq','crew','a_crew'); await go('hq','era','b_era'); await go('hq','set','c_set');
  await p.evaluate(()=>{S.ark=5;S.done.helio=1;S.ship.engine=5;S.col={proxima:1};S.res.cr=1e16;S.res.metal=1e14;S.res.ice=1e14;S.res.he3=1e9;S.res.sci=1e12; ui.sys='trappist';});
  await go('map','star','d_stars');
  await p.click('[data-a="voy:trappist"]'); await p.waitForTimeout(400); await p.screenshot({path:out+'/e_voyage.png'});
  // persistence + offline
  await p.evaluate(()=>{S.last-=7200e3; save(); S.last=Date.now()-7200e3; save(); wiped=true;});
  await p.reload(); await p.waitForTimeout(500); await p.screenshot({path:out+'/f_offline.png'});
  const ok=await p.evaluate(()=>({col:S.col,voy:S.voy&&S.voy.id,drones:S.drones,overflow:document.documentElement.scrollWidth>innerWidth}));
  console.log(JSON.stringify(ok),'errors:',errs.length,errs.slice(0,5));
  await b.close();
})();
