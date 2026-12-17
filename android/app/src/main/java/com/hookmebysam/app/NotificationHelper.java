package com.hookmebysam.app;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.media.AudioManager;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.service.notification.StatusBarNotification;

import androidx.core.app.NotificationCompat;
import androidx.core.content.ContextCompat;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/** Builds every notification the app shows: ringing calls, missed calls, messages, matches. */
public final class NotificationHelper {

    // Calls and messages use the sound the person picked in Settings → Notifications (the
    // phone's own default until they pick one). A channel's sound can't change once it exists,
    // so each choice gets its own channel id (SoundSettings.channelId) and older ones are
    // removed: "hmbs_calls", "_v2", "_v3" (Hook Me's own ringtone, dropped in 1.1.3) and the same
    // for "hmbs_messages".
    static final String CALLS_PREFIX = "hmbs_calls";
    static final String MESSAGES_PREFIX = "hmbs_messages";

    static String callsChannel(Context ctx) { return SoundSettings.channelId(ctx, SoundSettings.CALL); }
    static String messagesChannel(Context ctx) { return SoundSettings.channelId(ctx, SoundSettings.MESSAGE); }
    static final String CH_GENERAL = "hmbs_general";

    /** "open" (tap a notification), "answer" (answer a call), "incoming" (the call screen). */
    static final String EXTRA_ACTION = "hmbs_action";
    static final String[] DATA_KEYS = {"type", "matchId", "fromUserId", "callId", "callType", "callerId", "callerName", "callerPhoto", "test"};

    static final int CALL_NOTIFICATION_ID = 7001;
    static final int MESSAGE_NOTIFICATION_ID = 7002;
    static final long RING_TIMEOUT_MS = 45_000L;
    private static final long[] NO_VIBRATION = {0};

    /** Calls that are ringing right now, so a cancelled one can become "Missed call". */
    private static final Map<String, Map<String, String>> RINGING = new ConcurrentHashMap<>();

    /**
     * Android sometimes drops a call notification without telling the app: its notification
     * service fails while preparing the call's Answer / Decline buttons ("Cannot fix notification"
     * in the phone's log). So shortly after posting a ring we check it is really showing, and post
     * it again if not, while the call is still ringing.
     */
    private static final long RING_RECHECK_MS = 1_000L;
    private static final int RING_REPOSTS = 2;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private NotificationHelper() {}

    static void ensureChannels(Context ctx) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        if (nm == null) return;
        List<NotificationChannel> channels = new ArrayList<>();

        SoundSettings.syncFromChannel(ctx, SoundSettings.CALL);
        SoundSettings.syncFromChannel(ctx, SoundSettings.MESSAGE);
        String callsId = callsChannel(ctx);
        String messagesId = messagesChannel(ctx);

        NotificationChannel calls = new NotificationChannel(callsId, "Calls", NotificationManager.IMPORTANCE_HIGH);
        calls.setDescription("Incoming voice and video calls. Pick the ringtone in Hook Me: Settings, Notifications.");
        calls.setSound(SoundSettings.soundUri(ctx, SoundSettings.CALL), SoundSettings.attributes(SoundSettings.CALL));
        boolean callsVibrate = SoundSettings.vibrate(ctx, SoundSettings.CALL);
        calls.enableVibration(callsVibrate);
        if (callsVibrate) calls.setVibrationPattern(SoundSettings.CALL_VIBRATION);
        calls.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
        calls.setShowBadge(false);
        channels.add(calls);

        NotificationChannel messages = new NotificationChannel(messagesId, "Messages", NotificationManager.IMPORTANCE_HIGH);
        messages.setDescription("New messages and missed calls from your matches. Pick the tone in Hook Me: Settings, Notifications.");
        boolean messagesVibrate = SoundSettings.vibrate(ctx, SoundSettings.MESSAGE);
        messages.enableVibration(messagesVibrate);
        if (messagesVibrate) messages.setVibrationPattern(SoundSettings.MESSAGE_VIBRATION);
        messages.enableLights(true);
        messages.setShowBadge(true);
        messages.setSound(SoundSettings.soundUri(ctx, SoundSettings.MESSAGE), SoundSettings.attributes(SoundSettings.MESSAGE));
        messages.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        channels.add(messages);
        // Remove every older calls or messages channel (earlier versions and earlier choices).
        for (NotificationChannel ch : nm.getNotificationChannels()) {
            String id = ch.getId();
            boolean ours = id.startsWith(CALLS_PREFIX) || id.startsWith(MESSAGES_PREFIX);
            if (ours && !id.equals(callsId) && !id.equals(messagesId)) nm.deleteNotificationChannel(id);
        }

        NotificationChannel general = new NotificationChannel(CH_GENERAL, "Matches and likes", NotificationManager.IMPORTANCE_DEFAULT);
        general.setDescription("New matches, likes and account notices.");
        general.setLockscreenVisibility(Notification.VISIBILITY_PRIVATE);
        channels.add(general);

        nm.createNotificationChannels(channels);
    }

    static Map<String, String> extrasToMap(Intent intent) {
        Map<String, String> map = new HashMap<>();
        if (intent == null) return map;
        for (String key : DATA_KEYS) {
            String v = intent.getStringExtra(key);
            if (v != null) map.put(key, v);
        }
        return map;
    }

    /** Opens the app (MainActivity) and tells the web app what was tapped. */
    static Intent appIntent(Context ctx, Map<String, String> data, String action) {
        Intent i = new Intent(ctx, MainActivity.class);
        i.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        i.putExtra(EXTRA_ACTION, action);
        for (String key : DATA_KEYS) {
            String v = data.get(key);
            if (v != null) i.putExtra(key, v);
        }
        return i;
    }

    private static int piFlags() {
        return PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;
    }

    private static boolean canNotify(Context ctx) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.TIRAMISU
                || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED;
    }

    private static void post(Context ctx, String tag, int id, Notification n) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            return;
        }
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.notify(tag, id, n);
    }

    /** A ringing call: full-screen over the lock screen, heads-up with Answer/Decline otherwise. */
    static void showIncomingCall(Context ctx, Map<String, String> data) {
        if (!canNotify(ctx)) {
            PushLog.add(ctx, "  call NOT shown: notifications are not allowed for the app");
            return;
        }
        ensureChannels(ctx);
        String callId = nonEmpty(data.get("callId"), "call");
        String callerName = nonEmpty(data.get("callerName"), "Someone");
        boolean isVideo = "video".equals(data.get("callType"));
        int req = callId.hashCode();

        Intent full = new Intent(ctx, IncomingCallActivity.class);
        full.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_NO_USER_ACTION);
        for (Map.Entry<String, String> e : data.entrySet()) full.putExtra(e.getKey(), e.getValue());
        PendingIntent fullPi = PendingIntent.getActivity(ctx, req, full, piFlags());
        // Answer goes through the call screen, which may show over the lock screen; going
        // straight to the app made Android ask to unlock first.
        Intent answer = new Intent(ctx, IncomingCallActivity.class);
        answer.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        for (Map.Entry<String, String> e : data.entrySet()) answer.putExtra(e.getKey(), e.getValue());
        answer.putExtra(IncomingCallActivity.EXTRA_AUTO_ANSWER, true);
        PendingIntent answerPi = PendingIntent.getActivity(ctx, req + 1, answer, piFlags());
        Intent decline = new Intent(ctx, CallActionReceiver.class).setAction(CallActionReceiver.ACTION_DECLINE).putExtra("callId", callId);
        PendingIntent declinePi = PendingIntent.getBroadcast(ctx, req + 2, decline, piFlags());

        NotificationCompat.Builder b = new NotificationCompat.Builder(ctx, callsChannel(ctx))
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setColor(ContextCompat.getColor(ctx, R.color.brand_crimson))
                .setContentTitle(callerName)
                .setContentText(isVideo ? "Incoming video call" : "Incoming voice call")
                .setCategory(NotificationCompat.CATEGORY_CALL)
                .setPriority(NotificationCompat.PRIORITY_MAX)
                .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
                .setOngoing(true)
                .setAutoCancel(false)
                .setTimeoutAfter(RING_TIMEOUT_MS)
                .setContentIntent(fullPi)
                .setFullScreenIntent(fullPi, true)
                // The phone's own incoming-call notification: shown above everything else, with
                // the red Decline and green Answer buttons, like WhatsApp calls.
                .setStyle(NotificationCompat.CallStyle.forIncomingCall(
                        new androidx.core.app.Person.Builder().setName(callerName).setImportant(true).build(),
                        declinePi, answerPi).setIsVideo(isVideo))
                // Android 7 and older have no channels: the sound and buzz are set here.
                .setSound(SoundSettings.soundUri(ctx, SoundSettings.CALL), AudioManager.STREAM_RING)
                .setVibrate(SoundSettings.vibrate(ctx, SoundSettings.CALL) ? SoundSettings.CALL_VIBRATION : NO_VIBRATION);
        Notification n = b.build();
        n.flags |= Notification.FLAG_INSISTENT; // keep ringing until answered, declined or cancelled

        Map<String, String> ringing = new HashMap<>(data);
        RINGING.put(callId, ringing);
        post(ctx, "call:" + callId, CALL_NOTIFICATION_ID, n);
        wakeScreen(ctx);
        keepRinging(ctx.getApplicationContext(), callId, ringing, n, RING_REPOSTS);
        PushLog.add(ctx, "  call ringing: fullScreenAllowed=" + canUseFullScreen(ctx)
                + " callsChannel=" + channelState(ctx, callsChannel(ctx)) + " screenOn=" + screenOn(ctx)
                + " locked=" + locked(ctx));
    }

    /** Posts the ring again if Android dropped it, while this call is still ringing (see RING_RECHECK_MS). */
    private static void keepRinging(Context ctx, String callId, Map<String, String> ringing, Notification n, int repostsLeft) {
        MAIN.postDelayed(() -> {
            // Answered, declined or ended meanwhile (or a newer push for the same call): leave it.
            if (RINGING.get(callId) != ringing) return;
            if (isShowing(ctx, "call:" + callId, CALL_NOTIFICATION_ID)) return;
            if (repostsLeft <= 0) {
                PushLog.add(ctx, "  call notification dropped by Android again: not shown");
                return;
            }
            PushLog.add(ctx, "  call notification dropped by Android: posting it again");
            post(ctx, "call:" + callId, CALL_NOTIFICATION_ID, n);
            keepRinging(ctx, callId, ringing, n, repostsLeft - 1);
        }, RING_RECHECK_MS);
    }

    private static boolean isShowing(Context ctx, String tag, int id) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return true;
        try {
            for (StatusBarNotification sbn : nm.getActiveNotifications()) {
                if (sbn.getId() == id && tag.equals(sbn.getTag())) return true;
            }
            return false;
        } catch (Exception e) {
            return true; // can't tell: don't ring twice
        }
    }

    /**
     * Turns the screen on for a ringing call, like a phone call. With "Full screen notifications"
     * allowed Android also opens the call screen; without it, the lit lock screen still shows the
     * call with Answer / Decline instead of ringing in the dark.
     */
    @SuppressWarnings("deprecation")
    private static void wakeScreen(Context ctx) {
        try {
            android.os.PowerManager pm = (android.os.PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
            if (pm == null || pm.isInteractive()) return;
            android.os.PowerManager.WakeLock wl = pm.newWakeLock(
                    android.os.PowerManager.SCREEN_BRIGHT_WAKE_LOCK | android.os.PowerManager.ACQUIRE_CAUSES_WAKEUP
                            | android.os.PowerManager.ON_AFTER_RELEASE, "hookme:incomingcall");
            wl.acquire(10_000);
        } catch (Exception e) {
            PushLog.add(ctx, "  could not wake the screen: " + e.getMessage());
        }
    }

    /** Stops a ringing call. missed=true (the caller hung up) leaves a "Missed call" notification. */
    /**
     * Decline from the phone (call screen or notification): stop ringing, tell the app if it's
     * running (it may be ringing too), and tell the server so the caller sees "declined" now.
     * Runs the network part on its own thread; onDone runs when it's finished.
     */
    static void declineCall(Context ctx, String callId, Runnable onDone) {
        Map<String, String> data = callId != null ? RINGING.get(callId) : null;
        cancelCall(ctx, callId, false);
        Map<String, String> ev = new HashMap<>();
        ev.put("type", "call_ended");
        ev.put("callId", callId == null ? "" : callId);
        ev.put("declinedHere", "1");
        HookPushPlugin.deliverPush(ev);
        final String token = data != null ? data.get("actionToken") : null;
        final Context app = ctx.getApplicationContext();
        if (token == null || token.isEmpty() || callId == null) {
            PushLog.add(app, "  declined (no token: the caller sees it when the call times out)");
            if (onDone != null) onDone.run();
            return;
        }
        new Thread(() -> {
            try {
                MessageActionReceiver.Result r = MessageActionReceiver.post(MessageActionReceiver.BACKEND_URL + "/push/call-decline",
                        new org.json.JSONObject().put("token", token).put("callId", callId).toString(), 10_000, 20_000);
                PushLog.add(app, "  decline sent to the caller: HTTP " + r.code);
            } catch (Exception e) {
                PushLog.add(app, "  decline not sent: " + e.getClass().getSimpleName());
            } finally {
                if (onDone != null) onDone.run();
            }
        }).start();
    }

    static void cancelCall(Context ctx, String callId, boolean missed) {
        SoundSettings.stop(ctx); // the ringtone the open app was playing, if any
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (callId == null || callId.isEmpty()) {
            for (String id : new ArrayList<>(RINGING.keySet())) cancelCall(ctx, id, missed);
            IncomingCallActivity.finishFor(null);
            return;
        }
        Map<String, String> data = RINGING.remove(callId);
        if (nm != null) nm.cancel("call:" + callId, CALL_NOTIFICATION_ID);
        IncomingCallActivity.finishFor(callId);
        if (missed && data != null && !"1".equals(data.get("test"))) {
            String name = nonEmpty(data.get("callerName"), "Someone");
            boolean isVideo = "video".equals(data.get("callType"));
            Map<String, String> chat = new HashMap<>(data);
            chat.put("type", "missed_call");
            showMessage(ctx, chat, "Missed " + (isVideo ? "video" : "voice") + " call", name + " tried to call you.");
        }
    }

    /** Messages, matches, likes and notices. One notification per chat, replaced by newer ones. */
    static void showMessage(Context ctx, Map<String, String> data, String title, String body) {
        if (!canNotify(ctx)) {
            PushLog.add(ctx, "  notification NOT shown: notifications are not allowed for the app");
            return;
        }
        ensureChannels(ctx);
        String type = nonEmpty(data.get("type"), "notice");
        boolean isChat = "new_message".equals(type) || "missed_call".equals(type);
        String matchId = data.get("matchId");
        String chatKey = data.get("callerId") != null ? data.get("callerId") : matchId;
        String tag = chatKey != null ? "chat:" + chatKey : "notice:" + type;
        String text = nonEmpty(body, "");
        PendingIntent open = PendingIntent.getActivity(ctx, tag.hashCode(), appIntent(ctx, data, "open"), piFlags());

        // Lock screen shows only that something arrived, not who or what (it is a dating app).
        Notification publicVersion = new NotificationCompat.Builder(ctx, isChat ? messagesChannel(ctx) : CH_GENERAL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setColor(ContextCompat.getColor(ctx, R.color.brand_crimson))
                .setContentTitle("Hook Me by Sam")
                .setContentText(isChat ? "New activity in your chats" : "You have a new notification")
                .build();

        NotificationCompat.Builder nb = new NotificationCompat.Builder(ctx, isChat ? messagesChannel(ctx) : CH_GENERAL)
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setColor(ContextCompat.getColor(ctx, R.color.brand_crimson))
                .setContentTitle(nonEmpty(title, "Hook Me by Sam"))
                .setContentText(text)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setCategory(isChat ? NotificationCompat.CATEGORY_MESSAGE : NotificationCompat.CATEGORY_SOCIAL)
                .setPriority(isChat ? NotificationCompat.PRIORITY_HIGH : NotificationCompat.PRIORITY_DEFAULT)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setPublicVersion(publicVersion)
                .setAutoCancel(true)
                .setContentIntent(open);
        if (isChat) {
            // Android 7 and older have no channels: the picked tone and buzz are set here.
            nb.setDefaults(NotificationCompat.DEFAULT_LIGHTS)
                    .setSound(SoundSettings.soundUri(ctx, SoundSettings.MESSAGE))
                    .setVibrate(SoundSettings.vibrate(ctx, SoundSettings.MESSAGE) ? SoundSettings.MESSAGE_VIBRATION : NO_VIBRATION);
        } else {
            nb.setDefaults(NotificationCompat.DEFAULT_ALL);
        }

        // App icon number: this chat's unread messages. Another message in a chat that already
        // has a notification adds one to its count (set by syncUnread or the previous message).
        if ("new_message".equals(type)) {
            int unread = 1;
            try {
                NotificationManager nm0 = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
                if (nm0 != null) for (StatusBarNotification sbn : nm0.getActiveNotifications()) {
                    if (sbn.getId() == MESSAGE_NOTIFICATION_ID && tag.equals(sbn.getTag())) { unread = Math.max(1, sbn.getNotification().number) + 1; break; }
                }
            } catch (Exception ignored) {}
            nb.setNumber(unread);
        }

        // Reply and Mark as read, like WhatsApp: only for a message that came with a token
        // from the server (newer servers), so an old push never shows buttons that can't work.
        String token = data.get("actionToken");
        if ("new_message".equals(type) && token != null && !token.isEmpty()) {
            addMessageActions(ctx, nb, tag, nonEmpty(title, "Hook Me by Sam"), token);
        }
        post(ctx, tag, MESSAGE_NOTIFICATION_ID, nb.build());
        PushLog.add(ctx, "  notification shown (" + type + ")");
    }

    private static void addMessageActions(Context ctx, NotificationCompat.Builder nb, String tag, String title, String token) {
        int req = tag.hashCode();
        Intent reply = new Intent(ctx, MessageActionReceiver.class).setAction(MessageActionReceiver.ACTION_REPLY)
                .putExtra(MessageActionReceiver.EXTRA_TOKEN, token)
                .putExtra(MessageActionReceiver.EXTRA_TAG, tag)
                .putExtra(MessageActionReceiver.EXTRA_TITLE, title);
        // The typed text is added to this intent by Android, so it has to be mutable.
        int replyFlags = PendingIntent.FLAG_UPDATE_CURRENT
                | (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S ? PendingIntent.FLAG_MUTABLE : 0);
        PendingIntent replyPi = PendingIntent.getBroadcast(ctx, req + 10, reply, replyFlags);
        androidx.core.app.RemoteInput input = new androidx.core.app.RemoteInput.Builder(MessageActionReceiver.KEY_REPLY_TEXT)
                .setLabel("Reply").build();
        NotificationCompat.Action replyAction = new NotificationCompat.Action.Builder(R.drawable.ic_stat_notify, "Reply", replyPi)
                .addRemoteInput(input)
                .setAllowGeneratedReplies(true)
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
                .setShowsUserInterface(false)
                .build();

        Intent read = new Intent(ctx, MessageActionReceiver.class).setAction(MessageActionReceiver.ACTION_READ)
                .putExtra(MessageActionReceiver.EXTRA_TOKEN, token)
                .putExtra(MessageActionReceiver.EXTRA_TAG, tag);
        PendingIntent readPi = PendingIntent.getBroadcast(ctx, req + 11, read, piFlags());
        NotificationCompat.Action readAction = new NotificationCompat.Action.Builder(R.drawable.ic_stat_notify, "Mark as read", readPi)
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MARK_AS_READ)
                .setShowsUserInterface(false)
                .build();
        // Mute: no more notifications from this chat for 8 hours (messages still arrive).
        Intent mute = new Intent(ctx, MessageActionReceiver.class).setAction(MessageActionReceiver.ACTION_MUTE)
                .putExtra(MessageActionReceiver.EXTRA_TOKEN, token)
                .putExtra(MessageActionReceiver.EXTRA_TAG, tag);
        PendingIntent mutePi = PendingIntent.getBroadcast(ctx, req + 12, mute, piFlags());
        NotificationCompat.Action muteAction = new NotificationCompat.Action.Builder(R.drawable.ic_stat_notify, "Mute", mutePi)
                .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_MUTE)
                .setShowsUserInterface(false)
                .build();
        nb.addAction(replyAction).addAction(readAction).addAction(muteAction);
    }

    /** After Reply: "Sending…", then "You: …", or "Not sent" with the reason. Quiet, no sound. */
    static void showReplyState(Context ctx, String tag, String title, String line, String error) {
        ensureChannels(ctx);
        Map<String, String> data = new HashMap<>();
        if (tag != null && tag.startsWith("chat:")) data.put("matchId", tag.substring(5));
        data.put("type", "new_message");
        PendingIntent open = PendingIntent.getActivity(ctx, tag.hashCode(), appIntent(ctx, data, "open"), piFlags());
        String text = error != null ? line + "\n" + error : line;
        Notification n = new NotificationCompat.Builder(ctx, messagesChannel(ctx))
                .setSmallIcon(R.drawable.ic_stat_notify)
                .setColor(ContextCompat.getColor(ctx, R.color.brand_crimson))
                .setContentTitle(nonEmpty(title, "Hook Me by Sam"))
                .setContentText(line)
                .setStyle(new NotificationCompat.BigTextStyle().bigText(text))
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setOnlyAlertOnce(true)
                .setSilent(true)
                .setAutoCancel(true)
                .setContentIntent(open)
                .build();
        post(ctx, tag, MESSAGE_NOTIFICATION_ID, n);
    }

    /**
     * The app icon's number (Samsung and other launchers add up the numbers on the app's
     * notifications). Called by the web app when it goes to the background, with every chat that
     * has unread messages: each gets one notification carrying its unread count. A chat that
     * already has one keeps it (only the number changes, quietly); a chat whose messages came in
     * while the app was open gets a quiet one (no sound, no pop-up); a chat read in the meantime
     * (here or on another device) loses its notification. So the icon shows the unread messages,
     * and goes down as chats are opened, like WhatsApp.
     */
    static void syncUnread(Context ctx, org.json.JSONArray chats) {
        if (!canNotify(ctx) || chats == null) return;
        ensureChannels(ctx);
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        Map<String, StatusBarNotification> active = new HashMap<>();
        try {
            for (StatusBarNotification sbn : nm.getActiveNotifications()) {
                if (sbn.getId() == MESSAGE_NOTIFICATION_ID && sbn.getTag() != null && sbn.getTag().startsWith("chat:")) active.put(sbn.getTag(), sbn);
            }
        } catch (Exception ignored) {}
        java.util.Set<String> unreadTags = new java.util.HashSet<>();
        java.util.Set<String> readTags = new java.util.HashSet<>(); // chats the app says are read
        for (int i = 0; i < chats.length(); i++) {
            org.json.JSONObject c = chats.optJSONObject(i);
            if (c == null) continue;
            String key = c.optString("key", "");
            int count = c.optInt("count", 0);
            if (key.isEmpty()) continue;
            String tag = "chat:" + key;
            if (count <= 0) { readTags.add(tag); continue; }
            unreadTags.add(tag);
            StatusBarNotification existing = active.get(tag);
            if (existing != null) {
                if (existing.getNotification().number == count) continue;
                try {
                    Notification n = Notification.Builder.recoverBuilder(ctx, existing.getNotification())
                            .setNumber(count).setOnlyAlertOnce(true).build();
                    post(ctx, tag, MESSAGE_NOTIFICATION_ID, n);
                } catch (Exception ignored) {}
                continue;
            }
            Map<String, String> data = new HashMap<>();
            data.put("type", "new_message");
            data.put("matchId", key);
            String partnerId = c.optString("partnerId", "");
            if (!partnerId.isEmpty()) data.put("fromUserId", partnerId);
            PendingIntent open = PendingIntent.getActivity(ctx, tag.hashCode(), appIntent(ctx, data, "open"), piFlags());
            String title = nonEmpty(c.optString("title", ""), "Hook Me by Sam");
            String text = count == 1 ? nonEmpty(c.optString("text", ""), "1 new message") : count + " new messages";
            Notification publicVersion = new NotificationCompat.Builder(ctx, messagesChannel(ctx))
                    .setSmallIcon(R.drawable.ic_stat_notify)
                    .setColor(ContextCompat.getColor(ctx, R.color.brand_crimson))
                    .setContentTitle("Hook Me by Sam")
                    .setContentText("New activity in your chats")
                    .build();
            Notification n = new NotificationCompat.Builder(ctx, messagesChannel(ctx))
                    .setSmallIcon(R.drawable.ic_stat_notify)
                    .setColor(ContextCompat.getColor(ctx, R.color.brand_crimson))
                    .setContentTitle(title)
                    .setContentText(text)
                    .setNumber(count)
                    .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                    .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                    .setPublicVersion(publicVersion)
                    .setSilent(true)
                    .setOnlyAlertOnce(true)
                    .setAutoCancel(true)
                    .setContentIntent(open)
                    .build();
            post(ctx, tag, MESSAGE_NOTIFICATION_ID, n);
        }
        // Read since (here or on another device): drop it. Only chats the app has loaded and
        // reports as read; anything it doesn't know about yet is left alone.
        for (String tag : active.keySet()) {
            if (readTags.contains(tag)) nm.cancel(tag, MESSAGE_NOTIFICATION_ID);
        }
        PushLog.add(ctx, "badge: " + unreadTags.size() + " unread chat(s)");
    }

    static void cancelChat(Context ctx, String chatKey) {
        if (chatKey == null) return;
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel("chat:" + chatKey, MESSAGE_NOTIFICATION_ID);
    }


    static boolean canUseFullScreen(Context ctx) {
        if (Build.VERSION.SDK_INT < 34) return true;
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        return nm == null || nm.canUseFullScreenIntent();
    }

    /** "on", "silent", "off" or "missing" for one of the app's notification channels. */
    static String channelState(Context ctx, String id) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return "n/a";
        NotificationManager nm = ctx.getSystemService(NotificationManager.class);
        NotificationChannel c = nm == null ? null : nm.getNotificationChannel(id);
        if (c == null) return "missing";
        int imp = c.getImportance();
        if (imp == NotificationManager.IMPORTANCE_NONE) return "off";
        if (imp < NotificationManager.IMPORTANCE_HIGH) return "no-popup(" + imp + ")";
        return c.getSound() == null ? "silent" : "on";
    }

    static boolean screenOn(Context ctx) {
        android.os.PowerManager pm = (android.os.PowerManager) ctx.getSystemService(Context.POWER_SERVICE);
        return pm != null && pm.isInteractive();
    }

    static boolean locked(Context ctx) {
        android.app.KeyguardManager km = (android.app.KeyguardManager) ctx.getSystemService(Context.KEYGUARD_SERVICE);
        return km != null && km.isKeyguardLocked();
    }

    static String nonEmpty(String v, String fallback) {
        return v == null || v.trim().isEmpty() ? fallback : v;
    }

}
