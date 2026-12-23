import {
  CalendarDays,
  ArrowUpRight,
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
import { useActionDialog } from "../components/ActionDialog";

import logo from "../../assets/branding/icon-192.png";
import { ProfilePage } from "../features/profile/ProfilePage";
import { ReleaseUpdate } from "../features/profile/ReleaseUpdate";
import type { SessionAccount } from "../storage/session";
import { Shelf } from "./ToolPanels";

const nav = ["Body", "Train", "Nutrition", "Today", "Progress", "Profile"],
  icons = [ScanLine, Dumbbell, Utensils, LayoutDashboard, Trend, UserRound];
const pageTitles = ["Body studio", "Training", "Nutrition", "Today", "Progress", "Profile"];
export function App({
  account,
  leave,
}: {
  account: SessionAccount;
  leave: () => void;
}) {
  const workspace = useWorkspace({ account, leave });
  const { showing: actionOpen } = useActionDialog();
  const {
    error,
    d,
    time,
    tab,
    modal,
    open,
    notice,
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
    <div className="studioShell">
      <header className="studioRail">
        <div className="wrap top">
          <button className="studioBrand" onClick={() => navigate(3)} aria-label="Fibrune home">
            <img alt="" src={logo} /><span>Fibrune</span>
          </button>
          <button
            className="quickLaunch"
            aria-label="Quick actions"
            onClick={() => open("Quick actions")}
          >
            <Search />
            <span>Quick actions</span>
            <kbd>Ctrl K</kbd>
          </button>
          <nav aria-label="Main navigation">
            {[3, 0, 1, 2, 4, 5].map((i) => {
              const n = nav[i];
              const Icon = icons[i];
              return (
                <button
                  key={n}
                  title={n}
                  className={tab === i ? "active" : ""}
                  aria-label={n}
                  aria-current={tab === i ? "page" : undefined}
                  onClick={() => navigate(i)}
                >
                  <Icon />
                  <span>{n}</span>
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
            <span>{account.guest ? "Guest journal" : p.name}</span>
            <ArrowUpRight />
          </button>
        </div>
      </header>
      <div className="mobileMasthead">
        <button className="studioBrand" onClick={() => navigate(3)} aria-label="Fibrune home">
          <img alt="" src={logo} /><span>Fibrune</span>
        </button>
        <button className="mobileSearch" aria-label="Quick actions" onClick={() => open("Quick actions")}><Search /></button>
      </div>
      <main className="wrap workspace" data-page={nav[tab].toLowerCase()}>
        <div className="heading pageMasthead">
          <div>
            <small>
              <CalendarDays />
              {new Date(time).toLocaleDateString("en-US", {
                weekday: "long",
                month: "long",
                day: "numeric",
              })}
            </small>
            <h1>{pageTitles[tab]}</h1>
          </div>
          {tab === 0 ? (
            null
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

        {tab !== 3 && tab !== 5 && <Shelf tab={tab} open={open} d={d} />}
        {tab === 5 && (
          <ProfilePage
            p={p}
            avatar={d.avatar}
            editIdentity={() => open("Edit profile")}
            key={profileSection}
            initialSection={profileSection}
            recentWorkouts={log.filter((workout) => workout.at > time - 7 * 86400000 && workout.at <= time).length}
            saving={pending}
            tools={<Shelf tab={tab} open={open} d={d} />}

            account={account}
            gear={gear}
            goals={goals}
            backup={() => open("Backup & export")}
            logout={() => open("Log out")}
            notifications={() => open("Notifications")}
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
      <ReleaseUpdate enabled={!d.live && !modal && !actionOpen} />
    </div>
  );
}
