/* A chat of 700 messages that loads in parts, scrolled with real touches in a real Chrome at phone
   size, with a pretend message database in place of Firebase:
     node tests/browser/long-chat.js */
const fs = require('node:fs'), path = require('node:path');
const { site, PORT, sleep, openChrome, openApp, is, failures } = require('./tab-swipe.js');
const fake = fs.readFileSync(path.join(__dirname, '..', 'helpers', 'fake-chat-db.js'), 'utf8');

async function main() {
  await new Promise((r) => site.listen(PORT, r));
  const chrome = await openChrome();
  try {
    const p = await openApp(chrome);
    await p.run((code) => {
      (0, eval)(code + ';window.fakeChatDb = fakeChatDb;');
      const t0 = Date.now() - 700 * 60000 - 3600000, messages = [];
      for (let i = 1; i <= 700; i++) messages.push({ id: 'm' + String(i).padStart(4, '0'), sender: i % 3 ? 'me1' : PROFILES_DATA[0].id, text: i === 40 ? 'the blue umbrella' : 'Message number ' + i + (i % 7 ? '' : ' with a few more words in it, so that the rows are not all the same height'), read: true, timestamp: t0 + i * 60000, ...(i === 690 ? { replyTo: { id: 'm0200', text: 'Message number 200', senderName: 'You' } } : {}) });
      window.fdb = fakeChatDb({ messages, delay: 250 });
      fbDb = window.fdb.fbDb; fbAuth = { currentUser: { uid: 'me1' }, onAuthStateChanged: () => () => {} };
      firebase = window.firebase = { firestore: { Timestamp: { fromMillis: (n) => ({ toMillis: () => n }) }, FieldValue: { serverTimestamp: () => Date.now() } } };
      window.saidNow = () => [...document.querySelectorAll('#chatMessages .msg-row')].map((r) => Number((r.dataset.msgId.match(/\d+/) || [0])[0]));
      // The first row that is on the screen, and how far down it stands.
      window.topRow = () => { const c = document.getElementById('chatMessages').getBoundingClientRect(); const r = [...document.querySelectorAll('#chatMessages .msg-row')].find((x) => x.getBoundingClientRect().top >= c.top); return [r.dataset.msgId, Math.round(r.getBoundingClientRect().top)]; };
      window.inOrder = () => { const n = saidNow(); return n.every((x, i) => !i || x === n[i - 1] + 1); };
      openChat(PROFILES_DATA[0].id);
    }, fake);
    await sleep(900);
    const facts = () => p.run(() => { const n = saidNow(), c = document.getElementById('chatMessages'); return { first: n[0], last: n[n.length - 1], ordered: inOrder(), atEnd: c.scrollHeight - c.scrollTop - c.clientHeight < 5, loaded: conversations[PROFILES_DATA[0].id].messages.length }; });
    is('it opens at the newest message with one part', await facts(), { first: 641, last: 700, ordered: true, atEnd: true, loaded: 60 });
    await p.shot('long-1-open');

    // Up to the top: older messages come in above, and what is on the screen doesn't move
    await p.run(() => { document.getElementById('chatMessages').scrollTop = 155; }); await sleep(200);
    await p.run(() => { document.getElementById('chatMessages').scrollTop = 120; }); await sleep(60);
    is('it says it is loading', await p.run(() => document.querySelector('.chat-load-earlier')?.textContent), 'Loading earlier messages…');
    const before = await p.run(() => topRow()); await sleep(700);
    is('what is on the screen stays where it was', await p.run(() => topRow()), before);
    is('the next part is above it', await facts(), { first: 581, last: 700, ordered: true, atEnd: false, loaded: 120 });
    is('older messages aren’t counted as new', await p.run(() => document.querySelector('#chatScrollDownBtn .scroll-down-count').hidden), true);

    // A message arrives while they read: nothing moves, and the button counts it
    const was = await p.run(() => topRow());
    await p.run(() => { fdb.add({ id: 'm0701', sender: PROFILES_DATA[0].id, text: 'Message number 701', read: false, timestamp: Date.now() }); }); await sleep(600);
    is('a new message: the same rows on the screen, and a 1 on the button', [await p.run(() => topRow()), await p.run(() => document.querySelector('#chatScrollDownBtn .scroll-down-count').textContent)], [was, '1']);

    // With a finger, all the way up
    for (let i = 0; i < 40; i++) { await p.swipe([180, 300], 0, 380, { steps: 6, ms: 8 }); await sleep(60); if ((await facts()).first <= 400) break; }
    await sleep(900); const up = await facts(); is('scrolling on with a finger keeps loading, in order', [up.first <= 400, up.ordered, up.last], [true, true, 701]);

    // Back in the list and in again
    await p.run(() => { navBack(); }); await sleep(500); const reads = await p.run(() => fdb.reads);
    await p.run(() => { openChat(PROFILES_DATA[0].id); }); await sleep(700);
    is('back in the chat, the messages aren’t downloaded again', [(await p.run(() => fdb.reads)) - reads <= 2, (await facts()).ordered], [true, true]);

    // Another chat and back: it starts from the newest again
    await p.run(() => { fdb.fbDb._other = true; openChat(PROFILES_DATA[1].id); }); await sleep(200);
    await p.run(() => { openChat(PROFILES_DATA[0].id); }); await sleep(900);
    is('opened again, it is at the newest message', await facts(), { first: 642, last: 701, ordered: true, atEnd: true, loaded: 60 });

    // A reply to message 200: tapping the quote goes there
    await p.run(() => { document.querySelector('.msg-row[data-msg-id="m0690"] .msg-quote-preview').click(); }); await sleep(2200);
    is('the quoted message is on the screen', await p.run(() => { const r = document.querySelector('.msg-row[data-msg-id="m0200"]')?.getBoundingClientRect(), c = document.getElementById('chatMessages').getBoundingClientRect(); return Boolean(r && r.top >= c.top && r.bottom <= c.bottom); }), true);
    const jumped = await facts(); is('with a little before it, and everything after it', [jumped.first <= 190, jumped.last, jumped.ordered], [true, 701, true]); await p.shot('long-2-quote');

    // Search reaches the whole chat
    await p.run(() => { openChat(PROFILES_DATA[1].id); openChat(PROFILES_DATA[0].id); }); await sleep(900);
    await p.run(() => { openChatSearch(); const i = document.getElementById('chatSearchInput'); i.value = 'blue umbrella'; i.dispatchEvent(new Event('input', { bubbles: true })); });
    is('while the rest loads it says so', await p.run(() => document.getElementById('chatSearchCount').textContent), '…');
    await sleep(1800);
    is('a word from the start of the chat is found and shown', [await p.run(() => document.getElementById('chatSearchCount').textContent), await p.run(() => { const r = document.querySelector('.msg-row[data-msg-id="m0040"]').getBoundingClientRect(), c = document.getElementById('chatMessages').getBoundingClientRect(); return r.top >= c.top && r.bottom <= c.bottom; }), (await facts()).loaded], ['1/1', true, 701]);
    await p.run(() => { closeChatSearch(); });

    // The newest 60 all deleted for me: the older ones are still the chat
    await p.run(() => { fdb.docs.forEach((m) => { if (Number(m.id.slice(1)) > 640) m.hiddenFor = ['me1']; }); fdb.cache.clear(); conversations[PROFILES_DATA[0].id] = { messages: [] }; openChat(PROFILES_DATA[1].id); conversations[PROFILES_DATA[0].id] = { messages: [] }; openChat(PROFILES_DATA[0].id); }); await sleep(1500);
    is('with the newest 60 deleted for me, the older ones show', await p.run(() => { const n = saidNow(); return [n.length > 20, n[n.length - 1], inOrder()]; }), [true, 640, true]);
    await p.run(() => { fdb.docs.forEach((m) => { delete m.hiddenFor; }); });

    // Quiet for days: ideas under the last message, which go into the message box
    await p.run(() => { const id = PROFILES_DATA[0].id; fdb.docs.forEach((m) => { m.timestamp -= 6 * 86400000; }); fdb.cache.clear(); conversations[id] = { messages: [] }; isSampleProfileId = () => false; openChat(PROFILES_DATA[1].id); openChat(id); }); await sleep(900);
    is('a quiet chat offers three ideas', [await p.run(() => document.querySelector('.chat-quiet-head span')?.textContent), await p.run(() => document.querySelectorAll('.chat-quiet .chat-empty-ib-btn').length)], ['It’s been quiet for 6 days. Ask something new?', 3]);
    await p.shot('long-3-quiet');
    const idea = await p.run(() => { const b = document.querySelector('.chat-quiet .chat-empty-ib-btn'); b.click(); return b.textContent; });
    is('a tap puts it in the message box', await p.run(() => document.getElementById('chatInput').value), idea);
    await p.run(() => { document.querySelector('.chat-quiet-x').click(); }); is('closed, it is gone', await p.run(() => document.querySelectorAll('.chat-quiet').length), 0);
    is('no errors on the page', p.errors, []);
  } finally { chrome.close(); site.close(); }
  console.log(failures() ? `${failures()} failed` : 'all passed');
  process.exit(failures() ? 1 : 0);
}
main().catch((e) => { console.log(`::error::${e.stack}`); process.exit(1); });
