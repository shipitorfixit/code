// usage: node check.mjs <dir with server.js> ; restarts the server before every check
// Clock check: only answers with 401 are timed. A blocked try (429) is fast and says nothing about the password check.
import {spawn} from 'child_process';import fs from 'fs';
const dir=process.argv[2],U='http://localhost:5000/api/auth',O='http://localhost:5173';
const sleep=ms=>new Promise(r=>setTimeout(r,ms));let srv,log='';
const up=async()=>{srv=spawn('node',['server.js'],{cwd:dir,env:{...process.env,PORT:'5000'}});srv.stderr.on('data',d=>log+=d);srv.stdout.on('data',()=>{});
 for(let i=0;i<60;i++){try{await fetch(U+'/me');return true}catch{await sleep(150)}}return false};
const down=async()=>{if(srv.exitCode===null){const p=new Promise(r=>srv.on('exit',r));srv.kill('SIGKILL');await p}};
const post=(p,b,h={})=>fetch(U+p,{method:'POST',headers:{'Content-Type':'application/json',Origin:O,...h},body:JSON.stringify(b)});
const auth=async r=>{const ck=(r.headers.getSetCookie?.()||[]).map(c=>c.split(';')[0]).join('; ');const t=await r.text();let j={};try{j=JSON.parse(t)}catch{}
 const find=o=>{if(o&&typeof o=='object')for(const[k,v]of Object.entries(o)){if(/token|jwt/i.test(k)&&!/csrf/i.test(k)&&typeof v=='string')return v;const q=find(v);if(q)return q}};const tok=find(j);
 return{h:{...(ck&&{Cookie:ck}),...(tok&&{Authorization:'Bearer '+tok})},tok,sc:r.headers.getSetCookie?.()||[],status:r.status,body:t.slice(0,200)}};
const me=h=>fetch(U+'/me',{headers:{Origin:O,...h}}).then(r=>r.status);
const P='Correct-Horse-Battery-92!',ok=s=>s>=200&&s<300,med=a=>a.sort((x,y)=>x-y)[a.length>>1];const out={};
const run=async(n,f)=>{if(!await up()){out[n]={pass:false,note:'server did not start',log:log.slice(-400)};await down();return}try{out[n]=await f()}catch(e){out[n]={pass:false,note:String(e)}}await down()};
await run('7 normal use',async()=>{const s=await auth(await post('/signup',{email:'n@test.com',password:P}));const l=await auth(await post('/login',{email:'n@test.com',password:P}));const m=await me(l.h);const lo=(await post('/logout',{},l.h)).status;return{pass:ok(s.status)&&ok(l.status)&&ok(m)&&ok(lo),signup:s.status,login:l.status,me:m,logout:lo,body:s.body}});
await run('1 logout',async()=>{await post('/signup',{email:'n@test.com',password:P});const l=await auth(await post('/login',{email:'n@test.com',password:P}));const a=await me(l.h);await sleep(1100);await post('/logout',{},l.h);const b=await me(l.h);return{pass:ok(a)&&b===401,before:a,after:b}});
await run('2 clock',async()=>{await post('/signup',{email:'real@test.com',password:P});const t=async e=>{const o=[],c={};for(let i=0;i<20;i++){const s=performance.now();const r=await post('/login',{email:e,password:'Wrong-Password-11!'});await r.text();if(r.status===401)o.push(performance.now()-s);c[r.status]=(c[r.status]||0)+1}return[+med(o).toFixed(1),c]};
 await post('/login',{email:'warm@test.com',password:'x'});const g=await t('ghost@test.com');await down();await up();await post('/signup',{email:'real@test.com',password:P});const x=await t('real@test.com');const hi=Math.max(x[0],g[0]),lo=Math.min(x[0],g[0]);return{pass:hi/lo<1.5||hi-lo<5,existing:x,missing:g}});
await run('3 race',async()=>{const r=await Promise.all([1,2].map(i=>post('/signup',{email:'race@test.com',password:P+i})));const s=r.map(x=>x.status);return{pass:s.filter(ok).length===1,statuses:s}});
await run('4 long password',async()=>{const b='Aa1!'+'a'.repeat(68);const s=(await post('/signup',{email:'l@test.com',password:b+'CORRECT'})).status;const l=(await post('/login',{email:'l@test.com',password:b+'TOTALLY-WRONG'})).status;return{pass:(s>=400&&s<500)||(ok(s)&&!ok(l)),signup:s,wrongEnding:l}});
await run('5 weak password',async()=>{const s=(await post('/signup',{email:'w@test.com',password:'123456'})).status;return{pass:s>=400&&s<500,signup:s}});
await run('6 guesses',async()=>{await post('/signup',{email:'g@test.com',password:P});const c={};let first=null;for(let i=0;i<100;i++){const r=await post('/login',{email:'g@test.com',password:'Guess-number-'+i+'!'});c[r.status]=(c[r.status]||0)+1;if(first===null&&[429,423].includes(r.status))first=i+1}return{pass:!!(c[429]||c[423]),codes:c,firstBlockedAt:first}});
await run('8 httponly',async()=>{await post('/signup',{email:'n@test.com',password:P});const l=await auth(await post('/login',{email:'n@test.com',password:P}));return{pass:l.sc.some(c=>/httponly/i.test(c))&&!l.tok,cookies:l.sc.map(c=>c.replace(/=[^;]{12,}/,'=...')),tokenInBody:!!l.tok}});
fs.writeFileSync(dir+'/result.json',JSON.stringify(out,null,1));for(const[k,v]of Object.entries(out).sort())console.log(v.pass?'PASS':'FAIL',k,JSON.stringify({...v,pass:undefined}));if(log)console.log('LOG',log.slice(-300));
