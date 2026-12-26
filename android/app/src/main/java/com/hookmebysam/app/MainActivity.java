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
import com.getcapacitor.JSObject;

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

    // ---- The floating call box (picture-in-picture), like WhatsApp ----
    // During a video call, leaving the app (Home, Recents, another app) shrinks the call into a
    // small box over everything else that can be dragged around. A tap on it opens the full call
    // again. The box is tall (9:16, a phone held upright); Android decides its exact size, and the
    // person can usually pinch it bigger or double-tap it on newer Android.

    /** A video call is connected: leaving the app shrinks it into the floating box. */
    static volatile boolean pipCall = false;

    /** The microphone is muted: the floating box shows Unmute instead of Mute. */
    static volatile boolean pipMuted = false;

    static void setPipMuted(boolean muted) {
        pipMuted = muted;
        MainActivity a = current.get();
        if (a != null) a.runOnUiThread(a::applyPipParams);
    }

    static void setPipCall(boolean on) {
        pipCall = on;
        if (!on) pipMuted = false;
        MainActivity a = current.get();
        if (a == null) return;
        a.runOnUiThread(() -> {
            a.applyPipParams();
            // The call ended while it was the floating box: close the box, like WhatsApp.
            if (!on && Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && a.isInPictureInPictureMode()) a.moveTaskToBack(false);
        });
    }

    private boolean pipSupported() {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.O
                && getPackageManager().hasSystemFeature(android.content.pm.PackageManager.FEATURE_PICTURE_IN_PICTURE);
    }

    @androidx.annotation.RequiresApi(api = Build.VERSION_CODES.O)
    private android.app.PictureInPictureParams pipParams() {
        android.app.PictureInPictureParams.Builder b = new android.app.PictureInPictureParams.Builder()
                .setAspectRatio(new android.util.Rational(9, 16));
        // Tapping the box shows Android's own full-screen and close buttons, plus these two.
        java.util.ArrayList<android.app.RemoteAction> actions = new java.util.ArrayList<>();
        if (pipCall) {
            actions.add(boxAction("mute", pipMuted ? R.drawable.ic_pip_mic_off : R.drawable.ic_pip_mic,
                    pipMuted ? "Unmute" : "Mute", 1));
            actions.add(boxAction("hangup", R.drawable.ic_call_end, "Hang up", 2));
        }
        b.setActions(actions);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            b.setAutoEnterEnabled(pipCall);
            b.setSeamlessResizeEnabled(false); // a video picture: no blurry stretch while it resizes
        }
        return b.build();
    }

    @androidx.annotation.RequiresApi(api = Build.VERSION_CODES.O)
    private android.app.RemoteAction boxAction(String what, int icon, String label, int requestCode) {
        Intent i = new Intent(CallBoxActionReceiver.ACTION)
                .setClass(this, CallBoxActionReceiver.class)
                .putExtra(CallBoxActionReceiver.EXTRA_WHAT, what);
        android.app.PendingIntent pi = android.app.PendingIntent.getBroadcast(this, requestCode, i,
                android.app.PendingIntent.FLAG_UPDATE_CURRENT | android.app.PendingIntent.FLAG_IMMUTABLE);
        return new android.app.RemoteAction(android.graphics.drawable.Icon.createWithResource(this, icon), label, label, pi);
    }

    private void applyPipParams() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || !pipSupported()) return;
        try { setPictureInPictureParams(pipParams()); } catch (Throwable ignored) { }
    }

    @Override
    protected void onUserLeaveHint() {
        super.onUserLeaveHint();
        // Android 12+ enters the box by itself (auto-enter). Older Android needs asking here.
        if (!pipCall || Build.VERSION.SDK_INT < Build.VERSION_CODES.O || Build.VERSION.SDK_INT >= Build.VERSION_CODES.S || !pipSupported()) return;
        try { enterPictureInPictureMode(pipParams()); } catch (Throwable ignored) { }
    }

    @Override
    public void onPictureInPictureModeChanged(boolean inPip, android.content.res.Configuration newConfig) {
        super.onPictureInPictureModeChanged(inPip, newConfig);
        removeResumeCover(false);
        PushLog.add(this, inPip ? "  call shrunk to the floating box" : "  call back to full screen");
        JSObject o = new JSObject();
        o.put("on", inPip);
        HookPushPlugin.emit("pictureInPicture", o);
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
        // The page runs in a process of its own, which Android closes when the phone is short of memory
        // (or it can crash). Unanswered, that closes the whole app: "Hook Me keeps stopping".
        getBridge().addWebViewListener(new com.getcapacitor.WebViewListener() {
            @Override
            public boolean onRenderProcessGone(android.webkit.WebView view, android.webkit.RenderProcessGoneDetail detail) {
                startAgain();
                return true;
            }
        });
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
        openPadiLink(getIntent());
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

    /** The page is gone for good: open the app afresh if it is on screen, or on the next tap if not. */
    private void startAgain() {
        PushLog.add(this, "  the page was closed by Android: starting again");
        boolean wasOnScreen = visible;
        lastFrame = null;
        if (callActive) callEnded(); // a call can't outlive its page
        pipCall = false;
        finish();
        if (wasOnScreen) {
            startActivity(new Intent(this, MainActivity.class)
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TASK));
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        handleCallIntent(intent);
        super.onNewIntent(intent);
        openPadiLink(intent);
    }

    /** hookmebysam.com links open in the app. A friend's "My padi says" link has its own page. */
    private void openPadiLink(Intent intent) {
        android.net.Uri link = intent == null ? null : intent.getData();
        if (link == null || !"https".equals(link.getScheme()) || !"/padi".equals(link.getPath())) return;
        String host = link.getHost(), code = link.getQueryParameter("c");
        if (!("hookmebysam.com".equals(host) || "www.hookmebysam.com".equals(host)) || code == null || !code.matches("[A-Za-z0-9]{12}")) return;
        intent.setData(null); // once
        if (callActive || getBridge() == null) return;
        webReady = true; // this page never says it is ready, so don't hold the logo for it
        getBridge().getWebView().loadUrl("https://hookmebysam.com/padi?c=" + code);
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
        keepLastFrame();
        super.onPause();
    }

    // ---- Coming back to the app shows the last screen at once, not black ----
    // Android's web view lets go of what it had drawn while another app is on screen, so coming
    // back showed a dark empty screen for a moment until it drew everything again. So: keep a
    // picture of the screen as the app leaves, show it the instant the app comes back, and take
    // it away (with a quick fade) once the web view has drawn the real screen again.
    private final Handler coverHandler = new Handler(Looper.getMainLooper());
    private final Handler copyHandler = new Handler(Looper.getMainLooper());
    private android.graphics.Bitmap lastFrame;
    private int lastFrameUiMode;
    private boolean stoppedSinceFrame;
    private android.graphics.drawable.BitmapDrawable resumeCover;
    private static final long COVER_MAX_MS = 1_500L;

    private android.webkit.WebView webViewOrNull() {
        try { return getBridge() != null ? getBridge().getWebView() : null; } catch (Exception e) { return null; }
    }

    private void keepLastFrame() {
        removeResumeCover(false); // leaving again straight away: picture the real screen
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O || callActive || pipCall || connectingView != null) { lastFrame = null; return; }
        final android.webkit.WebView wv = webViewOrNull();
        final android.view.Window w = getWindow();
        if (wv == null || w == null || w.peekDecorView() == null || wv.getWidth() == 0 || wv.getHeight() == 0) return;
        try {
            int[] at = new int[2];
            wv.getLocationInWindow(at);
            android.graphics.Rect area = new android.graphics.Rect(at[0], at[1], at[0] + wv.getWidth(), at[1] + wv.getHeight());
            // Half the memory of a full-colour picture, and it is on screen for only a moment.
            final android.graphics.Bitmap bmp = (lastFrame != null && !lastFrame.isRecycled()
                    && lastFrame.getWidth() == wv.getWidth() && lastFrame.getHeight() == wv.getHeight())
                    ? lastFrame
                    : android.graphics.Bitmap.createBitmap(wv.getWidth(), wv.getHeight(), android.graphics.Bitmap.Config.RGB_565);
            final int uiMode = getResources().getConfiguration().uiMode;
            lastFrame = null; // only a finished picture is used
            android.view.PixelCopy.request(w, area, bmp, result -> {
                if (result == android.view.PixelCopy.SUCCESS) {
                    lastFrame = bmp;
                    lastFrameUiMode = uiMode;
                }
            }, copyHandler);
        } catch (Throwable e) {
            lastFrame = null; // out of memory or not allowed here: come back as before
        }
    }

    private void showResumeCover() {
        final android.webkit.WebView wv = webViewOrNull();
        final android.graphics.Bitmap bmp = lastFrame;
        if (wv == null || bmp == null || bmp.isRecycled() || resumeCover != null) return;
        if (callActive || pipCall || connectingView != null || warming) return;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.N && isInPictureInPictureMode()) return;
        // A turned phone or a switch between light and dark: the old picture would be wrong.
        if (bmp.getWidth() != wv.getWidth() || bmp.getHeight() != wv.getHeight()
                || lastFrameUiMode != getResources().getConfiguration().uiMode) return;
        resumeCover = new android.graphics.drawable.BitmapDrawable(getResources(), bmp);
        resumeCover.setBounds(0, 0, wv.getWidth(), wv.getHeight());
        wv.getOverlay().add(resumeCover);
        final long shownAt = android.os.SystemClock.uptimeMillis();
        coverHandler.postDelayed(() -> removeResumeCover(false), COVER_MAX_MS);
        try {
            // Called once the web view's real screen is ready to draw; two frames later it is up.
            wv.postVisualStateCallback(shownAt, new android.webkit.WebView.VisualStateCallback() {
                @Override public void onComplete(long requestId) {
                    android.view.Choreographer.getInstance().postFrameCallback(t1 ->
                            android.view.Choreographer.getInstance().postFrameCallback(t2 -> removeResumeCover(true)));
                }
            });
        } catch (Throwable e) {
            coverHandler.postDelayed(() -> removeResumeCover(true), 250);
        }
    }

    private void removeResumeCover(boolean fade) {
        final android.graphics.drawable.BitmapDrawable cover = resumeCover;
        if (cover == null) return;
        resumeCover = null;
        coverHandler.removeCallbacksAndMessages(null);
        final android.webkit.WebView wv = webViewOrNull();
        if (wv == null) return;
        if (!fade) { wv.getOverlay().remove(cover); return; }
        android.animation.ValueAnimator a = android.animation.ValueAnimator.ofInt(255, 0);
        a.setDuration(140);
        a.addUpdateListener(v -> { cover.setAlpha((int) v.getAnimatedValue()); wv.invalidate(); });
        a.addListener(new android.animation.AnimatorListenerAdapter() {
            @Override public void onAnimationEnd(android.animation.Animator x) { wv.getOverlay().remove(cover); }
        });
        a.start();
    }

    @Override
    public void onStart() {
        super.onStart();
        if (stoppedSinceFrame) showResumeCover();
        stoppedSinceFrame = false;
    }

    @Override
    public boolean dispatchTouchEvent(android.view.MotionEvent ev) {
        // A tap must land on the real screen, never on the picture of it.
        if (resumeCover != null && ev.getActionMasked() == android.view.MotionEvent.ACTION_DOWN) removeResumeCover(false);
        return super.dispatchTouchEvent(ev);
    }

    @Override
    public void onTrimMemory(int level) {
        super.onTrimMemory(level);
        // The phone needs memory back: the picture goes (the app then comes back as before).
        if (level >= android.content.ComponentCallbacks2.TRIM_MEMORY_MODERATE && resumeCover == null) lastFrame = null;
    }

    @Override
    public void onLowMemory() {
        super.onLowMemory();
        if (resumeCover == null) lastFrame = null;
    }

    @Override
    public void onStop() {
        super.onStop();
        stoppedSinceFrame = true;
        visible = false;
        // Only an answered call may show over the lock screen; the rest of the app may not.
        // (During a call the screen turns off near the ear: that must not hide the call.)
        if (!callActive && Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) setShowWhenLocked(false);
    }
}
