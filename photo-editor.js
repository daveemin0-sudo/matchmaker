/* ==========================================================================
   Photo editor (before sending a photo in chat), like WhatsApp's:
   crop (free / square / 4:5 / 16:9), rotate, draw, text, emoji stickers, undo.
   Everything is kept as data over the original photo, so nothing is lost until
   "Done", which renders one new JPEG.

   PhotoEditor.open(file, { mode, onDone(file), onCancel() })
   ========================================================================== */
(function () {
  'use strict';

  const COLORS = ['#FFFFFF', '#111111', '#E5304F', '#FF8A00', '#FFD60A', '#2BC46D', '#1E90FF', '#A44DFF'];
  const EMOJIS = ['😂','😍','🥰','😘','😎','🔥','❤️','💕','💯','✨','🙌','👏','😭','🥺','😅','🤣','😏','😜','🤭','😇','🤩','😴','🤤','🙈','💋','🌹','🎉','🎂','🍕','☕','🍷','🏖️','🌅','⚽','🎵','📍','👀','💪','🙏','👍','✌️','🤞','💀','🤡','👑','💎','🌟','🦋'];
  const ASPECTS = [{ k: 'free', label: 'Free', r: 0 }, { k: 'sq', label: 'Square', r: 1 }, { k: '45', label: '4:5', r: 4 / 5 }, { k: '169', label: '16:9', r: 16 / 9 }];
  const MAX_OUT = 2560;
  const CROP_ICON = '<svg class="i" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 2v14a2 2 0 0 0 2 2h14"/><path d="M18 22V8a2 2 0 0 0-2-2H2"/></svg>';
  const ico = id => `<svg class="i" aria-hidden="true"><use href="#${id}"/></svg>`;
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  let S = null; // the open session

  function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }

  // ---------- geometry ----------
  function rotDims() { const { img, rot } = S; return rot % 180 === 0 ? { w: img.naturalWidth, h: img.naturalHeight } : { w: img.naturalHeight, h: img.naturalWidth }; }
  function viewRect() { return S.mode === 'crop' ? { x: 0, y: 0, ...rotDims() } : S.crop; }
  // fit the shown region into the canvas (CSS px)
  function fit() {
    const v = viewRect(), pad = S.mode === 'crop' ? 28 : 8;
    const cw = S.cssW - pad * 2, ch = S.cssH - pad * 2;
    const s = Math.min(cw / v.w, ch / v.h);
    return { s, ox: (S.cssW - v.w * s) / 2 - v.x * s, oy: (S.cssH - v.h * s) / 2 - v.y * s };
  }
  const toImg = (px, py, f) => ({ x: (px - f.ox) / f.s, y: (py - f.oy) / f.s });
  const toScr = (x, y, f) => ({ x: x * f.s + f.ox, y: y * f.s + f.oy });

  // ---------- drawing ----------
  function drawImageRotated(ctx) {
    const { img, rot } = S, { w, h } = rotDims();
    ctx.save();
    if (rot === 90) { ctx.translate(w, 0); ctx.rotate(Math.PI / 2); }
    else if (rot === 180) { ctx.translate(w, h); ctx.rotate(Math.PI); }
    else if (rot === 270) { ctx.translate(0, h); ctx.rotate(-Math.PI / 2); }
    ctx.drawImage(img, 0, 0);
    ctx.restore();
  }
  function drawStroke(ctx, st) {
    if (!st.pts.length) return;
    ctx.save();
    ctx.strokeStyle = st.color; ctx.lineWidth = st.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(st.pts[0].x, st.pts[0].y);
    if (st.pts.length === 1) ctx.lineTo(st.pts[0].x + 0.01, st.pts[0].y);
    for (let i = 1; i < st.pts.length - 1; i++) {
      const a = st.pts[i], b = st.pts[i + 1];
      ctx.quadraticCurveTo(a.x, a.y, (a.x + b.x) / 2, (a.y + b.y) / 2);
    }
    if (st.pts.length > 1) { const l = st.pts[st.pts.length - 1]; ctx.lineTo(l.x, l.y); }
    ctx.stroke(); ctx.restore();
  }
  function itemBox(ctx, it) {
    ctx.save(); ctx.font = itemFont(it);
    const lines = String(it.text).split('\n');
    const lh = it.size * 1.2;
    const w = Math.max(...lines.map(l => ctx.measureText(l).width));
    ctx.restore();
    const padX = it.emoji ? 0 : it.size * 0.35, padY = it.emoji ? 0 : it.size * 0.18;
    return { w: w + padX * 2, h: lines.length * lh + padY * 2, lines, lh, padX, padY };
  }
  function itemFont(it) { return `${it.emoji ? 400 : 800} ${it.size}px ${it.emoji ? '"Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif' : '"Bricolage Grotesque","Plus Jakarta Sans",system-ui,sans-serif'}`; }
  function drawItem(ctx, it) {
    const b = itemBox(ctx, it);
    ctx.save();
    ctx.translate(it.x, it.y); ctx.rotate(it.angle || 0);
    if (!it.emoji && it.bg) {
      ctx.fillStyle = it.color; roundRect(ctx, -b.w / 2, -b.h / 2, b.w, b.h, it.size * 0.3); ctx.fill();
    }
    ctx.font = itemFont(it); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = it.emoji ? '#000' : (it.bg ? (isLight(it.color) ? '#111' : '#fff') : it.color);
    if (!it.emoji && !it.bg) { ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = it.size * 0.12; }
    b.lines.forEach((l, i) => ctx.fillText(l, 0, -b.h / 2 + b.padY + b.lh * (i + 0.5)));
    ctx.restore();
    return b;
  }
  function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
  function isLight(hex) { const n = parseInt(hex.slice(1), 16); return ((n >> 16) * 299 + ((n >> 8) & 255) * 587 + (n & 255) * 114) / 1000 > 150; }

  function render() {
    if (!S) return;
    const { ctx, dpr } = S, f = fit();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, S.canvas.width, S.canvas.height);
    ctx.setTransform(dpr * f.s, 0, 0, dpr * f.s, dpr * f.ox, dpr * f.oy);
    const v = viewRect();
    ctx.save();
    if (S.mode !== 'crop') { ctx.beginPath(); ctx.rect(v.x, v.y, v.w, v.h); ctx.clip(); }
    drawImageRotated(ctx);
    S.strokes.forEach(st => drawStroke(ctx, st));
    if (S.live) drawStroke(ctx, S.live);
    S.items.forEach(it => drawItem(ctx, it));
    ctx.restore();
    if (S.mode === 'crop') drawCropUi(f);
    S.wrap.querySelector('.pe-undo').disabled = !S.history.length;
  }
  function drawCropUi(f) {
    const { ctx, dpr, crop } = S;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const a = toScr(crop.x, crop.y, f), b = toScr(crop.x + crop.w, crop.y + crop.h, f);
    ctx.save();
    ctx.fillStyle = 'rgba(0,0,0,.6)';
    ctx.beginPath(); ctx.rect(0, 0, S.cssW, S.cssH); ctx.rect(a.x, a.y, b.x - a.x, b.y - a.y); ctx.fill('evenodd');
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 1.5; ctx.strokeRect(a.x, a.y, b.x - a.x, b.y - a.y);
    ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 1;
    for (let i = 1; i < 3; i++) {
      const x = a.x + (b.x - a.x) * i / 3, y = a.y + (b.y - a.y) * i / 3;
      ctx.beginPath(); ctx.moveTo(x, a.y); ctx.lineTo(x, b.y); ctx.moveTo(a.x, y); ctx.lineTo(b.x, y); ctx.stroke();
    }
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineCap = 'round';
    const L = 18;
    [[a.x, a.y, 1, 1], [b.x, a.y, -1, 1], [a.x, b.y, 1, -1], [b.x, b.y, -1, -1]].forEach(([x, y, dx, dy]) => {
      ctx.beginPath(); ctx.moveTo(x, y + dy * L); ctx.lineTo(x, y); ctx.lineTo(x + dx * L, y); ctx.stroke();
    });
    ctx.restore();
  }

  // ---------- history ----------
  const snap = () => JSON.stringify({ rot: S.rot, crop: S.crop, strokes: S.strokes, items: S.items, aspect: S.aspect });
  function pushHistory() { S.history.push(snap()); if (S.history.length > 60) S.history.shift(); }
  function undo() {
    const prev = S.history.pop(); if (!prev) return;
    const o = JSON.parse(prev); Object.assign(S, o); S.sel = null; render(); syncBars();
  }

  // ---------- crop helpers ----------
  function setAspect(k) {
    pushHistory();
    S.aspect = k;
    const r = (ASPECTS.find(a => a.k === k) || ASPECTS[0]).r;
    if (r) {
      const c = S.crop, cx = c.x + c.w / 2, cy = c.y + c.h / 2, { w: W, h: H } = rotDims();
      let w = c.w, h = w / r;
      if (h > c.h) { h = c.h; w = h * r; }
      w = Math.min(w, W); h = Math.min(h, H);
      S.crop = clampCrop({ x: cx - w / 2, y: cy - h / 2, w, h });
    }
    render(); syncBars();
  }
  function clampCrop(c) {
    const { w: W, h: H } = rotDims();
    c.w = Math.min(c.w, W); c.h = Math.min(c.h, H);
    c.x = Math.max(0, Math.min(c.x, W - c.w)); c.y = Math.max(0, Math.min(c.y, H - c.h));
    return c;
  }
  function rotate() {
    pushHistory();
    const { h: H } = rotDims(); // old rotated height becomes new width
    const r = p => ({ x: H - p.y, y: p.x });
    S.strokes = S.strokes.map(st => ({ ...st, pts: st.pts.map(r) }));
    S.items = S.items.map(it => ({ ...it, ...r(it) }));
    const c = S.crop; const nc = r({ x: c.x, y: c.y + c.h });
    S.crop = { x: nc.x, y: nc.y, w: c.h, h: c.w };
    S.rot = (S.rot + 90) % 360;
    S.crop = clampCrop(S.crop);
    if (S.aspect !== 'free' && S.aspect !== 'sq') S.aspect = 'free';
    render(); syncBars();
  }
  function resetAll() {
    pushHistory();
    S.rot = 0; S.strokes = []; S.items = []; S.aspect = 'free';
    const { w, h } = rotDims(); S.crop = { x: 0, y: 0, w, h };
    render(); syncBars();
  }

  // ---------- pointer handling ----------
  function pos(e) { const r = S.canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; }
  function hitItem(p, f) {
    for (let i = S.items.length - 1; i >= 0; i--) {
      const it = S.items[i], b = itemBox(S.ctx, it);
      const c = toScr(it.x, it.y, f);
      const dx = p.x - c.x, dy = p.y - c.y, a = -(it.angle || 0);
      const lx = dx * Math.cos(a) - dy * Math.sin(a), ly = dx * Math.sin(a) + dy * Math.cos(a);
      if (Math.abs(lx) <= (b.w * f.s) / 2 + 12 && Math.abs(ly) <= (b.h * f.s) / 2 + 12) return it;
    }
    return null;
  }
  function cropHandle(p, f) {
    const c = S.crop, a = toScr(c.x, c.y, f), b = toScr(c.x + c.w, c.y + c.h, f), T = 26;
    const nl = Math.abs(p.x - a.x) < T, nr = Math.abs(p.x - b.x) < T, nt = Math.abs(p.y - a.y) < T, nb = Math.abs(p.y - b.y) < T;
    const inX = p.x > a.x - T && p.x < b.x + T, inY = p.y > a.y - T && p.y < b.y + T;
    let h = '';
    if (nt && inX) h += 'n'; else if (nb && inX) h += 's';
    if (nl && inY) h += 'w'; else if (nr && inY) h += 'e';
    if (h) return h;
    if (p.x > a.x && p.x < b.x && p.y > a.y && p.y < b.y) return 'move';
    return null;
  }

  function onDown(e) {
    if (!S) return;
    S.canvas.setPointerCapture(e.pointerId);
    S.pointers.set(e.pointerId, pos(e));
    const p = pos(e), f = fit();
    if (S.pointers.size === 2 && S.drag && S.drag.kind === 'item') {
      const [p1, p2] = [...S.pointers.values()];
      S.drag.pinch = { d: Math.hypot(p2.x - p1.x, p2.y - p1.y), a: Math.atan2(p2.y - p1.y, p2.x - p1.x), size: S.drag.it.size, angle: S.drag.it.angle || 0 };
      return;
    }
    if (S.pointers.size > 1) return;
    if (S.mode === 'crop') {
      const h = cropHandle(p, f);
      if (h) { pushHistory(); S.drag = { kind: 'crop', h, start: toImg(p.x, p.y, f), c0: { ...S.crop } }; }
      return;
    }
    const it = hitItem(p, f);
    if (it) {
      pushHistory();
      S.items.splice(S.items.indexOf(it), 1); S.items.push(it); // bring to front
      S.drag = { kind: 'item', it, start: p, x0: it.x, y0: it.y, moved: false, t: Date.now() };
      S.sel = it; showTrash(true); return;
    }
    if (S.mode === 'draw') {
      pushHistory();
      const q = toImg(p.x, p.y, f);
      S.live = { color: S.color, w: S.brush / f.s, pts: [q] };
      S.drag = { kind: 'draw' }; render();
    }
  }
  function onMove(e) {
    if (!S || !S.pointers.has(e.pointerId)) return;
    S.pointers.set(e.pointerId, pos(e));
    const d = S.drag; if (!d) return;
    const p = pos(e), f = fit();
    if (d.kind === 'draw' && S.live) { S.live.pts.push(toImg(p.x, p.y, f)); render(); return; }
    if (d.kind === 'item') {
      if (d.pinch && S.pointers.size >= 2) {
        const [p1, p2] = [...S.pointers.values()];
        const dist = Math.hypot(p2.x - p1.x, p2.y - p1.y), ang = Math.atan2(p2.y - p1.y, p2.x - p1.x);
        d.it.size = Math.max(10 / f.s, Math.min(d.pinch.size * dist / d.pinch.d, 4000));
        d.it.angle = d.pinch.angle + (ang - d.pinch.a);
        render(); return;
      }
      d.moved = d.moved || Math.hypot(p.x - d.start.x, p.y - d.start.y) > 4;
      d.it.x = d.x0 + (p.x - d.start.x) / f.s; d.it.y = d.y0 + (p.y - d.start.y) / f.s;
      S.trash.classList.toggle('is-hot', overTrash(e));
      render(); return;
    }
    if (d.kind === 'crop') {
      const q = toImg(p.x, p.y, f), dx = q.x - d.start.x, dy = q.y - d.start.y, c0 = d.c0;
      const { w: W, h: H } = rotDims(), min = Math.max(40, Math.min(W, H) * 0.06);
      let { x, y, w, h } = c0;
      if (d.h === 'move') { x = c0.x + dx; y = c0.y + dy; }
      else {
        if (d.h.includes('w')) { x = Math.min(c0.x + dx, c0.x + c0.w - min); x = Math.max(0, x); w = c0.x + c0.w - x; }
        if (d.h.includes('e')) { w = Math.max(min, Math.min(c0.w + dx, W - c0.x)); }
        if (d.h.includes('n')) { y = Math.min(c0.y + dy, c0.y + c0.h - min); y = Math.max(0, y); h = c0.y + c0.h - y; }
        if (d.h.includes('s')) { h = Math.max(min, Math.min(c0.h + dy, H - c0.y)); }
        const r = (ASPECTS.find(a => a.k === S.aspect) || ASPECTS[0]).r;
        if (r) {
          if (d.h === 'n' || d.h === 's') { const nw = h * r; x = c0.x + (c0.w - nw) / 2; w = nw; }
          else { const nh = w / r; if (d.h.includes('n')) y = c0.y + c0.h - nh; h = nh; }
          if (x < 0 || y < 0 || x + w > W || y + h > H) return; // keep the ratio inside the photo
        }
      }
      S.crop = clampCrop({ x, y, w, h });
      render();
    }
  }
  function onUp(e) {
    if (!S) return;
    S.pointers.delete(e.pointerId);
    const d = S.drag;
    if (d && d.kind === 'item' && d.pinch && S.pointers.size) { d.pinch = null; return; }
    if (d && d.kind === 'draw' && S.live) { if (S.live.pts.length) S.strokes.push(S.live); S.live = null; }
    if (d && d.kind === 'item') {
      if (overTrash(e)) { S.items.splice(S.items.indexOf(d.it), 1); S.sel = null; }
      else if (!d.moved && !d.pinch && !d.it.emoji && Date.now() - d.t < 350) { S.history.pop(); editText(d.it); }
      showTrash(false);
    }
    S.drag = null; render(); syncBars();
  }
  function overTrash(e) {
    if (!S.trash) return false;
    const r = S.trash.getBoundingClientRect();
    return e.clientX > r.left - 20 && e.clientX < r.right + 20 && e.clientY > r.top - 20 && e.clientY < r.bottom + 20;
  }
  function showTrash(on) { S.trash.hidden = !on; S.trash.classList.remove('is-hot'); }

  // ---------- text ----------
  function editText(existing) {
    const layer = el('div', 'pe-text-layer');
    const startColor = existing ? existing.color : S.textColor;
    let bg = existing ? Boolean(existing.bg) : false, color = startColor;
    layer.innerHTML = `
      <div class="pe-text-top"><button type="button" class="pe-btn pe-text-bg" aria-pressed="${bg}" aria-label="Text background">${ico('i-type')}</button><button type="button" class="pe-done-pill">Done</button></div>
      <textarea class="pe-text-input" rows="1" maxlength="160" placeholder="Type something" aria-label="Text on photo"></textarea>
      <div class="pe-colors pe-text-colors" role="group" aria-label="Text colour"></div>`;
    S.wrap.appendChild(layer);
    const ta = layer.querySelector('textarea');
    ta.value = existing ? existing.text : '';
    const paint = () => {
      ta.style.color = bg ? (isLight(color) ? '#111' : '#fff') : color;
      ta.style.background = bg ? color : 'transparent';
      layer.querySelector('.pe-text-bg').setAttribute('aria-pressed', String(bg));
      layer.querySelectorAll('.pe-swatch').forEach(b => b.classList.toggle('is-on', b.dataset.c === color));
    };
    const sw = layer.querySelector('.pe-text-colors');
    COLORS.forEach(c => { const b = el('button', 'pe-swatch'); b.type = 'button'; b.dataset.c = c; b.style.background = c; b.setAttribute('aria-label', 'Colour ' + c); b.onclick = () => { color = c; paint(); ta.focus(); }; sw.appendChild(b); });
    layer.querySelector('.pe-text-bg').onclick = () => { bg = !bg; paint(); ta.focus(); };
    const autoSize = () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 260) + 'px'; };
    ta.addEventListener('input', autoSize);
    const finish = () => {
      const text = ta.value.replace(/\s+$/g, '');
      layer.remove();
      pushHistory();
      if (existing) {
        if (!text) S.items.splice(S.items.indexOf(existing), 1);
        else Object.assign(existing, { text, color, bg });
      } else if (text) {
        const v = S.crop;
        S.items.push({ text, color, bg, emoji: false, size: Math.max(18, v.w * 0.075), x: v.x + v.w / 2, y: v.y + v.h / 2, angle: 0 });
      } else S.history.pop();
      S.textColor = color;
      render(); syncBars();
    };
    layer.querySelector('.pe-done-pill').onclick = finish;
    ta.addEventListener('keydown', e => { if (e.key === 'Escape') { e.preventDefault(); finish(); } });
    paint(); setTimeout(() => { ta.focus(); autoSize(); }, 30);
  }

  // ---------- emoji ----------
  function openEmojis() {
    const sheet = el('div', 'pe-emoji-sheet');
    sheet.innerHTML = `<div class="pe-emoji-head"><span>Add a sticker</span><button type="button" class="pe-btn" aria-label="Close">${ico('i-x')}</button></div><div class="pe-emoji-grid"></div>`;
    const grid = sheet.querySelector('.pe-emoji-grid');
    EMOJIS.forEach(em => {
      const b = el('button', 'pe-emoji'); b.type = 'button'; b.textContent = em; b.setAttribute('aria-label', 'Add ' + em);
      b.onclick = () => {
        pushHistory();
        const v = S.crop;
        S.items.push({ text: em, emoji: true, color: '#000', size: Math.max(40, v.w * 0.22), x: v.x + v.w / 2, y: v.y + v.h / 2, angle: 0 });
        sheet.remove(); render(); syncBars();
      };
      grid.appendChild(b);
    });
    sheet.querySelector('.pe-emoji-head .pe-btn').onclick = () => sheet.remove();
    S.wrap.appendChild(sheet);
  }

  // ---------- UI ----------
  function setMode(m) {
    S.mode = m; S.sel = null;
    S.wrap.dataset.mode = m;
    resize(); syncBars();
    if (m === 'text') { S.mode = 'move'; S.wrap.dataset.mode = 'move'; editText(null); }
    if (m === 'emoji') { S.mode = 'move'; S.wrap.dataset.mode = 'move'; openEmojis(); }
    render();
  }
  function syncBars() {
    const w = S.wrap;
    w.querySelectorAll('[data-tool]').forEach(b => b.classList.toggle('is-on', b.dataset.tool === S.mode));
    const ctx = w.querySelector('.pe-context');
    if (S.mode === 'crop') {
      ctx.innerHTML = `<div class="pe-chips">${ASPECTS.map(a => `<button type="button" class="pe-chip ${S.aspect === a.k ? 'is-on' : ''}" data-aspect="${a.k}">${a.label}</button>`).join('')}</div>
        <div class="pe-crop-actions"><button type="button" class="pe-btn" data-act="rotate" aria-label="Rotate">${ico('i-rotate-cw')}</button><button type="button" class="pe-chip" data-act="reset">Reset</button><button type="button" class="pe-done-pill" data-act="cropdone">Done</button></div>`;
      ctx.querySelectorAll('[data-aspect]').forEach(b => b.onclick = () => setAspect(b.dataset.aspect));
      ctx.querySelector('[data-act="rotate"]').onclick = rotate;
      ctx.querySelector('[data-act="reset"]').onclick = resetAll;
      ctx.querySelector('[data-act="cropdone"]').onclick = () => setMode('move');
    } else if (S.mode === 'draw') {
      ctx.innerHTML = `<div class="pe-colors">${COLORS.map(c => `<button type="button" class="pe-swatch ${S.color === c ? 'is-on' : ''}" data-c="${c}" style="background:${c}" aria-label="Colour ${c}"></button>`).join('')}</div>
        <div class="pe-sizes">${[4, 8, 14].map(s => `<button type="button" class="pe-size ${S.brush === s ? 'is-on' : ''}" data-s="${s}" aria-label="Brush ${s}"><span style="width:${s + 4}px;height:${s + 4}px"></span></button>`).join('')}<button type="button" class="pe-done-pill" data-act="drawdone">Done</button></div>`;
      ctx.querySelectorAll('[data-c]').forEach(b => b.onclick = () => { S.color = b.dataset.c; syncBars(); });
      ctx.querySelectorAll('[data-s]').forEach(b => b.onclick = () => { S.brush = Number(b.dataset.s); syncBars(); });
      ctx.querySelector('[data-act="drawdone"]').onclick = () => setMode('move');
    } else {
      ctx.innerHTML = S.items.length ? '<p class="pe-hint">Drag to move. Pinch (or scroll on a computer) to resize. Tap text to edit it. Drag to the bin to remove.</p>' : '';
    }
  }
  function resize() {
    if (!S) return;
    const r = S.stage.getBoundingClientRect();
    S.cssW = Math.max(1, r.width); S.cssH = Math.max(1, r.height);
    S.dpr = Math.min(window.devicePixelRatio || 1, 3);
    S.canvas.width = Math.round(S.cssW * S.dpr); S.canvas.height = Math.round(S.cssH * S.dpr);
    S.canvas.style.width = S.cssW + 'px'; S.canvas.style.height = S.cssH + 'px';
    render();
  }

  function exportFile() {
    return new Promise((resolve, reject) => {
      const c = S.crop, k = Math.min(1, MAX_OUT / Math.max(c.w, c.h));
      const cv = document.createElement('canvas');
      cv.width = Math.max(1, Math.round(c.w * k)); cv.height = Math.max(1, Math.round(c.h * k));
      const x = cv.getContext('2d');
      x.fillStyle = '#000'; x.fillRect(0, 0, cv.width, cv.height);
      x.setTransform(k, 0, 0, k, -c.x * k, -c.y * k);
      drawImageRotated(x);
      S.strokes.forEach(st => drawStroke(x, st));
      S.items.forEach(it => drawItem(x, it));
      cv.toBlob(b => {
        if (!b) return reject(new Error('export failed'));
        const base = (S.file.name || 'photo').replace(/\.[^.]+$/, '');
        resolve(new File([b], base + '-edited.jpg', { type: 'image/jpeg', lastModified: Date.now() }));
      }, 'image/jpeg', 0.9);
    });
  }
  const isEdited = () => S.rot !== 0 || S.strokes.length || S.items.length || (() => { const { w, h } = rotDims(), c = S.crop; return c.x > 0.5 || c.y > 0.5 || Math.abs(c.w - w) > 0.5 || Math.abs(c.h - h) > 0.5; })();

  function close() {
    if (!S) return;
    window.removeEventListener('resize', S.onResize);
    document.removeEventListener('keydown', S.onKey);
    S.wrap.remove(); URL.revokeObjectURL(S.url); S = null;
  }

  function open(file, opts = {}) {
    if (S) close();
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      const wrap = el('div', 'pe-overlay');
      wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-label', 'Edit photo');
      wrap.innerHTML = `
        <div class="pe-top">
          <button type="button" class="pe-btn" data-act="cancel" aria-label="Cancel editing">${ico('i-x')}</button>
          <div class="pe-tools">
            <button type="button" class="pe-btn pe-undo" data-act="undo" aria-label="Undo" disabled>${ico('i-undo-2')}</button>
            <button type="button" class="pe-btn" data-tool="crop" aria-label="Crop and rotate">${CROP_ICON}</button>
            <button type="button" class="pe-btn" data-tool="emoji" aria-label="Add a sticker">${ico('i-smile')}</button>
            <button type="button" class="pe-btn pe-aa" data-tool="text" aria-label="Add text">Aa</button>
            <button type="button" class="pe-btn" data-tool="draw" aria-label="Draw">${ico('i-pencil')}</button>
          </div>
        </div>
        <div class="pe-stage"><canvas class="pe-canvas"></canvas></div>
        <button type="button" class="pe-trash" hidden aria-label="Drop here to remove">${ico('i-trash-2')}</button>
        <div class="pe-bottom">
          <div class="pe-context"></div>
          <button type="button" class="pe-save" data-act="save" aria-label="Use this photo">${ico('i-check')}</button>
        </div>`;
      document.body.appendChild(wrap);
      const canvas = wrap.querySelector('canvas');
      S = {
        file, url, img, wrap, canvas, ctx: canvas.getContext('2d'), stage: wrap.querySelector('.pe-stage'), trash: wrap.querySelector('.pe-trash'),
        rot: 0, crop: { x: 0, y: 0, w: img.naturalWidth, h: img.naturalHeight }, aspect: 'free',
        strokes: [], items: [], live: null, history: [], pointers: new Map(), drag: null, sel: null,
        mode: 'move', color: '#E5304F', textColor: '#FFFFFF', brush: 8, opts
      };
      wrap.querySelector('[data-act="cancel"]').onclick = () => { close(); opts.onCancel && opts.onCancel(); };
      wrap.querySelector('[data-act="undo"]').onclick = undo;
      wrap.querySelector('[data-act="save"]').onclick = async () => {
        if (!isEdited()) { close(); opts.onCancel && opts.onCancel(); return; }
        try { const out = await exportFile(); close(); opts.onDone && opts.onDone(out); }
        catch (_) { if (typeof showToast === 'function') showToast('Could not save the edit. Try again.', 'error'); }
      };
      wrap.querySelectorAll('[data-tool]').forEach(b => b.onclick = () => setMode(S.mode === b.dataset.tool ? 'move' : b.dataset.tool));
      canvas.addEventListener('pointerdown', onDown);
      canvas.addEventListener('pointermove', onMove);
      canvas.addEventListener('pointerup', onUp);
      canvas.addEventListener('pointercancel', onUp);
      // On a computer: scroll over a sticker or text to make it bigger or smaller.
      canvas.addEventListener('wheel', e => {
        if (!S || S.mode === 'crop') return;
        const it = hitItem(pos(e), fit()); if (!it) return;
        e.preventDefault();
        if (!S._wheelT || Date.now() - S._wheelT > 600) pushHistory();
        S._wheelT = Date.now();
        it.size = Math.max(8, Math.min(it.size * (e.deltaY < 0 ? 1.08 : 0.93), 4000));
        render();
      }, { passive: false });
      S.onResize = () => resize();
      S.onKey = e => {
        if (e.key === 'Escape' && !S.wrap.querySelector('.pe-text-layer, .pe-emoji-sheet')) { close(); opts.onCancel && opts.onCancel(); }
        if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); undo(); }
      };
      window.addEventListener('resize', S.onResize);
      document.addEventListener('keydown', S.onKey);
      requestAnimationFrame(() => { resize(); setMode(opts.mode || 'move'); });
    };
    img.onerror = () => { URL.revokeObjectURL(url); if (typeof showToast === 'function') showToast('This photo can’t be edited.', 'error'); };
    img.src = url;
  }

  /* ---------- Framing a profile photo ----------
     PhotoEditor.frame(file, { name, age }) -> a sharp 3:4 JPEG File, or null if they closed it.
     The frame is the shape of a Discover card with their name on it, so what they line up is
     what other people see. Drag to move; pinch, the slider or the wheel to zoom. */
  const FRAME_R = 3 / 4, FRAME_OUT_W = 1080;
  let F = null, turn = 0;
  // A JPEG that stopped part-way (a broken download or copy) opens with its last rows empty.
  function cutOff(img, file) {
    if (!/jpe?g/i.test(file.type || '')) return false;
    try {
      const c = document.createElement('canvas'); c.width = 8; c.height = 64;
      const x = c.getContext('2d'); x.drawImage(img, 0, 0, 8, 64);
      const row = x.getImageData(0, 62, 8, 1).data;
      return row[3] < 128 && row[31] < 128;
    } catch (_) { return false; }
  }
  function frame(file, who = {}) {
    if (F) F.end(null);
    const mine = ++turn; // only the newest photo opens; one still loading steps aside
    return new Promise((resolve) => {
      const url = URL.createObjectURL(file), img = new Image();
      const fail = () => { URL.revokeObjectURL(url); if (typeof showToast === 'function') showToast('We couldn’t open that photo. Try another one.', 'error'); resolve(null); };
      img.onerror = fail;
      img.onload = async () => {
        // A damaged file can still report its size: make sure it can really be drawn.
        try { await img.decode(); } catch (_) { return fail(); }
        if (cutOff(img, file)) return fail();
        if (mine !== turn) { URL.revokeObjectURL(url); resolve(null); return; }
        const W = img.naturalWidth, H = img.naturalHeight;
        if (!W || !H) return fail();
        const wrap = el('div', 'pf-overlay');
        wrap.setAttribute('role', 'dialog'); wrap.setAttribute('aria-modal', 'true'); wrap.setAttribute('aria-labelledby', 'pfTitle');
        wrap.innerHTML = `
          <div class="pf-head"><button type="button" class="pe-btn" data-act="cancel" aria-label="Cancel">${ico('i-x')}</button>
            <div><h2 id="pfTitle">Line up your photo</h2><p>Keep your face in the top half</p></div></div>
          <div class="pf-stage"><div class="pf-frame"><img alt="" draggable="false"><div class="pf-name">${esc(who.name || 'You')}${who.age ? `, ${esc(who.age)}` : ''}</div></div></div>
          <div class="pf-foot"><label class="pf-zoom"><span>Zoom</span><input type="range" class="range" min="100" max="400" value="100" aria-label="Zoom"></label>
            <button type="button" class="btn btn-primary btn-lg btn-block" data-act="use">Use this photo</button></div>`;
        document.body.appendChild(wrap);
        const box = wrap.querySelector('.pf-frame'), pic = box.querySelector('img'), slider = wrap.querySelector('input');
        pic.src = url;
        // cx, cy: the point of the photo in the middle of the frame, 0 to 1. z: 1 just fills it.
        // Starts a little above the middle of a tall photo, where faces usually are.
        const st = { z: 1, cx: 0.5, cy: W / H < FRAME_R ? 0.38 : 0.5 };
        const cover = () => Math.max(1 / W, 1 / (FRAME_R * H)); // frame widths per photo pixel
        const clamp = () => {
          st.z = Math.min(4, Math.max(1, st.z));
          const k = cover() * st.z, hw = 0.5 / (W * k), hh = 0.5 / FRAME_R / (H * k);
          st.cx = Math.min(1 - hw, Math.max(hw, st.cx)); st.cy = Math.min(1 - hh, Math.max(hh, st.cy));
        };
        const draw = () => {
          clamp();
          const bw = box.clientWidth, bh = box.clientHeight, k = cover() * st.z * bw;
          pic.style.width = `${W * k}px`; pic.style.height = `${H * k}px`;
          pic.style.transform = `translate(${bw / 2 - st.cx * W * k}px, ${bh / 2 - st.cy * H * k}px)`;
          slider.value = String(Math.round(st.z * 100));
          slider.style.setProperty('--val', `${(st.z - 1) / 3 * 100}%`);
        };
        const fingers = new Map(); let gap = 0;
        const spread = () => { const [a, b] = [...fingers.values()]; return Math.hypot(a.x - b.x, a.y - b.y); };
        box.addEventListener('pointerdown', e => { try { box.setPointerCapture(e.pointerId); } catch (_) {} fingers.set(e.pointerId, { x: e.clientX, y: e.clientY }); if (fingers.size === 2) gap = spread(); });
        box.addEventListener('pointermove', e => {
          const f = fingers.get(e.pointerId); if (!f) return;
          const k = cover() * st.z * box.clientWidth, n = fingers.size;
          st.cx -= (e.clientX - f.x) / n / (W * k); st.cy -= (e.clientY - f.y) / n / (H * k);
          f.x = e.clientX; f.y = e.clientY;
          if (n === 2) { const now = spread(); if (gap > 0) st.z *= now / gap; gap = now; }
          draw();
        });
        const lift = e => { fingers.delete(e.pointerId); };
        ['pointerup', 'pointercancel'].forEach(t => box.addEventListener(t, lift));
        box.addEventListener('wheel', e => { e.preventDefault(); st.z *= e.deltaY < 0 ? 1.06 : 0.94; draw(); }, { passive: false });
        slider.addEventListener('input', () => { st.z = Number(slider.value) / 100; draw(); });
        const onKey = e => { if (e.key === 'Escape') { e.stopPropagation(); end(null); } };
        let closed = false;
        const end = (out) => {
          if (closed) return;
          closed = true;
          if (F === me) F = null;
          window.removeEventListener('resize', draw); document.removeEventListener('keydown', onKey, true);
          wrap.remove(); URL.revokeObjectURL(url); resolve(out);
        };
        const me = F = { end };
        wrap.querySelector('[data-act="cancel"]').onclick = () => end(null);
        wrap.querySelector('[data-act="use"]').onclick = () => {
          clamp();
          const k = cover() * st.z, sw = 1 / k, sh = 1 / FRAME_R / k; // the framed part, in photo pixels
          const outW = Math.round(Math.max(480, Math.min(FRAME_OUT_W, sw))), c = document.createElement('canvas');
          c.width = outW; c.height = Math.round(outW / FRAME_R);
          const x = c.getContext('2d'); x.imageSmoothingQuality = 'high';
          x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
          x.drawImage(img, st.cx * W - sw / 2, st.cy * H - sh / 2, sw, sh, 0, 0, c.width, c.height);
          c.toBlob(b => { if (!b) { end(null); fail(); return; } end(new File([b], 'photo.jpg', { type: 'image/jpeg' })); }, 'image/jpeg', 0.86);
        };
        window.addEventListener('resize', draw); document.addEventListener('keydown', onKey, true);
        requestAnimationFrame(() => { draw(); wrap.querySelector('[data-act="use"]').focus({ preventScroll: true }); });
      };
      img.src = url;
    });
  }

  window.PhotoEditor = { open, close, frame, _state: () => S, _framing: () => F };
})();
