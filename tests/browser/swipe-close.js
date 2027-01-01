/* Swiping pop-ups away with real touches, in a real Chrome at phone size, on the app's sample people:
     node tests/browser/swipe-close.js
   The phone, the page and the finger come from tab-swipe.js beside this file. */
const { site, PORT, sleep, openChrome, openApp, is, failures } = require('./tab-swipe.js');

// Every pop-up that opens without an account: how it opens, and where to look for it.
const CLOSES = {
  'a photo to send': ['await pickPhotos(1)', '#mediaSendPreview'],
  'a video to send': ['await pickPhotos(1, true)', '#mediaSendPreview'],
  'the emoji panel': ['openEmojiPicker()', '#emojiPickerPanel'],
  'any emoji': ['openEmojiSheet(() => {})', '#emojiSheet'],
  'forward to': ["document.getElementById('forwardModal').style.display = 'flex'", '#forwardModal'],
  'message info': ["openSheetDialog({ id: 'msgInfoSheet', title: 'Message info', body: 'Read' })", '#msgInfoSheet'],
  'call someone?': ["openSheetDialog({ id: 'callConfirmDialog', title: 'Call?', body: 'x', alert: true, narrow: true, onEscape: () => closeCallConfirmDialog() })", '#callConfirmDialog'],
  'delete a message': ['chooseDeleteMode(true)', '#deleteChoiceSheet'],
  'a link in a chat': ["openChatLink(null, 'https://example.com', false)", '#linkSafetySheet'],
  'contact page': ['openContactInfo(PROFILES_DATA[0].id)', '#contactInfoPage'],
  'photo viewer': ['openProfilePhotos(PROFILES_DATA[0].id, 0)', '#photoViewer'],
  'one photo': ["openFullPhotoModal('/icons/icon-192.png')", '#fullPhotoModal'],
  'quick photo card': ['openQuickPhoto(PROFILES_DATA[0].id)', '#quickPhoto'],
  'a sticker': ['openStickerSheet(HMStickers.PACK[0].url)', '#stickerSheet'],
  'chat options': ["openSheetDialog({ id: 'x1', title: 'Chat', body: 'x' })", '#x1'],
  'archived chats': ['openArchivedChatsModal()', '#archivedChatsModal'],
  'official account': ['openOfficialChannel()', '#officialScreen'],
  'report or block': ["openChat(PROFILES_DATA[0].id); reportUser()", '#reportModalOverlay'],
  'safety centre': ['openSafetyToolkit()', '#safetyToolkitModal'],
  'share my date': ['openShareMyDate(PROFILES_DATA[0].id)', '#dateShareModal'],
  'did you meet?': ["document.activeElement?.blur(); const id = PROFILES_DATA[0].id, at = Date.now() - 2 * 86400000; openChat(id); conversations[id] = conversations[id] || { messages: [] }; conversations[id].messages = [{ id: 'linkup_' + Date.now(), sender: 'me', text: 'x', timestamp: at, linkup: { what: 'Suya', place: 'Yaba', atMs: at, in: [myMemberId(), id], state: 'open', by: id, offBy: '' } }]; setMetAnswers(myMemberId(), {})", '#metSheet'],
  'blocked people': ['openBlockedUsersModal()', '#blockedUsersModalOverlay'],
  'filters': ['openDiscoveryFilterModal()', '#discoveryFilterModal'],
  'a full profile': ['openProfileDetailSheet(PROFILES_DATA[1].id)', '#profileDetailModal'],
  'a new match': ['triggerMatchPopup(PROFILES_DATA[1])', '#matchPopup'],
  'plans': ["openPaywall('default')", '#paywallModal'],
  'search people': ['openSearchModal()', '#searchModalOverlay'],
  'terms': ["showLegalModal('terms')", '#legalModal'],
  'edit profile': ['openEditProfileModal()', '#editProfileModal'],
  'your card': ['openProfileCardPreview()', '#profilePreviewModal'],
  'reset password': ["document.getElementById('forgotPasswordModal').style.display = 'flex'", '#forgotPasswordModal'],
  'email code': ["document.getElementById('emailCodeModal').style.display = 'flex'", '#emailCodeModal'],
  'phone number': ["document.getElementById('phoneVerifyModal').style.display = 'flex'", '#phoneVerifyModal'],
  'username': ["document.getElementById('editUsernameModal').style.display = 'flex'", '#editUsernameModal'],
  'reactions': ["document.getElementById('reactionInfoModal').style.display = 'flex'", '#reactionInfoModal'],
  'rate the app': ["document.getElementById('ratingModalOverlay').style.display = 'flex'", '#ratingModalOverlay'],
  'app themes': ['openThemesPage()', '#themesPage'],
  'text size': ['openTextSizeSheet()', '#textSizeSheet'],
  'video call quality': ['openVideoQualityModal()', '#videoQualityModalOverlay'],
  'camera and microphone': ['openDevicePermissionsModal()', '#devicePermissionsModalOverlay'],
  'invite friends': ['openInviteSheet()', '#inviteSheet'],
  'a yes or no question': ["window._answer = '?'; confirmDialog({ title: 'Sign out?', message: 'x' }).then((v) => { window._answer = v; })", '#confirmDialog'],
};
const STAYS = {
  '"Are you safe?"': ["showDateCheckIn(true)", '#dateCheckInModal'],
  'the 112 page': ['openEmergencyHelp()', '#urgentHelpSheet'],
  'hold to unmatch': ['openGentleUnmatchModal(PROFILES_DATA[0].id)', '#unmatchReasonModal'],
  'hold to block': ["confirmDialog({ title: 'Block?', message: 'x', hold: true, danger: true })", '#confirmDialog'],
  'a notice with one button': ["confirmDialog({ title: 'If you are in danger', message: 'x', cancelLabel: null })", '#confirmDialog'],
  'a View once photo': ["showViewOnceViewer('/icons/icon-192.png', false)", '#viewOnceViewer'],
  'a ringing call': ["showIncoming()", '#incomingCallPrompt'],
  'a call': ["document.getElementById('voiceCallOverlay').style.display = 'flex'", '#voiceCallOverlay'],
  'the welcome steps': ["document.getElementById('onboardingWizard').style.display = 'flex'; dialogOpened(document.getElementById('onboardingWizard'), {})", '#onboardingWizard'],
};

async function main() {
  await new Promise((r) => site.listen(PORT, r));
  const chrome = await openChrome();
  try {
    const prepare = (p) => p.run(() => {
      window.pickPhotos = async (n, video) => {
        const c = document.createElement('canvas'); c.width = 900; c.height = 1200;
        const x = c.getContext('2d'), g = x.createLinearGradient(0, 0, 900, 1200); g.addColorStop(0, '#ff7a59'); g.addColorStop(1, '#5b2a86'); x.fillStyle = g; x.fillRect(0, 0, 900, 1200);
        const blob = await new Promise((r) => c.toBlob(r, 'image/jpeg'));
        const files = Array.from({ length: n }, (_, i) => new File([blob], 'p' + i + (video ? '.mp4' : '.jpg'), { type: video ? 'video/mp4' : 'image/jpeg' }));
        sendImageMessage({ target: { files, value: '' } });
      };
      window.showIncoming = () => { const d = document.createElement('div'); d.id = 'incomingCallPrompt'; d.className = 'incoming-call'; d.setAttribute('aria-modal', 'true'); document.body.appendChild(d); };
    });
    const p = await openApp(chrome); await prepare(p);
    const open = (code) => p.run(async (c) => { await (0, eval)(`(async () => { ${c} })()`); }, code);
    const shown = (sel) => p.run((s) => { const e = document.querySelector(s); return Boolean(e && e.getClientRects().length); }, sel);
    // Where the pop-up's moving part is, and whether a style of ours was left on it.
    const left = (sel) => p.run((s) => { const e = document.querySelector(s); return e ? [e, ...e.children].filter((x) => /translate3d|background-color/.test(x.getAttribute('style') || '')).length : 0; }, sel);
    const down = (at, dy = 260, more = {}) => p.swipe(at, 0, dy, more);
    const MID = [180, 480];
    const inside = (sel) => p.run((s) => { const r = (document.querySelector(s + ' > .sheet, ' + s + ' > .qp, ' + s + ' > .ts-dialog, ' + s + ' > .stk-sheet, ' + s + ' > .emoji-sheet') || document.querySelector(s)).getBoundingClientRect(); return [r.left + r.width / 2, Math.min(r.top + 34, window.innerHeight - 40)]; }, sel);
    const tap = async (at) => { await p.touch('touchStart', at); await p.touch('touchEnd'); await sleep(350); };

    // The one they asked for
    await p.run(() => { openChat(PROFILES_DATA[0].id); }); await sleep(700);
    await open('await pickPhotos(1)'); await sleep(400);
    await down(MID, 230, { halfway: () => p.shot('1-photo-halfway') }); await sleep(400);
    is('a photo to send: swiped down, it closes and the chat is still there', [await shown('#mediaSendPreview'), await p.run(() => [appState.currentScreen, _mpxQueue.length])], [false, ['chat', 0]]);
    await open('await pickPhotos(1)'); await sleep(400);
    is('it opens again in its place', [await shown('#mediaSendPreview'), await left('#mediaSendPreview')], [true, 0]);
    await down(MID, 60, { ms: 45 }); await sleep(400); is('slow and short: it stays', [await shown('#mediaSendPreview'), await left('#mediaSendPreview')], [true, 0]);
    await down(MID, -260); await sleep(300); is('up: it stays', await shown('#mediaSendPreview'), true);
    await p.swipe(MID, 170, 60); await sleep(300); is('sideways: it stays', await shown('#mediaSendPreview'), true);
    await down(MID, 260, { end: 'touchCancel' }); await sleep(400); is('the phone took the touch: it stays', [await shown('#mediaSendPreview'), await left('#mediaSendPreview')], [true, 0]);
    await p.touch('touchStart', MID); await p.touch('touchMove', [180, 560]); await p.touch('touchMove', [180, 640]); await p.touch('touchStart', [180, 640], [260, 640]); await p.touch('touchMove', [180, 700], [260, 700]); await p.touch('touchEnd'); await sleep(400);
    is('a second finger: it stays', [await shown('#mediaSendPreview'), await left('#mediaSendPreview')], [true, 0]);
    await p.run(() => { const c = document.getElementById('mpxCaptionInput'); c.value = 'See my new shoe'; c.dispatchEvent(new Event('input', { bubbles: true })); });
    await down(MID); await sleep(500); await p.shot('2-caption-question');
    is('with a caption typed it asks first', [await shown('#confirmDialog'), await shown('#mediaSendPreview'), await left('#mediaSendPreview')], [true, true, 0]);
    await tap(await p.middle('#confirmDialog [data-r="0"]')); is('Keep it: photo and words are still there', [await shown('#mediaSendPreview'), await p.run(() => document.getElementById('mpxCaptionInput').value)], [true, 'See my new shoe']);
    await down(MID); await sleep(500); await tap(await p.middle('#confirmDialog [data-r="1"]')); is('Discard: closed', await shown('#mediaSendPreview'), false);
    await open('await pickPhotos(3)'); await sleep(400); await down(MID); await sleep(500);
    is('several photos: asks first', [await shown('#confirmDialog'), await p.run(() => document.getElementById('confirmTitle').textContent)], [true, 'Discard these 3?']);
    await tap(await p.middle('#confirmDialog [data-r="1"]'));
    await open('await pickPhotos(1)'); await sleep(300); await tap(await p.middle('#mpxCancelBtn')); is('the X still closes it', await shown('#mediaSendPreview'), false);
    await open('await pickPhotos(1)'); await sleep(300); await p.run(() => { navBack(); }); await sleep(300); is('Back still closes it', [await shown('#mediaSendPreview'), await p.run(() => appState.currentScreen)], [false, 'chat']);

    // Everything else that opens over the page
    for (const [name, [code, sel]] of Object.entries(CLOSES)) {
      try { await open(code); } catch (e) { is(`${name} opens`, e.message.split('\n')[0], 'open'); continue; }
      await sleep(550);
      if (!(await shown(sel))) { is(`${name} opens`, false, true); continue; }
      await down(await inside(sel), 300); await sleep(750);
      is(`${name}: closes`, [await shown(sel), await left(sel)], [false, 0]);
      await p.run((s) => { const e = document.querySelector(s); if (e && e.getClientRects().length) { try { closeAnyOpenModal(); } catch (_) {} } }, sel); await sleep(60);
    }
    is('a question swiped away counts as no', await p.run(() => window._answer), false);
    for (const [name, [code, sel]] of Object.entries(STAYS)) {
      await open(code); await sleep(400);
      const was = await shown(sel); await down(await inside(sel), 300); await sleep(500);
      is(`${name}: stays`, [was, await shown(sel), await left(sel)], [true, true, 0]);
      await p.run((s) => { const e = document.querySelector(s); if (s === '#incomingCallPrompt') e.remove(); else if (e._close) e._close(); else if (e.id === 'confirmDialog' || e.id === 'viewOnceViewer') { dialogClosed(e); e.remove(); } else { e.style.display = 'none'; dialogClosed(e); } }, sel); await sleep(100);
    }

    // "typing…" on the chat list: one line changes, and nothing moves
    await p.run(() => { const u = PROFILES_DATA[0]; matchedUsers = [{ ...u }, { ...PROFILES_DATA[1] }]; matchedUsers.forEach((m) => { conversations[m.id] = { messages: [{ id: 'm1', sender: 'them', text: 'Good evening', timestamp: Date.now() - 60000 }] }; }); });
    await p.tab('chatsList');
    is('someone typing shows in their row, and the row keeps its size and place', await p.run(() => {
      const row = document.querySelector('.convo-swipe-wrapper'), id = row.dataset.partnerId, line = () => row.querySelector('.convo-preview').textContent.trim(), size = () => JSON.stringify(row.getBoundingClientRect()), was = line(), at = size();
      _typing.set(id, { on: Date.now() + 1e9, timer: null }); paintTyping(id);
      const said = line(), same = size() === at && document.querySelector('.convo-swipe-wrapper') === row; typingOver(id);
      return [said, same, line() === was && size() === at];
    }), ['typing…', true, true]);

    // The page zooms in a browser and not as an app; a profile photo zooms under two fingers either way
    const scale = () => p.run(() => Math.round(window.visualViewport.scale * 100) / 100);
    const spread = async (y = 420) => { await p.touch('touchStart', [150, y], [210, y]); for (let i = 1; i <= 10; i++) { await p.touch('touchMove', [150 - i * 9, y], [210 + i * 9, y]); await sleep(16); } };
    await p.run(() => { document.documentElement.classList.add('is-app'); switchTab('profile'); }); await sleep(500);
    await spread(); await p.touch('touchEnd'); await sleep(300); is('opened as an app, two fingers don’t zoom the page', await scale(), 1);
    await open('openProfilePhotos(PROFILES_DATA[0].id, 0)'); await sleep(600);
    await spread(); const big = await p.run(() => { const i = document.querySelector('#photoViewer .pv-slide img'); return i.getBoundingClientRect().width / i.offsetWidth > 2; });
    await p.touch('touchEnd'); await sleep(400); is('a profile photo does, and goes back', [big, await p.run(() => document.querySelector('#photoViewer .pv-slide img').style.transform), await scale()], [true, '', 1]);
    await p.run(() => { closePhotoViewer(); document.documentElement.classList.remove('is-app'); }); await sleep(200);

    // Lists, sliders and typing inside
    await p.tab('discovery');
    await open('openProfileDetailSheet(PROFILES_DATA[1].id)'); await sleep(500);
    const scrolled = () => p.run(() => Math.round(document.getElementById('detailSheetContent').scrollTop));
    await down([180, 640], -300, { steps: 16 }); await sleep(500); const far = await scrolled();
    is('a full profile still scrolls', [far > 100, await shown('#profileDetailModal')], [true, true]);
    await down([180, 400], 90, { steps: 8, ms: 30 }); await sleep(500); is('scrolled down, a swipe down scrolls back up first', [(await scrolled()) < far, await shown('#profileDetailModal')], [true, true]);
    await p.run(() => { document.getElementById('detailSheetContent').scrollTop = 0; }); await sleep(100);
    await down([180, 400], 240, { halfway: () => p.shot('3-profile-halfway') }); await sleep(750); is('at the top, it closes', await shown('#profileDetailModal'), false);
    await open('openProfileDetailSheet(PROFILES_DATA[2].id)'); await sleep(600); is('the next profile opens in its place', [await shown('#profileDetailModal'), await left('#profileDetailModal')], [true, 0]);
    await tap(await p.middle('.detail-sheet-close-btn')); await sleep(300);

    await open('openDiscoveryFilterModal()'); await sleep(500); await p.shot('4-filters');
    const slider = await p.middle('#filterDistanceSlider'), was = await p.run(() => document.getElementById('filterDistanceSlider').value);
    await p.swipe([slider[0], slider[1]], 90, 120); await sleep(400); is('a slider: the sheet stays', await shown('#discoveryFilterModal'), true);
    await p.swipe([slider[0], slider[1]], 110, 4); await sleep(300); is('and the slider still moves', await p.run((v) => document.getElementById('filterDistanceSlider').value !== v, was), true);
    await tap(await p.middle('#filterIntentChips [data-intent="friendship"]')); is('a tap inside still works', await p.run(() => document.querySelector('#filterIntentChips .active').dataset.intent), 'friendship');
    await p.run(() => { document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' })); }); await sleep(300); is('Escape still closes', await shown('#discoveryFilterModal'), false);

    const type = (sel, text) => p.run((s, t) => { const f = document.querySelector(s); f.focus(); f.value = t; f.dispatchEvent(new Event('input', { bubbles: true })); f.blur(); }, sel, text);
    await open('openShareMyDate(PROFILES_DATA[0].id)'); await sleep(400); await type('#datePlace', 'Cafe Neo'); await down(await inside('#dateShareModal')); await sleep(500);
    is('words typed: it asks first', [await shown('#confirmDialog'), await shown('#dateShareModal')], [true, true]);
    await tap(await p.middle('#confirmDialog [data-r="0"]')); is('Keep it: the words are still there', await p.run(() => document.getElementById('datePlace').value), 'Cafe Neo');
    await down(await inside('#dateShareModal')); await sleep(500); await tap(await p.middle('#confirmDialog [data-r="1"]')); is('Close it: closed', await shown('#dateShareModal'), false);
    await open('openSearchModal()'); await sleep(400); await type('#searchModalOverlay input', 'ada'); await down(await inside('#searchModalOverlay')); await sleep(500); is('a search asks nothing', [await shown('#confirmDialog'), await shown('#searchModalOverlay')], [false, false]);
    await p.tab('profile'); await open('openEditProfileModal()'); await sleep(500); await type('#editProfileModal textarea', 'New words about me'); await down(await inside('#editProfileModal')); await sleep(600); await p.shot('5-edit-question');
    is('Edit profile with changes: its own question', await p.run(() => document.getElementById('confirmTitle')?.textContent), 'Leave without saving?');
    await tap(await p.middle('#confirmDialog [data-r="0"]')); is('Keep editing: still open and in place', [await shown('#editProfileModal'), await left('#editProfileModal')], [true, 0]);
    await down(await inside('#editProfileModal')); await sleep(500); await tap(await p.middle('#confirmDialog [data-r="1"]')); is('Discard changes: closed', await shown('#editProfileModal'), false);

    await open("openPaywall('default')"); await sleep(400); await p.run(() => { document.getElementById('paywallCta').setAttribute('aria-busy', 'true'); }); await down(await inside('#paywallModal')); await sleep(500);
    is('a payment being checked: it stays', await shown('#paywallModal'), true); await p.run(() => { document.getElementById('paywallCta').removeAttribute('aria-busy'); closePaywall(); });

    // Photos sideways, and the pull to refresh behind a sheet
    await open("openPhotoViewer(['/icons/icon-192.png', '/icons/icon-512.png'], 0, 'Ada')"); await sleep(500); await p.swipe([300, 400], -220, 10); await sleep(700);
    is('photos still turn sideways', await p.run(() => document.getElementById('pvCount').textContent), '2 of 2'); await p.shot('6-photo-viewer');
    await p.run(() => { document.querySelectorAll('.pv-slide img').forEach((i) => i.classList.add('zoom')); }); await down([180, 400]); await sleep(400); is('zoomed in, it stays', await shown('#photoViewer'), true);
    await p.run(() => { document.querySelectorAll('.pv-slide img').forEach((i) => i.classList.remove('zoom')); }); await down([180, 400]); await sleep(500); is('and closes when not', await shown('#photoViewer'), false);
    await p.tab('matches'); await p.run(() => { window._refreshed = 0; const f = refreshAppData; refreshAppData = (...a) => { window._refreshed++; return f(...a); }; });
    await open('openProfileDetailSheet(PROFILES_DATA[1].id)'); await sleep(500); await down([180, 300], 330); await sleep(800);
    is('closing a sheet does not refresh the page behind it', [await shown('#profileDetailModal'), await p.run(() => window._refreshed)], [false, 0]);

    // The tabs still swipe afterwards, and not from an open sheet
    await p.tab('gist'); await open("openSheetDialog({ id: 'x2', title: 'Sheet', body: 'x' })"); await sleep(300); await p.swipe([300, 720], -200); await sleep(400); is('sideways on a sheet changes no tab', (await p.where())[0], 'gist');
    await down(await inside('#x2')); await sleep(400); await p.swipe([300, 420], -200); await sleep(500); is('and once it is gone the tabs swipe again', await p.where(), ['chatsList', 'chatsList', 0]);
    is('no errors on the page', p.errors, []);

    const calm = await openApp(chrome, { reduced: true });
    await calm.run(() => { openDiscoveryFilterModal(); }); await sleep(300);
    await calm.swipe([180, 760], 0, 0, { steps: 1 });
    const head = await calm.run(() => { const r = document.querySelector('#discoveryFilterModal .sheet').getBoundingClientRect(); return [r.left + r.width / 2, r.top + 30]; });
    await calm.swipe(head, 0, 240, { halfway: async () => is('reduced motion: nothing slides', await calm.run(() => document.querySelector('#discoveryFilterModal .sheet').style.transform), '') });
    await sleep(400); is('reduced motion: it still closes', await calm.run(() => document.getElementById('discoveryFilterModal').getClientRects().length), 0);
    is('no errors there either', calm.errors, []);
  } finally { chrome.close(); site.close(); }
  console.log(failures() ? `${failures()} failed` : 'all passed');
  process.exit(failures() ? 1 : 0);
}
main().catch((e) => { console.log(`::error::${e.stack}`); process.exit(1); });
