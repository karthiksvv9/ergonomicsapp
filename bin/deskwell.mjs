#!/usr/bin/env node
import fs from 'node:fs';
import path from 'node:path';
import { spawn, execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Store } from '../src/store.mjs';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

function getElectronBinary() {
  const binName = process.platform === 'win32' ? 'electron.cmd' : 'electron';
  return path.join(ROOT_DIR, 'node_modules', '.bin', binName);
}

function parseArgs(argv) {
  const flags = new Set();
  let command = 'start';
  for (const arg of argv) {
    if (arg === 'start' || arg === 'stop' || arg === 'status' || arg === 'restart') {
      command = arg;
    } else if (arg === '--foreground' || arg === '-f') {
      flags.add('foreground');
    } else if (arg === '--tray-only') {
      flags.add('tray-only');
    } else if (arg === '--help' || arg === '-h') {
      flags.add('help');
    }
  }
  return { command, flags };
}

function readPidFile(pidPath) {
  try {
    const parsed = JSON.parse(fs.readFileSync(pidPath, 'utf8'));
    if (parsed && typeof parsed.pid === 'number') return parsed;
  } catch {
    // ignore
  }
  return null;
}

function isPidAlive(pid) {
  if (!pid || typeof pid !== 'number') return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}

async function stopService(store) {
  const info = readPidFile(store.pidPath);
  if (!info || !isPidAlive(info.pid)) {
    try {
      fs.unlinkSync(store.pidPath);
    } catch {
      // ignore
    }
    console.log('DeskWell tray app is not running.');
    return;
  }

  try {
    process.kill(info.pid, 'SIGTERM');
  } catch {
    // ignore
  }

  const deadline = Date.now() + 3000;
  while (Date.now() < deadline && isPidAlive(info.pid)) {
    await new Promise((r) => setTimeout(r, 100));
  }

  if (isPidAlive(info.pid)) {
    try {
      process.kill(info.pid, 'SIGKILL');
    } catch {
      // ignore
    }
  }
  try {
    fs.unlinkSync(store.pidPath);
  } catch {
    // ignore
  }
  console.log(`Stopped DeskWell tray app (PID ${info.pid}).`);
}

function ensureElectronInstalled() {
  const electronBin = getElectronBinary();
  if (fs.existsSync(electronBin)) return electronBin;

  console.log('Installing Electron runtime for DeskWell tray app...');
  execFileSync('npm', ['install', '--no-audit', '--no-fund'], {
    cwd: ROOT_DIR,
    stdio: 'inherit',
  });
  return electronBin;
}

function printHelp() {
  console.log(`DeskWell — Minimal open-source ergonomics system tray application

Usage:
  npm start                 Launch DeskWell in the system tray / menu bar
  ./deskwell                Same single-command launcher
  ./deskwell --tray-only    Start minimized in tray without opening popover
  ./deskwell --foreground   Run attached to terminal
  ./deskwell status         Show tray app status
  ./deskwell stop           Quit the tray app
`);
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  if (flags.has('help')) {
    printHelp();
    return;
  }

  const store = new Store();

  if (command === 'stop') {
    await stopService(store);
    return;
  }

  if (command === 'status') {
    const info = readPidFile(store.pidPath);
    if (info && isPidAlive(info.pid)) {
      console.log(`DeskWell tray app is running (PID ${info.pid}).`);
    } else {
      console.log('DeskWell tray app is not running.');
    }
    return;
  }

  if (command === 'restart') {
    await stopService(store);
  }

  const electronBin = ensureElectronInstalled();
  const electronArgs = [ROOT_DIR];
  if (flags.has('tray-only')) {
    electronArgs.push('--tray-only');
  }

  if (flags.has('foreground')) {
    const child = spawn(electronBin, electronArgs, {
      cwd: ROOT_DIR,
      stdio: 'inherit',
      env: { ...process.env },
    });
    child.on('exit', (code) => process.exit(code ?? 0));
    return;
  }

  const outFd = fs.openSync(store.logPath, 'a');
  const child = spawn(electronBin, electronArgs, {
    cwd: ROOT_DIR,
    detached: true,
    stdio: ['ignore', outFd, outFd],
    env: { ...process.env },
  });
  child.unref();
  fs.closeSync(outFd);

  console.log(`DeskWell tray app launched in background (PID ${child.pid}).`);
  console.log('Look for the DeskWell icon in your menu bar / system tray.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
