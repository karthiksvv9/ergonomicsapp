# DeskWell — Developer & Forking Handoff Guide

This document is the complete technical handoff for **DeskWell** (`https://github.com/karthiksvv9/ergonomicsapp`). It covers the architecture, ergonomic methodology, framework choices, end-to-end code flow, IPC contract, 2.5D SVG character rig math, and step-by-step recipes for building your own modified version.

![DeskWell Architecture Diagram](assets/svg/architecture-diagram.svg)

---

## 1. Methodology & Design Philosophy

### Why a Native Menu Bar / Tray App (Not a Web App)
1. **Always-on background presence without browser clutter**: Office workers close browser tabs constantly. A tray daemon stays alive in the OS status bar (`NSStatusBar` on macOS, system tray on Windows/Linux) with `app.dock.hide()` on macOS so it never steals Dock space.
2. **Interrupt-when-helpful, minimize-instantly**: When a periodic timer fires and `autoOpenOnBreak` is `true`, DeskWell surfaces a `420×650` frameless popover directly beneath the tray icon (`showPopover(routineId)`). Pressing `Esc`, clicking outside (when unpinned), or clicking **Minimize (`—`)** returns it immediately to the tray.
3. **Zero HTTP server / zero open ports**: Rather than running a local HTTP server or binding ports, the renderer loads `public/index.html` over `file://` and communicates strictly through Electron's `contextBridge` IPC (`electron/preload.cjs`).

### Why Procedural 2.5D SVG Instead of Proprietary Live2D `.moc3`
- **MIT Open-Source Compatibility**: Official Live2D Cubism SDK Core binaries and `.moc3` rigs carry proprietary redistribution restrictions. A pure-SVG procedural rig keeps the entire repository 100% MIT-licensed and dependency-free on the frontend.
- **Infinite Vector Crispness on Camera Zoom**: Because the coach zooms `3.1×` into the face (`132×87` `viewBox`) for eye blinking and 360° eye rolls, vector SVG stays razor-sharp at every zoom level with zero texture pixelation.

### Ergonomic Cadence Methodology
DeskWell structures the workday around four independent physiological recovery loops rather than a single generic "take a break" nag:
1. **Hydration (`waterIntervalMin`, default `30m`)**: Micro-breaks (20–25s) to drink water and track daily intake (`dailyWaterGoal`, default `8`).
2. **Ocular Relief (`eyeIntervalMin`, default `20m`)**: Combats Computer Vision Syndrome (dry eyes, ciliary spasm, convergence fatigue) by rotating through slow blinking, flutter blinks, 360° clockwise/counter-clockwise eye rolls, infinity figure-8 tracking, horizon focus (20-20-20 rule), near-far shifts, and warm palming.
3. **Musculoskeletal Mobility (`stretchIntervalMin`, default `45m`)**: Rotates across Neck, Shoulders, Spine/Core, Wrists/RSI, and Hips/Legs.
4. **Sedentary Interruption (`walkIntervalMin`, default `60m`)**: Prompts the user to stand up from their chair (`desk-stand`) or take a brisk 30–45s walk (`open-floor`) every hour.

---

## 2. Framework & Module Inventory

### Runtime & Dependencies
- **Node.js**: `>= 20.0.0` (ES Modules via `"type": "module"` in `package.json`, built-in `node:test` runner)
- **Electron**: `^45.7.0` (`devDependencies` — auto-installed on first run by `bin/deskwell.mjs` if missing)
- **Frontend**: Zero external libraries, zero bundlers, zero CSS preprocessors. Pure HTML5, CSS custom properties (`var(--accent)`), native ES Modules, SVG DOM manipulation, and Web Audio API.

### File Map

| File | Process | Responsibility |
| --- | --- | --- |
| [`deskwell`](deskwell) | Shell | Portable bash wrapper calling `node bin/deskwell.mjs "$@"` |
| [`bin/deskwell.mjs`](bin/deskwell.mjs) | Node CLI | Parses `start`/`stop`/`status`/`restart`/`--tray-only`/`--foreground`; installs Electron if missing; spawns detached Electron process; manages PID stop/status |
| [`electron/main.mjs`](electron/main.mjs) | Electron Main | Single-instance lock, `Tray` icon & live menu bar countdown title, frameless `420×650` `BrowserWindow` positioning, 600ms blur guard, native `Notification`, IPC handlers |
| [`electron/preload.cjs`](electron/preload.cjs) | Electron Preload | Exposes `window.deskwell` via `contextBridge` with `contextIsolation: true` and `nodeIntegration: false` |
| [`electron/tray-icon.mjs`](electron/tray-icon.mjs) | Electron Main | Generates a 36×36 (`@2x` Retina) monochrome PNG buffer programmatically using `node:zlib` (`createTrayIconPngBuffer`) |
| [`src/store.mjs`](src/store.mjs) | Electron Main | Loads, sanitizes, and persists `config.json`, `stats.json`, `deskwell.pid`, and `deskwell.log` in `DESKWELL_HOME` or `~/.deskwell/` |
| [`src/scheduler.mjs`](src/scheduler.mjs) | Electron Main | `ReminderScheduler` (`EventEmitter`) running a 1s `setInterval` loop for `water`, `eye`, `stretch`, and `walk`; manages snooze, pause/resume, exercise pool rotation, and midnight stats rollover |
| [`public/index.html`](public/index.html) | Renderer | Single-window popover shell containing `#coachView` (`#coachPanel`, `#libraryPanel`, 4-tile `.timer-strip`) and `#settingsView` |
| [`public/styles.css`](public/styles.css) | Renderer | Light/Dark theme tokens (`[data-theme="dark"]`), dynamic `--accent` / `--accent-soft` / `--accent-contrast` variables, `420×650` zero-scroll layout |
| [`public/exercises.js`](public/exercises.js) | Shared (Main + Renderer) | Exports `SIT_BASE`, `STAND_BASE`, `EXERCISES` (66 exercises), rotation arrays (`WATER_ROTATION`, `EYE_ROTATION`, `WALK_ROTATION`, `STRETCH_ROTATION`), and `FEATURED_PILL_IDS` |
| [`public/svg-animator.js`](public/svg-animator.js) | Renderer | `SvgErgoAnimator` class, `Spring` physics class, tapered limb generator, 2.5D anime character rig, scene switching (`desk-sit`, `desk-stand`, `open-floor`, `eye-focus`), and dynamic `viewBox` camera |
| [`public/audio.js`](public/audio.js) | Renderer | `playGentleChime(type)` synthesizing soft sine-wave intervals via Web Audio API |
| [`public/app.js`](public/app.js) | Renderer | Subscribes to `window.deskwell` IPC events, updates live 1s countdowns, drives `SvgErgoAnimator`, renders 66-exercise search/filter library, and handles Settings form |
| [`test/deskwell.test.mjs`](test/deskwell.test.mjs) | Test | Unit & Electron CLI integration tests (`node --test`) |

---

## 3. System Architecture & End-to-End Code Flow

### Process & Startup Flow

```mermaid
sequenceDiagram
    participant CLI as bin/deskwell.mjs
    participant Main as electron/main.mjs
    participant Store as src/store.mjs
    participant Sched as src/scheduler.mjs
    participant Pre as electron/preload.cjs
    participant UI as public/app.js + svg-animator.js

    CLI->>CLI: ensureElectronInstalled()
    CLI->>Main: spawn(electron, [ROOT_DIR], detached)
    Main->>Main: DESKWELL_HOME userData override + requestSingleInstanceLock()
    Main->>Store: new Store() -> loadConfig(), loadStats(), write deskwell.pid
    Main->>Sched: new ReminderScheduler({ store, notifier })
    Main->>Main: createWindow() loads public/index.html + new Tray()
    Main->>Sched: scheduler.start() (1s tick loop)
    UI->>Pre: window.deskwell.getState()
    Pre->>Main: ipcRenderer.invoke('deskwell:getState')
    Main-->>UI: initial state (config, stats, timers, activeReminder)
    loop Every 1 second
        Sched->>Sched: tick() checks now >= timers[type].dueAt
    end
    Sched-->>Main: emit('reminder', payload) + emit('state', state)
    Main->>Main: new Notification(...) + if autoOpenOnBreak -> showPopover(routineId)
    Main-->>UI: webContents.send('deskwell:reminder', payload)
    UI->>UI: selectRoutine(routineId) + playGentleChime(type)
```

### IPC Contract (`electron/preload.cjs` ↔ `electron/main.mjs`)

**Invoke channels (Renderer → Main):**

| Method on `window.deskwell` | IPC Channel | Payload / Return |
| --- | --- | --- |
| `getState()` | `deskwell:getState` | Returns `{ config, stats, activeReminder, timers, serverTime, pid, pinned }` |
| `updateSettings(patch)` | `deskwell:updateSettings` | Sends partial config object -> sanitized & saved -> returns updated state |
| `completeAction(type)` | `deskwell:completeAction` | `type`: `'water' \| 'eye' \| 'stretch' \| 'walk'` -> increments stat, resets timer, clears matching `activeReminder` |
| `snoozeAction(type, minutes)` | `deskwell:snoozeAction` | Delays `timers[type].dueAt` by `1..60` minutes, clears matching `activeReminder` |
| `triggerNow(type, routineId)` | `deskwell:triggerNow` | Immediately sets `activeReminder` without OS notification and resets that timer's next due window |
| `dismissReminder()` | `deskwell:dismissReminder` | Clears `activeReminder` |
| `testNotification(type)` | `deskwell:testNotification` | Calls `scheduler.fireReminder(type, { notifyOs: true })` |
| `togglePin()` | `deskwell:togglePin` | Toggles `isPinned` boolean (disables blur auto-hide) |
| `hideWindow()` | `deskwell:hideWindow` | Calls `mainWindow.hide()` |
| `quitApp()` | `deskwell:quit` | Sets `isQuitting = true` and calls `app.quit()` |

**Push events (Main → Renderer):**
- `deskwell:state` — Emitted whenever scheduler state changes (settings updated, action completed, snoozed, or reminder fired).
- `deskwell:reminder` — Emitted when a reminder fires; `app.js` switches the active routine (`selectRoutine(reminder.routineId)`) and plays `playGentleChime(reminder.type)`.
- `deskwell:selectRoutine` — Emitted when the user clicks a notification or tray context-menu practice item (`showPopover(routineId)`).
- `deskwell:pinChanged` — Emitted when `isPinned` toggles.

### Persistent Storage (`src/store.mjs`)
All runtime state lives in `DESKWELL_HOME` (default `~/.deskwell/`):
- `config.json`: Sanitized via `sanitizeConfig()` (`userName` max 48 chars, `companyName` max 64 chars, `accentColor` validated `/^#[0-9a-fA-F]{6}$/`, intervals clamped `1..240` minutes, `dailyWaterGoal` clamped `1..24`).
- `stats.json`: Tracks `{ date: "YYYY-MM-DD", waterCount, eyeBreaks, stretchesCompleted, walksCompleted }`. Automatically resets to `0` on day rollover inside `ensureTodayStats()`.
- `deskwell.pid`: `{ pid, startedAt }`, removed on `will-quit`.
- `deskwell.log`: `stdout`/`stderr` log target for detached background runs.

### Scheduler Pause, Resume & Interval Clamping (`src/scheduler.mjs`)
- **Pausing**: Saves `remainingWhenPausedMs = Math.max(0, dueAt - nowMs)` for each of the 4 timers so progress is never lost.
- **Resuming**: Recomputes `dueAt = nowMs + remainingWhenPausedMs`.
- **Changing an interval in Settings**: If a user shortens an interval (e.g. `20m` → `5m`) while `remaining > newIntervalMs`, `updateConfig` clamps `dueAt` to `nowMs + newIntervalMs` so the new cadence takes effect immediately.

### macOS Tray & Window Behavior (`electron/main.mjs`)
- **Dynamic Tray Bounds Fallback**: On macOS right after launch, `tray.getBounds()` may briefly return `{ width: 0, height: 0 }`. `positionWindowNearTray()` falls back to top-right (`work.x + work.width - winBounds.width - 12`, `work.y + 8`) until tray bounds are available.
- **600ms Blur Guard**: When `showPopover()` steals focus on macOS (`app.focus({ steal: true })`), Electron can fire a transient `blur` event during window activation. Recording `lastShownAt = Date.now()` and ignoring `blur` events within `600ms` prevents auto-opened break reminders from disappearing before the user sees them.
- **Isolated Testing Lock**: If `process.env.DESKWELL_HOME` is set, `main.mjs` calls `app.setPath('userData', path.join(process.env.DESKWELL_HOME, 'electron-userdata'))` before `app.requestSingleInstanceLock()` so test suites can spawn independent Electron tray processes while the user's live DeskWell instance is running.

---

## 4. Deep Dive: 2.5D SVG Character Rig & Animation Engine

Reference vector artwork: [`assets/svg/anime-coach-reference.svg`](assets/svg/anime-coach-reference.svg)

### World Coordinate System (`440 × 290`)
- Floor baseline: `y = 263` (walk track at `y = 271`).
- Seated pelvis (`SIT_BASE`): `hipX = 168, hipY = 206`, `lThigh = 88°`, `lShin = 2°`, `rThigh = 90°`, `rShin = 0°`.
- Standing pelvis (`STAND_BASE`): `hipX = 192, hipY = 160`, `lThigh = -3°`, `rThigh = 3°`, `lShin = 0°`, `rShin = 0°`.
- **Limb Angle Convention (`limbEnd(x, y, deg, length)`)**:
  - `0°` = straight down (`dx = 0, dy = +length`)
  - `+90°` = straight forward/right (`dx = +length, dy = 0`)
  - `-90°` = straight back/left (`dx = -length, dy = 0`)
  - `180°` = straight up (`dx = 0, dy = -length`)
  - Formula: `x + sin(rad) * length`, `y + cos(rad) * length`.
- **Tapered Capsule Geometry (`taperedLimbPath`)**:
  - Builds a smooth tapered sleeve, forearm, neck, or leg between `(x1, y1, r1)` and `(x2, y2, r2)` using perpendicular normals `(-dy/len, dx/len)` and SVG elliptical arcs `A r r 0 0 0` (`sweep-flag = 0` ensures outward convex endcaps with zero inward joint notches).

### Layering Order (Back-to-Front SVG Z-Stack)
1. Ambient radial backdrop (`#stageGlow`)
2. Floor shadow, floor baseline, animated dashed walking track (`walkTrack`)
3. Ergonomic chair (`chairGroup`, shifted `-20px` in `desk-stand`, faded to `0.16` in `face` camera, hidden in `open-floor`)
4. Minimalist desk (`deskGroup`, `deskTopGroup` shifted `-34px` upward for standing desk `desk-stand`)
5. Distant 20-ft mountain window (`horizonGroup` for `eyeLensMode === 'horizon'`)
6. Face orbital guide ring (`faceOrbitalGroup` for `roll-cw`, `roll-ccw`, `figure8`)
7. Posture alignment plumb line (`alignGroup`, shown when `alignmentGood > 0.05`)
8. Long flowing back hair (`longBackHairGroup`)
9. Left arm (`lSleevePath`, `lForearmPath`, `lHandGroup`)
10. Left & Right legs, socks, and loafers (`*ThighPath`, `*ShinPath`, `*SockPath`, `*ShoeGroup`)
11. Pleated skirt (`skirtGroup` — dynamically flares & shifts forward from `sitFactor = clamp((lThigh + rThigh)/160, 0, 1)`)
12. Fitted cardigan torso, white blouse V-collar, and accent ribbon (`torsoGroup`)
13. Slender neck and chin shadow (`neckPath`, `neckShadow`)
14. **2.5D Head Group (`headGroup`)**:
    - `crownBackHair` (shifts inversely `-px * 0.38`)
    - `earLeft`, `earRight` (horizontal `rx` foreshortens with `headTurn`)
    - `faceContour` (tapered anime jawline)
    - `faceFeatures` (`blushL/R`, `lEyeGroup/rEyeGroup`, `lBrow/rBrow`, `nosePath`, `mouthPath`)
    - `frontHairGroup` (`frontHairPath` bangs, `hairHalo` sheen, `ahoge`, `sideLockL/R`, `hairClip`)
15. Water glass (`glassGroup`, interpolated from desk to wrist with tilt when `glassHold > 0.65`)
16. Front right arm & hand (`rSleevePath`, `rForearmPath`, `rHandGroup`)

### 2.5D Parallax, Eye Morphing, Gait & Spring Physics
- **2.5D Parallax**: Driven by `ax = clamp(pose.headTurn, -1, 1)` and `ay = clamp(pose.headNod / 18, -1, 1)` (`px = ax * 6.8`, `py = ay * 4.2`). `faceFeatures` translates `(+px, +py)` and scales horizontally by `1 - Math.abs(ax) * 0.13`, while `crownBackHair` shifts oppositely.
- **Anime Eye Blink & Iris Clipping**:
  - Automatic micro-blinks occur every `4.3s`, combined with keyframe `blink` (`0..1`).
  - Upper arch of `#lEyeClip` / `#rEyeClip` and upper lash strokes morph continuously from `topArch = -5.4` (open) to `topArch = +2.2` (curved closed anime eyelash).
  - For `roll-cw`, `roll-ccw`, and `figure8`, iris position updates smoothly along trigonometric circular or Lissajous infinity paths (`sin(ang)`, `sin(ang * 2)`).
- **Walking Gait (`walkSpeed > 0`)**:
  - Overrides thigh, shin, and opposite-arm angles sinusoidally at `phase = elapsedSec * walkSpeed * 2π`, adds a vertical hip bounce (`-abs(cos(phase)) * 3.8`), and scrolls `walkTrack` `stroke-dashoffset`.
- **Spring Physics (`Spring` class)**:
  - Damped harmonic springs (`stiffness`, `damping`) drive `hairSway`, `hairBounce`, and `skirtSway` from head velocity and walking stride.
- **Dynamic Camera (`viewBox` interpolation)**:
  - `'face'`: `132×87` centered around `(headX, headY)` (`~3.1×` zoom)
  - `'upper'`: `278×183` waist-up framing
  - `'full'`: `440×290` full-body framing
  - Smoothly blends each frame via `1 - Math.exp(-7.5 * dt)`.

---

## 5. Cookbook: Creating Your Own Modified Version

### Recipe 1: Add a New Exercise
Edit `public/exercises.js` and append an entry to `EXERCISES`. Example:

```js
{
  id: 'standing-calf-stretch',
  type: 'stretch',            // 'water' | 'eye' | 'stretch' | 'walk'
  category: 'Legs & Hips',    // Creates/matches filter chip in All 66 tab
  posture: 'Standing',
  timeSlot: 'Afternoon',
  label: 'Calf Stretch',
  title: 'Standing Wall-Free Calf Stretch',
  durationSec: 25,
  cycleSec: 6.5,
  sceneMode: 'open-floor',    // 'desk-sit' | 'desk-stand' | 'open-floor' | 'eye-focus'
  camera: 'full',             // Optional: 'face' | 'upper' | 'full'
  keyframes: [
    stand(0, 'Step right foot forward, left heel pressed down'),
    stand(0.45, 'Lean gently forward into front knee', {
      hipY: 168,
      torsoLean: 8,
      lThigh: -22,
      lShin: -18,
      rThigh: 26,
      rShin: -6,
      alignmentGood: 0.9,
    }),
    stand(1, 'Return upright and switch sides'),
  ],
}
```

Then run `npm test` — `test/deskwell.test.mjs` automatically validates unique IDs, required metadata, and keyframe structure across all entries in `EXERCISES`.

### Recipe 2: Change Default Company Branding or Intervals
Edit `DEFAULT_CONFIG` in `src/store.mjs`:

```js
export const DEFAULT_CONFIG = {
  userName: 'Teammate',
  companyName: 'Your Company',
  accentColor: '#0F766E',
  theme: 'light',
  waterIntervalMin: 30,
  eyeIntervalMin: 20,
  stretchIntervalMin: 45,
  walkIntervalMin: 60,
  dailyWaterGoal: 8,
  soundEnabled: true,
  osNotificationsEnabled: true,
  autoOpenOnBreak: true,
  paused: false,
};
```

### Recipe 3: Customize the Character Appearance or Swap the Rig
All character SVG layers are constructed inside `buildScene()` in `public/svg-animator.js` and posed in `renderPose(elapsedSec, dt)`:
- **Hair / Skin / Skirt colors**: Update `#hairGrad`, `#skinGrad`, and `this.skirtPath` (`fill`) in `buildScene()`.
- **Swap in a completely different character**: Keep the `SvgErgoAnimator` public interface (`constructor({ svgEl, onCueChange, onTimerTick })`, `setRoutine(id)`, `setPlaying(bool)`, `cycleSpeed()`, `cycleCameraMode()`, `start()`, `stop()`) so `public/app.js` requires zero changes.

### Recipe 4: Add a 5th Periodic Timer
1. Add `<type>IntervalMin` to `DEFAULT_CONFIG` and `sanitizeConfig()` in `src/store.mjs`, plus its counter in `createDefaultStats()` / `loadStats()` / `saveStats()`.
2. Add the timer key to `TYPES` and `intervalMsFor()`, `buildReminderPayload()`, `completeAction()`, and `updateConfig()` in `src/scheduler.mjs`.
3. Add a `.timer-tile` in `public/index.html` (and adjust `.timer-strip` `grid-template-columns` in `public/styles.css`) and wire it in `updateLiveCountdowns()` in `public/app.js`.

### Recipe 5: Package as a Standalone `.dmg` / `.exe` / `.AppImage`
Install `electron-builder` as a devDependency and add a `build` config to `package.json`:

```json
{
  "build": {
    "appId": "com.example.deskwell",
    "productName": "DeskWell",
    "files": ["electron/**/*", "src/**/*", "public/**/*", "package.json"],
    "mac": { "category": "public.app-category.healthcare-fitness", "target": ["dmg"] },
    "win": { "target": ["nsis"] },
    "linux": { "target": ["AppImage"] }
  }
}
```

---

## 6. Testing & Verification Workflow

Run the test suite after any change:

```bash
npm test
```

What `test/deskwell.test.mjs` verifies:
1. `EXERCISES.length >= 60`, unique IDs, valid metadata, and `>= 3` keyframes per exercise.
2. `sanitizeConfig()` trims names, validates hex colors, clamps intervals (`1..240`), and defaults `autoOpenOnBreak` to `true`.
3. `ReminderScheduler` fires `water`, `eye`, `stretch`, and `walk` timers on a virtual clock, supports snooze/complete/pause, and updates daily stats.
4. `createTrayIconPngBuffer(36)` produces a valid PNG signature and non-empty image buffer.
5. `public/index.html` and `electron/main.mjs` wire `file://` relative paths, `#minimizeBtn`, `#libraryPanel`, `Tray`, and `app.dock.hide()`.
6. Isolated CLI lifecycle test spawns `bin/deskwell.mjs --tray-only` with a temporary `DESKWELL_HOME`, verifies `deskwell.pid` creation and `status`, and cleanly stops the Electron process.
