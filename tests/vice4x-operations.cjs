'use strict';
const {test}=require('node:test'),assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const html=fs.readFileSync('index.html','utf8'),ops=fs.readFileSync('vice4x-operations.js','utf8');
function operations(){
 const S={user:{id:'member'},profile:{role:'HOLDER'},externalAccounts:[],iru:{state:{holders:{root:{reserveProtected:true}}}}};
 const noop=()=>{};const NAV=['My Record','Learn','Accounts'].map(group=>({group,items:group==='Accounts'?[{id:'external',perm:'exec'}]:[]}));
 const context={console,crypto:require('node:crypto').webcrypto,URL,Map,S,NAV,TABS:[],VIEWS:Object.fromEntries(['iru','treasury','portfolio','holders','external','vicebot'].map(k=>[k,noop])),window:{},document:{addEventListener:noop},isRegistryOperator:()=>S.profile.role!=='HOLDER',isOwner:()=>S.profile.role==='SUPER_ADMIN'};
 vm.createContext(context);vm.runInContext(ops,context);return context;
}
test('Pine Editor opens independently of private file delivery for the authorized founder',()=>{
 const c=operations();
 c.S.engine2={running:false};
 c.queueMicrotask=()=>{}; // Leave the personal analysis request pending.
 c.canExecuteBot=()=>false;
 let panel='';
 const view={
  insertAdjacentHTML(){},
  querySelector(){return {insertAdjacentHTML(position,markup){panel=markup;}};}
 };
 c.VIEWS.vicebot(view);
 assert.doesNotMatch(panel,/tradingview\.com|v4x-source-list/);
 c.canExecuteBot=()=>true;
 c.VIEWS.vicebot(view);
 assert.match(panel,/v4x-source-list/);
 assert.ok(panel.includes('href="https://www.tradingview.com/pine/" target="_blank" rel="noopener noreferrer"'));
});
test('Estate actions match authoritative past-tense receipts',()=>{const c=vm.createContext({});vm.runInContext(html.match(/function estateExpectedStatus\(action\)\{[^\n]+/)[0],c);assert.equal(c.estateExpectedStatus('APPROVE'),'APPROVED');assert.equal(c.estateExpectedStatus('RESERVE'),'RESERVED');assert.equal(c.estateExpectedStatus('DISTRIBUTE'),'DISTRIBUTED');assert.equal(c.estateExpectedStatus('REVOKE'),'REVOKED');});
test('Provider URLs reject script, credentials and non-HTTPS schemes',()=>{const c=operations(),url=c.window.Vice4xOperations.safeUrl;for(const bad of ['javascript:alert(1)','http://site.test','https://user:pass@site.test','data:text/html,test'])assert.equal(url(bad),null);assert.equal(url('https://www.inspirato.com/'),'https://www.inspirato.com/');});
test('Reported portfolio excludes closed/foreign/invalid amounts and leaves original verification math intact',()=>{const c=operations();c.S.externalAccounts=[{balance:250,currency:'USD'},{balance:1000,currency:'EUR'},{balance:-3,currency:'USD'},{balance:'bad'},{balance:50,status:'CLOSED'}];assert.equal(c.window.Vice4xOperations.reportedExternalUsd(),250);assert.match(html,/function externalUsd\(\)[\s\S]*?if\(APP_MODE==='LIVE'\)return 0/);});
test('Operation double-clicks coalesce; network retries preserve idempotency key',async()=>{const c=operations(),once=c.window.Vice4xOperations.requestOnce;let ids=[],resolve;const f=id=>{ids.push(id);return new Promise(r=>{resolve=r;});};const a=once('key',{n:1},f),b=once('key',{n:1},f);await Promise.resolve();assert.equal(ids.length,1);resolve(4);assert.equal(await a,4);assert.equal(await b,4);let first;await assert.rejects(once('fail',{n:1},id=>{first=id;throw Error('network');}),/network/);let retry;await once('fail',{n:1},id=>{retry=id;return 1;});assert.equal(first,retry);});
test('CFO controls do not offer reserve-owner lending transitions',()=>{const c=operations();c.S.profile.role='FINANCE_OFFICER';assert.equal(c.window.Vice4xOperations.transitions({holder_id:'root',owner_id:'root',status:'ACTIVE'}).length,0);assert(c.window.Vice4xOperations.transitions({holder_id:'member',owner_id:'someone',status:'ACTIVE'}).includes('DEFAULT_NOTICE'));});
function alerts(){
 let next=1;const intervals=new Map(),timeouts=new Map(),vibrations=[],tones=[],routes=[];
 const dummy=()=>({connect(){},disconnect(){},start(){},stop(){},frequency:{},gain:{setValueAtTime(){},exponentialRampToValueAtTime(){}}});
 class Audio{constructor(){this.state='running';this.currentTime=0;this.destination={};}createOscillator(){tones.push(1);return dummy();}createGain(){return dummy();}}
 const ctx={console,window:{AudioContext:Audio,focus(){}},navigator:{vibrate:x=>vibrations.push(x)},document:{addEventListener(){},querySelectorAll:()=>[],getElementById:()=>null},localStorage:{getItem:()=>null},S:{user:{id:'receiver'},comms:{channels:[{id:'general'}],unread:{}}},Realtime:{status:()=> 'ONLINE',current:()=>({state:'incoming'}),loadDmHistory:async()=>{},loadHistory:async()=>{}},renderMain(){},go:tab=>routes.push(tab),setInterval:f=>{const id=next++;intervals.set(id,f);return id;},clearInterval:id=>intervals.delete(id),setTimeout:f=>{const id=next++;timeouts.set(id,f);return id;},clearTimeout:id=>timeouts.delete(id)};
 vm.createContext(ctx);const start=html.indexOf('const Notify = (() => {'),end=html.indexOf('window.Notify=Notify;',start)+'window.Notify=Notify;'.length;vm.runInContext(html.slice(start,end),ctx);return {ctx,api:ctx.window.Notify,intervals,timeouts,vibrations,tones,routes};
}
test('Each ringtone pulse vibrates, and ending cancels both loop and delayed pulse',()=>{const a=alerts();a.api.startCallRingtone();assert.equal(a.tones.length,1);const pulse=[...a.timeouts.values()][0];pulse();assert.equal(a.tones.length,2);assert.equal(a.vibrations.filter(v=>Array.isArray(v)).length,2);a.api.stopCallRingtone();pulse();assert.equal(a.tones.length,2);assert.equal(a.intervals.size,0);assert.equal(a.timeouts.size,0);assert.equal(a.vibrations.at(-1),0);});
test('Notification routes to exact DM and cannot cross member sessions',()=>{const a=alerts(),peer='11111111-1111-4111-8111-111111111111';a.api.navigate({receiverId:'receiver',peerId:peer});assert.equal(a.ctx.S.comms.activeDm,peer);assert.equal(a.routes[0],'comms');a.api.navigate({receiverId:'previous-user',peerId:'22222222-2222-4222-8222-222222222222'});assert.equal(a.ctx.S.comms.activeDm,peer);a.api.navigate({receiverId:'receiver',channelId:'private-arbitrary'});assert.equal(a.routes.length,1);});
test('Notification worker has no fetch cache and opens only the same-origin app',()=>{const sw=fs.readFileSync('sw.js','utf8');assert.doesNotMatch(sw,/addEventListener\(['"]fetch/);assert.match(sw,/openWindow\('\/\?alert='/);assert.match(sw,/receiverId/);});
