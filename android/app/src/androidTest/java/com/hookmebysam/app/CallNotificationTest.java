package com.hookmebysam.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.ContextWrapper;
import android.content.Intent;
import android.net.Uri;
import android.provider.Settings;
import android.os.Build;
import android.os.SystemClock;
import android.service.notification.StatusBarNotification;
import android.widget.TextView;

import androidx.lifecycle.Lifecycle;
import androidx.test.core.app.ActivityScenario;
import androidx.test.core.app.ApplicationProvider;
import androidx.test.ext.junit.runners.AndroidJUnit4;
import androidx.test.platform.app.InstrumentationRegistry;

import com.google.firebase.messaging.RemoteMessage;

import org.junit.After;
import org.junit.Before;
import org.junit.Test;
import org.junit.runner.RunWith;

import java.lang.reflect.Method;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

/** Runs on an Android emulator in CI (.github/workflows/android.yml). */
@RunWith(AndroidJUnit4.class)
public class CallNotificationTest {

    private Context ctx;
    private NotificationManager nm;

    @Before
    public void setUp() {
        ctx = ApplicationProvider.getApplicationContext();
        nm = ctx.getSystemService(NotificationManager.class);
        if (Build.VERSION.SDK_INT >= 33) {
            InstrumentationRegistry.getInstrumentation().getUiAutomation()
                    .grantRuntimePermission(ctx.getPackageName(), Manifest.permission.POST_NOTIFICATIONS);
        }
        NotificationHelper.cancelCall(ctx, null, false); // no call left ringing from another test
        nm.cancelAll();
        MainActivity.visible = false;
    }

    private void resetSounds() {
        ctx.getSharedPreferences("hmbs_sounds", Context.MODE_PRIVATE).edit().clear().commit();
        NotificationHelper.ensureChannels(ctx);
    }

    @Test
    public void thePhonesDefaultSoundsAreUsedUntilSomethingIsPicked() {
        resetSounds();
        NotificationChannel calls = nm.getNotificationChannel(NotificationHelper.callsChannel(ctx));
        NotificationChannel messages = nm.getNotificationChannel(NotificationHelper.messagesChannel(ctx));
        assertNotNull(calls);
        assertNotNull(messages);
        assertEquals(Settings.System.DEFAULT_RINGTONE_URI, calls.getSound());
        assertEquals(Settings.System.DEFAULT_NOTIFICATION_URI, messages.getSound());
        assertTrue(calls.shouldVibrate());
        assertTrue(SoundSettings.title(ctx, SoundSettings.CALL).startsWith("Default"));
        assertTrue(SoundSettings.isDefault(ctx, SoundSettings.MESSAGE));
        for (NotificationChannel ch : nm.getNotificationChannels()) {
            assertTrue("no Hook Me sound channels left: " + ch.getId(), !ch.getId().endsWith("_v3"));
        }
    }

    @Test
    public void aPickedRingtoneGetsItsOwnChannelAndTheOldOneIsRemoved() {
        resetSounds();
        String before = NotificationHelper.callsChannel(ctx);
        Uri alarm = Settings.System.DEFAULT_ALARM_ALERT_URI; // any phone sound other than the default ringtone
        SoundSettings.save(ctx, SoundSettings.CALL, alarm);
        NotificationHelper.ensureChannels(ctx);
        String after = NotificationHelper.callsChannel(ctx);
        assertTrue("a new channel for the new sound", !after.equals(before));
        assertNull("the old one is removed", nm.getNotificationChannel(before));
        assertEquals(alarm, nm.getNotificationChannel(after).getSound());
        assertEquals(alarm, SoundSettings.soundUri(ctx, SoundSettings.CALL));
        // Reading it back from the channel changes nothing (the app and the phone agree).
        SoundSettings.syncFromChannel(ctx, SoundSettings.CALL);
        assertEquals(after, NotificationHelper.callsChannel(ctx));
        assertEquals(alarm, SoundSettings.soundUri(ctx, SoundSettings.CALL));

        // None: no sound at all. Then back to the phone's default, on a channel never used before.
        SoundSettings.save(ctx, SoundSettings.CALL, null);
        NotificationHelper.ensureChannels(ctx);
        assertNull(nm.getNotificationChannel(NotificationHelper.callsChannel(ctx)).getSound());
        assertEquals("None", SoundSettings.title(ctx, SoundSettings.CALL));
        SoundSettings.save(ctx, SoundSettings.CALL, Settings.System.DEFAULT_RINGTONE_URI);
        NotificationHelper.ensureChannels(ctx);
        String back = NotificationHelper.callsChannel(ctx);
        assertTrue(!back.equals(before) && !back.equals(after));
        assertEquals(Settings.System.DEFAULT_RINGTONE_URI, nm.getNotificationChannel(back).getSound());

        // A call rings on the current channel.
        deliver_unchecked(call("c7"));
        StatusBarNotification sbn = find("call:c7");
        assertNotNull(sbn);
        assertEquals(back, sbn.getNotification().getChannelId());
        resetSounds();
    }

    @Test
    public void vibrateOffMeansTheMessagesChannelDoesNotBuzz() {
        resetSounds();
        SoundSettings.setVibrate(ctx, SoundSettings.MESSAGE, false);
        NotificationHelper.ensureChannels(ctx);
        NotificationChannel messages = nm.getNotificationChannel(NotificationHelper.messagesChannel(ctx));
        assertTrue(!messages.shouldVibrate());
        assertEquals(Settings.System.DEFAULT_NOTIFICATION_URI, messages.getSound());
        SoundSettings.setVibrate(ctx, SoundSettings.MESSAGE, true);
        NotificationHelper.ensureChannels(ctx);
        assertTrue(nm.getNotificationChannel(NotificationHelper.messagesChannel(ctx)).shouldVibrate());
        resetSounds();
    }

    @Test
    public void theAppCanOpenThePhonesSoundList() {
        android.content.Intent i = SoundSettings.pickerIntent(ctx, SoundSettings.CALL);
        assertNotNull("a sound picker answers on this phone", i.resolveActivity(ctx.getPackageManager()));
    }

    @After
    public void tearDown() {
        NotificationHelper.cancelCall(ctx, null, false);
        nm.cancelAll();
    }

    private static Map<String, String> call(String id) {
        Map<String, String> d = new HashMap<>();
        d.put("type", "incoming_call");
        d.put("callId", id);
        d.put("callType", "video");
        d.put("callerName", "Ada");
        d.put("callerId", "ada");
        d.put("matchId", "ada_bob");
        d.put("title", "📹 Incoming Video Call");
        return d;
    }

    private StatusBarNotification find(String tag) {
        // Up to 10 seconds: CI's emulator is sometimes slow. It returns as soon as it is there.
        for (int i = 0; i < 100; i++) {
            for (StatusBarNotification sbn : nm.getActiveNotifications()) {
                if (tag.equals(sbn.getTag())) return sbn;
            }
            SystemClock.sleep(100);
        }
        return null;
    }

    private void deliver(Map<String, String> data) throws Exception {
        HookMessagingService service = new HookMessagingService();
        Method attach = ContextWrapper.class.getDeclaredMethod("attachBaseContext", Context.class);
        attach.setAccessible(true);
        attach.invoke(service, ctx);
        service.onMessageReceived(new RemoteMessage.Builder("512221711818@fcm.googleapis.com").setData(data).build());
    }

    @Test
    public void aCallPushWithTheAppClosedRingsFullScreenWithAnswerAndDecline() throws Exception {
        deliver(call("c1"));
        StatusBarNotification sbn = find("call:c1");
        assertNotNull("the call notification is posted", sbn);
        Notification n = sbn.getNotification();
        assertEquals(NotificationHelper.callsChannel(ctx), n.getChannelId());
        assertTrue("keeps ringing", (n.flags & Notification.FLAG_INSISTENT) != 0);
        assertNotNull("opens the call screen", n.fullScreenIntent);
        assertEquals(Notification.CATEGORY_CALL, n.category);
        assertEquals(2, n.actions.length);
        assertEquals("Decline", n.actions[0].title.toString());
        // Android's call style labels the answer button "Video" for a video call.
        String answer = n.actions[1].title.toString();
        assertTrue("answer button, was " + answer, answer.equals("Answer") || answer.equals("Video"));
        assertEquals("Ada", n.extras.getCharSequence(Notification.EXTRA_TITLE).toString());
        assertEquals("on", NotificationHelper.channelState(ctx, NotificationHelper.callsChannel(ctx)));
    }

    @Test
    public void aHangUpStopsTheRingingAndLeavesAMissedCall() throws Exception {
        deliver(call("c2"));
        assertNotNull("the call rings first; log=" + PushLog.entries(ctx), find("call:c2"));
        Map<String, String> ended = new HashMap<>();
        ended.put("type", "call_ended");
        ended.put("callId", "c2");
        deliver(ended);
        SystemClock.sleep(300);
        for (StatusBarNotification sbn : nm.getActiveNotifications()) {
            assertTrue("ringing stopped", !"call:c2".equals(sbn.getTag()));
        }
        StatusBarNotification missed = find("chat:ada");
        assertNotNull("missed call left behind; log=" + PushLog.entries(ctx), missed);
        assertEquals("Missed video call", missed.getNotification().extras.getCharSequence(Notification.EXTRA_TITLE).toString());
    }

    @Test
    public void aMessagePushWithTheAppClosedIsShownWithItsTextHiddenOnTheLockScreen() throws Exception {
        Map<String, String> d = new HashMap<>();
        d.put("type", "new_message");
        d.put("matchId", "ada_bob");
        d.put("title", "💬 Ada");
        d.put("body", "hey you");
        deliver(d);
        StatusBarNotification sbn = find("chat:ada_bob");
        assertNotNull(sbn);
        assertEquals(NotificationHelper.messagesChannel(ctx), sbn.getNotification().getChannelId());
        assertNotNull(sbn.getNotification().publicVersion);
    }

    @Test
    public void withTheAppOnScreenCallsAreLeftToTheApp() throws Exception {
        MainActivity.visible = true;
        deliver(call("c3"));
        SystemClock.sleep(300);
        assertNull(find("call:c3"));
        List<String> log = PushLog.entries(ctx);
        boolean found = false;
        for (int i = 0; i < Math.min(4, log.size()); i++) found |= log.get(i).contains("app on screen");
        assertTrue(String.valueOf(log), found);
    }

    @Test
    public void theCallScreenShowsTheCallerAndDeclineStopsTheRinging() {
        deliver_unchecked(call("c4"));
        assertNotNull(find("call:c4"));
        Intent i = new Intent(ctx, IncomingCallActivity.class);
        for (Map.Entry<String, String> e : call("c4").entrySet()) i.putExtra(e.getKey(), e.getValue());
        try (ActivityScenario<IncomingCallActivity> s = ActivityScenario.launch(i)) {
            s.onActivity(a -> {
                assertEquals("Ada", ((TextView) a.findViewById(R.id.call_name)).getText().toString());
                assertEquals("Incoming video call", ((TextView) a.findViewById(R.id.call_kind)).getText().toString());
                a.findViewById(R.id.call_decline).performClick();
            });
            for (int w = 0; w < 50 && s.getState() != Lifecycle.State.DESTROYED; w++) SystemClock.sleep(100);
            assertEquals(Lifecycle.State.DESTROYED, s.getState());
        }
        assertNull(find("call:c4"));
        assertTrue(String.join(" | ", PushLog.entries(ctx)).contains("declined"));
    }

    @Test
    public void answerOnTheNotificationGoesThroughTheLockScreenSafeCallScreenAndConnects() throws Exception {
        deliver(call("c5"));
        StatusBarNotification sbn = find("call:c5");
        assertNotNull(sbn);
        Intent answer = new Intent(ctx, IncomingCallActivity.class);
        for (Map.Entry<String, String> e : call("c5").entrySet()) answer.putExtra(e.getKey(), e.getValue());
        answer.putExtra(IncomingCallActivity.EXTRA_AUTO_ANSWER, true);
        MainActivity.callActive = false;
        try (ActivityScenario<IncomingCallActivity> s = ActivityScenario.launch(answer)) {
            for (int w = 0; w < 50 && s.getState() != Lifecycle.State.DESTROYED; w++) SystemClock.sleep(100);
            assertEquals("the call screen closes itself", Lifecycle.State.DESTROYED, s.getState());
        }
        assertTrue("the app is allowed over the lock screen for the call", MainActivity.callActive);
        assertNull("ringing stopped", find("call:c5"));
        String log = "";
        for (int w = 0; w < 50 && !log.contains("app received: answer"); w++) {
            SystemClock.sleep(100);
            log = String.join(" | ", PushLog.entries(ctx));
        }
        assertTrue(log, log.contains("answered on the call screen"));
        assertTrue("the answer reached the app: " + log, log.contains("app received: answer"));
        MainActivity.callEnded();
        assertTrue(!MainActivity.callActive);
    }

    @Test
    public void answeringShowsTheConnectingScreenAtOnceWithTheCallersName() {
        Intent i = NotificationHelper.appIntent(ctx, call("c6"), "answer");
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(i)) {
            s.onActivity(a -> {
                TextView name = a.findViewById(R.id.connecting_name);
                assertNotNull("Connecting screen is up immediately", name);
                assertEquals("Ada", name.getText().toString());
                assertTrue(MainActivity.callActive);
            });
            MainActivity.hideConnectingScreen();
            SystemClock.sleep(300);
            s.onActivity(a -> assertNull("removed once the app's call screen is up", a.findViewById(R.id.connecting_name)));
            MainActivity.callEnded();
        }
        assertTrue(!MainActivity.callActive);
    }

    @Test
    public void whenAndroidClosesThePageTheAppOpensAgainInsteadOfCrashing() {
        try (ActivityScenario<MainActivity> s = ActivityScenario.launch(new Intent(ctx, MainActivity.class))) {
            final MainActivity[] first = new MainActivity[1];
            s.onActivity(a -> {
                first[0] = a;
                a.getBridge().getWebView().loadUrl("chrome://crash"); // ends only the page's process
            });
            // Unanswered, this ends the whole app, and this test with it.
            long until = SystemClock.uptimeMillis() + 15_000;
            while (!first[0].isFinishing() && SystemClock.uptimeMillis() < until) SystemClock.sleep(100);
            assertTrue("the screen whose page is gone is closed", first[0].isFinishing());
            until = SystemClock.uptimeMillis() + 15_000;
            while (!(MainActivity.isRunning() && MainActivity.visible) && SystemClock.uptimeMillis() < until) SystemClock.sleep(100);
            assertTrue("and the app is open again", MainActivity.isRunning() && MainActivity.visible);
        }
    }

    private void deliver_unchecked(Map<String, String> d) {
        try {
            deliver(d);
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }
}
