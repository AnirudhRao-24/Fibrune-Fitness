import { useEffect, useState } from "react";
import { isReminderTime, reminderKinds } from "../../domain/reminders";
import { androidBridge, sendAndroid } from "../../shared/androidBridge";
import type { useReminders } from "./useReminders";

const titles = {
  workout: "Daily workout reminder",
  streak: "Sunday streak reminder",
  custom: "Personal reminder",
};

export function NotificationSettings({ settings, streak, native, save }: ReturnType<typeof useReminders>) {
  const [draft, edit] = useState(settings);
  const [message, note] = useState("");
  const [permission, setPermission] = useState<{
    enabled: boolean; exact: boolean; restricted: boolean; restBlocked: boolean; remindersBlocked: boolean;
  }>();
  const [browserPermission, setBrowserPermission] = useState(() =>
    "Notification" in window ? Notification.permission : undefined);

  useEffect(() => {
    const bridge = androidBridge();
    if (!bridge) return;
    const previous = bridge.onmessage;
    function receive(event: { data: unknown }) {
      try {
        if (typeof event.data !== "string") return;
        const status = JSON.parse(event.data);
        if (status?.type === "fibrune.notifications")
          setPermission({
            enabled: status.enabled === true,
            exact: status.exactRest === true,
            restricted: status.backgroundRestricted === true,
            restBlocked: status.restChannelBlocked === true,
            remindersBlocked: status.reminderChannelBlocked === true,
          });
        else previous?.(event);
      } catch {}
    }
    bridge.onmessage = receive;
    sendAndroid({ action: "notificationStatus" });
    return () => { if (bridge.onmessage === receive) bridge.onmessage = previous; };
  }, []);
  const dayAlerts = reminderKinds.some((kind) => draft[kind].enabled);
  const channelBlocked = (draft.rest && permission?.restBlocked) || (dayAlerts && permission?.remindersBlocked);

  return (
    <form className="reminderSettings" onSubmit={(event) => {
      event.preventDefault();
      if (reminderKinds.some((kind) => draft[kind].enabled && !isReminderTime(draft[kind].time))) {
        note("Choose a time for each enabled reminder.");
        return;
      }
      note(save({ ...draft, message: draft.message.trim() })
        ? "Reminders saved on this device."
        : "Fibrune couldn’t save these reminders. Try again.");
    }}>
      {native ? (
        <div>
          <p>{permission?.enabled
            ? "Notifications are allowed on this device."
            : "Allow notifications to receive reminders when Fibrune is closed."}</p>
          <div className="row">
            {!permission?.enabled && <button type="button" onClick={() => sendAndroid({ action: "requestNotifications" })}>
              Allow notifications
            </button>}
            <button type="button" onClick={() => sendAndroid({ action: "notificationSettings" })}>
              Android notification settings
            </button>
          </div>
          {channelBlocked && <p>Android has turned off a reminder category. Enable it in notification settings.</p>}
          {permission?.restricted && (
            <div>
              <p>Android is restricting Fibrune in the background. Check Battery usage for Fibrune.</p>
              <button type="button" onClick={() => sendAndroid({ action: "backgroundSettings" })}>Open app settings</button>
            </div>
          )}
        </div>
      ) : (
        <div>
          <p>Reminders run while Fibrune is open in this browser.</p>
          {browserPermission === "default" && <button type="button" onClick={() => {
            void Notification.requestPermission().then(setBrowserPermission).catch(() => {});
          }}>Allow rest notifications</button>}
        </div>
      )}
      <label className="reminderChoice">
        <input type="checkbox" checked={draft.rest}
          onChange={(event) => edit({ ...draft, rest: event.target.checked })} />
        Rest timer alerts
      </label>
      {permission && !permission.exact && (draft.rest || dayAlerts) && <div>
        <small>Android can delay scheduled reminders. Allow precise alarms to get them closer to the selected time.</small>
        <button className="link" type="button" onClick={() => sendAndroid({ action: "exactRestSettings" })}>
          Allow precise alarms
        </button>
      </div>}
      {reminderKinds.map((kind) => (
        <div className="reminderOption" key={kind}>
          <label className="reminderChoice">
            <input type="checkbox" checked={draft[kind].enabled}
              onChange={(event) => edit({ ...draft, [kind]: { ...draft[kind], enabled: event.target.checked } })} />
            {titles[kind]}
          </label>
          <input type="time" aria-label={titles[kind] + " time"} value={draft[kind].time}
            disabled={!draft[kind].enabled} required={draft[kind].enabled}
            onChange={(event) => edit({ ...draft, [kind]: { ...draft[kind], time: event.target.value } })} />
          {kind === "streak" && <small>
            {streak ? `${streak}-week workout streak` : "Log a workout to start your weekly streak."}
          </small>}
          {kind === "custom" && draft.custom.enabled && <label className="reminderMessage">
            Reminder message
            <input maxLength={80} value={draft.message} placeholder="Pack gym shoes"
              onChange={(event) => edit({ ...draft, message: event.target.value })} />
          </label>}
        </div>
      ))}
      {message && <p role="status">{message}</p>}
      <div className="row">
        <button className="primary" type="submit">Save reminders</button>
        {permission?.enabled && !permission.remindersBlocked && (
          <button type="button" onClick={() => {
            if (!sendAndroid({ action: "testReminder" })) return;
            note(permission.exact
              ? "Test scheduled for 20 seconds from now. You can close the app."
              : "Test scheduled. You can close the app. Android may delay it.");
          }}>Test background alert</button>
        )}
      </div>
    </form>
  );
}
