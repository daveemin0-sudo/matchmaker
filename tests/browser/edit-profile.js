/* Edit profile in a real Chrome at phone size: photos moved, changed and taken off, and the optional
   answers:  node tests/browser/edit-profile.js     Nothing outside is contacted. */
const { site, PORT, sleep, openChrome, openApp, is, failures } = require('./tab-swipe.js');

async function main() {
  await new Promise((r) => site.listen(PORT, r));
  const chrome = await openChrome();
  try {
    const p = await openApp(chrome, { width: 360, height: 740 });
    const tap = async (sel) => { await p.run((s) => document.querySelector(s).click(), sel); await sleep(300); };
    const order = () => p.run(() => [currentUser.photos.map((x) => window.__photos.indexOf(x)).join(''), window.__photos.indexOf(currentUser.image), document.querySelectorAll('#editProfilePhotoGrid .filled').length]);
    await p.run(() => {
      window.__photos = ['#7a4a2b', '#1f6f5c', '#8a1c4a'].map((c, i) => { const k = document.createElement('canvas'); k.width = 300; k.height = 375; const x = k.getContext('2d'); x.fillStyle = c; x.fillRect(0, 0, 300, 375); x.fillStyle = '#fff'; x.font = '160px sans-serif'; x.fillText(String(i + 1), 105, 240); return k.toDataURL('image/jpeg'); });
      Object.assign(currentUser, { photos: window.__photos.slice(), image: window.__photos[0], avatar: window.__photos[0], name: 'Ade', bio: 'Good food and gist', prompts: [], languages: '', height: '' });
      openEditProfileModal();
    });
    await sleep(400); await p.shot('edit-1');
    is('three photos, in order', await order(), ['012', 0, 3]);
    await tap('#editSlotInner2'); await p.shot('edit-2-menu');
    is('the menu is on top and can be pressed', await p.run(() => { const b = document.querySelector('#editPhotoMenu [data-act="main"]').getBoundingClientRect(); return Boolean(document.elementFromPoint(b.left + 20, b.top + b.height / 2).closest('#editPhotoMenu [data-act="main"]')); }), true);
    is('the last photo has nowhere later to go', await p.run(() => [...document.querySelectorAll('#editPhotoMenu [data-act]')].map((b) => b.dataset.act)), ['main', 'earlier', 'change', 'remove']);
    await tap('#editPhotoMenu [data-act="main"]'); is('made the main photo', await order(), ['201', 2, 3]);
    await tap('#editSlotInner0'); await tap('#editPhotoMenu [data-act="later"]'); is('moved later', await order(), ['021', 0, 3]);
    await tap('#editSlot0 .photo-slot-remove'); is('taken off: the next one is the main photo, with no gap', await order(), ['21', 2, 2]);
    await p.run(() => { closeEditProfileModal(); }); await sleep(200);
    is('photos are saved, so leaving asks nothing', await p.run(() => [Boolean(document.getElementById('confirmDialog')), document.getElementById('editProfileModal').style.display]), [false, 'none']);
    await p.run(() => openEditProfileModal()); await sleep(300);
    await p.run(() => document.getElementById('editLanguageChips').scrollIntoView({ block: 'end' })); await sleep(300);
    await tap('#editLanguageChips button:nth-child(3)'); await tap('#editLanguageChips button:nth-child(1)'); await p.shot('edit-3-answers');
    is('languages in one line', await p.run(() => [document.getElementById('editLanguages').value, document.getElementById('editHeight').options.length]), ['English, Yoruba', 72]);
    is('nothing is wider than the phone', await p.run(() => document.querySelector('#editProfileModal .edit-body').scrollWidth <= document.querySelector('#editProfileModal .edit-body').clientWidth), true);
    await p.run(() => { closeEditProfileModal(); }); await sleep(200);
    is('an answer not saved yet: it asks first', await p.run(() => document.getElementById('confirmMsg')?.textContent), 'What you changed in your answers will be lost. Your photos are already saved.');
    await tap('#confirmDialog [data-r="0"]');
    await p.run(() => { document.getElementById('editHeight').value = '5\'7" (170 cm)'; document.getElementById('editFamilyPlans').value = 'Want children'; saveProfile(); }); await sleep(300);
    is('saved', await p.run(() => [currentUser.height, currentUser.languages, currentUser.familyPlans]), ['5\'7" (170 cm)', 'English, Yoruba', 'Want children']);
    await p.run(() => openProfileDetailSheet('x1', null, { profile: { ...currentUser, id: 'x1', name: 'Tomi', age: 27, children: 'No children yet', isRealUser: true } })); await sleep(700);
    is('and shown on a profile', await p.run(() => [...document.querySelectorAll('.detail-fact')].map((f) => f.textContent.replace(/\s+/g, ' ').trim()).filter((t) => /^(Height|Speaks|Children)/.test(t))), ['Height 5\'7" (170 cm)', 'Speaks English, Yoruba', 'Children No children yet, Want children']);
    await p.run(() => document.querySelector('.detail-fact')?.scrollIntoView({ block: 'center' })); await sleep(300); await p.shot('edit-4-profile');
    is('no errors on the page', p.errors, []);
  } finally { chrome.close(); site.close(); }
  console.log(failures() ? `${failures()} failed` : 'all passed');
  process.exit(failures() ? 1 : 0);
}
main().catch((e) => { console.log(`::error::${e.stack}`); process.exit(1); });
