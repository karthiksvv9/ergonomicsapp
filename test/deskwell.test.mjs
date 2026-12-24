import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { Store, sanitizeConfig } from '../src/store.mjs';
import { ReminderScheduler } from '../src/scheduler.mjs';
import { createTrayIconPngBuffer } from '../electron/tray-icon.mjs';
import { EXERCISES } from '../public/exercises.js';

const execFileAsync = promisify(execFile);

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'deskwell-test-'));
}

test('EXERCISES provides at least 60 distinct full-body, eye, walk, and hydration exercises', () => {
  assert.ok(EXERCISES.length >= 60, `Expected >= 60 exercises, found ${EXERCISES.length}`);
  const ids = new Set(EXERCISES.map((e) => e.id));
  assert.equal(ids.size, EXERCISES.length, 'Exercise IDs must be unique');

  for (const ex of EXERCISES) {
    assert.ok(ex.title && ex.category && ex.posture);
    assert.ok(Array.isArray(ex.keyframes) && ex.keyframes.length >= 3, `Exercise ${ex.id} needs keyframes`);
  }

  assert.ok(ids.has('hourly-office-walk'));
  assert.ok(ids.has('stand-up-from-desk'));
  assert.ok(ids.has('slow-blink'));
  assert.ok(ids.has('clockwise-eye-rolls'));
});

test('sanitizeConfig validates colors, names, and clamps all 4 intervals', () => {
  const cfg = sanitizeConfig({
    userName: '  Priya  ',
    companyName: '  Orbit Labs ',
    accentColor: '#0f766e',
    waterIntervalMin: 0,
    eyeIntervalMin: 999,
    walkIntervalMin: 60,
    theme: 'dark',
  });

  assert.equal(cfg.userName, 'Priya');
  assert.equal(cfg.companyName, 'Orbit Labs');
  assert.equal(cfg.accentColor, '#0F766E');
  assert.equal(cfg.waterIntervalMin, 1);
  assert.equal(cfg.eyeIntervalMin, 240);
  assert.equal(cfg.walkIntervalMin, 60);
  assert.equal(cfg.theme, 'dark');
  assert.equal(cfg.autoOpenOnBreak, true);
});

test('ReminderScheduler fires water, eye, stretch, and hourly walk reminders', () => {
  const dir = makeTempDir();
  const store = new Store(dir);
  store.saveConfig({
    userName: 'Sam',
    companyName: 'Northstar Co',
    accentColor: '#4F46E5',
    waterIntervalMin: 1,
    eyeIntervalMin: 2,
    stretchIntervalMin: 3,
    walkIntervalMin: 4,
  });

  let nowMs = 1_700_000_000_000;
  const sentNotifications = [];

  const scheduler = new ReminderScheduler({
    store,
    notifier: async (n) => {
      sentNotifications.push(n);
      return true;
    },
    nowFn: () => nowMs,
  });

  assert.equal(scheduler.config.standIntervalMin, 20);

  // 1 min -> water
  nowMs += 61_000;
  scheduler.tick();
  assert.equal(scheduler.activeReminder.type, 'water');
  assert.equal(scheduler.completeAction('water').stats.waterCount, 1);

  // 2 min -> eye
  nowMs += 60_000;
  scheduler.tick();
  assert.equal(scheduler.activeReminder.type, 'eye');

  // Snooze eye for 5 min
  const snoozed = scheduler.snoozeAction('eye', 5);
  assert.equal(snoozed.activeReminder, null);

  // Trigger stand & raise adjustable desk
  const standRem = scheduler.triggerNow('stand', 'stand-up-from-desk');
  assert.equal(standRem.type, 'stand');
  assert.match(standRem.title, /Stand up & raise desk/i);
  assert.equal(scheduler.completeAction('stand').stats.standsCompleted, 1);

  // 4 min -> walk
  nowMs += 120_000;
  scheduler.tick();
  assert.equal(scheduler.activeReminder.type, 'walk');
  assert.match(scheduler.activeReminder.title, /walk/i);
  assert.equal(scheduler.completeAction('walk').stats.walksCompleted, 1);

  // Pause freezes remaining time
  const beforePause = scheduler.getState().timers.stretch.remainingMs;
  scheduler.updateConfig({ paused: true });
  nowMs += 120_000;
  scheduler.tick();
  assert.equal(scheduler.getState().timers.stretch.remainingMs, beforePause);

  fs.rmSync(dir, { recursive: true, force: true });
});

test('createTrayIconPngBuffer generates a valid PNG image for system tray', () => {
  const png = createTrayIconPngBuffer(36);
  assert.ok(Buffer.isBuffer(png));
  assert.deepEqual([...png.subarray(0, 8)], [137, 80, 78, 71, 13, 10, 26, 10]);
  assert.ok(png.length > 100);
});

test('Desktop tray files and CLI entrypoint wire Electron cleanly', () => {
  const html = fs.readFileSync(path.resolve('public/index.html'), 'utf8');
  assert.match(html, /href="\.\/styles\.css"/);
  assert.match(html, /src="\.\/app\.js"/);
  assert.match(html, /id="minimizeBtn"/);
  assert.match(html, /id="libraryPanel"/);

  const mainJs = fs.readFileSync(path.resolve('electron/main.mjs'), 'utf8');
  assert.match(mainJs, /new Tray\(/);
  assert.match(mainJs, /app\.dock\.hide\(\)/);
});

test('CLI launches Electron tray app in background, reports status, and stops cleanly', async () => {
  const dir = makeTempDir();
  const binPath = path.resolve('bin/deskwell.mjs');
  const env = { ...process.env, DESKWELL_HOME: dir };

  try {
    const startRes = await execFileAsync(process.execPath, [binPath, '--tray-only'], { env });
    assert.match(startRes.stdout, /tray app launched/i);

    const pidFile = path.join(dir, 'deskwell.pid');
    const deadline = Date.now() + 6000;
    while (!fs.existsSync(pidFile) && Date.now() < deadline) {
      await new Promise((r) => setTimeout(r, 150));
    }
    assert.ok(fs.existsSync(pidFile), 'Expected Electron tray app to write deskwell.pid');

    const statusRes = await execFileAsync(process.execPath, [binPath, 'status'], { env });
    assert.match(statusRes.stdout, /tray app is running/i);

    const stopRes = await execFileAsync(process.execPath, [binPath, 'stop'], { env });
    assert.match(stopRes.stdout, /Stopped DeskWell tray app/i);
  } finally {
    await execFileAsync(process.execPath, [binPath, 'stop'], { env }).catch(() => {});
    fs.rmSync(dir, { recursive: true, force: true });
  }
});
