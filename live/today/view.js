/* All labels for the unlocked screen come from the private book. */
(function(root){
'use strict';
const M=root.CanyonMarket,$=id=>document.getElementById(id);
const str=x=>String(x).replace(/[&<>"']/g,s=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[s]));
const n=(x,d=0)=>Number.isFinite(x)?x.toLocaleString('en-US',{minimumFractionDigits:d,maximumFractionDigits:d}):'—';
const money=v=>Number.isFinite(v)?'¥'+n(v,2):'—';
const px=(v,d=2)=>v>0?n(v,d):'—';
const pct=(v,d=2)=>Number.isFinite(v)?(v>0?'+':'')+n(v,d)+'%':'—';
const vs=(v,c,d=2)=>v&&c?pct((v/c-1)*100,d):'—';
const num=(x,m=2)=>Math.round((x+Number.EPSILON)*10**m)/10**m;
const row=(label,val,em='')=>'<div class="line '+em+'"><span>'+label+'</span><b>'+val+'</b></div>';
const hint=(s,cls='')=>'<p class="hint '+cls+'">'+s+'</p>';
const panel=(title,tag,body,kind='')=>'<article class="'+kind+'"><div class="title"><h2>'+title+'</h2><small>'+tag+'</small></div>'+body+'</article>';
const spec=(a,b,c)=>'<div class="tr"><span>'+a+'</span><span>'+b+'</span><b>'+c+'</b></div>';
const block=(arr,a,b,c)=>'<div class="gridtable">'+spec(a,b,c)+arr.map(x=>spec(...x)).join('')+'</div>';
const stat=(k,v)=>'<div><small>'+k+'</small><strong>'+v+'</strong></div>';
const status=(v,cls='')=>'<div class="status '+cls+'">'+v+'</div>';
root.CanyonPlan={open(P,A,storage){
 const T=P.i,R=P.rules;
 const share=T[0],unit=T[1],pr=T[2],qLabel=T[3],amount=T[4],after=T[5],quote=T[6],nominal=T[7];
 const names={'601398':T[8],'501300':T[9],'601225':T[10],'688012':T[11],'513310':T[12],'513300':T[13]};
 const boxes=['601225','688012','513310','513300','601398','501300'];
 let feed={q:{},h:{},charts:{}},last=0,fetching=false,invalid=false,request=0;
 let today=()=>M.context(P,M.clock()),lastKey='',focusDay=today().day;
 $('scope').textContent=T[14];$('lock').textContent=T[15];
 $('footer').textContent=T[16];
 document.title=T[17];
 function snapshot(c){
  if(!c.known&&!c.off){
   const lastDay=(feed.h?.cn||[]).filter(r=>r.d<c.day).at(-1)?.d;
   if(lastDay&&lastDay<=c.prev&&Date.parse(c.day)-Date.parse(lastDay)<12*86400000)c.prev=lastDay;
  }
  const q={...feed.q};let stale=false;
  for(const id of boxes){
   if(!q[id]&&c.prev===P.anchor&&c.pre){
    const raw=P.base[id];q[id]={date:raw[1],last:raw[0],prev:null,vol:0,time:'15:00',source:'OpenD'};
   }
   if(!M.ready(q[id],c)&&!M.ref(q[id],c))stale=true;
  }
  const market=id=>M.ready(q[id],c)?q[id].last:M.ref(q[id],c);
  const prev=id=>M.ref(q[id],c),coalRef=prev('601225'),aRef=prev('688012');
  const trigger=M.lowPrice(coalRef),strong=aRef?num(aRef+.01):0;
  const tape=M.inspect(c,q,feed.charts,trigger,strong);
  const isCurrent=A.verified===c.day, eligible=!c.off&&c.slot>=0&&!c.done;
  const calendar=c.known||M.ready(q['601225'],c);
  const sameT=A.tDate===c.day,qty=sameT?A.tQty:0,sold=sameT?A.tSold:0;
  const holding=A.lotQty>0&&A.lot,already=A.used===c.day||holding;
  const reserve=A.reserve&&!already?R.short:0;
  const free=Math.max(0,A.cash-A.keep-A.fee-reserve);
  const rank=M.ranks(P,feed.h,c.prev);
  return {c,q,market,prev,trigger,strong,coalRef,aRef,tape,stale,isCurrent,eligible,calendar,sameT,qty,sold,holding,already,reserve,free,rank};
 }
 function heading(d){
  const {c,q,eligible,isCurrent}=d;
  const slots=[T[18],T[19],T[20]];
  const txt=c.off?T[21]:c.slot<0?T[22]:c.done?T[23]:slots[c.slot]+T[24];
  let h='<div class="title"><div class="eyebrow">'+c.day+'　 /　'+T[25]+' '+c.hm+'</div><button id="refresh" '+(fetching?'disabled':'')+'>'+(fetching?T[26]:T[27])+'</button></div>';
  h+='<h1>'+T[28]+' <em>'+txt+'</em></h1>';
  h+='<div class="slots">'+slots.map((s,i)=>'<span class="'+(i===c.slot&&!c.off?'now':'')+'"><b>'+M.hm(R.slot[i])+'</b>'+s+'</span>').join('')+'</div>';
  const live=q['601225'],asof=live?live.date.slice(5)+' '+live.time:T[29];
  h+='<div class="asof"><span>'+T[30]+asof+'</span><span>'+T[31]+str(A.verified.slice(5))+' '+str(A.note)+'</span></div>';
  h+='<nav class="jump" aria-label="Sections">'+(eligible?'<a href="#coal">'+T[32]+'</a><a href="#semis">'+T[33]+'</a><a href="#nas">'+T[34]+'</a>':'')+'<a href="#edit" id="editLink">'+T[35]+' ↘</a></nav>';
  if(storage.warning)h+=status(T[36],'warn');
  if(invalid)h+=status(T[37],'warn');
  if(!eligible)h+=status(c.off?T[38]:c.done?T[39]:T[40]);
  else{
   if(!d.calendar)h+=status(T[41],'warn');
   if(!isCurrent)h+=status(T[42],'warn');
   if(d.stale||!c.pre&&!M.ready(live,c)||live?.source==='OpenD')h+=status(T[43],'warn');
  }
  return h;
 }
 function sale(d){
  const {c,q}=d,initial=c.day===P.session,remaining=A.bank+A.bond;
  if(!initial||!remaining){
   if(!initial&&remaining)return panel(T[44],after,hint(T[45]+P.session+T[46]));
   return initial?panel(T[47],T[48],hint(T[49])):'';
  }
  const early=c.minute<R.sale[1];
  let h=hint(early?T[50]:c.slot===2?T[51]:T[52],'leadline');
  let total=0;
  for(const [id,qty,unitName] of [['601398',A.bank,share],['501300',A.bond,unit]]){
   if(!qty)continue;
   const list=P.orders.filter(r=>r[0]===id),orig=list.reduce((t,r)=>t+r[1],0);
   const fixed=early&&qty===orig;
   const last=M.ready(q[id],c)&&q[id].bid>0?q[id].bid:d.market(id);
   const groups=fixed?list:[[id,qty,last]];const dig=id==='601398'?2:3;
   let gross=0;
   const table=groups.map(([,u,v])=>{
    gross+=u*v;
    return [px(v,dig)+'<small>'+vs(v,d.prev(id))+'</small>',n(u)+unitName,v?money(u*v):'—'];
   });
   h+='<div class="sub">'+names[id]+' <small>'+id+'</small><b>'+n(qty)+unitName+'</b></div>';
   h+=block(table,fixed?T[53]:T[54],qLabel,nominal);
   if(fixed)total+=gross;
  }
  if(early&&total&&A.bank===P.init.bank&&A.bond===P.init.bond)h+=row(T[55],money(total),'em');
  h+=hint(T[56]);
  return panel(T[57],early?T[58]:T[59],h);
 }
 function carry(d){
  const {c}=d;let h='';
  if(d.holding){
   const id=A.lot,qty=A.lotQty,unitName=id==='688012'?share:unit;
   const due=c.day>A.lotDate;
   h+=row(names[id]+' '+id,n(qty)+unitName,'em')+row(T[60],money(qty*A.lotCost));
   h+=row(T[61],d.market(id)?money(qty*d.market(id)):'—');
   h+=hint(due?T[62]:T[63]);
  }
  if(A.tDate<c.day&&A.tQty>A.tSold)h+=status(T[64]+n(A.tQty-A.tSold)+share+T[65],'warn');
  return h?panel(T[66],T[48],h):'';
 }
 function tPlan(d){
  const {q,c,trigger,coalRef,qty,sold}=d,k=q['601225'];
  const today=M.ready(k,c),op=today?k.open:0,yes=op&&M.lowPrice(coalRef)>=op;
  const now=c.minute,active=qty>sold,old=A.tDate<c.day&&A.tQty>A.tSold;
  const buyMax=op&&yes?op:trigger,exit=M.take(buyMax);
  let flag=c.pre?T[67]:!op?T[68]:!yes?T[69]:T[70];
  const can=trigger&&buyMax?Math.min(R.t,Math.floor(A.coal/200)*100,Math.floor(Math.max(0,A.cash-Math.max(0,A.keep-R.t*trigger)-A.fee)/(100*buyMax))*100):0;
  const size=A.cash>=A.keep&&A.coal>=R.t*2&&can>=R.t&&!old?R.t:0;
  let h=row(T[71],px(trigger)+'　'+vs(trigger,coalRef),'em');
  if(op)h+=row(T[72],px(op)+'　'+vs(op,coalRef));
  if(qty){
   flag=active?T[73]:T[74];
   h+=row(T[75],n(qty)+' / '+n(sold)+share);
   if(active){
    h+=row(T[76],n(qty-sold)+share,'em');
    if(yes)h+=row(T[77],px(exit)+' ｜ '+money(exit*(qty-sold)));
    h+=status(T[78],'warn');
   }
  }else if(c.pre||yes&&now<=571){
   h+=row(T[79],n(size)+share+' ｜ '+money(size*buyMax));
   if(size)h+=row(c.pre?T[80]:T[81],px(exit)+' ｜ '+money(exit*size));
   const first=firstMinuteBar(d),touch=first&&first.high>=exit;
   if(yes&&now===571&&(!first||!first.high||first.vol<R.tMin||touch))h+=status(T[82],'warn');
   h+=hint(T[83]+n(R.tMin)+share+T[84]);
  }else h+=hint(!yes?T[85]:T[86]);
  return '<div id="coal" class="anchor">'+panel(T[87],flag,h)+'</div>';
 }
 function firstMinuteBar(d){return feed.charts['601225']?.bars.find(b=>b.m===571)}

 function semis(d){
  const {c,q,tape:x,strong,trigger,coalRef,aRef}=d;
  const codes={idle:T[88],stale:T[89],waiting:T[90],review:T[91],weak:T[92],late:T[93],passed:T[94],pending:T[95],window:T[96]};
  const et=q['513310'],fresh=M.ready(et,c);
  const prevNav=et?.nav||((c.day===P.session&&c.pre)?P.nav:0);
  const useEstimate=fresh&&!!et.estimate,nav=useEstimate?et.estimate:prevNav;
  const limit=M.alertPrice(nav||0,R.reminder),aLimit=R.short/R.minA;
  const yr=strong&&strong<=aLimit,top=x.ap?Math.min(aLimit,x.ap):aLimit;
  const budget=A.reserve&&!d.already?Math.max(0,Math.min(R.short,A.cash-A.keep-A.fee)):0;
  const qty=yr?R.minA:0,etQty=limit>0?Math.floor(Math.round(budget*1000)/Math.round(limit*1000)/100)*100:0;
  let h=row(T[97],px(trigger)+'　'+vs(trigger,coalRef),'em');
  if(x.m && !d.already){
   h+=row(T[98],M.hm(x.m)+'　'+px(x.ap)+'　'+vs(x.ap,aRef));
   if(x.entry<=896)h+=row(T[99],M.hm(x.fund)+' → '+M.hm(x.entry));
   if(c.day===P.session&&x.fund<M.min(R.halt))h+=hint(T[100],'warn');
  }
  if(x.code==='review')h+=status(T[101],'warn');
  else if(['passed','late','weak'].includes(x.code)||d.already)h+=status(d.already?T[102]:T[103]);
  h+='<div class="sub">'+names['688012']+' <small>688012</small><b>'+T[104]+'</b></div>';
  h+=row(T[105],'≥ '+px(strong)+'　'+vs(strong,aRef,4));
  h+=row(T[106],px(aLimit)+'　'+vs(aLimit,aRef));
  const inactive=['passed','weak','late','stale','review'].includes(x.code);
  if(!inactive&&!d.already&&yr&&(!x.ap||x.ap>=strong)){
   h+=row(T[107],n(qty)+share+' ｜ '+money(top*qty));
   if(!x.m)h+=hint(T[108]+px(strong)+T[109]+n(qty)+share+T[110]+money(strong*qty)+T[111]);
   if(budget<qty*strong)h+=hint(T[112],'warn');
   else if(budget<qty*top)h+=hint(T[113],'warn');
  }
  h+=hint(T[114]);
  h+='<div class="sub">'+names['513310']+' <small>513310</small><b>'+T[115]+'</b></div>';
  h+=row(useEstimate?T[116]:T[117],limit?px(limit,3)+'　'+vs(limit,d.prev('513310')):'—');
  if(nav&&d.market('513310'))h+=row(useEstimate?T[118]:T[119],px(nav,4)+'　'+vs(d.market('513310'),nav));
  const hypo=limit?Math.floor(R.short*1000/Math.round(limit*1000)/100)*100:0;
  if(hypo&&!d.already&&!inactive)h+=row(T[120],n(hypo)+unit+' ｜ '+money(limit*hypo));
  if(!d.already&&!inactive&&etQty<hypo)h+=row(T[121],n(etQty)+unit+' ｜ '+money(etQty*limit));
  h+=hint(T[122]);
  h+=hint(T[123],'note');
  return '<div id="semis" class="anchor">'+panel(T[124],d.already?T[125]:codes[x.code],h)+'</div>';
 }
 function allocation(d){
  const {c,market,rank}=d;
  const cp=market('601225'),np=market('513300'),nv=A.nas*np,cv=A.coal*cp;
  let h=row(T[126],money(A.cash))+row(T[127],money(A.keep))+row(T[128],money(d.reserve)+' / '+money(A.fee));
  h+=row(T[129],money(d.free),'em');
  if(c.day===P.session&&c.minute<630)h+=status(T[130],'warn');
  if(!rank)h+=status(T[131],'warn');
  else h+=hint(T[132]+n(rank.val,1)+'　·　'+T[133]+(100-rank.goal)+'% / '+rank.goal+'%'+(M.zone(rank.prior)===rank.goal?T[134]:T[135]));
  const x=rank?M.allocation(cp,A.coal,np,A.nas,d.free,rank.goal):null;
  if(x){
   h+=row(T[136],n(x.before,2)+'%');
   h+=row(T[137],n(x.need)+unit+' ｜ '+money(x.full));
   h+=row(T[138],n(x.qty)+unit+' ｜ '+money(x.cost),'em');
   if(x.qty)h+=row(T[139],n(x.after,2)+'%');
   if(c.day===P.session&&c.pre&&A.note==='06:30'&&A.bank===P.init.bank&&A.bond===P.init.bond){
    const example=A.cash+P.orders.filter(r=>r[0]==='501300').reduce((s,r)=>s+r[1]*r[2],0);
    const y=M.allocation(cp,A.coal,np,A.nas,example-A.keep-A.fee-d.reserve,rank.goal);
    h+=hint(T[140]+money(example)+T[141]+n(y.qty)+unit+' ｜ '+money(y.cost)+T[142]+n(y.after,2)+'%'+T[143],'note');
   }
  }
  const et=d.q['513300'],nav=et?.nav||(c.day===P.session?P.nasBook:0);
  if(nav&&np)h+=row(T[144],vs(np,nav));
  h+=hint(T[145]);
  return '<div id="nas" class="anchor">'+panel(T[146],T[147],h)+'</div>';
 }
 function portfolio(d){
  const rows=[];
  for(const [k,qty,u] of [['601225',A.coal,share],['513300',A.nas,unit],['601398',A.bank,share],['501300',A.bond,unit]]){
   if(qty<=0)continue;const val=d.market(k);
   rows.push([names[k]+'<small>'+k+'</small>',n(qty)+u,val?money(qty*val):'—']);
  }
  if(!rows.length)return '';
  return panel(T[148],str(A.verified),block(rows,T[149],qLabel,T[61])+hint(T[150]));
 }
 function closing(d){
  if(!d.c.done||d.c.off)return '';
  let h=hint(T[151]);
  if(d.c.day===P.session)h+=row(T[152],n(A.bank)+share+' / '+n(A.bond)+unit);
  h+=row(T[153],n(d.qty)+' / '+n(d.sold)+share);
  if(d.qty>d.sold)h+=status(T[154]+n(d.qty-d.sold)+share,'warn');
  h+=row(T[126],money(A.cash));
  return panel(T[155],str(A.verified)+' '+str(A.note),h);
 }
 function ticker(d){
  const {q,c,prev}=d;
  const grid=boxes.map(id=>{
   const a=q[id],live=M.ready(a,c),r=prev(id),v=live?a.last:r;
   const stamp=live?a.time:r?(c.pre?T[156]:T[157]):T[158];
   return [names[id]+'<small>'+id+'</small>',px(v,id.startsWith('5')?3:2)+'<small>'+stamp+'</small>',live?vs(v,r):'—'];
  });
  const h=block(grid,T[149],T[159],T[160])+hint(T[161]);
  return panel(T[162],last?T[163]+M.clock(last).hm:'—',h);
 }
 function render(){
  const d=snapshot(today()),{c}=d;
  $('top').innerHTML=heading(d);
  const pieces=d.eligible?(c.slot===2?[carry(d),tPlan(d),sale(d),semis(d),allocation(d)]:c.slot===1?[carry(d),sale(d),tPlan(d),semis(d),allocation(d)]:[carry(d),sale(d),tPlan(d),semis(d),allocation(d)]):[carry(d),closing(d)];
  $('body').innerHTML=pieces.join('')+portfolio(d);
  $('tail').innerHTML=ticker(d)+hint(T[164]);
  $('refresh').onclick=()=>refresh(true);
  $('editLink').onclick=e=>{e.preventDefault();$('editor').open=true;$('edit').scrollIntoView({block:'start'})};
 }

 function editor(){
  const field=(k,label,precision=0)=>'<label>'+label+'<input name="'+k+'" required inputmode="'+(precision?'decimal':'numeric')+'" value="'+str(A[k])+'" type="number" min="0" max="999999999" step="'+(precision?10**-precision:1)+'"></label>';
  const check=(k,label,yes)=>'<label class="check"><input type="checkbox" name="'+k+'" '+(yes?'checked':'')+'>'+label+'</label>';
  const date=(k,label)=>'<label>'+label+'<input type="date" name="'+k+'" value="'+str(A[k])+'" max="'+today().day+'"></label>';
  const options=[['',T[165]],['688012',names['688012']],['513310',names['513310']]].map(x=>'<option value="'+x[0]+'" '+(A.lot===x[0]?'selected':'')+'>'+x[1]+'</option>').join('');
  const content='<details id="editor"><summary>'+T[166]+'</summary>'+hint(T[167])+
  '<form id="holdings" autocomplete="off"><div class="fields">'+field('cash',T[168],2)+field('keep',T[169],2)+field('coal',T[170])+field('nas',T[171])+field('bank',T[172])+field('bond',T[173])+field('fee',T[174],2)+'</div>'+check('reserve',T[175]+money(R.short),A.reserve)+
  hint(T[176])+
  '<h3>'+T[87]+'</h3><div class="fields">'+field('tQty',T[177])+field('tSold',T[178])+date('tDate',T[179])+'</div>'+
  '<h3>'+T[180]+'</h3><div class="fields"><label>'+T[181]+'<select name="lot">'+options+'</select></label>'+field('lotQty',T[182])+field('lotCost',T[183],3)+date('lotDate',T[179])+'</div>'+
  check('used',T[184],A.used===today().day)+
  '<p role="status" id="message"></p><button type="submit" class="primary">'+T[185]+'</button></form></details>';
  $('edit').innerHTML=content;
  $('holdings').onsubmit=async e=>{
   e.preventDefault();
   const c=today(),form=e.target,fd=new FormData(form),v={...A},err=msg=>{$('message').textContent=msg};
   if(invalid||focusDay!==c.day)return err(T[186]);
   for(const k of ['cash','keep','coal','nas','bank','bond','fee','tQty','tSold','lotQty','lotCost']){
    v[k]=Number(fd.get(k));if(!Number.isFinite(v[k])||v[k]<0)return err(T[187]);
   }
   if(v.tSold>v.tQty)return err(T[188]);
   v.tDate=v.tQty?(fd.get('tDate')||c.day):'';
   v.reserve=fd.has('reserve');v.verified=c.day;v.note=c.hm;v.lot=fd.get('lot');
   v.lotDate=v.lotQty?(fd.get('lotDate')||c.day):'';
   if(v.lotDate>c.day||v.tDate>c.day)return err(T[189]);
   if(v.lotQty&&(!v.lot||!v.lotCost))return err(T[190]);
   if(!v.lotQty){v.lot='';v.lotCost=0}
   v.used=fd.has('used')||v.lotDate===c.day?c.day:'';
   try{await storage.save(v)}catch(_){return err(T[191])}
   A=v;editor();render();$('editor').open=false;
   const m=document.createElement('p');m.textContent=T[192]+c.hm;m.className='saved';$('top').prepend(m);
   window.scrollTo({top:0,behavior:'instant'});
  }
 }
 async function refresh(force=false){
  if(document.hidden||fetching)return;
  const c=today(),key=[c.day,c.slot,c.pre,c.done,c.hm].join('|');
  if(c.day!==focusDay){
   if($('editor').open)invalid=true;
   else{focusDay=c.day;editor()}
   feed={q:{},h:{},charts:{}};last=0;
  }
  if(!force&&lastKey===key&&last)return;
  lastKey=key;
  if(!force&&(c.off||c.pre||c.mid||c.done)&&Date.now()-last<285000&&![420,720,870,900].includes(c.minute)){render();return}
  const id=++request;fetching=true;render();
  try{
   const result=await M.load(P,c);
   if(id===request&&today().day===c.day){feed=result;last=Date.now()}
  }catch(_){feed={q:{},charts:{},h:{}}}
  finally{fetching=false;render()}
 }
 editor();refresh(true);
 window.addEventListener('storage',e=>{if(e.key===storage.tag){invalid=true;render()}});
 document.addEventListener('visibilitychange',()=>{if(!document.hidden)refresh(true)});
 window.addEventListener('pageshow',e=>{if(e.persisted)location.reload()});
 window.addEventListener('focus',()=>{if(Date.now()-last>15000)refresh(true)});
 // Only the visible page redraws. Nothing runs once this document is closed.
 const tick=()=>{setTimeout(()=>{if(!document.hidden)refresh();tick()},60100-Date.now()%60000)};
 tick();
}};
})(window);
