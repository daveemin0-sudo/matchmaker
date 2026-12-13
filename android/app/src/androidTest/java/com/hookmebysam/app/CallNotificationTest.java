package com.hookmebysam.app;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertNotNull;
import static org.junit.Assert.assertNull;
import static org.junit.Assert.assertTrue;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationManager;
import android.content.Context;
import android.content.ContextWrapper;
import android.content.Intent;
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
        for (int i = 0; i < 20; i++) {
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
        assertEquals(NotificationHelper.CH_CALLS, n.getChannelId());
        assertTrue("keeps ringing", (n.flags & Notification.FLAG_INSISTENT) != 0);
        assertNotNull("opens the call screen", n.fullScreenIntent);
        assertEquals(Notification.CATEGORY_CALL, n.category);
        assertEquals(2, n.actions.length);
        assertEquals("Decline", n.actions[0].title.toString());
        // Android's call style labels the answer button "Video" for a video call.
        String answer = n.actions[1].title.toString();
        assertTrue("answer button, was " + answer, answer.equals("Answer") || answer.equals("Video"));
        assertEquals("Ada", n.extras.getCharSequence(Notification.EXTRA_TITLE).toString());
        assertEquals("on", NotificationHelper.channelState(ctx, NotificationHelper.CH_CALLS));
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
        assertEquals(NotificationHelper.CH_MESSAGES, sbn.getNotification().getChannelId());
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

    private void deliver_unchecked(Map<String, String> d) {
        try {
            deliver(d);
        } catch (Exception e) {
            throw new AssertionError(e);
        }
    }
}
