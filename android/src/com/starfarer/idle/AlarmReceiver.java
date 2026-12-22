package com.starfarer.idle;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

/** Fires when a mission, voyage or skill finishes while the game is closed or in the background. */
public class AlarmReceiver extends BroadcastReceiver {
    static final String CHANNEL = "lagrange_done";
    static final String PREFS = "lagrange_alarms";

    static PendingIntent alarmIntent(Context ctx, String key, String title, String text, long at, int flags) {
        Intent i = new Intent(ctx, AlarmReceiver.class);
        i.setAction("com.starfarer.idle.ALARM." + key);
        i.putExtra("key", key);
        i.putExtra("title", title);
        i.putExtra("text", text);
        i.putExtra("at", at);
        return PendingIntent.getBroadcast(ctx, key.hashCode(), i, flags | PendingIntent.FLAG_IMMUTABLE);
    }

    static synchronized void schedule(Context ctx, String key, String title, String text, long at) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        PendingIntent pi = alarmIntent(ctx, key, title, text, at, PendingIntent.FLAG_UPDATE_CURRENT);
        am.cancel(pi);
        if (at <= System.currentTimeMillis()) {
            p.edit().remove("at_" + key).apply();
            return;
        }
        p.edit().putLong("at_" + key, at).apply();
        am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
    }

    static synchronized void cancel(Context ctx, String key) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().remove("at_" + key).apply();
        PendingIntent pi = alarmIntent(ctx, key, "", "", 0L, PendingIntent.FLAG_UPDATE_CURRENT);
        am.cancel(pi);
        pi.cancel();
    }

    @Override
    public void onReceive(Context ctx, Intent intent) {
        String key = intent.getStringExtra("key");
        if (key == null) return;
        // while the game is on screen it already tells the player itself
        if (MainActivity.foreground && !"test".equals(key)) return;
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        long savedAt = p.getLong("at_" + key, 0L);
        long intentAt = intent.getLongExtra("at", 0L);
        if (savedAt == 0L || (intentAt != 0L && intentAt != savedAt)) return;
        long now = System.currentTimeMillis();
        // Guard against early RTC wakeups / clock syncs: never notify before the target timestamp
        if (now + 500L < savedAt) {
            schedule(ctx, key, intent.getStringExtra("title"), intent.getStringExtra("text"), savedAt);
            return;
        }
        p.edit().remove("at_" + key).apply();
        try {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(Context.NOTIFICATION_SERVICE);
            Notification.Builder b;
            if (Build.VERSION.SDK_INT >= 26) {
                // compiled against API 23, so the newer calls go through reflection
                Class<?> ch = Class.forName("android.app.NotificationChannel");
                Object c = ch.getConstructor(String.class, CharSequence.class, int.class)
                        .newInstance(CHANNEL, "Missions and training", 3);
                nm.getClass().getMethod("createNotificationChannel", ch).invoke(nm, c);
                b = Notification.Builder.class.getConstructor(Context.class, String.class).newInstance(ctx, CHANNEL);
            } else {
                b = new Notification.Builder(ctx);
            }
            int icon = ctx.getResources().getIdentifier("ic_stat", "drawable", ctx.getPackageName());
            Intent open = new Intent(ctx, MainActivity.class);
            open.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
            PendingIntent tap = PendingIntent.getActivity(ctx, 0, open,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            b.setSmallIcon(icon != 0 ? icon : ctx.getApplicationInfo().icon)
                    .setContentTitle(intent.getStringExtra("title"))
                    .setContentText(intent.getStringExtra("text"))
                    .setContentIntent(tap).setAutoCancel(true)
                    .setPriority(Notification.PRIORITY_DEFAULT).setDefaults(Notification.DEFAULT_ALL);
            nm.notify(key.hashCode(), b.build());
        } catch (Exception e) {
            // a failed notification must never crash the app
        }
    }
}
