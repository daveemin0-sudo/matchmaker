/* Link previews: safe fetching (no private addresses), parsing, and the app side. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const lp = require('../webhook-server/link-preview');

test('private and internal addresses are refused', () => {
  for (const ip of ['127.0.0.1', '10.1.2.3', '172.20.0.1', '192.168.1.5', '169.254.169.254', '100.64.0.1', '0.0.0.0', '::1', 'fd00::1', 'fe80::1', '::ffff:127.0.0.1']) {
    assert.equal(lp.isPrivateAddress(ip), true, ip);
  }
  for (const ip of ['8.8.8.8', '104.16.1.1', '2606:4700::1111']) assert.equal(lp.isPrivateAddress(ip), false, ip);
  for (const u of ['http://localhost/', 'http://127.0.0.1/', 'http://169.254.169.254/latest/meta-data', 'https://user:pw@example.com/', 'ftp://example.com/', 'https://example.com:8443/', 'javascript:alert(1)', 'http://foo.internal/']) {
    assert.equal(lp.checkUrl(u), null, u);
  }
  assert.ok(lp.checkUrl('https://www.example.com/a?b=1#frag'));
  assert.equal(lp.checkUrl('https://www.example.com/a#frag').hash, '');
});

test('connections go through the checking DNS lookup', async () => {
  await new Promise(resolve => lp.safeLookup('localhost', {}, (err) => { assert.ok(err, 'localhost blocked at connect time'); resolve(); }));
});

test('reads Open Graph tags, falls back to <title>, only https pictures', () => {
  const html = `<html><head><title>Fallback</title>
    <meta property="og:title" content="Lekki Sunset &amp; Beach">
    <meta name="description" content="Best spots in Lagos">
    <meta property="og:image" content="/img/cover.jpg">
    <meta property="og:site_name" content="Visit Lagos"></head></html>`;
  const m = lp.parseMeta(html, 'https://visitlagos.ng/post');
  assert.equal(m.title, 'Lekki Sunset & Beach');
  assert.equal(m.description, 'Best spots in Lagos');
  assert.equal(m.image, 'https://visitlagos.ng/img/cover.jpg');
  assert.equal(m.site, 'Visit Lagos');
  assert.equal(lp.parseMeta('<title> Hi </title><meta property="og:image" content="http://x.com/a.jpg">', 'http://x.com').image, '');
  assert.equal(lp.parseMeta('<title> Hi </title>', 'http://x.com').title, 'Hi');
});

function fakeRes({ status = 200, type = 'text/html', body = '', location } = {}) {
  return {
    status, ok: status >= 200 && status < 300,
    headers: { get: k => ({ 'content-type': type, location }[k.toLowerCase()]) },
    body: (async function* () { yield Buffer.from(body); })(),
  };
}

test('follows redirects but re-checks each one; refuses non-HTML', async () => {
  lp._cache.clear();
  const seen = [];
  const fetchA = async (url) => { seen.push(url); return url.includes('/start') ? fakeRes({ status: 301, location: 'http://127.0.0.1/admin' }) : fakeRes(); };
  assert.deepEqual(await lp.getPreview('https://example.com/start', fetchA), { ok: false, reason: 'bad_redirect' });
  assert.deepEqual(seen, ['https://example.com/start']);
  const fetchB = async () => fakeRes({ type: 'application/pdf', body: '%PDF' });
  assert.equal((await lp.getPreview('https://example.com/file', fetchB)).ok, false);
  const fetchC = async (url) => url.endsWith('/go') ? fakeRes({ status: 302, location: '/page' }) : fakeRes({ body: '<meta property="og:title" content="Hello">' });
  const ok = await lp.getPreview('https://example.com/go', fetchC);
  assert.equal(ok.ok, true); assert.equal(ok.title, 'Hello'); assert.equal(ok.url, 'https://example.com/page');
});

test('app: links are tappable, previewed, and opened after a safety check', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  const server = fs.readFileSync(path.join(__dirname, '..', 'webhook-server', 'index.js'), 'utf8');
  assert.match(server, /app\.get\('\/links\/preview', requireAuth,/);
  assert.match(server, /rateLimit\('link-preview:' \+ req\.user\.uid/);
  assert.match(app, /<span class="msg-text">\$\{linkifyText\(msg\.text, isSent\)\}/);
  assert.match(app, /Never type a password or code, or pay, on a page someone sent you here\./);
  // linkify escapes everything and only turns the URL into a link
  const start = app.indexOf('var LINK_RE'); const end = app.indexOf('window.linkifyText');
  const ctx = {};
  new Function('ctx', `const escHtml = s => String(s).replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c])); ${app.slice(start, end)} ctx.l = linkifyText; ctx.f = firstUrlIn;`)(ctx);
  const out = ctx.l('see <b>this</b> www.example.com/x, ok', false);
  assert.match(out, /&lt;b&gt;this&lt;\/b&gt;/);
  assert.match(out, /<a class="msg-link" href="https:\/\/www\.example\.com\/x"/);
  assert.match(out, />www\.example\.com\/x<\/a>, ok$/);
  assert.equal(ctx.f('no links here'), '');
  assert.equal(ctx.f('javascript:alert(1)'), '');
  assert.doesNotMatch(ctx.l('"><img src=x onerror=alert(1)> https://a.com/"onmouseover=1', false), /<img|onmouseover=1"/);
});

test('app: select several messages to copy, forward or delete', () => {
  const app = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8');
  const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
  assert.match(html, /id="chatSelectBar"/);
  assert.match(app, /enterSelectMode\('\$\{msgId\}'\);">\$\{ic\('circle-check'\)\}Select<\/button>/);
  assert.match(app, /async function selectionAction\(act\)/);
  assert.match(app, /const ids = \[\]\.concat\(_pendingForwardMsgId\);/);
  assert.match(app, /msgs\.forEach\(x => _deleteOneMessage\(matchId, x\.id, mode\)\);/);
  assert.match(app, /const allMine = msgs\.every/, '"for everyone" only when all are yours');
});
