const { site, PORT, sleep, openChrome, openApp } = require('./tab-swipe.js');
const SHOTS = [
  ['report', 360, 740, () => { switchTab('discovery'); reportUser(PROFILES_DATA[1]); }],
  ['report-small', 360, 600, () => { switchTab('discovery'); reportUser(PROFILES_DATA[1]); setTimeout(() => { const b = document.querySelector('#reportModalOverlay .sheet-body, #reportModalOverlay .dlg-body'); if (b) b.scrollTop = 9999; }, 200); }],
  ['discover', 360, 740, () => { profileStack.unshift({ ...PROFILES_DATA[0], id: 'real1', isRealUser: true, isNew: true, city: 'Ibadan, Oyo', location: undefined, distanceKm: 4, gist: null, prompts: [] }); renderCardStack(); switchTab('discovery'); }],
  ['filters', 360, 740, () => { switchTab('discovery'); openDiscoveryFilterModal(); }],
  ['safety-settings', 360, 740, () => { showScreen('settings'); setTimeout(() => { const t = [...document.querySelectorAll('#settingsScreen *')].find(e => e.children.length === 0 && /Recently ended chats/.test(e.textContent)); if (t) t.scrollIntoView({ block: 'center' }); }, 300); }],
  ['gist-long', 360, 740, () => { switchTab('gist'); }],
];
(async () => {
  await new Promise(r => site.listen(PORT, r));
  const c = await openChrome();
  for (const [name, width, height, f] of SHOTS) {
    try { const p = await openApp(c, { width, height }); await p.run(f); await sleep(1300); const png = await p.run(() => 1); const d = await p.jpg(); console.log(`PIC ${name} ${d}`); if (p.errors.length) console.log('ERR', name, p.errors.slice(0, 3).join(' | ').slice(0, 600)); } catch (e) { console.log('FAIL', name, e.message); }
  }
  c.close(); site.close(); process.exit(0);
})();
