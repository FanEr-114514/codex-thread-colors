const source=require('node:fs').readFileSync(__dirname+'/colors.js','utf8');
const port=Number(process.argv[2]);
const host='127.0.0.1:'+port;
const sockets=new Map();
function attach(page){
  if(sockets.has(page.id)||page.type!=='page'||!page.url.startsWith('app://-/')||
    !page.webSocketDebuggerUrl?.startsWith('ws://'+host+'/devtools/page/')) return;
  const ws=new WebSocket(page.webSocketDebuggerUrl);
  sockets.set(page.id,ws);
  let n=0;
  const inject=()=>ws.send(JSON.stringify({id:++n,method:'Runtime.evaluate',
    params:{expression:'if(location.protocol==="app:" && location.hostname==="-" && document.body && !window.__threadColors){'+source+'\ntrue}'}}));
  ws.onopen=()=>{
    ws.send(JSON.stringify({id:++n,method:'Page.enable'}));
    inject();
  };
  ws.onmessage=e=>{
    const msg=JSON.parse(e.data);
    if(msg.method==='Page.domContentEventFired') inject();
    if(msg.result?.result?.value===true) console.log('Thread Colors loaded');
    if(msg.result?.exceptionDetails) console.error('Load failed');
  };
  ws.onerror=()=>ws.close();
  ws.onclose=()=>sockets.delete(page.id);
}
async function poll(){
  try{
    const pages=await (await fetch('http://'+host+'/json/list',{redirect:'error'})).json();
    pages.forEach(attach);
    setTimeout(poll,3000);
  }catch{console.log('Disconnected')}
}
poll();
