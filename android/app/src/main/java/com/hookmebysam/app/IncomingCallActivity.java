package com.hookmebysam.app;

import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.view.View;
import android.view.WindowManager;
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
        handler.postDelayed(this::finish, NotificationHelper.RING_TIMEOUT_MS);
        if (getIntent().getBooleanExtra(EXTRA_AUTO_ANSWER, false)) answer();
    }

    /** "Answer" on the ringing notification comes through this (lock-screen safe) screen. */
    static final String EXTRA_AUTO_ANSWER = "hmbs_auto_answer";

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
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
    }

    private void answer() {
        PushLog.add(this, "  answered on the call screen");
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
        NotificationHelper.cancelCall(this, callId, false);
        // The call screen shares the app's task: go back to whatever was on screen before.
        moveTaskToBack(true);
        finish();
    }

    /** Closes the screen when the caller hangs up (callId null closes any). */
    static void finishFor(String callId) {
        IncomingCallActivity a = current.get();
        if (a == null) return;
        if (callId == null || callId.equals(a.callId)) a.runOnUiThread(a::finish);
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacksAndMessages(null);
        if (current.get() == this) current = new WeakReference<>(null);
        super.onDestroy();
    }
}
