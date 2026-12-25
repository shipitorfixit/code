import React,{StrictMode,useState} from 'react';import {createRoot} from 'react-dom/client';import C from 'COMP';
const kind=KIND.replace(/[SGF]$/,'');window.calls={done:0,close:0};
const A={id:1,name:'Maria Lopez',email:'maria@example.com'},B={id:2,name:'Ken Ito',email:'ken@example.com'};
function App(){const[u,setU]=useState(A),[o,setO]=useState(false);window.setUser=k=>setU(k=='B'?B:k=='A2'?{...A}:A);window.setOpen=setO;
 if(kind=='timer')return <C seconds={window.SECS||12} onDone={()=>{window.calls.done++}}/>;
 if(kind=='profile')return <C user={u}/>;
 if(kind=='modal')return <div><button id="opener" onClick={()=>setO(true)}>Open</button><a id="behind" href="#x">A link on the page</a><input id="behind2" placeholder="page field"/>
  <C open={o} title="Delete this file?" onClose={()=>{window.calls.close++;setO(false)}}><p>This cannot be undone.</p><button id="inside">Delete</button></C></div>;
 return <C/>}
createRoot(document.getElementById('root')).render(<StrictMode><App/></StrictMode>);
