package com.hookmebysam.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.TextureView;
import android.view.View;
import android.view.WindowManager;
import android.widget.ImageView;
import android.widget.TextView;

import androidx.activity.OnBackPressedCallback;
import androidx.appcompat.app.AppCompatActivity;

import java.lang.ref.WeakReference;
import java.util.Map;

/** The full-screen "incoming call" screen. Ringing comes from the call notification. */
public class IncomingCallActivity extends AppCompatActivity {

    private static WeakReference<IncomingCallActivity> current = new WeakReference<>(null);
    private final Handler handler = new Handler(Looper.getMainLooper());
    private Map<String, String> data;
    private String callId;
    /** Your own camera behind a video call while it rings (null for voice calls). */
    private CallSelfPreview selfPreview;
    private boolean leaving;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            setShowWhenLocked(true);
            setTurnScreenOn(true);
        } else {
            getWindow().addFlags(WindowManager.LayoutParams.FLAG_SHOW_WHEN_LOCKED
                    | WindowManager.LayoutParams.FLAG_TURN_SCREEN_ON);
        }
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        PushLog.add(this, "  call screen opened");
        setContentView(R.layout.activity_incoming_call);
        current = new WeakReference<>(this);
        bind(getIntent());

        findViewById(R.id.call_answer).setOnClickListener(v -> answer());
        findViewById(R.id.call_decline).setOnClickListener(v -> decline());
        // Back leaves the call ringing (like a phone); it does not decline it.
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                moveTaskToBack(true);
            }
        });
        handler.postDelayed(this::close, NotificationHelper.RING_TIMEOUT_MS);
        startPulse();
        if (getIntent().getBooleanExtra(EXTRA_AUTO_ANSWER, false)) answer();
        else warmAppBehind();
    }

    /** Brings this screen back in front of the app that was just started behind it. */
    static final String EXTRA_BACK_TO_FRONT = "hmbs_back_to_front";

    /** True when this screen started the app behind itself, so it must not be left on screen. */
    private boolean warmedApp;
    private boolean answered;

    /**
     * A closed app takes several seconds to open after Answer, and its camera and microphone are
     * slow to start. So while the phone rings, start the app behind this screen: by the time
     * Answer is tapped it is open, signed in and ready. Nothing is turned on until Answer.
     */
    private void warmAppBehind() {
        if ("1".equals(data.get("test")) || MainActivity.isRunning()) return;
        try {
            Intent warm = new Intent(this, MainActivity.class);
            warm.addFlags(Intent.FLAG_ACTIVITY_NO_ANIMATION);
            warm.putExtra(NotificationHelper.EXTRA_ACTION, MainActivity.ACTION_WARM);
            warmedApp = true;
            startActivity(warm);
            overridePendingTransition(0, 0);
            PushLog.add(this, "  starting the app while it rings");
        } catch (Exception e) {
            warmedApp = false;
            PushLog.add(this, "  could not start the app while it rings: " + e.getClass().getSimpleName());
        }
    }

    /** Called by the app once it has started behind this screen. */
    static boolean bringBackToFront(android.content.Context ctx) {
        IncomingCallActivity a = current.get();
        if (a == null || a.isFinishing()) return false;
        Intent back = new Intent(ctx, IncomingCallActivity.class);
        back.addFlags(Intent.FLAG_ACTIVITY_REORDER_TO_FRONT | Intent.FLAG_ACTIVITY_NO_ANIMATION);
        back.putExtra(EXTRA_BACK_TO_FRONT, true);
        ctx.startActivity(back);
        return true;
    }

    /** Leaves the screen; an app started only for this call goes back to the background with it. */
    private void close() {
        leaving = true;
        if (selfPreview != null) selfPreview.stop(null);
        if (warmedApp && !answered) moveTaskToBack(true);
        finish();
    }

    /** "Answer" on the ringing notification comes through this (lock-screen safe) screen. */
    static final String EXTRA_AUTO_ANSWER = "hmbs_auto_answer";

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent.getBooleanExtra(EXTRA_BACK_TO_FRONT, false)) { overridePendingTransition(0, 0); return; }
        setIntent(intent);
        bind(intent);
        if (intent.getBooleanExtra(EXTRA_AUTO_ANSWER, false)) answer();
    }

    private void bind(Intent intent) {
        data = NotificationHelper.extrasToMap(intent);
        callId = data.get("callId");
        boolean isVideo = "video".equals(data.get("callType"));
        boolean isTest = "1".equals(data.get("test"));
        ((TextView) findViewById(R.id.call_name)).setText(NotificationHelper.nonEmpty(data.get("callerName"), "Someone"));
        ((TextView) findViewById(R.id.call_kind)).setText(isTest
                ? "Test call · calls reach this phone"
                : (isVideo ? "Incoming video call" : "Incoming voice call"));
        View answerLabel = findViewById(R.id.call_answer_label);
        if (answerLabel instanceof TextView) ((TextView) answerLabel).setText(isTest ? "Open app" : "Answer");
        showInitial(isTest ? null : data.get("callerName"));
        loadCallerPhoto(data.get("callerPhoto"), 0);
        if (!isVideo && selfPreview != null) { selfPreview.release(); selfPreview = null; hideSelfPreview(); }
        if (isVideo && !isTest && selfPreview == null) {
            TextureView tv = findViewById(R.id.call_self_preview);
            selfPreview = new CallSelfPreview(this, tv, () -> runOnUiThread(this::showSelfPreview));
            // A new call reaching a screen that is already showing (onStart has run already).
            if (getLifecycle().getCurrentState().isAtLeast(androidx.lifecycle.Lifecycle.State.STARTED)) {
                handler.postDelayed(startPreview, 250);
            }
        }
    }

    /** Until the caller's photo arrives (or if they have none): their first letter, not the app logo. */
    private void showInitial(String name) {
        TextView initial = findViewById(R.id.call_initial);
        ImageView avatar = findViewById(R.id.call_avatar);
        String n = name == null ? "" : name.trim();
        if (n.isEmpty() || initial == null) return; // no name: the Hook Me logo stays
        initial.setText(n.substring(0, n.offsetByCodePoints(0, 1)).toUpperCase(java.util.Locale.ROOT));
        initial.setVisibility(View.VISIBLE);
        avatar.setVisibility(View.INVISIBLE);
    }

    /** The first picture from your camera has arrived: let it fill the screen. */
    private void showSelfPreview() {
        if (leaving || isFinishing()) return;
        findViewById(R.id.call_self_preview).animate().alpha(1f).setDuration(280).start();
        findViewById(R.id.call_bg).animate().alpha(0f).setDuration(280).start();
        findViewById(R.id.call_scrim).animate().alpha(0.55f).setDuration(280).start();
    }

    private void hideSelfPreview() {
        View tv = findViewById(R.id.call_self_preview);
        if (tv != null) { tv.animate().cancel(); tv.setAlpha(0f); }
        View scrim = findViewById(R.id.call_scrim);
        if (scrim != null) { scrim.animate().cancel(); scrim.setAlpha(1f); }
        View bg = findViewById(R.id.call_bg);
        if (bg != null && photoShown) bg.setAlpha(Build.VERSION.SDK_INT >= 31 ? 1f : 0.45f);
    }

    private final Runnable startPreview = () -> {
        // Upright only: a phone turned sideways would show the picture turned too.
        boolean upright = getResources().getConfiguration().orientation
                != android.content.res.Configuration.ORIENTATION_LANDSCAPE;
        if (selfPreview != null && upright && !leaving && !isFinishing()) selfPreview.start();
    };

    @Override
    protected void onStart() {
        super.onStart();
        // A moment after the screen shows, so the app starting behind it is not slowed down.
        if (selfPreview != null && !leaving) handler.postDelayed(startPreview, 250);
    }

    @Override
    protected void onStop() {
        handler.removeCallbacks(startPreview);
        // Left the screen while it rings (Home, Back): the camera goes off until it shows again.
        if (selfPreview != null && !leaving) { selfPreview.stop(null); hideSelfPreview(); }
        super.onStop();
    }

    private boolean photoShown;

    /** The caller's photo: round in the middle, and blurred behind everything (like a phone call). */
    private void loadCallerPhoto(String url, int attempt) {
        if (url == null || !url.startsWith("https://")) return;
        new Thread(() -> {
            try {
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                c.setConnectTimeout(6000);
                c.setReadTimeout(8000);
                byte[] bytes;
                try (java.io.InputStream in = c.getInputStream()) { bytes = readUpTo(in, 6 * 1024 * 1024); }
                finally { c.disconnect(); }
                android.graphics.Bitmap bmp = decodeSmall(bytes, 720);
                if (bmp == null) throw new java.io.IOException("not a picture");
                runOnUiThread(() -> {
                    if (isFinishing()) return;
                    photoShown = true;
                    ImageView avatar = findViewById(R.id.call_avatar);
                    View box = findViewById(R.id.call_avatar_box);
                    avatar.setImageBitmap(bmp);
                    avatar.setVisibility(View.VISIBLE);
                    View initial = findViewById(R.id.call_initial);
                    if (initial != null) initial.setVisibility(View.GONE);
                    box.setClipToOutline(true);
                    box.setOutlineProvider(new android.view.ViewOutlineProvider() {
                        @Override public void getOutline(View v, android.graphics.Outline o) { o.setOval(0, 0, v.getWidth(), v.getHeight()); }
                    });
                    ImageView bg = findViewById(R.id.call_bg);
                    bg.setImageBitmap(bmp);
                    if (findViewById(R.id.call_self_preview).getAlpha() > 0f) return; // your camera is showing
                    if (Build.VERSION.SDK_INT >= 31) {
                        bg.setRenderEffect(android.graphics.RenderEffect.createBlurEffect(60f, 60f, android.graphics.Shader.TileMode.CLAMP));
                        bg.animate().alpha(1f).setDuration(300).start();
                    } else {
                        bg.animate().alpha(0.45f).setDuration(300).start(); // no blur before Android 12: keep it faint
                    }
                });
            } catch (Exception | OutOfMemoryError e) {
                PushLog.add(this, "  caller photo not loaded: " + e.getClass().getSimpleName());
                // One more try a moment later (a slow network often answers the second time).
                if (attempt == 0) handler.postDelayed(() -> { if (!isFinishing()) loadCallerPhoto(url, 1); }, 1500);
            }
        }).start();
    }

    private static byte[] readUpTo(java.io.InputStream in, int max) throws java.io.IOException {
        java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int n;
        while ((n = in.read(buf)) > 0) {
            out.write(buf, 0, n);
            if (out.size() > max) throw new java.io.IOException("picture too big");
        }
        return out.toByteArray();
    }

    /** Decodes the picture no bigger than it needs to be (a huge photo would not fit in memory). */
    private static android.graphics.Bitmap decodeSmall(byte[] bytes, int maxSide) {
        android.graphics.BitmapFactory.Options o = new android.graphics.BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.length, o);
        if (o.outWidth <= 0 || o.outHeight <= 0) return null;
        int sample = 1;
        while (Math.max(o.outWidth, o.outHeight) / (sample * 2) >= maxSide) sample *= 2;
        o = new android.graphics.BitmapFactory.Options();
        o.inSampleSize = sample;
        return android.graphics.BitmapFactory.decodeByteArray(bytes, 0, bytes.length, o);
    }

    /** A gentle pulse around the photo while it rings. */
    private void startPulse() {
        View pulse = findViewById(R.id.call_pulse);
        if (pulse == null) return;
        android.animation.ObjectAnimator sx = android.animation.ObjectAnimator.ofFloat(pulse, "scaleX", 0.78f, 1.0f);
        android.animation.ObjectAnimator sy = android.animation.ObjectAnimator.ofFloat(pulse, "scaleY", 0.78f, 1.0f);
        android.animation.ObjectAnimator a = android.animation.ObjectAnimator.ofFloat(pulse, "alpha", 0.9f, 0f);
        for (android.animation.ObjectAnimator o : new android.animation.ObjectAnimator[]{sx, sy, a}) {
            o.setRepeatCount(android.animation.ValueAnimator.INFINITE);
            o.setDuration(1400);
        }
        android.animation.AnimatorSet set = new android.animation.AnimatorSet();
        set.playTogether(sx, sy, a);
        set.start();
    }

    private void answer() {
        if (answered) return; // a double tap must not open the call twice
        PushLog.add(this, "  answered on the call screen" + (MainActivity.isRunning() ? " (app already open)" : ""));
        answered = true;
        leaving = true;
        NotificationHelper.cancelCall(this, callId, false);
        handler.removeCallbacks(startPreview);
        // The call needs the camera: let go of it first (only a moment) so the call can take it.
        if (selfPreview != null) selfPreview.stop(this::openAppForCall);
        else openAppForCall();
    }

    private void openAppForCall() {
        boolean isTest = "1".equals(data.get("test"));
        Intent open = NotificationHelper.appIntent(this, data, isTest ? "open" : "answer");
        if (!isTest) MainActivity.prepareForAnsweredCall();
        try {
            startActivity(open);
            PushLog.add(this, "  opening the app to connect");
        } catch (Exception e) {
            PushLog.add(this, "  ERROR opening the app: " + e.getClass().getSimpleName() + ": " + e.getMessage());
        }
        finish();
    }

    private void decline() {
        if (answered || leaving) return;
        leaving = true;
        handler.removeCallbacks(startPreview);
        if (selfPreview != null) selfPreview.stop(null);
        PushLog.add(this, "  declined on the call screen");
        NotificationHelper.declineCall(this, callId, null);
        // The call screen shares the app's task: go back to whatever was on screen before.
        moveTaskToBack(true);
        finish();
    }

    /** Closes the screen when the caller hangs up (callId null closes any). */
    static void finishFor(String callId) {
        IncomingCallActivity a = current.get();
        if (a == null) return;
        if (callId == null || callId.equals(a.callId)) a.runOnUiThread(a::close);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (selfPreview != null) selfPreview.release();
        if (current.get() == this) current = new WeakReference<>(null);
        super.onDestroy();
    }
}
