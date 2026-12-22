import React, { useEffect, useState } from "react";
import { day } from "../domain/tracking";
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
import { Account } from "../storage/vault";
import { useMotion } from "./navigation";

export function useWorkspace({
  account,
  leave,
}: {
  account: Account;
  leave: () => void;
}) {
  const [mealSearch, searchMeals] = useState(""),
    [error, warning] = useState("");
  const [d, update] = useState<Data>(() =>
      account.record?.data
        ? cleanLegacy(account.record.data)
        : {
            ...init(),
            setup: !account.guest,
            p: { ...base, name: account.name },
          },
    ),
    [time, tick] = useState(Date.now),
    [tab, go] = useState(d.setup ? 5 : 3),
    [heat, setHeat] = useState(true),
    [offset, shift] = useState(0),
    [focus, showMovement] = useState<Exercise>(),
    [modal, open] = useState(""),
    [all, expand] = useState(false),
    [sets, change] = useState<SetLog[]>(account.record?.draft ?? []),
    [items, plate] = useState<Item[]>([]),
    [search, find] = useState(""),
    [pinned, pinFilter] = useState(false),
    [meal, title] = useState(""),
    [filter, limit] = useState("All equipment"),
    [notice, tell] = useState("");
  useEffect(() => {
    const id = setInterval(() => tick(Date.now()), 30000);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    if (account.record?.data === d && account.record.draft === sets) return;
    account
      .save({ data: d, draft: sets })
      .then(() => warning(""))
      .catch((e) =>
        warning("Not saved. " + e.message + " Export a backup before leaving."),
      );
  }, [d, sets, account]);
  useEffect(() => {
    if (!d.live || !d.restEnd || d.restEnd <= Date.now()) return;
    const id = setTimeout(() => {
      tell("Rest complete");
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
  }, [d.live, d.restEnd]);
  async function logout() {
    if (
      account.guest &&
      !confirm(
        "Log out and clear guest data? Export a backup first if you want to keep it.",
      )
    )
      return;
    try {
      await account.signOut();
      leave();
    } catch {
      if (
        confirm(
          "Some changes could not be saved. Log out without those changes?",
        )
      ) {
        sessionStorage.removeItem("fibrune.session.1");
        sessionStorage.removeItem("fibrune.temporary.1");
        leave();
      }
    }
  }
  useEffect(() => {
    function key(e: KeyboardEvent) {
      if (e.key === "Escape") open("");
    }
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
  function save(x: Partial<Data>) {
    const next = { ...d, ...x };

    update(next);
    tick(Date.now());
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
    sorted = [...state].sort(
      (a, b) => Number(!!b.last) - Number(!!a.last) || a.pct - b.pct,
    ),
    tracked = state.filter((s) => s.last),
    avg = Math.round(
      tracked.reduce((a, s) => a + s.pct, 0) / (tracked.length || 1),
    ),
    ready = tracked.filter((s) => s.pct >= 95).length,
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
    factor = p.units == "Metric" ? 1 : 2.20462;
  function profile() {
    navigate(5);
  }
  function navigate(i: number) {
    showMovement(undefined);
    shift(0);
    go(i);
    open("");
    tell("");
    window.scrollTo(0, 0);
  }
  function preview(ex: Exercise) {
    navigate(0);
    showMovement(ex);
  }
  function add(name: string) {
    change([
      ...sets,
      {
        name,
        reps: 0,
        kg: 0,
        rpe: 0,
        done: false,
      },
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
  const props = { d, save, time, state, lib, navigate, open };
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
      save({ meals: meals.filter((m) => m !== item) });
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
        if (!modal || modal === "Quick actions")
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
    all,
    expand,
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
    save,
    p,
    log,
    meals,
    lib,
    pantry,
    shown,
    state,
    sorted,
    tracked,
    avg,
    ready,
    sel,
    breakdown,
    check,
    today,
    intake,
    target,
    factor,
    profile,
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
