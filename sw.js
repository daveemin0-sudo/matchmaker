/* hookmebysam Service Worker
   ------------------------------------------------------------------
   Strategy (fast start on slow networks):
   - App shell (the page, its CSS and JS): served from the phone at once, and refreshed
     in the background. Each file is asked for with the release number (?v=…), so the page
     and its code always match. A new release is saved in the background when it comes
     out, and shows the next time the app opens (or when it comes back after a while).
   - Images, fonts, icons: from the phone first, the network only when missing.
   - Everything else (Firebase, the backend, other sites): never touched here.
   ------------------------------------------------------------------ */
const SW_VERSION = "v217.0";
const CACHE_NAME = `hmbs-${SW_VERSION}`;
const V = SW_VERSION.slice(1);

// What a fresh start needs, under the exact addresses this release's page asks for.
const APP_SHELL = [
  "/",
  "/css/tokens.css", "/css/base.css", "/css/components.css", "/css/shell.css", "/css/auth.css",
  "/css/discovery.css", "/css/matches.css", "/css/paywall.css", "/css/inbox.css", "/css/chat.css",
  "/css/call.css", "/css/account.css", "/css/social.css", "/css/theme-bold.css", "/css/look.css",
  "/style.css", "/premium.css",
  "/firebase-config.js", "/script.js", "/gist-view.js", "/padi-view.js", "/linkup-view.js", "/photo-editor.js", "/stickers.js", "/profile-view.js", "/tab-swipe.js", "/swipe-close.js",
].map(p => (p === "/" ? p : `${p}?v=${V}`)).concat([
  "/fonts/bricolage-grotesque-latin-wght-normal.woff2",
  "/manifest.json",
]);

// Inside the Android app (a WebView, "wv") the page comes from the network first, and the saved one
// opens when there is no network or it takes too long. Capacitor links the app to the phone (push,
// Back, payments). A WebView from Chrome 100 on gets that link before any page runs, so the saved
// page has it too. An older one only gets it in the page as it downloads, so there the page is left
// alone. script.js checks the link is really there (checkAppLink).
const IN_APP = /; wv\)/.test(self.navigator.userAgent || "");
const APP_PAGE_CAN_BE_SAVED = Number((/Chrome\/(\d+)/.exec(self.navigator.userAgent || "") || [])[1]) >= 100;
const APP_PAGE_WAIT_MS = 5000;
const SHELL = IN_APP && !APP_PAGE_CAN_BE_SAVED ? APP_SHELL.filter((u) => u !== "/") : APP_SHELL;

const CACHE_FIRST_EXT = /\.(png|jpe?g|webp|gif|svg|woff2?|ttf|ico|mp3)$/i;

self.addEventListener("install", (e) => {
  self.skipWaiting();
  // Code files carry the release number, so the copy the phone just downloaded is the right one.
  // The page and the code it can't open without must all be there. If one is missing, this release
  // isn't installed yet: the one on the phone stays, whole, and the next start tries again.
  const needed = (u) => u === "/" || /^\/(script|firebase-config)\.js|^\/css\/(tokens|base|components|shell)\.css/.test(u);
  e.waitUntil(caches.open(CACHE_NAME).then((cache) =>
    Promise.all(SHELL.map((u) => fetch(new Request(u, { cache: u === "/" ? "no-cache" : "default" }))
      .then((r) => { if (r.ok) return cache.put(u, r); if (needed(u)) throw new Error("missing " + u); })
      .catch((err) => { if (needed(u)) throw err; })))));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === "/sw.js" || url.pathname === "/firebase-messaging-sw.js") return;

  // Opening the app: the saved page at once, refreshed in the background.
  if (req.mode === "navigate" && IN_APP) {
    if (APP_PAGE_CAN_BE_SAVED && (url.pathname === "/" || url.pathname === "/index.html")) e.respondWith(networkThenSaved(req));
    return;
  }
  if (req.mode === "navigate" && (url.pathname === "/" || url.pathname === "/index.html")) {
    e.respondWith(staleWhileRevalidate(new Request("/"), e));
    return;
  }
  if (CACHE_FIRST_EXT.test(url.pathname)) {
    e.respondWith(caches.match(req).then((cached) => cached || fetchAndCache(req)));
    return;
  }
  // Versioned code and styles never change under the same address: the saved copy is right.
  if (url.searchParams.has("v")) {
    e.respondWith(caches.match(req).then((cached) => cached || fetchAndCache(req)));
    return;
  }
  // Anything else from our site: the network, with the saved copy when offline.
  e.respondWith(fetch(req).then((res) => { if (res.ok) { const c = res.clone(); caches.open(CACHE_NAME).then((cache) => cache.put(req, c)); } return res; })
    .catch(() => caches.match(req)));
});

// The network's page if it comes in time, else the one on the phone. With neither, the error is passed
// on and the app shows its own "You're offline" page.
function networkThenSaved(req) {
  const fresh = fetch(req);
  const saved = () => caches.match("/").then((hit) => hit || fresh);
  const late = new Promise((done) => setTimeout(done, APP_PAGE_WAIT_MS, "late"));
  return Promise.race([fresh.then((res) => (res.status >= 500 ? "late" : res)), late]).then((first) => (first === "late" ? saved() : first), saved);
}

function staleWhileRevalidate(req, e) {
  return caches.open(CACHE_NAME).then((cache) => cache.match(req).then((cached) => {
    const fresh = fetch(req, { cache: "no-cache" }).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; });
    if (cached) { e.waitUntil(fresh.catch(() => null)); return cached; }
    return fresh.catch(() => caches.match("/"));
  }));
}

function fetchAndCache(req) {
  return fetch(req).then((response) => {
    if (response.ok) {
      const clone = response.clone();
      caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
    }
    return response;
  });
}

// ── Native Push & Notification Handlers ─────────────────────────
// Is this message's chat open in front of them already? Each visible window is asked, and a window
// that doesn't answer at once counts as no. Apple's browsers take the permission away from a site
// that gets a push without showing it, so there the notification always shows.
const MUST_SHOW = /AppleWebKit/.test(self.navigator?.userAgent || '') && !/Chrome|Chromium|CriOS|Android/.test(self.navigator?.userAgent || '');
async function chatAlreadyOpen(data) {
  if (MUST_SHOW || !data.matchId) return false;
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const answers = await Promise.all(windows.filter(w => w.visibilityState === "visible").map(w => new Promise(done => {
    const line = new MessageChannel();
    const giveUp = setTimeout(() => done(false), 500);
    line.port1.onmessage = (e) => { clearTimeout(giveUp); done(e.data === true); };
    w.postMessage({ type: "IS_CHAT_OPEN", data }, [line.port2]);
  })));
  return answers.includes(true);
}

self.addEventListener("push", (event) => {
  let data = {};
  if (event.data) {
    try {
      data = event.data.json();
    } catch (e) {
      data = { body: event.data.text() };
    }
  }

  const payloadData = data.data || data;
  const isIncomingCall = payloadData.type === 'incoming_call';
  const isCallEnded = payloadData.type === 'call_ended';

  // If caller hung up, dismiss the ringing call notification immediately
  if (isCallEnded && payloadData.callId) {
    event.waitUntil(
      self.registration.getNotifications({ tag: `call_${payloadData.callId}` }).then(notifications => {
        notifications.forEach(n => n.close());
      })
    );
    return;
  }

  const title = data.title || data.notification?.title || (isIncomingCall ? "📞 Incoming Call" : "hookmebysam 💕");
  const options = {
    body: data.body || data.notification?.body || (isIncomingCall ? "Someone is calling you... Tap to answer!" : "You have a new message or match!"),
    icon: "/icons/icon-192.png",
    badge: "/icons/badge-96.png",
    vibrate: isIncomingCall ? [600, 300, 600, 300, 600, 300, 600, 300, 600] : [200, 100, 200],
    tag: isIncomingCall ? `call_${payloadData.callId || Date.now()}` : (data.tag || payloadData.matchId || payloadData.type || "hmbs-notif"),
    renotify: true,
    requireInteraction: isIncomingCall, // Stays persistent on lock screen until answered
    data: payloadData,
    actions: isIncomingCall ? [
      { action: "answer", title: "Answer 📞" },
      { action: "decline", title: "Decline ✕" }
    ] : [
      { action: "open", title: "Open 💬" },
      { action: "dismiss", title: "Dismiss" }
    ]
  };

  event.waitUntil((async () => {
    if (!isIncomingCall && await chatAlreadyOpen(payloadData).catch(() => false)) return;
    await self.registration.showNotification(title, options);
  })());
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  if (event.action === "decline" || event.action === "dismiss") return;

  const notifData = event.notification.data || {};
  if (notifData.test === '1') {
    event.waitUntil(clients.openWindow ? clients.openWindow(self.location.origin + '/') : Promise.resolve());
    return;
  }
  // These open a place in the app, not one chat.
  if (["gist_reply", "gist_today", "padi_note", "new_like", "chats_waiting", "date_check"].includes(notifData.type)) {
    event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then((open) => {
      const app = open.find(c => c.url.startsWith(self.location.origin) && "focus" in c);
      if (app) { app.postMessage({ type: "OPEN_FROM_PUSH", open: notifData.type }); return app.focus(); }
      return clients.openWindow ? clients.openWindow(self.location.origin + "/#open/" + notifData.type) : undefined;
    }));
    return;
  }
  const partnerId = notifData.callerId || notifData.matchId || notifData.fromUserId;
  const isAnswer = event.action === "answer";
  const queryParams = isAnswer
    ? `?autoAnswer=1&callId=${encodeURIComponent(notifData.callId || '')}&callType=${encodeURIComponent(notifData.callType || 'audio')}`
    : '';
  const targetUrl = partnerId ? `${self.location.origin}/#chat/${partnerId}${queryParams}` : self.location.origin;

  event.waitUntil(
    clients.matchAll({ type: "window", includeUncontrolled: true }).then((windowClients) => {
      for (const client of windowClients) {
        if (client.url.startsWith(self.location.origin) && "focus" in client) {
          if (partnerId) {
            client.postMessage({
              type: notifData.type === 'incoming_call' ? "INCOMING_CALL_CLICK" : "PUSH_NOTIFICATION_CLICK",
              matchId: partnerId,
              callId: notifData.callId,
              callType: notifData.callType,
              autoAnswer: isAnswer
            });
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});