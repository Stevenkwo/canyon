/* The access code never leaves this document. Only ciphertext is saved. */
(function(){
'use strict';
const $=id=>document.getElementById(id), bytes=s=>new TextEncoder().encode(s);
const read=s=>{if(!/^[A-Za-z0-9_-]+$/.test(s))throw Error();return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')+'='.repeat((4-s.length%4)%4)),c=>c.charCodeAt(0))};
const encode=x=>btoa(String.fromCharCode(...x)).replace(/\+/g,'-').replace(/\//g,'_').replace(/=+$/,'');
const opts=(iv,tag)=>({name:'AES-GCM',iv,additionalData:bytes(tag),tagLength:128});
let db,bookCache,generation=0;
async function store(mode,key){
 if(!globalThis.indexedDB)throw Error('unavailable');
 if(!db) db=await new Promise((resolve,reject)=>{
  const op=indexedDB.open('canyon.plan.v1',1);
  op.onupgradeneeded=()=>op.result.createObjectStore('view');
  op.onsuccess=()=>resolve(op.result);op.onerror=op.onblocked=()=>reject(Error('unavailable'));
 });
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('view',mode==='read'?'readonly':'readwrite'),s=tx.objectStore('view');
  const op=mode==='read'?s.get('key'):mode==='save'?s.put(key,'key'):s.delete('key');
  tx.oncomplete=()=>resolve(op.result);tx.onabort=tx.onerror=()=>reject(Error('unavailable'));
 });
}
async function decode(key,body,tag){
 const packed=read(body);
 const buf=await crypto.subtle.decrypt(opts(packed.slice(0,12),tag),key,packed.slice(12));
 return JSON.parse(new TextDecoder().decode(buf));
}
async function book(){
 if(bookCache)return bookCache;
 const c=new AbortController(),t=setTimeout(()=>c.abort(),8500);
 try{
  const r=await fetch('book.json',{cache:'no-store',credentials:'omit',signal:c.signal,redirect:'error'});
  if(!r.ok)throw Error('load');
  const j=await r.json();if(j.v!==1)throw Error('load');
  return bookCache=j.body;
 }catch(_){throw Error('load')}finally{clearTimeout(t)}
}
async function unlock(key,keep,existing){
 const stamp=++generation;
 const data=await decode(key,await book(),'canyon/plan/v1');
 if(stamp!==generation)return;
 const tag='canyon/plan/state/'+data.id;
 let state=data.init,warning=false,readable=true;
 try{
  const old=localStorage.getItem(tag);
  if(old)state=await decode(key,old,tag);
 }catch(_){warning=true;readable=false}
 if(!existing){
  try{await store(keep?'save':'drop',key)}catch(_){if(keep)warning=true}
 }
 if(stamp!==generation)return;
 const save=async x=>{
  if(!readable)throw Error('unavailable');
  const iv=crypto.getRandomValues(new Uint8Array(12));
  const raw=await crypto.subtle.encrypt(opts(iv,tag),key,bytes(JSON.stringify(x)));
  const body=encode(new Uint8Array([...iv,...new Uint8Array(raw)]));
  if(generation!==stamp)throw Error('locked');
  localStorage.setItem(tag,body);
  if(localStorage.getItem(tag)!==body)throw Error('storage');
 };
 $('code').value='';$('gate').hidden=true;$('desk').hidden=false;$('lock').hidden=false;
 document.documentElement.lang='zh-Hant';
 window.CanyonPlan.open(data,state,{save,warning,tag});
}
const lockChannel=typeof BroadcastChannel!=='undefined'?new BroadcastChannel('canyon.plan.lock.v1'):null;
if(lockChannel)lockChannel.onmessage=()=>{if(!$('desk').hidden){$('desk').hidden=true;location.replace(location.pathname)}};
$('lock').addEventListener('click',async()=>{
 ++generation;
 $('desk').hidden=true;
 try{await store('drop')}catch(_){
  if(db)db.close();
  try{indexedDB.deleteDatabase('canyon.plan.v1')}catch(__){}
 }
 if(lockChannel)lockChannel.postMessage('locked');
 location.replace(location.pathname);
});
const fail=e=>{ $('error').textContent=e.message==='load'?'The plan could not be loaded. Check your connection and try again.':'Check your access code, then try again.' };
$('enter').addEventListener('submit',async e=>{
 e.preventDefault();$('open').disabled=true;$('error').textContent='';
 try{
  const b=read($('code').value.trim());
  if(b.length!==16||encode(b)!==$('code').value.trim())throw Error();
  const key=await crypto.subtle.importKey('raw',b,'AES-GCM',false,['decrypt','encrypt']);
  await unlock(key,$('persist').checked,false);
 }catch(x){fail(x)}finally{$('open').disabled=false}
});
async function restore(){
 if(!globalThis.crypto||!globalThis.crypto.subtle){$('error').textContent='Open the HTTPS page in Safari or Chrome.';return}
 try{
  const k=await store('read');
  if(k&&generation===0)try{await unlock(k,false,true)}catch(e){if(e.message==='load')fail(e);else await store('drop')}
 }catch(_){}
}
restore();
})();
