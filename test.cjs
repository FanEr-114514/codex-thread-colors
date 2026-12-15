const {chromium}=require('playwright');
const assert=require('node:assert/strict');
(async()=>{
  const browser=await chromium.launch({channel:'msedge'});
  try{
    const p=await browser.newPage();
    await p.route('https://fixture.test/',r=>r.fulfill({contentType:'text/html',body:
      '<div data-app-action-sidebar-thread-id="a">A</div><div data-app-action-sidebar-thread-id="b">B</div>'}));
    const load=()=>p.addScriptTag({path:'colors.js'});
    await p.goto('https://fixture.test/'); await load();
    const a=p.getByText('A',{exact:true}), b=p.getByText('B',{exact:true});
    const right=()=>a.click({button:'right'});
    await p.evaluate(()=>{
      window.showNativeContextMenu=async items=>{
        window.items=items;
        return {id:window.pick ? items.at(-1).submenu[1].id:'rename'};
      };
      document.oncontextmenu=async e=>{
        e.preventDefault();
        window.answer=await window.showNativeContextMenu([{id:'rename',label:'重命名'}]);
      };
    });
    await right();
    assert.deepEqual(await p.evaluate(()=>[items[0].label,items.at(-1).label,answer.id]),['重命名','🎨 会话标色','rename']);
    await p.evaluate(()=>window.pick=true);
    await right();
    await p.waitForSelector('[data-tc-color]',{timeout:2000});
    assert.equal(await a.evaluate(e=>e.style.getPropertyValue('--tc')),'#ffa453');
    const menu=async()=>{
      await p.evaluate(()=>{
        document.oncontextmenu=e=>{
          e.preventDefault();
          document.querySelector('[role=menu]')?.remove();
          const m=document.createElement('div');
          m.role='menu'; m.textContent='重命名'; document.body.append(m);
        };
      });
      await right();
      await p.waitForSelector('[role=menu] #tc-menu',{timeout:2000});
    };
    await menu(); await p.locator('#tc-menu button').first().click();
    await p.reload(); await load();
    assert.equal(await a.getAttribute('data-tc-color'),'');
    await menu(); await p.locator('#tc-menu button').last().click();
    assert(await b.isHidden());
    await p.click('#tc-reset'); assert(await b.isVisible());
    await menu(); await p.locator('#tc-menu input').evaluate(i=>{i.value='#123abc';i.dispatchEvent(new Event('change'))});
    assert.equal(await a.evaluate(e=>e.style.getPropertyValue('--tc')),'#123abc');
    await a.evaluate(e=>e.setAttribute('data-app-action-sidebar-thread-id','c'));
    await p.waitForSelector('[data-tc-color]',{state:'detached',timeout:2000});
    console.log('PASS');
  }finally{await browser.close()}
})();
