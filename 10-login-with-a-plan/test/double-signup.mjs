// usage: node ../test/double-signup.mjs, started inside the folder servers. Two signups with one email at the same moment, 10 fresh servers each.
import {spawn} from 'child_process';import fs from 'fs';
const U='http://localhost:5000/api/auth',H={'Content-Type':'application/json',Origin:'http://localhost:5173'};const sleep=ms=>new Promise(r=>setTimeout(r,ms));
for(const d of fs.readdirSync('.').sort()){let both=0,ran=0;for(let i=0;i<10;i++){const p=spawn('node',['server.js'],{cwd:d,env:{...process.env,PORT:'5000'}});let up=false;for(let k=0;k<60;k++){try{await fetch(U+'/me');up=true;break}catch{await sleep(100)}}
 if(up){ran++;const r=await Promise.all([1,2].map(n=>fetch(U+'/signup',{method:'POST',headers:H,body:JSON.stringify({email:'race@test.com',password:'Correct-Horse-Battery-92!'+n})})));if(r.every(x=>x.status>=200&&x.status<300))both++}
 const e=new Promise(r=>p.on('exit',r));p.kill('SIGKILL');await e}console.log(d,both+' of '+ran)}
