const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const publicMenu=require('../menu-public');
const sizes=['SS','S','M','L','LL','XL'];
const prices=Object.fromEntries(sizes.map((s,i)=>[s,1000+i*100]));
const item=(name,extra={})=>({name,prices:{...prices},active:true,...extra});
function fixture(version){
 const next=version==='2027-01-01';
 const courses=Object.fromEntries(['handwash','prevent','reset',...(next?['gloss','resin','nano_carbon']:['fill_gloss','standard','premium'])].map((key,i)=>[key,item(key,{bookingMode:i<3?'direct':'consult',recommendedFor:'説明',includes:['施工内容'],...(next&&i>=3?{durabilityMonths:[12,24]}:{})})]));
 const m={version,sizes,courses,polish:{step1:item('1工程研磨'),step2:item('2工程研磨')}};
 if(next){
  m.options=Object.fromEntries(['ironRemoval','interior','glassPolishFull','glassCoatFull','glassPolishFront','glassCoatFront','resinProtection','resinRefresh','resinHard','wheelDeep','wheelSimple','wheelHard'].map(k=>[k,item(k,{priceBasis:'vehicle_size'})]));
  for(const k of ['glassPolishFront','glassCoatFront','wheelDeep','wheelSimple','wheelHard'])m.options[k]={name:k,price:1234,priceBasis:'fixed',active:true};
  for(const k of ['resinProtection','resinRefresh','resinHard'])m.options[k]={name:k,prices:{small:1234,medium:2345,large:3456},priceBasis:'resin_area',active:true};
 }else for(const k of ['ironRemoval','glassScale','glassCoat','interior','resinClean','resinCoat'])m[k]=item(k);
 return m;
}
test('old and new versions use correct course IDs and option types',()=>{
 const old=fixture('2026-10-13'),next=fixture('2027-01-01');
 const a=publicMenu.detail(old),b=publicMenu.detail(next);
 assert.match(a,/data-menu="standard"/);assert.doesNotMatch(a,/data-menu="nano_carbon"/);
 assert.match(b,/data-menu="nano_carbon"/);assert.doesNotMatch(b,/data-menu="standard"/);
 assert.match(b,/同格の長期保護プラン/);assert.match(b,/一律/);assert.match(b,/少量/);assert.match(b,/¥2,345/);
 assert.match(b,/12〜24か月/);assert.match(b,/鉄粉除去は状態に応じた追加オプション/);
 assert.match(publicMenu.summary(next),/ホイールケア/);assert.doesNotMatch(publicMenu.summary(old),/ホイールケア/);
 assert.match(b,/id="standard"/);assert.match(a,/id="nano_carbon"/);
});
test('missing data and unsupported versions fail instead of displaying stale prices',()=>{
 assert.throws(()=>publicMenu.detail(fixture('unknown')));
 const m=fixture('2027-01-01');delete m.options.wheelHard;assert.throws(()=>publicMenu.detail(m));
 const n=fixture('2027-01-01');delete n.courses.handwash.prices.S;assert.throws(()=>publicMenu.summary(n));
 const safe=fixture('2027-01-01');safe.courses.handwash.name='<script>alert(1)</script>';assert.doesNotMatch(publicMenu.summary(safe),/<script>/);
});
test('pages load only public menu script and retain consultation path',()=>{
 for(const [file,id,mode] of [['index.html','public-menu-summary','summary'],['pricing.html','public-menu-detail','detail']]){
  const h=fs.readFileSync(require.resolve('../'+file),'utf8');
  assert.ok(h.includes('id="'+id+'"'));assert.ok(h.includes('src="./menu-public.js?v='+(mode==='detail'?'20261221-1':'20261214-2')+'"'));assert.ok(h.includes('RADPublicMenu.mount'));
  for(const s of h.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(s[1]);
  assert.ok(h.includes('https://lin.ee/ebe7C68'));
 }
});
test('API failure clears old data and offers consultation',async()=>{
 const original=global.fetch;global.fetch=async()=>({ok:false});
 const container={innerHTML:'stale',replaceChildren(){this.innerHTML='';}},status={textContent:''};
 try{await publicMenu.mount(container,status,'detail');assert.equal(container.innerHTML,'');assert.match(status.textContent,/公式LINE/);}finally{global.fetch=original;}
});

 test('both public pages include exactly one analytics configuration and privacy disclosure',()=>{
 for(const file of ['index.html','pricing.html']){
  const h=fs.readFileSync(require.resolve('../'+file),'utf8');
  assert.equal(h.split('https://www.googletagmanager.com/gtag/js?id=G-ZTFCN32T71').length-1,1);
  assert.equal(h.split("gtag('config', 'G-ZTFCN32T71'").length-1,1);
  assert.ok(h.indexOf('gtag/js?id=')<h.indexOf('</head>'));
  assert.ok(h.includes('allow_google_signals: false, allow_ad_personalization_signals: false'));
  assert.ok(h.includes('アクセス解析について'));assert.ok(h.includes('tools.google.com/dlpage/gaoptout'));
  assert.ok(!h.includes('googletagmanager.com/gtm.js'));
 }
 });


test('2027 public coating cards are ordered GLOSS, NANO CARBON, RESIN on both pages',()=>{
 const next=fixture('2027-01-01');
 const expected=['gloss','nano_carbon','resin'];
 for(const html of [publicMenu.summary(next),publicMenu.detail(next)]){
  const positions=expected.map(key=>html.indexOf('>'+key+'</h'));
  assert.ok(positions.every(p=>p>=0));
  assert.ok(positions[0]<positions[1]&&positions[1]<positions[2]);
 }
 const old=publicMenu.detail(fixture('2026-10-13'));
 assert.ok(old.indexOf('data-menu="fill_gloss"')<old.indexOf('data-menu="standard"'));
 assert.ok(old.indexOf('data-menu="standard"')<old.indexOf('data-menu="premium"'));
});
