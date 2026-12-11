(function(root,factory){
 if(typeof module==='object'&&module.exports)module.exports=factory();
 else root.RADPublicMenu=factory();
})(typeof globalThis!=='undefined'?globalThis:this,function(){
 'use strict';
 const API='https://ryugasaki-line-bot.onrender.com/api/pricing';
 const LINE='https://lin.ee/gdcz1XC';
 const BOOK='https://ryugasaki-line-bot.onrender.com/liff';
 const SIZES=['SS','S','M','L','LL','XL'];
 const OLD='2026-10-13',NEXT='2027-01-01';
 const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
 const yen=n=>Number(n).toLocaleString('ja-JP');
 const valid=n=>Number.isSafeInteger(n)&&n>=0;
 function validate(menu){
  if(![OLD,NEXT].includes(menu?.version))throw Error('未対応の料金体系です');
  if(!SIZES.every((k,i)=>menu.sizes?.[i]===k)||menu.sizes.length!==SIZES.length)throw Error('車両サイズの取得に失敗しました');
  for(const key of ['handwash','prevent','reset',...(menu.version===NEXT?['gloss','resin','nano_carbon']:['fill_gloss','standard','premium'])]){
   if(!menu.courses?.[key]||!SIZES.every(s=>valid(menu.courses[key].prices?.[s])))throw Error('基本料金の取得に失敗しました');
  }
  for(const o of options(menu)){if(!o.keys.every(k=>valid(o.prices?.[k])))throw Error('追加料金の取得に失敗しました');}
  return menu;
 }
 function options(m){
  const out=Object.entries(m.polish||{}).filter(([,o])=>o.active!==false).map(([k,o])=>({key:k,name:o.name,keys:SIZES,prices:o.prices,group:'研磨'}));
  const entries=m.version===NEXT?Object.entries(m.options||{}):['ironRemoval','glassScale','glassCoat','interior','resinClean','resinCoat'].map(k=>[k,m[k]]);
  const expected=m.version===NEXT?['ironRemoval','interior','glassPolishFull','glassCoatFull','glassPolishFront','glassCoatFront','resinProtection','resinRefresh','resinHard','wheelDeep','wheelSimple','wheelHard']:['ironRemoval','glassScale','glassCoat','interior','resinClean','resinCoat'];
  if(!m.polish?.step1||!m.polish?.step2||!expected.every(k=>entries.some(([id,o])=>id===k&&o)))throw Error('追加メニューの取得に失敗しました');
  for(const [key,o] of entries){
   if(!o||o.active===false)continue;
   const keys=o.priceBasis==='fixed'?['fixed']:o.priceBasis==='resin_area'?['small','medium','large']:SIZES;
   out.push({key,name:o.name,keys,prices:keys[0]==='fixed'?{fixed:o.price}:o.prices,group:key.startsWith('glass')?'ガラスケア':key.startsWith('resin')?'未塗装樹脂ケア':key.startsWith('wheel')?'ホイールケア':key==='interior'?'車内清掃':'外装ケア'});
  }
  return out;
 }
 const heading=m=>m.version===NEXT?'ボディコーティング（下地処理込み）':'コーティング（下地処理込み）';
 const names={fixed:'一律',small:'少量',medium:'中量',large:'多量'};
 const priceGrid=(keys,prices)=>'<div class="price-grid">'+keys.map(k=>'<div><small>'+esc(names[k]||k)+'</small><b>¥'+yen(prices[k])+'</b></div>').join('')+'</div>';
 const activeCourses=m=>Object.entries(m.courses).filter(([,c])=>c.active!==false);
 const groupOrder=m=>m.version===NEXT?['handwash','prevent','reset','gloss','resin','nano_carbon']:['handwash','prevent','reset','fill_gloss','standard','premium'];
 function orderedCourses(m){return groupOrder(m).map(k=>[k,m.courses[k]]).filter(([,c])=>c.active!==false);}
 const min=o=>Math.min(...Object.values(o.prices));
 const row=(name,desc,amount)=>'<div class="service-row"><h4>'+esc(name)+'</h4><p>'+esc(desc)+'</p><strong>'+yen(amount)+'円〜</strong></div>';
 function summary(menu){
  const m=validate(menu),cs=orderedCourses(m),opts=options(m);
  const wash=cs.filter(([,c])=>c.bookingMode==='direct'),coat=cs.filter(([,c])=>c.bookingMode==='consult');
  const section=(id,title,body)=>'<section class="service-group" aria-labelledby="'+id+'"><h3 id="'+id+'">'+esc(title)+'</h3>'+body+'</section>';
  const courseRows=arr=>arr.map(([,c])=>row(c.name,c.recommendedFor,min(c))).join('');
  const groups=[['ガラスケア','研磨・撥水コート。'],['車内清掃','素材に合わせた車内クリーニング。'],['未塗装樹脂ケア','状態と面積を確認して保護・リフレッシュ。'],['ホイールケア','4本の洗浄・コーティング。']];
  const extras=groups.map(([g,d])=>{const a=opts.filter(o=>o.group===g);return a.length?row(g,d,Math.min(...a.map(min))):'';}).join('');
  return section('wash-heading','洗車・メンテナンス',courseRows(wash))+section('coat-heading',heading(m),courseRows(coat))+section('option-heading','オプション',extras);
 }
 function detail(menu){
  const m=validate(menu),isNew=m.version===NEXT,cs=orderedCourses(m),opts=options(m);
  function card(key,c){
   const direct=c.bookingMode==='direct',dur=c.durabilityMonths;
   const alias=isNew?({gloss:'fill_gloss',resin:'premium',nano_carbon:'standard'})[key]:({fill_gloss:'gloss',premium:'resin',standard:'nano_carbon'})[key];
   const notes=[];
   if(!direct)notes.push('下地処理込みの完成価格です。本格研磨は原則別料金です。');
   if(key==='gloss'||key==='fill_gloss')notes.push('微細な傷の見え方を整える施工です。深い傷の除去を目的としません。');
   if(isNew&&['resin','nano_carbon'].includes(key))notes.push('鉄粉除去は状態に応じた追加オプションです。');
   if(dur)notes.push('耐久目安：'+dur[0]+'〜'+dur[1]+'か月（保管・使用環境、定期メンテナンスにより異なります。保証期間ではありません）。');
   return '<article class="card" data-menu="'+esc(key)+'">'+(alias?'<span id="'+esc(alias)+'"></span>':'')+'<span class="tag">'+(direct?'WASH &amp; MAINTENANCE':'COATING / 下地処理込み')+'</span><h3 id="'+esc(key)+'">'+esc(c.name)+'</h3><p><b>こんな方におすすめ</b><br>'+esc(c.recommendedFor)+'</p>'+priceGrid(SIZES,c.prices)+'<details open><summary>施工内容</summary><ul>'+ (c.includes||[]).map(v=>'<li>'+esc(v)+'</li>').join('')+'</ul></details>'+ (notes.length?'<p class="muted">'+notes.map(esc).join('<br>')+'</p>':'')+'<a class="route" href="'+(direct?BOOK:LINE)+'">'+(direct?'予約フォームから予約する':'公式LINEで事前相談 → 予約確定')+'</a></article>';
  }
  const wash=cs.filter(([,c])=>c.bookingMode==='direct'),coat=cs.filter(([,c])=>c.bookingMode==='consult');
  const groups=['研磨','外装ケア','ガラスケア','未塗装樹脂ケア','車内清掃','ホイールケア'];
  const extra=groups.map(g=>{
   const items=opts.filter(o=>o.group===g);if(!items.length)return '';
   return '<section class="card"><h3>'+esc(g)+'</h3>'+items.map(o=>'<h4>'+esc(o.name)+'</h4>'+priceGrid(o.keys,o.prices)).join('')+(g==='未塗装樹脂ケア'&&isNew?'<p class="muted">面積区分は車両サイズではなく実際の樹脂部分の面積・状態をRADが確認してご案内します。事前にご相談ください。</p>':'')+'</section>';
  }).join('');
  return '<h2>洗車・メンテナンス</h2>'+wash.map(([k,c])=>card(k,c)).join('')+'<h2>'+esc(heading(m))+'</h2><p>'+(isNew?'GLOSSは艶・美観を整えるプラン。RESINとNANO CARBONは保護方式が異なる同格の長期保護プランです。':'傷埋め・艶出し系と、硬化型の2系統。下地処理を含む総額でご案内します。')+'</p>'+coat.map(([k,c])=>card(k,c)).join('')+'<h2>綺麗を維持する利用サイクル</h2><p>普段は手洗い洗車、3か月を目安に予防メンテナンス。通常の洗車で落ちない水ジミや蓄積汚れにはリセットメンテナンスをご案内します。保管環境・洗車頻度・状態に合わせてご提案します。</p><p>コーティング施工後も定期的な洗車とメンテナンスをおすすめします。</p><h2>追加メニュー</h2>'+extra+'<p class="muted">'+(isNew?'GLOSSには標準鉄粉除去が含まれます。研磨には鉄粉除去済みの下地が必要です。GLOSSと2工程研磨の組み合わせは個別見積となります。':'コーティングには鉄粉除去が含まれます。')+'研磨・コーティングは事前に公式LINEでご相談ください。</p>';
 }
 async function load(){
  const r=await fetch(API,{cache:'no-store'});if(!r.ok)throw Error('料金API未取得');return validate((await r.json()).menu);
 }
 async function mount(container,status,kind){
  try{
   const menu=await load();
   const html=kind==='detail'?detail(menu):summary(menu);
   container.innerHTML=html;
   status.textContent='予約システムと同じ料金マスターを表示しています。';
   if(kind==='detail'&&location.hash){const el=document.getElementById(decodeURIComponent(location.hash.slice(1)));if(el)el.scrollIntoView();}
  }catch(_){
   container.replaceChildren();
   status.textContent='現在、最新料金を取得できません。公式LINEから料金・施工内容をご確認ください。';
  }
 }
 return {validate,summary,detail,load,mount};
});
