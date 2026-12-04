package com.rupeetrack.expancemaster;

import android.app.Notification;
import android.os.Bundle;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;

public class PaymentNotificationListenerService extends NotificationListenerService {

    private static final Map<String, String> KNOWN_PAYMENT_PACKAGES;

    static {
        Map<String, String> map = new HashMap<>();
        map.put("com.google.android.apps.nbu.paisa.user", "Google Pay");
        map.put("com.phonepe.app", "PhonePe");
        map.put("net.one97.paytm", "Paytm");
        map.put("in.org.npci.upiapp", "BHIM UPI");
        map.put("in.amazon.mShop.android.shopping", "Amazon Pay");
        map.put("com.dreamplug.androidapp", "CRED");
        map.put("com.naviapp", "Navi UPI");
        map.put("com.fampay.in", "FamPay");
        map.put("money.jupiter", "Jupiter");
        map.put("com.epifi.paisa", "Fi Money");
        map.put("com.google.android.apps.messaging", "Messages");
        map.put("com.android.messaging", "Messages");
        map.put("com.samsung.android.messaging", "Samsung Messages");
        map.put("com.snapwork.hdfc", "HDFC Bank");
        map.put("com.hdfc.payzapp", "PayZapp");
        map.put("com.sbi.lotusintouch", "YONO SBI");
        map.put("com.sbi.SBIFreedomPlus", "SBI YONO Lite");
        map.put("com.csam.icici.bank.imobile", "iMobile Pay");
        map.put("com.axis.mobile", "Axis Mobile");
        map.put("com.msf.kbank.mobile", "Kotak Bank");
        map.put("com.kotak811mobilebankingapp.android", "Kotak 811");
        map.put("com.indusind.indusmobile", "IndusMobile");
        map.put("com.idfcfirstbank.optimus", "IDFC FIRST");
        map.put("com.bankofbaroda.mconnect", "bob World");
        map.put("com.canarabank.mobility", "Canara ai1");
        KNOWN_PAYMENT_PACKAGES = Collections.unmodifiableMap(map);
    }

    private static boolean isSupportedPackage(String pkg) {
        if (pkg == null || pkg.isEmpty()) {
            return false;
        }
        if ("com.rupeetrack.expancemaster".equals(pkg)) {
            return false;
        }
        if (KNOWN_PAYMENT_PACKAGES.containsKey(pkg)) {
            return true;
        }
        String lower = pkg.toLowerCase();
        // Allow other banking/UPI/SMS apps while ignoring chat/social apps
        if (lower.contains("whatsapp") || lower.contains("telegram") || lower.contains("instagram")
            || lower.contains("facebook") || lower.contains("snapchat") || lower.contains("discord")) {
            return false;
        }
        return lower.contains("bank")
            || lower.contains("upi")
            || lower.contains("paisa")
            || lower.contains("paytm")
            || lower.contains("phonepe")
            || lower.contains("wallet")
            || lower.contains("messaging")
            || lower.contains(".sms");
    }

    @Override
    public void onNotificationPosted(StatusBarNotification sbn) {
        if (sbn == null || sbn.getNotification() == null) {
            return;
        }
        Notification notification = sbn.getNotification();
        if ((notification.flags & Notification.FLAG_ONGOING_EVENT) != 0
            || (notification.flags & Notification.FLAG_GROUP_SUMMARY) != 0) {
            return;
        }

        String pkg = sbn.getPackageName();
        if (!isSupportedPackage(pkg)) {
            return;
        }

        Bundle extras = notification.extras;
        if (extras == null) {
            return;
        }

        CharSequence titleSeq = extras.getCharSequence(Notification.EXTRA_TITLE);
        CharSequence bigTextSeq = extras.getCharSequence(Notification.EXTRA_BIG_TEXT);
        CharSequence textSeq = extras.getCharSequence(Notification.EXTRA_TEXT);

        String title = titleSeq != null ? titleSeq.toString().trim() : "";
        String content = bigTextSeq != null
            ? bigTextSeq.toString().trim()
            : (textSeq != null ? textSeq.toString().trim() : "");

        if (content.isEmpty()) {
            return;
        }

        String combinedBody = title.isEmpty() ? content : (title + ": " + content);
        String senderLabel = KNOWN_PAYMENT_PACKAGES.containsKey(pkg)
            ? KNOWN_PAYMENT_PACKAGES.get(pkg)
            : (!title.isEmpty() ? title : pkg);

        long timestamp = sbn.getPostTime() > 0 ? sbn.getPostTime() : System.currentTimeMillis();
        SmsInboxPlugin.emitOrQueueNotification(getApplicationContext(), senderLabel, combinedBody, timestamp);
    }
}
