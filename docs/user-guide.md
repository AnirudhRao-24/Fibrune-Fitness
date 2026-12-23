# Fibrune

After creating a local account or starting a guest session, fill in your age, height, weight and activity level. You can edit these under Profile any time.

In Body, tap a muscle or pick its name to zoom in 3D. Use **Reset view** to return to the full model and **Recovery details** to inspect recent training. The 2D map highlights the selected muscle while keeping both views in frame.

## On iPhone, iPad and Android

Use dist/mobile after running npm run build, or extract Fibrune-mobile.zip. Publish the contents of the mobile folder on a static HTTPS site. Keep index.html, sw.js, app.webmanifest, the icons and assets together. No server-side application or database is required. The app does not publish itself.

Visit the site on your phone. On iPhone or iPad, use Safari’s Share menu and choose Add to Home Screen. On Android, use Install app or Add to Home screen in Chrome. Allow the first online visit to finish caching before going offline. Use the installed version consistently to keep the same journal. Accounts and records stay in browser storage. To move a journal to another device or site, export a backup, then restore it there.

Drag to rotate, pinch with two fingers to zoom, and move both fingers together to pan. Double-tap to reset. Tap a muscle to inspect it. Swipe along the edges of the viewer to scroll to the report. The 2D view appears automatically if 3D is unavailable.

Fibrune-mobile.html is a compact standalone preview for browsers that support local HTML and device storage. Phone file viewers may disable scripts and sign-in. Use the HTTPS build for home-screen installation, camera access and reliable offline use.

## Open the desktop app

For an existing profile, keep using the same Fibrune.html location and browser. Reload the tab after an update. The standalone file works offline. Exercise demonstration photos require a connection.

For an installed desktop app on Windows, extract the entire installation folder, run Open-Fibrune.cmd with Node.js installed, then use the browser's Install option in Chrome or Edge. Wait for the app to load before closing the launcher. The launcher serves only the packaged application on this computer at http://127.0.0.1:4178/. To update the offline cache run the new launcher, open the page and close all older Fibrune windows before reopening.

The installed copy and standalone file keep separate browser data. To switch, use Backup & export in the original app, then create a local account in the new location and restore the JSON there. Restore replaces the current journal. Keep the backup private. It contains unencrypted health records, any photos and cycle entries. Use the same file and browser if you want to avoid a transfer.

## Where to start

- **Today → Plan week**. Choose a seven-day split or search for one exercise. Pick a day to adjust sets. The swap arrows filter by primary muscle and equipment. The deload toggle halves planned sets, rounding up. Changes save to the local account automatically. Loading a session appends it to the Train draft. Plans never count as completed training.
- **Plan week → Recovery calendar**. The columns show days of the month. Outlines mark the planned muscles. Percentages project logged training at the current time of day. The planner highlights overlap with the previous day separately. Future plans are excluded from fatigue. Use the front and back maps or See in 3D to inspect involvement.
- **Train → Gym mode**. Add a movement first. Enter one set at a time. Select left or right only for single-side sets. Effort is perceived exertion on a 1–10 scale. Completing a set begins a live session and rest timer. Review and finish in Train to save checked sets.
- **Profile → Notifications**. Turn on Android notifications to receive rest, daily workout, Sunday streak, or personal reminders after closing the app. Give Android precise alarm access for more timely alerts. Use **Test background alert** and close the app to check delivery. If Android reports background restrictions, check Fibrune’s battery settings. The browser version shows reminders while Fibrune is open.
- **Updates**. The app checks for newer public releases. On Android, **Download update** opens the signed APK from GitHub. Open it after downloading to install it over the existing app. When a new web build finishes loading, **Update app** reloads the web app.
- **Train → Plates** shows the load for each end of a bar, assuming enough standard plates. Confirm the actual bar and plates at the gym.
- **Today → Readiness** combines your check-in, side-specific muscle map and weekly volume in a single view. Gray indicates no matching record. The group summary uses the more fatigued side. A set logged for both sides counts once in weekly totals.
- **Progress → Strength**. Check personal records, side comparisons and strength trends. One-rep estimates use the Epley formula for weighted sets of 2–10 reps, and actual weight at one rep. Estimates depend on the effort and movement. Progression prompts are simple rules.
- **Progress → Recovery history**. Select a muscle and a completed session. Enter hours until it felt normal again, only when known and before the next session for that group. Remove a report if you want to exclude it. The local calibration fits a regularized multiplier for each group. The first four reports provide an initial fit. Each subsequent report is predicted from earlier reports, and mean absolute error is compared against the original estimate. Adjustment requires at least eight eligible reports at the same personal baseline and lower error than the baseline. The multiplier is limited to 0.65–1.35. This is an experimental model of self-reported timing. A favorable comparison does not establish physiological accuracy. The 95% threshold cannot assess injury or confirm readiness.
- **Progress → Photos**. Add up to eight compressed snapshots. Choose two dates to compare. Enter weight and waist in Daily check-in on the matching dates.
- **Nutrition → Meal planner**. Select a preference and meal calories or build a custom plate. The vegetarian and plant-based filters cover a curated subset. All foods opens the full search. Check ingredients, preparation and portions. Enter local prices in rupees per 100 g for a budget comparison. Reducing portions also reduces calories. Review the draft and log it separately.
- **Profile → Wearables**. Import daily CSV summaries with a date column in YYYY-MM-DD format and steps, sleep_hours or resting_hr. Check the preview before confirming. This is file-based import. There is no live device connection.
- **Profile → Cycle**. Optional period starts and symptom notes. Logged days appear alongside workout set counts. No fertility predictions are made.

Search by feature with Ctrl+K or Command+K. The app uses the device's reduced-motion preference.


## Sign-in and profiles

On Android or the hosted web app, select **Continue with Google** or sign up with your email address and a password. Use **Forgot password?** to recover a Firebase email account. Use the same account after reinstall to recover synced workouts, meals, check-ins and photos. Wait for **Cloud sync is up to date** in **Profile → Account** before removing the app.

The standalone HTML file also supports password accounts stored in the local browser. If you already have one, choose **Use an existing local account**, export your journal, and restore it after signing in with Firebase to start cloud sync. JSON backups are unencrypted. Keep them private.

Continue as guest opens a journal stored on this device. Closing and reopening Fibrune restores the guest session. Logging out returns to sign-in and keeps the journal available under **Continue as guest**. Guest and account journals are separate. To move data into an account, export a backup as a guest and then restore it from that account.

Uninstalling the Android app or clearing its app data removes guest and unsynced records on that installation. For the home-screen web app, clearing website data also clears local journals. Use **Backup & export** before switching devices or clearing storage when sync is pending.

If you used a version that saved unencrypted records, open Fibrune in the same browser and select the option to move the old records when creating a local account. Use this only for your own journal. Fibrune removes the old copy after the encrypted journal is saved. Local password accounts ask for the password again when you reopen or reload the page.

## Navigation

In **Body studio**, drag to rotate and scroll or pinch to zoom. Select a muscle on the model or in the list to focus on it. **Separate muscles** moves the muscle groups apart, and **Reassemble** brings them back. You can adjust the separation with the slider. Use **2D** for the front and back map. With the 3D canvas focused, arrow keys rotate it, plus or minus zooms, and Home resets the view.

Press Ctrl+K or Command+K or choose the magnifying glass to search actions. Use the arrow keys and Enter to select one. Escape closes the menu. Move the pointer across sign-in to scatter particles across the screen, or hover over the Today hero to scatter them inside the card. A press on the background creates a stronger ripple. The interface respects the operating system preference for reduced motion.

## Daily use

- Today shows the last seven calendar days, current intake, estimated recovery and daily check-in. Check-ins use kg, cm and ml. Use Update to revise water or any other field. Measurements are separate from the Profile weight used for targets.
- Body has a fatigue overlay and an hourly timeline from seven days ago to seven days ahead. Future values assume no additional workouts. Gray-green indicates at least 95% estimated recovery. Tag unilateral sets to estimate recovery separately for left and right. These estimates cannot evaluate injuries.
- Train supports direct manual logging and timed workouts. Start workout, mark each completed set and use the rest countdown. Live mode logs only checked sets. Stop timer returns to manual logging, which saves all listed sets. Templates and Repeat session append sets to the draft. Prior sets and progression prompts are examples to review. New best external loads are reported at finish.
- Expand an exercise for its movement cues. View muscles in 3D highlights primary groups in lime and secondary groups in blue. Show demonstration requests photos from [Free Exercise DB](https://github.com/yuhonas/free-exercise-db) via GitHub. There are photo mappings for 482 of 493 built-in movements. Photos need internet access. The rest of the viewer works locally.
- Nutrition includes recipes and a barcode scanner. Add the ingredients, select Create recipe and enter total cooked weight and serving count. This stores a searchable recipe and whole-batch plate and switches the meal draft to one serving. Log meal to record it.
- Use Scan barcode to read a UPC/EAN photo, camera feed with permission or printed digits. Use a horizontal, well-lit barcode. The first scan asks for nutrients per 100 g and stores a local label for later scans. The scanner has no external product database. Check for label changes. Images are processed in the browser.
- Progress charts entries in recording order. Weight trends are in kilograms. Balance counts primary sets in the last seven days. The comparisons reflect training volume only. Check-in sleep affects the recovery estimate for workouts on the selected date. Soreness, energy and notes remain self-reported context.
- Export from Today, Progress or Profile. Full backup downloads a private JSON file. Restore JSON replaces the current records and draft after confirmation. Use a separate backup before changes. Training, meals and check-in CSVs are for spreadsheets. They cannot restore the profile.
