package com.rupeetrack.expancemaster;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.provider.Telephony;
import android.telephony.SmsMessage;
import java.util.LinkedHashMap;
import java.util.Map;

public class SmsBroadcastReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !Telephony.Sms.Intents.SMS_RECEIVED_ACTION.equals(intent.getAction())) {
            return;
        }

        SmsMessage[] messages = Telephony.Sms.Intents.getMessagesFromIntent(intent);
        if (messages == null || messages.length == 0) {
            return;
        }

        Map<String, StringBuilder> groupedBodies = new LinkedHashMap<>();
        Map<String, Long> groupedTimestamps = new LinkedHashMap<>();

        for (SmsMessage sms : messages) {
            if (sms == null) continue;
            String sender = sms.getDisplayOriginatingAddress();
            if (sender == null || sender.trim().isEmpty()) {
                sender = sms.getOriginatingAddress();
            }
            if (sender == null) {
                sender = "Unknown";
            }

            String part = sms.getMessageBody();
            if (part == null) {
                part = "";
            }

            StringBuilder builder = groupedBodies.get(sender);
            if (builder == null) {
                builder = new StringBuilder();
                groupedBodies.put(sender, builder);
                groupedTimestamps.put(sender, sms.getTimestampMillis());
            }
            builder.append(part);
        }

        for (Map.Entry<String, StringBuilder> entry : groupedBodies.entrySet()) {
            String sender = entry.getKey();
            String body = entry.getValue().toString().trim();
            long timestamp = groupedTimestamps.containsKey(sender)
                ? groupedTimestamps.get(sender)
                : System.currentTimeMillis();

            if (!body.isEmpty()) {
                SmsInboxPlugin.emitIncomingSms(sender, body, timestamp);
            }
        }
    }
}
