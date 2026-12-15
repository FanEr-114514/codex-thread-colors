(() => {
  if (window.__threadColors) return;
  const base = 'data-app-action-sidebar-thread-', attr = base+'id';
  const row = '['+attr+']', key = 'thread-colors.v1';
  const palette = ['#ff747e','#ffa453','#f6cf56','#50d6a3','#69adff','#bc94ff'];
  const valid = c => /^#[a-f0-9]{6}$/i.test(c);
  const id = el => JSON.stringify([el.getAttribute(base+'host-id'),el.getAttribute(attr)]);
  const read = () => new Map(JSON.parse(localStorage.getItem(key)||'[]').filter(([,c])=>valid(c)));
  let colors = read(), filter = '', menu, frame;
  const css = document.createElement('style');
  css.textContent = `
    [data-tc-color] {box-shadow:inset 3px 0 var(--tc)!important;background-color:color-mix(in srgb,var(--tc) 13%,transparent)!important}
    [data-tc-color], [data-tc-color] :is(span,.truncate,[class*="text-token"]) {color:var(--tc)!important}
    [data-tc-hide] {display:none!important}
    body:has(#tc-reset) [data-sidebar-archive-list] [data-sidebar-archive-list] > [role="listitem"]:not(:has([data-tc-color]:not([data-tc-hide]),[data-app-action-sidebar-project-row],[data-app-action-sidebar-project-show-all],[data-sidebar-archive-list])),
    body:has(#tc-reset) [data-sidebar-archive-list] > [role="listitem"]:has([data-tc-hide]):not(:has([data-tc-color]:not([data-tc-hide]),[data-app-action-sidebar-project-row],[data-sidebar-archive-list])) {display:none!important}
    #tc-menu,#tc-reset{position:fixed;z-index:2147483647;background:#24272e;color:#fafafa;border:1px solid #52555b;border-radius:12px;padding:10px;font:14px system-ui;box-shadow:0 6px 24px #0005;-webkit-app-region:no-drag}
    #tc-menu button,#tc-reset{cursor:pointer}
    #tc-menu button{color:inherit;background:none;border:none;padding:6px;border-radius:6px}
    #tc-menu button:hover{background:#ffffff20}
    #tc-menu input{width:32px;vertical-align:middle}
    #tc-reset{bottom:14px;left:12px}
  `;
  document.head.append(css);
  const reset = document.createElement('button');
  reset.id='tc-reset';
  reset.onclick=()=>{filter=''; paint()};
  function paint(){
    frame=0;
    if(filter && !Array.from(colors.values()).includes(filter)) filter='';
    document.querySelectorAll(row+',[data-tc-color],[data-tc-hide]').forEach(el=>{
      const c=el.matches(row) && colors.get(id(el));
      el.toggleAttribute('data-tc-hide',!!filter && el.matches(row) && c!==filter);
      el.toggleAttribute('data-tc-color',!!c);
      if(c) el.style.setProperty('--tc',c);
      else el.style.removeProperty('--tc');
    });
    if(filter){
      if(!reset.isConnected) document.body.append(reset);
      reset.style.borderColor=filter;
      if(reset.textContent!=='显示全部会话 ×') reset.textContent='显示全部会话 ×';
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
    function button(label,fn,c){
      const b=document.createElement('button');
      b.textContent=label; b.onclick=fn;
      if(c){b.style.color=c;b.style.fontSize='21px';b.title=c}
      menu.append(b);
    }
    menu.append('会话标色',document.createElement('br'));
    palette.forEach(c=>button('●',()=>save(c),c));
    const custom=document.createElement('input');
    custom.type='color'; custom.value=colors.get(k)||palette[5]; custom.title='自定义颜色';
    custom.onchange=()=>save(custom.value);
    menu.append(custom,document.createElement('br'));
    button('清除标色',()=>save(null));
    button('显示全部',()=>{reset.onclick();close()});
    menu.append(document.createElement('br'),'按颜色筛选',document.createElement('br'));
    const used=new Set(colors.values());
    if(!used.size) menu.append('暂无标色');
    used.forEach(c=>button('●',()=>{filter=c;close();paint()},c));
    Object.assign(menu.style,{maxWidth:'260px',maxHeight:'80vh',overflow:'auto'});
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
      const names=['🔴 红色','🟠 橙色','🟡 黄色','🟢 绿色','🔵 蓝色','🟣 紫色'];
      const submenu=palette.map((c,i)=>item((colors.get(p.k)===c?'✓ ':'')+names[i],()=>saveColor(p.k,c)));
      submenu.push(item('自定义颜色…',()=>panel(p.k,p.x,p.y)),
        item('清除标色',()=>saveColor(p.k,null)));
      const used=[...new Set(colors.values())];
      if(used.length) submenu.push({id:'tc-filter',label:'按颜色筛选',enabled:true,
        submenu:used.map(c=>item(names[palette.indexOf(c)]||c,()=>{filter=c;paint()}))});
      submenu.push(item('显示全部会话',()=>reset.onclick()));
      const result=await original.call(this,[...items,{type:'separator',id:'tc-sep',label:''},
        {id:'tc-colors',label:'🎨 会话标色',enabled:true,submenu}],...args);
      const action=actions.get(result?.id);
      if(!action) return result;
      setTimeout(action,0);
      return {id:null};
    }
    enhanced.tcHook=true;
    window.showNativeContextMenu=enhanced;
  }
  const menus='[role="menu"],[data-radix-menu-content]';
  window.addEventListener('contextmenu',e=>{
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
  window.addEventListener('pointerdown',e=>{pending=null;if(!menu?.contains(e.target)) close()},true);
  window.addEventListener('keydown',e=>{if(e.key==='Escape') close()},true);
  window.addEventListener('storage',e=>{if(e.key===key){colors=read();paint()}});
  new MutationObserver(()=>{if(!frame) frame=requestAnimationFrame(paint)})
    .observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:[attr,base+'host-id']});
  window.__threadColors=true;
  paint();
})();
