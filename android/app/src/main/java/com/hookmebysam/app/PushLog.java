package com.hookmebysam.app;

import android.content.Context;
import android.content.SharedPreferences;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.List;
import java.util.Locale;

/**
 * A short on-phone record of what happened to each push (received, shown, skipped, failed),
 * shown in Settings so a call that did not ring can be explained. No message text, names or
 * tokens are recorded.
 */
final class PushLog {
    private static final String PREFS = "hmbs_push_log";
    private static final String KEY = "entries";
    private static final int MAX = 30;

    private PushLog() {}

    static synchronized void add(Context ctx, String event) {
        try {
            SharedPreferences p = ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE);
            String time = new SimpleDateFormat("dd MMM HH:mm:ss", Locale.US).format(new Date());
            List<String> lines = read(p);
            lines.add(0, time + "  " + event.replace('\n', ' '));
            while (lines.size() > MAX) lines.remove(lines.size() - 1);
            p.edit().putString(KEY, String.join("\n", lines)).apply();
        } catch (Exception ignored) {
            // logging must never break a push
        }
    }

    static synchronized List<String> entries(Context ctx) {
        return read(ctx.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE));
    }

    private static List<String> read(SharedPreferences p) {
        List<String> out = new ArrayList<>();
        String s = p.getString(KEY, "");
        if (s == null || s.isEmpty()) return out;
        for (String line : s.split("\n")) if (!line.isEmpty()) out.add(line);
        return out;
    }
}
