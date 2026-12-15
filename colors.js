(() => {
  if (window.__threadColors===true) return;
  const previous=window.__threadColors?.dispose?.() || '';
  const controller=new AbortController();
  const listen=(name,fn,capture=false)=>window.addEventListener(name,fn,{capture,signal:controller.signal});
  let unhook;
  const base = 'data-app-action-sidebar-thread-', attr = base+'id';
  const row = '['+attr+']', key = 'thread-colors.v1';
  const palette = ['#ff747e','#ffa453','#f6cf56','#50d6a3','#69adff','#bc94ff'];
  const names=['🔴 红色','🟠 橙色','🟡 黄色','🟢 绿色','🔵 蓝色','🟣 紫色'];
  const label=c=>names[palette.indexOf(c)]||c;
  const valid = c => /^#[a-f0-9]{6}$/i.test(c);
  const id = el => JSON.stringify([el.getAttribute(base+'host-id'),el.getAttribute(attr)]);
  const read = () => new Map(JSON.parse(localStorage.getItem(key)||'[]').filter(([,c])=>valid(c)));
  let colors = read(), filter = previous, menu;
  const css = document.createElement('style');
  css.textContent = `
    [data-tc-color] {box-shadow:inset 2px 0 var(--tc)!important;background-color:color-mix(in srgb,var(--tc) 9%,transparent)!important}
    [data-tc-color]:hover,[data-tc-color][data-app-action-sidebar-thread-active=true]{background-color:color-mix(in srgb,var(--tc) 18%,transparent)!important}
    [data-tc-color], [data-tc-color] .truncate {color:color-mix(in srgb,var(--tc) 65%,CanvasText)!important}
    [data-tc-hide] {display:none!important}
    html[data-tc-filter] [data-sidebar-archive-list] [data-sidebar-archive-list] > [role="listitem"]:not(:has([data-tc-color]:not([data-tc-hide]),[data-app-action-sidebar-project-row],[data-app-action-sidebar-project-show-all],[data-sidebar-archive-list])),
    html[data-tc-filter] [data-sidebar-archive-list] > [role="listitem"]:has([data-tc-hide]):not(:has([data-tc-color]:not([data-tc-hide]),[data-app-action-sidebar-project-row],[data-sidebar-archive-list])) {display:none!important}
    #tc-menu,#tc-reset{position:fixed;z-index:2147483647;background:light-dark(#fff,#25252b);color:light-dark(#292932,#ededf2);border:1px solid #8884;border-radius:12px;padding:10px;font:13px/1.5 system-ui;box-shadow:0 5px 20px #0002;-webkit-app-region:no-drag;box-sizing:border-box}
    #tc-menu{width:216px;max-width:100%;max-height:75vh;overflow:auto}
    #tc-menu section{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
    #tc-menu section+section{margin-top:7px;padding-top:7px;border-top:1px solid #8883}
    #tc-menu strong{font-weight:500;flex:1}
    #tc-menu button,#tc-reset{cursor:pointer}
    #tc-menu button{font:inherit;color:inherit;background:none;border:none;padding:3px 5px;border-radius:6px}
    #tc-menu button:hover{background:#8883}
    #tc-menu button[data-dot]{width:28px;height:28px;display:grid;place-items:center;padding:0}
    #tc-menu button[data-dot]::before{content:"";width:18px;height:18px;border-radius:50%;background:var(--dot);box-shadow:inset 0 0 0 1px #0001}
    #tc-menu button[aria-pressed=true]::before{content:"✓";font:bold 13px/18px system-ui;color:#19191f}
    #tc-reset{bottom:12px;left:12px;display:flex;gap:7px;align-items:center;border-radius:18px;padding:5px 11px;font-size:12px}
    #tc-reset::before{content:"";background:var(--filter);width:9px;height:9px;border-radius:50%}
  `;
  document.head.append(css);
  const reset = document.createElement('button');
  reset.id='tc-reset';
  reset.onclick=()=>{filter=''; paint()};
  reset.title='清除筛选，显示全部会话';
  function update(el){
    const isRow=el.hasAttribute(attr);
    const c=isRow && colors.get(id(el));
    el.toggleAttribute('data-tc-hide',!!filter && isRow && c!==filter);
    el.toggleAttribute('data-tc-color',!!c);
    if(c && el.style.getPropertyValue('--tc')!==c) el.style.setProperty('--tc',c);
    else if(!c && el.style.getPropertyValue('--tc')) el.style.removeProperty('--tc');
  }
  function paint(){
    if(filter && !Array.from(colors.values()).includes(filter)) filter='';
    document.documentElement.toggleAttribute('data-tc-filter',!!filter);
    document.querySelectorAll(row+',[data-tc-color],[data-tc-hide]').forEach(update);
    if(filter){
      if(!reset.isConnected) document.body.append(reset);
      reset.style.setProperty('--filter',filter);
      reset.textContent=label(filter).replace(/^.*? /,'')+'筛选  ×';
    } else reset.remove();
  }
  function close(){menu?.remove(); menu=null}
  function saveColor(k,c){
    const next=read();
    if(c) next.set(k,c); else next.delete(k);
    localStorage.setItem(key,JSON.stringify([...next]));
    colors=next; close(); paint();
  }
  function panel(k,x,y,parent){
    close();
    menu=document.createElement('div'); menu.id='tc-menu';
    const save=c=>saveColor(k,c);
    let group;
    function section(title){
      group=document.createElement('section');
      const heading=document.createElement('strong');
      heading.textContent=title;
      group.append(heading);menu.append(group);
    }
    function button(text,fn,c,selected){
      const b=document.createElement('button');
      b.type='button'; b.onclick=fn;
      if(c){
        b.dataset.dot='';b.style.setProperty('--dot',c);
        b.title=text;b.setAttribute('aria-label',text);
        b.setAttribute('aria-pressed',String(selected));
      }else b.textContent=text;
      group.append(b);
    }
    section('会话标色');
    if(colors.has(k)) button('清除',()=>save(null));
    group.append(document.createElement('div'));
    group.lastChild.style.cssText='flex-basis:100%;height:0';
    palette.forEach(c=>button(label(c),()=>save(c),c,colors.get(k)===c));
    const used=new Set(colors.values());
    if(used.size){
      section('筛选');
      if(filter) button('全部',()=>{reset.onclick();close()});
      used.forEach(c=>button('筛选 '+label(c),()=>{filter=c===filter?'':c;close();paint()},c,c===filter));
    }
    if(parent){
      Object.assign(menu.style,{position:'static',background:'transparent',color:'inherit',
        border:'none',borderTop:'1px solid #8886',borderRadius:'0',boxShadow:'none',maxHeight:'40vh'});
      parent.append(menu);
      return;
    }
    document.body.append(menu);
    menu.style.left=Math.max(0,Math.min(x,innerWidth-menu.offsetWidth))+'px';
    menu.style.top=Math.max(0,Math.min(y,innerHeight-menu.offsetHeight))+'px';
  }
  let pending;
  function hook(){
    const original=window.showNativeContextMenu;
    if(typeof original!=='function'||original.tcHook) return;
    async function enhanced(items,...args){
      const p=pending;
      if(!p || !Array.isArray(items)) return original.call(this,items,...args);
      pending=null;
      const actions=new Map();
      function item(label,fn){
        const id='tc-color-'+actions.size;
        actions.set(id,fn);
        return {id,label,enabled:true};
      }
      const submenu=palette.map((c,i)=>item((colors.get(p.k)===c?'✓ ':'')+names[i],()=>saveColor(p.k,c)));
      if(colors.has(p.k)) submenu.push(item('清除标色',()=>saveColor(p.k,null)));
      const used=[...new Set(colors.values())];
      if(used.length) submenu.push({id:'tc-filter',label:'按颜色筛选',enabled:true,
        submenu:used.map(c=>item((filter===c?'✓ ':'')+label(c),()=>{filter=c===filter?'':c;paint()}))});
      if(filter) submenu.push(item('显示全部会话',()=>reset.onclick()));
      const result=await original.call(this,[...items,{type:'separator',id:'tc-sep',label:''},
        {id:'tc-colors',label:'🎨 会话标色',enabled:true,submenu}],...args);
      const action=actions.get(result?.id);
      if(!action) return result;
      setTimeout(()=>{if(!controller.signal.aborted) action()},0);
      return {id:null};
    }
    enhanced.tcHook=true;
    window.showNativeContextMenu=enhanced;
    unhook=()=>{if(window.showNativeContextMenu===enhanced) window.showNativeContextMenu=original};
  }
  const menus='[role="menu"],[data-radix-menu-content]';
  listen('contextmenu',e=>{
    pending=null;
    close();
    const el=e.target.closest(row);
    if(!el || e.shiftKey || !el.getAttribute(attr)) return;
    const p={k:id(el),x:e.clientX,y:e.clientY};
    if(e.altKey){
      e.preventDefault(); e.stopImmediatePropagation();
      panel(p.k,p.x,p.y); return;
    }
    hook();
    pending=p;
    const old=new Set(document.querySelectorAll(menus));
    const until=performance.now()+1500;
    function check(){
      if(pending!==p) return;
      const parent=[...document.querySelectorAll(menus)].find(m=>!old.has(m)&&m.getClientRects().length);
      if(parent){pending=null;panel(p.k,p.x,p.y,parent)}
      else if(performance.now()<until) requestAnimationFrame(check);
      else pending=null;
    }
    requestAnimationFrame(check);
  },true);
  listen('pointerdown',e=>{pending=null;if(!menu?.contains(e.target)) close()},true);
  listen('keydown',e=>{if(e.key==='Escape') close()},true);
  listen('storage',e=>{if(e.key===key){colors=read();paint()}});
  // Ignore streamed text and update only added or recycled sidebar rows.
  const changed=new Set();
  let frame=0;
  function flush(){
    frame=0;
    for(const el of changed) if(el.isConnected) update(el);
    changed.clear();
  }
  const observer=new MutationObserver(records=>{
    for(const record of records){
      if(record.type==='attributes'){changed.add(record.target);continue}
      for(const node of record.addedNodes){
        if(node.nodeType!==1) continue;
        if(node.hasAttribute(attr)) changed.add(node);
        if(node.childElementCount) node.querySelectorAll(row).forEach(el=>changed.add(el));
      }
    }
    if(changed.size && !frame) frame=requestAnimationFrame(flush);
  });
  observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:[attr,base+'host-id']});
  window.__threadColors={dispose(){
    controller.abort(); observer.disconnect(); cancelAnimationFrame(frame);
    pending=null; unhook?.(); close(); reset.remove(); css.remove();
    return filter;
  }};
  paint();
})();
