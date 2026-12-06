package com.hookmebysam.app;

import android.app.NotificationManager;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.os.Bundle;

import androidx.core.app.RemoteInput;

import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;

/**
 * Reply and Mark as read, straight from a message notification, like WhatsApp. The app may be
 * closed, so this talks to the server itself using the token the server put in the push for
 * this one chat (see /push/reply and /push/read).
 */
public class MessageActionReceiver extends BroadcastReceiver {

    static final String ACTION_REPLY = "com.hookmebysam.app.REPLY";
    static final String ACTION_READ = "com.hookmebysam.app.MARK_READ";
    static final String KEY_REPLY_TEXT = "hmbs_reply_text";
    static final String EXTRA_TOKEN = "actionToken";
    static final String EXTRA_TAG = "notifTag";
    static final String EXTRA_TITLE = "notifTitle";
    static final String BACKEND_URL = "https://matchmaker-viwb.onrender.com";

    @Override
    public void onReceive(Context ctx, Intent intent) {
        final String action = intent.getAction();
        final String token = intent.getStringExtra(EXTRA_TOKEN);
        final String tag = intent.getStringExtra(EXTRA_TAG);
        final String title = intent.getStringExtra(EXTRA_TITLE);
        if (token == null || tag == null) return;
        final Context app = ctx.getApplicationContext();

        String text = null;
        if (ACTION_REPLY.equals(action)) {
            Bundle results = RemoteInput.getResultsFromIntent(intent);
            CharSequence cs = results == null ? null : results.getCharSequence(KEY_REPLY_TEXT);
            text = cs == null ? "" : cs.toString().trim();
            if (text.isEmpty()) return;
            // Stop the reply spinner straight away and show what is happening.
            NotificationHelper.showReplyState(app, tag, title, "Sending: " + text, null);
        } else if (ACTION_READ.equals(action)) {
            cancel(app, tag); // feels instant; the server catches up in the background
        } else {
            return;
        }

        final String replyText = text;
        final PendingResult pending = goAsync();
        new Thread(() -> {
            try {
                JSONObject body = new JSONObject().put("token", token);
                if (replyText != null) body.put("text", replyText);
                String path = replyText != null ? "/push/reply" : "/push/read";
                Result r = post(BACKEND_URL + path, body.toString());
                PushLog.add(app, (replyText != null ? "notification reply" : "notification mark read") + ": HTTP " + r.code);
                if (replyText != null) {
                    if (r.ok) {
                        NotificationHelper.showReplyState(app, tag, title, "You: " + replyText, null);
                        // Gone after a moment, like WhatsApp once the reply is sent.
                        try { Thread.sleep(1500); } catch (InterruptedException ignored) {}
                        cancel(app, tag);
                    } else {
                        NotificationHelper.showReplyState(app, tag, title, "Not sent: " + replyText,
                                r.error != null ? r.error : "Couldn't send. Tap to open the chat.");
                    }
                }
            } catch (Exception e) {
                PushLog.add(app, "notification action failed: " + e.getMessage());
                if (replyText != null) {
                    NotificationHelper.showReplyState(app, tag, title, "Not sent: " + replyText, "No connection. Tap to open the chat.");
                }
            } finally {
                pending.finish();
            }
        }).start();
    }

    private static void cancel(Context ctx, String tag) {
        NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(tag, NotificationHelper.MESSAGE_NOTIFICATION_ID);
    }

    private static final class Result {
        boolean ok; int code; String error;
    }

    private static Result post(String url, String json) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        // The free server can take a while to wake up; stay inside Android's time for a receiver.
        c.setConnectTimeout(15_000);
        c.setReadTimeout(40_000);
        c.setRequestMethod("POST");
        c.setDoOutput(true);
        c.setRequestProperty("Content-Type", "application/json");
        try (OutputStream os = c.getOutputStream()) { os.write(json.getBytes(StandardCharsets.UTF_8)); }
        Result r = new Result();
        r.code = c.getResponseCode();
        r.ok = r.code >= 200 && r.code < 300;
        if (!r.ok) {
            try (InputStream is = c.getErrorStream()) {
                if (is != null) {
                    byte[] buf = new byte[4096];
                    int n = is.read(buf);
                    if (n > 0) r.error = new JSONObject(new String(buf, 0, n, StandardCharsets.UTF_8)).optString("error", null);
                }
            } catch (Exception ignored) {}
        }
        c.disconnect();
        return r;
    }
}
