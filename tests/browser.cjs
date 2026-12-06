const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const {chromium} = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const root = path.join(__dirname,'../app/src/main/assets/www');
const server = http.createServer((req,res)=>{
  const name = path.basename(new URL(req.url,'http://localhost').pathname)||'index.html';
  if (!fs.existsSync(path.join(root,name))) {res.writeHead(404).end();return;}
  res.setHeader('Content-Type',name.endsWith('.js')?'text/javascript':name.endsWith('.css')?'text/css':'text/html');
  fs.createReadStream(path.join(root,name)).pipe(res);
});
async function test(){
  await new Promise(r=>server.listen(0,'127.0.0.1',r));
  const origin='http://127.0.0.1:'+server.address().port;
  const b=await chromium.launch({executablePath:process.env.CHROMIUM_PATH || undefined,args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
  const errors=[], external=[];
  async function device(level=1,flat=false,tall=false){
    const context=await b.newContext({viewport:tall?{width:360,height:800}:{width:288,height:512},hasTouch:true,isMobile:true,deviceScaleFactor:tall?2:1});
    const p=await context.newPage();
    p.on('pageerror',e=>errors.push(e.message));
    p.on('request',q=>{if(!q.url().startsWith(origin+'/'))external.push(q.url());});
    await p.addInitScript(({level,flat})=>{
      if(!localStorage.getItem('stack.level'))localStorage.setItem('stack.level',String(level));
      if(flat){const get=HTMLCanvasElement.prototype.getContext;HTMLCanvasElement.prototype.getContext=function(kind,...a){return kind==='webgl'?null:get.call(this,kind,...a);};}
      // Drive only the display clock; pointer, keyboard, storage, rendering and game logic run normally.
      let time=16,callbacks=[];
      window.requestAnimationFrame=fn=>{callbacks.push(fn);return callbacks.length;};
      window.testFrames=(seconds,rate=30)=>{
        const n=Math.max(1,Math.round(seconds*rate)),dt=1000*seconds/n;
        for(let i=0;i<n;i++){time+=dt;const active=callbacks;callbacks=[];for(const cb of active)cb(time);}
      };
    },{level,flat});
    await p.goto(origin);await p.waitForSelector('#board[data-mode="ready"]');
    await p.evaluate(()=>window.testFrames(0));return {p,context};
  }
  const frames=(p,t)=>p.evaluate(t=>window.testFrames(t),t);
  const mode=p=>p.locator('#board').getAttribute('data-mode');
  const depth=async p=>Number(await p.locator('#progress').getAttribute('aria-valuenow'));
  try{
    const {p,context}=await device();assert.equal(await mode(p),'ready');assert.equal(await p.locator('#current').textContent(),'01');
    assert.equal(await p.locator('#tower-name').textContent(),'琥珀锻炉');
    assert.equal(await p.evaluate(()=>!!document.querySelector('#scene').getContext('webgl')),true);
    await p.locator('#settings').tap();await p.locator('#sound').tap();assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'false');await p.locator('#close-sheet').tap();
    await p.locator('#help').tap();assert.ok(await p.locator('#instructions').isVisible());await p.keyboard.press('Escape');
    const touch=await context.newCDPSession(p);
    await touch.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x:144,y:250}]});
    await frames(p,.52);let n=await depth(p);assert.ok(n>3&&n<8);
    assert.ok(await p.locator('#ring').isVisible());
    await touch.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
    await frames(p,.7);assert.equal(await depth(p),n);
    await p.locator('#settings').tap();assert.ok(await p.locator('#sheet').isVisible());await p.locator('#close-sheet').tap();
    await p.reload();await p.waitForSelector('#board[data-mode="ready"]');await p.evaluate(()=>window.testFrames(0));
    await frames(p,1.5);await p.mouse.down();await frames(p,2.6);await p.mouse.up();
    assert.equal(await mode(p),'lost');assert.equal(await depth(p),6);assert.ok(await p.locator('#again').isVisible());assert.ok(await p.locator('#progress').isHidden());
    const clip={x:115,y:100,width:60,height:130};const before=await p.screenshot({clip});await frames(p,.19);const after=await p.screenshot({clip});assert.ok(!before.equals(after));
    await p.waitForTimeout(500);await p.locator('#again').tap();assert.ok(await p.locator('#wipe').evaluate(e=>e.classList.contains('sweep')));await p.waitForTimeout(890);
    assert.equal(await mode(p),'ready');assert.equal(await depth(p),0);
    await p.keyboard.down('Space');await frames(p,3);await p.keyboard.up('Space');assert.equal(await mode(p),'won');assert.equal(await depth(p),31);
    await p.waitForTimeout(500);await p.locator('#again').tap();await p.waitForTimeout(890);assert.equal(await p.locator('#current').textContent(),'02');
    await p.reload();await p.waitForSelector('#board[data-mode="ready"]');assert.equal(await p.locator('#current').textContent(),'02');await p.locator('#settings').tap();assert.equal(await p.locator('#sound').getAttribute('aria-pressed'),'false');await context.close();
    console.log('PASS phone controls, pause/settings, charge ring, death bounce, retry wipe, win and saved level');
    const powered=await device(7,false,true);await powered.p.mouse.move(180,370);await powered.p.mouse.down();await frames(powered.p,2.45);
    assert.ok(await powered.p.locator('#ring.hot').isVisible());assert.equal(await mode(powered.p),'play');
    assert.equal(await powered.p.locator('#board').getAttribute('data-shape'),'fan');await frames(powered.p,2.5);assert.equal(await mode(powered.p),'won');await powered.context.close();
    console.log('PASS tall high-density viewport, full charge, third tower profile and protected descent');
    const fallback=await device(1,true);await fallback.p.mouse.move(147,250);await fallback.p.mouse.down();await frames(fallback.p,.81);
    assert.ok(await depth(fallback.p)>4);assert.equal(await fallback.p.evaluate(()=>!!document.querySelector('#scene').getContext('2d')),true);await fallback.context.close();
    assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
    console.log('PASS Canvas fallback, no JS errors, all game resources local');
  }finally{await b.close();server.close();}
}
test().catch(e=>{console.error(e);server.close();process.exitCode=1;});
