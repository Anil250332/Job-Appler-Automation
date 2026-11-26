const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn } = require('node:child_process');

test('real Chromium DOM: exact targets, stale controls, React setter, dropdowns and single submit', async () => {
  const browser = process.env.TEST_BROWSER || 'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe';
  assert.ok(fs.existsSync(browser), 'Set TEST_BROWSER to a Chromium executable for the DOM regression suite.');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'browser-agent-test-'));
  const content = fs.readFileSync(path.resolve('frontend/dist/content.js'), 'utf8');
  assert.ok(!/^import\s/m.test(content), 'Content script must be a standalone bundle.');
  const html = `<!doctype html><html><body>
    <div id="parent">Apply <button id="one" type="button">Apply</button></div>
    <button id="two" type="button">Apply</button>
    <button style="display:none">Hidden</button>
    <button disabled>Disabled</button>
    <form><label>Name <input name="name" id="name"></label>
    <label>Role <select id="role"><option value="a">Intern</option><option value="b">Developer</option></select></label>
    <label><input id="consent" type="checkbox">Confirm details</label>
    <button type="submit">Submit application</button></form>
    <script>window.chrome={runtime:{onMessage:{addListener(fn){window.handler=fn}}}};</script>
    <script>${content}</script>
    <script>
      const results=[];const check=(ok,name)=>{if(!ok)throw new Error(name);results.push(name)};
      const send=(type,payload={})=>{let result;handler({type,payload},{},r=>result=r);return result};
      const observe=()=>send('OBSERVE_PAGE').data;
      const target=(p,label)=>{const el=p.elements.find(e=>e.label===label);if(!el)throw new Error('Missing '+label+'; labels='+p.elements.map(e=>e.label).join('|'));return {snapshotId:p.snapshotId,elementId:el.elementId}};
      try {
        let clicks=0;document.querySelector('#one').onclick=()=>clicks++;
        check(!send('CLICK_ELEMENT',{text:'Apply'}).success,'ambiguous labels rejected');
        check(!send('CLICK_ELEMENT',{selector:'#parent'}).success,'parent div rejected');
        check(!send('CLICK_ELEMENT',{text:'Hidden'}).success,'hidden control rejected');
        let p=observe();let t=target(p,'Apply');
        check(send('CLICK_ELEMENT',t).success && clicks===1,'exact observed target clicked once');
        p=observe();t=target(p,'Apply');document.querySelector('#one').textContent='Different';
        check(!send('CLICK_ELEMENT',t).success && clicks===1,'stale target rejected');
        check(!send('TYPE_TEXT',{text:'wrong'}).success,'non-editable focused target rejected');
        const input=document.querySelector('#name');let ownSetter=0;let inputEvents=0;
        Object.defineProperty(input,'value',{get(){return Object.getOwnPropertyDescriptor(HTMLInputElement.prototype,'value').get.call(this)},set(){ownSetter++},configurable:true});
        input.addEventListener('input',()=>inputEvents++);
        p=observe();check(send('TYPE_TEXT',{...target(p,'Name'),text:'Raj'}).success && input.value==='Raj' && ownSetter===0 && inputEvents===1,'native controlled-input setter used');
        p=observe();check(send('SELECT_OPTION',{...target(p,'Role'),value:'b'}).success && document.querySelector('#role').value==='b','dropdown selected');
        p=observe();check(send('SET_CHECKED',{...target(p,'Confirm details'),checked:true}).success && document.querySelector('#consent').checked,'checkbox set');
        let submits=0;document.querySelector('form').onsubmit=e=>{e.preventDefault();submits++};
        p=observe();check(send('TYPE_TEXT',{...target(p,'Name'),text:'Raj',pressEnter:true}).success && submits===1,'Enter submits only once');
        p=observe();const overlay=document.createElement('div');overlay.style='position:fixed;inset:0;background:white;z-index:9999';document.body.append(overlay);
        check(!send('CLICK_ELEMENT',target(p,'Apply')).success,'covered target rejected');
        document.body.innerHTML='<pre id="result">PASS '+results.join('; ')+'</pre>';
      }catch(e){document.body.innerHTML='<pre id="result">FAIL '+e.message+'</pre>'}
    </script></body></html>`;
  const fixture = path.join(dir, 'fixture.html');
  fs.writeFileSync(fixture, html);
  // Edge's Windows launcher can detach from stdout. Use its isolated local CDP endpoint.
  const profile = path.join(dir, 'profile');
  const child = spawn(browser, ['--headless=new', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--disable-extensions', '--remote-debugging-port=0', '--user-data-dir=' + profile, 'about:blank'], { windowsHide: true, stdio: 'ignore' });
  const delay = ms => new Promise(resolve => setTimeout(resolve, ms));
  let ws;
  let closeBrowser;
  try {
    const portFile = path.join(profile, 'DevToolsActivePort');
    for (let i = 0; i < 100 && !fs.existsSync(portFile); i++) await delay(100);
    assert.ok(fs.existsSync(portFile), 'Headless browser did not expose its local test endpoint.');
    const [port, endpoint] = fs.readFileSync(portFile, 'utf8').trim().split(/\r?\n/);
    ws = new WebSocket('ws://127.0.0.1:' + port + endpoint);
    await new Promise((resolve, reject) => { ws.onopen = resolve; ws.onerror = reject; });
    let seq = 0;const pending = new Map();
    ws.onmessage = event => { const message = JSON.parse(event.data); const entry = pending.get(message.id); if(entry) { clearTimeout(entry.timer); pending.delete(message.id); message.error ? entry.reject(new Error(message.error.message)) : entry.resolve(message.result); } };
    const call = (method, params = {}, sessionId) => new Promise((resolve, reject) => { const id = ++seq; const timer = setTimeout(() => { pending.delete(id); reject(new Error('CDP timeout: ' + method)); }, 5000); pending.set(id, { resolve, reject, timer }); ws.send(JSON.stringify({ id, method, params, sessionId })); });
    closeBrowser = () => call('Browser.close');
    const created = await call('Target.createTarget', { url: 'file:///' + fixture.replace(/\\/g, '/') });
    const attached = await call('Target.attachToTarget', { targetId: created.targetId, flatten: true });
    let result = '';
    for (let i = 0; i < 100; i++) {
      const evaluated = await call('Runtime.evaluate', { expression: 'document.getElementById("result")?.textContent || ""', returnByValue: true }, attached.sessionId);
      result = evaluated.result?.value || '';
      if (result) break;
      await delay(100);
    }
    assert.match(result, /^PASS /, result || 'Fixture did not finish.');
    console.log(result);
  } finally {
    if (closeBrowser && ws.readyState === WebSocket.OPEN) await closeBrowser().catch(() => {});
    if (ws) ws.close();
    child.kill();
  }
});
