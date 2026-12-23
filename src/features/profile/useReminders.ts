import { useEffect, useMemo, useRef, useState } from "react";
import type { Workout } from "../../domain/engine";
import { day } from "../../domain/tracking";
import {
  canShowReminder, defaultReminders, readReminders, reminderKinds, reminderText, workoutHistory,
  type ReminderKind, type ReminderSettings,
} from "../../domain/reminders";
import type { SessionAccount } from "../../storage/session";
import { androidBridge, sendAndroid } from "../../shared/androidBridge";

export function clearReminders() {
  sendAndroid({ action: "clearReminders" });
}

export function useReminders(
  account: SessionAccount, log: Workout[], time: number, restEnd: number, notify: (message: string) => void,
) {
  const key = "fibrune.reminders.1." + (account.guest ? "guest" : account.id);
  const [settings, setSettings] = useState(() => {
    try { return readReminders(localStorage.getItem(key)); }
    catch { return defaultReminders(); }
  });
  const lastShown = useRef<Partial<Record<ReminderKind, string>>>({});
  const today = day(time);
  const history = useMemo(() => workoutHistory(log), [log, today]);
  const native = !!androidBridge();

  useEffect(() => {
    if (!native) return;
    sendAndroid({
      action: "setReminders",
      restAt: settings.rest ? restEnd : 0,
      workout: settings.workout.enabled ? settings.workout.time : "",
      streak: settings.streak.enabled ? settings.streak.time : "",
      custom: settings.custom.enabled ? settings.custom.time : "",
      message: settings.message,
      lastWorkout: history.lastWorkout,
    });
  }, [native, settings, restEnd, history.lastWorkout]);

  useEffect(() => {
    if (native) return;
    const clock = new Date(time);
    const hhmm = `${String(clock.getHours()).padStart(2, "0")}:${String(clock.getMinutes()).padStart(2, "0")}`;
    for (const kind of reminderKinds) {
      if (!settings[kind].enabled || settings[kind].time !== hhmm || lastShown.current[kind] === today ||
          !canShowReminder(kind, time, history.lastWorkout)) continue;
      lastShown.current[kind] = today;
      notify(reminderText(kind, settings));
    }
  }, [native, settings, time, today, history.lastWorkout, notify]);

  function save(next: ReminderSettings) {
    try { localStorage.setItem(key, JSON.stringify(next)); }
    catch { return false; }
    setSettings(next);
    return true;
  }

  return { settings, streak: history.streak, native, save };
}
