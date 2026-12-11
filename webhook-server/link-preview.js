/* Link previews for chat messages (title, description, picture, site), like WhatsApp.
 *
 * Safety: this fetches pages that users paste, so it must never be usable to reach
 * private addresses (cloud metadata, localhost, the internal network). Every address
 * is checked at connection time (custom DNS lookup on the HTTP agent), so DNS tricks
 * and redirects can't sneak past. Only http(s) on the normal ports, at most 3
 * redirects, 5 seconds, and the first 512 KB of HTML are read.
 */
const dns = require('node:dns');
const net = require('node:net');
const http = require('node:http');
const https = require('node:https');

const MAX_BYTES = 512 * 1024;
const TIMEOUT_MS = 5000;
const MAX_REDIRECTS = 3;
const CACHE_MS = 6 * 3600 * 1000;
const CACHE_MAX = 500;

function isPrivateAddress(ip) {
  if (!ip) return true;
  if (net.isIPv4(ip)) {
    const [a, b] = ip.split('.').map(Number);
    return a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) || // carrier-grade NAT
      (a === 169 && b === 254) ||           // link-local / cloud metadata
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) || (a === 198 && (b === 18 || b === 19));
  }
  if (net.isIPv6(ip)) {
    const x = ip.toLowerCase();
    if (x === '::' || x === '::1') return true;
    const mapped = x.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/);
    if (mapped) return isPrivateAddress(mapped[1]);
    return /^(fc|fd|fe8|fe9|fea|feb|ff)/.test(x) || x.startsWith('64:ff9b:') || x.startsWith('2001:db8');
  }
  return true;
}

// Every connection resolves through this, so the checked address is the one used.
function safeLookup(hostname, options, cb) {
  if (typeof options === 'function') { cb = options; options = {}; }
  dns.lookup(hostname, { ...options, all: true }, (err, addrs) => {
    if (err) return cb(err);
    const list = Array.isArray(addrs) ? addrs : [{ address: addrs, family: options.family || 4 }];
    const ok = list.find(a => !isPrivateAddress(a.address));
    if (!ok || list.some(a => isPrivateAddress(a.address))) return cb(new Error('blocked address'));
    if (options.all) return cb(null, [ok]);
    cb(null, ok.address, ok.family);
  });
}
const httpAgent = new http.Agent({ lookup: safeLookup, keepAlive: false });
const httpsAgent = new https.Agent({ lookup: safeLookup, keepAlive: false });

function checkUrl(raw) {
  let u;
  try { u = new URL(String(raw || '').trim()); } catch (_) { return null; }
  if (!/^https?:$/.test(u.protocol)) return null;
  if (u.username || u.password) return null;
  if (u.port && !['80', '443'].includes(u.port)) return null;
  const host = u.hostname.replace(/^\[|\]$/g, '');
  if (!host || host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || host.endsWith('.internal')) return null;
  if (net.isIP(host) && isPrivateAddress(host)) return null;
  if (String(raw).length > 2048) return null;
  u.hash = '';
  return u;
}

const decodeEntities = s => String(s || '')
  .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Math.min(Number(n), 0x10FFFF)))
  .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(Math.min(parseInt(n, 16), 0x10FFFF)))
  .replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'").replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ').replace(/&amp;/g, '&');
const clean = (s, n) => decodeEntities(s).replace(/\s+/g, ' ').trim().slice(0, n);

function parseMeta(html, pageUrl) {
  const head = String(html || '').slice(0, MAX_BYTES);
  const meta = {};
  const tagRe = /<meta\b[^>]*>/gi;
  let m;
  while ((m = tagRe.exec(head))) {
    const tag = m[0];
    const key = (tag.match(/\b(?:property|name)\s*=\s*["']([^"']+)["']/i) || [])[1];
    const content = (tag.match(/\bcontent\s*=\s*"([^"]*)"/i) || tag.match(/\bcontent\s*=\s*'([^']*)'/i) || [])[1];
    if (key && content != null && !(key.toLowerCase() in meta)) meta[key.toLowerCase()] = content;
  }
  const titleTag = (head.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1];
  const title = clean(meta['og:title'] || meta['twitter:title'] || titleTag, 160);
  const description = clean(meta['og:description'] || meta['twitter:description'] || meta.description, 280);
  let image = meta['og:image:secure_url'] || meta['og:image'] || meta['twitter:image'] || '';
  try { image = image ? new URL(decodeEntities(image), pageUrl).toString() : ''; } catch (_) { image = ''; }
  if (!/^https:\/\//i.test(image)) image = ''; // only secure pictures
  const site = clean(meta['og:site_name'], 80) || new URL(pageUrl).hostname.replace(/^www\./, '');
  return { title, description, image, site };
}

async function readLimited(res) {
  const chunks = []; let size = 0;
  for await (const chunk of res.body) {
    size += chunk.length; chunks.push(chunk);
    if (size >= MAX_BYTES) break;
  }
  try { res.body.destroy && res.body.destroy(); } catch (_) {}
  return Buffer.concat(chunks).slice(0, MAX_BYTES).toString('utf8');
}

const cache = new Map();
function cacheGet(k) { const e = cache.get(k); if (!e) return null; if (Date.now() - e.at > CACHE_MS) { cache.delete(k); return null; } return e.v; }
function cacheSet(k, v) { cache.set(k, { at: Date.now(), v }); if (cache.size > CACHE_MAX) cache.delete(cache.keys().next().value); }

async function getPreview(rawUrl, fetchImpl) {
  let u = checkUrl(rawUrl);
  if (!u) return { ok: false, reason: 'bad_url' };
  const key = u.toString();
  const hit = cacheGet(key);
  if (hit) return hit;
  let res;
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const ctrl = new AbortController();
    const t = setTimeout(() => ctrl.abort(), TIMEOUT_MS);
    try {
      res = await fetchImpl(u.toString(), {
        redirect: 'manual', signal: ctrl.signal, size: MAX_BYTES, compress: true,
        agent: p => (p.protocol === 'http:' ? httpAgent : httpsAgent),
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; HookMeLinkPreview/1.0; +https://hookmebysam.com)', Accept: 'text/html,application/xhtml+xml' }
      });
    } catch (_) { clearTimeout(t); return { ok: false, reason: 'unreachable' }; }
    clearTimeout(t);
    if (res.status >= 300 && res.status < 400 && res.headers.get('location')) {
      const next = checkUrl(new URL(res.headers.get('location'), u).toString());
      if (!next) return { ok: false, reason: 'bad_redirect' };
      u = next; continue;
    }
    break;
  }
  if (!res || !res.ok) return { ok: false, reason: 'http_' + (res ? res.status : 0) };
  const type = String(res.headers.get('content-type') || '');
  if (!/text\/html|application\/xhtml/i.test(type)) return { ok: false, reason: 'not_html' };
  let html;
  try { html = await readLimited(res); } catch (_) { return { ok: false, reason: 'read_failed' }; }
  const meta = parseMeta(html, u.toString());
  if (!meta.title && !meta.description && !meta.image) return { ok: false, reason: 'no_meta' };
  const out = { ok: true, url: u.toString(), ...meta };
  cacheSet(key, out);
  return out;
}

module.exports = { getPreview, parseMeta, checkUrl, isPrivateAddress, safeLookup, _cache: cache };
