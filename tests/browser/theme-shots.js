/* Pictures of the app in its themes, at phone size, on the app's sample people:
     THEMES=ocean,snow SCREENS=chat,profile SHOTS=folder node tests/browser/theme-shots.js
   Without THEMES every theme is taken; without SHOTS nothing is written, only errors are checked.
   READ=1 also measures every word on each screen against the pixels behind it, and prints the ones
   that are hard to read (below 4.5, or 3 for large text).
   Free colours are named dark, light, dark-onyx, light-ink and so on. */
const { site, PORT, sleep, openChrome, openApp } = require('./tab-swipe.js');
const SCREENS = {
  discover: "switchTab('discovery')",
  detail: "switchTab('discovery'); openProfileDetailSheet(PROFILES_DATA[1].id)",
  gist: "switchTab('gist')",
  chats: "switchTab('chatsList')",
  chat: 'openChat(PROFILES_DATA[0].id)',
  media: 'mixedChat(); openChat(PROFILES_DATA[1].id)',
  matches: "switchTab('matches')",
  profile: "switchTab('profile')",
  settings: "showScreen('settings')",
  themes: 'openThemesPage()',
  look: "appState.isVip = false; appState.vipLevel = null; openThemesPage(); document.querySelector('[data-gold-theme=\"flamingo\"]').click()",
  locked: 'appState.isVip = false; appState.vipLevel = null; openThemesPage()',
  lockedgold: "appState.isVip = false; appState.vipLevel = null; openThemesPage(); document.querySelectorAll('.themes-sec')[1].scrollIntoView()",
  plans: "appState.isVip = false; appState.vipLevel = null; openPaywall('default')",
  match: 'triggerMatchPopup(PROFILES_DATA[1])',
  filters: "switchTab('discovery'); openDiscoveryFilterModal()",
  emoji: 'openChat(PROFILES_DATA[0].id); openEmojiPicker()',
  confirm: "switchTab('profile'); confirmDialog({ title: 'Sign out?', message: 'You can sign back in any time.' })",
  edit: "switchTab('profile'); openEditProfileModal()",
  contact: 'openChat(PROFILES_DATA[0].id); openContactInfo(PROFILES_DATA[0].id)',
};
// Every word that shows: where it is, its colour, and its size.
const words = () => {
  const out = [], walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walk.nextNode()) {
    const n = walk.currentNode, el = n.parentElement, text = n.textContent.trim();
    if (!text || !el || el.closest('script, style, svg')) continue;
    const range = document.createRange(); range.selectNodeContents(n);
    const r = range.getClientRects()[0], c = getComputedStyle(el);
    if (!r || r.width < 4 || r.bottom < 0 || r.top > innerHeight || r.left < 0 || r.right > innerWidth + 2 || c.visibility === 'hidden') continue;
    const hit = document.elementFromPoint(r.left + r.width / 2, Math.min(innerHeight - 1, Math.max(0, r.top + r.height / 2)));
    if (!hit || !(hit === el || el.contains(hit) || hit.contains(el))) continue;
    let alpha = 1; for (let a = el; a; a = a.parentElement) alpha *= Number(getComputedStyle(a).opacity);
    const size = parseFloat(c.fontSize), rgb = (c.webkitTextFillColor || c.color).match(/[\d.]+/g).map(Number);
    if (alpha * (rgb[3] ?? 1) < 0.05) continue;
    out.push({ text: text.slice(0, 30), at: (el.id && '#' + el.id) || '.' + String(el.className).split(' ').join('.'), r: [r.left, r.top, r.width, r.height], rgb, alpha, large: size >= 24 || (size >= 18.6 && Number(c.fontWeight) >= 700), off: Boolean(el.closest(':disabled')) });
  }
  const st = document.createElement('style'); st.id = 'noWords';
  st.textContent = '*,*::before,*::after{transition:none!important}*{color:transparent!important;-webkit-text-fill-color:transparent!important;text-shadow:none!important}';
  document.head.appendChild(st);
  return out;
};
const measure = async (list, png) => {
  document.getElementById('noWords')?.remove();
  const img = new Image(); img.src = 'data:image/png;base64,' + png; await img.decode();
  const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(img, 0, 0);
  const k = img.width / innerWidth, lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }, lum = (r, gr, b) => 0.2126 * lin(r) + 0.7152 * lin(gr) + 0.0722 * lin(b);
  return list.map((w) => {
    const [x, y, wd, h] = w.r.map((v) => Math.round(v * k)); if (y < 0 || y + h > img.height) return null;
    const d = g.getImageData(x, y, Math.max(1, wd), Math.max(1, h)).data, a = w.alpha * (w.rgb[3] ?? 1), all = [];
    for (let i = 0; i < d.length; i += 12) {
      const b = lum(d[i], d[i + 1], d[i + 2]), t = lum(...[0, 1, 2].map((j) => w.rgb[j] * a + d[i + j] * (1 - a)));
      all.push((Math.max(b, t) + 0.05) / (Math.min(b, t) + 0.05));
    }
    all.sort((p, q) => p - q);
    return { text: w.text, at: w.at, ratio: all[Math.floor(all.length * 0.05)], need: w.large ? 3 : 4.5, off: w.off };
  }).filter((w) => w && !w.off && w.ratio < w.need).map((w) => `${w.ratio.toFixed(2)} "${w.text}" ${w.at}`);
};
async function main() {
  await new Promise((r) => site.listen(PORT, r));
  const chrome = await openChrome(' , EXCLUDE images.unsplash.com');
  const errors = [];
  try {
    const jobs = (process.env.JOBS || `${process.env.THEMES || ''}:${process.env.SCREENS || ''}`).split(';');
    const p = await openApp(chrome, { width: Number(process.env.WIDTH) || 360, height: Number(process.env.HEIGHT) || 800 });
    await p.run(() => {
      appState.isVip = true; appState.vipLevel = 'platinum';
      const T = Date.now(), m = (id, sender, text, min) => ({ id, sender, text, timestamp: T - min * 60000, status: 'read' });
      // A chat with a bit of everything: a photo, a voice note, a reply, a link, a call, an emoji by itself.
      window.mixedChat = () => {
        const add = (id, sender, more, min) => ({ ...m(id, sender, '', min), ...more });
        conversations[PROFILES_DATA[1].id] = { messages: [
          add('x1', 'them', { imageUrl: PROFILES_DATA[1].image, text: 'New shirt. What do you think?' }, 30), add('x2', 'me', { text: 'Sharp', replyTo: { id: 'x1', senderName: PROFILES_DATA[1].name, text: 'New shirt. What do you think?' } }, 29),
          add('x3', 'them', { isVoice: true, duration: '0:12' }, 28), add('x4', 'me', { isVoice: true, duration: '0:07' }, 27), add('x5', 'me', { text: 'The place is hookmebysam.com' }, 26), add('x6', 'me', { text: '😍' }, 25),
          add('x7', 'them', { text: 'Seen it', replyTo: { id: 'x5', senderName: 'You', text: 'The place is hookmebysam.com' } }, 24)] };
      };
      const talk = [['Hey, how was your weekend?', 'them'], ['Too good. We went to Tarkwa Bay on Saturday', 'me'], ['No way, I have been trying to go for months', 'them'], ['Then let us go this Saturday. I know a boat man who will not cheat us', 'me'], ['Deal. You are buying the suya though', 'them'], ['Fair. What time?', 'me']];
      PROFILES_DATA.slice(0, 5).forEach((who, i) => {
        if (!matchedUsers.some((u) => u.id === who.id)) matchedUsers.push({ ...who });
        conversations[who.id] = { messages: talk.slice(0, 6 - i).map(([t, s], k) => m('m' + i + k, s, t, 60 * i + 30 - k)) };
      });
    });
    for (const job of jobs) {
      const [t, s] = job.split(':');
      const themes = t ? t.split(',') : await p.run(() => APP_THEMES.map((x) => x.id)), screens = s ? s.split(',') : Object.keys(SCREENS);
      for (const th of themes) {
        await p.run((th) => {
          appState.isVip = true; appState.vipLevel = 'platinum';
          const free = /^(dark|light)(?:-(\w+))?$/.exec(th);
          if (free) { clearScene(); setPalette(free[2] || 'midnight'); setThemePreference(free[1]); } else setScene(th);
        }, th);
        for (const name of screens) {
          await p.run((code) => { document.getElementById('themeLook')?.remove(); appState.isVip = true; appState.vipLevel = 'platinum'; document.querySelectorAll('.toast-notification').forEach((t) => t.remove()); try { for (let i = 0; i < 8 && closeAnyOpenModal(); i++); } catch (_) { /* none open */ } document.getElementById('themesPage')?.remove(); document.getElementById('confirmDialog')?.remove(); (0, eval)(code); }, SCREENS[name]).catch((e) => errors.push(`${th} ${name}: ${e.message}`));
          await sleep(name === 'chat' || name === 'discover' ? 900 : 650);
          await p.shot(`${th}__${name}`);
          if (process.env.READ) {
            const list = await p.run(words), png = await p.png();
            for (const l of await p.run(measure, list, png)) console.log(`@@R ${th} ${name} ${l}`);
          }
        }
      }
    }
    errors.push(...p.errors);
  } finally { chrome.close(); site.close(); }
  errors.forEach((e) => console.log(`::error::${e}`));
  process.exit(errors.length ? 1 : 0);
}
main().catch((e) => { console.log(`::error::${e.stack}`); process.exit(1); });
