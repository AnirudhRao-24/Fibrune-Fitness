# Fibrune — Your Personal Fitness Journal

<p align="center">
  <strong>Train smarter. Understand your body. Track your progress.</strong>
</p>

Fibrune is a modern, local-first fitness application designed to bring workout planning, exercise tracking, nutrition management, muscle recovery analysis, and fitness progress into one place.

It goes beyond traditional workout trackers by combining an interactive 3D anatomical model with training analytics, personalized recovery estimates, and nutrition tools.

Whether you're training at the gym or working out at home, Fibrune helps you understand your training, monitor your progress, and make more informed fitness decisions.

---

## ✨ Features

### 🧍 Interactive Body Studio
- Explore a detailed 3D human muscular anatomy model.
- Rotate, zoom, and inspect individual muscle groups.
- Explore front and back anatomical views using a 2D muscle map.
- Separate and reassemble muscle groups.
- Visualize primary and secondary muscles involved in exercises.
- Monitor estimated muscle fatigue and recovery.

### 🏋️ Workout Management
- Create personalized weekly workout plans.
- Choose from different training splits:
  - Push / Pull / Legs
  - Upper / Lower
  - Full Body
  - At Home
- Browse and search the exercise catalog.
- Track individual sets, repetitions, weights, and perceived effort (RPE).
- Use Gym Mode for timed workout sessions and rest timers.
- Save workout templates and repeat previous sessions.
- View exercise instructions and movement cues.

### 🥗 Nutrition Tracking
- Search a curated food database. 
- Track daily calories, protein, carbohydrates, and fats.
- Create and save custom recipes.
- Build meals using the meal planner.
- Explore Indian foods and regional food names.
- Scan food barcodes and save nutritional information locally.
- Track daily nutrition against personalized targets.

### 🧠 Muscle Recovery & Readiness
- Estimate recovery levels for individual muscle groups.
- Analyze training history and workout intensity.
- Account for sleep and training experience in recovery estimates.
- View muscle recovery timelines and forecasts.
- Track left-side and right-side training separately.
- Record personal recovery feedback to calibrate experimental recovery estimates.
- View daily readiness and training volume.

### 📊 Progress Analytics
- Monitor strength progression and personal records.
- View estimated one-rep maximums.
- Compare training volume across muscle groups.
- Track body weight and other daily measurements.
- Upload progress photographs and compare different dates.
- Review workout and recovery history.

### 📅 Daily Fitness Management
- Daily fitness dashboard.
- Weekly workout planner.
- Daily check-ins.
- Water intake tracking.
- Sleep and activity records.
- Optional cycle tracking.
- Personal reminders and workout notifications on supported platforms.

### 📁 Data Management
- Local journal storage.
- Export and restore fitness records using JSON backups.
- Export workout, nutrition, and check-in records as CSV files.
- Import supported wearable data using CSV files.
- Maintain separate fitness journals for different local profiles.

---

## 🛠️ Technology Stack

| Technology | Purpose |
|---|---|
| React 19 | User interface |
| TypeScript | Application logic and type safety |
| Vite | Development server and build tooling |
| Three.js | Interactive 3D anatomy visualization |
| Lucide React | Interface icons |
| IndexedDB | Local data persistence |
| Firebase | Optional cloud authentication and synchronization |
| Zod | Data validation |
| Meshoptimizer | 3D model optimization |

---

## 🚀 Run Fibrune Locally

Follow these steps to run the application on your computer.

### Prerequisites

Install the following software before proceeding:

| Requirement | Version |
|---|---|
| Node.js | 24 or newer |
| npm | Included with Node.js |
| Git | Latest version (optional) |
| Browser | Chrome, Edge, Firefox, or Safari |

- [Download Node.js](https://nodejs.org/)
- [Download Git](https://git-scm.com/)

To verify your installation, open a terminal and execute:

```bash
node --version
npm --version
git --version
```

Make sure Node.js reports version 24 or newer.

### Step 1 — Clone the Repository

Open your terminal and run:

```bash
git clone https://github.com/AnirudhRao-24/Fibrune-Fitness.git
```

Navigate into the project directory:

```bash
cd Fibrune-Fitness
```

Alternatively, download the repository as a ZIP file using GitHub's **Code → Download ZIP** option and extract it.

### Step 2 — Install Dependencies

Inside the project directory, execute:

```bash
npm ci
```

This installs the dependencies using the versions specified in `package-lock.json`.

Wait until the installation finishes.

### Step 3 — Start the Development Server

Run:

```bash
npm run dev
```

This command automatically:

1. Generates the required anatomy and visualization assets.
2. Prepares the application's generated resources.
3. Starts the Vite development server.

Once the process finishes, the terminal displays a local development URL.

Open:

```text
http://localhost:5173
```

**Keep the terminal running while using the application.**

### Step 4 — Start Using Fibrune

Once the application opens:

1. Select **Continue as guest** to create a local fitness journal.
2. Complete your initial fitness profile.
3. Explore the Today dashboard.
4. Open Body to explore the 3D anatomy model.
5. Navigate to Train to create and log workouts.
6. Explore Nutrition to track your meals.
7. Visit Progress to analyze your fitness journey.

No external API keys or separately configured database server are required for this basic local guest-mode setup.

---

## 🧪 Testing & Production Build

### Run Tests

Execute the unit test suite:

```bash
npm test
```

### Type Checking

Run TypeScript validation:

```bash
npm run typecheck
```

### Create a Production Build

Execute:

```bash
npm run build
```

This generates the production assets and application builds.

### Preview the Build

After building, run:

```bash
npm run preview
```

The desktop application preview is served locally at:

```text
http://127.0.0.1:4178
```

---

## 📂 Project Structure

```text
Fibrune-Fitness/
│
├── android/             # Android application project
│
├── assets/              # Anatomy, branding, food and exercise assets
│
├── desktop/             # Desktop application packaging
│
├── docs/                # Application documentation
│
├── scripts/             # Asset generation and build scripts
│
├── src/
│   ├── app/             # Application entry and shared state
│   ├── components/      # Reusable UI components
│   ├── domain/          # Fitness calculations and business logic
│   ├── features/        # Application features and screens
│   ├── shared/          # Shared utilities
│   ├── storage/         # Local and cloud data storage
│   ├── styles/          # Application styling
│   └── main.tsx         # Main application entry point
│
├── tests/
│   └── unit/            # Unit tests
│
├── index.html
├── package.json
├── package-lock.json
├── tsconfig.json
└── vite.config.ts
```

---

## ⚙️ Troubleshooting

**1. npm commands are blocked in Windows PowerShell**

Try using:

```powershell
npm.cmd ci
npm.cmd run dev
```

Alternatively, use Command Prompt.

**2. Port 5173 is already in use**

Start the application on another port:

```bash
npm run dev -- --port 5174
```

**3. Missing dependencies or Vite errors**

Reinstall the dependencies:

```bash
npm ci
```

**4. Blank screen or 3D model not loading**

- Make sure the development server is running.
- Use a modern browser.
- Enable browser hardware acceleration.
- Check WebGL support.
- Try the 2D anatomy view if 3D rendering is unavailable.

**5. Changes are not appearing**

Refresh the browser and check the terminal for compilation errors.

---

## 📱 Supported Platforms

Fibrune supports multiple ways of accessing the application:

- **Windows:** Desktop application and standalone browser version.
- **Android:** Installable Android application.
- **iOS / iPadOS:** Installable web application through Safari.
- **Desktop Browsers:** Chrome, Edge, Firefox, and Safari.

---

## 📌 Important Notes

- Fibrune supports local guest journals without requiring cloud configuration.
- Exercise demonstration photographs may require an internet connection.
- Recovery percentages are estimates, not medical assessments.
- Wearable data import is file-based rather than a live device connection.
- Local backups should be kept private because they contain personal fitness records.

---

## 📄 License

This project is licensed under the ISC License.

See the repository's license information and asset attribution notices for details.

---

<p align="center">
  <strong>Fibrune</strong><br/>
  Train smarter. Recover better. Keep progressing.
</p>
