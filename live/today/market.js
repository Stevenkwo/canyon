/* Read-only market calculations. All dates refer to Asia/Shanghai. */
(function(root){
'use strict';
const clock=(now=Date.now())=>{
 const stamp=new Date(now+28800000),iso=stamp.toISOString(),m=stamp.getUTCHours()*60+stamp.getUTCMinutes();
 return {day:iso.slice(0,10),hm:iso.slice(11,16),minute:m,wd:stamp.getUTCDay(),epoch:now};
};
const min=h=>Number(h.slice(0,2))*60+Number(h.slice(-2));
const hm=n=>String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
const dateFrom=s=>s.slice(0,4)+'-'+s.slice(4,6)+'-'+s.slice(6,8);
const shift=(day,n)=>new Date(Date.parse(day+'T00:00:00Z')+86400000*n).toISOString().slice(0,10);
function weekday(day){let d=new Date(day+'T00:00:00Z').getUTCDay();return d>0&&d<6}
const step=(m,n)=>{while(n-->0)m=m===690?781:m+1;return m};
function context(p,t){
 const m=t.minute,week=weekday(t.day),known=t.day<=p.dateType&&t.day>=p.calendar[0];
 let prev=shift(t.day,-1),next=shift(t.day,1);
 if(known){prev=p.calendar.filter(x=>x<t.day).pop()||prev;next=p.calendar.find(x=>x>t.day)||null}
 else{while(!weekday(prev))prev=shift(prev,-1);next=null}
 const off=!week||known&&!p.calendar.includes(t.day);
 const slot=p.rules.slot.filter(x=>m>=x).length-1;
 return {...t,prev,next,off,known,slot,pre:m<570,live:m>=570&&m<=690||m>=780&&m<900,done:m>=900,mid:m>690&&m<780};
}
const price=x=>Number.isFinite(Number(x))&&Number(x)>0?Number(x):0;
function quotes(raw){
 const out={};
 for(const match of raw.matchAll(/v_sh(\d{6})="([^"]*)"/g)){
  const f=match[2].split('~'),s=f[30]||'',id=match[1];
  if(f[2]!==id||!/^\d{14}$/.test(s)||!price(f[3])||!price(f[4]))continue;
  const date=dateFrom(s),time=s.slice(8,10)+':'+s.slice(10,12);
  const last=+f[3],estimate=price(f[78]);
  const checked=estimate&&Number.isFinite(+f[77])&&Math.abs((last/estimate-1)*100-Number(f[77]))<0.07;
  out[id]={date,time,last,prev:+f[4],open:price(f[5]),high:price(f[33]),low:price(f[34]),vol:price(f[6]),bid:price(f[9]),ask:price(f[19]),nav:price(f[81]),estimate:checked?estimate:0,source:'Tencent'};
 }
 return out;
}
function rows(j,code,day){
 const a=j.data;if(!a||a.code!==code||!Array.isArray(a.trends))return null;
 let x=[];
 for(const s of a.trends){
  const r=s.split(','),t=r[0];
  if(!t.startsWith(day+' '))continue;
  const m=min(t.slice(11,16));if(m<570||m>900||(m>690&&m<781))continue;
  x.push({m,open:+r[1],px:+r[2],high:+r[3],low:+r[4],vol:(+r[5])*100});
 }
 return x.length?{bars:x,complete:true,prev:price(a.preClose)}:null;
}
function qqrows(j,code,day){
 const d=j.data?.['sh'+code]?.data;
 if(!d||dateFrom(d.date)!==day)return null;
 let cumulative=0,x=[];
 for(const s of d.data){
  const [k,v,n]=s.split(' '),m=min(k);
  if(m<570||m>900||(m>690&&m<781))continue;
  const vol=(Number(n)-cumulative)*(code==='688012'?1:100);cumulative=Number(n);
  x.push({m,px:+v,vol,high:null,low:null,open:m===570?+v:null});
 }
 return x.length?{bars:x,complete:false}:null;
}
function ready(q,c){
 if(!q||!q.last||!q.prev||q.date!==c.day||!q.vol||!q.open||min(q.time)<570)return false;
 const now=c.minute,hm=min(q.time);
 if(hm>now+1)return false;
 if(now>=900)return hm>=900;
 if(c.mid||now===780)return hm>=689;
 return hm>=now-4;
}
function ref(q,c){
 if(!q||!q.last||q.date>c.day)return 0;
 if(!c.known&&q.date<c.day&&q.date>=shift(c.day,-8)&&min(q.time)>=900)return q.last;
 if(q.date===c.day&&q.prev>0)return q.prev;
 if(q.date===c.prev&&min(q.time)>=900)return q.last;
 return 0;
}
function lowPrice(ref){return Math.floor(Math.round(ref*100)*97/100)/100}
function take(open){return Math.ceil(Math.round(open*100)*102/100)/100}
function alertPrice(nav,pct){return Math.floor(Math.round(nav*10000)*(100+pct)/1000)/1000}
function cross(r,limit){return r>0&&Math.round(r*100)<=Math.round(limit*100)}
function inspect(c,q,charts,threshold,afloor){
 if(c.off||c.slot<0||c.done||c.pre)return {code:'idle'};
 const coal=q['601225'],a=q['688012'];
 if(!c.known&&!ready(coal,c))return {code:'stale'};
 if(!threshold||!afloor||!ready(coal,c)||!ready(a,c))return {code:'stale'};
 const cc=charts['601225'],aa=charts['688012'];
 let hit;
 if(cross(coal.open,threshold))hit={m:570,ap:a.open};
 else if(coal.low>threshold+1e-6)return {code:'waiting'};
 else if(!cc?.complete||!aa)return {code:'review'};
 else {
  if(Math.abs(cc.prev-coal.prev)>.005||aa.prev&&Math.abs(aa.prev-a.prev)>.005)return {code:'review'};
  let expected=570;
  for(const b of cc.bars){
   if(b.m>c.minute)break;
   if(b.m!==expected||!Number.isFinite(b.vol)||b.vol<0||b.vol&&!(b.low>0&&b.high>=b.low))return {code:'review'};
   expected=step(expected,1);
   if(b.vol>0&&cross(b.low,threshold)){
    const z=aa.bars.find(x=>x.m===b.m&&x.vol>0);
    if(!z||!(z.px>0))return {code:'review'};
    hit={m:b.m,ap:z.px};break;
   }
  }
  if(!hit)return {code:'review'};
 }
 const fund=step(hit.m,1),entry=step(hit.m,2),extra={...hit,fund,entry};
 if(hit.ap+1e-7<afloor)return {code:'weak',...extra};
 if(entry>896)return {code:'late',...extra};
 if(c.minute>entry)return {code:'passed',...extra};
 return {code:c.minute<entry?'pending':'window',...extra};
}
function allocation(coal,shares,etf,held,free,pct){
 const cv=Math.round(coal*1000)*shares,e=Math.round(etf*1000);
 if(!(cv>0&&e>0&&pct>0&&pct<100&&held>=0&&isFinite(free)))return null;
 const unit=(100-pct)*e*100;
 const need=Math.max(0,Math.ceil((pct*cv-(100-pct)*held*e)/unit)*100);
 const qty=Math.min(need,Math.floor(Math.max(0,Math.round(free*1000))/(100*e))*100);
 const w=n=>100*e*(held+n)/(cv+e*(held+n));
 return {need,qty,cost:qty*e/1000,full:need*e/1000,before:w(0),after:w(qty)};
}
function zone(pct){return pct<=20?10:pct>=80?70:40}
function ranks(p,hist,last){
 const R=p.rank,X=R.c.slice(),Y=R.q.slice(),sp=R.sp.slice();
 let val=R.close,prior=R.prior,d=p.anchor;
 if(last<p.anchor)return null;
 if(last===p.anchor)return {d,val,prior,goal:zone(val)};
 const cn=hist.cn||[],us=hist.us||[];
 if(!cn.some(r=>r.d===p.anchor)||!us.some(r=>r.d===p.anchor&&Math.abs(r.p-R.us)<.01))return null;
 const tail=cn.filter(r=>r.d>p.anchor&&r.d<=last);
 if(!tail.length||tail.at(-1).d!==last)return null;
 for(const r of tail){
  const z=us.filter(x=>x.d<r.d).at(-1);
  if(!z||z.d<shift(r.d,-6)||d>=r.d||!(r.ratio>0.8&&r.ratio<1.21&&z.p>0))return null;
  if(p.calendar.some(x=>x>d&&x<r.d))return null;
  X.push(X.at(-1)*r.ratio);Y.push(z.p);
  const i=X.length-1;
  let a=0,b=0,xy=0,xx=0;
  for(let k=i-89;k<=i;k++){
   const x=Y[k]/Y[k-1]-1,y=X[k]/X[k-1]-1;a+=x;b+=y;xy+=x*y;xx+=x*x;
  }
  const beta=(xy-a*b/90)/(xx-a*a/90);
  const value=X[i]/X[i-42]-1-beta*(Y[i]/Y[i-42]-1);
  if(!Number.isFinite(value))return null;
  sp.push(value);prior=val;val=sp.slice(-500).filter(x=>x<value).length/5;d=r.d;
 }
 return {d,val,prior,goal:zone(val)};
}
function history(json,sym,isUS,source){
 const out=[];
 if(source==='em'){
  if(!json.data?.klines||json.data.code!==(isUS?'QQQ':'601225'))return [];
  for(const v of json.data.klines){
   const row=v.split(','),d=row[0],p=price(row[2]),base=p-Number(row[9]);
   if(!p||!base||!Number.isFinite(base))return [];
   out.push({d,p,ratio:p/base});
  }
 }else{
  const q=json.data?.[sym],bars=q?.day||q?.qfqday||[];
  for(const r of bars){
   const p=price(r[2]);if(!p)return [];
   out.push({d:r[0],p,ratio:out.length?p/out.at(-1).p:1});
  }
 }
 return out;
}
async function req(url,type='json',delay=6000){
 const ac=new AbortController(),h=setTimeout(()=>ac.abort(),delay);
 try{
  const r=await fetch(url,{signal:ac.signal,credentials:'omit',cache:'no-store',redirect:'error',referrerPolicy:'no-referrer'});
  if(!r.ok)throw Error('HTTP');
  if(type==='text')return new TextDecoder('gb18030').decode(await r.arrayBuffer());
  return await r.json();
 }finally{clearTimeout(h)}
}
const cache={};
async function hist(p,c){
 const d=c.prev;
 if(d===p.anchor)return {};
 if(cache[d])return cache[d];
 async function one(us){
  const sym=us?'usQQQ.OQ':'sh601225';
  let rows=[];
  try{
   let k=us?'105.QQQ':'1.601225';
   rows=history(await req('https://push2his.eastmoney.com/api/qt/stock/kline/get?secid='+k+'&klt=101&fqt=0&beg='+p.anchor.replaceAll('-','')+'&end=20500101&lmt=1900&fields1=f1,f2,f3,f4,f5,f6&fields2=f51,f52,f53,f54,f55,f56,f57,f58,f59,f60,f61','json',3800),sym,us,'em');
  }catch(_){}
  if(!rows.some(x=>x.d===p.anchor)||!us&&!rows.some(x=>x.d===d)||us&&!(rows.at(-1)?.d>=shift(d,-6))){
   const api=us?'usfqkline':'fqkline';
   try{rows=history(await req('https://web.ifzq.gtimg.cn/appstock/app/'+api+'/get?param='+sym+',day,,,640,qfq'),sym,us,'qq')}catch(_){}
  }
  return rows;
 }
 const [cn,us]=await Promise.all([one(false),one(true)]);
 const h={cn,us};if(ranks(p,h,d))cache[d]=h;return h;
}
async function getMinute(id,c){
 if(id==='601225')try{
  const r=rows(await req('https://push2his.eastmoney.com/api/qt/stock/trends2/get?secid=1.'+id+'&fields1=f1,f2,f3,f4,f5,f6,f7,f8,f9,f10,f11&fields2=f51,f52,f53,f54,f55,f56,f57,f58&ndays=1&iscr=0&iscca=0','json',4200),id,c.day);
  if(r)return r;
 }catch(_){}
 try{return qqrows(await req('https://web.ifzq.gtimg.cn/appstock/app/minute/query?code=sh'+id),id,c.day)}catch(_){return null}
}
async function quoteSet(ids){
 let out={};
 try{out=quotes(await req('https://qt.gtimg.cn/q='+ids.map(x=>'sh'+x).join(',')+'&r='+Date.now(),'text',4600))}catch(_){}
 const missing=ids.filter(x=>!out[x]);
 if(missing.length){
  await Promise.all(missing.map(async id=>{
   try{
    const d=await req('https://web.ifzq.gtimg.cn/appstock/app/minute/query?code=sh'+id,'json',3500);
    const fields=d?.data?.['sh'+id]?.qt?.['sh'+id];
    if(!Array.isArray(fields)||fields[2]!==id)return;
    const got=quotes('v_sh'+id+'="'+fields.join('~')+'";');
    if(got[id])out[id]=got[id];
   }catch(_){}
  }));
 }
 return out;
}
async function load(p,c){
 const ids=Object.keys(p.base).filter(k=>/^\d{6}$/.test(k));
 const quoteTask=quoteSet(ids);
 const wantMinute=!c.off&&!c.pre&&!c.done;
 const [q,h,co,am]=await Promise.all([quoteTask,hist(p,c),wantMinute?getMinute('601225',c):null,wantMinute?getMinute('688012',c):null]);
 return {q,h,charts:{'601225':co,'688012':am}};
}
root.CanyonMarket={clock,context,quotes,ready,ref,hm,min,rows,qqrows,inspect,history,ranks,zone,step,price,lowPrice,take,alertPrice,allocation,load};
})(typeof window!=='undefined'?window:globalThis);
