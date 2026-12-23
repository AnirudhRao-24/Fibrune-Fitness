# Fibrune

Fibrune is a local-first fitness journal. Explore muscles in 2D and 3D, plan and log workouts, track recovery estimates, and search foods to record meals.

[User guide](docs/user-guide.md) · [Asset notices](licenses/Attribution.txt)

## Install the app

| Platform | Install |
| --- | --- |
| Android | Download the signed APK from [Releases](https://github.com/AnirudhRao-24/Fibrune-Fitness/releases/latest). Open it on the device and approve installation if Android prompts you. |
| iPhone and iPad | Open [Fibrune](https://anirudhrao-24.github.io/Fibrune-Fitness/) in Safari. Tap **Share → Add to Home Screen**, enable **Open as Web App** if offered, then tap **Add**. |
| Windows | Download and extract the desktop ZIP from Releases. Open `Fibrune.html` in your browser, or run `Open-Fibrune.cmd` with Node.js installed. |

The APK comes with its app files bundled. The home-screen app caches its files on the first online visit. Sign in to restore a synced journal across devices. Use **Backup & export** to move a guest or local journal.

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

Sign up for a local account or choose **Continue as guest** to save a separate journal on this device. On your first visit, enter your age, height, weight and activity level to set up your fitness profile. Open **Body**, drag to rotate the model, and select a muscle on the model or in the list. Try **Log workout → Add exercise** to check the exercise catalog.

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

Guest journals and older local password accounts stay in the installation where you entered them. A Firebase account restores synced progress on another device or after reinstall. Check **Profile → Account** for sync status before clearing app data. **Backup & export** saves a private JSON copy and can move a journal between accounts. Restoring replaces the current journal. Keep backups outside the repository.

## Firebase sign-in

1. In the Firebase console, open or create a project and add a Web app under **Project settings → Your apps**.
2. In **Authentication → Sign-in method**, enable **Google** and select a support email. Enable **Email/Password** if you also want Firebase email sign-in and password reset.
3. In **Authentication → Settings → Authorized domains**, add the host serving Fibrune. For a development project, add `localhost` or `127.0.0.1` if you use it. For a hosted build, add its HTTPS hostname.
4. Copy `.env.example` to `.env.local` and fill in the four public Web app values from step 1. Leave `VITE_FIREBASE_EMAIL_PASSWORD=true` when Email/Password is enabled.
5. Create a Standard edition Firestore database with ID `(default)`. Publish the contents of [firestore.rules](firestore.rules) under **Firestore Database → Rules**, or use `firebase deploy --only firestore:rules --project YOUR_PROJECT_ID` with an authorized Firebase CLI account.
6. Restart the development server and open its localhost address. For hosting, rebuild with `npm run build:mobile` and serve `dist/mobile/` over HTTPS.

Google sign-in uses Android Credential Manager in the APK and a browser pop-up in the hosted web app. Use the local HTTP launcher to sign up or sign in on desktop. Standalone HTML opened from a file supports guest journals and existing offline profiles. See [Firebase's Android guide](https://firebase.google.com/docs/auth/android/google-signin) and [web guide](https://firebase.google.com/docs/auth/web/google-signin).

Firebase Authentication scopes a cloud journal to its account ID. Local password accounts and guest journals stay separate. To move an existing local or guest journal into Firebase, export it, sign in with your Firebase account, and restore the backup.

### Cloud journal

Signed-in changes save to a device cache first. Fibrune compresses the journal losslessly and checks the saved data when restoring it. Firestore stores the backup in parts under `users/{uid}/fibruneJournal`. Logging out waits for pending changes to sync. If you choose to leave while offline, saved changes stay available to that account on the same device. If two devices saved different versions, **Profile → Account** offers the synced version and **Backup & export** lets you keep the device copy first.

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

On Windows, install a JDK, Gradle 9.6 or newer, Android SDK Platform 37, and Build Tools 36.0.0. Set `JAVA_HOME` and `ANDROID_HOME` if needed. In Firebase, register the Android app as `io.github.anirudhrao24.fibrunefitness`, add the SHA-1 fingerprint of the APK signing certificate, and download its updated `google-services.json`. Set `FIBRUNE_KEYSTORE_PASSWORD` locally, then build from PowerShell.

~~~powershell
npm.cmd run build:mobile
& ./scripts/build/android.ps1 -Keystore 'C:/path/to/fibrune.p12' -FirebaseConfig 'C:/path/to/google-services.json'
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
