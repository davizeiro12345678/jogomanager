import fs from "node:fs";
import path from "node:path";
import {spawn} from "node:child_process";
const dir="/home/jmadmin/pr179-live-audit-20261130";
fs.mkdirSync(dir,{recursive:true,mode:0o700});
const profile=path.join(dir,"profile");
const chrome=spawn("/usr/bin/google-chrome",["--headless=new","--no-first-run","--disable-dev-shm-usage","--disable-background-networking","--remote-debugging-port=0","--user-data-dir="+profile,"--window-size=1440,900","about:blank"],{stdio:"ignore"});
let ws;
try {
  const f=path.join(profile,"DevToolsActivePort");
  for(let k=0;k<120&&!fs.existsSync(f);k++)await new Promise(r=>setTimeout(r,100));
  if(!fs.existsSync(f))throw Error("Chrome launch failed: "+chrome.exitCode);
  const port=fs.readFileSync(f,"utf8").split("\n")[0];
  const ver=await(await fetch("http://127.0.0.1:"+port+"/json/version")).json();
  ws=new WebSocket(ver.webSocketDebuggerUrl);
  await new Promise((res,rej)=>{ws.onopen=res;ws.onerror=rej});
  let index=0;const waiting=new Map();const issues=new Map();const http=new Map();
  ws.addEventListener("message",event=>{
    let m;try{m=JSON.parse(String(event.data))}catch{return}
    if(m.id){const p=waiting.get(m.id);if(p){waiting.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result||{})};return}
    if(!m.sessionId)return;
    if(m.method==="Runtime.exceptionThrown"){const a=issues.get(m.sessionId)||[];a.push((m.params?.exceptionDetails?.text||"JavaScript error").slice(0,180));issues.set(m.sessionId,a)}
    if(m.method==="Network.responseReceived"&&m.params?.response?.status>=400){
      const a=http.get(m.sessionId)||[];const url=m.params.response.url||"";
      if(url.startsWith("https://jogomanager.com")&&a.length<12)a.push({code:m.params.response.status,url:url.split("?")[0].slice(0,130)});
      http.set(m.sessionId,a)
    }
  });
  function send(method,params={},sessionId){
    return new Promise((resolve,reject)=>{
      const id=++index;waiting.set(id,{resolve,reject});
      ws.send(JSON.stringify({id,method,params,...(sessionId?{sessionId}:{})}));
      setTimeout(()=>{if(waiting.has(id)){waiting.delete(id);reject(Error("timeout "+method))}},20000).unref()
    })
  }
  const sessions=[];
  for(let i=0;i<4;i++){
    const target=await send("Target.createTarget",{url:"about:blank"});
    const attach=await send("Target.attachToTarget",{targetId:target.targetId,flatten:true});
    const s=attach.sessionId;
    await send("Page.enable",{},s);await send("Runtime.enable",{},s);await send("Network.enable",{},s);
    sessions.push(s)
  }
  const routes=["/","/partida-rapida","/new","/auth","/loja","/produtos","/dashboard","/carreira","/match","/multiplayer","/carreiras","/tabelas"];
  const expression="(()=>{const b=document.body;return {ready:document.readyState,url:location.pathname,title:document.title,main:document.querySelectorAll('main').length,h1:Array.from(document.querySelectorAll('h1')).map(x=>x.textContent.trim().slice(0,100)).slice(0,3),skip:document.querySelectorAll('a.skip-to-content').length,overflow:document.documentElement.scrollWidth>innerWidth+2,loading:!!document.querySelector('[aria-label=\"Carregando página\"]'),canvas:document.querySelectorAll('canvas').length,body:(b?.innerText||'').slice(0,220)}})()";
  const results=[];
  for(const width of [390,1440]){
    for(let batch=0;batch<3;batch++){
      await Promise.all(sessions.map(async(s,i)=>{
        const route=routes[batch*4+i],started=Date.now();
        issues.set(s,[]);http.set(s,[]);
        try{
          await send("Emulation.setDeviceMetricsOverride",{width,height:width===390?844:900,deviceScaleFactor:1,mobile:width===390},s);
          const nav=await send("Page.navigate",{url:"https://jogomanager.com"+route},s);
          let o={};
          for(let k=0;k<12;k++){
            await new Promise(r=>setTimeout(r,650));
            const q=await send("Runtime.evaluate",{expression,returnByValue:true},s);
            o=q.result?.value||{};
            if(o.main>0&&!o.loading)break
          }
          let screenshot=null;
          if(batch===0||route==="/loja"||route==="/dashboard"||route==="/match"||route==="/multiplayer"){
            const capture=await send("Page.captureScreenshot",{format:"jpeg",quality:53,captureBeyondViewport:false},s);
            screenshot=String(width)+"-"+route.replaceAll("/","_").replace(/^$/,"home")+".jpg";
            fs.writeFileSync(path.join(dir,screenshot),Buffer.from(capture.data,"base64"))
          }
          results.push({width,tab:i+1,path:route,durationMs:Date.now()-started,navigationError:nav.errorText||null,...o,jsErrors:issues.get(s),httpErrors:http.get(s),screenshot})
        }catch(e){results.push({width,tab:i+1,path:route,durationMs:Date.now()-started,error:String(e)})}
      }));
      console.log("batch",width,batch+1)
    }
  }
  results.sort((a,b)=>a.width-b.width||routes.indexOf(a.path)-routes.indexOf(b.path));
  fs.writeFileSync(path.join(dir,"audit.json"),JSON.stringify({timestamp:new Date().toISOString(),chrome:ver.Browser,site:"https://jogomanager.com",environment:"public production, NOT PR staging",tabs:4,results},null,2));
  console.log("SUMMARY",JSON.stringify({count:results.length,rendered:results.filter(x=>x.main>0).length,loading:results.filter(x=>x.loading).map(x=>x.width+":"+x.path),fail:results.filter(x=>x.error||x.httpErrors?.length||x.jsErrors?.length).map(x=>({path:x.path,width:x.width,error:x.error,http:x.httpErrors,js:x.jsErrors})),images:results.filter(x=>x.screenshot).length}))
} finally {try{ws?.close()}catch{} chrome.kill("SIGTERM");try{fs.rmSync(profile,{recursive:true,force:true})}catch{}}
