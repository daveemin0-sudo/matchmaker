package com.hookmebysam.app;

import android.Manifest;
import android.content.Context;
import android.content.pm.PackageManager;
import android.graphics.Matrix;
import android.graphics.SurfaceTexture;
import android.hardware.camera2.CameraAccessException;
import android.hardware.camera2.CameraCaptureSession;
import android.hardware.camera2.CameraCharacteristics;
import android.hardware.camera2.CameraDevice;
import android.hardware.camera2.CameraManager;
import android.hardware.camera2.CaptureRequest;
import android.hardware.camera2.params.StreamConfigurationMap;
import android.media.AudioManager;
import android.os.Handler;
import android.os.HandlerThread;
import android.os.Looper;
import android.util.Size;
import android.view.Surface;
import android.view.TextureView;

import java.util.Collections;

/**
 * Your own front camera behind the ringing screen of a video call, before you answer (like
 * WhatsApp). It only looks: nothing is recorded or sent, and the microphone is never touched.
 *
 * It never takes the camera from anything else: it opens only when the camera is free, only
 * when the phone is not already in a call, and only if the camera was allowed before (it never
 * asks while it rings). Any failure just leaves the ringing screen as it was.
 */
final class CallSelfPreview implements TextureView.SurfaceTextureListener {

    interface Listener { void onFirstFrame(); }

    private final Context ctx;
    private final TextureView view;
    private final Listener listener;
    private final Handler main = new Handler(Looper.getMainLooper());

    private final HandlerThread thread;
    private final Handler bg;
    private CameraManager cameras;
    private String frontId;
    private Size size;
    private volatile boolean wanted;
    private volatile boolean opening;
    private boolean frameSeen;
    private volatile CameraDevice device;
    private CameraCaptureSession session;
    private Surface surface;
    private volatile Runnable onClosed;
    private volatile boolean released;

    CallSelfPreview(Context ctx, TextureView view, Listener listener) {
        this.ctx = ctx.getApplicationContext();
        this.view = view;
        this.listener = listener;
        thread = new HandlerThread("call-self-preview");
        thread.start();
        bg = new Handler(thread.getLooper());
        view.setSurfaceTextureListener(this);
    }

    /** Ends the camera thread for good (the call screen is closing). */
    void release() {
        released = true;
        stop(null);
        bg.post(this::quitIfDone);
    }

    /**
     * The thread ends only once the camera has been let go. Ended while the camera was still
     * opening or closing, Android's next camera message had nowhere to go and closed the app.
     */
    private void quitIfDone() {
        if (released && device == null && !opening) bg.postDelayed(thread::quitSafely, 500);
    }

    /** True when the preview may start: camera allowed before, and the phone not in another call. */
    static boolean allowed(Context ctx) {
        if (ctx.checkSelfPermission(Manifest.permission.CAMERA) != PackageManager.PERMISSION_GRANTED) return false;
        try {
            AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
            int mode = am == null ? AudioManager.MODE_NORMAL : am.getMode();
            // In a phone or WhatsApp call: leave the camera alone (the busy-call check handles the rest).
            return mode == AudioManager.MODE_NORMAL || mode == AudioManager.MODE_RINGTONE;
        } catch (Exception e) {
            return false;
        }
    }

    void start() {
        if (wanted) return;
        if (!allowed(ctx)) return;
        try {
            cameras = (CameraManager) ctx.getSystemService(Context.CAMERA_SERVICE);
            if (cameras == null) return;
            frontId = null;
            for (String id : cameras.getCameraIdList()) {
                CameraCharacteristics c = cameras.getCameraCharacteristics(id);
                Integer facing = c.get(CameraCharacteristics.LENS_FACING);
                if (facing != null && facing == CameraCharacteristics.LENS_FACING_FRONT) {
                    frontId = id;
                    size = pickSize(c.get(CameraCharacteristics.SCALER_STREAM_CONFIGURATION_MAP));
                    break;
                }
            }
            if (frontId == null || size == null) return;
        } catch (Exception e) {
            log("no front camera: " + e.getClass().getSimpleName());
            return;
        }
        wanted = true;
        frameSeen = false;
        // The callback reports right away whether the front camera is free; it opens only then.
        try {
            cameras.registerAvailabilityCallback(availability, bg);
        } catch (Exception e) {
            stop(null);
        }
    }

    /** Turns the camera off. `done` runs (on the main thread) once it is fully released. */
    void stop(Runnable done) {
        if (!wanted && device == null && !opening) {
            if (done != null) main.post(done);
            return;
        }
        wanted = false;
        try { if (cameras != null) cameras.unregisterAvailabilityCallback(availability); } catch (Exception ignored) {}
        final Handler h = bg;
        final boolean[] fired = {false};
        Runnable finish = () -> {
            if (fired[0]) return;
            fired[0] = true;
            if (done != null) done.run();
        };
        onClosed = () -> main.post(finish);
        // Never hold up Answer for long, even if the camera is slow to let go.
        main.postDelayed(finish, 600);
        h.post(() -> {
            try { if (session != null) session.close(); } catch (Exception ignored) {}
            session = null;
            if (device != null) {
                try { device.close(); } catch (Exception e) { closedNow(); }
            } else if (!opening) {
                closedNow();
            }
        });
    }

    private void closedNow() {
        device = null;
        opening = false;
        if (surface != null) { try { surface.release(); } catch (Exception ignored) {} surface = null; }
        Runnable r = onClosed;
        onClosed = null;
        if (r != null) r.run();
        quitIfDone();
    }

    private final CameraManager.AvailabilityCallback availability = new CameraManager.AvailabilityCallback() {
        @Override public void onCameraAvailable(String id) {
            if (id.equals(frontId) && wanted && device == null && !opening) open();
        }
    };

    private void open() {
        if (!view.isAvailable()) return; // opens from onSurfaceTextureAvailable instead
        opening = true;
        try {
            cameras.openCamera(frontId, state, bg);
        } catch (SecurityException | CameraAccessException | IllegalArgumentException e) {
            opening = false;
            log("camera not opened: " + e.getClass().getSimpleName());
            quitIfDone();
        }
    }

    private final CameraDevice.StateCallback state = new CameraDevice.StateCallback() {
        @Override public void onOpened(CameraDevice d) {
            opening = false;
            device = d;
            if (!wanted) { d.close(); return; }
            try {
                SurfaceTexture st = view.getSurfaceTexture();
                if (st == null) { d.close(); return; }
                st.setDefaultBufferSize(size.getWidth(), size.getHeight());
                main.post(CallSelfPreview.this::fitToView);
                surface = new Surface(st);
                final CaptureRequest.Builder req = d.createCaptureRequest(CameraDevice.TEMPLATE_PREVIEW);
                req.addTarget(surface);
                req.set(CaptureRequest.CONTROL_MODE, CaptureRequest.CONTROL_MODE_AUTO);
                //noinspection deprecation (the list form works on every Android the app supports)
                d.createCaptureSession(Collections.singletonList(surface), new CameraCaptureSession.StateCallback() {
                    @Override public void onConfigured(CameraCaptureSession s) {
                        if (!wanted || device == null) { s.close(); return; }
                        session = s;
                        try { s.setRepeatingRequest(req.build(), null, bg); }
                        catch (Exception e) { log("preview did not start: " + e.getClass().getSimpleName()); }
                    }
                    @Override public void onConfigureFailed(CameraCaptureSession s) {
                        log("preview not set up");
                        d.close();
                    }
                }, bg);
            } catch (Exception e) {
                log("preview failed: " + e.getClass().getSimpleName());
                try { d.close(); } catch (Exception ignored) {}
            }
        }
        @Override public void onDisconnected(CameraDevice d) { try { d.close(); } catch (Exception ignored) {} }
        @Override public void onError(CameraDevice d, int error) { try { d.close(); } catch (Exception ignored) {} }
        @Override public void onClosed(CameraDevice d) { closedNow(); }
    };

    /** A preview size close to the screen's shape, no bigger than 1080p (light on the battery). */
    private Size pickSize(StreamConfigurationMap map) {
        if (map == null) return null;
        Size[] sizes = map.getOutputSizes(SurfaceTexture.class);
        if (sizes == null || sizes.length == 0) return null;
        android.util.DisplayMetrics dm = ctx.getResources().getDisplayMetrics();
        float screen = Math.max(dm.widthPixels, dm.heightPixels) / (float) Math.max(1, Math.min(dm.widthPixels, dm.heightPixels));
        Size best = null;
        float bestScore = Float.MAX_VALUE;
        for (Size s : sizes) {
            int lo = Math.min(s.getWidth(), s.getHeight()), hi = Math.max(s.getWidth(), s.getHeight());
            if (hi > 1920 || lo > 1080 || lo < 360) continue;
            float score = Math.abs(hi / (float) lo - screen) * 4f + (1080f - lo) / 1080f;
            if (score < bestScore) { bestScore = score; best = s; }
        }
        return best != null ? best : sizes[sizes.length - 1];
    }

    /** Fills the screen without stretching your face (crops the edges instead). */
    private void fitToView() {
        int vw = view.getWidth(), vh = view.getHeight();
        if (vw == 0 || vh == 0 || size == null) return;
        // The call screen is upright, so the camera's wide frame arrives turned to portrait.
        float bw = Math.min(size.getWidth(), size.getHeight());
        float bh = Math.max(size.getWidth(), size.getHeight());
        if (vw > vh) { float t = bw; bw = bh; bh = t; }
        float scale = Math.max(vw / bw, vh / bh);
        Matrix m = new Matrix();
        m.setScale(bw * scale / vw, bh * scale / vh, vw / 2f, vh / 2f);
        view.setTransform(m);
    }

    @Override public void onSurfaceTextureAvailable(SurfaceTexture st, int w, int h) {
        bg.post(() -> { if (wanted && device == null && !opening) open(); });
    }
    @Override public void onSurfaceTextureSizeChanged(SurfaceTexture st, int w, int h) { fitToView(); }
    @Override public boolean onSurfaceTextureDestroyed(SurfaceTexture st) { return true; }
    @Override public void onSurfaceTextureUpdated(SurfaceTexture st) {
        if (frameSeen || !wanted) return;
        frameSeen = true;
        if (listener != null) listener.onFirstFrame();
    }

    private void log(String s) { PushLog.add(ctx, "  your camera on the call screen: " + s); }
}
