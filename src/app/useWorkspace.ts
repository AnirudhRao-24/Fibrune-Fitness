import React, { useEffect, useState } from "react";
import { day } from "../domain/tracking";
import { draftWorkoutSet, priorWorkingSets } from "../domain/workoutSets";
import { base, init, seed, type Data } from "./data";

import {
  foods,
  H,
  recentWork,
  targets,
  total,
  type Exercise,
  type Item,
  type Meal,
  type SetLog,
  type Workout,
} from "../domain/engine";
import {
  calibrated,
  forecast,
  effective as sessions,
} from "../domain/planning";
import { cleanLegacy } from "../storage/legacy";
import type { RecordSet, SessionAccount } from "../storage/session";
import { useMotion } from "./navigation";
import { weightFactor } from "../shared/format";
import type { MuscleSelection } from "../features/body/regions";
import { useReminders } from "../features/profile/useReminders";
import { useActionDialog } from "../components/ActionDialog";

export function useWorkspace({
  account,
  leave,
}: {
  account: SessionAccount;
  leave: () => void;
}) {
  const { ask } = useActionDialog();
  const [mealSearch, searchMeals] = useState(""),
    [error, warning] = useState("");
  const [journal, update] = useState<RecordSet>(() => ({
      data: account.record?.data
        ? cleanLegacy(account.record.data)
        : {
            ...init(),
            p: { ...base, name: account.name },
          },
      draft: account.record?.draft ?? [],
    })),
    [time, tick] = useState(Date.now),
    [tab, go] = useState(3),
    [heat, setHeat] = useState(true),
    [offset, shift] = useState(0),
    [focus, showMovement] = useState<Exercise>(),
    [modal, open] = useState(""),
    [search, find] = useState(""),
    [pinned, pinFilter] = useState(false),
    [filter, limit] = useState("All equipment"),
    [notice, tell] = useState(""),
    [pending, setPending] = useState(false),
    [profileSection, setProfileSection] = useState(0),
    [selection, selectMuscle] = useState<MuscleSelection>();
  const current = React.useRef(journal);
  const saveRevision = React.useRef(0);
  const confirmation = React.useRef("");
  const leaving = React.useRef(false);
  const { data: d, draft: sets } = journal;
  const reminders = useReminders(account, d.log, time, d.live ? d.restEnd : 0, tell);
  const { items, name: meal } = d.mealDraft ?? { items: [], name: "" };
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (!d.live || !d.restEnd || d.restEnd <= Date.now()) return;
    const id = setTimeout(() => {
      tell("Rest complete");
      if (reminders.native || !reminders.settings.rest) return;
      navigator.vibrate?.(160);
      if (
        "Notification" in window &&
        Notification.permission === "granted" &&
        document.hidden
      ) {
        try {
          new Notification("Fibrune", { body: "Rest complete" });
        } catch {}
      }
    }, d.restEnd - Date.now());
    return () => clearTimeout(id);
  }, [d.live, d.restEnd, reminders.native, reminders.settings.rest]);
  async function logout() {
    if (leaving.current) return;
    leaving.current = true;
    if (account.sync) tell("Finishing journal sync…");
    try {
      await account.signOut();
      leave();
    } catch {
      if (
        await ask({
          title: "Log out now?",
          message: account.sync
            ? "Changes saved on this device will sync the next time you sign in. Export a backup before uninstalling."
            : "Some changes could not be saved. Logging out will discard those changes.",
          label: "Log out",
        })
      ) {
        try {
          await account.signOut(true);
          leave();
        } catch {
          warning("Could not sign out. Please try again.");
        }
      }
    } finally {
      leaving.current = false;
      tell("");
    }
  }
  async function save(
    patch: Partial<Data>,
    success?: string,
    draft = current.current.draft,
  ) {
    const next = { data: { ...current.current.data, ...patch }, draft };
    const revision = ++saveRevision.current;
    if (success) confirmation.current = success;
    current.current = next;
    update(next);
    tick(Date.now());
    tell("");
    warning("");
    setPending(true);
    try {
      await account.save(next);
      if (revision === saveRevision.current && confirmation.current) {
        tell(confirmation.current);
        confirmation.current = "";
      }
      return true;
    } catch (cause) {
      if (revision === saveRevision.current) {
        confirmation.current = "";
        warning(
          "Not saved. " +
            (cause instanceof Error
              ? cause.message
              : "Storage is unavailable.") +
            " You can still export your changes.",
        );
      }
      return false;
    } finally {
      if (revision === saveRevision.current) setPending(false);
    }
  }
  function change(draft: SetLog[]) {
    void save({}, undefined, draft);
  }
  function editMealDraft(patch: Partial<NonNullable<Data["mealDraft"]>>) {
    void save({
      mealDraft: {
        items: [],
        name: "",
        ...current.current.data.mealDraft,
        ...patch,
      },
    });
  }
  function plate(items: Item[]) {
    editMealDraft({ items });
  }
  function title(name: string) {
    editMealDraft({ name });
  }
  const { p, log, meals } = d,
    lib = React.useMemo(() => [...d.custom, ...seed], [d.custom]),
    pantry = React.useMemo(
      () => [...d.extra.map((f) => ({ ...f, group: "Custom" })), ...foods],
      [d.extra],
    ),
    effective = React.useMemo(
      () => sessions(log, d.entries || [], p),
      [log, d.entries, p],
    ),
    shown = time + (tab === 0 ? offset : 0) * H,
    state = React.useMemo(
      () =>
        forecast(
          effective,
          lib,
          p,
          shown,
          calibrated(d.rules, d.feedback || [], log, Math.min(time, shown)),
        ),
      [effective, d.rules, d.feedback, shown, d.custom, time],
    ),
    sel = state.find((s) => s.name === modal),
    breakdown = sel ? recentWork(sel.name, log, lib, shown) : [],
    check = d.entries?.find(
      (e) => e.day === day(shown) && e.region === sel?.name,
    ),
    today = meals.filter(
      (m) => new Date(m.at).toDateString() == new Date(time).toDateString(),
    ),
    intake = total(today.flatMap((m) => m.items)),
    target = targets(p),
    factor = weightFactor(p.units);
  function profile(nutrition = false) {
    navigate(5);
    setProfileSection(nutrition ? 2 : 0);
  }
  function navigate(i: number) {
    showMovement(undefined);
    selectMuscle(undefined);
    shift(0);
    go(i);
    if (i === 5) setProfileSection(0);
    open("");
    tell("");
    window.scrollTo(0, 0);
  }
  function viewMuscle(region: string) {
    navigate(0);
    selectMuscle({ region });
  }
  function preview(ex: Exercise) {
    navigate(0);
    showMovement(ex);
  }
  function add(name: string) {
    const exercise = lib.find((entry) => entry.name === name);
    if (!exercise) return;
    const session = priorWorkingSets(log, exercise);
    const index = sets.filter((set) => set.name === name).length;
    change([
      ...sets,
      draftWorkoutSet(name, session, index),
    ]);
    find("");
    open("");
    tell("");
  }
  const [warm, preload] = useState(false);
  useEffect(() => {
    if (tab === 0) preload(true);
  }, [tab]);
  useMotion(tab, modal);
  function startPlan(date = day(time)) {
    const plan = d.plans?.[date];
    if (!plan?.moves.length) return;
    if (sets.length || d.live) {
      navigate(1);
      return;
    }
    const planned = plan.moves.flatMap((move) => {
      const exercise = lib.find((entry) => entry.name === move.name);
      if (!exercise) return [];
      const recent = priorWorkingSets(log, exercise);
      return Array.from(
        { length: plan.light ? Math.ceil(move.count / 2) : move.count },
        (_, i) => draftWorkoutSet(move.name, recent, i),
      );
    });
    if (!planned.length) return;
    navigate(1);
    void save({ live: Date.now(), restEnd: 0 }, undefined, planned);
  }
  const props = {
    d,
    save,
    time,
    state,
    lib,
    navigate,
    open,
    profile,
    startPlan,
    viewMuscle,
  };
  const finishSets = d.live ? sets.filter((s) => s.done) : sets;
  const favorites = d.favorites || [];
  const [undo, setUndo] = useState<{
    item: Workout | Meal;
    index: number;
  } | null>(null);
  function remove(item: Workout | Meal) {
    if ("sets" in item) {
      setUndo({ item, index: log.indexOf(item) });
      save({ log: log.filter((w) => w !== item) });
    } else {
      setUndo({ item, index: meals.indexOf(item) });
      save({
        meals: meals.filter((m) => m !== item),
        mealDraft:
          d.mealDraft?.editingAt === item.at
            ? { ...d.mealDraft, editingAt: undefined }
            : d.mealDraft,
      });
    }
  }
  useEffect(() => {
    if (!undo) return;
    const timer = setTimeout(() => setUndo(null), 8500);
    return () => clearTimeout(timer);
  }, [undo]);
  useEffect(() => {
    function shortcut(e: KeyboardEvent) {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        const top = Array.from(document.querySelectorAll("dialog[open]")).at(-1);
        if (!top || (top.getAttribute("aria-labelledby") === "dialog-title" && modal === "Quick actions"))
          open(modal ? "" : "Quick actions");
      }
    }
    window.addEventListener("keydown", shortcut);
    return () => window.removeEventListener("keydown", shortcut);
  }, [modal]);
  return {
    account,
    mealSearch,
    searchMeals,
    error,
    d,
    time,
    tab,
    go,
    heat,
    setHeat,
    offset,
    shift,
    focus,
    showMovement,
    modal,
    open,
    sets,
    change,
    items,
    plate,
    search,
    find,
    pinned,
    pinFilter,
    meal,
    title,
    filter,
    limit,
    notice,
    tell,
    logout,
    reminders,
    save,
    p,
    log,
    meals,
    lib,
    pantry,
    shown,
    state,
    sel,
    breakdown,
    check,
    today,
    intake,
    target,
    factor,
    profile,
    profileSection,
    selection,
    selectMuscle,
    pending,
    editMealDraft,
    startPlan,
    navigate,
    preview,
    add,
    warm,
    props,
    finishSets,
    favorites,
    undo,
    setUndo,
    remove,
  };
}
export type Workspace = ReturnType<typeof useWorkspace>;
