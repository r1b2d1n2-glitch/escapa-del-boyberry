'use strict';

const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const {setTimeout:delay}=require('node:timers/promises');
const {resolve}=require('node:path');
const executable=resolve(process.argv[2]||'missing-executable');
const args=['--remote-debugging-port=9228',...process.argv.slice(3)];
const endpoint='http://127.0.0.1:9228/json/list';

async function until(check,message,timeout=40000){
  const limit=Date.now()+timeout;
  do{
    const value=await check();
    if(value)return value;
    await delay(120);
  }while(Date.now()<limit);
  throw new Error(message);
}
async function browser(){
  const target=await until(async()=>{
    try {
      const tabs=await (await fetch(endpoint,{signal:AbortSignal.timeout(1000)})).json();
      return tabs.find(tab=>tab.type==='page'&&tab.url.startsWith('boyberry://game/'));
    }catch{return null;}
  },'Electron did not publish the game window');
  const ws=new WebSocket(target.webSocketDebuggerUrl);
  const pending=new Map();
  let next=0;
  let externalRequests=0;
  ws.addEventListener('message',({data})=>{
    const packet=JSON.parse(data);
    if(packet.method==='Network.requestWillBeSent'&&/^https?:/.test(packet.params.request.url))externalRequests++;
    const waiter=pending.get(packet.id);
    if(!waiter)return;
    pending.delete(packet.id);
    if(packet.error)waiter.reject(new Error(packet.error.message));else waiter.resolve(packet.result);
  });
  ws.addEventListener('close',()=>{
    for(const entry of pending.values())entry.reject(new Error('Electron disconnected'));
    pending.clear();
  });
  await Promise.race([once(ws,'open'),delay(8000).then(()=>{throw new Error('Inspector connection timed out');})]);
  const call=(method,params={})=>new Promise((resolve,reject)=>{
    const id=++next;
    pending.set(id,{resolve,reject});
    ws.send(JSON.stringify({id,method,params}));
  });
  const evaluate=async(expression)=>{
    const data=await call('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true,userGesture:true});
    if(data.exceptionDetails)throw new Error(data.exceptionDetails.exception?.description??data.exceptionDetails.text);
    return data.result.value;
  };
  return {
    call,evaluate,close:()=>ws.close(),externalRequests:()=>externalRequests,
    click:id=>evaluate(`document.getElementById(${JSON.stringify(id)}).click(); true`),
    wait:expression=>until(async()=>{try{return await evaluate(expression);}catch{return false;}},expression)
  };
}
async function app(operate){
  const child=spawn(executable,args,{stdio:['ignore','inherit','inherit'],env:{...process.env,APPIMAGE_EXTRACT_AND_RUN:'1'}});
  const exit=once(child,'exit');
  let session;
  try{
    session=await Promise.race([browser(),exit.then(()=>{throw new Error('Electron exited during startup');})]);
    await session.call('Network.enable');
    await session.call('Network.emulateNetworkConditions',{offline:true,latency:0,downloadThroughput:0,uploadThroughput:0});
    await session.call('Page.reload',{ignoreCache:true});
    await session.wait("document.querySelector('#play') && !document.querySelector('#play').disabled");
    assert.equal(await session.evaluate('typeof process'),'undefined');
    await operate(session);
    assert.equal(session.externalRequests(),0);
    // BrowserWindow close on macOS leaves the application in the dock, so
    // close it using Chromium's process-level quit instead of closing a tab.
    await session.call('Browser.close').catch(()=>{});
    await Promise.race([exit,delay(4000)]);
  }finally{
    session?.close();
    if(child.exitCode===null&&child.signalCode===null)child.kill();
    await Promise.race([exit,delay(2000)]).catch(()=>{});
  }
}
const progress="JSON.parse(localStorage.getItem('boyberry.progress.v1')).ranked.pending";
async function main(){
  let prepared;
  await app(async b=>{
    await b.click('open-shop');
    await b.wait("document.querySelector('#wardrobe-dialog').open && document.querySelectorAll('.skin-card').length===8");
    await b.click('close-wardrobe');
    await b.click('open-rank');
    await b.wait("document.querySelector('#rank-dialog').open && document.querySelectorAll('#rank-contents tbody tr').length===20");
    if(await b.evaluate("Boolean(document.getElementById('rank-play'))"))await b.click('rank-play');
    else {await b.click('close-rank');await b.click('play');}
    await b.wait("document.body.dataset.mode==='run' && document.getElementById('distance').textContent!=='0 m'");
    await b.wait("document.getElementById('soundtrack').currentTime>0.1");
    await b.click('pause');
    await b.wait("document.body.dataset.mode==='paused'");
    prepared=await b.evaluate(progress);
    assert.equal(prepared.profiles.length,19);
  });
  await app(async b=>{
    assert.deepEqual(await b.evaluate(progress),prepared);
    await b.click('open-rank');
    await b.wait("document.querySelector('#rank-dialog').open && !document.getElementById('rank-resume').disabled");
    await b.click('rank-resume');
    await b.wait("document.body.dataset.mode==='run'");
    await b.click('pause');
    await b.wait("document.body.dataset.mode==='paused'");
  });
  console.log('Verified WebGL boot, shop, offline Ranked, music, pause and recovery after restarting');
}
main().catch(error=>{console.error(error);process.exitCode=1;});
