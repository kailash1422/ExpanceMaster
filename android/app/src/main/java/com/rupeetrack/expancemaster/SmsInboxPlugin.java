package com.rupeetrack.expancemaster;

import android.Manifest;
import android.content.ComponentName;
import android.content.ContentResolver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.provider.Telephony;
import android.text.TextUtils;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;
import java.lang.ref.WeakReference;
import org.json.JSONArray;
import org.json.JSONObject;

@CapacitorPlugin(
    name = "SmsInbox",
    permissions = {
        @Permission(
            alias = "sms",
            strings = { Manifest.permission.READ_SMS, Manifest.permission.RECEIVE_SMS }
        )
    }
)
public class SmsInboxPlugin extends Plugin {

    private static final String PREFS_NAME = "RupeeTrackPaymentQueue";
    private static final String KEY_QUEUED_EVENTS = "queued_events";
    private static final int MAX_QUEUED_EVENTS = 100;
    private static final Object QUEUE_LOCK = new Object();

    private static WeakReference<SmsInboxPlugin> activeInstance;

    @Override
    public void load() {
        super.load();
        activeInstance = new WeakReference<>(this);
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance != null && activeInstance.get() == this) {
            activeInstance = null;
        }
        super.handleOnDestroy();
    }

    public static void emitIncomingSms(String sender, String body, long timestamp) {
        if (activeInstance == null) {
            return;
        }
        SmsInboxPlugin plugin = activeInstance.get();
        if (plugin == null) {
            return;
        }

        JSObject payload = new JSObject();
        payload.put("sender", sender);
        payload.put("body", body);
        payload.put("timestamp", timestamp);

        new Handler(Looper.getMainLooper()).post(() -> {
            SmsInboxPlugin current = activeInstance != null ? activeInstance.get() : null;
            if (current != null) {
                current.notifyListeners("smsReceived", payload, true);
            }
        });
    }

    public static void emitOrQueueNotification(
        Context context,
        String sender,
        String body,
        long timestamp
    ) {
        SmsInboxPlugin plugin = activeInstance != null ? activeInstance.get() : null;
        if (plugin != null) {
            emitIncomingSms(sender, body, timestamp);
            return;
        }

        if (context == null) {
            return;
        }

        synchronized (QUEUE_LOCK) {
            try {
                SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                String raw = prefs.getString(KEY_QUEUED_EVENTS, "[]");
                JSONArray array = new JSONArray(raw);
                JSONObject item = new JSONObject();
                item.put("sender", sender);
                item.put("body", body);
                item.put("timestamp", timestamp);
                array.put(item);

                // Keep only the latest MAX_QUEUED_EVENTS items
                if (array.length() > MAX_QUEUED_EVENTS) {
                    JSONArray trimmed = new JSONArray();
                    for (int i = array.length() - MAX_QUEUED_EVENTS; i < array.length(); i++) {
                        trimmed.put(array.get(i));
                    }
                    array = trimmed;
                }

                prefs.edit().putString(KEY_QUEUED_EVENTS, array.toString()).apply();
            } catch (Exception ignored) {
                // Ignore storage errors inside background listener
            }
        }
    }

    @PluginMethod
    public void hasSmsPermission(PluginCall call) {
        boolean granted = getPermissionState("sms") == PermissionState.GRANTED;
        JSObject result = new JSObject();
        result.put("granted", granted);
        call.resolve(result);
    }

    @PluginMethod
    public void requestSmsPermission(PluginCall call) {
        if (getPermissionState("sms") == PermissionState.GRANTED) {
            JSObject result = new JSObject();
            result.put("granted", true);
            call.resolve(result);
            return;
        }
        requestPermissionForAlias("sms", call, "smsPermissionCallback");
    }

    @PermissionCallback
    private void smsPermissionCallback(PluginCall call) {
        if (call == null) {
            return;
        }
        boolean granted = getPermissionState("sms") == PermissionState.GRANTED;
        JSObject result = new JSObject();
        result.put("granted", granted);
        call.resolve(result);
    }

    @PluginMethod
    public void hasNotificationListenerPermission(PluginCall call) {
        boolean granted = isNotificationServiceEnabled(getContext());
        JSObject result = new JSObject();
        result.put("granted", granted);
        call.resolve(result);
    }

    @PluginMethod
    public void openNotificationListenerSettings(PluginCall call) {
        try {
            Intent intent = new Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS);
            intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(intent);
            call.resolve();
        } catch (Exception ex) {
            call.reject("Could not open Notification Access settings: " + ex.getMessage(), ex);
        }
    }

    @PluginMethod
    public void drainQueuedNotifications(PluginCall call) {
        JSArray messages = new JSArray();
        synchronized (QUEUE_LOCK) {
            try {
                SharedPreferences prefs = getContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
                String raw = prefs.getString(KEY_QUEUED_EVENTS, "[]");
                JSONArray array = new JSONArray(raw);
                for (int i = 0; i < array.length(); i++) {
                    JSONObject obj = array.optJSONObject(i);
                    if (obj == null) continue;
                    JSObject item = new JSObject();
                    item.put("sender", obj.optString("sender", "Notification"));
                    item.put("body", obj.optString("body", ""));
                    item.put("timestamp", obj.optLong("timestamp", System.currentTimeMillis()));
                    messages.put(item);
                }
                prefs.edit().putString(KEY_QUEUED_EVENTS, "[]").apply();
            } catch (Exception ex) {
                call.reject("Failed to read queued payment notifications: " + ex.getMessage(), ex);
                return;
            }
        }
        JSObject result = new JSObject();
        result.put("messages", messages);
        call.resolve(result);
    }

    private static boolean isNotificationServiceEnabled(Context context) {
        String pkgName = context.getPackageName();
        String flat = Settings.Secure.getString(
            context.getContentResolver(),
            "enabled_notification_listeners"
        );
        if (TextUtils.isEmpty(flat)) {
            return false;
        }
        String[] names = flat.split(":");
        for (String name : names) {
            ComponentName cn = ComponentName.unflattenFromString(name);
            if (cn != null && TextUtils.equals(pkgName, cn.getPackageName())) {
                return true;
            }
        }
        return false;
    }

    @PluginMethod
    public void getRecentSms(PluginCall call) {
        if (getPermissionState("sms") != PermissionState.GRANTED) {
            call.reject("SMS permission not granted.", "SMS_PERMISSION_DENIED");
            return;
        }

        long defaultSince = System.currentTimeMillis() - (30L * 24L * 60L * 60L * 1000L);
        long sinceTimestamp = call.getDouble("sinceTimestamp") != null
            ? call.getDouble("sinceTimestamp").longValue()
            : defaultSince;
        int limit = call.getInt("limit", 100);
        if (limit <= 0) {
            limit = 100;
        }
        if (limit > 300) {
            limit = 300;
        }

        JSArray messages = new JSArray();
        ContentResolver resolver = getContext().getContentResolver();
        String[] projection = new String[] {
            Telephony.Sms._ID,
            Telephony.Sms.ADDRESS,
            Telephony.Sms.BODY,
            Telephony.Sms.DATE
        };

        try (Cursor cursor = resolver.query(
            Telephony.Sms.Inbox.CONTENT_URI,
            projection,
            Telephony.Sms.DATE + " >= ?",
            new String[] { String.valueOf(sinceTimestamp) },
            Telephony.Sms.DATE + " DESC"
        )) {
            if (cursor != null) {
                int idIdx = cursor.getColumnIndex(Telephony.Sms._ID);
                int addrIdx = cursor.getColumnIndex(Telephony.Sms.ADDRESS);
                int bodyIdx = cursor.getColumnIndex(Telephony.Sms.BODY);
                int dateIdx = cursor.getColumnIndex(Telephony.Sms.DATE);

                int count = 0;
                while (cursor.moveToNext() && count < limit) {
                    String id = idIdx >= 0 ? cursor.getString(idIdx) : "";
                    String sender = addrIdx >= 0 ? cursor.getString(addrIdx) : "Unknown";
                    String body = bodyIdx >= 0 ? cursor.getString(bodyIdx) : "";
                    long date = dateIdx >= 0 ? cursor.getLong(dateIdx) : System.currentTimeMillis();

                    if (body == null || body.trim().isEmpty()) {
                        continue;
                    }

                    JSObject item = new JSObject();
                    item.put("id", id != null ? id : String.valueOf(date));
                    item.put("sender", sender != null ? sender : "Unknown");
                    item.put("body", body);
                    item.put("timestamp", date);
                    messages.put(item);
                    count++;
                }
            }
        } catch (Exception ex) {
            call.reject("Failed to read SMS inbox: " + ex.getMessage(), ex);
            return;
        }

        JSObject result = new JSObject();
        result.put("messages", messages);
        call.resolve(result);
    }
}
