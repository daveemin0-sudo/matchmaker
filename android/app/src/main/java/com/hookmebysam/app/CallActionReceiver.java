package com.hookmebysam.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/** "Decline" on the ringing notification: stop ringing, close the call screen, tell the caller. */
public class CallActionReceiver extends BroadcastReceiver {
    static final String ACTION_DECLINE = "com.hookmebysam.app.DECLINE_CALL";

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!ACTION_DECLINE.equals(intent.getAction())) return;
        final PendingResult pending = goAsync();
        NotificationHelper.declineCall(context, intent.getStringExtra("callId"), pending::finish);
    }
}
