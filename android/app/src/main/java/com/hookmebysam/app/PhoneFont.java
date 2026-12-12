package com.hookmebysam.app;

import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.graphics.Typeface;
import android.util.Base64;

import com.getcapacitor.JSObject;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

/**
 * The font chosen in the phone's settings, for the web app.
 *
 * Native apps (WhatsApp, Settings) get a Samsung font chosen in Settings > Display > Font size
 * and style automatically, but the WebView the app runs in does not. Samsung copies the active
 * font to /data/app_fonts/<user>/<FontName>/DroidSans.ttf (with sans.loc naming the active one);
 * every app process reads it to draw text, so we can too.
 *
 * To be sure which one is active (and not just installed), each candidate is checked by drawing
 * the same words with it and with the phone's default font: the one that draws identically is
 * the font in use. If none match, the phone uses its normal font and nothing is returned.
 */
final class PhoneFont {
    private static final long MAX_BYTES = 12L * 1024 * 1024;
    private static final String SAMPLE = "Hamburgefonstiv Qwerty 0123 Rg";

    private PhoneFont() {}

    /**
     * @param traced skip the font files and trace the letters (used when the page could not
     *               load the files, e.g. a font file Chrome refuses).
     */
    static JSObject find(boolean traced) {
        JSObject r = traced ? new JSObject() : fromFiles();
        if (r.optBoolean("found", false)) return r;
        String why = r.optString("why", "");
        JSObject t = fromTracing();
        if (!t.optBoolean("found", false) && why.length() > 0) t.put("why", why + "; " + t.optString("why", ""));
        return t;
    }

    /** Traces the phone's default font, unless it is plain Roboto (the WebView already has that). */
    private static JSObject fromTracing() {
        JSObject r = new JSObject();
        r.put("found", false);
        try {
            Typeface regular = Typeface.DEFAULT;
            File roboto = new File("/system/fonts/Roboto-Regular.ttf");
            if (roboto.canRead()) {
                try {
                    if (draw(Typeface.createFromFile(roboto)).sameAs(draw(regular))) { r.put("why", "the phone uses its standard font"); return r; }
                } catch (RuntimeException ignored) {}
            }
            byte[] reg = FontTracer.build(regular, false, "HMPhoneFont");
            if (reg == null) { r.put("why", "could not trace the phone font"); return r; }
            r.put("found", true);
            r.put("source", "traced");
            r.put("name", "your phone font");
            r.put("regular", Base64.encodeToString(reg, Base64.NO_WRAP));
            Typeface boldTf = Typeface.create(Typeface.DEFAULT, Typeface.BOLD);
            Paint a = new Paint(), b = new Paint();
            a.setTextSize(40f); b.setTextSize(40f); a.setTypeface(regular); b.setTypeface(boldTf);
            // Only a real bold is traced; otherwise the page makes the bold itself.
            if (a.measureText(SAMPLE) != b.measureText(SAMPLE)) {
                byte[] bold = FontTracer.build(boldTf, true, "HMPhoneFont");
                if (bold != null) r.put("bold", Base64.encodeToString(bold, Base64.NO_WRAP));
            }
        } catch (Throwable t) {
            r.put("why", t.getClass().getSimpleName() + ": " + t.getMessage());
        }
        return r;
    }

    private static JSObject fromFiles() {
        JSObject r = new JSObject();
        r.put("found", false);
        try {
            int user = android.os.Process.myUid() / 100000;
            List<File> dirs = candidates(new File("/data/app_fonts/" + user));
            if (user != 0) dirs.addAll(candidates(new File("/data/app_fonts/0")));
            if (dirs.isEmpty()) { r.put("why", "no phone font folder"); return r; }

            Bitmap ref = draw(Typeface.DEFAULT);
            Bitmap ref2 = draw(Typeface.create("sans-serif", Typeface.NORMAL));
            for (File dir : dirs) {
                File regular = regularIn(dir);
                if (regular == null) continue;
                Typeface tf;
                try { tf = Typeface.createFromFile(regular); } catch (RuntimeException e) { continue; }
                if (tf == null) continue;
                Bitmap b = draw(tf);
                if (!(b.sameAs(ref) || b.sameAs(ref2))) continue;
                byte[] reg = read(regular);
                if (reg == null) continue;
                r.put("found", true);
                r.put("source", "file");
                r.put("name", dir.getName());
                r.put("regular", Base64.encodeToString(reg, Base64.NO_WRAP));
                File bold = boldIn(dir);
                byte[] bb = bold != null ? read(bold) : null;
                if (bb != null) r.put("bold", Base64.encodeToString(bb, Base64.NO_WRAP));
                return r;
            }
            r.put("why", "using the phone's normal font (" + dirs.size() + " checked)");
        } catch (Throwable t) {
            r.put("why", t.getClass().getSimpleName() + ": " + t.getMessage());
        }
        return r;
    }

    /** Font folders: the one sans.loc names first, then any others we can list. */
    private static List<File> candidates(File base) {
        List<File> out = new ArrayList<>();
        File loc = new File(base, "sans.loc");
        if (loc.canRead()) {
            byte[] raw = read(loc);
            if (raw != null) {
                for (String tok : new String(raw).split("[\\s\\n\\r#;,|]+")) {
                    if (!tok.startsWith("/")) continue;
                    File f = new File(tok);
                    File d = f.isDirectory() ? f : f.getParentFile();
                    if (d != null && d.isDirectory() && !out.contains(d)) out.add(d);
                }
            }
        }
        File[] subs = base.listFiles();
        if (subs != null) for (File s : subs) if (s.isDirectory() && !out.contains(s)) out.add(s);
        return out;
    }

    private static File regularIn(File dir) {
        File d = new File(dir, "DroidSans.ttf");
        if (d.canRead()) return d;
        File[] fs = dir.listFiles();
        if (fs == null) return null;
        for (File f : fs) {
            String n = f.getName().toLowerCase();
            if ((n.endsWith(".ttf") || n.endsWith(".otf")) && !n.contains("bold") && f.canRead()) return f;
        }
        return null;
    }

    private static File boldIn(File dir) {
        File d = new File(dir, "DroidSans-Bold.ttf");
        if (d.canRead()) return d;
        File[] fs = dir.listFiles();
        if (fs == null) return null;
        for (File f : fs) {
            String n = f.getName().toLowerCase();
            if ((n.endsWith(".ttf") || n.endsWith(".otf")) && n.contains("bold") && f.canRead()) return f;
        }
        return null;
    }

    private static Bitmap draw(Typeface tf) {
        Bitmap b = Bitmap.createBitmap(720, 72, Bitmap.Config.ARGB_8888);
        Canvas c = new Canvas(b);
        c.drawColor(Color.WHITE);
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setColor(Color.BLACK);
        p.setTextSize(44f);
        p.setTypeface(tf);
        c.drawText(SAMPLE, 4f, 52f, p);
        return b;
    }

    private static byte[] read(File f) {
        if (f.length() <= 0 || f.length() > MAX_BYTES) return null;
        try (InputStream in = new FileInputStream(f)) {
            ByteArrayOutputStream out = new ByteArrayOutputStream((int) f.length());
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) out.write(buf, 0, n);
            return out.toByteArray();
        } catch (Exception e) {
            return null;
        }
    }
}
