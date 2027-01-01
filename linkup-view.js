/* Link-up: suggesting a plan in a chat, the card both people see, and answering it.
   The rules are the server's (webhook-server/linkup.js); the card is a message in the chat. */
const LINKUP_IDEAS = ['Jollof and gist', 'Suya', 'Drinks', 'Cinema', 'A walk', 'Beach'];
const linkupFirst = (name) => String(name || 'They').trim().split(/\s+/)[0] || 'They';

// A message's plan, as this phone uses it. Anything odd is no plan at all.
function readLinkup(m) {
  const p = m && m.linkup;
  if (!p || !Number.isFinite(Number(p.atMs)) || !Array.isArray(p.in)) return null;
  return { what: String(p.what || ''), place: String(p.place || ''), atMs: Number(p.atMs), in: p.in.map(String), state: ['off', 'moved'].includes(p.state) ? p.state : 'open', by: String(p.by || ''), offBy: String(p.offBy || '') };
}
const linkupClock = (d) => `${d.getHours() % 12 || 12}${d.getMinutes() ? ':' + String(d.getMinutes()).padStart(2, '0') : ''} ${d.getHours() < 12 ? 'am' : 'pm'}`;
function linkupDay(ms) {
  const d = new Date(ms), mid = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((mid(d) - mid(new Date())) / 86400000);
  if (days === 0) return 'Today';
  if (days === 1) return 'Tomorrow';
  if (days > 1 && days < 7) return d.toLocaleDateString('en-GB', { weekday: 'long' });
  return d.toLocaleDateString('en-GB', { weekday: 'short', day: 'numeric', month: 'short' });
}

// "Did you meet?" comes up at 11 the next morning in Lagos, as the server's notification does
// (webhook-server/nudges.js), and for two weeks. The answers are this person's own.
const MET_DAYS = 14;
const metAskAt = (atMs) => (Math.floor((atMs - 4 * 3600000) / 86400000) + 1) * 86400000 + 10 * 3600000;
let _metAnswers = { uid: '', map: {} };
function setMetAnswers(uid, map) {
  _metAnswers = { uid, map: map && typeof map === 'object' ? map : {} };
  drawMetSheet();
  if (appState.currentScreen === 'chat') renderChatThread();
}
const metAnswer = (id) => (_metAnswers.uid && _metAnswers.uid === myMemberId() && _metAnswers.map[id]) || null;
const linkupBtn = (act, label, cls) => `<button type="button" class="${cls}" data-linkup="${act}">${label}</button>`;
function metRowHtml(p, msgId, her, btn) {
  if (_metAnswers.uid !== myMemberId()) return ''; // not known yet: never ask twice
  const a = metAnswer(String(msgId));
  if (!a) return Date.now() < metAskAt(p.atMs) || Date.now() > metAskAt(p.atMs) + MET_DAYS * 86400000 ? '' : `<p class="lu-note">Did you two meet?</p><div class="lu-row">${btn('met-yes', 'We met', 'lu-yes')}${btn('met-no', 'We didn’t', 'lu-no')}</div><p class="lu-quiet">${her} won’t see your answer.</p>`;
  if (a.met === 'no') return `<p class="lu-note">You said you didn’t meet.</p>${btn('change', 'Plan another time', 'lu-link')}<div class="lu-small">${btn('met-yes', 'We did meet', 'lu-link')}${btn('report', 'Report a problem', 'lu-link')}</div>`;
  if (!a.again) return `<p class="lu-note">Would you meet ${her} again?</p><div class="lu-row">${btn('again-yes', 'Yes', 'lu-yes')}${btn('again-no', 'No', 'lu-no')}</div><p class="lu-quiet">${her} won’t see your answer.</p>${btn('report', 'Report a problem', 'lu-link')}`;
  return `<p class="lu-note">${a.again === 'yes' ? 'You met, and you’d meet again.' : 'You met, and you wouldn’t meet again.'}</p>${a.again === 'yes' ? btn('change', 'Plan the next one', 'lu-link') : btn('unmatch', `Unmatch ${her}`, 'lu-link')}${btn('report', 'Report a problem', 'lu-link')}`;
}
// The chat's messages, with any open plan that is further up than what is loaded.
function linkupMessages(to) {
  const here = (conversations[to] && conversations[to].messages) || [], ids = new Set(here.map(m => String(m.firestoreId || m.id)));
  return ((typeof _olderPlans !== 'undefined' && _olderPlans[to]) || []).filter(m => !ids.has(String(m.firestoreId || m.id))).concat(here);
}
/* Asked once in front of them too, the next time the chat is opened (the notification opens it): the
   card itself may be far up by then. Closing it leaves the question on the card. */
const MET_ASKED_KEY = 'hmbs_met_asked';
function askIfMet() {
  const to = appState.currentChatId, me = myMemberId();
  if (appState.currentScreen !== 'chat' || !to || _metAnswers.uid !== me || document.hidden) return;
  // Never over another sheet or a call, or while they are writing.
  if (appState.isRecording || document.querySelector('.sheet-overlay.open, .modal-overlay.active') || [...document.querySelectorAll('.call-overlay, #mediaSendPreview')].some(o => o.style.display !== 'none') || /^(INPUT|TEXTAREA)$/.test(document.activeElement?.tagName || '') || document.activeElement?.isContentEditable) return;
  const msg = linkupMessages(to).filter(m => m.linkup && m.linkup.state === 'open' && m.linkup.in.length > 1 && !m.deleted
    && Date.now() >= metAskAt(m.linkup.atMs) && Date.now() < metAskAt(m.linkup.atMs) + MET_DAYS * 86400000 && !metAnswer(String(m.firestoreId || m.id))).pop();
  if (!msg) return;
  const id = String(msg.firestoreId || msg.id), key = `${MET_ASKED_KEY}:${me}`;
  let asked = []; try { asked = JSON.parse(localStorage.getItem(key) || '[]'); } catch (_) {}
  if (asked.includes(id)) return;
  try { localStorage.setItem(key, JSON.stringify([...asked, id].slice(-30))); } catch (_) {}
  const { overlay } = openSheetDialog({ id: 'metSheet', title: 'How did it go?', sub: `${linkupDay(msg.linkup.atMs)}, ${msg.linkup.what}`,
    body: `<div class="met-ask" data-id="${escHtml(id)}"></div>`, foot: '<button type="button" class="btn btn-secondary btn-block" data-sheet-close>Close</button>' });
  overlay.dataset.to = to;
  drawMetSheet();
}
function drawMetSheet() {
  const sheet = document.getElementById('metSheet'), box = sheet && sheet.querySelector('.met-ask'), to = sheet && sheet.dataset.to;
  const msg = box && linkupMessages(to).find(m => String(m.firestoreId || m.id) === box.dataset.id);
  if (!msg || !msg.linkup || to !== appState.currentChatId) { if (sheet) closeSheetDialog('metSheet'); return; }
  box.innerHTML = metRowHtml(msg.linkup, box.dataset.id, escHtml(linkupFirst((linkupPartner(to) || {}).name)), linkupBtn);
}
async function answerMet(msg, act, card) {
  const to = appState.currentChatId, id = String(msg.firestoreId || msg.id), uid = myMemberId();
  const say = act === 'met-no' ? { met: 'no' } : act === 'met-yes' ? { met: 'yes' } : { met: 'yes', again: act === 'again-yes' ? 'yes' : 'no' };
  const buttons = card.querySelectorAll('button'); buttons.forEach(b => { b.disabled = true; });
  let r; try { r = await gistRequest('POST', '/linkup/met', { to, id, ...say }); } catch (_) { r = {}; }
  buttons.forEach(b => { b.disabled = false; });
  if (!r.ok) { showToast(r.error || 'That didn’t go through. Check your internet and try again.', 'error'); return; }
  if (myMemberId() === uid) setMetAnswers(uid, { ...(_metAnswers.uid === uid ? _metAnswers.map : {}), [id]: r.met });
}

function linkupCardHtml(msg, msgId, partner, press) {
  const p = msg.linkup, me = { id: myMemberId() }, her = escHtml(linkupFirst(partner && partner.name));
  const mine = p.in.includes(me.id), theirs = p.in.some(id => id !== me.id), both = mine && theirs;
  const past = p.atMs < Date.now(), live = p.state === 'open' && !past;
  const note = p.state === 'moved' ? 'Changed. The new plan is below.'
    : p.state === 'off' ? (p.offBy === me.id ? 'You called this off.' : `${her} can’t make it.`)
    : past ? (both ? '' : 'This time has passed.') : '';
  const title = `${linkupDay(p.atMs)}, ${linkupClock(new Date(p.atMs))}`;
  const btn = linkupBtn;
  const who = (yes, label) => `<span class="lu-who ${yes ? 'is-in' : ''}">${yes ? '<svg class="i" aria-hidden="true"><use href="#i-check"/></svg>' : ''}${label}</span>`;
  // Share my date, if they used it for this one: a new time, or a date that is off.
  const mate = typeof getDatePlan === 'function' ? getDatePlan() : null, shared = mate && partner && mate.partnerId === partner.id ? mate : null;
  return `<div class="linkup ${both && p.state === 'open' ? 'is-on' : ''} ${live ? '' : 'is-done'}" data-id="${escHtml(String(msgId))}" role="group" aria-label="Link-up: ${escHtml(title)}" ${press}>
    <div class="lu-body"><span class="lu-label">${both && live ? 'It’s on' : 'Link-up'}</span>
      <p class="lu-when">${escHtml(title)}</p><p class="lu-what">${escHtml(p.what)}<span>${escHtml(p.place)}</span></p>
      ${note ? `<p class="lu-note">${note}</p>` : ''}
      ${live && (mine || both) ? `<div class="lu-row">${who(true, 'You’re in')}${who(theirs, theirs ? `${her}’s in` : `${her}?`)}</div>` : ''}
      ${live && !mine ? `<div class="lu-row">${btn('in', 'I’m in', 'lu-yes')}${btn('out', 'I can’t', 'lu-no')}</div>${btn('change', 'Suggest another time', 'lu-link')}` : ''}
      ${live && both ? btn('friend', `<svg class="i" aria-hidden="true"><use href="#i-shield"/></svg>${shared && shared.startAt !== p.atMs ? 'Tell your friend the new time' : shared ? 'See your check-in' : 'Tell a friend where you’ll be'}`, 'lu-link') : ''}
      ${live && mine ? `<div class="lu-small">${btn('change', 'Change', 'lu-link')}${btn('out', 'Call it off', 'lu-link')}</div>` : ''}
      ${p.state === 'off' && !past ? btn('change', 'Suggest another time', 'lu-link') : ''}
      ${p.state === 'off' && !past && shared && shared.startAt === p.atMs ? btn('uncheck', 'Stop my check-in', 'lu-link') : ''}
      ${p.state === 'open' && past && both ? metRowHtml(p, msgId, her, btn) : ''}
    </div></div>`;
}
// Good guesses for when: this evening, tomorrow evening, Saturday and Sunday afternoon.
function linkupTimes(from = new Date()) {
  const at = (days, hour) => { const d = new Date(from); d.setDate(d.getDate() + days); d.setHours(hour, 0, 0, 0); return d.getTime(); };
  const toSat = (6 - from.getDay() + 7) % 7;
  return [...new Set([at(0, 19), at(1, 19), at(toSat, 16), at(toSat + 1, 16)])].filter(t => t > from.getTime() + 3600000).sort((a, b) => a - b).slice(0, 4);
}
const linkupPartner = (id) => matchedUsers.find(u => u && u.id === id) || PROFILES_DATA.find(u => u.id === id) || (conversations[id] && conversations[id].partner) || null;
const newLinkupId = () => [...crypto.getRandomValues(new Uint8Array(12))].map(b => b.toString(16).padStart(2, '0')).join('');
let _linkupDraft = null; // { to, what, place, at }: kept if the sheet closes

function openLinkup(from) {
  const to = appState.currentChatId, partner = linkupPartner(to);
  if (!to) return;
  if (!(typeof fbAuth !== 'undefined' && fbAuth?.currentUser)) { showToast('Sign in to plan a link-up.', 'info'); return; }
  const her = linkupFirst(partner && partner.name), owner = fbAuth.currentUser.uid, times = linkupTimes(), over = Boolean(from && from.atMs < Date.now()); // over: another one, after a date that has been
  const start = from ? { what: from.what, place: from.place, at: from.atMs > Date.now() + 600000 ? from.atMs : times[0] }
    : _linkupDraft && _linkupDraft.to === to && _linkupDraft.owner === owner ? _linkupDraft : { what: '', place: '', at: times[times.length > 2 ? 1 : 0] };
  let lid = newLinkupId(), sentAs = '';
  const { overlay, close } = openSheetDialog({
    id: 'linkupSheet', title: from && !over ? 'Change the plan' : `Link up with ${her}`, sub: from && !over ? `${her} will be asked again.` : 'It’s on when you both say you’re in.', focus: from ? '' : '#luWhat',
    body: `<div class="field"><label class="field-label" for="luWhat">What?</label>
        <input class="input" id="luWhat" type="text" maxlength="60" placeholder="e.g. Jollof and a walk" autocomplete="off">
        <div class="lu-chips">${LINKUP_IDEAS.map(t => `<button type="button" class="chip" data-idea="${escHtml(t)}">${escHtml(t)}</button>`).join('')}</div></div>
      <div class="field"><label class="field-label" for="luPlace">Where?</label>
        <input class="input" id="luPlace" type="text" maxlength="80" placeholder="e.g. Cafe Neo, Lekki Phase 1" autocomplete="off">
        <p class="field-hint">Pick somewhere public, with people around.</p></div>
      <div class="field"><label class="field-label" for="luWhen">When?</label>
        <div class="lu-chips" id="luTimes">${times.map(t => `<button type="button" class="chip" data-at="${t}" aria-pressed="false">${escHtml(`${linkupDay(t)}, ${linkupClock(new Date(t))}`)}</button>`).join('')}</div>
        <input class="input" id="luWhen" type="datetime-local"></div>
      <p class="field-error" id="luError" role="alert"></p>`,
    foot: `<button type="button" class="btn btn-primary btn-lg btn-block" id="luSend">Ask ${escHtml(her)}</button>`
  });
  if (!from) overlay.dataset.keepsDraft = '1'; // closing it loses nothing (swipe-close.js)
  const $ = (q) => overlay.querySelector(q), what = $('#luWhat'), place = $('#luPlace'), when = $('#luWhen'), error = $('#luError'), send = $('#luSend');
  const time = () => new Date(when.value).getTime();
  const keep = () => {
    error.textContent = '';
    if (!from) _linkupDraft = { to, owner, what: what.value, place: place.value, at: time() || start.at };
    overlay.querySelectorAll('[data-at]').forEach(b => { const on = Number(b.dataset.at) === time(); b.setAttribute('aria-pressed', String(on)); });
  };
  what.value = start.what; place.value = start.place; when.value = _toLocalInput(start.at); when.min = _toLocalInput(Date.now()); keep();
  overlay.addEventListener('input', keep);
  overlay.addEventListener('click', (e) => {
    const idea = e.target.closest('[data-idea]'), t = e.target.closest('[data-at]');
    if (idea) { what.value = idea.dataset.idea; keep(); }
    if (t) { when.value = _toLocalInput(Number(t.dataset.at)); keep(); }
  });
  send.addEventListener('click', async () => {
    const plan = { what: what.value.trim(), place: place.value.trim(), atMs: time() };
    const wrong = plan.what.length < 2 ? ['Say what you’ll do together.', what] : plan.place.length < 2 ? ['Add where you’ll meet.', place] : !(plan.atMs > Date.now() + 300000) ? ['Pick a time that hasn’t passed.', when] : null;
    if (wrong) { error.textContent = wrong[0]; wrong[1].focus(); return; }
    // The same plan sent twice is one plan; different words are a new one.
    const key = JSON.stringify(plan); if (sentAs && sentAs !== key) lid = newLinkupId(); sentAs = key;
    const label = send.textContent; send.disabled = true; send.textContent = 'Sending…';
    let r; try { r = await gistRequest('POST', '/linkup', { to, lid, ...plan }); } catch (_) { r = {}; }
    if (r.ok) { if (!from) _linkupDraft = null; close(); return; }
    send.disabled = false; send.textContent = label;
    error.textContent = r.error || 'That didn’t go through. Check your internet and try again.';
  });
}

async function answerLinkup(msg, act, card) {
  const to = appState.currentChatId, partner = linkupPartner(to), her = linkupFirst(partner && partner.name), me = myMemberId();
  if (act === 'out' && msg.linkup.in.includes(me) && !(await confirmDialog({ title: 'Call it off?', message: `We’ll tell ${her} in the chat.`, confirmLabel: 'Call it off', cancelLabel: 'Keep it' }))) return;
  const buttons = card.querySelectorAll('button'); buttons.forEach(b => { b.disabled = true; });
  let r; try { r = await gistRequest('POST', '/linkup/answer', { to, id: msg.firestoreId || msg.id, answer: act }); } catch (_) { r = {}; }
  buttons.forEach(b => { b.disabled = false; });
  if (!r.ok) { showToast(r.error || 'That didn’t go through. Check your internet and try again.', 'error'); return; }
  const plan = readLinkup(r);
  if (plan) { msg.linkup = plan; if (appState.currentChatId === to) renderChatThread(); }
  // They called it off themselves. When the other person does, the check-in stays until they stop it.
  const check = getDatePlan();
  if (act === 'out' && check && check.partnerId === to && Date.now() < check.startAt) stopDateCheck();
}
async function stopDateCheck() {
  const ok = await confirmDialog({ title: 'Stop your check-in too?', message: 'We won’t ask if you’re safe. Tell your friend too, if they’re expecting your message.', confirmLabel: 'Stop it', cancelLabel: 'Keep it' });
  if (!ok) return;
  _saveDatePlan(null);
  if (appState.currentScreen === 'chat') renderChatThread();
}

document.addEventListener('click', (e) => {
  const btn = e.target.closest && e.target.closest('.linkup [data-linkup], .met-ask [data-linkup]');
  if (!btn || btn.disabled) return;
  e.stopPropagation();
  const card = btn.closest('.linkup, .met-ask'), to = appState.currentChatId;
  const msg = ((conversations[to] && conversations[to].messages) || []).find(m => String(m.firestoreId || m.id) === card.dataset.id);
  if (!msg || !msg.linkup) return;
  const act = btn.dataset.linkup;
  if (['change', 'report', 'unmatch'].includes(act)) closeSheetDialog('metSheet');
  if (act === 'friend') openShareMyDate(to, { place: msg.linkup.place, startAt: msg.linkup.atMs });
  else if (act === 'change') openLinkup(msg.linkup);
  else if (act === 'uncheck') stopDateCheck();
  else if (act === 'report') reportUser(linkupPartner(to));
  else if (act === 'unmatch') openGentleUnmatchModal(to);
  else if (/^(met|again)-/.test(act)) answerMet(msg, act, card);
  else answerLinkup(msg, act, card);
});
window.openLinkup = openLinkup;
