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
        Map<String, String> data = message.getData();
        String type = data.get("type");
        if (type == null && message.getNotification() != null) type = "notice";
        if (type == null) return;

        if ("call_ended".equals(type)) {
            NotificationHelper.cancelCall(this, data.get("callId"), true);
            HookPushPlugin.deliverPush(data);
            return;
        }

        // App open on screen: the web app already shows calls and messages in-app.
        boolean isRealCall = "incoming_call".equals(type) && !"1".equals(data.get("test"));
        if (MainActivity.visible && (isRealCall || "new_message".equals(type))) {
            HookPushPlugin.deliverPush(data);
            return;
        }

        if ("incoming_call".equals(type)) {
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
    }

    @Override
    public void onNewToken(@NonNull String token) {
        HookPushPlugin.onNewToken(token);
    }
}
