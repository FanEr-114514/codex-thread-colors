const fs=require('node:fs');
const file=__dirname+'/colors.js';
let source='',stamp;
function refresh(){
  const time=fs.statSync(file).mtimeMs;
  if(time===stamp) return;
  const next=fs.readFileSync(file,'utf8');
  if(!next.trim().endsWith('})();')) return;
  new (require('node:vm').Script)(next);
  stamp=time;
  if(next===source) return;
  source=next;
  for(const ws of sockets.values()) if(ws.readyState===1) ws.inject();
}
const port=Number(process.argv[2]);
const host='127.0.0.1:'+port;
const sockets=new Map();
function attach(page){
  if(sockets.has(page.id)||page.type!=='page'||!page.url.startsWith('app://-/')||
    !page.webSocketDebuggerUrl?.startsWith('ws://'+host+'/devtools/page/')) return;
  const ws=new WebSocket(page.webSocketDebuggerUrl);
  sockets.set(page.id,ws);
  let n=0;
  const inject=ws.inject=()=>ws.send(JSON.stringify({id:++n,method:'Runtime.evaluate',
    params:{expression:'if(location.protocol==="app:" && location.hostname==="-" && document.body && window.__threadColors!==true){'+source+'\ntrue}else if(window.__threadColors===true){42}'}}));
  ws.onopen=()=>{
    ws.send(JSON.stringify({id:++n,method:'Page.enable'}));
    inject();
  };
  ws.onmessage=e=>{
    const msg=JSON.parse(e.data);
    if(msg.method==='Page.domContentEventFired') inject();
    if(msg.result?.result?.value===true) console.log('Thread Colors loaded');
    if(msg.result?.result?.value===42) console.log('Old version: refresh the client window once (Ctrl+R).');
    if(msg.result?.exceptionDetails) console.error('Load failed');
  };
  ws.onerror=()=>ws.close();
  ws.onclose=()=>sockets.delete(page.id);
}
async function poll(){
  try{
    const pages=await (await fetch('http://'+host+'/json/list',{redirect:'error'})).json();
    try{refresh()}catch{console.error('Invalid colors.js; keeping previous version')}
    pages.forEach(attach);
    setTimeout(poll,3000);
  }catch{console.log('Disconnected')}
}
poll();
