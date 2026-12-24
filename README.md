# DeskWell — Open-Source Desktop Ergonomics & Break Reminder Tray App

**A calm, lightweight menu bar and system tray wellness companion for software engineers, designers, remote teams, and anyone who spends long hours at a desk.**

If you spend eight hours a day staring at a bright monitor, you already know how the afternoon feels: stiff neck, dry burning eyes, tight wrists from typing, a slumped lower back, and realizing at 4:00 PM that you barely drank a single glass of water. Most break-reminder apps just flash a tiny text popup that you immediately dismiss and ignore.

**DeskWell** takes a friendlier approach. It lives quietly in your macOS menu bar or desktop system tray—no browser tab, no web app, no Dock clutter—and gently opens a native popover when it is time to hydrate, rest your eyes, stretch, meditate, or stand up for an hourly walk. Inside, a **2.5D animated business coach** demonstrates **72 guided ergonomics & meditation exercises** in real time, automatically zooming in close for eye blinking and 360° eye rolls, framing clean desk-free infographics for seated posture, breathing, and meditation, and zooming out to full-body view when it is time to stand up from your desk and take a walk.

---

## Live App Screenshots

<table>
  <tr>
    <td align="center" width="33%">
      <img src="assets/screenshots/coach-walk.png" alt="DeskWell 1-Hour Brisk Office Walk animation in macOS menu bar tray popover" width="260" /><br />
      <strong>Hourly Walk &amp; Stand-Up Break</strong><br />
      <sub>Full-body walking stride &amp; break banner</sub>
    </td>
    <td align="center" width="33%">
      <img src="assets/screenshots/coach-eye-roll.png" alt="DeskWell close-up 360 degree clockwise eye roll animation for digital eye strain" width="260" /><br />
      <strong>Close-Up 360° Eye Rolls</strong><br />
      <sub>Automatic face zoom for eye muscle relief</sub>
    </td>
    <td align="center" width="33%">
      <img src="assets/screenshots/coach-blink.png" alt="DeskWell conscious slow blinking animation to prevent dry eyes at computer" width="260" /><br />
      <strong>Conscious Slow Blinking</strong><br />
      <sub>Tear-film refresh for dry screen eyes</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <img src="assets/screenshots/coach-meditation.png" alt="DeskWell seated mindful meditation and expanding breathing aura animation" width="260" /><br />
      <strong>Seated Meditation &amp; Breath</strong><br />
      <sub>Desk-free mat pose &amp; breathing aura</sub>
    </td>
    <td align="center" width="33%">
      <img src="assets/screenshots/library-66.png" alt="DeskWell searchable library of 72 office ergonomics and meditation exercises" width="260" /><br />
      <strong>All 72 Exercises Library</strong><br />
      <sub>Instant search &amp; category filtering</sub>
    </td>
    <td align="center" width="33%">
      <img src="assets/screenshots/settings.png" alt="DeskWell settings for custom company name, user greeting, brand accent color, and intervals" width="260" /><br />
      <strong>Company &amp; Personal Settings</strong><br />
      <sub>Custom name, company, brand color &amp; cadence</sub>
    </td>
  </tr>
</table>

---

## Why People Switch to DeskWell

- **Runs Purely as a Native Tray / Menu Bar App**: Zero browser tabs, zero localhost URLs, and no Dock clutter. On macOS, your next break countdown sits neatly next to the menu bar icon (`20m`), and clicking the **Minimize (`—`)** button or pressing `Esc` tucks it right back into the tray.
- **Auto-Opens When a Break Matters**: Unlike silent notifications that disappear in two seconds, DeskWell can automatically pop open your tray window when your periodic timer triggers—for example, every **5 or 20 minutes** to look away from the screen, every **30 minutes** to drink water, or every **60 minutes** to stand up and walk.
- **66 Distinct Exercises Across the Entire Workday**: Rotates intelligently through hydration, eye care (slow blinking, 360° eye rolls, infinity figure-8 tracking, 20-20-20 distant focus), neck decompression, shoulder openers, spine twists, RSI wrist relief, hip/leg stretches, and brisk office walks.
- **Smart Automatic Camera Framing (Close-Up, Upper-Body, Full-Body)**: Eye and neck exercises zoom in `3.1×` so you can clearly follow eyelid blinks and pupil movement; hydration and wrist stretches frame waist-up; walking, squats, and stand-up desk transitions show full-body alignment. You can also toggle `Auto` / `Close` / `Upper` / `Full` anytime.
- **Open-Source & 100% Local**: Built with Node.js, Electron, and pure SVG/CSS/JS under the **MIT License**. No accounts, no telemetry, no cloud sync—all preferences and daily stats stay locally in `~/.deskwell/`.
- **Team & Company Personalization**: Set your **User Name** (for warm time-of-day greetings and personalized break notifications), **Company Name**, and **Brand Accent Color** (themes both the UI and the coach's outfit and eyes), plus Light/Dark mode.

---

## One-Command Quickstart

Requirements: **Node.js >= 20** (works on macOS, Windows, and Linux).

```bash
git clone https://github.com/karthiksvv9/ergonomicsapp.git
cd ergonomicsapp
npm start
```

Or launch with the executable wrapper directly:

```bash
./deskwell
```

On the very first run, the launcher checks for Electron, installs dependencies automatically if needed, and starts **DeskWell** directly in your menu bar / system tray.

---

## 4 Periodic Background Timers

DeskWell runs four independent background timers in parallel so healthy habits happen naturally without micromanaging your calendar:

| Timer | Default Cadence | `5m Active` Preset | What It Guides You Through |
| --- | --- | --- | --- |
| **Drink Water** | Every 30 min | Every 5 min | Mindful seated or standing hydration + tracks daily glass goal (default 8/day) |
| **Eye Care & Distance** | Every 20 min | Every 5 min | Rotates through conscious blinking, 360° eye rolls, figure-8 tracking, palming, and 20-20-20 distant focus |
| **Posture & Stretch** | Every 45 min | Every 10 min | Rotates through neck, shoulder, upper back, spine, wrist/RSI, and leg stretches |
| **Stand Up & Walk** | Every 60 min | Every 30 min | Prompts you to stand up from the desk and take a brisk walk, hallway stroll, or desk march |

Every reminder supports **Mark Done**, **Snooze 5m**, **Live Practice**, and **Pause/Resume** directly from the tray popover or right-click tray menu.

---

## Complete Guide to All 66 Exercises

Every single routine in DeskWell is animated in real time with step-by-step posture cues, breathing guidance, and cycle timers. You can let the background scheduler rotate through them automatically or search and launch any exercise from the **All 66** library tab.

### 1. Hydration & Breathing (4 Exercises)

Designed to prevent midday dehydration headaches, shallow chest breathing during stressful sprints, and afternoon energy crashes.

| Exercise | Posture | Duration | Best For |
| --- | --- | --- | --- |
| **Mindful Seated Hydration** | Seated | 20s | Taking calm water sips without hunching shoulders |
| **Stand Up & Hydrate Break** | Sit → Stand | 25s | Midday posture reset combined with hydration |
| **Deep Diaphragmatic Breathing** | Seated | 30s | Morning calm, rib expansion, and jaw relaxation |
| **Standing Box Breathing (4-4-4-4)** | Standing | 32s | Afternoon focus reset and nervous-system downshift |

### 2. Eye Care, Blinking & 20-20-20 Vision Relief (10 Exercises)

Built for people battling dry eyes, computer vision syndrome (CVS), blurred focus, and screen-induced headaches.

| Exercise | Posture | Duration | Best For |
| --- | --- | --- | --- |
| **Conscious Slow Blinking** | Eyes (Close-Up) | 20s | Refreshing tear film and relieving dry, burning eyes |
| **Rapid Flutter Blink Refresh** | Eyes (Close-Up) | 20s | Quick morning lubrication for tired screen eyes |
| **Clockwise Eye Rolls (360°)** | Eyes (Close-Up) | 24s | Loosening extraocular eye muscles after deep coding |
| **Counter-Clockwise Eye Rolls (360°)** | Eyes (Close-Up) | 24s | Balanced eye mobility and reducing ocular tension |
| **Infinity Figure-8 Eye Tracking** | Eyes (Close-Up) | 24s | Smooth tracking coordination across visual fields |
| **Horizontal Eye Gaze Sweep** | Eyes (Close-Up) | 20s | Stretching lateral eye muscles without turning the head |
| **Vertical Eye Lift & Drop** | Eyes (Close-Up) | 20s | Releasing locked downward monitor gaze |
| **20-20-20 Distance Horizon Focus** | Eyes (20 ft View) | 20s | Looking 20 ft (6 m) away for 20 seconds to relax ciliary focus |
| **Near-to-Far Accommodation Shift** | Eyes | 24s | Alternating near thumb focus and distant focus |
| **Warm Palm Eye Rest** | Eyes (Close-Up) | 25s | Soothing optic nerve fatigue in gentle palm darkness |

### 3. Hourly Walk & Stand-Up Desk Transitions (12 Exercises)

Sitting continuously slows circulation and tightens hip flexors. Every hour (or on your custom interval), DeskWell gets you up from your chair and moving.

| Exercise | Posture | Duration | Best For |
| --- | --- | --- | --- |
| **Stand Up From Desk Transition** | Sit → Stand | 25s | Smoothly rising from your chair with proper core alignment |
| **1-Hour Brisk Office Walk** | Walking | 45s | Boosting circulation, posture, and mental clarity every hour |
| **Relaxed Hallway Pacing Stroll** | Walking | 45s | Stepping away from screens for an unhurried afternoon walk |
| **High-Knee March Beside Desk** | Walking | 30s | Waking up hip flexors and raising heart rate beside your desk |
| **Slow Heel-to-Toe Balance Walk** | Walking | 30s | Morning ankle stability and mindful core balance |
| **Lateral Side-Step Desk Shuffle** | Standing | 25s | Midday lateral hip activation in tight office spaces |
| **Standing Desk 90° Posture Check** | Standing | 25s | Stacking ears, shoulders, hips, and ankles at a standing desk |
| **3× Sit-to-Stand Desk Reps** | Sit → Stand | 30s | Activating glutes and quads without leaving your workstation |
| **Standing Calf Raises (Blood Flow)** | Standing | 25s | Pumping blood back up from lower legs during afternoon slumps |
| **Standing Heel-to-Toe Ankle Rocks** | Standing | 24s | Relieving stiff ankles and encouraging lower-leg circulation |
| **Energizing Arm-Swing Walk** | Walking | 40s | Brisk 90°-elbow walking stride for morning alertness |
| **Afternoon Decompression Walk** | Walking | 45s | Slowing your stride and unclenching shoulders late in the day |

### 4. Neck & Cervical Mobility (8 Exercises)

Targets "tech neck," forward-head strain from laptops, and tension headaches at the base of the skull.

| Exercise | Posture | Duration | Best For |
| --- | --- | --- | --- |
| **Lateral Neck Release** | Seated (Close-Up) | 30s | Lengthening tight side-neck muscles (upper traps) |
| **Slow Front Neck Half-Circles** | Seated (Close-Up) | 28s | Gentle morning cervical mobility without compressing back neck |
| **Cervical Chin Tuck Reset** | Seated (Close-Up) | 24s | Reversing forward-head laptop posture |
| **Over-the-Shoulder Neck Turns** | Seated (Close-Up) | 26s | Restoring left/right cervical rotation range |
| **Diagonal Upper-Trap & Neck Stretch** | Seated (Close-Up) | 28s | Releasing stubborn levator scapulae knots |
| **Gentle Front-Neck Sky Lift** | Standing | 24s | Opening tight anterior neck muscles after looking down |
| **Standing Ear Tilt with Opposite Reach** | Standing | 28s | Deepening lateral neck release with gentle downward arm reach |
| **Standing Spine & Neck Decompression** | Standing | 24s | Tall crown-lift reset to relieve spinal compression |

### 5. Shoulders, Chest & Upper Back (10 Exercises)

Counteracts rounded shoulders from keyboard and trackpad use.

| Exercise | Posture | Duration | Best For |
| --- | --- | --- | --- |
| **Circular Shoulder Rolls** | Seated | 26s | Melting shoulder stiffness and improving scapular glide |
| **Standing Overhead Sun Reach** | Standing | 25s | Full overhead lengthening for morning energy |
| **Behind-the-Back Chest Opener** | Standing | 26s | Opening tight chest muscles from forward typing |
| **Goalpost / Cactus Scapular Squeeze** | Seated | 26s | Strengthening weak upper-back postural muscles |
| **Cross-Body Deltoid Stretch** | Standing | 30s | Stretching outer shoulder tension from mouse use |
| **Eagle Arms Upper-Back Stretch** | Seated | 26s | Creating space between tight shoulder blades |
| **Overhead Triceps & Lat Reach** | Standing | 28s | Lengthening triceps and side lats |
| **Seated Rhomboid Squeeze** | Seated | 24s | Pulling rounded shoulders cleanly back into alignment |
| **Standing Scapular W-to-Y Slides** | Standing | 28s | Overhead shoulder stability without wall equipment |
| **Standing Wide-Wing Chest Stretch** | Standing | 24s | Expanding lung capacity and opening pectorals |

### 6. Spine, Core & Lower Back (10 Exercises)

Keeps your thoracic and lumbar spine mobile so sitting doesn't turn into lower-back stiffness.

| Exercise | Posture | Duration | Best For |
| --- | --- | --- | --- |
| **Posture Reset (90-90-90)** | Seated | 24s | Visual comparison of slouch vs. aligned 90-90-90 desk ergonomics |
| **Seated Cat-Cow Spine Flow** | Seated | 28s | Flexing and extending a stiff mid-back right in your chair |
| **Seated Spinal Twist** | Seated | 30s | Gentle rotational mobility for upper and mid spine |
| **Seated Lateral Rib Reach** | Seated | 28s | Stretching tight intercostals and side waist |
| **Standing Overhead Crescent Bend** | Standing | 28s | Full-body lateral elongation left and right |
| **Standing Gentle Back Extension** | Standing | 24s | Counter-stretching hours of forward desk flexion |
| **Standing Ragdoll Forward Fold** | Standing | 30s | Decompressing the lumbar spine after afternoon sitting |
| **Standing Loose Spine Swings** | Standing | 24s | Fluid rotational release for back and arms |
| **Seated Lower-Back Pelvic Tilts** | Seated | 24s | Lubricating lower lumbar joints gently |
| **Standing Diagonal Star Reach** | Standing | 26s | Full-body expansion to break out of cramped posture |

### 7. Wrists, Hands & Forearms (6 Exercises)

Essential preventive care for programmers, writers, and gamers dealing with repetitive strain (RSI), mouse fatigue, and tight forearms.

| Exercise | Posture | Duration | Best For |
| --- | --- | --- | --- |
| **Wrist Extension & Flexion** | Seated | 24s | Stretching inner and outer forearm flexors/extensors |
| **Slow Circular Wrist Mobility** | Seated | 22s | Lubricating stiff wrist joints before or between sprints |
| **Palms-Together Prayer Wrist Stretch** | Standing | 24s | Gentle bilateral carpal tunnel & wrist flexor stretch |
| **Wide Star Finger Spread & Pumps** | Seated | 20s | Releasing tight finger tendons from mechanical keyboards |
| **Mouse-Hand Thumb & Tendon Glides** | Seated | 22s | Relieving thumb and palm strain from trackpads and mice |
| **Standing Arm & Wrist Shake-Out** | Standing | 20s | Quick circulation reset for heavy typing arms |

### 8. Hips, Legs & Desk Strength (6 Exercises)

Releases tight hip flexors and glutes caused by prolonged sitting.

| Exercise | Posture | Duration | Best For |
| --- | --- | --- | --- |
| **Standing Quad & Hip-Flexor Stretch** | Standing | 30s | Lengthening shortened front thighs and hip flexors |
| **Seated Figure-4 Glute & Hip Opener** | Seated | 30s | Releasing tight outer hips and piriformis right at your chair |
| **Standing Single-Leg Hamstring Hinge** | Standing | 28s | Gently stretching tight hamstrings with a neutral spine |
| **Standing Pelvic & Hip Circles** | Standing | 24s | Restoring hip joint mobility at midday |
| **Controlled Desk Squats (Wake Up Legs)** | Standing | 28s | Waking up legs and glutes during afternoon fatigue |
| **Standing Hip-Flexor Split Lunge** | Standing | 30s | Deep hip-flexor counter-stretch for desk workers |

### 9. Meditation & Mindful Breathing (6 Exercises)

Desk-free seated and standing breathwork with an expanding breathing aura to downshift stress and restore calm focus.

| Exercise | Posture | Duration | Best For |
| --- | --- | --- | --- |
| **Seated Mindful Meditation & Breath** | Meditation | 40s | Calm cross-legged breathing and mental reset |
| **4-7-8 Calming Breath Meditation** | Meditation | 42s | Slowing heart rate during high-stress afternoons |
| **Morning Centering Meditation** | Meditation | 36s | Starting the workday with clear upright calm |
| **Physiological Sigh & Shoulder Drop** | Meditation | 30s | Rapid nervous-system downshift and shoulder release |
| **Seated Mindful Body Scan** | Meditation | 40s | Releasing jaw, neck, and lower-back tension |
| **Standing Mindful Sun Breath** | Standing | 32s | Full-body inhale reach and calming exhale |

---

## CLI Commands

| Command | Description |
| --- | --- |
| `npm start` or `./deskwell` | Launch DeskWell in the menu bar / system tray |
| `./deskwell --tray-only` | Start minimized in the tray without opening the popover |
| `npm run status` | Check if the DeskWell tray app is running |
| `npm stop` | Quit the background tray app |
| `npm run fg` | Run attached to the terminal (helpful for debugging) |
| `npm test` | Run the automated test suite (`node --test`) |

---

## Project Architecture & Developer Handoff

Want to fork DeskWell, swap the 2.5D anime coach SVG, add custom exercises, or package installers for your team? Read the complete technical walkthrough in **[`HANDOFF.md`](HANDOFF.md)** — including the methodology, IPC contract, 2.5D SVG coordinate/spring math, and step-by-step modification recipes.

<p align="center">
  <img src="assets/svg/architecture-diagram.svg" alt="DeskWell Electron main process, IPC bridge, scheduler, and 2.5D SVG animator architecture" width="760" />
</p>

DeskWell is intentionally simple to read, hack on, and customize—with only Electron as a dependency and zero bundlers or build steps:

- `assets/` — Reference SVG artwork (`assets/svg/coach-reference.svg`, `deskwell-tray-icon.svg`, `architecture-diagram.svg`) and UI screenshots (`assets/screenshots/`).
- `bin/deskwell.mjs` & `deskwell` — Single-command CLI launcher (`start`, `stop`, `status`, `--tray-only`, `--foreground`).
- `electron/main.mjs` — Native `Tray`, frameless popover positioning, macOS menu bar countdown title, single-instance lock, and Electron `Notification` dispatch.
- `electron/preload.cjs` — Secure `contextBridge` IPC API (`window.deskwell`) with `contextIsolation: true`.
- `electron/tray-icon.mjs` — Zero-asset programmatic Retina PNG generator for the menu bar/tray icon.
- `src/store.mjs` — Local JSON persistence (`~/.deskwell/config.json`, `stats.json`, `deskwell.pid`) with input sanitization and `DESKWELL_HOME` support.
- `src/scheduler.mjs` — Four-timer background scheduler (`water`, `eye`, `stretch`, `walk`) with smart rotation, snooze, pause/resume, and midnight stats rollover.
- `public/exercises.js` — All 66 exercises, camera presets, posture cues, and keyframe definitions.
- `public/svg-animator.js` — Real-time 2.5D animated anime character engine with spring physics, blinking, 360° eye rolls, sitting/standing/walking kinematics, and dynamic SVG `viewBox` camera zoom.
- `public/audio.js` — Dependency-free Web Audio API gentle chimes.
- `test/deskwell.test.mjs` — Automated unit and Electron integration tests.

---

## Frequently Asked Questions

**Does DeskWell send any data to the internet?**  
No. DeskWell runs 100% offline on your machine. Your name, company branding, reminder intervals, and daily water/break counts are saved locally in `~/.deskwell/`.

**Can I customize how often it reminds me to look away from the screen?**  
Yes. Open **Settings** (sliders icon) and set any interval from `1` to `240` minutes for Water, Eyes, Stretch, and Walk—or click the **`5m Active`** preset to get eye and hydration breaks every 5 minutes.

**How do I keep the popover open while following a longer stretch?**  
Click the **Pin** icon in the top-right bar of the popover. Click **Minimize (`—`)** or press `Esc` whenever you want to tuck it back into the menu bar tray.

**Can companies or teams brand it for their employees?**  
Yes! In **Settings**, anyone can set their **Company Name**, **Your Name** (used in greetings and native OS notifications), and **Brand Accent Color** via preset swatches or any custom hex color.

---

## Contributing & License

Contributions, new exercises, Linux/Windows tray refinements, and visual themes are welcome! Fork the repo, run `npm test`, and open a pull request.

Licensed under the [MIT License](LICENSE).
