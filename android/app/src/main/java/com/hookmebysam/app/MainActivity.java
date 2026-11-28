package com.hookmebysam.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;

import com.getcapacitor.BridgeActivity;

import java.lang.ref.WeakReference;

public class MainActivity extends BridgeActivity {

    /** True while the app is on screen and in use; the web app then handles calls and messages itself. */
    static volatile boolean visible = false;

    /** A call answered from the lock screen is in progress: keep showing over the lock screen. */
    static volatile boolean callActive = false;

    private static WeakReference<MainActivity> current = new WeakReference<>(null);

    /**
     * Before the app is brought to the front for an answered call: let it show over the lock
     * screen, so answering never asks to unlock (Android checks this when the app comes forward).
     */
    static void prepareForAnsweredCall() {
        callActive = true;
        MainActivity a = current.get();
        if (a != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            a.setShowWhenLocked(true);
            a.setTurnScreenOn(true);
        }
    }

    /** The call ended: the app goes back to being hidden behind the lock screen. */
    static void callEnded() {
        callActive = false;
        MainActivity a = current.get();
        if (a != null && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            a.runOnUiThread(() -> {
                a.setShowWhenLocked(false);
                a.setTurnScreenOn(false);
            });
        }
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        current = new WeakReference<>(this);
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
        callActive = true;
        NotificationHelper.cancelCall(this, intent.getStringExtra("callId"), false);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
    }

    // "On screen" means resumed: locking the phone pauses the app at once, but some phones
    // delay onStop, which made a call to a locked phone look like it was to an open app.
    @Override
    public void onResume() {
        super.onResume();
        visible = true;
    }

    @Override
    public void onPause() {
        visible = false;
        super.onPause();
    }

    @Override
    public void onStop() {
        super.onStop();
        visible = false;
        // Only an answered call may show over the lock screen; the rest of the app may not.
        // (During a call the screen turns off near the ear: that must not hide the call.)
        if (!callActive && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) setShowWhenLocked(false);
    }
}
