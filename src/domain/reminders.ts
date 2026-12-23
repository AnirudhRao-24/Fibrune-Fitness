import type { Workout } from "./engine.ts";
import { day } from "./tracking.ts";

export const reminderKinds = ["workout", "streak", "custom"] as const;
export type ReminderKind = (typeof reminderKinds)[number];
type ScheduledReminder = { enabled: boolean; time: string };
export type ReminderSettings = {
  rest: boolean;
  workout: ScheduledReminder;
  streak: ScheduledReminder;
  custom: ScheduledReminder;
  message: string;
};

export function defaultReminders(): ReminderSettings {
  return {
    rest: true,
    workout: { enabled: false, time: "18:00" },
    streak: { enabled: false, time: "17:00" },
    custom: { enabled: false, time: "09:00" },
    message: "",
  };
}

export function isReminderTime(value: unknown): value is string {
  return typeof value === "string" && /^(?:[01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function readReminders(raw: string | null): ReminderSettings {
  const result = defaultReminders();
  try {
    const stored = raw ? JSON.parse(raw) : undefined;
    if (typeof stored?.rest === "boolean") result.rest = stored.rest;
    if (typeof stored?.message === "string") result.message = stored.message.slice(0, 80);
    for (const kind of reminderKinds) {
      const saved = stored?.[kind];
      if (isReminderTime(saved?.time)) {
        result[kind] = { enabled: saved.enabled === true, time: saved.time };
      }
    }
  } catch {}
  return result;
}

function monday(at: number, weeks = 0) {
  const weekday = new Date(at).getDay();
  return day(at, weeks * 7 - ((weekday + 6) % 7));
}

export function workoutHistory(log: Workout[], now = Date.now()) {
  const valid = log.filter((workout) => workout.at <= now && workout.sets.length);
  const latest = valid.reduce((last, workout) => Math.max(last, workout.at), -Infinity);
  const weeks = new Set(valid.map((workout) => monday(workout.at)));
  let offset = weeks.has(monday(now)) ? 0 : -1;
  const first = offset;
  while (weeks.has(monday(now, offset))) offset--;
  return { lastWorkout: Number.isFinite(latest) ? day(latest) : "", streak: first - offset };
}

export function canShowReminder(kind: ReminderKind, now: number, lastWorkout: string) {
  if (kind === "custom") return true;
  if (kind === "workout") return lastWorkout !== day(now);
  return new Date(now).getDay() === 0 && lastWorkout >= monday(now, -1) && lastWorkout < monday(now);
}

export function reminderText(kind: ReminderKind, settings: ReminderSettings) {
  if (kind === "workout") return "Ready to train? Open Fibrune to pick up your plan.";
  if (kind === "streak") return "You trained last week. There’s still time to log a session this week.";
  return settings.message.trim() || "You have a Fibrune reminder.";
}
