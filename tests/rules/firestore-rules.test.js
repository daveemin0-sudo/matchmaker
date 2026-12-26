/* Firestore security rules, run against the real Firestore emulator.
   Run with: npm run test:rules   (needs Java; CI runs it in .github/workflows/production-checks.yml) */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { initializeTestEnvironment, assertSucceeds, assertFails } = require('@firebase/rules-unit-testing');
const { doc, getDoc, setDoc, updateDoc, deleteDoc, Timestamp } = require('firebase/firestore');

let env;
const MATCH = 'alice_bob'; // sorted uids

test.before(async () => {
  env = await initializeTestEnvironment({
    projectId: 'demo-hookmebysam',
    firestore: { rules: fs.readFileSync(path.join(__dirname, '..', '..', 'firestore.rules'), 'utf8') },
  });
});
test.after(async () => { if (env) await env.cleanup(); });
test.beforeEach(async () => {
  await env.clearFirestore();
  await env.withSecurityRulesDisabled(async (ctx) => {
    const db = ctx.firestore();
    await setDoc(doc(db, 'users/alice'), { name: 'Alice', email: 'alice@example.com', phone: '+2348000000001', isVip: false, accountStatus: 'active' });
    await setDoc(doc(db, 'users/bob'), { name: 'Bob', email: 'bob@example.com' });
    await setDoc(doc(db, `matches/${MATCH}`), { users: ['alice', 'bob'] });
    await setDoc(doc(db, `matches/${MATCH}/messages/m1`), { sender: 'alice', text: 'hello', read: false, timestamp: Timestamp.now() });
    await setDoc(doc(db, `matches/${MATCH}/messages/old`), { sender: 'alice', text: 'last week', read: false, timestamp: Timestamp.fromMillis(Date.now() - 7 * 86400000) });
  });
});

const as = (uid, token = {}) => env.authenticatedContext(uid, token).firestore();

test('a user reads only their own private document', async () => {
  await assertSucceeds(getDoc(doc(as('alice'), 'users/alice')));
  await assertFails(getDoc(doc(as('bob'), 'users/alice')));
});

test('an unverified token carrying someone else\'s email cannot read their private document', async () => {
  await assertFails(getDoc(doc(as('mallory', { email: 'alice@example.com', email_verified: false }), 'users/alice')));
});

test('users cannot grant themselves VIP, roles, verification or lift moderation state', async () => {
  const db = as('alice');
  for (const patch of [{ isVip: true }, { role: 'admin' }, { phoneVerified: true }, { suspended: false }, { mergedInto: 'x' }, { deletedAt: 1 }, { vipExpiry: 1 }]) {
    await assertFails(updateDoc(doc(db, 'users/alice'), patch), JSON.stringify(patch));
  }
  await assertSucceeds(updateDoc(doc(db, 'users/alice'), { bio: 'Hi', accountStatus: 'active' }));
});

test('a suspended member (restricted sign-in) reads their own record and nothing else, and writes nothing', async () => {
  const db = as('alice', { restricted: true });
  await assertSucceeds(getDoc(doc(db, 'users/alice')));
  await assertFails(updateDoc(doc(db, 'users/alice'), { bio: 'still here' }));
  await assertFails(getDoc(doc(db, `matches/${MATCH}`)));
  await assertFails(setDoc(doc(db, `matches/${MATCH}/messages/m9`), { sender: 'alice', text: 'hi', timestamp: Timestamp.now() }));
});

test('members cannot change their own warnings, suspensions or appeal answers', async () => {
  const db = as('alice');
  for (const patch of [{ standing: null }, { standingNotice: { seen: true } }]) {
    await assertFails(updateDoc(doc(db, 'users/alice'), patch), JSON.stringify(patch));
  }
  for (const col of ['enforcement_actions', 'appeals', 'banned_identities']) {
    await assertFails(getDoc(doc(db, col + '/x')));
    await assertFails(setDoc(doc(db, col + '/x'), { uid: 'alice', status: 'accepted' }));
  }
});

test('sign-up may write only safe values for protected fields', async () => {
  await assertSucceeds(setDoc(doc(as('carol'), 'users/carol'), { name: 'Carol', isVip: false, phoneVerified: false, role: 'user' }));
  await assertFails(setDoc(doc(as('dave'), 'users/dave'), { name: 'Dave', isVip: true }));
  await assertFails(setDoc(doc(as('erin'), 'users/erin'), { name: 'Erin', phoneVerified: true }));
  await assertFails(setDoc(doc(as('fay'), 'users/fay'), { name: 'Fay', suspended: false }));
});

test('the app cannot write a phone number to an account or read who owns a number', async () => {
  await assertFails(setDoc(doc(as('gus'), 'users/gus'), { name: 'Gus', phone: '+2348000000001' }));
  await assertFails(updateDoc(doc(as('bob'), 'users/bob'), { phone: '+2348000000001' }));
  await assertFails(updateDoc(doc(as('alice'), 'users/alice'), { phone: '+2348000000002' }));
  // Saving other fields leaves an existing number alone and still works.
  await assertSucceeds(updateDoc(doc(as('alice'), 'users/alice'), { bio: 'Hello' }));
  await assertFails(getDoc(doc(as('alice'), 'phone_numbers/+2348000000001')));
  await assertFails(setDoc(doc(as('bob'), 'phone_numbers/+2348000000003'), { uid: 'bob' }));
});

test('nobody can rewrite the other person\'s message or change its sender', async () => {
  const bob = as('bob');
  await assertFails(updateDoc(doc(bob, `matches/${MATCH}/messages/m1`), { text: 'I never said this' }));
  await assertFails(updateDoc(doc(bob, `matches/${MATCH}/messages/m1`), { sender: 'bob' }));
  await assertFails(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/m1`), { sender: 'bob' }));
});

test('the sender edits their own message; either participant marks read or reacts', async () => {
  await assertSucceeds(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/m1`), { text: 'hello!', edited: true }));
  await assertSucceeds(updateDoc(doc(as('bob'), `matches/${MATCH}/messages/m1`), { read: true }));
  await assertSucceeds(updateDoc(doc(as('bob'), `matches/${MATCH}/messages/m1`), { reactions: { '👍': ['bob'] } }));
  await assertFails(updateDoc(doc(as('carol'), `matches/${MATCH}/messages/m1`), { read: true }));
});

test('a message can only be edited for 15 minutes (like WhatsApp); reacting still works later', async () => {
  await assertFails(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/old`), { text: 'rewritten', edited: true }));
  await assertSucceeds(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/old`), { deleted: true }));
  await assertSucceeds(updateDoc(doc(as('bob'), `matches/${MATCH}/messages/old`), { reactions: { '❤️': ['bob'] } }));
});

test('delete for everyone: the sender blanks their own message, at any time, and it stays as a note', async () => {
  const wipe = { deleted: true, text: '', imageUrl: '', audioUrl: '', videoUrl: '', replyTo: null, reactions: {} };
  await assertSucceeds(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/old`), wipe)); // last week too
  await assertSucceeds(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/m1`), { deleted: true }));
  await assertSucceeds(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/m1`), wipe));
});

test('delete for everyone: nobody else can blank it, and it cannot sneak in new words', async () => {
  const wipe = { deleted: true, text: '', imageUrl: '', audioUrl: '', videoUrl: '', replyTo: null, reactions: {} };
  await assertFails(updateDoc(doc(as('bob'), `matches/${MATCH}/messages/old`), wipe));
  await assertFails(updateDoc(doc(as('carol'), `matches/${MATCH}/messages/old`), wipe));
  await assertFails(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/old`), { ...wipe, text: 'new words' }));
  await assertFails(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/old`), { ...wipe, imageUrl: 'https://x/y.jpg' }));
  await assertFails(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/old`), { ...wipe, sender: 'bob' }));
  await assertFails(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/old`), { text: '', deleted: false }));
});

test('either person can clear a deleted note from their own chat only', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), `matches/${MATCH}/messages/gone`), { sender: 'alice', text: '', deleted: true, read: true, timestamp: Timestamp.now() });
  });
  await assertSucceeds(updateDoc(doc(as('bob'), `matches/${MATCH}/messages/gone`), { hiddenFor: ['bob'] }));
  await assertSucceeds(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/gone`), { hiddenFor: ['bob', 'alice'] }));
});

test('only the sender can delete a message', async () => {
  await assertFails(deleteDoc(doc(as('bob'), `matches/${MATCH}/messages/m1`)));
  await assertSucceeds(deleteDoc(doc(as('alice'), `matches/${MATCH}/messages/m1`)));
});

test('a block (including an unmatch) stops new messages and new matches', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'blocks/alice_bob'), { blockedBy: 'alice', blockedUserId: 'bob', kind: 'unmatch' });
    await deleteDoc(doc(ctx.firestore(), `matches/${MATCH}`)); // the unmatch endpoint removes the match
  });
  await assertFails(setDoc(doc(as('bob'), `matches/${MATCH}/messages/m2`), { sender: 'bob', text: 'still here?' }));
  await assertFails(setDoc(doc(as('bob'), `matches/${MATCH}`), { users: ['alice', 'bob'] }));
});

test('nobody can message, call or make a match with someone who has not matched them', async () => {
  const STRANGER = ['alice', 'dave'].sort().join('_');
  // The app can't create a match (only the backend does, after two likes)...
  await assertFails(setDoc(doc(as('alice'), `matches/${STRANGER}`), { users: ['alice', 'dave'] }));
  // ...and without one, a chat id that merely contains your uid gets you nowhere.
  await assertFails(setDoc(doc(as('alice'), `matches/${STRANGER}/messages/x`), { sender: 'alice', text: 'hi', timestamp: Timestamp.now() }));
  await assertFails(setDoc(doc(as('alice'), `matches/${STRANGER}/calls/c1`), { callerId: 'alice', calleeId: 'dave' }));
  await assertFails(setDoc(doc(as('alice'), `matches/${STRANGER}/meta/typing`), { alice: true }));
  // A real match still works as before.
  await assertSucceeds(setDoc(doc(as('alice'), `matches/${MATCH}/messages/hi2`), { sender: 'alice', text: 'hey', timestamp: Timestamp.now() }));
  await assertSucceeds(setDoc(doc(as('bob'), `matches/${MATCH}/calls/c2`), { callerId: 'bob', calleeId: 'alice' }));
  await assertSucceeds(updateDoc(doc(as('alice'), `matches/${MATCH}`), { lastMessage: 'hey' }));
  // Outsiders can't touch a real match either.
  await assertFails(setDoc(doc(as('carol'), `matches/${MATCH}/messages/c3`), { sender: 'carol', text: 'hi' }));
  await assertFails(updateDoc(doc(as('carol'), `matches/${MATCH}`), { lastMessage: 'x' }));
});

test('voice intro audio, reports and blocks are server-only', async () => {
  await assertFails(getDoc(doc(as('alice'), 'voice_intros/bob')));
  await assertFails(setDoc(doc(as('alice'), 'voice_intros/alice'), { dataBase64: 'x' }));
  await assertFails(setDoc(doc(as('alice'), 'blocks/alice_bob'), { blockedBy: 'alice', blockedUserId: 'bob' }));
  await assertFails(setDoc(doc(as('alice'), 'reports/r1'), { reportedBy: 'alice' }));
});

test('security events and alerts are invisible to every client, admins included', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'users/boss'), { role: 'admin' });
    await setDoc(doc(ctx.firestore(), 'security_alerts/a1'), { type: 'admin_denied' });
  });
  for (const uid of ['alice', 'boss']) {
    await assertFails(getDoc(doc(as(uid), 'security_alerts/a1')));
    await assertFails(setDoc(doc(as(uid), 'security_events/e1'), { type: 'fake' }));
    await assertFails(updateDoc(doc(as(uid), 'security_alerts/a1'), { status: 'acknowledged' }));
  }
});

test('device ownership records are server-only', async () => {
  await assertFails(getDoc(doc(as('alice'), 'fcm_devices/abc')));
  await assertFails(setDoc(doc(as('alice'), 'fcm_devices/abc'), { uid: 'alice' }));
});

test('"delete for me": a participant may hide a message only for themselves; only the sender deletes it for everyone', async () => {
  const { arrayUnion } = require('firebase/firestore');
  // Bob (not the sender) hides Alice's message for himself...
  await assertSucceeds(updateDoc(doc(as('bob'), `matches/${MATCH}/messages/m1`), { hiddenFor: arrayUnion('bob') }));
  // ...but cannot hide it for Alice, change its words, or delete it for her.
  await assertFails(updateDoc(doc(as('bob'), `matches/${MATCH}/messages/m1`), { hiddenFor: ['bob', 'alice'] }));
  await assertFails(updateDoc(doc(as('bob'), `matches/${MATCH}/messages/m1`), { hiddenFor: arrayUnion('bob'), text: 'changed' }));
  await assertFails(deleteDoc(doc(as('bob'), `matches/${MATCH}/messages/m1`)));
  // Outsiders cannot touch it at all.
  await assertFails(updateDoc(doc(as('carol'), `matches/${MATCH}/messages/m1`), { hiddenFor: arrayUnion('carol') }));
  // The sender can delete it for everyone.
  await assertSucceeds(deleteDoc(doc(as('alice'), `matches/${MATCH}/messages/m1`)));
});

test('online status / last seen: only you and your matches can read it', async () => {
  await env.withSecurityRulesDisabled(async (ctx) => {
    await setDoc(doc(ctx.firestore(), 'presence/alice'), { isOnline: true });
  });
  await assertSucceeds(getDoc(doc(as('alice'), 'presence/alice')));
  await assertSucceeds(getDoc(doc(as('bob'), 'presence/alice')), 'a match');
  await assertFails(getDoc(doc(as('mallory'), 'presence/alice')), 'a stranger');
  await assertSucceeds(setDoc(doc(as('alice'), 'presence/alice'), { hidden: true }, { merge: true }));
  await assertFails(setDoc(doc(as('bob'), 'presence/alice'), { isOnline: false }));
});

test('"only verified people can message me": an unverified sender is refused, a verified one gets through', async () => {
  const { setDoc: sd } = require('firebase/firestore');
  await env.withSecurityRulesDisabled(async (ctx) => {
    await sd(doc(ctx.firestore(), 'users/bob'), { name: 'Bob', privacy: { onlyVerified: true } }, { merge: true });
  });
  const msg = { sender: 'alice', text: 'hi Bob', read: false, timestamp: Timestamp.now() };
  await assertFails(setDoc(doc(as('alice'), `matches/${MATCH}/messages/n1`), msg));
  await env.withSecurityRulesDisabled(async (ctx) => { await sd(doc(ctx.firestore(), 'users/alice'), { isVerified: true }, { merge: true }); });
  await assertSucceeds(setDoc(doc(as('alice'), `matches/${MATCH}/messages/n2`), msg));
  // Bob's own messages are unaffected by his setting.
  await assertSucceeds(setDoc(doc(as('bob'), `matches/${MATCH}/messages/n3`), { ...msg, sender: 'bob' }));
});

test('with the setting off (the default), anyone in the match can message', async () => {
  await assertSucceeds(setDoc(doc(as('alice'), `matches/${MATCH}/messages/n4`), { sender: 'alice', text: 'hey', read: false, timestamp: Timestamp.now() }));
});

test('a plan to meet can only come from the server, and nobody can answer for the other person', async () => {
  const mine = { sender: 'alice', text: 'Link-up', read: false, timestamp: Timestamp.now() };
  await assertFails(setDoc(doc(as('alice'), `matches/${MATCH}/messages/linkup_x`), { ...mine, linkup: { in: ['alice', 'bob'], state: 'open' } }));
  await assertSucceeds(setDoc(doc(as('alice'), `matches/${MATCH}/messages/plain`), mine));
  await assertFails(updateDoc(doc(as('alice'), `matches/${MATCH}/messages/plain`), { linkup: { in: ['alice', 'bob'], state: 'open' } }));
});
