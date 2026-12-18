const {chromium}=require('playwright'), path=require('path'), fs=require('fs');
const svg=`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 108 108">
<defs><radialGradient id="g" cx=".5" cy=".4" r=".7"><stop offset="0" stop-color="#1b2b57"/><stop offset="1" stop-color="#05070d"/></radialGradient></defs>
<rect width="108" height="108" rx="24" fill="url(#g)"/>
<g fill="#fff"><circle cx="24" cy="26" r="1.3"/><circle cx="85" cy="22" r="1"/><circle cx="90" cy="70" r="1.4"/><circle cx="20" cy="76" r="1"/><circle cx="66" cy="14" r=".8"/></g>
<ellipse cx="54" cy="58" rx="43" ry="14" fill="none" stroke="#57a9ff" stroke-width="2.5" transform="rotate(-24 54 58)"/>
<g transform="translate(54 52) rotate(42)"><path d="M0-32C11-22 13-4 9 16H-9C-13-4-11-22 0-32Z" fill="#e8eef8"/><path d="M-9 2L-19 18V24L-7 16ZM9 2L19 18V24L7 16Z" fill="#ff5b37"/><circle cy="-10" r="5.5" fill="#0d1322" stroke="#57a9ff" stroke-width="2"/><path d="M-6 18Q0 44 6 18Z" fill="#ffd166"/></g></svg>`;
(async()=>{const b=await chromium.launch(), p=await b.newPage();
for(const [d,s] of [['mdpi',48],['hdpi',72],['xhdpi',96],['xxhdpi',144],['xxxhdpi',192]]){
  const dir=path.join(__dirname,'../android/res/mipmap-'+d); fs.mkdirSync(dir,{recursive:true});
  await p.setViewportSize({width:s,height:s}); await p.setContent(`<style>body{margin:0}svg{width:${s}px;height:${s}px;display:block}</style>${svg}`);
  await p.screenshot({path:dir+'/ic_launcher.png',omitBackground:true});}
await b.close();})();
