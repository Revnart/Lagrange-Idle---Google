// Upgrade from a v1 save + cloud sync against a fake Google. node tools/cloudtest.js <v1 index.html> <outdir>
const {chromium}=require('playwright'), fs=require('fs'), path=require('path');
(async()=>{
  const [v1,out]=process.argv.slice(2), dist=path.join(__dirname,'../dist/index.html');
  const tmp=out+'/index.html', errs=[];
  const b=await chromium.launch(), ctx=await b.newContext({viewport:{width:390,height:780}});
  const drive={file:null,n:0,log:[],approved:false};
  await ctx.exposeFunction('fake',(method,url,headers,body)=>{
    drive.log.push(method+' '+url.split('?')[0]);
    const ok=o=>({status:200,body:JSON.stringify(o)});
    if(url.endsWith('/device/code')) return ok({device_code:'D',user_code:'ABCD-EFGH',verification_url:'https://www.google.com/device',interval:1,expires_in:600});
    if(url.endsWith('/token')) return drive.approved? ok({access_token:'A',refresh_token:'R',expires_in:3600,id_token:'x.'+Buffer.from('{"email":"player@example.com"}').toString('base64')+'.y'}) : {status:428,body:'{"error":"authorization_pending"}'};
    if(url.includes('alt=media')) return {status:200,body:drive.file.body};
    if(method==='GET') return ok({files:drive.file?[{id:'F',modifiedTime:drive.file.t}]:[]});
    const data=url.includes('multipart')? body.split('\r\n\r\n')[2].split('\r\n--')[0] : body;
    drive.file={body:data,t:'t'+(++drive.n)}; return ok({id:'F',modifiedTime:drive.file.t});
  });
  await ctx.addInitScript(()=>{window.Native={http:(id,m,u,h,bd)=>fake(m,u,h,bd).then(r=>nativeHttp(id,r.status,r.body)),open(){},copy(){}};});
  const p=await ctx.newPage(); p.on('pageerror',e=>errs.push(e.message)); p.on('console',m=>m.type()==='error'&&errs.push(m.text()));
  const check=(n,v)=>console.log(v?'ok  ':'FAIL',n);
  // v1 save, then update in place
  fs.copyFileSync(v1,tmp); await p.goto('file://'+tmp); await p.click('[data-a=close]');
  await p.evaluate(()=>{['karman','leo','moon'].forEach(m=>S.done[m]=1); Object.assign(S.fac,{radio:55,solar:60,lab:30,factory:30,regolith:12,fission:3}); S.up={radio_0:1,lab_0:1,factory_0:1,factory_1:1}; S.res.cr=1e8; S.res.metal=1e5; save();});
  fs.copyFileSync(dist,tmp); await p.reload(); await p.waitForTimeout(500);
  check('old save kept', await p.evaluate(()=>S.fac.radio===55&&S.done.moon===1));
  await p.evaluate(()=>{$('#modal').style.display='none'; render();});
  await p.screenshot({path:out+'/g_old.png'});
  await p.screenshot({path:out+'/g_base.png'});
  await p.click('[data-a=gotit]'); await p.waitForTimeout(300);
  check('guide collapses', await p.locator('.about').count()===1);
  await p.click('[data-a="tab:hq"]'); await p.click('[data-a="sub:set"]');
  await p.fill('#gid','test-id'); await p.fill('#gsecret','test-secret'); await p.waitForTimeout(600);
  check('typed keys survive re-render', await p.inputValue('#gid')==='test-id');
  await p.click('[data-a=gconf]'); await p.click('[data-a=gin]'); await p.waitForSelector('.code');
  await p.screenshot({path:out+'/g_code.png'});
  drive.approved=true; await p.waitForTimeout(2500);
  check('signed in and uploaded', drive.file && JSON.parse(drive.file.body).state.fac.radio===55);
  await p.screenshot({path:out+'/g_signed.png'});
  // another device writes a different save
  const other=JSON.parse(drive.file.body); other.state.fac.radio=200; drive.file={body:JSON.stringify(other),t:'other'};
  await p.click('[data-a=gsync]'); await p.waitForTimeout(600);
  check('conflict asks first', await p.locator('[data-a=gcloud]').count()===1 && JSON.parse(drive.file.body).state.fac.radio===200);
  await p.screenshot({path:out+'/g_conflict.png'});
  await p.click('[data-a=gcloud]'); await p.waitForTimeout(500);
  check('cloud save loaded', await p.evaluate(()=>S.fac.radio===200));
  // erasing must not silently overwrite the cloud copy
  await p.click('[data-a=wipe]'); await p.click('[data-a=wipe]'); await p.waitForTimeout(1500);
  check('after erase, cloud kept and player asked', JSON.parse(drive.file.body).state.fac.radio===200 && await p.locator('[data-a=gcloud]').count()===1);
  console.log('errors:',errs.length,errs.slice(0,3)); await b.close();
})();
