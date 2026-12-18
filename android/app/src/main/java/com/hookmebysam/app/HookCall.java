package com.hookmebysam.app;

import android.Manifest;
import android.annotation.SuppressLint;
import android.content.ComponentName;
import android.content.Context;
import android.content.pm.PackageManager;
import android.media.AudioAttributes;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.telecom.Connection;
import android.telecom.DisconnectCause;
import android.telecom.PhoneAccount;
import android.telecom.PhoneAccountHandle;
import android.telecom.TelecomManager;
import android.telecom.VideoProfile;

import androidx.annotation.RequiresApi;

import com.getcapacitor.JSObject;

/**
 * Tells Android that a Hook Me by Sam call is a real call, like WhatsApp does. Android then puts
 * another app's call on hold when ours starts (if that app supports hold, otherwise it ends it),
 * and puts ours on hold when another call is answered. It also takes the phone's sound for the
 * call (audio focus), so music and videos pause.
 *
 * The call is registered once it is connected: ringing still uses the app's own call screen and
 * notification. Android 8 and newer only; older phones keep working as before.
 */
final class HookCall {
    private HookCall() {}

    static final String EXTRA_CALL_ID = "hookCallId";
    static final String EXTRA_NAME = "hookCallName";
    static final String EXTRA_VIDEO = "hookCallVideo";
    private static final String ACCOUNT_ID = "hookmebysam_calls";
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private static Conn current;
    private static String currentCallId;
    private static boolean accountRegistered;
    private static Object focusRequest; // AudioFocusRequest on Android 8+
    private static final AudioManager.OnAudioFocusChangeListener FOCUS_LISTENER = change -> { };

    static PhoneAccountHandle handle(Context ctx) {
        return new PhoneAccountHandle(new ComponentName(ctx, HookConnectionService.class), ACCOUNT_ID);
    }

    /** The call connected (or turned into a video call). Safe to call more than once per call. */
    @SuppressLint("MissingPermission") // checked just below; MANAGE_OWN_CALLS is granted at install
    static void start(Context ctx, String callId, String name, boolean video, boolean outgoing) {
        final Context app = ctx.getApplicationContext();
        requestFocus(app);
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return;
        if (app.checkSelfPermission(Manifest.permission.MANAGE_OWN_CALLS) != PackageManager.PERMISSION_GRANTED) return;
        if (callId == null || callId.isEmpty()) callId = "call";
        synchronized (HookCall.class) {
            if (callId.equals(currentCallId)) {
                if (current != null) current.setVideoState(video ? VideoProfile.STATE_BIDIRECTIONAL : VideoProfile.STATE_AUDIO_ONLY);
                return;
            }
            if (current != null) endCurrent(DisconnectCause.LOCAL);
            currentCallId = callId;
        }
        try {
            TelecomManager tm = (TelecomManager) app.getSystemService(Context.TELECOM_SERVICE);
            if (tm == null) return;
            registerAccount(app, tm);
            Bundle extras = new Bundle();
            extras.putString(EXTRA_CALL_ID, callId);
            extras.putString(EXTRA_NAME, name == null || name.isEmpty() ? "Hook Me by Sam" : name);
            extras.putBoolean(EXTRA_VIDEO, video);
            Uri address = Uri.fromParts("hookme", callId, null);
            PhoneAccountHandle h = handle(app);
            if (outgoing) {
                Bundle place = new Bundle();
                place.putParcelable(TelecomManager.EXTRA_PHONE_ACCOUNT_HANDLE, h);
                place.putBundle(TelecomManager.EXTRA_OUTGOING_CALL_EXTRAS, extras);
                if (video) place.putInt(TelecomManager.EXTRA_START_CALL_WITH_VIDEO_STATE, VideoProfile.STATE_BIDIRECTIONAL);
                tm.placeCall(address, place);
            } else {
                extras.putParcelable(TelecomManager.EXTRA_INCOMING_CALL_ADDRESS, address);
                if (video) extras.putInt(TelecomManager.EXTRA_INCOMING_VIDEO_STATE, VideoProfile.STATE_BIDIRECTIONAL);
                Bundle add = new Bundle();
                add.putParcelable(TelecomManager.EXTRA_INCOMING_CALL_ADDRESS, address);
                add.putBundle(TelecomManager.EXTRA_INCOMING_CALL_EXTRAS, extras);
                if (video) add.putInt(TelecomManager.EXTRA_INCOMING_VIDEO_STATE, VideoProfile.STATE_BIDIRECTIONAL);
                tm.addNewIncomingCall(h, add);
            }
            PushLog.add(app, "  call registered with the phone (" + (outgoing ? "outgoing" : "incoming") + ")");
        } catch (Exception e) {
            // No harm done: the call itself carries on as before.
            PushLog.add(app, "  call not registered with the phone: " + e.getClass().getSimpleName());
            synchronized (HookCall.class) { if (current == null) currentCallId = null; }
        }
    }

    /** The call ended in the app. */
    static void end(Context ctx) {
        synchronized (HookCall.class) {
            if (current != null) endCurrent(DisconnectCause.LOCAL);
            currentCallId = null;
        }
        abandonFocus(ctx.getApplicationContext());
    }

    private static void endCurrent(int cause) {
        Conn c = current;
        current = null;
        if (c == null) return;
        try {
            c.setDisconnected(new DisconnectCause(cause));
            c.destroy();
        } catch (Exception ignored) { }
    }

    @RequiresApi(api = Build.VERSION_CODES.O)
    private static void registerAccount(Context ctx, TelecomManager tm) {
        if (accountRegistered) return;
        PhoneAccount account = PhoneAccount.builder(handle(ctx), "Hook Me by Sam")
                .setCapabilities(PhoneAccount.CAPABILITY_SELF_MANAGED | PhoneAccount.CAPABILITY_VIDEO_CALLING
                        | PhoneAccount.CAPABILITY_SUPPORTS_VIDEO_CALLING)
                .setSupportedUriSchemes(java.util.Collections.singletonList("hookme"))
                .build();
        tm.registerPhoneAccount(account);
        accountRegistered = true;
    }

    /** Made by HookConnectionService when Android accepts the call. */
    @RequiresApi(api = Build.VERSION_CODES.O)
    static Connection create(Context ctx, android.telecom.ConnectionRequest request, boolean outgoing) {
        Bundle extras = request.getExtras() != null ? request.getExtras() : new Bundle();
        Bundle inner = extras.getBundle(outgoing ? TelecomManager.EXTRA_OUTGOING_CALL_EXTRAS : TelecomManager.EXTRA_INCOMING_CALL_EXTRAS);
        if (inner != null) extras = inner;
        String callId = extras.getString(EXTRA_CALL_ID, "call");
        Conn c = new Conn(ctx.getApplicationContext(), callId);
        c.setConnectionProperties(Connection.PROPERTY_SELF_MANAGED);
        c.setConnectionCapabilities(Connection.CAPABILITY_HOLD | Connection.CAPABILITY_SUPPORT_HOLD | Connection.CAPABILITY_MUTE);
        c.setAudioModeIsVoip(true);
        c.setCallerDisplayName(extras.getString(EXTRA_NAME, "Hook Me by Sam"), TelecomManager.PRESENTATION_ALLOWED);
        if (request.getAddress() != null) c.setAddress(request.getAddress(), TelecomManager.PRESENTATION_ALLOWED);
        c.setVideoState(extras.getBoolean(EXTRA_VIDEO, false) ? VideoProfile.STATE_BIDIRECTIONAL : VideoProfile.STATE_AUDIO_ONLY);
        if (outgoing) c.setDialing(); else c.setRinging();
        synchronized (HookCall.class) {
            if (!callId.equals(currentCallId)) {
                // The call ended before Android got back to us.
                c.setDisconnected(new DisconnectCause(DisconnectCause.LOCAL));
                c.destroy();
                return c;
            }
            current = c;
        }
        // The call is already connected in the app: it is live now. This is the moment Android
        // holds (or ends) another app's call.
        MAIN.post(() -> { if (current == c) c.setActive(); });
        return c;
    }

    static void failed(Context ctx, String why) {
        synchronized (HookCall.class) { if (current == null) currentCallId = null; }
        PushLog.add(ctx, "  the phone did not accept the call registration (" + why + "): the call carries on");
    }

    private static void emit(String event, JSObject o) {
        HookPushPlugin.emit(event, o);
    }

    // ---- The phone's sound for the call ----
    private static void requestFocus(Context ctx) {
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        if (am == null || focusRequest != null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                AudioFocusRequest r = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT)
                        .setAudioAttributes(new AudioAttributes.Builder()
                                .setUsage(AudioAttributes.USAGE_VOICE_COMMUNICATION)
                                .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH).build())
                        .setOnAudioFocusChangeListener(FOCUS_LISTENER)
                        .build();
                am.requestAudioFocus(r);
                focusRequest = r;
            } else {
                am.requestAudioFocus(FOCUS_LISTENER, AudioManager.STREAM_VOICE_CALL, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT);
                focusRequest = FOCUS_LISTENER;
            }
        } catch (Exception ignored) { }
    }

    private static void abandonFocus(Context ctx) {
        AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
        Object r = focusRequest;
        focusRequest = null;
        if (am == null || r == null) return;
        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O && r instanceof AudioFocusRequest) am.abandonAudioFocusRequest((AudioFocusRequest) r);
            else am.abandonAudioFocus(FOCUS_LISTENER);
        } catch (Exception ignored) { }
    }

    /** Our call as Android sees it. */
    @RequiresApi(api = Build.VERSION_CODES.O)
    static final class Conn extends Connection {
        private final Context ctx;
        private final String callId;

        Conn(Context ctx, String callId) {
            this.ctx = ctx;
            this.callId = callId;
        }

        private JSObject ev() {
            JSObject o = new JSObject();
            o.put("callId", callId);
            return o;
        }

        @Override public void onAnswer() { setActive(); }
        @Override public void onAnswer(int videoState) { setActive(); }

        /** Another call was answered: Android holds ours. The app pauses the microphone and camera. */
        @Override public void onHold() {
            setOnHold();
            PushLog.add(ctx, "  call put on hold by the phone");
            JSObject o = ev(); o.put("held", true);
            emit("callHold", o);
        }

        @Override public void onUnhold() {
            setActive();
            PushLog.add(ctx, "  call taken off hold");
            JSObject o = ev(); o.put("held", false);
            emit("callHold", o);
        }

        /** Ended from outside the app (the phone, a headset, or another call that took over). */
        @Override public void onDisconnect() { endedByPhone("disconnect"); }
        @Override public void onAbort() { endedByPhone("abort"); }
        @Override public void onReject() { endedByPhone("reject"); }

        private void endedByPhone(String why) {
            synchronized (HookCall.class) {
                if (current == this) { current = null; currentCallId = null; }
            }
            try { setDisconnected(new DisconnectCause(DisconnectCause.LOCAL)); destroy(); } catch (Exception ignored) { }
            PushLog.add(ctx, "  call ended by the phone (" + why + ")");
            JSObject o = ev(); o.put("reason", why);
            emit("callEndedByPhone", o);
        }
    }
}
