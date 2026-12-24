# DeskWell

An open-source, minimal **system tray / menu bar application** for office ergonomics and desk wellness.

DeskWell lives quietly in your macOS menu bar or desktop system tray, runs in the background, sends native OS reminders to **drink water**, **blink / look into the distance (20-20-20 rule)**, **stretch**, and **take a 1-hour walk**, and opens a sleek native tray popover with a **Live2D-style 2.5D animated anime coach** across **66 workday exercises**.

## Single-Command Quickstart

Requires **Node.js >= 20**:

```bash
npm start
```

Or run the executable directly:

```bash
./deskwell
```

On first launch, if Electron isn't installed yet, it installs it automatically and launches DeskWell directly into your menu bar / system tray.

## Features

- **Native Tray / Menu Bar App**: Lives in your menu bar / system tray (no browser tab, no Dock clutter, no local web server). Shows next break countdown right next to the tray icon on macOS, with one-click minimize (`—`) and auto-open on break.
- **4 Periodic Background Reminders**: Configurable minute intervals for **Drink Water**, **Eye Care (Blink, 360° Eye Rolls, 20-20-20 Distance)**, **Posture & Stretch**, and **1-Hour Walk & Stand-Up Desk**, with native OS notifications and gentle chimes.
- **66 Guided Workday Exercises**: Searchable library spanning Hydration & Breath, Eyes & Blink, Walk & Stand, Neck, Shoulders, Spine, Wrists, and Legs & Hips.
- **2.5D Anime Coach & Smart Camera**: Automatic close-up framing for eyes/neck, medium framing for hydration/wrists/shoulders, and full-body framing for walking, stand-up desk transitions, squats, and leg stretches.
- **Personalization in Settings**: Configure **Your Name** (for greetings & notifications), **Company Name**, **Brand Accent Color**, Light/Dark mode, reminder intervals, and auto-open behavior.

## Commands

| Command | Description |
| --- | --- |
| `npm start` | Launch DeskWell tray app in background |
| `./deskwell --tray-only` | Launch minimized in tray without opening popover |
| `npm run status` | Check if tray app is running |
| `npm stop` | Quit the tray app |
| `npm run fg` | Run attached to terminal |
| `npm test` | Run automated test suite |

## License

MIT
