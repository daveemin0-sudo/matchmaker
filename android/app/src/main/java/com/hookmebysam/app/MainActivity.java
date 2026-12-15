package com.hookmebysam.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.LayoutInflater;
import android.view.View;
import android.view.ViewGroup;
import android.widget.TextView;

import com.getcapacitor.BridgeActivity;

import java.lang.ref.WeakReference;
import java.util.Map;

public class MainActivity extends BridgeActivity {

    /** The web app has drawn its first real screen (Discover or sign in): the logo can go. */
    static volatile boolean webReady = false;
    private static final long SPLASH_MAX_MS = 5_000L;

    /** True while the app is on screen and in use; the web app then handles calls and messages itself. */
    static volatile boolean visible = false;

    /** A call answered from the lock screen is in progress: keep showing over the lock screen. */
    static volatile boolean callActive = false;

    private static WeakReference<MainActivity> current = new WeakReference<>(null);

    /** The app was started behind a ringing call screen, so it is ready when the call is answered. */
    static final String ACTION_WARM = "warm";
    private boolean warming;

    static boolean isRunning() {
        MainActivity a = current.get();
        return a != null && !a.isFinishing();
    }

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
        if (a == null) return;
        a.runOnUiThread(() -> {
            a.hideConnecting();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
                a.setShowWhenLocked(false);
                a.setTurnScreenOn(false);
            }
        });
    }

    /** The web app's own call screen is up: remove the "Connecting…" cover. */
    static void hideConnectingScreen() {
        MainActivity a = current.get();
        if (a != null) a.runOnUiThread(a::hideConnecting);
    }

    private static final long CONNECTING_MAX_MS = 30_000L;
    private final Handler ui = new Handler(Looper.getMainLooper());
    private View connectingView;
    private Map<String, String> pendingConnecting;

    /**
     * The instant a call is answered: a call screen with the caller's name and "Connecting…",
     * over the app while it loads, signs in and connects (a few seconds from a closed app).
     */
    private void showConnecting(Map<String, String> data) {
        if (getWindow() == null) return;
        if (connectingView == null) {
            connectingView = LayoutInflater.from(this).inflate(R.layout.call_connecting, null, false);
            addContentView(connectingView, new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        }
        connectingView.setVisibility(View.VISIBLE);
        connectingView.bringToFront();
        ((TextView) connectingView.findViewById(R.id.connecting_name)).setText(NotificationHelper.nonEmpty(data.get("callerName"), "Your match"));
        boolean isVideo = "video".equals(data.get("callType"));
        ((TextView) connectingView.findViewById(R.id.connecting_kind)).setText(isVideo ? "Connecting video call…" : "Connecting…");
        connectingView.findViewById(R.id.connecting_end).setOnClickListener(v -> {
            PushLog.add(this, "  ended on the Connecting screen");
            HookPushPlugin.deliverAction(data, "hangup");
            callEnded();
        });
        ui.removeCallbacksAndMessages(null);
        ui.postDelayed(this::hideConnecting, CONNECTING_MAX_MS);
        PushLog.add(this, "  connecting screen shown");
    }

    void hideConnecting() {
        ui.removeCallbacksAndMessages(null);
        if (connectingView != null && connectingView.getParent() instanceof ViewGroup) {
            ((ViewGroup) connectingView.getParent()).removeView(connectingView);
        }
        connectingView = null;
    }

    @Override
    public void onCreate(Bundle savedInstanceState) {
        // Keep the logo up until the web app has drawn Discover (or sign in), so opening the app
        // goes straight from the logo to the app: no blank page, no empty background in between.
        // Never longer than SPLASH_MAX_MS, and never when answering a call.
        webReady = false;
        final long splashUntil = android.os.SystemClock.uptimeMillis() + SPLASH_MAX_MS;
        androidx.core.splashscreen.SplashScreen.installSplashScreen(this).setKeepOnScreenCondition(() ->
                !webReady && !callActive && pendingConnecting == null && android.os.SystemClock.uptimeMillis() < splashUntil);
        current = new WeakReference<>(this);
        registerPlugin(HookPushPlugin.class);
        registerPlugin(HookBillingPlugin.class);
        // Before super: the plugin hands the intent to the web app and then clears it.
        handleCallIntent(getIntent());
        super.onCreate(savedInstanceState);
        // An app, not a web page: no pinch or double-tap zoom anywhere (photos zoom in their own viewers).
        try {
            android.webkit.WebSettings ws = getBridge().getWebView().getSettings();
            ws.setSupportZoom(false);
            ws.setBuiltInZoomControls(false);
            ws.setDisplayZoomControls(false);
        } catch (Exception ignored) {}
        // Back (the button or the edge-swipe gesture) belongs to the app: close what's open, go
        // back a screen, and only from Discover leave, by going to the background (like WhatsApp)
        // rather than closing. Before, Android just closed the app from any screen.
        getOnBackPressedDispatcher().addCallback(this, new androidx.activity.OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                android.webkit.WebView wv = getBridge() != null ? getBridge().getWebView() : null;
                if (wv == null) { moveTaskToBack(true); return; }
                // The page answers "true" (handled) or "false:<screen>" (nothing to go back to).
                // Each press is written to the push log (Settings > Calls on this phone) so a
                // Back that leaves the app can be traced.
                wv.evaluateJavascript("(function(){try{if(!window.hmbsHandleBack)return 'nohandler';var r=window.hmbsHandleBack();return r===true?'true':'false:'+((typeof appState!=='undefined'&&appState.currentScreen)||'')}catch(e){return 'error:'+e.message}})()", value -> {
                    String v = value == null ? "null" : value.replace("\"", "");
                    PushLog.add(MainActivity.this, "back: " + v);
                    if (!"true".equals(v)) moveTaskToBack(true);
                });
            }
        });
        NotificationHelper.ensureChannels(this);
        if (pendingConnecting != null) {
            showConnecting(pendingConnecting);
            pendingConnecting = null;
        }
        if (warming) {
            warming = false;
            // Loading goes on behind the call screen, which comes back in front at once.
            if (!IncomingCallActivity.bringBackToFront(this)) moveTaskToBack(true);
            overridePendingTransition(0, 0);
        }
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
        if (action != null) PushLog.add(this, "  app received: " + action);
        if (ACTION_WARM.equals(action)) {
            intent.removeExtra(NotificationHelper.EXTRA_ACTION); // nothing for the web app to do
            // Only for the moment it takes to start: the call screen then covers it again.
            warming = true;
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) setShowWhenLocked(true);
            return;
        }
        if (!"answer".equals(action)) return;
        callActive = true;
        NotificationHelper.cancelCall(this, intent.getStringExtra("callId"), false);
        Map<String, String> data = NotificationHelper.extrasToMap(intent);
        if (bridge != null && getWindow() != null && getWindow().peekDecorView() != null) showConnecting(data);
        else pendingConnecting = data;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        }
        // Without microphone permission the call cannot start, and Android's permission
        // request cannot show over the lock screen: ask to unlock so it can be seen.
        if (androidx.core.content.ContextCompat.checkSelfPermission(this, android.Manifest.permission.RECORD_AUDIO)
                != android.content.pm.PackageManager.PERMISSION_GRANTED && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            PushLog.add(this, "  microphone not allowed yet: asking to unlock");
            android.app.KeyguardManager km = (android.app.KeyguardManager) getSystemService(KEYGUARD_SERVICE);
            if (km != null && km.isKeyguardLocked()) km.requestDismissKeyguard(this, null);
        }
    }

    // "On screen" means resumed: locking the phone pauses the app at once, but some phones
    // delay onStop, which made a call to a locked phone look like it was to an open app.
    @Override
    public void onDestroy() {
        ui.removeCallbacksAndMessages(null);
        if (current.get() == this) current = new WeakReference<>(null);
        super.onDestroy();
    }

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
