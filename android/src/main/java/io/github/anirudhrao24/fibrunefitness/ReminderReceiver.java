package io.github.anirudhrao24.fibrunefitness;

import android.app.AlarmManager;
import android.app.ActivityManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.job.JobInfo;
import android.app.job.JobScheduler;
import android.content.BroadcastReceiver;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Color;
import android.graphics.drawable.Icon;
import android.os.Build;
import android.os.PersistableBundle;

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
    static final String DUE_EXTRA = "due";
    private static final String REST_CHANNEL = "workout-timers";
    private static final String HABIT_CHANNEL = "workout-reminders";
    private static final long MINUTE = 60_000L;

    private enum Kind {
        REST(401, "rest"), WORKOUT(402, "workout"), STREAK(403, "streak"), CUSTOM(404, "custom"), TEST(405, "test");

        final int id;
        final String key;

        Kind(int id, String key) {
            this.id = id;
            this.key = key;
        }

        String dueKey() {
            return "due." + key;
        }

        boolean oneShot() {
            return this == REST || this == TEST;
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
        SharedPreferences.Editor changes = saved.edit().putLong("restAt", restAt)
                .putString("workout", workout).putString("streak", streak)
                .putString("custom", custom).putString("message", text)
                .putString("lastWorkout", lastWorkout);
        if (newRest) changes.remove(Kind.REST.dueKey());
        if (newWorkout) changes.remove(Kind.WORKOUT.dueKey());
        if (newStreak) changes.remove(Kind.STREAK.dueKey());
        if (newCustom) changes.remove(Kind.CUSTOM.dueKey());
        changes.apply();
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

    static boolean channelBlocked(Context context, boolean rest) {
        NotificationChannel channel = context.getSystemService(NotificationManager.class)
                .getNotificationChannel(rest ? REST_CHANNEL : HABIT_CHANNEL);
        return channel != null && channel.getImportance() == NotificationManager.IMPORTANCE_NONE;
    }

    static boolean backgroundRestricted(Context context) {
        return Build.VERSION.SDK_INT >= Build.VERSION_CODES.P &&
                context.getSystemService(ActivityManager.class).isBackgroundRestricted();
    }

    static void testReminder(Context context) {
        if (!notificationsEnabled(context) || channelBlocked(context, false)) return;
        long due = System.currentTimeMillis() + 20_000;
        if (preferences(context).edit().putLong(Kind.TEST.dueKey(), due).commit())
            schedule(context, Kind.TEST);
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
        long nowMillis = now.toInstant().toEpochMilli();
        long booked = saved.getLong(kind.dueKey(), 0);
        long due = booked;
        if (due == 0 && kind != Kind.TEST) due = kind == Kind.REST
                ? saved.getLong("restAt", 0)
                : nextReminder(saved.getString(kind.key, ""), kind == Kind.STREAK, now);
        Intent intent = new Intent(context, ReminderReceiver.class).setAction(DELIVER)
                .putExtra("kind", kind.id).putExtra(DUE_EXTRA, due);
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        JobScheduler jobs = context.getSystemService(JobScheduler.class);
        if (due == 0) {
            PendingIntent old = PendingIntent.getBroadcast(context, kind.id, intent,
                    PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
            if (old != null) {
                alarms.cancel(old);
                old.cancel();
            }
            jobs.cancel(kind.id);
            return;
        }
        // The receiver and the job share one durable deadline. Reopening the Activity
        // must never replace a scheduled occurrence with tomorrow's reminder.
        if (booked != due && !saved.edit().putLong(kind.dueKey(), due).commit()) return;
        if (due <= nowMillis) {
            deliver(context, kind.id, due);
            return;
        }
        PendingIntent delivery = PendingIntent.getBroadcast(context, kind.id, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        boolean exact = canScheduleRestExactly(context);
        try {
            if (exact) alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due, delivery);
            else alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due, delivery);
        } catch (SecurityException ignored) {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, due, delivery);
        }

        JobInfo existing = jobs.getPendingJob(kind.id);
        if (existing == null || existing.getExtras().getLong(DUE_EXTRA) != due) {
            PersistableBundle extras = new PersistableBundle();
            extras.putLong(DUE_EXTRA, due);
            long wait = due - nowMillis + (kind.oneShot() ? 30_000 : 2 * MINUTE);
            try {
                jobs.schedule(new JobInfo.Builder(kind.id, new ComponentName(context, ReminderJob.class))
                        .setExtras(extras).setPersisted(true)
                        .setMinimumLatency(wait).setOverrideDeadline(wait + 2 * MINUTE)
                        .build());
            } catch (IllegalStateException ignored) {}
        }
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
            if (Intent.ACTION_TIME_CHANGED.equals(intent.getAction()) || Intent.ACTION_TIMEZONE_CHANGED.equals(intent.getAction())) {
                preferences(context).edit().remove(Kind.WORKOUT.dueKey()).remove(Kind.CUSTOM.dueKey())
                        .remove(Kind.STREAK.dueKey()).apply();
            }
            reschedule(context);
            return;
        }
        deliver(context, intent.getIntExtra("kind", 0), intent.getLongExtra(DUE_EXTRA, 0));
    }

    static void deliver(Context context, int id, long due) {
        Kind kind = Kind.fromId(id);
        if (kind == null) return;
        SharedPreferences saved = preferences(context);
        long now = System.currentTimeMillis();
        if (!isDue(saved.getLong(kind.dueKey(), 0), due, now)) return;
        SharedPreferences.Editor claim = saved.edit().remove(kind.dueKey());
        if (kind == Kind.REST) claim.remove("restAt");
        if (!claim.commit()) return;
        if (kind.oneShot()) {
            schedule(context, kind);
            if (now - due < 10 * MINUTE) {
                if (kind == Kind.REST) show(context, kind, "Rest complete", "Your next set is ready.");
                else show(context, kind, "Fibrune test reminder", "Background reminders are working.");
            }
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

    static boolean isDue(long saved, long delivered, long now) {
        return delivered > 0 && saved == delivered && now >= delivered;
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
                .setLargeIcon(Icon.createWithResource(context, R.drawable.fibrune))
                .setColor(Color.rgb(193, 251, 88))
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
