import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

export const DEFAULT_CONFIG = {
  userName: 'Friend',
  companyName: 'DeskWell Studio',
  accentColor: '#2563EB',
  theme: 'light',
  waterIntervalMin: 30,
  eyeIntervalMin: 20,
  standIntervalMin: 20,
  stretchIntervalMin: 45,
  walkIntervalMin: 60,
  dailyWaterGoal: 8,
  soundEnabled: true,
  osNotificationsEnabled: true,
  autoOpenOnBreak: true,
  paused: false,
};

export function createDefaultStats(dateStr = getTodayKey()) {
  return {
    date: dateStr,
    waterCount: 0,
    eyeBreaks: 0,
    standsCompleted: 0,
    stretchesCompleted: 0,
    walksCompleted: 0,
  };
}

export function getTodayKey(date = new Date()) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function resolveDataDir(customDir) {
  if (customDir) return customDir;
  if (process.env.DESKWELL_HOME) return process.env.DESKWELL_HOME;
  return path.join(os.homedir(), '.deskwell');
}

const HEX_COLOR_RE = /^#[0-9a-fA-F]{6}$/;

function clampInt(val, min, max, fallback) {
  const num = Number(val);
  if (!Number.isFinite(num)) return fallback;
  return Math.min(max, Math.max(min, Math.round(num)));
}

export function sanitizeConfig(input, base = DEFAULT_CONFIG) {
  const merged = { ...base, ...(input && typeof input === 'object' ? input : {}) };

  const userName = String(merged.userName ?? base.userName).trim().slice(0, 48) || DEFAULT_CONFIG.userName;
  const companyName = String(merged.companyName ?? base.companyName).trim().slice(0, 64) || DEFAULT_CONFIG.companyName;
  const accentColor = HEX_COLOR_RE.test(String(merged.accentColor ?? ''))
    ? String(merged.accentColor).toUpperCase()
    : base.accentColor;
  const theme = merged.theme === 'dark' ? 'dark' : 'light';

  return {
    userName,
    companyName,
    accentColor,
    theme,
    waterIntervalMin: clampInt(merged.waterIntervalMin, 1, 240, base.waterIntervalMin),
    eyeIntervalMin: clampInt(merged.eyeIntervalMin, 1, 240, base.eyeIntervalMin),
    standIntervalMin: clampInt(merged.standIntervalMin, 1, 240, base.standIntervalMin),
    stretchIntervalMin: clampInt(merged.stretchIntervalMin, 1, 240, base.stretchIntervalMin),
    walkIntervalMin: clampInt(merged.walkIntervalMin, 1, 240, base.walkIntervalMin),
    dailyWaterGoal: clampInt(merged.dailyWaterGoal, 1, 24, base.dailyWaterGoal),
    soundEnabled: Boolean(merged.soundEnabled),
    osNotificationsEnabled: Boolean(merged.osNotificationsEnabled),
    autoOpenOnBreak: Boolean(merged.autoOpenOnBreak),
    paused: Boolean(merged.paused),
  };
}

export class Store {
  constructor(dataDir) {
    this.dataDir = resolveDataDir(dataDir);
    this.configPath = path.join(this.dataDir, 'config.json');
    this.statsPath = path.join(this.dataDir, 'stats.json');
    this.pidPath = path.join(this.dataDir, 'deskwell.pid');
    this.logPath = path.join(this.dataDir, 'deskwell.log');
    this.ensureDir();
  }

  ensureDir() {
    fs.mkdirSync(this.dataDir, { recursive: true });
  }

  loadConfig() {
    try {
      const raw = fs.readFileSync(this.configPath, 'utf8');
      return sanitizeConfig(JSON.parse(raw), DEFAULT_CONFIG);
    } catch {
      const defaults = { ...DEFAULT_CONFIG };
      this.saveConfig(defaults);
      return defaults;
    }
  }

  saveConfig(nextConfig) {
    this.ensureDir();
    const clean = sanitizeConfig(nextConfig, this.loadConfigUnsafe());
    fs.writeFileSync(this.configPath, JSON.stringify(clean, null, 2) + '\n', 'utf8');
    return clean;
  }

  loadConfigUnsafe() {
    try {
      const raw = fs.readFileSync(this.configPath, 'utf8');
      return sanitizeConfig(JSON.parse(raw), DEFAULT_CONFIG);
    } catch {
      return { ...DEFAULT_CONFIG };
    }
  }

  loadStats() {
    const today = getTodayKey();
    try {
      const raw = fs.readFileSync(this.statsPath, 'utf8');
      const parsed = JSON.parse(raw);
      if (parsed && parsed.date === today) {
        return {
          date: today,
          waterCount: clampInt(parsed.waterCount, 0, 200, 0),
          eyeBreaks: clampInt(parsed.eyeBreaks, 0, 200, 0),
          standsCompleted: clampInt(parsed.standsCompleted, 0, 200, 0),
          stretchesCompleted: clampInt(parsed.stretchesCompleted, 0, 200, 0),
          walksCompleted: clampInt(parsed.walksCompleted, 0, 200, 0),
        };
      }
    } catch {
      // ignore missing/corrupt stats
    }
    const fresh = createDefaultStats(today);
    this.saveStats(fresh);
    return fresh;
  }

  saveStats(stats) {
    this.ensureDir();
    const today = getTodayKey();
    const clean = {
      date: today,
      waterCount: clampInt(stats?.waterCount, 0, 200, 0),
      eyeBreaks: clampInt(stats?.eyeBreaks, 0, 200, 0),
      standsCompleted: clampInt(stats?.standsCompleted, 0, 200, 0),
      stretchesCompleted: clampInt(stats?.stretchesCompleted, 0, 200, 0),
      walksCompleted: clampInt(stats?.walksCompleted, 0, 200, 0),
    };
    fs.writeFileSync(this.statsPath, JSON.stringify(clean, null, 2) + '\n', 'utf8');
    return clean;
  }
}
