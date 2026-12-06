package com.hookmebysam.app;

import androidx.annotation.NonNull;

import com.google.firebase.messaging.FirebaseMessagingService;
import com.google.firebase.messaging.RemoteMessage;

import java.util.Map;

/**
 * Receives every push for the app, including when it is closed. The server sends data-only,
 * high-priority messages so this runs immediately and builds the notification itself:
 * a ringing full-screen call, or a message notification.
 */
public class HookMessagingService extends FirebaseMessagingService {

    @Override
    public void onMessageReceived(@NonNull RemoteMessage message) {
        try {
            handle(message);
        } catch (Throwable t) {
            PushLog.add(this, "ERROR handling push: " + t.getClass().getSimpleName() + ": " + t.getMessage());
        }
    }

    private void handle(RemoteMessage message) {
        Map<String, String> data = message.getData();
        String type = data.get("type");
        if (type == null && message.getNotification() != null) type = "notice";
        if (type == null) return;
        PushLog.add(this, "received " + type + ("1".equals(data.get("test")) ? " (test)" : "")
                + " priority=" + priorityName(message) + " appOnScreen=" + MainActivity.visible);

        if ("call_ended".equals(type)) {
            NotificationHelper.cancelCall(this, data.get("callId"), true);
            HookPushPlugin.deliverPush(data);
            return;
        }

        // The message reached this phone: the sender's tick turns into two grey ticks.
        // Runs on this service's background thread, after the notification is up.
        final boolean reportDelivered = "new_message".equals(type) && !"1".equals(data.get("test"));

        // App open on screen: the web app already shows calls and messages in-app.
        boolean isRealCall = "incoming_call".equals(type) && !"1".equals(data.get("test"));
        if (MainActivity.visible && (isRealCall || "new_message".equals(type))) {
            HookPushPlugin.deliverPush(data);
            PushLog.add(this, "  app on screen: shown in the app, no system notification");
            if (reportDelivered) MessageActionReceiver.reportDelivered(this, data.get("actionToken"));
            return;
        }

        if ("new_message".equals(type) && "1".equals(data.get("silent"))) {
            // A chat the person muted: nothing on screen, but the sender still sees "delivered".
            PushLog.add(this, "  muted chat: no notification");
        } else if ("incoming_call".equals(type)) {
            NotificationHelper.showIncomingCall(this, data);
        } else {
            String title = data.get("title");
            String body = data.get("body");
            if (title == null && message.getNotification() != null) {
                title = message.getNotification().getTitle();
                body = message.getNotification().getBody();
            }
            NotificationHelper.showMessage(this, data, title, body);
        }
        HookPushPlugin.deliverPush(data);
        if (reportDelivered) MessageActionReceiver.reportDelivered(this, data.get("actionToken"));
    }

    private static String priorityName(RemoteMessage m) {
        int p = m.getPriority();
        int o = m.getOriginalPriority();
        String n = p == RemoteMessage.PRIORITY_HIGH ? "high" : p == RemoteMessage.PRIORITY_NORMAL ? "normal" : "unknown";
        return o != p ? n + " (sent " + (o == RemoteMessage.PRIORITY_HIGH ? "high" : "normal") + ", lowered by Android)" : n;
    }

    @Override
    public void onNewToken(@NonNull String token) {
        PushLog.add(this, "push token refreshed");
        HookPushPlugin.onNewToken(token);
    }
}
