package com.hookmebysam.app;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

import com.getcapacitor.JSObject;

/** Mute or Hang up, tapped on the floating call box: the web app does it, as if its own button was pressed. */
public class CallBoxActionReceiver extends BroadcastReceiver {
    static final String ACTION = "com.hookmebysam.app.CALL_BOX_ACTION";
    static final String EXTRA_WHAT = "what"; // "mute" or "hangup"

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!ACTION.equals(intent.getAction())) return;
        String what = intent.getStringExtra(EXTRA_WHAT);
        if (!"mute".equals(what) && !"hangup".equals(what)) return;
        PushLog.add(context, "  floating call box: " + what);
        JSObject o = new JSObject();
        o.put("action", what);
        HookPushPlugin.emit("callBoxAction", o);
    }
}
