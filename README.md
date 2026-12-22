# Fibrune

Fibrune is a local-first fitness journal. Explore muscles in 2D and 3D, plan and log workouts, track recovery estimates, and search foods to record meals.

[User guide](docs/user-guide.md) · [Asset notices](licenses/Attribution.txt)

## Install the app

| Platform | Install |
| --- | --- |
| Android | Download the signed APK from [Releases](https://github.com/AnirudhRao-24/Fibrune-Fitness/releases/latest). Open it on the device and approve installation if Android prompts you. |
| iPhone and iPad | Open [Fibrune](https://anirudhrao-24.github.io/Fibrune-Fitness/) in Safari. Tap **Share → Add to Home Screen**, enable **Open as Web App** if offered, then tap **Add**. |
| Windows | Download and extract the desktop ZIP from Releases. Open `Fibrune.html` in your browser, or run `Open-Fibrune.cmd` with Node.js installed. |

The APK comes with its app files bundled. The home-screen app caches its files on the first online visit. Journal data belongs to the installation where you logged it. Use **Backup & export** to move a journal between Android, the web app and desktop.

## Run on your computer

Install [Node.js 24 LTS](https://nodejs.org/) with npm. Use a current browser such as Chrome, Edge, Firefox or Safari. Git is optional when downloading a ZIP. The app needs no API keys, environment file, external account or database server.

### 1. Get the source

In PowerShell on Windows or Terminal on macOS and Linux, run

~~~sh
git clone https://github.com/AnirudhRao-24/Fibrune-Fitness.git
cd Fibrune-Fitness
~~~

Alternatively, choose **Code → Download ZIP** on GitHub and extract it. Open a terminal in the extracted folder containing `package.json` and `package-lock.json`. On Windows you can right-click inside that folder and choose **Open in Terminal**.

### 2. Install and start

~~~sh
node --version
npm --version
npm ci
npm run dev
~~~

Check that Node reports v24 or newer. The first install downloads the locked dependencies. The development command unpacks the anatomy model and generates the mobile mesh, particles and 2D assets before starting Vite. Wait for the **Local** URL, usually [http://localhost:5173](http://localhost:5173). Open the address printed in the terminal and keep the terminal running.

### 3. Check the app

Sign up for a local account or choose **Continue as guest** for a temporary session. On your first visit, enter your age, height, weight and activity level to set up your fitness profile. Open **Body**, drag to rotate the model, and select a muscle on the model or in the list. Try **Log workout → Add exercise** to check the exercise catalog.

Press **Ctrl+C** to stop the development server. To restart, open the same folder and run `npm run dev`. After pulling dependency changes, rerun `npm ci`.

## Build and run offline

~~~sh
npm test
npm run build
npm run preview
~~~

The build generates assets and checks TypeScript before creating the following outputs. Preview serves the desktop build at [http://127.0.0.1:4178](http://127.0.0.1:4178). Rebuild after source changes and stop preview with **Ctrl+C**.

| Output | How to use it |
| --- | --- |
| `dist/desktop/` | On Windows, double-click `Open-Fibrune.cmd` with Node installed. On any platform, use the preview command above. |
| `dist/desktop/Fibrune.html` | Open directly in a browser for a standalone desktop copy. Exercise photos may require internet access. |
| `dist/mobile/` | Publish the entire directory together on a static HTTPS host for home-screen installation. See the [mobile guide](docs/user-guide.md). |
| `dist/Fibrune-mobile.html` | Compact preview for browsers that allow local scripts and storage. |

## Journal and backups

Data stays in the browser profile and site where you entered it. Development, preview, standalone files and other devices have separate storage. Use the same address and browser each time. Before clearing site data or switching locations, open **Backup & export** and save a JSON backup privately. Restore it into a local account at the destination. Restoring replaces that journal. Backups contain unencrypted personal information. Keep them outside the repository.

## Working on the code

| Path | Purpose |
| --- | --- |
| `src/main.tsx`, `src/app/` | Entry point, navigation and shared app state |
| `src/features/`, `src/components/`, `src/styles/` | Screens, reusable controls and styles |
| `src/domain/`, `src/storage/`, `src/shared/` | Calculations, local persistence and helpers |
| `assets/` | Compressed model, icons, food and exercise catalogs |
| `scripts/`, `desktop/` | Asset generation, packaging and offline launcher |
| `tests/unit/` | Domain tests run by `npm test` |

Run `npm run assets` followed by `npm run typecheck` for a standalone type check. Use `npm run build:mobile` for the mobile web build alone.

### Build the Android APK

On Windows, install a JDK and the Android SDK with Platform 34 and Build Tools 36.0.0. Set `JAVA_HOME` and `ANDROID_HOME` if the JDK and SDK live outside the usual locations. Set `FIBRUNE_KEYSTORE_PASSWORD` in your shell from your signing credentials, then run the following commands in PowerShell.

~~~powershell
npm.cmd run build:mobile
& ./scripts/build/android.ps1 -Keystore 'C:/path/to/fibrune.p12'
~~~

The script verifies the signature and writes the APK to `dist/android/`. Reuse the same release key for upgrades. Keep the key and its password outside the repository.

To share the source from a Git checkout, commit your changes and run `npm run package`. This creates `Fibrune-source.zip` from the latest commit. Uncommitted edits are excluded. Dependencies, generated assets, build outputs and archives stay out of Git. The compressed model is already included. No Blender installation or separate model download is needed.

## Troubleshooting

- **PowerShell blocks npm scripts** — use `npm.cmd ci` and `npm.cmd run dev`, or open Command Prompt.
- **Missing package.json** — check the current folder with `dir` or `ls`. ZIP downloads may contain a second folder.
- **Missing Vite or TypeScript** — check the Node version and run `npm ci --include=dev` with internet access.
- **Port in use** — use the URL Vite prints or run `npm run dev -- --port 5174`. For preview, close any previous launcher using port 4178.
- **Blank page** — start the development server instead of opening the root HTML file directly. For offline use, open the built HTML file.
- **3D unavailable** — check browser hardware acceleration and WebGL support. The app includes a 2D fallback.
