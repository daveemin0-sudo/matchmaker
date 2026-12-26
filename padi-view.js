/* My padi says, in the app: ask a friend, read what they wrote, choose what shows.
   The rules are the server's (webhook-server/padi.js); friends write on padi.html. */
let _padi = null;        // { notes, maxShown }
let _padiState = 'idle'; // loading | ready | failed
let _padiAt = 0;

// How it looks on a profile, for everyone.
function padiNotesHtml(list) {
  return (Array.isArray(list) ? list : []).filter(n => n && n.text && n.name).slice(0, 3).map(n => `
    <figure class="padi-note"><blockquote>${escHtml(n.text)}</blockquote><figcaption>${escHtml(n.name)}${n.known ? `<span>${escHtml(padiKnown(n.known))}</span>` : ''}</figcaption></figure>`).join('');
}
const padiKnown = (k) => k === 'We’re family' ? 'Family' : `Friends for ${k.charAt(0).toLowerCase()}${k.slice(1)}`;

function resetPadi() { _padi = null; _padiState = 'idle'; _padiAt = 0; renderPadi(); }
window.resetPadi = resetPadi;

async function loadPadi(force) {
  const real = typeof fbAuth !== 'undefined' && fbAuth?.currentUser;
  if (!real) { _padi = { notes: [], maxShown: 3 }; _padiState = 'ready'; renderPadi(); return; }
  if (_padiState === 'loading' || (!force && _padiState === 'ready' && Date.now() - _padiAt < 60000)) { renderPadi(); return; }
  _padiState = 'loading'; renderPadi();
  try {
    const r = await gistRequest('GET', '/padi');
    if (fbAuth.currentUser?.uid !== real.uid) return; // someone else signed in while it loaded
    if (r.ok) { _padi = r; _padiAt = Date.now(); _padiState = 'ready'; keepMyPadi(); } else _padiState = 'failed';
  } catch (_) { _padiState = 'failed'; }
  renderPadi();
}
// What shows on my own card preview is what is on my profile.
function keepMyPadi() {
  currentUser.padi = _padi.notes.filter(n => n.shown).map(({ name, known, text }) => ({ name, known, text }));
  saveToStorage();
}

function renderPadi() {
  const box = document.getElementById('padiList');
  if (!box) return;
  const notes = (_padi && _padi.notes) || [];
  if (!_padi && _padiState === 'failed') {
    box.innerHTML = '<p class="padi-empty">We couldn’t load what your friends said.</p><button type="button" class="btn btn-secondary btn-block" data-padi="reload">Try again</button>';
    return;
  }
  box.innerHTML = (!_padi && _padiState === 'loading' ? '<div class="gist-sk sk-shimmer" style="margin:0 0 12px"></div>' : '')
    + (_padi && !notes.length ? '<p class="padi-empty">Your friends describe you better than you do. Ask one to write a line for your profile. They don’t need the app.</p>' : '')
    + notes.map(n => `<div class="padi-mine" data-id="${escHtml(n.id)}">${padiNotesHtml([n])}
        <div class="padi-acts"><span class="padi-state">${n.shown ? 'On your profile' : 'Only you can see this'}</span>
          <button type="button" class="btn btn-sm btn-ghost" data-padi="delete" aria-label="Delete ${escHtml(n.name)}’s note">Delete</button>
          <button type="button" class="btn btn-sm ${n.shown ? 'btn-secondary' : 'btn-primary'}" data-padi="${n.shown ? 'hide' : 'show'}">${n.shown ? 'Hide' : 'Show it'}</button></div></div>`).join('')
    + `<button type="button" class="btn btn-secondary btn-lg btn-block" data-padi="ask">${notes.length ? 'Ask another friend' : 'Ask a friend'}</button>`;
}

async function askPadi(renew) {
  if (!gistSignedIn()) return;
  let link = '';
  const { overlay } = openSheetDialog({
    id: 'padiSheet', title: 'Ask a friend', sub: 'Send this link to someone who really knows you.',
    body: '<div class="invite-link" id="padiLink"><span>Getting your link…</span></div><p class="padi-empty">You read it first and choose if it shows. Only send this link to people you trust.</p><button type="button" class="btn btn-ghost btn-block" id="padiRenew" disabled>Stop this link and make a new one</button>',
    foot: '<div class="gist-acts" style="margin:0;width:100%"><button type="button" class="btn btn-secondary btn-lg" id="padiCopy" disabled>Copy link</button><button type="button" class="btn btn-primary btn-lg" id="padiShare" disabled>Share</button></div>'
  });
  const $ = (id) => overlay.querySelector('#' + id);
  const get = async (fresh) => {
    ['padiCopy', 'padiShare', 'padiRenew'].forEach(id => { $(id).disabled = true; });
    $('padiLink').innerHTML = '<span>Getting your link…</span>';
    let r; try { r = await gistRequest('POST', '/padi/link', fresh ? { renew: true } : {}); } catch (_) { r = {}; }
    if (r.ok) link = r.link;
    $('padiLink').innerHTML = `<span>${escHtml(link ? link.replace('https://', '') : (r.error || 'We couldn’t get your link. Check your internet and try again.'))}</span>`;
    ['padiCopy', 'padiShare', 'padiRenew'].forEach(id => { $(id).disabled = !link; });
    if (fresh && r.ok) showToast('New link ready. The old one no longer works.', 'success');
    else if (fresh) showToast('We couldn’t make a new link. Your old one still works.', 'error');
  };
  const words = () => `Help me out. Write one line about me for my Hook Me profile: ${link}`;
  const copy = async (text, done) => { try { await navigator.clipboard.writeText(text); showToast(done, 'success'); } catch (_) { showToast('Press and hold the link to copy it.', 'info'); } };
  $('padiCopy').onclick = () => copy(link, 'Link copied.');
  $('padiRenew').onclick = () => get(true);
  $('padiShare').onclick = async () => {
    const plugin = (typeof nativePushPlugin === 'function') ? nativePushPlugin() : null;
    try { if (plugin && typeof plugin.share === 'function') { await plugin.share({ text: words() }); return; } } catch (_) {}
    try { if (navigator.share) { await navigator.share({ text: words() }); return; } } catch (e) { if (e && e.name === 'AbortError') return; }
    copy(words(), 'Copied. Paste it to your friend.');
  };
  get(renew === true);
}

async function decidePadi(id, action) {
  const n = _padi && _padi.notes.find(x => x.id === id);
  if (!n) return;
  if (action === 'delete' && !(await confirmDialog({ title: `Delete ${n.name}’s note?`, message: 'It can’t be brought back.', confirmLabel: 'Delete', danger: true }))) return;
  let r; try { r = await gistRequest('POST', '/padi/decide', { id, action }); } catch (_) { r = {}; }
  if (!r.ok) { showToast(r.error || 'That didn’t save. Check your internet and try again.', 'error'); return; }
  if (action === 'delete') _padi.notes = _padi.notes.filter(x => x !== n); else n.shown = action === 'show';
  keepMyPadi(); renderPadi();
  if (action === 'show') showToast(`${n.name}’s line is on your profile.`, 'success');
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest && e.target.closest('#padiList [data-padi]');
  if (!btn || btn.disabled) return;
  const act = btn.dataset.padi;
  if (act === 'ask') return void askPadi();
  if (act === 'reload') return void loadPadi(true);
  btn.disabled = true;
  decidePadi(btn.closest('.padi-mine')?.dataset.id, act).finally(() => { btn.disabled = false; });
});
window.loadPadi = loadPadi; window.padiNotesHtml = padiNotesHtml;
