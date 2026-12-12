package com.hookmebysam.app;

import android.graphics.Paint;
import android.graphics.Path;
import android.graphics.Typeface;

import java.io.ByteArrayOutputStream;
import java.nio.ByteBuffer;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Builds a small TrueType font from the letters the phone itself draws with a Typeface.
 *
 * Used when the phone's font file can't be read (for example a Samsung font on newer One UI,
 * where apps get the font from the system rather than from a file they may open). Each letter
 * is traced from the system's own drawing (Paint.getTextPath), so the web app gets exactly the
 * shapes and widths the phone uses for WhatsApp and Settings. Covers Latin, Latin-1, common
 * punctuation and the naira sign; anything else falls back to the next font in the list.
 */
final class FontTracer {
    private static final int UPEM = 1000;
    private static final float TOLERANCE = 1.2f; // font units; invisible at any phone text size

    private FontTracer() {}

    private static final class Glyph {
        int code, advance, xMin, yMin, xMax, yMax;
        List<int[][]> contours = new ArrayList<>(); // each contour: [n][2]
        int points() { int n = 0; for (int[][] c : contours) n += c.length; return n; }
    }

    static String charset() {
        StringBuilder sb = new StringBuilder();
        for (char c = 32; c < 127; c++) sb.append(c);
        for (char c = 160; c <= 255; c++) sb.append(c);
        sb.append("‘’“”…–—•€₦™·");
        return sb.toString();
    }

    /** The font as TTF bytes, or null if nothing could be traced. */
    static byte[] build(Typeface tf, boolean bold, String family) {
        if (android.os.Build.VERSION.SDK_INT < 26) return null; // Path.approximate
        Paint p = new Paint(Paint.ANTI_ALIAS_FLAG);
        p.setTypeface(tf);
        p.setTextSize(UPEM);
        String chars = charset();
        List<Glyph> glyphs = new ArrayList<>();
        Glyph notdef = new Glyph();
        notdef.code = -1;
        notdef.advance = Math.round(UPEM * 0.5f);
        glyphs.add(notdef);
        for (int i = 0; i < chars.length(); i++) {
            String s = String.valueOf(chars.charAt(i));
            // A letter this font doesn't have is left out, so the page uses its next font for it.
            if (chars.charAt(i) != ' ' && chars.charAt(i) != '\u00A0' && !p.hasGlyph(s)) continue;
            Glyph g = new Glyph();
            g.code = chars.charAt(i);
            g.advance = Math.max(0, Math.round(p.measureText(s)));
            Path path = new Path();
            p.getTextPath(s, 0, 1, 0, 0, path);
            trace(path, g);
            glyphs.add(g);
        }
        Paint.FontMetrics fm = p.getFontMetrics();
        int ascender = Math.round(-fm.ascent), descender = Math.round(-fm.descent);
        int winAsc = Math.round(Math.max(-fm.top, -fm.ascent)), winDesc = Math.round(Math.max(fm.bottom, fm.descent));
        try {
            return assemble(glyphs, bold, family, ascender, descender, winAsc, winDesc);
        } catch (RuntimeException e) {
            return null;
        }
    }

    /** Path (y down, baseline 0) to TrueType contours (y up) made of straight segments. */
    @androidx.annotation.RequiresApi(26) // only called from build(), which returns early below API 26
    private static void trace(Path path, Glyph g) {
        if (path.isEmpty()) return;
        float[] a = path.approximate(TOLERANCE);
        List<int[]> cur = new ArrayList<>();
        float lastFrac = -1f;
        for (int i = 0; i + 2 < a.length; i += 3) {
            float frac = a[i];
            int x = Math.round(a[i + 1]), y = Math.round(-a[i + 2]);
            if (i > 0 && frac == lastFrac) { flush(cur, g); cur = new ArrayList<>(); }
            if (cur.isEmpty() || cur.get(cur.size() - 1)[0] != x || cur.get(cur.size() - 1)[1] != y) cur.add(new int[]{x, y});
            lastFrac = frac;
        }
        flush(cur, g);
        boolean first = true;
        for (int[][] c : g.contours) for (int[] pt : c) {
            if (first) { g.xMin = g.xMax = pt[0]; g.yMin = g.yMax = pt[1]; first = false; }
            g.xMin = Math.min(g.xMin, pt[0]); g.xMax = Math.max(g.xMax, pt[0]);
            g.yMin = Math.min(g.yMin, pt[1]); g.yMax = Math.max(g.yMax, pt[1]);
        }
    }

    private static void flush(List<int[]> pts, Glyph g) {
        if (pts.size() > 1) {
            int[] f = pts.get(0), l = pts.get(pts.size() - 1);
            if (f[0] == l[0] && f[1] == l[1]) pts.remove(pts.size() - 1);
        }
        if (pts.size() < 3) return;
        g.contours.add(pts.toArray(new int[0][]));
    }

    /* ---------- TrueType writing ---------- */

    private static byte[] assemble(List<Glyph> glyphs, boolean bold, String family, int asc, int desc, int winAsc, int winDesc) {
        int n = glyphs.size();
        // glyf + loca
        ByteArrayOutputStream glyf = new ByteArrayOutputStream();
        int[] loca = new int[n + 1];
        int maxPts = 0, maxContours = 0, xMin = 0, yMin = 0, xMax = 0, yMax = 0, sumAdv = 0, advMax = 0, minLsb = 0, minRsb = 0, maxExtent = 0;
        boolean any = false;
        for (int i = 0; i < n; i++) {
            Glyph g = glyphs.get(i);
            loca[i] = glyf.size();
            sumAdv += g.advance;
            advMax = Math.max(advMax, g.advance);
            if (!g.contours.isEmpty()) {
                writeGlyph(glyf, g);
                while (glyf.size() % 4 != 0) glyf.write(0);
                maxPts = Math.max(maxPts, g.points());
                maxContours = Math.max(maxContours, g.contours.size());
                if (!any) { xMin = g.xMin; yMin = g.yMin; xMax = g.xMax; yMax = g.yMax; minLsb = g.xMin; minRsb = g.advance - g.xMax; any = true; }
                xMin = Math.min(xMin, g.xMin); yMin = Math.min(yMin, g.yMin); xMax = Math.max(xMax, g.xMax); yMax = Math.max(yMax, g.yMax);
                minLsb = Math.min(minLsb, g.xMin); minRsb = Math.min(minRsb, g.advance - g.xMax);
                maxExtent = Math.max(maxExtent, g.xMax);
            }
        }
        loca[n] = glyf.size();
        if (!any) return null;

        ByteBuffer locaB = buf(4 * (n + 1));
        for (int v : loca) locaB.putInt(v);

        ByteBuffer hmtx = buf(4 * n);
        for (Glyph g : glyphs) { hmtx.putShort((short) g.advance); hmtx.putShort((short) (g.contours.isEmpty() ? 0 : g.xMin)); }

        ByteBuffer head = buf(54);
        head.putInt(0x00010000).putInt(0x00010000).putInt(0).putInt(0x5F0F3CF5);
        head.putShort((short) 0x000B).putShort((short) UPEM);
        head.putLong(0).putLong(0);
        head.putShort((short) xMin).putShort((short) yMin).putShort((short) xMax).putShort((short) yMax);
        head.putShort((short) (bold ? 1 : 0)).putShort((short) 8).putShort((short) 2).putShort((short) 1).putShort((short) 0);

        ByteBuffer hhea = buf(36);
        hhea.putInt(0x00010000).putShort((short) asc).putShort((short) desc).putShort((short) 0);
        hhea.putShort((short) advMax).putShort((short) minLsb).putShort((short) minRsb).putShort((short) maxExtent);
        hhea.putShort((short) 1).putShort((short) 0).putShort((short) 0);
        hhea.putShort((short) 0).putShort((short) 0).putShort((short) 0).putShort((short) 0);
        hhea.putShort((short) 0).putShort((short) n);

        ByteBuffer maxp = buf(32);
        maxp.putInt(0x00010000).putShort((short) n).putShort((short) maxPts).putShort((short) maxContours);
        maxp.putShort((short) 0).putShort((short) 0).putShort((short) 2);
        for (int i = 0; i < 8; i++) maxp.putShort((short) 0);

        int xHeight = heightOf(glyphs, 'x', asc / 2), capHeight = heightOf(glyphs, 'H', (int) (asc * 0.7));
        ByteBuffer os2 = buf(96);
        os2.putShort((short) 4).putShort((short) (sumAdv / n)).putShort((short) (bold ? 700 : 400)).putShort((short) 5).putShort((short) 0);
        os2.putShort((short) 650).putShort((short) 600).putShort((short) 0).putShort((short) 75);
        os2.putShort((short) 650).putShort((short) 600).putShort((short) 0).putShort((short) 350);
        os2.putShort((short) 50).putShort((short) 300).putShort((short) 0);
        os2.put(new byte[10]);
        os2.putInt(0x00000003).putInt(0).putInt(0).putInt(0);
        os2.put("HMBS".getBytes(StandardCharsets.US_ASCII));
        os2.putShort((short) ((bold ? 0x20 : 0x40) | 0x80)).putShort((short) 0x20).putShort((short) 0xFFFF);
        os2.putShort((short) asc).putShort((short) desc).putShort((short) 0);
        os2.putShort((short) winAsc).putShort((short) winDesc);
        os2.putInt(1).putInt(0);
        os2.putShort((short) xHeight).putShort((short) capHeight).putShort((short) 0).putShort((short) 32).putShort((short) 1);

        ByteBuffer post = buf(32);
        post.putInt(0x00030000).putInt(0).putShort((short) -100).putShort((short) 50).putInt(0);
        post.putInt(0).putInt(0).putInt(0).putInt(0);

        Map<String, byte[]> t = new TreeMap<>();
        t.put("OS/2", os2.array());
        t.put("cmap", cmap(glyphs));
        t.put("glyf", glyf.toByteArray());
        t.put("head", head.array());
        t.put("hhea", hhea.array());
        t.put("hmtx", hmtx.array());
        t.put("loca", locaB.array());
        t.put("maxp", maxp.array());
        t.put("name", name(family, bold ? "Bold" : "Regular"));
        t.put("post", post.array());
        return sfnt(t);
    }

    private static int heightOf(List<Glyph> glyphs, char c, int fallback) {
        for (Glyph g : glyphs) if (g.code == c && !g.contours.isEmpty()) return g.yMax;
        return fallback;
    }

    private static void writeGlyph(ByteArrayOutputStream out, Glyph g) {
        int np = g.points();
        ByteBuffer b = buf(10 + 2 * g.contours.size() + 2 + np + 4 * np);
        b.putShort((short) g.contours.size());
        b.putShort((short) g.xMin).putShort((short) g.yMin).putShort((short) g.xMax).putShort((short) g.yMax);
        int end = -1;
        for (int[][] c : g.contours) { end += c.length; b.putShort((short) end); }
        b.putShort((short) 0); // no instructions
        for (int i = 0; i < np; i++) b.put((byte) 0x01); // on-curve, 16-bit x and y
        int px = 0;
        for (int[][] c : g.contours) for (int[] pt : c) { b.putShort((short) (pt[0] - px)); px = pt[0]; }
        int py = 0;
        for (int[][] c : g.contours) for (int[] pt : c) { b.putShort((short) (pt[1] - py)); py = pt[1]; }
        out.write(b.array(), 0, b.position());
    }

    /** cmap with one format 4 subtable (Windows Unicode BMP), one segment per character. */
    private static byte[] cmap(List<Glyph> glyphs) {
        TreeMap<Integer, Integer> map = new TreeMap<>();
        for (int i = 0; i < glyphs.size(); i++) if (glyphs.get(i).code >= 0) map.put(glyphs.get(i).code, i);
        int seg = map.size() + 1;
        int len = 16 + 8 * seg;
        ByteBuffer b = buf(4 + 8 + len);
        b.putShort((short) 0).putShort((short) 1);
        b.putShort((short) 3).putShort((short) 1).putInt(12);
        int searchRange = 2 * Integer.highestOneBit(seg), entrySelector = Integer.numberOfTrailingZeros(Integer.highestOneBit(seg));
        b.putShort((short) 4).putShort((short) len).putShort((short) 0);
        b.putShort((short) (seg * 2)).putShort((short) searchRange).putShort((short) entrySelector).putShort((short) (seg * 2 - searchRange));
        for (int code : map.keySet()) b.putShort((short) code);
        b.putShort((short) 0xFFFF);
        b.putShort((short) 0);
        for (int code : map.keySet()) b.putShort((short) code);
        b.putShort((short) 0xFFFF);
        for (Map.Entry<Integer, Integer> e : map.entrySet()) b.putShort((short) (e.getValue() - e.getKey()));
        b.putShort((short) 1);
        for (int i = 0; i < seg; i++) b.putShort((short) 0);
        return b.array();
    }

    private static byte[] name(String family, String style) {
        String[][] recs = {{"1", family}, {"2", style}, {"3", family + " " + style}, {"4", family + " " + style}, {"6", (family + "-" + style).replace(" ", "")}};
        ByteArrayOutputStream strings = new ByteArrayOutputStream();
        ByteBuffer b = buf(6 + 12 * recs.length);
        b.putShort((short) 0).putShort((short) recs.length).putShort((short) (6 + 12 * recs.length));
        for (String[] r : recs) {
            byte[] s = r[1].getBytes(StandardCharsets.UTF_16BE);
            b.putShort((short) 3).putShort((short) 1).putShort((short) 0x409).putShort((short) Integer.parseInt(r[0]));
            b.putShort((short) s.length).putShort((short) strings.size());
            strings.write(s, 0, s.length);
        }
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        out.write(b.array(), 0, b.position());
        byte[] s = strings.toByteArray();
        out.write(s, 0, s.length);
        return out.toByteArray();
    }

    private static byte[] sfnt(Map<String, byte[]> tables) {
        int num = tables.size();
        int pow = Integer.highestOneBit(num);
        int offset = 12 + 16 * num;
        int total = offset;
        for (byte[] d : tables.values()) total += (d.length + 3) & ~3;
        ByteBuffer out = buf(total);
        out.putInt(0x00010000).putShort((short) num).putShort((short) (pow * 16)).putShort((short) Integer.numberOfTrailingZeros(pow)).putShort((short) (num * 16 - pow * 16));
        int headOffset = 0;
        int pos = offset;
        for (Map.Entry<String, byte[]> e : tables.entrySet()) {
            byte[] d = e.getValue();
            out.put(e.getKey().getBytes(StandardCharsets.US_ASCII));
            out.putInt((int) checksum(d, 0, d.length));
            out.putInt(pos);
            out.putInt(d.length);
            if (e.getKey().equals("head")) headOffset = pos;
            pos += (d.length + 3) & ~3;
        }
        for (byte[] d : tables.values()) {
            out.put(d);
            for (int i = d.length; i % 4 != 0; i++) out.put((byte) 0);
        }
        byte[] font = out.array();
        long sum = checksum(font, 0, font.length);
        ByteBuffer.wrap(font).putInt(headOffset + 8, (int) (0xB1B0AFBAL - sum));
        return font;
    }

    private static long checksum(byte[] d, int off, int len) {
        long sum = 0;
        for (int i = off; i < off + len; i += 4) {
            long v = 0;
            for (int k = 0; k < 4; k++) v = (v << 8) | (i + k < off + len ? (d[i + k] & 0xFF) : 0);
            sum = (sum + v) & 0xFFFFFFFFL;
        }
        return sum;
    }

    private static ByteBuffer buf(int n) { return ByteBuffer.allocate(n); }
}
