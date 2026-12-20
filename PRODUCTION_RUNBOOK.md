# hookmebysam Production Runbook

## Code hardening completed on `production-hardening`

The branch now contains server-authoritative payment verification, persistent OTP state, backend swipe limits, Firestore-enforced blocks, authenticated report intake, real WebRTC signaling, Firebase Messaging service-worker registration, media ownership rules, expired story media cleanup, and an authenticated moderation dashboard.

## Required production configuration

### Render backend

Set these environment variables on the backend service:

- `PORT`
- `FRONTEND_URL`
- `ALLOWED_ORIGINS` — exact Vercel production origin(s)
- `FIREBASE_PROJECT_ID`
- `FIREBASE_STORAGE_BUCKET`
- `FIREBASE_SERVICE_ACCOUNT_JSON` or the equivalent supported service-account variable
- `PAYSTACK_SECRET_KEY` — live secret key
- `TERMII_API_KEY`
- `TERMII_SENDER_ID`
- `CLEANUP_SECRET`
- `METERED_API_KEY`
- `METERED_DOMAIN`
- `DAILY_FREE_SWIPES` — default is 100

Do not put any of the secret values into GitHub source files.

### Frontend

Replace the placeholder `PAYSTACK_PUBLIC_KEY` in `firebase-config.js` with the real live Paystack public key before accepting production VIP payments.

### Firebase

Deploy and verify both:
- `firestore.rules`
- `storage.rules`

Create one trusted admin account and set its private Firestore user document field `role` to `admin` from an administrative path. The normal client cannot change this field.

Before opening matchmaking to existing users, sign in to `admin.html` and run **Migrate existing profiles** once. Matchmaking reads only `public_profiles`; private `users` documents are no longer publicly readable.

### GitHub Actions

Create repository secrets:
- `CLEANUP_URL` = the deployed backend `/stories/cleanup` endpoint
- `CLEANUP_SECRET` = the same secret configured on Render
- `BACKEND_HEALTH_URL` = the deployed backend `/health` endpoint

The workflow runs story cleanup every 30 minutes and checks backend health. High-risk abuse limits (OTP/report) are also persisted in Firestore so they survive backend restarts.

### Google Play refunds and cancellations

The backend ends a Google Play membership straight away when Google refunds, revokes or ends it.
Two things feed it:

- **Refund check (no setup):** every 6 hours the backend reads Google's list of refunded purchases.
  It uses the same service account as `/play/verify`, which needs "View financial data" in Play
  Console. It can also be run on demand: `POST /play/voided-check` with `X-Cleanup-Secret`.
- **Real-time developer notifications (one-time setup, makes it instant):**
  1. Google Cloud, in the project of the backend's service account: enable the Cloud Pub/Sub API.
  2. Pub/Sub > Topics > Create topic `play-billing`.
  3. On the topic, Add principal `google-play-developer-notifications@system.gserviceaccount.com`
     with the role Pub/Sub Publisher.
  4. Create a subscription on the topic: delivery type Push, endpoint
     `https://matchmaker-ohio.onrender.com/play/rtdn`, tick Enable authentication and pick the
     backend's service account (the `client_email` in `FIREBASE_SERVICE_ACCOUNT_JSON`). Leave
     Audience empty.
  5. Play Console > Monetize with Play > Monetization setup > Real-time developer notifications:
     topic `projects/<project-id>/topics/play-billing`, content "Subscriptions, voided purchases,
     and all one-time products". Save, then Send test notification. `play_state/rtdn.lastTestAt`
     in Firestore shows it arrived.

  Instead of step 4's authentication, the push URL can end in `?token=<secret>` with the same
  secret in `PLAY_RTDN_TOKEN` on Render. `PLAY_RTDN_SERVICE_ACCOUNT` sets another signing
  account. Without any of these the endpoint refuses every request.

## Required smoke tests

Use two real test accounts on real devices and verify:

1. Sign-up / login and OTP delivery.
2. Profile creation and Storage upload.
3. Like/pass/superlike and the server-side free swipe limit.
4. Mutual match creation and push notification.
5. Messaging, read state, delete/edit, and block enforcement.
6. Report submission and appearance in `/admin.html`.
7. Admin review, resolve/dismiss, suspend, and unsuspend.
8. Voice call over Wi-Fi and cellular data.
9. Video call over Wi-Fi and cellular data.
10. Background notification after closing the PWA.
11. Paystack live payment with a small real transaction, followed by server verification.
12. Expired story cleanup removes both the Firestore story record and stored media.
13. Account deletion completes backend cleanup of profile, matches/messages, swipes, blocks, stories, tokens, storage media, and the Firebase Auth account.

## Credential rotation

The repository previously contained credentials that should be treated as exposed. Rotate at minimum the previously committed Termii and Metered credentials before launch, even though the current runtime code no longer contains those values.

## Launch gate

The repository changes do not prove that the live Render service has the required environment variables, that Firebase rules have been deployed, or that live Paystack/Termii/Metered services work from real devices. Those are deployment and end-to-end verification steps and must be completed before announcing the app as production-ready.
