/* ==========================================================================
   Stickers: the Stickers tab in the emoji tray, saving stickers people send you,
   and making your own from a photo (crop, shape, white edge, caption).

   - Hook Me's own pack ("Naija vibes") ships with the app in /img/stickers.
   - Your stickers are kept on the phone and on your account (users/{uid}.savedStickers),
     so they follow you to a new phone. Only the links are stored, never the pictures.
   - A sticker is sent as a normal photo message with sticker: true, so it needs no new
     database rules; the chat draws it without a bubble.
   ========================================================================== */
(function () {
  'use strict';

  var PACK = [
    ['omo', 'Omo!'], ['nowahala', 'No wahala'], ['echoke', 'E choke!'], ['abeg', 'Abeg'],
    ['wetin', 'Wetin?'], ['gbam', 'Gbam!'], ['whine', 'Shey you dey whine me?'], ['godwhen', 'God when?'],
    ['oya', 'Oya now!'], ['toomuch', 'You too much'], ['ehen', 'Ehen? Gist me'], ['sabi', 'Na you sabi'],
    ['missyou', 'Miss you die'], ['knuckle', 'Chop knuckle'], ['japa', 'Japa?'], ['idonhear', 'I don hear!']
  ].map(function (p) { return { url: '/img/stickers/' + p[0] + '.webp', label: p[1] }; });

  var SAVED_KEY = 'hmbs_stickers', RECENT_KEY = 'hmbs_stickers_recent';
  var MAX_SAVED = 120, MAX_RECENT = 12, MAX_CLOUD_DATA_URL = 60000;
  var editing = false, pulled = false, pushTimer = 0;

  function readList(key) {
    try { var v = JSON.parse(localStorage.getItem(key) || '[]'); return Array.isArray(v) ? v.filter(function (u) { return typeof u === 'string' && u; }) : []; } catch (_) { return []; }
  }
  function writeList(key, list) { try { localStorage.setItem(key, JSON.stringify(list)); } catch (_) {} }
  function esc(s) { return typeof escHtml === 'function' ? escHtml(s) : String(s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function toast(msg, kind) { if (typeof showToast === 'function') showToast(msg, kind || 'success'); }
  // appState, fbAuth and fbDb are top-level `let`s in the other scripts: visible by name, not on window.
  function myUid() { try { return (typeof fbAuth !== 'undefined' && fbAuth && fbAuth.currentUser && fbAuth.currentUser.uid) || ''; } catch (_) { return ''; } }
  function db() { return typeof fbDb !== 'undefined' ? fbDb : null; }
  function chatId() { return (typeof appState !== 'undefined' && appState && appState.currentChatId) || ''; }
  function safeUrl(u) { return /^(\/img\/stickers\/[a-z0-9]+\.webp|https:\/\/[^\s"'<>]+|data:image\/(webp|png|jpeg);base64,[A-Za-z0-9+/=]+)$/.test(String(u || '')); }

  /* Where to load a sticker from: our own files as they are, uploaded ones at a sticker-ish size. */
  function stickerSrc(url) {
    var u = String(url || '');
    if (u.indexOf('/img/stickers/') === 0 || u.indexOf('data:') === 0) return u;
    return typeof mediaUrl === 'function' ? mediaUrl(u, 'card') : u;
  }
  window.stickerSrc = stickerSrc;

  function savedStickers() { return readList(SAVED_KEY); }
  function isSaved(url) { return savedStickers().indexOf(url) !== -1; }

  /* ---------- Account sync ---------- */
  function pull() {
    if (pulled) return;
    var uid = myUid();
    if (!uid || !db()) return;
    pulled = true;
    fbDb.collection('users').doc(uid).get().then(function (snap) {
      var cloud = snap && snap.exists ? (snap.data() || {}).savedStickers : null;
      if (!Array.isArray(cloud) || !cloud.length) { if (savedStickers().length) push(); return; }
      var local = savedStickers(), merged = local.slice();
      cloud.forEach(function (u) { if (safeUrl(u) && merged.indexOf(u) === -1) merged.push(u); });
      writeList(SAVED_KEY, merged.slice(0, MAX_SAVED));
      if (merged.length !== cloud.length) push();
      renderPane();
    }).catch(function () { pulled = false; });
  }
  function push() {
    clearTimeout(pushTimer);
    pushTimer = setTimeout(function () {
      var uid = myUid();
      if (!uid || !db()) return;
      var list = savedStickers().filter(function (u) { return u.indexOf('data:') !== 0 || u.length <= MAX_CLOUD_DATA_URL; }).slice(0, 100);
      fbDb.collection('users').doc(uid).set({ savedStickers: list }, { merge: true }).catch(function () {});
    }, 800);
  }

  function saveSticker(url, quiet) {
    if (!safeUrl(url)) return false;
    var list = savedStickers().filter(function (u) { return u !== url; });
    list.unshift(url);
    writeList(SAVED_KEY, list.slice(0, MAX_SAVED));
    push(); renderPane();
    if (!quiet) toast('Added to your stickers');
    return true;
  }
  function removeSticker(url) {
    writeList(SAVED_KEY, savedStickers().filter(function (u) { return u !== url; }));
    writeList(RECENT_KEY, readList(RECENT_KEY).filter(function (u) { return u !== url; }));
    push(); renderPane();
  }
  function noteRecent(url) {
    var list = readList(RECENT_KEY).filter(function (u) { return u !== url; });
    list.unshift(url);
    writeList(RECENT_KEY, list.slice(0, MAX_RECENT));
  }

  /* ---------- Sending ---------- */
  function sendSticker(url) {
    var partnerId = chatId();
    if (!partnerId || !safeUrl(url)) return;
    if (typeof haptic === 'function') haptic('light');
    noteRecent(url);
    if (!conversations[partnerId]) conversations[partnerId] = { messages: [] };
    var localId = 'local_stk_' + Date.now();
    conversations[partnerId].messages.push({ id: localId, sender: 'me', text: 'Sticker', imageUrl: url, sticker: true, read: true, timestamp: Date.now() });
    if (typeof movePartnerToTop === 'function') movePartnerToTop(partnerId);
    if (typeof renderChatThread === 'function') renderChatThread();
    if (typeof renderConversationList === 'function') renderConversationList();
    if (typeof renderChatsInbox === 'function') renderChatsInbox();
    if (typeof saveToStorage === 'function') saveToStorage();
    renderPane();
    var uid = myUid();
    if (!uid || typeof sendRealtimeMessage !== 'function') return;
    var matchId = [uid, partnerId].sort().join('_');
    // Our own pack is sent as its full address, so it opens on any phone (and on the website).
    var wire = url.indexOf('/img/stickers/') === 0 ? location.origin + url : url;
    sendRealtimeMessage(matchId, 'Sticker', false, '', wire, null, '', false, localId, '', { sticker: true }).then(function (ok) {
      if (ok) return;
      var m = (conversations[partnerId].messages || []).find(function (x) { return x.id === localId; });
      if (m) { m._uploadFailed = true; if (typeof renderChatThread === 'function') renderChatThread(); }
      toast('Sticker not sent. Check your connection and try again.', 'error');
    });
  }
  window.sendSticker = sendSticker;

  /* ---------- The tray (inside the emoji panel) ---------- */
  function tile(url, label, removable) {
    return '<button type="button" class="stk-tile" data-stk="' + esc(url) + '" aria-label="' + esc(label || 'Sticker') + '">' +
      '<img src="' + esc(stickerSrc(url)) + '" alt="" loading="lazy" draggable="false">' +
      (removable ? '<span class="stk-x" data-stk-remove="' + esc(url) + '" aria-label="Remove sticker" role="button"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></span>' : '') +
      '</button>';
  }
  function renderPane() {
    var pane = document.getElementById('stickerPane');
    if (!pane || pane.hidden) return;
    var mine = savedStickers(), recent = readList(RECENT_KEY);
    var body = '';
    if (recent.length) {
      body += '<section class="stk-sec" id="stkSecRecent"><h3>Recent</h3><div class="stk-grid">' +
        recent.map(function (u) { return tile(u, 'Recent sticker'); }).join('') + '</div></section>';
    }
    body += '<section class="stk-sec" id="stkSecMine"><h3>Your stickers' +
      (mine.length ? '<button type="button" class="stk-edit" data-stk-act="edit">' + (editing ? 'Done' : 'Edit') + '</button>' : '') + '</h3>' +
      '<div class="stk-grid">' +
      '<button type="button" class="stk-tile stk-create" data-stk-act="create" aria-label="Make a sticker from a photo"><span class="stk-create-ic"><svg class="i" aria-hidden="true"><use href="#i-plus"/></svg></span><span>Create</span></button>' +
      mine.map(function (u) { return tile(u, 'Your sticker', editing); }).join('') +
      (mine.length ? '' : '<p class="stk-hint">Make one from a photo, or tap a sticker someone sends you to keep it here.</p>') +
      '</div></section>';
    body += '<section class="stk-sec" id="stkSecPack"><h3>Naija vibes</h3><div class="stk-grid">' +
      PACK.map(function (p) { return tile(p.url, p.label); }).join('') + '</div></section>';
    var scroll = pane.querySelector('.stk-scroll');
    var top = scroll ? scroll.scrollTop : 0;
    pane.innerHTML =
      '<div class="stk-scroll">' + body + '</div>' +
      '<nav class="stk-packs" aria-label="Sticker sets">' +
      (recent.length ? '<button type="button" data-stk-jump="stkSecRecent" aria-label="Recent"><svg class="i" aria-hidden="true"><use href="#i-clock"/></svg></button>' : '') +
      '<button type="button" data-stk-jump="stkSecMine" aria-label="Your stickers"><svg class="i" aria-hidden="true"><use href="#i-star"/></svg></button>' +
      '<button type="button" data-stk-jump="stkSecPack" aria-label="Naija vibes"><img src="' + PACK[0].url + '" alt=""></button>' +
      '<button type="button" class="stk-packs-add" data-stk-act="create" aria-label="Make a sticker"><svg class="i" aria-hidden="true"><use href="#i-plus"/></svg></button>' +
      '</nav>';
    var s2 = pane.querySelector('.stk-scroll');
    if (s2) s2.scrollTop = top;
  }

  function showTab(tab) {
    var panel = document.getElementById('emojiPickerPanel');
    var pane = document.getElementById('stickerPane');
    if (!panel || !pane) return;
    var stickers = tab === 'stickers';
    panel.classList.toggle('is-stickers', stickers);
    pane.hidden = !stickers;
    panel.querySelectorAll('[data-tray-tab]').forEach(function (b) { b.setAttribute('aria-selected', String(b.dataset.trayTab === tab)); });
    try { localStorage.setItem('hmbs_tray_tab', tab); } catch (_) {}
    if (stickers) { pull(); renderPane(); }
  }
  window.showTrayTab = showTab;

  document.addEventListener('click', function (e) {
    var t = e.target;
    if (!t || !t.closest) return;
    var tab = t.closest('[data-tray-tab]');
    if (tab) { showTab(tab.dataset.trayTab); return; }
    var pane = t.closest('#stickerPane');
    if (!pane) return;
    var rm = t.closest('[data-stk-remove]');
    if (rm) { e.stopPropagation(); removeSticker(rm.dataset.stkRemove); return; }
    var act = t.closest('[data-stk-act]');
    if (act) {
      if (act.dataset.stkAct === 'edit') { editing = !editing; renderPane(); }
      if (act.dataset.stkAct === 'create') openStickerMaker();
      return;
    }
    var jump = t.closest('[data-stk-jump]');
    if (jump) { var sec = document.getElementById(jump.dataset.stkJump); if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'start' }); return; }
    var st = t.closest('[data-stk]');
    if (st && !editing) sendSticker(st.dataset.stk);
  });

  // The tray opens on the tab used last time.
  var _open = window.openEmojiPicker;
  if (typeof _open === 'function') {
    window.openEmojiPicker = function () {
      _open.apply(this, arguments);
      var last = 'emoji';
      try { last = localStorage.getItem('hmbs_tray_tab') === 'stickers' ? 'stickers' : 'emoji'; } catch (_) {}
      showTab(last);
    };
  }

  /* ---------- Tapping a sticker in the chat ---------- */
  // A sticker from our pack arrives as a full link; keep it under its short name.
  function localUrl(url) {
    try { var u = new URL(url, location.href); if (u.origin === location.origin && u.pathname.indexOf('/img/stickers/') === 0) return u.pathname; } catch (_) {}
    return url;
  }
  function toggleFromMessage(url) {
    var local = localUrl(url);
    if (!safeUrl(local)) return;
    if (isSaved(local)) { removeSticker(local); toast('Removed from your stickers'); }
    else saveSticker(local);
  }

  function openStickerSheet(url, msgId) {
    var local = localUrl(url);
    if (!safeUrl(local)) return;
    closeStickerSheet();
    var saved = isSaved(local);
    var fromPack = local.indexOf('/img/stickers/') === 0;
    var wrap = document.createElement('div');
    wrap.className = 'stk-sheet-wrap';
    wrap.id = 'stickerSheet';
    wrap.innerHTML =
      '<div class="stk-sheet" role="dialog" aria-modal="true" aria-label="Sticker">' +
      '<span class="stk-sheet-grab" aria-hidden="true"></span>' +
      '<img class="stk-sheet-img" src="' + esc(stickerSrc(local)) + '" alt="Sticker">' +
      '<p class="stk-sheet-note">' + (saved ? 'In your stickers' : (fromPack ? 'From the Naija vibes set. Save it to find it fast.' : 'Save it to send it any time')) + '</p>' +
      '<div class="stk-sheet-acts">' +
      (saved
        ? '<button type="button" class="btn btn-secondary btn-lg" data-sheet="remove"><svg class="i" aria-hidden="true"><use href="#i-star-off"/></svg>Remove from your stickers</button>'
        : '<button type="button" class="btn btn-primary btn-lg" data-sheet="save"><svg class="i" aria-hidden="true"><use href="#i-star"/></svg>Save sticker</button>') +
      '<button type="button" class="btn ' + (saved ? 'btn-primary' : 'btn-secondary') + ' btn-lg" data-sheet="send"><svg class="i" aria-hidden="true"><use href="#i-send"/></svg>Send it</button>' +
      '</div></div>';
    wrap.addEventListener('click', function (e) {
      var b = e.target.closest('[data-sheet]');
      if (!b) { if (e.target === wrap) closeStickerSheet(); return; }
      if (b.dataset.sheet === 'save') saveSticker(local);
      if (b.dataset.sheet === 'remove') { removeSticker(local); toast('Removed from your stickers'); }
      if (b.dataset.sheet === 'send') sendSticker(local);
      closeStickerSheet();
    });
    document.body.appendChild(wrap);
    requestAnimationFrame(function () { wrap.classList.add('open'); });
    if (typeof dialogOpened === 'function') dialogOpened(wrap, { close: closeStickerSheet, focus: '.stk-sheet-acts .btn' });
  }
  function closeStickerSheet() {
    var w = document.getElementById('stickerSheet');
    if (!w) return;
    if (typeof dialogClosed === 'function') dialogClosed(w);
    w.remove();
  }
  window.openStickerSheet = openStickerSheet;
  window.closeStickerSheet = closeStickerSheet;

  /* ---------- Sticker maker ---------- */
  var mk = null; // { img, x, y, scale, shape, edge, text, color, pos }
  var SHAPES = [['round', 'Rounded'], ['circle', 'Circle'], ['heart', 'Heart'], ['square', 'Square']];
  var COLORS = ['#FFFFFF', '#FFD60A', '#FF3D7F', '#1B1020'];

  function openStickerMaker() {
    if (!chatId()) { toast('Open a chat to make a sticker', 'info'); return; }
    var input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*';
    input.onchange = function () {
      var f = input.files && input.files[0];
      if (!f) return;
      var url = URL.createObjectURL(f);
      var img = new Image();
      img.onload = function () { buildMaker(img, url); };
      img.onerror = function () { URL.revokeObjectURL(url); toast('That photo could not be opened', 'error'); };
      img.src = url;
    };
    input.click();
  }
  window.openStickerMaker = openStickerMaker;

  function shapePath(ctx, shape, s) {
    ctx.beginPath();
    if (shape === 'circle') { ctx.arc(s / 2, s / 2, s / 2, 0, Math.PI * 2); return; }
    if (shape === 'square') { ctx.rect(0, 0, s, s); return; }
    if (shape === 'heart') {
      var k = s / 24;
      ctx.moveTo(12 * k, 21.4 * k);
      ctx.bezierCurveTo(12 * k, 21.4 * k, 0.6 * k, 14.4 * k, 0.6 * k, 7.4 * k);
      ctx.bezierCurveTo(0.6 * k, 3.6 * k, 3.6 * k, 0.8 * k, 7 * k, 0.8 * k);
      ctx.bezierCurveTo(9.2 * k, 0.8 * k, 11 * k, 2 * k, 12 * k, 3.8 * k);
      ctx.bezierCurveTo(13 * k, 2 * k, 14.8 * k, 0.8 * k, 17 * k, 0.8 * k);
      ctx.bezierCurveTo(20.4 * k, 0.8 * k, 23.4 * k, 3.6 * k, 23.4 * k, 7.4 * k);
      ctx.bezierCurveTo(23.4 * k, 14.4 * k, 12 * k, 21.4 * k, 12 * k, 21.4 * k);
      ctx.closePath(); return;
    }
    var r = s * 0.18;
    ctx.moveTo(r, 0); ctx.arcTo(s, 0, s, s, r); ctx.arcTo(s, s, 0, s, r); ctx.arcTo(0, s, 0, 0, r); ctx.arcTo(0, 0, s, 0, r); ctx.closePath();
  }

  /* Draws the sticker at size S (the preview and the saved file use the same code). */
  function drawSticker(canvas, S) {
    var ctx = canvas.getContext('2d');
    canvas.width = S; canvas.height = S;
    ctx.clearRect(0, 0, S, S);
    var pad = mk.edge ? S * 0.06 : S * 0.02;
    var inner = S - pad * 2;
    ctx.save();
    ctx.translate(pad, pad);
    if (mk.edge) {
      // The white die-cut edge and a soft shadow, like a printed sticker.
      ctx.save();
      ctx.shadowColor = 'rgba(20,8,16,.35)'; ctx.shadowBlur = S * 0.03; ctx.shadowOffsetY = S * 0.012;
      shapePath(ctx, mk.shape, inner);
      ctx.lineJoin = 'round'; ctx.lineWidth = S * 0.06; ctx.strokeStyle = '#fff'; ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.fill();
      ctx.restore();
    }
    ctx.save();
    shapePath(ctx, mk.shape, inner);
    ctx.clip();
    // The photo fills the shape; x / y move it, scale zooms in.
    var base = Math.max(inner / mk.img.naturalWidth, inner / mk.img.naturalHeight) * mk.scale;
    var w = mk.img.naturalWidth * base, h = mk.img.naturalHeight * base;
    ctx.drawImage(mk.img, (inner - w) / 2 + mk.x * inner, (inner - h) / 2 + mk.y * inner, w, h);
    ctx.restore();
    ctx.restore();
    var text = (mk.text || '').trim();
    if (text) {
      var size = S * (text.length > 14 ? 0.1 : 0.13);
      ctx.font = '800 ' + size + 'px "Bricolage Grotesque", "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      var y = mk.pos === 'top' ? S * 0.15 : S * 0.85;
      var dark = mk.color === '#1B1020';
      ctx.lineJoin = 'round'; ctx.lineWidth = size * 0.26; ctx.strokeStyle = dark ? '#fff' : '#1B1020';
      ctx.strokeText(text, S / 2, y, S * 0.9);
      ctx.fillStyle = mk.color; ctx.fillText(text, S / 2, y, S * 0.9);
    }
  }

  function buildMaker(img, objectUrl) {
    closeMaker();
    mk = { img: img, objectUrl: objectUrl, x: 0, y: 0, scale: 1, shape: 'round', edge: true, text: '', color: '#FFFFFF', pos: 'bottom' };
    var el = document.createElement('div');
    el.className = 'stk-maker';
    el.id = 'stickerMaker';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Make a sticker');
    el.innerHTML =
      '<header class="stk-maker-head">' +
      '<button type="button" class="header-btn" data-mk="close" aria-label="Cancel"><svg class="i" aria-hidden="true"><use href="#i-x"/></svg></button>' +
      '<h2>New sticker</h2><span class="stk-maker-gap"></span></header>' +
      '<div class="stk-stage"><canvas id="stkCanvas" aria-label="Sticker preview. Drag to move the photo, pinch to zoom."></canvas></div>' +
      '<label class="stk-zoom"><svg class="i" aria-hidden="true"><use href="#i-minus"/></svg><input type="range" min="1" max="4" step="0.01" value="1" data-mk="zoom" aria-label="Zoom"><svg class="i" aria-hidden="true"><use href="#i-plus"/></svg></label>' +
      '<div class="stk-row" role="radiogroup" aria-label="Shape">' + SHAPES.map(function (s) {
        return '<button type="button" role="radio" class="stk-chip" data-mk-shape="' + s[0] + '" aria-checked="' + (s[0] === 'round') + '"><span class="stk-shape stk-shape-' + s[0] + '"></span>' + s[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="stk-row"><button type="button" role="switch" class="stk-chip" data-mk="edge" aria-checked="true"><span class="stk-edge-ic"></span>White edge</button></div>' +
      '<div class="stk-caption">' +
      '<input type="text" maxlength="24" placeholder="Add words (optional)" data-mk="text" aria-label="Words on the sticker" enterkeyhint="done">' +
      '<div class="stk-caption-opts">' +
      COLORS.map(function (c, i) { return '<button type="button" class="stk-color" data-mk-color="' + c + '" style="--c:' + c + '" aria-label="Text colour ' + (i + 1) + '" aria-pressed="' + (i === 0) + '"></button>'; }).join('') +
      '<button type="button" class="stk-chip stk-pos" data-mk="pos" aria-label="Move words to the top">Bottom</button>' +
      '</div></div>' +
      '<footer class="stk-maker-foot">' +
      '<button type="button" class="btn btn-secondary btn-lg" data-mk="save">Save</button>' +
      '<button type="button" class="btn btn-primary btn-lg" data-mk="send"><svg class="i" aria-hidden="true"><use href="#i-send"/></svg>Save and send</button>' +
      '</footer>';
    document.body.appendChild(el);
    if (typeof dialogOpened === 'function') dialogOpened(el, { close: closeMaker });
    var canvas = el.querySelector('#stkCanvas');
    var redraw = function () { drawSticker(canvas, 640); };
    if (document.fonts && document.fonts.load) document.fonts.load('800 40px "Bricolage Grotesque"').then(redraw, redraw);
    redraw();

    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-mk], [data-mk-shape], [data-mk-color]');
      if (!b) return;
      if (b.dataset.mkShape) { mk.shape = b.dataset.mkShape; el.querySelectorAll('[data-mk-shape]').forEach(function (x) { x.setAttribute('aria-checked', String(x === b)); }); }
      else if (b.dataset.mkColor) { mk.color = b.dataset.mkColor; el.querySelectorAll('[data-mk-color]').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); }); }
      else if (b.dataset.mk === 'edge') { mk.edge = !mk.edge; b.setAttribute('aria-checked', String(mk.edge)); }
      else if (b.dataset.mk === 'pos') { mk.pos = mk.pos === 'top' ? 'bottom' : 'top'; b.textContent = mk.pos === 'top' ? 'Top' : 'Bottom'; b.setAttribute('aria-label', mk.pos === 'top' ? 'Move words to the bottom' : 'Move words to the top'); }
      else if (b.dataset.mk === 'close') { closeMaker(); return; }
      else if (b.dataset.mk === 'save' || b.dataset.mk === 'send') { finishMaker(b.dataset.mk === 'send', b); return; }
      redraw();
    });
    el.querySelector('[data-mk="text"]').addEventListener('input', function (e) { mk.text = e.target.value; redraw(); });
    var zoom = el.querySelector('[data-mk="zoom"]');
    zoom.addEventListener('input', function () { mk.scale = parseFloat(zoom.value) || 1; redraw(); });

    // Drag to move, pinch (or the mouse wheel) to zoom.
    var pts = {}, startDist = 0, startScale = 1;
    canvas.addEventListener('pointerdown', function (e) { canvas.setPointerCapture(e.pointerId); pts[e.pointerId] = { x: e.clientX, y: e.clientY }; var k = Object.keys(pts); if (k.length === 2) { startDist = dist(); startScale = mk.scale; } });
    canvas.addEventListener('pointermove', function (e) {
      var p = pts[e.pointerId]; if (!p) return;
      var keys = Object.keys(pts);
      if (keys.length === 1) {
        var size = canvas.getBoundingClientRect().width || 1;
        mk.x += (e.clientX - p.x) / size; mk.y += (e.clientY - p.y) / size;
        mk.x = Math.max(-1, Math.min(1, mk.x)); mk.y = Math.max(-1, Math.min(1, mk.y));
      }
      p.x = e.clientX; p.y = e.clientY;
      if (keys.length === 2 && startDist) { mk.scale = Math.max(1, Math.min(4, startScale * dist() / startDist)); zoom.value = mk.scale; }
      redraw();
    });
    var up = function (e) { delete pts[e.pointerId]; startDist = 0; };
    canvas.addEventListener('pointerup', up); canvas.addEventListener('pointercancel', up);
    canvas.addEventListener('wheel', function (e) { e.preventDefault(); mk.scale = Math.max(1, Math.min(4, mk.scale * (e.deltaY < 0 ? 1.08 : 0.93))); zoom.value = mk.scale; redraw(); }, { passive: false });
    function dist() { var k = Object.keys(pts); if (k.length < 2) return 0; var a = pts[k[0]], b = pts[k[1]]; return Math.hypot(a.x - b.x, a.y - b.y); }
  }

  function finishMaker(andSend, btn) {
    if (!mk) return;
    var canvas = document.createElement('canvas');
    drawSticker(canvas, 512);
    var buttons = document.querySelectorAll('#stickerMaker .stk-maker-foot .btn');
    buttons.forEach(function (b) { b.disabled = true; });
    var label = btn.innerHTML; btn.textContent = 'Saving…';
    var restore = function () { buttons.forEach(function (b) { b.disabled = false; }); btn.innerHTML = label; };
    canvas.toBlob(function (blob) {
      if (!blob) { restore(); toast('Could not make the sticker', 'error'); return; }
      var type = blob.type || 'image/png';
      var file = new File([blob], 'sticker.' + (type === 'image/webp' ? 'webp' : 'png'), { type: type });
      upload(file).then(function (url) {
        if (!url) { restore(); toast('Sticker not saved. Check your connection and try again.', 'error'); return; }
        saveSticker(url, true);
        closeMaker();
        if (andSend) sendSticker(url);
        else toast('Sticker saved. Find it in Stickers.');
      });
    }, 'image/webp', 0.9);
  }

  // Stored the same way as chat photos, so the other person can open it.
  function upload(file) {
    var partnerId = chatId(), uid = myUid();
    if (!partnerId || !uid || typeof uploadFileToBackend !== 'function') return Promise.resolve(null);
    if (typeof canUploadMedia === 'function' && !canUploadMedia()) return Promise.resolve(null);
    var matchId = [uid, partnerId].sort().join('_');
    return Promise.race([
      uploadFileToBackend(file, 'chat_media/' + matchId, false, file.type).catch(function () { return null; }),
      new Promise(function (r) { setTimeout(function () { r(null); }, 40000); })
    ]).then(function (u) { return typeof u === 'string' && safeUrl(u) ? u : null; });
  }

  function closeMaker() {
    var el = document.getElementById('stickerMaker');
    if (el) { if (typeof dialogClosed === 'function') dialogClosed(el); el.remove(); }
    if (mk && mk.objectUrl) URL.revokeObjectURL(mk.objectUrl);
    mk = null;
  }
  window.closeStickerMaker = closeMaker;

  window.HMStickers = { PACK: PACK, save: saveSticker, remove: removeSticker, list: savedStickers, isSaved: isSaved, isSavedUrl: function (u) { return isSaved(localUrl(u)); }, toggleFromMessage: toggleFromMessage, safeUrl: safeUrl, makeFrom: buildMaker };
})();
