/* ==========================================================================
   Contact page and photo viewer (inside a chat).

   - Tap the round photo in the chat header: the photo opens on its own (swipe for more).
   - Tap the name: the contact page. Round photo, name, status, call / video / search,
     their About, photos, what you've shared in this chat, details, interests,
     mute and wallpaper for this chat, and block / report / unmatch at the bottom.
   - In the Messages list, tapping someone's photo shows a quick card with their photo
     and buttons to message, call, video call or see their contact page.
   ========================================================================== */
(function () {
  'use strict';

  function esc(s) { return typeof escHtml === 'function' ? escHtml(s) : String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return '&#' + c.charCodeAt(0) + ';'; }); }
  function ic(name, cls) { return '<svg class="i' + (cls ? ' ' + cls : '') + '" aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function media(u, size) { return typeof mediaUrl === 'function' ? mediaUrl(u, size) : u; }

  function findProfile(id) {
    var pools = [
      typeof matchedUsers !== 'undefined' ? matchedUsers : null,
      typeof PROFILES_DATA !== 'undefined' ? PROFILES_DATA : null,
      typeof profileStack !== 'undefined' ? profileStack : null,
      window._masterDiscoveryPool,
      typeof PREMIUM_MATCHES !== 'undefined' ? PREMIUM_MATCHES : null
    ];
    for (var i = 0; i < pools.length; i++) {
      var list = pools[i];
      if (Array.isArray(list)) { var p = list.find(function (x) { return x && x.id === id; }); if (p) return p; }
    }
    var c = typeof conversations !== 'undefined' && conversations[id];
    return (c && c.partner) || null;
  }
  function photosOf(p) {
    var out = [];
    if (!p) return out;
    if (Array.isArray(p.photos)) p.photos.forEach(function (u) { if (u && out.indexOf(u) === -1) out.push(u); });
    [p.image, p.avatar].forEach(function (u) { if (u && !out.length) out.push(u); });
    return out;
  }

  /* ---------- Photo viewer ---------- */
  function openPhotoViewer(photos, start, title) {
    photos = (photos || []).filter(Boolean);
    if (!photos.length) return;
    closePhotoViewer();
    var i0 = Math.max(0, Math.min(photos.length - 1, start || 0));
    var el = document.createElement('div');
    el.className = 'pv';
    el.id = 'photoViewer';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', (title || 'Photo') + ' photos');
    el.innerHTML =
      '<header class="pv-bar">' +
      '<button type="button" class="viewer-btn" data-pv="close" aria-label="Close">' + ic('arrow-left') + '</button>' +
      '<div class="pv-title"><b>' + esc(title || '') + '</b>' + (photos.length > 1 ? '<span id="pvCount">' + (i0 + 1) + ' of ' + photos.length + '</span>' : '') + '</div>' +
      '</header>' +
      '<div class="pv-track" id="pvTrack">' + photos.map(function (u, i) {
        return '<figure class="pv-slide"><img src="' + esc(media(u, 'full')) + '" alt="Photo ' + (i + 1) + ' of ' + photos.length + '" ' + (Math.abs(i - i0) > 1 ? 'loading="lazy"' : '') + ' draggable="false"></figure>';
      }).join('') + '</div>' +
      (photos.length > 1 ? '<div class="pv-dots" aria-hidden="true">' + photos.map(function (_, i) { return '<span class="' + (i === i0 ? 'on' : '') + '"></span>'; }).join('') + '</div>' : '');
    document.body.appendChild(el);
    var track = el.querySelector('#pvTrack');
    requestAnimationFrame(function () { track.scrollLeft = i0 * track.clientWidth; el.classList.add('open'); });
    var raf = 0;
    track.addEventListener('scroll', function () {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(function () {
        var i = Math.round(track.scrollLeft / Math.max(1, track.clientWidth));
        var c = el.querySelector('#pvCount'); if (c) c.textContent = (i + 1) + ' of ' + photos.length;
        el.querySelectorAll('.pv-dots span').forEach(function (d, di) { d.classList.toggle('on', di === i); });
      });
    }, { passive: true });
    el.addEventListener('click', function (e) { if (e.target.closest('[data-pv="close"]')) closePhotoViewer(); });
    // Double-tap a photo to zoom in, again to zoom out.
    var lastTap = 0;
    track.addEventListener('click', function (e) {
      var img = e.target.closest('.pv-slide img'); if (!img) return;
      var now = Date.now();
      if (now - lastTap < 300) img.classList.toggle('zoom');
      lastTap = now;
    });
    // Two fingers look closer, from where they are; letting go puts the photo back.
    var pinch = null, apart = function (t) { return Math.hypot(t[1].clientX - t[0].clientX, t[1].clientY - t[0].clientY); };
    var mid = function (t) { return [(t[0].clientX + t[1].clientX) / 2, (t[0].clientY + t[1].clientY) / 2]; };
    var letGo = function () { if (!pinch) return; var img = pinch.img; pinch = null; img.style.transition = img.style.transform = img.style.transformOrigin = ''; track.style.overflowX = ''; };
    track.addEventListener('touchstart', function (e) {
      var img = e.touches.length === 2 && e.target.closest('.pv-slide') && e.target.closest('.pv-slide').querySelector('img');
      if (!img) { letGo(); return; }
      e.preventDefault();
      img.classList.remove('zoom');
      var r = img.getBoundingClientRect(), m = mid(e.touches);
      pinch = { img: img, d: Math.max(1, apart(e.touches)), m: m };
      img.style.transition = 'none'; img.style.transformOrigin = (m[0] - r.left) + 'px ' + (m[1] - r.top) + 'px'; track.style.overflowX = 'hidden';
    }, { passive: false });
    track.addEventListener('touchmove', function (e) {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      var m = mid(e.touches), s = Math.min(5, Math.max(1, apart(e.touches) / pinch.d));
      pinch.img.style.transform = 'translate3d(' + (m[0] - pinch.m[0]) + 'px,' + (m[1] - pinch.m[1]) + 'px,0) scale(' + s + ')';
    }, { passive: false });
    track.addEventListener('touchend', function (e) { if (e.touches.length < 2) letGo(); });
    track.addEventListener('touchcancel', letGo);
    el.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowRight') track.scrollBy({ left: track.clientWidth, behavior: 'smooth' });
      if (e.key === 'ArrowLeft') track.scrollBy({ left: -track.clientWidth, behavior: 'smooth' });
    });
    if (typeof dialogOpened === 'function') dialogOpened(el, { close: closePhotoViewer });
  }
  function closePhotoViewer() {
    var el = document.getElementById('photoViewer');
    if (!el) return;
    if (typeof dialogClosed === 'function') dialogClosed(el);
    el.remove();
  }
  window.openPhotoViewer = openPhotoViewer;
  window.closePhotoViewer = closePhotoViewer;

  function openProfilePhotos(id, start) {
    var p = findProfile(id);
    var photos = photosOf(p);
    if (!photos.length) { if (typeof showToast === 'function') showToast('No profile photo yet', 'info'); return; }
    openPhotoViewer(photos, start || 0, (p && p.name) || '');
  }
  window.openProfilePhotos = openProfilePhotos;
  window.openChatPartnerPhoto = function () { if (typeof appState !== 'undefined' && appState.currentChatId) openProfilePhotos(appState.currentChatId, 0); };

  /* ---------- Contact page ---------- */
  function sharedMedia(id) {
    var msgs = (typeof conversations !== 'undefined' && conversations[id] && conversations[id].messages) || [];
    return msgs.filter(function (m) {
      return m && !m.sticker && !m.viewOnce && !m.deleted && !m.hiddenForMe && !m._uploading && !m._uploadFailed &&
        (m.imageUrl || m.videoUrl) && !/^blob:/.test(m.imageUrl || m.videoUrl || '');
    }).reverse();
  }

  function openContactInfo(id) {
    var p = findProfile(id);
    var host = document.getElementById('chatScreen') || document.body;
    if (!p) { if (typeof showToast === 'function') showToast('Profile details unavailable', 'info'); return; }
    closeContactInfo();
    var me = typeof currentUser !== 'undefined' ? currentUser : null;
    var compat = typeof calculateCompatibility === 'function' && me ? calculateCompatibility(me, p) : { sharedTags: [], reasons: [] };
    var photos = photosOf(p);
    var name = p.name || 'Your match';
    var status = (typeof appState !== 'undefined' && appState.currentChatId === id && document.getElementById('chatPartnerStatus')) ? document.getElementById('chatPartnerStatus').textContent.trim() : '';
    var place = p.location || p.city || '';
    var verified = Boolean(p.isVerified || p.verified);
    var intentKey = typeof normalizeIntent === 'function' ? normalizeIntent(p.intent) : p.intent;
    var intent = (typeof INTENT_LABELS !== 'undefined' && INTENT_LABELS[intentKey]) ? 'Looking for ' + INTENT_LABELS[intentKey] : '';
    var muted = typeof mutedChatIds !== 'undefined' && mutedChatIds.has && mutedChatIds.has(id);
    var hasWall = false;
    try { hasWall = Boolean(localStorage.getItem('hmbs_chat_bg_' + id)); } catch (_) {}
    var shared = sharedMedia(id);
    var older = typeof hasOlderMessages === 'function' && hasOlderMessages(id);

    var facts = [
      ['briefcase', 'Work', p.occupation || p.job], ['graduation-cap', 'Education', p.education || p.school],
      ['ruler', 'Height', p.height], ['dumbbell', 'Exercise', p.workout], ['wine', 'Drinking', p.drinking], ['cigarette', 'Smoking', p.smoking]
    ].filter(function (r) { return r[2] && String(r[2]).trim(); });
    var tags = Array.isArray(p.tags) ? p.tags : (Array.isArray(p.interests) ? p.interests : []);
    var sharedSet = new Set(compat.sharedTags || []);
    var prompts = Array.isArray(p.prompts) ? p.prompts.filter(function (x) { return x && x.answer; }) : [];
    var card = function (title, body, extra) { return body ? '<section class="ci-card">' + (title ? '<h3 class="ci-card-title">' + title + (extra || '') + '</h3>' : '') + body + '</section>' : ''; };
    var row = function (act, icon, label, sub, right, danger) {
      return '<button type="button" class="ci-row' + (danger ? ' is-danger' : '') + '" data-ci="' + act + '">' + ic(icon) +
        '<span class="ci-row-text"><span>' + label + '</span>' + (sub ? '<small>' + sub + '</small>' : '') + '</span>' + (right || '') + '</button>';
    };

    var el = document.createElement('div');
    el.className = 'ci-page';
    el.id = 'contactInfoPage';
    el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); el.setAttribute('aria-label', 'Contact info for ' + name);
    el.innerHTML =
      '<header class="ci-bar"><button type="button" class="header-btn" data-ci="close" aria-label="Back">' + ic('arrow-left') + '</button>' +
      '<span class="ci-bar-name">' + esc(name) + '</span></header>' +
      '<div class="ci-scroll">' +
      '<div class="ci-hero">' +
      '<button type="button" class="ci-avatar" data-ci="photo" aria-label="View ' + esc(name) + '’s photos">' +
      (photos.length ? '<img src="' + esc(media(photos[0], 'card')) + '" alt="">' : '<span class="ci-avatar-empty">' + ic('user') + '</span>') +
      (photos.length > 1 ? '<span class="ci-avatar-count">' + photos.length + '</span>' : '') + '</button>' +
      '<h1 class="ci-name">' + esc(name) + (p.age ? '<span>, ' + esc(p.age) + '</span>' : '') + (verified ? '<span class="ci-verified" title="Verified">' + ic('badge-check') + '</span>' : '') + '</h1>' +
      (status ? '<p class="ci-status' + (/online/i.test(status) ? ' is-online' : '') + '">' + esc(status) + '</p>' : '') +
      ((place || intent) ? '<p class="ci-meta">' + (place ? ic('map-pin') + esc(place) : '') + (place && intent ? '<i></i>' : '') + (intent ? esc(intent) : '') + '</p>' : '') +
      '<div class="ci-actions">' +
      '<button type="button" data-ci="voice">' + ic('phone') + '<span>Voice</span></button>' +
      '<button type="button" data-ci="video">' + ic('video') + '<span>Video</span></button>' +
      '<button type="button" data-ci="search">' + ic('search') + '<span>Search</span></button>' +
      '<button type="button" data-ci="mute" aria-pressed="' + muted + '">' + ic(muted ? 'bell-off' : 'bell') + '<span>' + (muted ? 'Muted' : 'Mute') + '</span></button>' +
      '</div></div>' +
      card('About', p.bio ? '<p class="ci-bio">' + esc(p.bio) + '</p>' : '') +
      (photos.length > 1 ? card('Photos', '<div class="ci-strip">' + photos.map(function (u, i) {
        return '<button type="button" class="ci-thumb" data-ci-photo="' + i + '" aria-label="Photo ' + (i + 1) + '"><img src="' + esc(media(u, 'thumb')) + '" alt="" loading="lazy"></button>';
      }).join('') + '</div>', '<span class="ci-count">' + photos.length + '</span>') : '') +
      (shared.length ? card('Shared in this chat', '<div class="ci-strip">' + shared.slice(0, 15).map(function (m) {
        var src = m.videoUrl || m.imageUrl;
        return '<button type="button" class="ci-thumb' + (m.videoUrl || m.isVideo ? ' is-video' : '') + '" data-ci-media="' + esc(m.id || '') + '" data-src="' + esc(src) + '" data-video="' + Boolean(m.videoUrl || m.isVideo) + '" aria-label="' + (m.videoUrl ? 'Video' : 'Photo') + '">' +
          (m.videoUrl || m.isVideo ? '<span class="ci-thumb-video">' + ic('play') + '</span>' : '<img src="' + esc(media(src, 'thumb')) + '" alt="" loading="lazy">') + '</button>';
      }).join('') + '</div>', '<span class="ci-count">' + shared.length + (older ? '+' : '') + '</span>') : '') +
      (older ? '<section class="ci-card ci-list">' + row('oldermedia', 'image', 'Find older photos and videos', 'Loads the rest of this chat', ic('chevron-right', 'ci-chev')) + '</section>' : '') +
      (compat.reasons && compat.reasons.length ? card('You have in common', '<ul class="ci-common">' + compat.reasons.map(function (r) { return '<li>' + ic('check') + esc(r) + '</li>'; }).join('') + '</ul>') : '') +
      card('Details', facts.length ? '<div class="ci-facts">' + facts.map(function (f) { return '<div class="ci-fact">' + ic(f[0]) + '<span>' + f[1] + '</span><b>' + esc(f[2]) + '</b></div>'; }).join('') + '</div>' : '') +
      prompts.map(function (pr) { return card('', '<p class="ci-prompt-q">' + esc(pr.question || '') + '</p><p class="ci-prompt-a">' + esc(pr.answer) + '</p>'); }).join('') +
      card('Interests', tags.length ? '<div class="ci-tags">' + tags.map(function (t) { return '<span class="chip ' + (sharedSet.has(t) ? 'is-selected' : 'chip-static') + '">' + esc(typeof tagLabel === 'function' ? tagLabel(t) : t) + '</span>'; }).join('') + '</div>' : '') +
      '<section class="ci-card ci-list">' +
      row('wallpaper', 'image', 'Chat wallpaper', hasWall ? 'Your photo' : 'Choose a photo for this chat', hasWall ? '<span class="ci-row-link" data-ci="wallreset">Reset</span>' : ic('chevron-right', 'ci-chev')) +
      row('starters', 'lightbulb', 'Conversation starters', '', ic('chevron-right', 'ci-chev')) +
      row('safety', 'shield-check', 'Share my date', 'Tell a friend where you’re going', ic('chevron-right', 'ci-chev')) +
      '</section>' +
      '<section class="ci-card ci-list">' +
      row('block', 'ban', 'Block ' + esc(name), '', '', true) +
      row('report', 'flag', 'Report ' + esc(name), '', '', true) +
      row('unmatch', 'user-x', 'Unmatch', '', '', true) +
      '</section>' +
      '</div>';

    host.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('open'); });
    var scroll = el.querySelector('.ci-scroll');
    scroll.addEventListener('scroll', function () { el.classList.toggle('is-scrolled', scroll.scrollTop > 150); }, { passive: true });

    el.addEventListener('click', function (e) {
      var ph = e.target.closest('[data-ci-photo]');
      if (ph) { openPhotoViewer(photos, parseInt(ph.dataset.ciPhoto, 10) || 0, name); return; }
      var md = e.target.closest('[data-ci-media]');
      if (md) { if (typeof openImageLightbox === 'function') openImageLightbox(md.dataset.src, md.dataset.ciMedia, md.dataset.video === 'true'); return; }
      var b = e.target.closest('[data-ci]');
      if (!b) return;
      var act = b.dataset.ci;
      if (act === 'close') return closeContactInfo();
      if (act === 'photo') return openPhotoViewer(photos, 0, name);
      if (act === 'voice' || act === 'video') { closeContactInfo(); if (act === 'voice' && typeof startVoiceCall === 'function') startVoiceCall(); if (act === 'video' && typeof startVideoCall === 'function') startVideoCall(); return; }
      if (act === 'search') { closeContactInfo(); if (typeof openChatSearch === 'function') openChatSearch(); return; }
      if (act === 'oldermedia') {
        if (b.disabled) return;
        b.disabled = true; b.setAttribute('aria-busy', 'true');
        loadChatPart(id, 'whole').then(function (ok) {
          if (!el.isConnected) return;
          if (!ok || hasOlderMessages(id)) { b.disabled = false; b.removeAttribute('aria-busy'); if (typeof showToast === 'function') showToast('Couldn’t load the older ones. Check your network and try again.', 'info'); return; }
          openContactInfo(id);
        });
        return;
      }
      if (act === 'mute') {
        if (typeof toggleMuteConversation === 'function') toggleMuteConversation(id);
        var on = typeof mutedChatIds !== 'undefined' && mutedChatIds.has(id);
        b.setAttribute('aria-pressed', String(on));
        b.innerHTML = ic(on ? 'bell-off' : 'bell') + '<span>' + (on ? 'Muted' : 'Mute') + '</span>';
        if (typeof showToast === 'function') showToast(on ? 'Notifications muted for this chat' : 'Notifications on for this chat', 'success');
        return;
      }
      if (act === 'wallreset') { e.stopPropagation(); try { localStorage.removeItem('hmbs_chat_bg_' + id); } catch (_) {} if (typeof applyChatCustomBackground === 'function') applyChatCustomBackground(id); openContactInfo(id); return; }
      if (act === 'wallpaper') return pickWallpaper(id);
      if (act === 'starters') { closeContactInfo(); if (typeof toggleChatAiAssistant === 'function') toggleChatAiAssistant(); return; }
      if (act === 'safety') { closeContactInfo(); if (typeof openShareMyDate === 'function') openShareMyDate(); return; }
      if (act === 'block') {
        var doBlock = function () { closeContactInfo(); if (typeof blockUser === 'function') blockUser(id, name); };
        if (typeof confirmDialog === 'function') {
          confirmDialog({ title: 'Block ' + name + '?', message: 'They won’t be able to message or call you.', confirmLabel: 'Hold to block', danger: true, hold: true })
            .then(function (ok) { if (ok) doBlock(); });
        } else if (window.confirm('Block ' + name + '? They won’t be able to message or call you.')) doBlock();
        return;
      }
      if (act === 'report') { closeContactInfo(); if (typeof reportUser === 'function') reportUser(); return; }
      if (act === 'unmatch') { closeContactInfo(); if (typeof openGentleUnmatchModal === 'function') openGentleUnmatchModal(id); }
    });
    if (typeof dialogOpened === 'function') dialogOpened(el, { close: closeContactInfo, focus: '.ci-avatar' });
  }

  function pickWallpaper(id) {
    var input = document.createElement('input');
    input.type = 'file'; input.accept = 'image/*';
    input.onchange = function () {
      var f = input.files && input.files[0];
      if (!f) return;
      var done = function (dataUrl) {
        if (!dataUrl) { if (typeof showToast === 'function') showToast('That photo could not be used', 'error'); return; }
        try { localStorage.setItem('hmbs_chat_bg_' + id, dataUrl); } catch (_) { if (typeof showToast === 'function') showToast('Not enough space on this phone for that photo', 'error'); return; }
        if (typeof applyChatCustomBackground === 'function') applyChatCustomBackground(id);
        if (typeof showToast === 'function') showToast(document.documentElement.hasAttribute('data-scene') ? 'Wallpaper saved. It shows when you use a free theme.' : 'Wallpaper set for this chat', 'success');
        openContactInfo(id);
      };
      if (typeof compressImageForChat === 'function') compressImageForChat(f, 1280, 0.8).then(done, function () { done(''); });
      else { var r = new FileReader(); r.onload = function () { done(String(r.result || '')); }; r.readAsDataURL(f); }
    };
    input.click();
  }

  function closeContactInfo() {
    var el = document.getElementById('contactInfoPage');
    if (!el) return;
    if (typeof dialogClosed === 'function') dialogClosed(el);
    el.remove();
  }
  window.openContactInfo = openContactInfo;
  window.closeContactInfo = closeContactInfo;

  /* ---------- Quick photo card from the Messages list ---------- */
  function openQuickPhoto(id) {
    var p = findProfile(id);
    if (!p) return;
    closeQuickPhoto();
    var photos = photosOf(p);
    var el = document.createElement('div');
    el.className = 'qp-wrap';
    el.id = 'quickPhoto';
    el.innerHTML =
      '<div class="qp" role="dialog" aria-modal="true" aria-label="' + esc(p.name || 'Profile') + '">' +
      '<button type="button" class="qp-photo" data-qp="photos" aria-label="Open photo">' +
      (photos.length ? '<img src="' + esc(media(photos[0], 'card')) + '" alt="">' : '<span class="qp-empty">' + ic('user') + '</span>') +
      '<span class="qp-name">' + esc(p.name || '') + '</span></button>' +
      '<div class="qp-acts">' +
      '<button type="button" data-qp="chat" aria-label="Message">' + ic('message-circle') + '</button>' +
      '<button type="button" data-qp="voice" aria-label="Voice call">' + ic('phone') + '</button>' +
      '<button type="button" data-qp="video" aria-label="Video call">' + ic('video') + '</button>' +
      '<button type="button" data-qp="info" aria-label="Contact info">' + ic('info') + '</button>' +
      '</div></div>';
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-qp]');
      if (!b) { if (e.target === el) closeQuickPhoto(); return; }
      var act = b.dataset.qp;
      closeQuickPhoto();
      if (act === 'photos') return openPhotoViewer(photos, 0, p.name || '');
      if (typeof openChat === 'function') openChat(id);
      setTimeout(function () {
        if (act === 'voice' && typeof startVoiceCall === 'function') startVoiceCall();
        if (act === 'video' && typeof startVideoCall === 'function') startVideoCall();
        if (act === 'info') openContactInfo(id);
      }, 60);
    });
    document.body.appendChild(el);
    requestAnimationFrame(function () { el.classList.add('open'); });
    if (typeof dialogOpened === 'function') dialogOpened(el, { close: closeQuickPhoto, focus: '.qp-photo' });
  }
  function closeQuickPhoto() {
    var el = document.getElementById('quickPhoto');
    if (!el) return;
    if (typeof dialogClosed === 'function') dialogClosed(el);
    el.remove();
  }
  window.openQuickPhoto = openQuickPhoto;

  // Messages list: a tap on someone's photo opens the quick card instead of the chat.
  document.addEventListener('click', function (e) {
    var av = e.target && e.target.closest && e.target.closest('.convo-item .convo-avatar-wrap');
    if (!av) return;
    var item = av.closest('.convo-item');
    var id = item && item.dataset.partnerId;
    if (!id || (item.style.transform && /translateX\(-/.test(item.style.transform))) return;
    if (!findProfile(id) || item.classList.contains('convo-official')) return;
    e.preventDefault(); e.stopPropagation();
    openQuickPhoto(id);
  }, true);
})();
