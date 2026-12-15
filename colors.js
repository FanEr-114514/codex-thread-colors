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
  function open(e){
    const el=e.target.closest(row);
    if(!el || e.shiftKey || !el.getAttribute(attr)) return;
    e.preventDefault(); e.stopImmediatePropagation(); close();
    const k=id(el);
    menu=document.createElement('div'); menu.id='tc-menu';
    const save=c=>{
      const next=read();
      if(c) next.set(k,c); else next.delete(k);
      localStorage.setItem(key,JSON.stringify([...next]));
      colors=next; close(); paint();
    };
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
    document.body.append(menu);
    menu.style.left=Math.max(0,Math.min(e.clientX,innerWidth-menu.offsetWidth))+'px';
    menu.style.top=Math.max(0,Math.min(e.clientY,innerHeight-menu.offsetHeight))+'px';
  }
  window.addEventListener('contextmenu',open,true);
  window.addEventListener('pointerdown',e=>{if(!menu?.contains(e.target)) close()},true);
  window.addEventListener('keydown',e=>{if(e.key==='Escape') close()},true);
  window.addEventListener('storage',e=>{if(e.key===key){colors=read();paint()}});
  new MutationObserver(()=>{if(!frame) frame=requestAnimationFrame(paint)})
    .observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:[attr,base+'host-id']});
  window.__threadColors=true;
  paint();
})();
