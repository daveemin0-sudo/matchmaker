package com.hookmebysam.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.Settings;

import java.io.InputStream;

/**
 * The message tone and ringtone the person picked in Settings → Notifications, from the phone's
 * own sounds (Android's sound picker, like WhatsApp), and whether each vibrates.
 *
 * Nothing picked = the phone's default notification sound and default ringtone, which follow
 * the phone if its defaults change. A notification channel's sound can't change once it exists,
 * so each choice gets its own channel id (see channelId) and the old one is removed.
 */
final class SoundSettings {

    static final String MESSAGE = "message";
    static final String CALL = "call";

    private static final String PREFS = "hmbs_sounds";
    /** Stored value meaning "no sound" (the picker's Silent / None). */
    private static final String SILENT = "silent";

    static final long[] CALL_VIBRATION = {0, 800, 600, 800, 600, 800, 600};
    static final long[] MESSAGE_VIBRATION = {0, 250, 150, 250};

    private static Ringtone playing;
    private static long playingToken;
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    private SoundSettings() {}

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static boolean isCall(String kind) { return CALL.equals(kind); }

    static int ringtoneType(String kind) {
        return isCall(kind) ? RingtoneManager.TYPE_RINGTONE : RingtoneManager.TYPE_NOTIFICATION;
    }

    static Uri defaultUri(String kind) {
        return isCall(kind) ? Settings.System.DEFAULT_RINGTONE_URI : Settings.System.DEFAULT_NOTIFICATION_URI;
    }

    /** The sound to play, or null for none. */
    static Uri soundUri(Context ctx, String kind) {
        String v = prefs(ctx).getString(kind + "_uri", null);
        if (v == null || v.isEmpty()) return defaultUri(kind);
        if (SILENT.equals(v)) return null;
        return Uri.parse(v);
    }

    static boolean isDefault(Context ctx, String kind) {
        String v = prefs(ctx).getString(kind + "_uri", null);
        return v == null || v.isEmpty();
    }

    static boolean vibrate(Context ctx, String kind) {
        return prefs(ctx).getBoolean(kind + "_vibrate", true);
    }

    static void setVibrate(Context ctx, String kind, boolean on) {
        if (on == vibrate(ctx, kind)) return;
        SharedPreferences.Editor e = prefs(ctx).edit().putBoolean(kind + "_vibrate", on);
        nextChannel(e, ctx, kind);
        e.apply();
    }

    static AudioAttributes attributes(String kind) {
        return new AudioAttributes.Builder()
                .setUsage(isCall(kind) ? AudioAttributes.USAGE_NOTIFICATION_RINGTONE
                        : AudioAttributes.USAGE_NOTIFICATION_COMMUNICATION_INSTANT)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
    }

    static String baseChannel(String kind) {
        return isCall(kind) ? "hmbs_calls_v4" : "hmbs_messages_v4";
    }

    /**
     * The channel for this kind. It starts as the plain id (the one the manifest names for
     * Firebase); each new choice moves to a new id, never one used before, because Android
     * brings a deleted channel back with its old sound if the same id is created again.
     */
    static String channelId(Context ctx, String kind) {
        int gen = prefs(ctx).getInt(kind + "_gen", 0);
        return gen == 0 ? baseChannel(kind) : baseChannel(kind) + "_" + gen;
    }

    private static void nextChannel(SharedPreferences.Editor e, Context ctx, String kind) {
        e.putInt(kind + "_gen", prefs(ctx).getInt(kind + "_gen", 0) + 1);
    }

    /**
     * If the person changed the sound or vibration in the phone's own settings for our channel,
     * take that as their choice, so Settings in the app shows it and the open app plays it.
     */
    static void syncFromChannel(Context ctx, String kind) {
        if (Build.VERSION.SDK_INT < 26) return;
        android.app.NotificationManager nm = ctx.getSystemService(android.app.NotificationManager.class);
        if (nm == null) return;
        android.app.NotificationChannel ch = nm.getNotificationChannel(channelId(ctx, kind));
        if (ch == null) return;
        SharedPreferences.Editor e = prefs(ctx).edit();
        boolean changed = false;
        Uri now = ch.getSound();
        Uri mine = soundUri(ctx, kind);
        if (now == null ? mine != null : !now.equals(mine)) {
            String v = now == null ? SILENT : now.equals(defaultUri(kind)) ? "" : now.toString();
            e.putString(kind + "_uri", v).putString(kind + "_title", now == null || v.isEmpty() ? null : titleOf(ctx, now, null));
            changed = true;
        }
        if (ch.shouldVibrate() != vibrate(ctx, kind)) {
            e.putBoolean(kind + "_vibrate", ch.shouldVibrate());
            changed = true;
        }
        if (changed) e.apply();
    }

    /** Android's sound picker, showing the current choice; "Default" and "None" included. */
    static Intent pickerIntent(Context ctx, String kind) {
        Intent i = new Intent(RingtoneManager.ACTION_RINGTONE_PICKER);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, ringtoneType(kind));
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, isCall(kind) ? "Ringtone" : "Notification tone");
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, true);
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, defaultUri(kind));
        i.putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, soundUri(ctx, kind));
        return i;
    }

    /** Saves what the picker returned: null = None, the default's address = follow the phone. */
    static void save(Context ctx, String kind, Uri picked) {
        String v;
        if (picked == null) v = SILENT;
        else if (picked.equals(defaultUri(kind))) v = "";
        else v = picked.toString();
        String was = prefs(ctx).getString(kind + "_uri", "");
        if (v.equals(was == null ? "" : was)) return;
        SharedPreferences.Editor e = prefs(ctx).edit()
                .putString(kind + "_uri", v)
                .putString(kind + "_title", picked == null || v.isEmpty() ? null : titleOf(ctx, picked, null));
        nextChannel(e, ctx, kind);
        e.apply();
    }

    /** Whether this app can read the sound (the phone plays the default instead of one it can't). */
    static boolean canRead(Context ctx, Uri uri) {
        if (uri == null || "android.resource".equals(uri.getScheme())) return true;
        if (uri.equals(defaultUri(CALL)) || uri.equals(defaultUri(MESSAGE))) return true;
        try (InputStream in = ctx.getContentResolver().openInputStream(uri)) {
            return in != null;
        } catch (Exception e) {
            return false;
        }
    }

    private static String titleOf(Context ctx, Uri uri, String fallback) {
        try {
            Ringtone r = RingtoneManager.getRingtone(ctx, uri);
            String t = r != null ? r.getTitle(ctx) : null;
            if (t != null && !t.trim().isEmpty()) return t.trim();
        } catch (Exception ignored) {}
        return fallback;
    }

    /** What Settings shows under the row: the sound's name, "Default (…)" or "None". */
    static String title(Context ctx, String kind) {
        String v = prefs(ctx).getString(kind + "_uri", null);
        if (SILENT.equals(v)) return "None";
        if (v == null || v.isEmpty()) {
            Uri actual = null;
            try { actual = RingtoneManager.getActualDefaultRingtoneUri(ctx, ringtoneType(kind)); } catch (Exception ignored) {}
            String t = actual != null ? titleOf(ctx, actual, null) : null;
            return t != null ? "Default (" + t + ")" : "Default";
        }
        String saved = prefs(ctx).getString(kind + "_title", null);
        return saved != null ? saved : titleOf(ctx, Uri.parse(v), "Custom sound");
    }

    /**
     * Plays the chosen sound while the app is open (a ringing call loops until stop). Follows
     * the phone: nothing on silent, only the buzz on vibrate (if vibrate is on for it).
     */
    static void play(Context ctx, String kind) {
        Context app = ctx.getApplicationContext();
        MAIN.post(() -> {
            stopNow(app);
            AudioManager am = (AudioManager) app.getSystemService(Context.AUDIO_SERVICE);
            int mode = am != null ? am.getRingerMode() : AudioManager.RINGER_MODE_NORMAL;
            if (mode == AudioManager.RINGER_MODE_SILENT) return;
            boolean call = isCall(kind);
            if (vibrate(app, kind)) vibrateNow(app, call ? CALL_VIBRATION : MESSAGE_VIBRATION, call);
            if (mode != AudioManager.RINGER_MODE_NORMAL) return;
            Uri uri = soundUri(app, kind);
            if (uri == null) return;
            try {
                Ringtone r = RingtoneManager.getRingtone(app, uri);
                if (r == null) return;
                r.setAudioAttributes(attributes(kind));
                if (call && Build.VERSION.SDK_INT >= 28) r.setLooping(true);
                r.play();
                playing = r;
                final long token = ++playingToken;
                if (call) {
                    // Android 8 has no looping: start it again while the call still rings.
                    if (Build.VERSION.SDK_INT < 28) MAIN.postDelayed(new Runnable() {
                        @Override public void run() {
                            if (token != playingToken || playing != r) return;
                            if (!r.isPlaying()) r.play();
                            MAIN.postDelayed(this, 1000);
                        }
                    }, 1000);
                    // Never rings on forever if a stop is missed.
                    MAIN.postDelayed(() -> { if (token == playingToken) stopNow(app); }, 60_000L);
                }
            } catch (Exception e) {
                PushLog.add(app, "  sound did not play: " + e.getClass().getSimpleName());
            }
        });
    }

    static void stop(Context ctx) {
        Context app = ctx.getApplicationContext();
        MAIN.post(() -> stopNow(app));
    }

    private static void stopNow(Context app) {
        playingToken++;
        if (playing != null) {
            try { playing.stop(); } catch (Exception ignored) {}
            playing = null;
        }
        Vibrator v = (Vibrator) app.getSystemService(Context.VIBRATOR_SERVICE);
        if (v != null) { try { v.cancel(); } catch (Exception ignored) {} }
    }

    private static void vibrateNow(Context app, long[] pattern, boolean repeat) {
        Vibrator v = (Vibrator) app.getSystemService(Context.VIBRATOR_SERVICE);
        if (v == null || !v.hasVibrator()) return;
        try {
            if (Build.VERSION.SDK_INT >= 26) v.vibrate(VibrationEffect.createWaveform(pattern, repeat ? 1 : -1));
            else v.vibrate(pattern, repeat ? 1 : -1);
        } catch (Exception ignored) {}
    }
}
