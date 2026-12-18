package com.hookmebysam.app;

import android.os.Build;
import android.telecom.Connection;
import android.telecom.ConnectionRequest;
import android.telecom.ConnectionService;
import android.telecom.PhoneAccountHandle;

import androidx.annotation.RequiresApi;

/** Android asks here for our side of a call registered by HookCall (Android 8 and newer). */
@RequiresApi(api = Build.VERSION_CODES.O)
public class HookConnectionService extends ConnectionService {
    @Override
    public Connection onCreateIncomingConnection(PhoneAccountHandle account, ConnectionRequest request) {
        return HookCall.create(this, request, false);
    }

    @Override
    public Connection onCreateOutgoingConnection(PhoneAccountHandle account, ConnectionRequest request) {
        return HookCall.create(this, request, true);
    }

    @Override
    public void onCreateIncomingConnectionFailed(PhoneAccountHandle account, ConnectionRequest request) {
        HookCall.failed(this, "incoming");
    }

    @Override
    public void onCreateOutgoingConnectionFailed(PhoneAccountHandle account, ConnectionRequest request) {
        HookCall.failed(this, "outgoing");
    }
}
