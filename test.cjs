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
    await menu(); await p.locator('#tc-menu [data-dot]').first().click();
    await p.reload(); await load();
    assert.equal(await a.getAttribute('data-tc-color'),'');
    await menu(); await p.locator('#tc-menu button').last().click();
    assert(await b.isHidden());
    await load(); await load();
    assert(await b.isHidden());
    assert.equal(await p.locator('#tc-reset').count(),1);
    assert.equal(await p.locator('style').count(),1);
    await p.evaluate(()=>{
      const outer=document.createElement('section');
      outer.innerHTML='<div data-sidebar-archive-list><div role="listitem" id="project"><div data-app-action-sidebar-project-row>Project</div><div data-sidebar-archive-list><div role="listitem" id="match"></div><div role="listitem" id="miss">Other</div><div role="listitem" id="late">Loading</div></div></div></div>';
      document.body.append(outer);
      for(const [key,target] of [['a','match'],['b','miss']]){
        document.getElementById(target).append(document.querySelector('[data-app-action-sidebar-thread-id="'+key+'"]'));
      }
    });
    assert(await p.locator('#project').isVisible());
    assert(await p.locator('#match').isVisible());
    assert(await p.locator('#miss').isHidden());
    assert(await p.locator('#late').isHidden());
    await p.click('#tc-reset'); assert(await b.isVisible());
    assert(await p.locator('#late').isVisible());
    await menu();
    assert.equal(await p.locator('#tc-menu input').count(),0);
    assert.equal(await p.locator('#tc-menu section:first-child [data-dot]').count(),6);
    if(process.env.TC_PREVIEW) await p.locator('#tc-menu').screenshot({path:process.env.TC_PREVIEW});
    await p.locator('#tc-menu [data-dot]').nth(5).click();
    assert.equal(await a.evaluate(e=>e.style.getPropertyValue('--tc')),'#bc94ff');
    const scans=await p.evaluate(async()=>{
      const query=document.querySelectorAll.bind(document);
      let count=0;
      document.querySelectorAll=sel=>{if(sel.includes('sidebar-thread-id')) count++;return query(sel)};
      const stream=document.createElement('article');
      document.body.append(stream);
      for(let i=0;i<30;i++){
        stream.append(document.createElement('span'));
        await new Promise(requestAnimationFrame);
      }
      document.querySelectorAll=query;
      return count;
    });
    console.log('30 chat updates, full sidebar queries:',scans);
    assert.equal(scans,0);
    await a.evaluate(e=>e.setAttribute('data-app-action-sidebar-thread-id','c'));
    await p.waitForSelector('[data-tc-color]',{state:'detached',timeout:2000});
    if(process.env.TC_PREVIEW){
      await p.evaluate(()=>{document.documentElement.style.colorScheme='dark';document.body.style.background='#1c1b23'});
      await b.click({button:'right',modifiers:['Alt']});
      await p.locator('#tc-menu').screenshot({path:process.env.TC_PREVIEW});
    }
    console.log('PASS');
  }finally{await browser.close()}
})();
