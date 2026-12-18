package com.hookmebysam.app;

import android.Manifest;
import android.app.NotificationManager;
import android.app.Activity;
import android.content.Intent;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import androidx.activity.result.ActivityResult;
import androidx.core.app.NotificationManagerCompat;

import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import com.google.firebase.FirebaseApp;
import com.google.firebase.messaging.FirebaseMessaging;

import android.util.Base64;

import androidx.core.content.FileProvider;

import java.io.File;
import java.io.FileOutputStream;
import java.util.Map;

/**
 * Bridge between the web app and native push:
 *  - permission, token and settings methods the web app calls;
 *  - "notificationAction" when a notification is tapped or a call answered (kept until the
 *    web app listens, so a tap that cold-starts the app is not lost);
 *  - "pushReceived" for pushes that arrive while the app is open.
 */
@CapacitorPlugin(
        name = "HookPush",
        permissions = {
                @Permission(strings = {Manifest.permission.POST_NOTIFICATIONS}, alias = "notifications"),
                @Permission(strings = {Manifest.permission.RECORD_AUDIO, Manifest.permission.CAMERA}, alias = "calls"),
                // One at a time, for Settings → "Camera, microphone and more".
                @Permission(strings = {Manifest.permission.CAMERA}, alias = "camera"),
                @Permission(strings = {Manifest.permission.RECORD_AUDIO}, alias = "microphone"),
                @Permission(strings = {Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION}, alias = "location"),
                // Only asked when someone picks a tone they downloaded themselves (the phone
                // plays its default instead of a sound the app isn't allowed to read).
                @Permission(strings = {Manifest.permission.READ_MEDIA_AUDIO}, alias = "audio"),
                @Permission(strings = {Manifest.permission.READ_EXTERNAL_STORAGE}, alias = "storage")
        }
)
public class HookPushPlugin extends Plugin {

    private static volatile HookPushPlugin instance;

    /** The last tap/answer, kept until the web app takes it (events can be missed on a reload). */
    private static JSObject pendingAction;
    private static long pendingActionAt;

    @Override
    public void load() {
        instance = this;
        NotificationHelper.ensureChannels(getContext());
        if (getActivity() != null) emitAction(getActivity().getIntent());
    }

    @Override
    protected void handleOnNewIntent(Intent intent) {
        super.handleOnNewIntent(intent);
        emitAction(intent);
    }

    private void emitAction(Intent intent) {
        if (intent == null) return;
        String action = intent.getStringExtra(NotificationHelper.EXTRA_ACTION);
        if (action == null) return;
        JSObject o = new JSObject();
        o.put("action", action);
        for (Map.Entry<String, String> e : NotificationHelper.extrasToMap(intent).entrySet()) o.put(e.getKey(), e.getValue());
        intent.removeExtra(NotificationHelper.EXTRA_ACTION); // a reload must not repeat it
        synchronized (HookPushPlugin.class) {
            pendingAction = o;
            pendingActionAt = System.currentTimeMillis();
        }
        PushLog.add(getContext(), "  app opened for: " + action + " " + o.getString("type", ""));
        NotificationHelper.cancelChat(getContext(), o.getString("callerId", o.getString("matchId")));
        notifyListeners("notificationAction", o, true);
    }

    /** A native action (e.g. "hangup" on the Connecting screen) for the web app. */
    static void deliverAction(Map<String, String> data, String action) {
        JSObject o = new JSObject();
        for (Map.Entry<String, String> e : data.entrySet()) o.put(e.getKey(), e.getValue());
        o.put("action", action);
        synchronized (HookPushPlugin.class) {
            pendingAction = o;
            pendingActionAt = System.currentTimeMillis();
        }
        HookPushPlugin p = instance;
        if (p != null && p.getBridge() != null) p.getBridge().executeOnMainThread(() -> p.notifyListeners("notificationAction", o, true));
    }

    static void deliverPush(Map<String, String> data) {
        HookPushPlugin p = instance;
        if (p == null || p.getBridge() == null) return;
        JSObject o = new JSObject();
        for (Map.Entry<String, String> e : data.entrySet()) o.put(e.getKey(), e.getValue());
        p.getBridge().executeOnMainThread(() -> p.notifyListeners("pushReceived", o));
    }

    /** A native call event (held by the phone, ended by the phone, floating box on or off) for the web app. */
    static void emit(String event, JSObject o) {
        HookPushPlugin p = instance;
        if (p == null || p.getBridge() == null) return;
        p.getBridge().executeOnMainThread(() -> p.notifyListeners(event, o));
    }

    static void onNewToken(String token) {
        HookPushPlugin p = instance;
        if (p == null || p.getBridge() == null) return;
        JSObject o = new JSObject();
        o.put("token", token);
        p.getBridge().executeOnMainThread(() -> p.notifyListeners("tokenRefreshed", o));
    }

    private boolean firebaseReady() {
        try {
            return !FirebaseApp.getApps(getContext()).isEmpty();
        } catch (Exception e) {
            return false;
        }
    }

    private boolean canUseFullScreen() {
        if (Build.VERSION.SDK_INT < 34) return true;
        NotificationManager nm = getContext().getSystemService(NotificationManager.class);
        return nm == null || nm.canUseFullScreenIntent();
    }

    private JSObject status() {
        boolean enabled = NotificationManagerCompat.from(getContext()).areNotificationsEnabled();
        String display;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU) {
            PermissionState s = getPermissionState("notifications");
            display = s == PermissionState.GRANTED ? "granted" : s == PermissionState.DENIED ? "denied" : "prompt";
            if ("granted".equals(display) && !enabled) display = "denied";
        } else {
            display = enabled ? "granted" : "denied";
        }
        JSObject o = new JSObject();
        o.put("display", display);
        o.put("enabled", enabled);
        o.put("fullScreen", canUseFullScreen());
        o.put("firebase", firebaseReady());
        o.put("sdk", Build.VERSION.SDK_INT);
        return o;
    }

    private boolean micGranted() {
        return androidx.core.content.ContextCompat.checkSelfPermission(getContext(), Manifest.permission.RECORD_AUDIO)
                == android.content.pm.PackageManager.PERMISSION_GRANTED;
    }

    /** Microphone and camera for calls, asked up front (not during a lock-screen call). */
    @PluginMethod
    public void requestCallPermissions(PluginCall call) {
        if (micGranted()) {
            JSObject r = new JSObject();
            r.put("microphone", true);
            call.resolve(r);
            return;
        }
        requestPermissionForAlias("calls", call, "callPermissionsCallback");
    }

    @PermissionCallback
    private void callPermissionsCallback(PluginCall call) {
        JSObject r = new JSObject();
        r.put("microphone", micGranted());
        PushLog.add(getContext(), "microphone " + (micGranted() ? "allowed" : "NOT allowed"));
        call.resolve(r);
    }

    // ---- Settings → "Camera, microphone and more" ----
    // The page inside the app can't see these: Android's WebView always reports "prompt" for the
    // camera, microphone and location, even once the phone allows them, so the app asks here.

    private static final String PERM_PREFS = "hook_device_perms";

    private static String[] devicePermsFor(String type) {
        switch (type) {
            case "camera": return new String[]{Manifest.permission.CAMERA};
            case "microphone": return new String[]{Manifest.permission.RECORD_AUDIO};
            case "location": return new String[]{Manifest.permission.ACCESS_COARSE_LOCATION, Manifest.permission.ACCESS_FINE_LOCATION};
            default: return null;
        }
    }

    private boolean anyGranted(String[] perms) {
        for (String p : perms) {
            if (androidx.core.content.ContextCompat.checkSelfPermission(getContext(), p)
                    == android.content.pm.PackageManager.PERMISSION_GRANTED) return true;
        }
        return false;
    }

    /**
     * "granted", "prompt" (Android will show its question), or "denied" (asked before and
     * refused, and Android won't ask again: only the app's page in phone settings can turn it on).
     */
    private String deviceState(String type) {
        String[] perms = devicePermsFor(type);
        if (perms == null) return "unsupported";
        if (anyGranted(perms)) return "granted";
        Activity a = getActivity();
        boolean asked = getContext().getSharedPreferences(PERM_PREFS, android.content.Context.MODE_PRIVATE).getBoolean(type, false);
        if (!asked || a == null) return "prompt";
        for (String p : perms) {
            if (androidx.core.app.ActivityCompat.shouldShowRequestPermissionRationale(a, p)) return "prompt";
        }
        return "denied";
    }

    private JSObject deviceStates() {
        JSObject o = new JSObject();
        o.put("camera", deviceState("camera"));
        o.put("microphone", deviceState("microphone"));
        o.put("location", deviceState("location"));
        return o;
    }

    @PluginMethod
    public void getDevicePermissions(PluginCall call) {
        call.resolve(deviceStates());
    }

    /** Shows Android's question for one of them; the result says if Android wouldn't ask. */
    @PluginMethod
    public void requestDevicePermission(PluginCall call) {
        String type = call.getString("type", "");
        if (devicePermsFor(type) == null) {
            call.reject("Unknown permission");
            return;
        }
        if ("granted".equals(deviceState(type))) {
            devicePermissionCallback(call);
            return;
        }
        getContext().getSharedPreferences(PERM_PREFS, android.content.Context.MODE_PRIVATE).edit().putBoolean(type, true).apply();
        requestPermissionForAlias(type, call, "devicePermissionCallback");
    }

    @PermissionCallback
    private void devicePermissionCallback(PluginCall call) {
        String type = call.getString("type", "");
        JSObject r = deviceStates();
        r.put("type", type);
        r.put("state", deviceState(type));
        PushLog.add(getContext(), type + " " + deviceState(type));
        call.resolve(r);
    }

    /**
     * The colour behind the phone's status and navigation bars, matched to the app theme.
     * Only seen on older Android WebViews that can't draw the page behind the bars.
     */
    @PluginMethod
    public void setWindowBackground(PluginCall call) {
        String color = call.getString("color", "");
        final int parsed;
        try {
            parsed = android.graphics.Color.parseColor(color);
        } catch (IllegalArgumentException e) {
            call.reject("Bad colour");
            return;
        }
        getActivity().runOnUiThread(() -> {
            if (getActivity().getWindow() != null) {
                getActivity().getWindow().getDecorView().setBackgroundColor(parsed);
            }
            call.resolve();
        });
    }

    /**
     * The phone's ring setting, so the app's own ringing and message sound stay quiet when the
     * phone is on silent ("silent"), only buzz on vibrate ("vibrate"), and sound otherwise ("normal").
     */
    @PluginMethod
    public void getRingerMode(PluginCall call) {
        String mode = "normal";
        try {
            android.media.AudioManager am = (android.media.AudioManager) getContext().getSystemService(android.content.Context.AUDIO_SERVICE);
            int m = am == null ? android.media.AudioManager.RINGER_MODE_NORMAL : am.getRingerMode();
            if (m == android.media.AudioManager.RINGER_MODE_SILENT) mode = "silent";
            else if (m == android.media.AudioManager.RINGER_MODE_VIBRATE) mode = "vibrate";
        } catch (Exception ignored) {}
        com.getcapacitor.JSObject o = new com.getcapacitor.JSObject();
        o.put("mode", mode);
        call.resolve(o);
    }

    // ---- Settings → Notifications: message tone and ringtone from the phone's own sounds ----

    private static String kindOf(PluginCall call) {
        return SoundSettings.isCall(call.getString("kind", "")) ? SoundSettings.CALL : SoundSettings.MESSAGE;
    }

    private JSObject soundState(String kind) {
        JSObject o = new JSObject();
        o.put("title", SoundSettings.title(getContext(), kind));
        o.put("vibrate", SoundSettings.vibrate(getContext(), kind));
        o.put("isDefault", SoundSettings.isDefault(getContext(), kind));
        o.put("silent", SoundSettings.soundUri(getContext(), kind) == null);
        return o;
    }

    private JSObject soundSettings() {
        JSObject o = new JSObject();
        o.put("message", soundState(SoundSettings.MESSAGE));
        o.put("call", soundState(SoundSettings.CALL));
        return o;
    }

    /** The chosen message tone and ringtone (names to show in Settings) and their vibrate switches. */
    @PluginMethod
    public void getSoundSettings(PluginCall call) {
        SoundSettings.syncFromChannel(getContext(), SoundSettings.MESSAGE);
        SoundSettings.syncFromChannel(getContext(), SoundSettings.CALL);
        call.resolve(soundSettings());
    }

    /** Opens the phone's own sound list (Samsung's on a Samsung) inside the app, like WhatsApp. */
    @PluginMethod
    public void pickSound(PluginCall call) {
        String kind = kindOf(call);
        call.getData().put("kind", kind);
        Intent i = SoundSettings.pickerIntent(getContext(), kind);
        if (i.resolveActivity(getContext().getPackageManager()) == null) {
            call.reject("This phone has no sound picker.", "no-picker");
            return;
        }
        try {
            startActivityForResult(call, i, "soundPicked");
        } catch (Exception e) {
            call.reject("Couldn't open the sound list.", "no-picker");
        }
    }

    @ActivityCallback
    private void soundPicked(PluginCall call, ActivityResult result) {
        if (call == null) return;
        String kind = kindOf(call);
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            JSObject o = soundSettings();
            o.put("cancelled", true);
            call.resolve(o);
            getBridge().releaseCall(call);
            return;
        }
        Uri picked = result.getData().getParcelableExtra(RingtoneManager.EXTRA_RINGTONE_PICKED_URI);
        if (picked != null && !SoundSettings.canRead(getContext(), picked)) {
            // A tone they added themselves: ask to read audio files, or the phone would quietly
            // play its default sound instead of this one.
            call.getData().put("picked", picked.toString());
            requestPermissionForAlias(Build.VERSION.SDK_INT >= 33 ? "audio" : "storage", call, "soundPermissionCallback");
            return;
        }
        saveSound(call, kind, picked);
    }

    @PermissionCallback
    private void soundPermissionCallback(PluginCall call) {
        String kind = kindOf(call);
        Uri picked = Uri.parse(call.getString("picked", ""));
        if (!SoundSettings.canRead(getContext(), picked)) {
            JSObject o = soundSettings();
            o.put("denied", true);
            call.resolve(o);
            getBridge().releaseCall(call);
            return;
        }
        saveSound(call, kind, picked);
    }

    private void saveSound(PluginCall call, String kind, Uri picked) {
        SoundSettings.save(getContext(), kind, picked);
        NotificationHelper.ensureChannels(getContext());
        PushLog.add(getContext(), kind + " sound: " + SoundSettings.title(getContext(), kind));
        call.resolve(soundSettings());
        getBridge().releaseCall(call);
    }

    /** Vibrate on or off for message notifications or for ringing calls. */
    @PluginMethod
    public void setVibrate(PluginCall call) {
        String kind = kindOf(call);
        SoundSettings.setVibrate(getContext(), kind, Boolean.TRUE.equals(call.getBoolean("on", true)));
        NotificationHelper.ensureChannels(getContext());
        call.resolve(soundSettings());
    }

    /**
     * Plays the chosen tone while the app is open (the phone's notification plays it when the app
     * is closed). A call rings until stopSound. Follows the phone's silent and vibrate modes.
     */
    @PluginMethod
    public void playSound(PluginCall call) {
        SoundSettings.play(getContext(), kindOf(call));
        call.resolve();
    }

    @PluginMethod
    public void stopSound(PluginCall call) {
        SoundSettings.stop(getContext());
        call.resolve();
    }

    /** Unread chats when the app goes to the background, for the app icon's number. */
    @PluginMethod
    public void syncUnread(PluginCall call) {
        try {
            org.json.JSONArray chats = call.getArray("chats");
            NotificationHelper.syncUnread(getContext(), chats);
        } catch (Exception e) {
            PushLog.add(getContext(), "badge: " + e.getMessage());
        }
        call.resolve();
    }

    /** The web app has drawn its first screen: hide the launch logo. */
    @PluginMethod
    public void appReady(PluginCall call) {
        MainActivity.webReady = true;
        call.resolve();
    }

    /** The font chosen in the phone's settings (a Samsung font), so the web app can use it too. */
    @PluginMethod
    public void getPhoneFont(PluginCall call) {
        boolean traced = Boolean.TRUE.equals(call.getBoolean("traced", false));
        new Thread(() -> call.resolve(PhoneFont.find(traced)), "phone-font").start();
    }

    @PluginMethod
    public void checkPermission(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void requestPermission(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU
                && getPermissionState("notifications") != PermissionState.GRANTED) {
            requestPermissionForAlias("notifications", call, "permissionCallback");
        } else {
            call.resolve(status());
        }
    }

    @PermissionCallback
    private void permissionCallback(PluginCall call) {
        call.resolve(status());
    }

    @PluginMethod
    public void getToken(PluginCall call) {
        if (!firebaseReady()) {
            call.reject("This build has no Firebase configuration (google-services.json).", "no-firebase");
            return;
        }
        FirebaseMessaging.getInstance().getToken().addOnCompleteListener(task -> {
            if (task.isSuccessful() && task.getResult() != null) {
                JSObject r = new JSObject();
                r.put("token", task.getResult());
                call.resolve(r);
            } else {
                Exception e = task.getException();
                call.reject(e != null && e.getMessage() != null ? e.getMessage() : "Could not get a push token.", "token");
            }
        });
    }

    @PluginMethod
    public void deleteToken(PluginCall call) {
        if (!firebaseReady()) {
            call.resolve();
            return;
        }
        FirebaseMessaging.getInstance().deleteToken().addOnCompleteListener(task -> call.resolve());
    }

    /** What the phone allows, and what happened to recent pushes (Settings shows this). */
    @PluginMethod
    public void getDiagnostics(PluginCall call) {
        JSObject o = status();
        android.os.PowerManager pm = (android.os.PowerManager) getContext().getSystemService(android.content.Context.POWER_SERVICE);
        o.put("batteryUnrestricted", pm != null && pm.isIgnoringBatteryOptimizations(getContext().getPackageName()));
        // "Restricted" battery (the only setting that stops calls): high-priority call pushes reach
        // an app on "Optimized" too, the way WhatsApp's do, so Unrestricted isn't needed.
        boolean restricted = false;
        if (Build.VERSION.SDK_INT >= 28) {
            android.app.ActivityManager am = (android.app.ActivityManager) getContext().getSystemService(android.content.Context.ACTIVITY_SERVICE);
            restricted = am != null && am.isBackgroundRestricted();
            try {
                android.app.usage.UsageStatsManager us = (android.app.usage.UsageStatsManager) getContext().getSystemService(android.content.Context.USAGE_STATS_SERVICE);
                if (us != null) o.put("standbyBucket", us.getAppStandbyBucket());
            } catch (Exception ignored) {}
        }
        o.put("backgroundRestricted", restricted);
        o.put("callsChannel", NotificationHelper.channelState(getContext(), NotificationHelper.callsChannel(getContext())));
        o.put("messagesChannel", NotificationHelper.channelState(getContext(), NotificationHelper.messagesChannel(getContext())));
        o.put("microphone", micGranted());
        o.put("device", Build.MANUFACTURER + " " + Build.MODEL + ", Android " + Build.VERSION.RELEASE);
        try {
            android.content.pm.PackageInfo pi = getContext().getPackageManager().getPackageInfo(getContext().getPackageName(), 0);
            o.put("appVersion", pi.versionName + " (" + (Build.VERSION.SDK_INT >= 28 ? pi.getLongVersionCode() : pi.versionCode) + ")");
        } catch (Exception ignored) {}
        o.put("log", String.join("\n", PushLog.entries(getContext())));
        call.resolve(o);
    }

    /** The web app takes the last tap/answer (once; ignored after 60 s). */
    @PluginMethod
    public void takePendingAction(PluginCall call) {
        JSObject a;
        synchronized (HookPushPlugin.class) {
            a = pendingAction != null && System.currentTimeMillis() - pendingActionAt < 60_000 ? pendingAction : null;
            pendingAction = null;
        }
        JSObject r = new JSObject();
        if (a != null) r.put("action", a);
        call.resolve(r);
    }

    /** The chat is open on screen: clear its notifications from the panel, like WhatsApp. */
    @PluginMethod
    public void cancelChatNotifications(PluginCall call) {
        com.getcapacitor.JSArray keys = call.getArray("keys");
        try {
            if (keys != null) for (int i = 0; i < keys.length(); i++) NotificationHelper.cancelChat(getContext(), keys.getString(i));
        } catch (Exception ignored) {}
        call.resolve();
    }

    /**
     * Calls: loudspeaker on or off (earpiece). "done" puts the phone's audio back to normal
     * when the call ends.
     */
    @PluginMethod
    public void setSpeaker(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        final boolean done = Boolean.TRUE.equals(call.getBoolean("done", false));
        android.media.AudioManager am = (android.media.AudioManager) getContext().getSystemService(android.content.Context.AUDIO_SERVICE);
        if (am == null) { call.reject("no audio"); return; }
        try {
            if (done) {
                if (Build.VERSION.SDK_INT >= 31) am.clearCommunicationDevice();
                am.setSpeakerphoneOn(false);
                am.setMode(android.media.AudioManager.MODE_NORMAL);
                call.resolve();
                return;
            }
            am.setMode(android.media.AudioManager.MODE_IN_COMMUNICATION);
            boolean ok = false;
            if (Build.VERSION.SDK_INT >= 31) {
                int want = on ? android.media.AudioDeviceInfo.TYPE_BUILTIN_SPEAKER : android.media.AudioDeviceInfo.TYPE_BUILTIN_EARPIECE;
                for (android.media.AudioDeviceInfo d : am.getAvailableCommunicationDevices()) {
                    if (d.getType() == want) { ok = am.setCommunicationDevice(d); break; }
                }
                // Headphones or Bluetooth connected: leave them in charge.
                if (!ok && !on) { am.clearCommunicationDevice(); ok = true; }
            }
            if (!ok) am.setSpeakerphoneOn(on);
            JSObject r = new JSObject();
            r.put("on", on);
            call.resolve(r);
        } catch (Exception e) {
            call.reject(e.getMessage());
        }
    }

    /**
     * Calls: the whole screen, like WhatsApp. Hides the status and navigation bars (a swipe
     * shows them for a moment) and makes the window black, so no light strips show at the top
     * or bottom on phones whose WebView can't draw behind the bars.
     */
    @PluginMethod
    public void setCallScreen(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        if (getActivity() == null) { call.resolve(); return; }
        getActivity().runOnUiThread(() -> {
            android.view.Window w = getActivity().getWindow();
            androidx.core.view.WindowInsetsControllerCompat c =
                    androidx.core.view.WindowCompat.getInsetsController(w, w.getDecorView());
            if (on) {
                w.getDecorView().setBackgroundColor(android.graphics.Color.BLACK);
                c.setAppearanceLightStatusBars(false);
                c.setAppearanceLightNavigationBars(false);
                c.setSystemBarsBehavior(androidx.core.view.WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
                c.hide(androidx.core.view.WindowInsetsCompat.Type.systemBars());
                w.addFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            } else {
                c.show(androidx.core.view.WindowInsetsCompat.Type.systemBars());
                w.clearFlags(android.view.WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
            }
            call.resolve();
        });
    }

    /** View once: no screenshots or screen recording while it is open (like banking apps). */
    @PluginMethod
    public void setSecure(PluginCall call) {
        final boolean on = Boolean.TRUE.equals(call.getBoolean("on", false));
        if (getActivity() == null) { call.resolve(); return; }
        getActivity().runOnUiThread(() -> {
            android.view.Window w = getActivity().getWindow();
            if (on) w.addFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
            else w.clearFlags(android.view.WindowManager.LayoutParams.FLAG_SECURE);
            call.resolve();
        });
    }

    /** The web app's call screen is up: remove the native "Connecting…" cover. */
    @PluginMethod
    public void hideConnecting(PluginCall call) {
        MainActivity.hideConnectingScreen();
        call.resolve();
    }

    /**
     * The web app reports a call is connected (or turned into a video call): tell Android it is a
     * real call (so another app's call goes on hold), take the phone's sound for it, and let a
     * video call shrink into a floating box when you leave the app.
     */
    @PluginMethod
    public void callStarted(PluginCall call) {
        String callId = call.getString("callId", "");
        String name = call.getString("name", "");
        boolean video = Boolean.TRUE.equals(call.getBoolean("video", false));
        boolean outgoing = Boolean.TRUE.equals(call.getBoolean("outgoing", false));
        try {
            HookCall.start(getContext(), callId, name, video, outgoing);
        } catch (Throwable e) {
            PushLog.add(getContext(), "  call start on the phone failed: " + e.getClass().getSimpleName());
        }
        MainActivity.setPipCall(video);
        if (call.getBoolean("muted") != null) MainActivity.setPipMuted(Boolean.TRUE.equals(call.getBoolean("muted")));
        call.resolve();
    }

    /** Mute changed in the app: the floating call box shows Mute or Unmute to match. */
    @PluginMethod
    public void callMuted(PluginCall call) {
        MainActivity.setPipMuted(Boolean.TRUE.equals(call.getBoolean("muted", false)));
        call.resolve();
    }

    /** The web app reports a call has ended: hide the app behind the lock screen again. */
    @PluginMethod
    public void callEnded(PluginCall call) {
        try { HookCall.end(getContext()); } catch (Throwable ignored) { }
        MainActivity.setPipCall(false);
        MainActivity.callEnded();
        call.resolve();
    }

    /** One line from the web app into the on-phone log (shown in Settings). */
    @PluginMethod
    public void log(PluginCall call) {
        String m = call.getString("message", "");
        if (m != null && !m.isEmpty()) PushLog.add(getContext(), "  " + m.substring(0, Math.min(m.length(), 160)));
        call.resolve();
    }

    @PluginMethod
    public void cancelCall(PluginCall call) {
        NotificationHelper.cancelCall(getContext(), call.getString("callId"), false);
        call.resolve();
    }

    @PluginMethod
    public void openNotificationSettings(PluginCall call) {
        String pkg = getContext().getPackageName();
        Intent i;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS).putExtra(Settings.EXTRA_APP_PACKAGE, pkg);
        } else {
            i = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.parse("package:" + pkg));
        }
        startSettings(i, call);
    }

    /** App info, where Samsung keeps Battery → Unrestricted. */
    @PluginMethod
    public void openAppSettings(PluginCall call) {
        startSettings(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                Uri.parse("package:" + getContext().getPackageName())), call);
    }

    /** Android 14+: "Full screen notifications" switch, so calls take over the screen. */
    @PluginMethod
    public void openFullScreenSettings(PluginCall call) {
        if (Build.VERSION.SDK_INT >= 34) {
            startSettings(new Intent(Settings.ACTION_MANAGE_APP_USE_FULL_SCREEN_INTENT,
                    Uri.parse("package:" + getContext().getPackageName())), call);
        } else {
            openNotificationSettings(call);
        }
    }

    private void startSettings(Intent i, PluginCall call) {
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try {
            getContext().startActivity(i);
        } catch (Exception e) {
            Intent fallback = new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    Uri.parse("package:" + getContext().getPackageName())).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            try {
                getContext().startActivity(fallback);
            } catch (Exception ignored) {
                // nothing else to open
            }
        }
        call.resolve();
    }

    /**
     * Android share sheet (WhatsApp, Instagram, Gallery, …). The WebView has no navigator.share,
     * so the web app hands the photo over as base64; text-only shares send just the text.
     */
    @PluginMethod
    public void share(PluginCall call) {
        String text = call.getString("text", "");
        String data = call.getString("base64", null);
        String mime = call.getString("mimeType", "image/jpeg");
        try {
            Intent send = new Intent(Intent.ACTION_SEND);
            if (data != null && !data.isEmpty()) {
                File dir = new File(getContext().getCacheDir(), "shared");
                if (!dir.exists() && !dir.mkdirs()) throw new Exception("no cache dir");
                String ext = mime.contains("png") ? ".png" : mime.contains("webp") ? ".webp" : mime.contains("mp4") ? ".mp4" : ".jpg";
                File f = new File(dir, "hookme_" + System.currentTimeMillis() + ext);
                try (FileOutputStream out = new FileOutputStream(f)) { out.write(Base64.decode(data, Base64.DEFAULT)); }
                Uri uri = FileProvider.getUriForFile(getContext(), getContext().getPackageName() + ".fileprovider", f);
                send.setType(mime);
                send.putExtra(Intent.EXTRA_STREAM, uri);
                send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } else {
                send.setType("text/plain");
            }
            if (text != null && !text.isEmpty()) send.putExtra(Intent.EXTRA_TEXT, text);
            Intent chooser = Intent.createChooser(send, "Share");
            chooser.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(chooser);
            call.resolve();
        } catch (Exception e) {
            call.reject("share_failed", e);
        }
    }
}
