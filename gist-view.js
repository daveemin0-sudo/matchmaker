/* Today's gist: the screen, answering by text or voice, and replying to people.
   The rules (who sees whom, limits, what may be said) are the server's: webhook-server/gist.js. */
const GIST_MAX_TEXT = 140;
const GIST_MAX_SECONDS = 20;
let _gist = null;          // what the server last said
let _gistState = 'idle';   // loading | ready | offline | email
let _gistAudio = null;     // the one voice answer playing
let _gistAt = 0, _gistTurn = null;
const _gistDrafts = new Map(); // words not sent yet, kept if a sheet closes
let _gistSkew = 0;             // how far this phone's clock is from the server's
const gistNow = () => Date.now() + _gistSkew;
const gistOwner = () => (typeof fbAuth !== 'undefined' && fbAuth?.currentUser ? fbAuth.currentUser.uid : '');

// Another account on this phone starts with nothing from the last one.
function resetGist() {
  clearTimeout(_gistTurn); stopGistAudio(); closeSheetDialog('gistSheet');
  _gist = null; _gistState = 'idle'; _gistAt = 0; _emptyGistAsked = 0; _gistDrafts.clear();
  renderGist(); updateGistBadge();
}

// The same day count as the server: the question changes at 6 pm in Lagos (17:00 UTC).
const gistDayNow = () => Math.floor((gistNow() - 17 * 3600000) / 86400000);

async function gistRequest(method, path, body) {
  const headers = await getBackendAuthHeaders();
  const res = await fetch(BACKEND_URL + path, { method, headers, ...(body ? { body: JSON.stringify(body) } : {}) });
  const data = await res.json().catch(() => ({}));
  return { ok: res.ok && data.success === true, status: res.status, ...data };
}

// Not signed in: the sample people answer, so the screen can be looked at.
function sampleGist() {
  const lines = ['The one from a party I wasn’t invited to.', 'My mum’s. This is not a debate.', 'Any one with enough meat.'];
  return { day: gistDayNow(), question: 'Which jollof wins?', endsAt: (gistDayNow() + 1) * 86400000 + 17 * 3600000, mine: null, replies: [],
    answers: PROFILES_DATA.slice(0, 3).map((p, i) => ({ id: p.id, name: p.name, age: p.age, image: p.image, text: lines[i] })) };
}

// peek: only for showing the question on Discover, so it doesn’t count as opening Gist.
async function loadGist(force, peek) {
  if (!(typeof fbAuth !== 'undefined' && fbAuth?.currentUser) && !isRealUserLoggedIn()) { _gist = sampleGist(); _gistState = 'ready'; renderGist(); return; }
  if (_gist && _gist.day !== gistDayNow()) _gist = null;
  // Coming back within a minute shows what is already here.
  if (!force && _gist && _gistState === 'ready' && Date.now() - _gistAt < 60000) { if (!peek) markGistSeen(); renderGist(); updateGistBadge(); return; }
  _gistState = 'loading'; renderGist();
  const owner = gistOwner();
  try {
    const age = typeof settings === 'object' && settings ? `?minAge=${Number(settings.minAge) || 18}&maxAge=${Number(settings.maxAge) || 99}` : '';
    const r = await gistRequest('GET', '/gist' + age);
    if (gistOwner() !== owner) return; // someone else signed in while it loaded
    if (r.ok) {
      if (Number(r.now) > 0) _gistSkew = Number(r.now) - Date.now();
      _gist = r; _gistState = 'ready'; _gistAt = Date.now();
      // At 6 pm the new question comes in by itself, unless something is being written.
      clearTimeout(_gistTurn);
      const turn = () => { if (document.getElementById('gistSheet')) { _gistTurn = setTimeout(turn, 20000); return; } if (appState.currentScreen === 'gist') loadGist(true); else updateGistBadge(); };
      _gistTurn = setTimeout(turn, Math.min(2 ** 31 - 1, r.endsAt > gistNow() ? r.endsAt - gistNow() + 1500 : 60000));
      if (!peek) markGistSeen();
    } else _gistState = r.code === 'email_unverified' ? 'email' : 'offline';
  } catch (_) { _gistState = 'offline'; }
  renderGist(); updateGistBadge();
}

function markGistSeen() {
  try { localStorage.setItem('hmbs_gist_seen', String(_gist.day)); } catch (_) {}
}

// A dot while today's question hasn't been opened; the number of people waiting for an answer.
function updateGistBadge() {
  const badge = document.getElementById('gistNavBadge');
  if (!badge) return;
  let seen = '';
  try { seen = localStorage.getItem('hmbs_gist_seen') || ''; } catch (_) {}
  const waiting = _gist && _gist.replies ? _gist.replies.length : 0;
  const fresh = isRealUserLoggedIn() && seen !== String(gistDayNow());
  badge.style.display = waiting || fresh ? 'inline-block' : 'none';
  badge.classList.toggle('is-dot', !waiting);
  badge.textContent = waiting ? String(waiting) : '';
  badge.setAttribute('aria-label', waiting ? `${waiting} ${waiting === 1 ? 'reply' : 'replies'} to you` : 'New question');
}

// Someone can be in both lists (they answered, and replied to me): use the one that was tapped.
const gistPerson = (id, list) => ((_gist && _gist[list === 'replies' ? 'replies' : 'answers'].find(p => p.id === id)) || null);
const gistMatched = (id) => matchedUsers.some(u => u && u.id === id);
const gistIcon = (n) => `<svg class="i" aria-hidden="true"><use href="#i-${n}"/></svg>`;

function gistSaidHtml(a, who) {
  if (!a.audioUrl) return `<p class="gist-text">${escHtml(a.text)}</p>`;
  return `<button type="button" class="gist-voice" data-gist="play" data-url="${escHtml(a.audioUrl)}" aria-label="Play ${escHtml(who)} voice answer, ${Number(a.seconds)} seconds">
    <span class="gist-play">${gistIcon('play')}</span><span class="gist-wave" aria-hidden="true">${[8, 18, 11, 26, 16, 30, 12, 22, 9, 28, 18, 13, 24, 10, 20, 15, 27, 11, 18, 8].map(h => `<i style="height:${h}px"></i>`).join('')}</span>
    <span class="gist-secs">0:${String(Number(a.seconds)).padStart(2, '0')}</span></button>`;
}
function gistNameHtml(p) {
  return `<button type="button" class="gist-who" data-gist="profile" aria-label="See ${escHtml(p.name)}’s profile"><span class="gist-face">${p.image ? `<img src="${escHtml(mediaUrl(p.image, 'thumb'))}" alt="" loading="lazy">` : escHtml(String(p.name).charAt(0))}</span>
    <span>${escHtml(p.name)}, ${escHtml(p.age)}</span>${p.isVerified ? '<svg class="i verified-icon" role="img" aria-label="Photo verified"><use href="#i-badge-check"/></svg>' : ''}</button>`;
}

/* Discover with nobody left: today's question, who has answered, and one tap to join in. Asks the
   server at most once a minute (loadGist), and shows nothing until there is a question. */
let _emptyGistOn = false, _emptyGistAsked = 0;
function renderEmptyGist(on) {
  if (on !== undefined) {
    _emptyGistOn = Boolean(on);
    if (_emptyGistOn && appState.currentScreen === 'discovery' && _gistState !== 'loading' && Date.now() - _emptyGistAsked > 60000) { _emptyGistAsked = Date.now(); loadGist(false, true); return; }
  }
  const box = document.getElementById('emptyGist');
  if (!box) return;
  const g = _emptyGistOn ? _gist : null;
  box.hidden = !g;
  box.closest('.stack-empty')?.classList.toggle('has-gist', Boolean(g));
  // One big button on the page: answering. Filters steps back while the question is there.
  const filters = document.getElementById('emptyMainBtn')?.classList;
  filters?.toggle('btn-primary', !g); filters?.toggle('btn-secondary', Boolean(g));
  if (!g) { box.innerHTML = ''; return; }
  const faces = g.answers.filter(p => p.image).slice(0, 3), n = g.answers.length;
  const who = n ? `${n} ${n === 1 ? 'person' : 'people'} answered` : g.mine ? 'You went first' : 'Be the first to answer';
  box.innerHTML = `<p class="gist-when">Today’s gist</p><h4 class="empty-gist-q">${escHtml(g.question)}</h4>
    <p class="empty-gist-who">${faces.length ? `<span class="empty-gist-faces" aria-hidden="true">${faces.map(p => `<img src="${escHtml(mediaUrl(p.image, 'thumb'))}" alt="">`).join('')}</span>` : ''}<span>${escHtml(who)}</span></p>
    <button type="button" class="btn gist-write" data-empty-gist="${g.mine ? 'see' : 'answer'}">${g.mine ? 'See what people said' : 'Answer it'}</button>`;
}
document.addEventListener('click', (e) => {
  const act = e.target.closest?.('[data-empty-gist]')?.dataset.emptyGist;
  if (!act) return;
  switchTab('gist');
  if (act === 'answer' && _gist && !_gist.mine) writeGist();
});

function renderGist() {
  const box = document.getElementById('gistBody');
  if (!box) return;
  // Someone blocked a moment ago is gone at once.
  const gone = window.__blockedUserIds;
  if (_gist && gone && gone.size) for (const list of ['answers', 'replies']) _gist[list] = _gist[list].filter(p => !gone.has(p.id));
  renderEmptyGist();
  const g = _gist;
  const q = document.getElementById('gistQuestion');
  q.textContent = g ? g.question : (_gistState === 'loading' ? 'One moment…' : 'What’s the gist?');
  q.classList.toggle('is-long', q.textContent.length > 42);
  const mineBox = document.getElementById('gistMine');
  mineBox.innerHTML = !g ? '' : g.mine
    ? `<div class="gist-mine">${gistSaidHtml(g.mine, 'your')}<div class="gist-mine-acts"><button type="button" class="btn" data-gist="write">Change</button><button type="button" class="btn" data-gist="remove">Remove</button></div></div>`
    : `<div class="gist-ask"><button type="button" class="btn gist-write" data-gist="write">Write your answer</button><button type="button" class="btn btn-icon gist-say" data-gist="record" aria-label="Say your answer">${gistIcon('mic')}</button></div>`;
  if (!g) {
    box.innerHTML = _gistState === 'loading' ? '<div class="gist-sk sk-shimmer"></div><div class="gist-sk sk-shimmer"></div><div class="gist-sk sk-shimmer"></div>'
      : _gistState === 'email' ? '<div class="empty"><h3 class="empty-title">Confirm your email to join in</h3><p class="empty-text">Enter the 6-digit code we emailed you.</p><button type="button" class="btn btn-primary" data-gist="email">Enter code</button></div>'
      : '<div class="empty"><h3 class="empty-title">We couldn’t load today’s gist</h3><p class="empty-text">Check your internet and try again.</p><button type="button" class="btn btn-primary" data-gist="reload">Try again</button></div>';
    return;
  }
  const replies = g.replies.length ? `<h2 class="sec-title">Replies to you</h2>${g.replies.map(p => `
    <article class="gist-item" data-list="replies" data-id="${escHtml(p.id)}"><div class="gist-main">
      <p class="gist-about">${escHtml(p.question)}</p><p class="gist-text">${escHtml(p.reply)}</p>
      <div class="gist-row">${gistNameHtml(p)}<button type="button" class="btn btn-ghost btn-icon gist-flag" data-gist="report" aria-label="Report ${escHtml(p.name)}">${gistIcon('flag')}</button></div>
      <div class="gist-acts"><button type="button" class="btn btn-secondary" data-gist="pass">Not for me</button><button type="button" class="btn btn-primary" data-gist="likeback">Like back</button></div>
    </div></article>`).join('')}` : '';
  const list = g.answers.map(p => {
    const matched = gistMatched(p.id);
    return `<article class="gist-item" data-id="${escHtml(p.id)}"><div class="gist-main">
      ${gistSaidHtml(p, `${p.name}’s`)}
      <div class="gist-row">${gistNameHtml(p)}<button type="button" class="btn btn-ghost btn-icon gist-flag" data-gist="report" aria-label="Report ${escHtml(p.name)}">${gistIcon('flag')}</button>
      ${p.replied && !matched ? '<span class="gist-sent">Reply sent</span>' : '<button type="button" class="btn btn-secondary gist-reply" data-gist="reply">Reply</button>'}</div>
    </div></article>`;
  }).join('');
  box.innerHTML = replies + (list ? `<h2 class="sec-title">What people said</h2>${list}`
    : `<div class="empty"><h3 class="empty-title">${g.mine ? 'You’re the first to talk' : 'Nobody has answered yet'}</h3><p class="empty-text">${g.mine ? 'Other answers show here as they come in.' : 'Go first. Your answer also shows on your Discover card.'}</p></div>`);
}

function gistSignedIn() {
  if (typeof fbAuth !== 'undefined' && fbAuth?.currentUser) return true;
  showToast('Sign in to join in.', 'info');
  return false;
}
// Anything the server refused, said once in its own words.
function gistRefused(r, errorEl) {
  const text = r.error || 'That didn’t go through. Check your internet and try again.';
  if (errorEl) errorEl.textContent = text; else showToast(text, 'error');
}

function gistTextSheet({ title, sub, quote, value = '', action, send, draft, onClose }) {
  const { overlay, close } = openSheetDialog({
    id: 'gistSheet', title, sub, focus: '#gistInput', onClose,
    body: `${quote ? `<p class="gist-quote"><span>${escHtml(quote)}</span></p>` : ''}<textarea class="textarea" id="gistInput" rows="3" maxlength="${GIST_MAX_TEXT}" aria-label="${escHtml(title)}" aria-describedby="gistError"></textarea>
      <p class="field-hint"><span id="gistCount">0</span>/${GIST_MAX_TEXT}</p><p class="field-error" id="gistError" role="alert"></p>`,
    foot: `<button type="button" class="btn btn-primary btn-lg btn-block" id="gistSend">${escHtml(action)}</button>`
  });
  overlay.dataset.keepsDraft = '1'; // closing it loses nothing (swipe-close.js)
  const input = document.getElementById('gistInput'), btn = document.getElementById('gistSend'), error = document.getElementById('gistError');
  const count = () => { document.getElementById('gistCount').textContent = input.value.length; btn.disabled = input.value.trim().length < 2; };
  input.value = _gistDrafts.get(draft) || value; count();
  input.addEventListener('input', () => { error.textContent = ''; _gistDrafts.set(draft, input.value); count(); });
  btn.addEventListener('click', async () => {
    btn.disabled = true; btn.textContent = 'Sending…';
    let r; try { r = await send(input.value.trim()); } catch (_) { r = {}; }
    if (r.ok) { _gistDrafts.delete(draft); close(); return; }
    btn.disabled = false; btn.textContent = action;
    if (!r.handled) gistRefused(r, error);
  });
}

const gistUp = (r, day) => (!r.late ? 'Your answer is up.' : r.mine.text ? 'Sent. It’s on your Discover card, and there’s a new question now.' : 'Sent, but there’s a new question now. Answer that one too.');

function writeGist() {
  if (!gistSignedIn()) return;
  const { day, question, hidden } = _gist;
  gistTextSheet({
    title: question, draft: 'answer' + day, sub: hidden ? 'Incognito is on, so only people you’ve liked will see it.' : 'People see it here and on your Discover card.', value: (_gist.mine && _gist.mine.text) || '', action: 'Share my answer',
    send: async (text) => {
      const r = await gistRequest('POST', '/gist/answer', { day, text });
      if (r.ok) { if (_gist && _gist.day === day) _gist.mine = r.mine; currentUser.gist = { question, answer: r.mine.text }; saveToStorage(); renderGist(); showToast(gistUp(r, day), 'success'); }
      return r;
    }
  });
}

async function removeGist() {
  if (!(await confirmDialog({ title: 'Remove your answer?', message: 'It leaves Gist and your Discover card.', confirmLabel: 'Remove' }))) return;
  let r; try { r = await gistRequest('DELETE', '/gist/answer'); } catch (_) { r = {}; }
  if (!r.ok) { gistRefused(r); return; }
  if (_gist) _gist.mine = null; delete currentUser.gist; saveToStorage(); renderGist();
}

// Saying it: tap to start, tap to stop, listen, then share. The microphone is let go as soon as
// the recording stops or the sheet closes.
function recordGist() {
  if (!gistSignedIn()) return;
  if (!navigator.mediaDevices || typeof MediaRecorder === 'undefined') { showToast('This phone can’t record here. Write your answer instead.', 'info'); return; }
  let rec = null, stream = null, timer = null, blob = null, seconds = 0, gone = false, url = '';
  const letGo = () => { clearInterval(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  const { day, question, hidden } = _gist;
  const { close } = openSheetDialog({
    id: 'gistSheet', title: question, sub: hidden ? 'Incognito is on, so only people you’ve liked will hear it.' : `Say it in ${GIST_MAX_SECONDS} seconds or less.`,
    body: `<div class="gist-rec"><button type="button" class="gist-rec-btn" id="gistRec" aria-label="Start recording">${gistIcon('mic')}</button><p id="gistRecTime" aria-live="off">0:00</p><audio id="gistRecAudio" controls hidden></audio></div><p class="field-error" id="gistError" role="alert"></p>`,
    foot: '<button type="button" class="btn btn-primary btn-lg btn-block" id="gistSend" disabled>Share my answer</button>',
    onClose: () => { gone = true; try { if (rec && rec.state !== 'inactive') rec.stop(); } catch (_) {} letGo(); if (url) URL.revokeObjectURL(url); }
  });
  const btn = document.getElementById('gistRec'), time = document.getElementById('gistRecTime'), send = document.getElementById('gistSend'), error = document.getElementById('gistError'), audio = document.getElementById('gistRecAudio');
  btn.addEventListener('click', async () => {
    if (rec && rec.state === 'recording') { rec.stop(); return; }
    error.textContent = ''; btn.disabled = true;
    try { stopGistAudio(); stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (_) { btn.disabled = false; error.textContent = 'Allow the microphone for Hook Me in your phone’s settings, or write your answer.'; return; }
    btn.disabled = false;
    if (gone) { letGo(); return; }
    const type = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4'].find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t));
    rec = type ? new MediaRecorder(stream, { mimeType: type }) : new MediaRecorder(stream);
    const parts = [], began = Date.now();
    rec.ondataavailable = (e) => { if (e.data && e.data.size) parts.push(e.data); };
    rec.onstop = () => {
      letGo(); btn.classList.remove('is-on'); btn.setAttribute('aria-label', 'Record again');
      if (gone) return;
      seconds = Math.min(GIST_MAX_SECONDS, Math.round((Date.now() - began) / 1000));
      if (seconds < 1 || !parts.length) { error.textContent = 'That was too short. Try again.'; return; }
      blob = new Blob(parts, { type: rec.mimeType || 'audio/webm' });
      if (url) URL.revokeObjectURL(url);
      url = URL.createObjectURL(blob); audio.src = url; audio.hidden = false; send.disabled = false; time.textContent = 'Listen, or tap to record again';
    };
    blob = null; send.disabled = true; audio.pause(); audio.hidden = true;
    rec.start(); btn.classList.add('is-on'); btn.setAttribute('aria-label', 'Stop recording'); time.textContent = '0:00';
    timer = setInterval(() => {
      const s = Math.floor((Date.now() - began) / 1000);
      time.textContent = '0:' + String(Math.min(s, GIST_MAX_SECONDS)).padStart(2, '0');
      if (s >= GIST_MAX_SECONDS && rec.state === 'recording') rec.stop();
    }, 200);
  });
  send.addEventListener('click', async () => {
    if (!blob) return;
    send.disabled = true; btn.disabled = true; send.textContent = 'Sending…'; error.textContent = '';
    let r = {};
    try {
      // Named plainly: the media host reads the kind of file from its name.
      const file = new File([blob], /mp4/.test(blob.type) ? 'gist.mp4' : 'gist.webm', { type: blob.type });
      const audioUrl = await uploadDirectToCloudinary(file, 'voicenotes', 'video');
      r = await gistRequest('POST', '/gist/answer', { day, audioUrl, seconds });
    } catch (_) {}
    if (r.ok) { if (_gist && _gist.day === day) _gist.mine = r.mine; delete currentUser.gist; saveToStorage(); close(); renderGist(); showToast(gistUp(r, day), 'success'); return; }
    send.disabled = false; btn.disabled = false; send.textContent = 'Share my answer'; gistRefused(r, error);
  });
}

function stopGistAudio() {
  if (!_gistAudio) return;
  _gistAudio.pause(); _gistAudio = null;
  document.querySelectorAll('.gist-voice.is-on').forEach(b => b.classList.remove('is-on'));
}
function playGist(btn) {
  const same = btn.classList.contains('is-on');
  stopGistAudio();
  if (same) return;
  const a = new Audio(btn.dataset.url); _gistAudio = a; btn.classList.add('is-on');
  a.onended = () => { if (_gistAudio === a) stopGistAudio(); };
  a.play().catch(() => { if (_gistAudio === a) { stopGistAudio(); showToast('We couldn’t play that. Check your internet and try again.', 'error'); } });
}

// They have been decided on, so they leave Discover's pile too.
function gistDecided(id) {
  if (!window._swipedProfileIds) window._swipedProfileIds = new Set();
  window._swipedProfileIds.add(id);
  const at = profileStack.findIndex(p => p && p.id === id);
  if (at >= 0) { profileStack.splice(at, 1); renderCardStack(); }
}
async function gistLike(person) {
  const r = await recordSwipeInBackend(person.id, 'like');
  if (r && r.success) { gistDecided(person.id); if (typeof r.swipesRemaining === 'number') updateSwipeCounter(r.swipesRemaining); return r; }
  if (r && r.limited) { closeSheetDialog('gistSheet'); setTimeout(() => openPaywall('swipe_limit'), 300); }
  return { handled: true, success: false };
}
const newGistId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
function gistNewMatch(person) {
  triggerMatchPopup({ ...person, photos: [person.image].filter(Boolean) });
  getBackendAuthHeaders().then(headers => fetch(BACKEND_URL + '/fcm/new-match', { method: 'POST', headers, body: JSON.stringify({ matchedUserId: person.id }) })).catch(() => {});
}

function replyGist(person) {
  if (!gistSignedIn()) return;
  const matched = gistMatched(person.id), first = String(person.name).trim().split(/\s+/)[0];
  let isNew = false, closed = false;
  const celebrate = () => { if (isNew) { isNew = false; gistNewMatch(person); } };
  const day = _gist.day, rid = newGistId(); // one send, however many tries
  gistTextSheet({
    draft: 'reply' + person.id,
    // A match made here is celebrated even if the reply itself didn't get through.
    // Closed while it was still sending: as soon as the answer comes.
    onClose: () => { closed = true; celebrate(); },
    title: `Reply to ${first}`, sub: matched ? 'It goes to your chat.' : person.liked ? `${first} sees it in Gist.` : `This also likes ${first}. If they like you back, you can chat.`,
    quote: person.text || 'Voice answer', action: matched || person.liked ? 'Send reply' : 'Like and send',
    send: async (text) => {
      if (!matched && !person.liked) {
        const l = await gistLike(person);
        if (!l.success) return l;
        person.liked = true; isNew = l.matched === true;
        if (closed) celebrate();
      }
      const r = await gistRequest('POST', '/gist/reply', { day, to: person.id, text, rid });
      if (r.ok) {
        person.replied = true; renderGist();
        if (!isNew) showToast(r.matched ? 'Sent to your chat.' : `${first} will see your reply.`, 'success');
      }
      return r;
    }
  });
}

async function answerGistReply(person, like) {
  const drop = () => { if (!_gist) return; _gist.replies = _gist.replies.filter(p => p.id !== person.id);
    if (!like) _gist.answers = _gist.answers.filter(p => p.id !== person.id); else _gist.answers.forEach(p => { if (p.id === person.id) p.liked = true; });
    renderGist(); updateGistBadge(); };
  if (_gistDeciding.has(person.id)) return;
  _gistDeciding.add(person.id);
  try { await decideGistReply(person, like, drop); } finally { _gistDeciding.delete(person.id); }
}
const _gistDeciding = new Set(); // one answer per person: the first tap counts
async function decideGistReply(person, like, drop) {
  if (!like) {
    const r = await recordSwipeInBackend(person.id, 'pass');
    if (r && r.success) { gistDecided(person.id); drop(); }
    return;
  }
  const r = await gistLike(person);
  if (!r.success) return;
  drop();
  if (r.matched) gistNewMatch(person); else showToast(`You liked ${person.name}.`, 'success');
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest && e.target.closest('#gistScreen [data-gist]');
  if (!btn || btn.disabled) return;
  const item = btn.closest('.gist-item'), act = btn.dataset.gist, person = item && gistPerson(item.dataset.id, item.dataset.list);
  if (act === 'reload') return void loadGist(true);
  if (act === 'email') return void openEmailCodeModal();
  if (act === 'write') return void writeGist();
  if (act === 'record') return void recordGist();
  if (act === 'remove') return void removeGist();
  if (act === 'play') return void playGist(btn);
  if (!person) return;
  if (act === 'reply') replyGist(person);
  else if (act === 'report') reportUser(person);
  else if (act === 'profile') openGistProfile(person);
  else if (act === 'likeback' || act === 'pass') { btn.disabled = true; answerGistReply(person, act === 'likeback').finally(() => { btn.disabled = false; }); }
});

async function openGistProfile(person) {
  const known = PROFILES_DATA.find(p => p.id === person.id) || profileStack.find(p => p && p.id === person.id);
  let full = known;
  if (!full && typeof resolvePartnerProfile === 'function') { try { full = await resolvePartnerProfile(person.id); } catch (_) {} }
  openProfileDetailSheet(person.id, null, { profile: { ...person, ...(full || {}), id: person.id, photos: (full && full.photos) || [person.image].filter(Boolean) }, hideActions: true });
}

// A notification about Gist, a like or a friend's note opens the right place.
function openFromPush(type) {
  if (type === 'gist_reply' || type === 'gist_today') { _gistAt = 0; switchTab('gist'); return true; }
  if (type === 'date_check') { showDateCheckIn(true); return true; }
  if (type === 'chats_waiting') { switchTab('chatsList'); return true; }
  if (type === 'new_like') { if (typeof refreshLikesYou === 'function') refreshLikesYou(); switchTab('matches'); return true; }
  if (type === 'padi_note') { switchTab('profile'); loadPadi(true); setTimeout(() => document.getElementById('padiTitle')?.scrollIntoView({ block: 'start' }), 400); return true; }
  return false;
}
window.openFromPush = openFromPush;
window.resetGist = resetGist; window.loadGist = loadGist; window.updateGistBadge = updateGistBadge; window.stopGistAudio = stopGistAudio;
