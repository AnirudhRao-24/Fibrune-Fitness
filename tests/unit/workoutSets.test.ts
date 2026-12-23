import assert from "node:assert/strict";
import { test } from "node:test";
import type { SetLog, Workout } from "../../src/domain/engine.ts";
import {
  draftWorkoutSet, priorWorkingSets, readSetInput, recommendSet, setInputs, setIssue, setLimits,
} from "../../src/domain/workoutSets.ts";

const curl = {
  name: "Dumbbell Bicep Curl", equipment: "dumbbell", pattern: "pull isolation", primaryMuscles: ["biceps"],
};
const legPress = {
  name: "Leg Press", equipment: "machine", pattern: "push compound", primaryMuscles: ["quadriceps", "glutes"],
};
const cardio = {
  name: "Running, Treadmill", equipment: "machine", pattern: "cardio", primaryMuscles: ["quadriceps"],
};
const profile = { goal: "Hypertrophy", experience: "Beginner", units: "Metric" };
const day = 24 * 60 * 60 * 1000;
const now = 50 * day;
const set = (patch: Partial<SetLog> = {}): SetLog =>
  ({ name: curl.name, reps: 10, kg: 10, rpe: 7, ...patch });
const session = (daysAgo: number, ...sets: SetLog[]): Workout =>
  ({ at: now - daysAgo * day, sets });

test("exercise limits catch extreme loads, excessive reps and fractional resistance reps", () => {
  assert.match(setIssue(set({ kg: 1000 }), curl)!, /up to 80 kg/);
  assert.match(setIssue(set({ reps: 1000 }), curl)!, /1 to 50 reps/);
  assert.match(setIssue(set({ reps: 2.5 }), curl)!, /whole number/);
  assert.match(setIssue(set({ kg: 1000 }), curl, "Imperial")!, /176\.36 lb/);
  assert.equal(setIssue(set({ name: legPress.name, kg: 350 }), legPress), undefined);
  assert.equal(setIssue(set({ kg: 0, reps: 0, rpe: 0 }), curl, "Metric", true), undefined);
  assert.ok(setIssue(set({ kg: 0, reps: 0, rpe: 0 }), curl));
  assert.ok(setIssue(set({ kg: readSetInput("kg", "1000000", "Metric") }), curl));
});

test("cardio accepts minutes without requiring a weight", () => {
  const entry = set({ name: cardio.name, kg: 0, reps: 12.5 });
  assert.equal(setLimits(cardio).quantity, "Minutes");
  assert.deepEqual(setInputs(entry, cardio, "Metric").map(({ field }) => field), ["reps", "rpe"]);
  assert.equal(setIssue(entry, cardio), undefined);
  assert.match(setIssue({ ...entry, kg: 20 }, cardio)!, /zero for cardio/);
});

test("suggestions use the same exercise and side and skip bad, stale and future sets", () => {
  const log = [
    session(2, set({ side: "Left", kg: 7, reps: 10 })),
    session(1, set({ side: "Right", kg: 16 }), set({ side: "Left", kg: 1000 })),
    session(48, set({ side: "Left", kg: 20 })),
    session(-1, set({ side: "Left", kg: 12 })),
  ];
  const left = recommendSet(curl, profile, log, "Left", now);
  assert.equal(left.kg, 7);
  assert.equal(left.reps, 11);
  assert.equal(recommendSet(curl, profile, log, "Right", now).kg, 16);
  assert.equal(recommendSet(curl, profile, log, "Both", now).kg, 1);
  assert.equal(draftWorkoutSet(curl.name, priorWorkingSets(log, curl, now), 0).kg, 16);
});

test("progression only adds load after separate easy sessions at the top of the range", () => {
  const easy = set({ kg: 25, reps: 15, rpe: 7 });
  assert.equal(recommendSet(curl, profile, [session(1, easy)], "Both", now).kg, 25);
  const repeat = [session(1, easy), session(3, easy)];
  const suggestion = recommendSet(curl, profile, repeat, "Both", now);
  assert.equal(suggestion.kg, 26);
  assert.equal(suggestion.reps, 10);
  const hard = recommendSet(curl, profile, [...repeat, session(0, { ...easy, rpe: 10 })], "Both", now);
  assert.equal(hard.kg, 25);
  assert.ok(hard.reps < easy.reps);
});
