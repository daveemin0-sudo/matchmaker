package com.hookmebysam.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    /** True while the app is on screen; the web app then handles calls and messages itself. */
    static volatile boolean visible = false;

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(HookPushPlugin.class);
        // Before super: the plugin hands the intent to the web app and then clears it.
        handleCallIntent(getIntent());
        super.onCreate(savedInstanceState);
        NotificationHelper.ensureChannels(this);
    }

    @Override
    protected void onNewIntent(Intent intent) {
        handleCallIntent(intent);
        super.onNewIntent(intent);
    }

    /** Answering from the lock screen: show the call over it and stop the ringing. */
    private void handleCallIntent(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra(NotificationHelper.EXTRA_ACTION);
        if (!"answer".equals(action)) return;
        NotificationHelper.cancelCall(this, intent.getStringExtra("callId"), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
    }

    @Override
    public void onStart() {
        super.onStart();
        visible = true;
    }

    @Override
    public void onStop() {
        super.onStop();
        visible = false;
        // Only an answered call may show over the lock screen; the rest of the app may not.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) setShowWhenLocked(false);
    }
}
