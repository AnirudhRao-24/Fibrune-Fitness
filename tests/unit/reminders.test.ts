import assert from "node:assert/strict";
import { test } from "node:test";
import type { Workout } from "../../src/domain/engine.ts";
import { canShowReminder, readReminders, workoutHistory } from "../../src/domain/reminders.ts";
import { newerTag, parseRelease, releaseLink } from "../../src/domain/releases.ts";

test("streaks count consecutive training weeks and leave room for rest days", () => {
  const at = (date: number) => new Date(2026, 10, date, 17).getTime();
  const workout = (date: number): Workout => ({
    at: at(date), sets: [{ name: "Curl", reps: 10, kg: 5, rpe: 6 }],
  });
  // Sunday, Nov 15. The completed workout weeks began Nov 2 and Nov 9.
  const now = at(15);
  const history = workoutHistory([workout(4), workout(6), workout(11), workout(17)], now);
  assert.equal(history.streak, 2);
  assert.equal(history.lastWorkout, "2026-11-11");
  assert.equal(canShowReminder("streak", now, history.lastWorkout), false);
  assert.equal(canShowReminder("streak", now, "2026-11-04"), true);
  assert.equal(canShowReminder("streak", at(14), "2026-11-04"), false);
  assert.equal(canShowReminder("workout", now, "2026-11-15"), false);
  assert.equal(canShowReminder("custom", now, "2026-11-15"), true);
});

test("device reminder settings reject invalid times and bound the personal message", () => {
  const preferences = readReminders(JSON.stringify({
    rest: false, workout: { time: "23:59", enabled: true },
    streak: { time: "25:30", enabled: true }, message: "a".repeat(300),
  }));
  assert.equal(preferences.rest, false);
  assert.deepEqual(preferences.workout, { time: "23:59", enabled: true });
  assert.equal(preferences.streak.enabled, false);
  assert.equal(preferences.message.length, 80);
});

test("update checks compare numeric versions and build downloads from the published tag", () => {
  const next = "v1.10.0";
  assert.equal(newerTag(next, "1.9.12"), true);
  assert.equal(newerTag("v1.10.0-rc", "1.9.12"), false);
  const release = {
    tag_name: next, draft: false, prerelease: false, assets: [{
      name: "Fibrune-1.10.0.apk", state: "uploaded", browser_download_url: "https://unrelated.example/download",
    }],
  };
  const parsed = parseRelease(release, "1.9.12");
  assert.ok(parsed);
  assert.equal(releaseLink(parsed, true), "https://github.com/AnirudhRao-24/Fibrune-Fitness/releases/download/v1.10.0/Fibrune-1.10.0.apk");
  assert.match(releaseLink(parsed, false), /releases\/tag\/v1\.10\.0$/);
  assert.equal(parseRelease(release, "1.10.1"), null);
  assert.equal(parseRelease({ ...release, prerelease: true }, "1.9.12"), null);
  assert.equal(parseRelease({ ...release, assets: [] }, "1.9.12")?.android, false);
});
