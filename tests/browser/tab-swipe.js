/* Swiping between tabs with real touches, in a real Chrome at phone size. Needs only Node and an
   installed Chrome:  node tests/browser/tab-swipe.js
   It opens this folder's own copy of the app with its sample people. Nothing outside is contacted. */
const http = require('node:http'), fs = require('node:fs'), os = require('node:os'), path = require('node:path');
const { spawn } = require('node:child_process');
const root = path.join(__dirname, '..', '..'), PORT = 5611;
const TYPES = { '.html': 'text/html', '.js': 'application/javascript', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.webp': 'image/webp', '.json': 'application/json', '.woff2': 'font/woff2' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const shots = process.env.SHOTS || '';

const site = http.createServer((req, res) => {
  const f = path.join(root, decodeURIComponent(req.url.split('?')[0]).replace(/\/$/, '/index.html'));
  if (!f.startsWith(root) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': TYPES[path.extname(f)] || 'application/octet-stream' });
  res.end(fs.readFileSync(f));
});

// Chrome's own remote control, over the WebSocket that Node has built in.
async function openChrome(allow = '') {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'swipe-'));
  const proc = spawn(process.env.CHROME || 'google-chrome', ['--headless=new', '--no-sandbox', '--disable-gpu', '--remote-debugging-port=0', `--user-data-dir=${dir}`,
    `--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE localhost${allow}`, 'about:blank'], { stdio: 'ignore' });
  const portFile = path.join(dir, 'DevToolsActivePort');
  for (let i = 0; i < 150 && !(fs.existsSync(portFile) && fs.readFileSync(portFile, 'utf8').includes('\n')); i++) await sleep(100);
  const port = fs.readFileSync(portFile, 'utf8').split('\n')[0];
  return { close: () => proc.kill(), tab: async () => (await fetch(`http://localhost:${port}/json/new?about:blank`, { method: 'PUT' })).json() };
}
async function openApp(chrome, { width = 360, height = 800, reduced = false } = {}) {
  const ws = new WebSocket((await chrome.tab()).webSocketDebuggerUrl);
  await new Promise((ok, no) => { ws.onopen = ok; ws.onerror = no; });
  let n = 0; const waiting = new Map(), errors = [];
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) { const w = waiting.get(d.id); waiting.delete(d.id); d.error ? w.no(new Error(d.error.message)) : w.ok(d.result); }
    else if (d.method === 'Runtime.exceptionThrown') errors.push(d.params.exceptionDetails.exception?.description || d.params.exceptionDetails.text);
  };
  const send = (method, params = {}) => new Promise((ok, no) => { waiting.set(++n, { ok, no }); ws.send(JSON.stringify({ id: n, method, params })); });
  const run = async (f, ...a) => {
    const r = await send('Runtime.evaluate', { expression: `(${f})(...${JSON.stringify(a)})`, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error(r.exceptionDetails.exception?.description || r.exceptionDetails.text);
    return r.result.value;
  };
  await send('Page.enable'); await send('Runtime.enable');
  await send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 2, mobile: true });
  await send('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: reduced ? 'reduce' : 'no-preference' }] });
  // Opening the app; called again, it is the app closed and opened, with what the phone kept.
  const open = async () => {
    await run(() => { window.__closing = true; }).catch(() => {});
    await send('Page.navigate', { url: `http://localhost:${PORT}/` });
    for (let i = 0; i < 150; i++) { await sleep(100); if (await run(() => !window.__closing && document.readyState === 'complete' && typeof handleGuestLogin === 'function' && typeof endTabSwipe === 'function')) break; }
    await run(() => { localStorage.setItem('hmbs_coach_discover_v1', '1'); localStorage.setItem('hmbs_pwa_dismissed', '1'); document.getElementById('ageGateOverlay')?.remove(); handleGuestLogin(); });
    await sleep(1500);
  };
  await open();
  const touch = (type, ...pts) => send('Input.dispatchTouchEvent', { type, touchPoints: pts.map(([x, y], id) => ({ x, y, id })) });
  const app = {
    run, touch, errors, reopen: open,
    tab: async (t) => { await run((t) => { switchTab(t); }, t); await sleep(500); },
    middle: (sel, fy = 0.5) => run((s, fy) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height * fy]; }, sel, fy),
    async swipe([x, y], dx, dy = 0, { steps = 12, ms = 12, end = 'touchEnd', halfway } = {}) {
      await touch('touchStart', [x, y]);
      for (let i = 1; i <= steps; i++) { await touch('touchMove', [x + (dx * i) / steps, y + (dy * i) / steps]); await sleep(ms); }
      if (halfway) await halfway();
      await touch(end);
    },
    // The open screen, the lit tab, and whether anything was left out of place.
    where: () => run(() => [appState.currentScreen, document.querySelector('.nav-tab.active').dataset.tab, document.querySelectorAll('.tab-coming, .tab-leaving, .screen[inert], .screen[style*="translate"]').length]),
    png: async () => (await send('Page.captureScreenshot', { format: 'png' })).data,
    async shot(name) { if (shots) fs.writeFileSync(path.join(shots, name + '.jpg'), Buffer.from((await send('Page.captureScreenshot', { format: 'jpeg', quality: 45 })).data, 'base64')); },
  };
  return app;
}

let failed = 0;
function is(what, got, want) {
  const ok = JSON.stringify(got) === JSON.stringify(want);
  if (!ok) failed++;
  // "::error::" lines show in the checks on GitHub.
  console.log(ok ? `ok - ${what}` : `::error::not ok - ${what}: ${JSON.stringify(got)}, expected ${JSON.stringify(want)}`);
}

async function main() {
  await new Promise((r) => site.listen(PORT, r));
  const chrome = await openChrome();
  try {
    const p = await openApp(chrome);
    const at = async (what, screen) => { await sleep(500); is(what, await p.where(), [screen, screen === 'matches' ? 'chatsList' : screen, 0]); };
    const first = () => p.run(() => profileStack[0] && profileStack[0].id);
    const [, topY] = await p.middle('#appHeader'), [, barY] = await p.middle('#bottomNav', 0.4), card = await p.middle('.card-stack');

    // Discover: the cards keep their swipe
    await p.shot('1-discover');
    for (const [dx, what] of [[-160, 'pass'], [160, 'like']]) {
      const before = await first();
      await p.swipe(card, dx); await sleep(900);
      is(`a card swipe still decides (${what}) and stays on Discover`, [(await p.where())[0], (await first()) !== before], ['discovery', true]);
      await p.run(() => { closeAnyOpenModal(); }); await sleep(300);
    }
    const buttons = await p.middle('#actionRow'); await p.swipe([buttons[0] + 90, buttons[1]], -170); await at('the buttons on the card do not change the tab', 'discovery');
    await p.swipe([280, topY], -180); await at('Discover: left on the top bar opens Gist', 'gist');
    await p.swipe([80, 420], 180); await at('Gist: right goes back to Discover', 'discovery');
    await p.swipe([80, topY], 180); await at('nothing before the first tab', 'discovery');
    await p.swipe([300, barY], -180); await at('Discover: left on the tab bar opens Gist', 'gist');
    await p.swipe([300, 520], -190, 0, { halfway: () => p.shot('2-halfway') }); await at('Gist: left opens Chats', 'chatsList'); await p.shot('3-chats');

    // Chats: the rows keep theirs
    const row = '#chatsConvoList .convo-swipe-wrapper .convo-item';
    if (!(await p.run((s) => document.querySelectorAll(s).length, row))) await p.run(() => {
      const who = PROFILES_DATA[0]; matchedUsers.unshift({ ...who }); conversations[who.id] = { messages: [{ id: 'm1', sender: 'them', text: 'How far?', timestamp: Date.now() }] }; renderChatsInbox();
    });
    const shift = () => p.run((s) => [appState.currentScreen, new DOMMatrix(getComputedStyle(document.querySelector(s)).transform).e], row);
    const [rx, ry] = await p.middle(row);
    await p.swipe([rx + 80, ry], -150); await sleep(400); is('a chat row pulled left shows Archive and Delete', await shift(), ['chatsList', -144]); await p.shot('4-row');
    await p.swipe([60, ry], 150); await sleep(400); is('and pulled right it closes', await shift(), ['chatsList', 0]);
    await p.swipe([80, ry], 180); await at('a closed row pulled right opens Gist', 'gist');
    await p.tab('chatsList');
    await p.touch('touchStart', [rx, ry]); await sleep(650); for (const x of [40, 90, 150]) await p.touch('touchMove', [rx + x, ry]); await p.touch('touchEnd'); await sleep(400);
    is('a long press opens the options and does not swipe', await p.run(() => [appState.currentScreen, !!document.getElementById('convoActionSheetOverlay')]), ['chatsList', true]);
    await p.swipe([80, 200], 200); await sleep(400); is('nothing behind an open sheet', (await p.where())[0], 'chatsList');
    await p.run(() => { closeConvoActionSheet(); }); await sleep(300);
    await p.touch('touchStart', [rx - 40, ry]); await p.touch('touchEnd'); await sleep(600); is('a tap on a row opens the chat', await p.run(() => appState.currentScreen), 'chat');
    await p.swipe([300, 350], -200); await sleep(400); is('no tab swipe inside a chat', await p.run(() => appState.currentScreen), 'chat');
    await p.run(() => { navBack(); }); await sleep(400);
    await p.swipe([300, topY], -200); await at('Chats: left on the top bar opens Profile', 'profile'); await p.shot('5-profile');
    await p.swipe([300, 600], -200); await at('nothing after the last tab', 'profile');

    // Scrolling, and touches that should do nothing
    await p.swipe([180, 620], 15, -320, { steps: 16 }); await sleep(500);
    is('up and down still scrolls', await p.run(() => [appState.currentScreen, document.querySelector('#profileScreen > .acct').scrollTop > 150]), ['profile', true]);
    await p.swipe([80, 600], 200, 40); await at('Profile: right opens Chats, also a little crooked', 'chatsList');
    await p.swipe([10, topY], 220); await at('the edge is left to the phone', 'chatsList');
    await p.swipe([100, topY], 60, 0, { ms: 45 }); await at('slow and short goes back', 'chatsList');
    await p.swipe([100, topY], 70, 0, { steps: 4, ms: 10 }); await at('a quick flick counts', 'gist');
    await p.swipe([300, 520], -200, 0, { end: 'touchCancel' }); await at('taken over by the phone: stays', 'gist');

    // Quickly, and interrupted
    await p.swipe([300, topY], -200, 0, { steps: 5, ms: 8 }); await p.swipe([300, topY], -200, 0, { steps: 5, ms: 8 }); await at('two in a row', 'profile');
    await p.touch('touchStart', [80, topY]); for (const x of [30, 80, 130]) await p.touch('touchMove', [80 + x, topY]);
    await p.run(() => { switchTab('discovery'); }); await p.touch('touchMove', [260, topY]); await p.touch('touchEnd'); await at('another screen opening meanwhile wins', 'discovery');
    await p.tab('gist');
    await p.touch('touchStart', [300, 560]); for (const x of [30, 80, 130]) await p.touch('touchMove', [300 - x, 560]);
    await p.run(() => { renderGist(); }); await p.touch('touchMove', [120, 560]); await p.touch('touchEnd'); await at('a list redrawn under the finger still finishes', 'chatsList');

    // Matches, and a strip that scrolls sideways
    await p.tab('matches');
    const strip = await p.run(() => {
      const s = document.getElementById('dailyPicksRow'); document.getElementById('dailyPicksSection').style.display = '';
      if (s.scrollWidth <= s.clientWidth + 2) s.innerHTML = '<span style="flex:none;width:140px;height:120px;background:#888"></span>'.repeat(6);
      s.scrollIntoView({ block: 'center' }); const r = s.getBoundingClientRect(); return r.top + r.height / 2;
    });
    await p.swipe([300, strip], -160); await sleep(600);
    is('a strip of people scrolls and the tab stays', await p.run(() => [appState.currentScreen, document.getElementById('dailyPicksRow').scrollLeft > 20]), ['matches', true]);
    await p.swipe([80, topY], 200); await at('Matches: right opens Gist', 'gist');
    await p.run(() => { navBack(); }); await at('Back still leads to Discover', 'discovery');
    await p.run(() => { profileStack = []; renderCardStack(); }); await sleep(300); await p.shot('6-nobody-left');
    await p.swipe([300, card[1]], -200); await at('with no card left the whole page swipes', 'gist');
    const tab = await p.middle('.nav-tab[data-tab="profile"]'); await p.touch('touchStart', tab); await p.touch('touchEnd'); await at('tapping a tab works as before', 'profile');
    is('no errors on the page', p.errors, []);

    const calm = await openApp(chrome, { reduced: true });
    await calm.swipe([300, topY], -200, 0, { halfway: async () => is('reduced motion: nothing slides', await calm.where(), ['discovery', 'discovery', 0]) });
    await sleep(400); is('reduced motion: the tab still changes', await calm.where(), ['gist', 'gist', 0]);
    const wide = await openApp(chrome, { width: 1000, height: 700 });
    await wide.swipe([700, 30], -300); await sleep(400); is('wide screens keep the side menu only', (await wide.where())[0], 'discovery');
  } finally { chrome.close(); site.close(); }
  console.log(failed ? `${failed} failed` : 'all passed');
  process.exit(failed ? 1 : 0);
}
module.exports = { site, PORT, sleep, openChrome, openApp, is, failures: () => failed };
if (require.main === module) main().catch((e) => { console.log(`::error::${e.stack}`); process.exit(1); });
