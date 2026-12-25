import {build} from 'esbuild';import fs from 'fs';
import path from 'path';const dir=path.resolve(process.argv[2]);fs.rmSync('dist',{recursive:true,force:true});fs.mkdirSync('dist',{recursive:true});
for(const f of fs.readdirSync(dir).filter(f=>f.endsWith('.jsx'))){const k={'Modal.jsx':'modal-fixed','CountdownTimer.jsx':'timer-fixed'}[f]||f.replace('.jsx','');
 try{await build({entryPoints:['main.jsx'],bundle:true,outfile:`dist/${k}.js`,jsx:'automatic',define:{KIND:JSON.stringify(k.split('-')[0]),'process.env.NODE_ENV':'"development"'},alias:{COMP:dir+'/'+f},nodePaths:[process.cwd()+'/node_modules'],logLevel:'error'});
 const css=fs.existsSync(`dist/${k}.css`)?`<link rel=stylesheet href="/${k}.css">`:'';fs.writeFileSync(`dist/${k}.html`,`<!doctype html><meta charset=utf8><body>${css}<div id=root></div><script src="/${k}.js"></script>`)}catch(e){console.log('BUILD FAIL',k,e.message.slice(0,300))}}
