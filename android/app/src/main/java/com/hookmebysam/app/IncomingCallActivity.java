package com.hookmebysam.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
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
        loadCallerPhoto(data.get("callerPhoto"));
    }

    /** The caller's photo: round in the middle, and blurred behind everything (like a phone call). */
    private void loadCallerPhoto(String url) {
        if (url == null || !url.startsWith("https://")) return;
        new Thread(() -> {
            try {
                java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(url).openConnection();
                c.setConnectTimeout(6000);
                c.setReadTimeout(8000);
                android.graphics.Bitmap bmp = android.graphics.BitmapFactory.decodeStream(c.getInputStream());
                c.disconnect();
                if (bmp == null) return;
                runOnUiThread(() -> {
                    if (isFinishing()) return;
                    ImageView avatar = findViewById(R.id.call_avatar);
                    View box = findViewById(R.id.call_avatar_box);
                    avatar.setImageBitmap(bmp);
                    box.setClipToOutline(true);
                    box.setOutlineProvider(new android.view.ViewOutlineProvider() {
                        @Override public void getOutline(View v, android.graphics.Outline o) { o.setOval(0, 0, v.getWidth(), v.getHeight()); }
                    });
                    ImageView bg = findViewById(R.id.call_bg);
                    bg.setImageBitmap(bmp);
                    if (Build.VERSION.SDK_INT >= 31) {
                        bg.setRenderEffect(android.graphics.RenderEffect.createBlurEffect(60f, 60f, android.graphics.Shader.TileMode.CLAMP));
                        bg.animate().alpha(1f).setDuration(300).start();
                    } else {
                        bg.animate().alpha(0.45f).setDuration(300).start(); // no blur before Android 12: keep it faint
                    }
                });
            } catch (Exception e) {
                PushLog.add(this, "  caller photo not loaded: " + e.getClass().getSimpleName());
            }
        }).start();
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
        PushLog.add(this, "  answered on the call screen" + (MainActivity.isRunning() ? " (app already open)" : ""));
        answered = true;
        NotificationHelper.cancelCall(this, callId, false);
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
        if (current.get() == this) current = new WeakReference<>(null);
        super.onDestroy();
    }
}
