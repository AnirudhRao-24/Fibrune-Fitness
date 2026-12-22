import {
  CalendarDays,
  ChevronDown,
  Database,
  Dumbbell,
  LayoutDashboard,
  Plus,
  ScanLine,
  Search,
  SlidersHorizontal,
  ChartNoAxesCombined as Trend,
  UserRound,
  Utensils,
} from "lucide-react";
import { BodyPage } from "../features/body/BodyPage";
import { Today } from "../features/journal/Today";
import { NutritionPage } from "../features/nutrition/NutritionPage";
import { Progress } from "../features/progress/Progress";
import { TrainPage } from "../features/training/TrainPage";
import { gear, goals } from "./data";
import { Dialogs } from "./Dialogs";
import { useWorkspace } from "./useWorkspace";

import logo from "../../assets/branding/icon-192.png";
import { ProfilePage } from "../features/profile/ProfilePage";
import type { SessionAccount } from "../storage/session";
import { Shelf } from "./ToolPanels";

const nav = ["Body", "Train", "Nutrition", "Today", "Progress", "Profile"],
  icons = [ScanLine, Dumbbell, Utensils, LayoutDashboard, Trend, UserRound];
export function App({
  account,
  leave,
}: {
  account: SessionAccount;
  leave: () => void;
}) {
  const workspace = useWorkspace({ account, leave });
  const {
    error,
    d,
    time,
    tab,
    heat,
    setHeat,
    focus,
    modal,
    open,
    notice,
    logout,
    save,
    p,
    log,
    meals,
    profile,
    profileSection,
    pending,

    navigate,
    props,
    undo,
    setUndo,
  } = workspace;
  return (
    <>
      <header>
        <div className="wrap top">
          <strong>
            <img alt="" src={logo} />
            Fibrune
          </strong>{" "}
          <button
            className="quickLaunch"
            aria-label="Quick actions"
            onClick={() => open("Quick actions")}
          >
            <Search />
            <span>Quick actions</span>
            <kbd>Ctrl K</kbd>
          </button>
          <nav>
            {[3, 0, 1, 2, 4, 5].map((i) => {
              const n = nav[i];
              const Icon = icons[i];
              return (
                <button
                  key={n}
                  title={n}
                  className={tab === i ? "active" : ""}
                  aria-label={n}
                  onClick={() => navigate(i)}
                >
                  <Icon />
                  {n}
                </button>
              );
            })}
          </nav>
          <button className="dataLink" onClick={() => open("Backup & export")}>
            <Database /> Backup & export
          </button>
          <button className="user" onClick={() => profile()}>
            <b>
              {p.name
                .split(" ")
                .map((a) => a[0])
                .join("")
                .slice(0, 2)}
            </b>
            <span>{account.guest ? "Guest" : p.name.split(" ")[0]}</span>
            <ChevronDown />
          </button>
        </div>
      </header>
      <main className={tab === 0 ? "wrap home" : "wrap"}>
        <div className="heading">
          <div>
            <small>
              <CalendarDays />
              {new Date(time).toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </small>
            <h1>{tab === 3 ? "Today" : nav[tab]}</h1>
          </div>
          {tab === 0 ? (
            focus ? null : (
              <label className="heatToggle">
                <input
                  type="checkbox"
                  checked={heat}
                  onChange={(e) => setHeat(e.target.checked)}
                />
                Color by recovery
              </label>
            )
          ) : tab === 1 ? (
            <button
              className="primary"
              onClick={() => open("Exercise library")}
            >
              <Plus />
              Add exercise
            </button>
          ) : tab === 3 || tab === 4 ? (
            <div className="row">
              <button onClick={() => open("Backup & export")}>
                <Database />
                Export
              </button>
              <button
                className="primary"
                onClick={() => open("Daily check-in")}
              >
                <Plus />
                Check-in
              </button>
            </div>
          ) : tab === 5 ? null : (
            <button onClick={() => profile(true)}>
              <SlidersHorizontal />
              Profile & targets
            </button>
          )}
        </div>
        {error && (
          <div className="saveError" role="alert">
            {error}
            <button className="link" onClick={() => void save({}, "Changes saved")}>Retry save</button>
            <button className="link" onClick={() => open("Backup & export")}>Export a backup</button>
          </div>
        )}

        {tab !== 5 && <Shelf tab={tab} open={open} d={d} />}
        {tab === 5 && (
          <ProfilePage
            p={p}
            key={profileSection}
            initialSection={profileSection}
            recentWorkouts={log.filter((workout) => workout.at > time - 7 * 86400000 && workout.at <= time).length}
            saving={pending}
            tools={<Shelf tab={tab} open={open} d={d} />}

            account={account}
            gear={gear}
            goals={goals}
            backup={() => open("Backup & export")}
            logout={logout}
            commit={(next) => save({ p: next }, "Profile saved")}
          />
        )}
        {notice && (
          <p className="notice" role="status">
            {notice}
          </p>
        )}
        {tab === 3 && <Today {...props} />}
        {tab === 4 && <Progress {...props} />}
        <BodyPage {...workspace} />
        {tab === 1 && <TrainPage {...workspace} />}
        {tab === 2 && <NutritionPage {...workspace} />}
      </main>

      {undo && (
        <div className="undo" role="status">
          {"sets" in undo.item ? "Workout" : "Meal"} removed
          <button
            onClick={() => {
              if ("sets" in undo.item) {
                const list = [...log];
                list.splice(undo.index, 0, undo.item);
                save({ log: list });
              } else {
                const list = [...meals];
                list.splice(undo.index, 0, undo.item);
                save({ meals: list });
              }
              setUndo(null);
            }}
          >
            Undo
          </button>
        </div>
      )}
      {modal && <Dialogs {...workspace} />}
    </>
  );
}
