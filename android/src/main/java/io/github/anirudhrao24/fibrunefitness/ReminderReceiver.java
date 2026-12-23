package io.github.anirudhrao24.fibrunefitness;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;

import org.json.JSONObject;

import java.time.DayOfWeek;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.ZonedDateTime;
import java.time.temporal.TemporalAdjusters;

public final class ReminderReceiver extends BroadcastReceiver {
    private static final String DELIVER = "io.github.anirudhrao24.fibrunefitness.DELIVER_REMINDER";
    private static final String REST_CHANNEL = "workout-timers";
    private static final String HABIT_CHANNEL = "workout-reminders";
    private static final long MINUTE = 60_000L;

    private enum Kind {
        REST(401, "rest"), WORKOUT(402, "workout"), STREAK(403, "streak"), CUSTOM(404, "custom");

        final int id;
        final String key;

        Kind(int id, String key) {
            this.id = id;
            this.key = key;
        }

        static Kind fromId(int id) {
            for (Kind value : values()) if (value.id == id) return value;
            return null;
        }
    }

    private static SharedPreferences preferences(Context context) {
        return context.getSharedPreferences("fibrune-reminders", Context.MODE_PRIVATE);
    }

    static void apply(Context context, JSONObject request) {
        SharedPreferences saved = preferences(context);
        long now = System.currentTimeMillis();
        long restAt = request.optLong("restAt");
        if (restAt <= now || restAt > now + 15 * MINUTE) restAt = 0;
        String workout = safeTime(request.optString("workout"));
        String streak = safeTime(request.optString("streak"));
        String custom = safeTime(request.optString("custom"));
        String text = request.optString("message").trim();
        if (text.length() > 80) text = text.substring(0, 80);
        String lastWorkout = request.optString("lastWorkout");
        if (!lastWorkout.matches("\\d{4}-\\d{2}-\\d{2}")) lastWorkout = "";
        boolean newRest = restAt != saved.getLong("restAt", 0);
        boolean newWorkout = !workout.equals(saved.getString("workout", ""));
        boolean newStreak = !streak.equals(saved.getString("streak", ""));
        boolean newCustom = !custom.equals(saved.getString("custom", ""));
        saved.edit().putLong("restAt", restAt)
                .putString("workout", workout).putString("streak", streak)
                .putString("custom", custom).putString("message", text)
                .putString("lastWorkout", lastWorkout).apply();
        if (newRest) schedule(context, Kind.REST);
        if (newWorkout) schedule(context, Kind.WORKOUT);
        if (newStreak) schedule(context, Kind.STREAK);
        if (newCustom) schedule(context, Kind.CUSTOM);
    }

    static void clear(Context context) {
        preferences(context).edit().clear().apply();
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        for (Kind kind : Kind.values()) {
            schedule(context, kind);
            notifications.cancel(kind.id);
        }
    }

    static boolean canScheduleRestExactly(Context context) {
        return Build.VERSION.SDK_INT < Build.VERSION_CODES.S ||
                context.getSystemService(AlarmManager.class).canScheduleExactAlarms();
    }

    static boolean notificationsEnabled(Context context) {
        return context.getSystemService(NotificationManager.class).areNotificationsEnabled();
    }

    private static String safeTime(String value) {
        return value.matches("(?:[01]\\d|2[0-3]):[0-5]\\d") ? value : "";
    }

    static void reschedule(Context context) {
        for (Kind kind : Kind.values()) schedule(context, kind);
    }

    private static void schedule(Context context, Kind kind) {
        SharedPreferences saved = preferences(context);
        ZonedDateTime now = ZonedDateTime.now();
        long due = kind == Kind.REST ? saved.getLong("restAt", 0)
                : nextReminder(saved.getString(kind.key, ""), kind == Kind.STREAK, now);
        Intent intent = new Intent(context, ReminderReceiver.class).setAction(DELIVER)
                .putExtra("kind", kind.id).putExtra("due", due);
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        if (due <= now.toInstant().toEpochMilli()) {
            PendingIntent old = PendingIntent.getBroadcast(context, kind.id, intent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (old != null) {
                alarms.cancel(old);
                old.cancel();
            }
            return;
        }
        PendingIntent delivery = PendingIntent.getBroadcast(context, kind.id, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        if (kind == Kind.REST && canScheduleRestExactly(context)) {
            try {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due, delivery);
                return;
            } catch (SecurityException ignored) {
                // The system can revoke precise alarm access between applying settings and scheduling.
            }
        }
        alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due, delivery);
    }

    static long nextReminder(String time, boolean weekly, ZonedDateTime now) {
        if (safeTime(time).isEmpty()) return 0;
        LocalDate date = now.toLocalDate();
        if (weekly) date = date.with(TemporalAdjusters.nextOrSame(DayOfWeek.SUNDAY));
        LocalTime reminderTime = LocalTime.parse(time);
        ZonedDateTime next = date.atTime(reminderTime).atZone(now.getZone());
        if (!next.isAfter(now)) next = date.plusDays(weekly ? 7 : 1).atTime(reminderTime).atZone(now.getZone());
        return next.toInstant().toEpochMilli();
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        if (!DELIVER.equals(intent.getAction())) {
            reschedule(context);
            return;
        }
        Kind kind = Kind.fromId(intent.getIntExtra("kind", 0));
        if (kind == null) return;
        SharedPreferences saved = preferences(context);
        long due = intent.getLongExtra("due", 0);
        long now = System.currentTimeMillis();
        if (kind == Kind.REST) {
            if (due <= 0 || saved.getLong("restAt", 0) != due || due > now) return;
            saved.edit().remove("restAt").apply();
            if (now - due < 10 * MINUTE) show(context, kind, "Rest complete", "Your next set is ready.");
            return;
        }

        String time = saved.getString(kind.key, "");
        if (safeTime(time).isEmpty()) return;
        schedule(context, kind);
        ZonedDateTime scheduled = Instant.ofEpochMilli(due).atZone(ZoneId.systemDefault());
        LocalDate today = LocalDate.now();
        long todayAtTime = today.atTime(LocalTime.parse(time)).atZone(scheduled.getZone()).toInstant().toEpochMilli();
        if (due != todayAtTime || due > now) return;
        String lastWorkout = saved.getString("lastWorkout", "");
        if (kind == Kind.WORKOUT && !today.toString().equals(lastWorkout)) {
            show(context, kind, "Workout reminder", "Open Fibrune when you’re ready to train.");
        } else if (kind == Kind.STREAK && weeklyStreakAtRisk(lastWorkout, today)) {
            show(context, kind, "Weekly workout streak", "You can still log a session this week.");
        } else if (kind == Kind.CUSTOM) {
            String message = saved.getString("message", "");
            show(context, kind, "Fibrune reminder", message.isEmpty() ? "You have a reminder." : message);
        }
    }

    static boolean weeklyStreakAtRisk(String lastWorkout, LocalDate today) {
        if (today.getDayOfWeek() != DayOfWeek.SUNDAY) return false;
        LocalDate monday = today.minusDays(6);
        return lastWorkout.compareTo(monday.minusWeeks(1).toString()) >= 0 &&
                lastWorkout.compareTo(monday.toString()) < 0;
    }

    private static void show(Context context, Kind kind, String title, String message) {
        if (!notificationsEnabled(context)) return;
        NotificationManager manager = context.getSystemService(NotificationManager.class);
        boolean rest = kind == Kind.REST;
        NotificationChannel channel = new NotificationChannel(
                rest ? REST_CHANNEL : HABIT_CHANNEL, rest ? "Rest timers" : "Workout reminders",
                rest ? NotificationManager.IMPORTANCE_HIGH : NotificationManager.IMPORTANCE_DEFAULT);
        if (rest) channel.enableVibration(true);
        manager.createNotificationChannel(channel);
        Intent open = new Intent(context, MainActivity.class)
                .setFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent tap = PendingIntent.getActivity(context, kind.id, open, PendingIntent.FLAG_IMMUTABLE);
        Notification notification = new Notification.Builder(context, channel.getId())
                .setSmallIcon(R.drawable.fibrune_notification)
                .setContentTitle(title)
                .setContentText(message)
                .setStyle(new Notification.BigTextStyle().bigText(message))
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setContentIntent(tap)
                .setAutoCancel(true)
                .build();
        try {
            manager.notify(kind.id, notification);
        } catch (SecurityException ignored) {
            // Notification permission may have changed while delivering the reminder.
        }
    }
}
