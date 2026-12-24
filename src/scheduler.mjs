import { EventEmitter } from 'node:events';
import { getTodayKey } from './store.mjs';
import {
  EXERCISES,
  WATER_ROTATION,
  EYE_ROTATION,
  STAND_ROTATION,
  WALK_ROTATION,
  STRETCH_ROTATION,
} from '../public/exercises.js';

const TYPES = ['water', 'eye', 'stand', 'stretch', 'walk'];

export class ReminderScheduler extends EventEmitter {
  constructor({ store, notifier, openBrowser, getBaseUrl, nowFn = () => Date.now() }) {
    super();
    this.store = store;
    this.notifier = notifier;
    this.openBrowser = openBrowser;
    this.getBaseUrl = getBaseUrl;
    this.now = nowFn;

    this.config = this.store.loadConfig();
    this.stats = this.store.loadStats();
    this.indices = { water: 0, eye: 0, stand: 0, stretch: 0, walk: 0 };
    this.activeReminder = null;
    this.tickTimer = null;

    const nowMs = this.now();
    this.timers = {};
    for (const type of TYPES) {
      const intervalMs = this.intervalMsFor(type);
      this.timers[type] = {
        dueAt: nowMs + intervalMs,
        remainingWhenPausedMs: this.config.paused ? intervalMs : null,
      };
    }
  }

  start() {
    if (this.tickTimer) return;
    this.tickTimer = setInterval(() => this.tick(), 1000);
    if (typeof this.tickTimer.unref === 'function') {
      this.tickTimer.unref();
    }
  }

  stop() {
    if (this.tickTimer) {
      clearInterval(this.tickTimer);
      this.tickTimer = null;
    }
  }

  intervalMsFor(type) {
    if (type === 'water') return this.config.waterIntervalMin * 60_000;
    if (type === 'eye') return this.config.eyeIntervalMin * 60_000;
    if (type === 'stand') return this.config.standIntervalMin * 60_000;
    if (type === 'walk') return this.config.walkIntervalMin * 60_000;
    return this.config.stretchIntervalMin * 60_000;
  }

  ensureTodayStats() {
    const today = getTodayKey(new Date(this.now()));
    if (this.stats.date !== today) {
      this.stats = {
        date: today,
        waterCount: 0,
        eyeBreaks: 0,
        standsCompleted: 0,
        stretchesCompleted: 0,
        walksCompleted: 0,
      };
      this.store.saveStats(this.stats);
    }
  }

  tick() {
    this.ensureTodayStats();
    if (this.config.paused) return;

    const nowMs = this.now();
    for (const type of TYPES) {
      const slot = this.timers[type];
      if (nowMs >= slot.dueAt) {
        this.fireReminder(type, { notifyOs: true });
        slot.dueAt = nowMs + this.intervalMsFor(type);
      }
    }
  }

  pickRoutineId(type, routineOverride) {
    if (routineOverride && EXERCISES.some((e) => e.id === routineOverride)) {
      return routineOverride;
    }
    const pools = {
      water: WATER_ROTATION,
      eye: EYE_ROTATION,
      stand: STAND_ROTATION,
      walk: WALK_ROTATION,
      stretch: STRETCH_ROTATION,
    };
    const pool = pools[type] || STRETCH_ROTATION;
    const idx = this.indices[type] || 0;
    this.indices[type] = (idx + 1) % pool.length;
    return pool[idx % pool.length];
  }

  buildReminderPayload(type, routineOverride) {
    const validType = TYPES.includes(type) ? type : 'stretch';
    const routineId = this.pickRoutineId(validType, routineOverride);
    const exercise = EXERCISES.find((e) => e.id === routineId) || EXERCISES[0];
    const name = this.config.userName;
    const company = this.config.companyName;

    if (validType === 'water') {
      return {
        id: `${validType}-${this.now()}`,
        type: 'water',
        routineId,
        title: `${exercise.title}, ${name}`,
        subtitle: company,
        message: `Take a sip of water — ${this.stats.waterCount}/${this.config.dailyWaterGoal} glasses today.`,
        durationSec: exercise.durationSec,
        createdAt: this.now(),
      };
    }

    if (validType === 'eye') {
      return {
        id: `${validType}-${this.now()}`,
        type: 'eye',
        routineId,
        title: `${exercise.title}, ${name}`,
        subtitle: company,
        message: 'Rest screen strain — follow the live eye blink/roll/distance guide.',
        durationSec: exercise.durationSec,
        createdAt: this.now(),
      };
    }

    if (validType === 'stand') {
      return {
        id: `${validType}-${this.now()}`,
        type: 'stand',
        routineId,
        title: `Stand up & raise desk, ${name}`,
        subtitle: company,
        message: 'Raise your adjustable desk height to standing elbow level and stand tall.',
        durationSec: exercise.durationSec,
        createdAt: this.now(),
      };
    }

    if (validType === 'walk') {
      return {
        id: `${validType}-${this.now()}`,
        type: 'walk',
        routineId,
        title: `Stand & walk break, ${name}`,
        subtitle: company,
        message: `${exercise.title} — step away from the desk for ${exercise.durationSec}s.`,
        durationSec: exercise.durationSec,
        createdAt: this.now(),
      };
    }

    return {
      id: `${validType}-${this.now()}`,
      type: 'stretch',
      routineId,
      title: `${exercise.title}, ${name}`,
      subtitle: company,
      message: `Follow the live full-body guide (${exercise.category}).`,
      durationSec: exercise.durationSec,
      createdAt: this.now(),
    };
  }

  fireReminder(type, { notifyOs = true, routineId } = {}) {
    const payload = this.buildReminderPayload(type, routineId);
    this.activeReminder = payload;
    this.emit('reminder', payload);
    this.emit('state', this.getState());

    if (notifyOs && this.config.osNotificationsEnabled && this.notifier) {
      this.notifier({
        title: payload.title,
        subtitle: payload.subtitle,
        message: payload.message,
        sound: this.config.soundEnabled,
      }).catch(() => {});
    }

    if (notifyOs && this.config.autoOpenOnBreak && this.openBrowser && this.getBaseUrl) {
      const url = `${this.getBaseUrl()}?practice=${encodeURIComponent(payload.routineId)}`;
      this.openBrowser(url).catch(() => {});
    }

    return payload;
  }

  triggerNow(type, routineId) {
    const validType = TYPES.includes(type) ? type : 'stretch';
    const nowMs = this.now();
    this.timers[validType].dueAt = nowMs + this.intervalMsFor(validType);
    if (this.config.paused) {
      this.timers[validType].remainingWhenPausedMs = this.intervalMsFor(validType);
    }
    return this.fireReminder(validType, { notifyOs: false, routineId });
  }

  completeAction(type) {
    this.ensureTodayStats();
    const validType = TYPES.includes(type) ? type : 'stretch';

    if (validType === 'water') {
      this.stats.waterCount += 1;
    } else if (validType === 'eye') {
      this.stats.eyeBreaks += 1;
    } else if (validType === 'stand') {
      this.stats.standsCompleted += 1;
    } else if (validType === 'walk') {
      this.stats.walksCompleted += 1;
    } else {
      this.stats.stretchesCompleted += 1;
    }
    this.store.saveStats(this.stats);

    const nowMs = this.now();
    const intervalMs = this.intervalMsFor(validType);
    this.timers[validType].dueAt = nowMs + intervalMs;
    if (this.config.paused) {
      this.timers[validType].remainingWhenPausedMs = intervalMs;
    }

    if (this.activeReminder && this.activeReminder.type === validType) {
      this.activeReminder = null;
    }

    this.emit('state', this.getState());
    return this.getState();
  }

  snoozeAction(type, minutes = 5) {
    const validType = TYPES.includes(type) ? type : 'stretch';
    const snoozeMs = Math.max(1, Math.min(60, Number(minutes) || 5)) * 60_000;
    const nowMs = this.now();

    this.timers[validType].dueAt = nowMs + snoozeMs;
    if (this.config.paused) {
      this.timers[validType].remainingWhenPausedMs = snoozeMs;
    }

    if (this.activeReminder && this.activeReminder.type === validType) {
      this.activeReminder = null;
    }

    this.emit('state', this.getState());
    return this.getState();
  }

  dismissActiveReminder() {
    this.activeReminder = null;
    this.emit('state', this.getState());
    return this.getState();
  }

  updateConfig(patch) {
    const prev = this.config;
    const next = this.store.saveConfig(patch);
    this.config = next;

    const nowMs = this.now();

    if (!prev.paused && next.paused) {
      for (const type of TYPES) {
        this.timers[type].remainingWhenPausedMs = Math.max(0, this.timers[type].dueAt - nowMs);
      }
    } else if (prev.paused && !next.paused) {
      for (const type of TYPES) {
        const rem = this.timers[type].remainingWhenPausedMs ?? this.intervalMsFor(type);
        this.timers[type].dueAt = nowMs + rem;
        this.timers[type].remainingWhenPausedMs = null;
      }
    }

    const mapping = [
      ['water', 'waterIntervalMin'],
      ['eye', 'eyeIntervalMin'],
      ['stand', 'standIntervalMin'],
      ['stretch', 'stretchIntervalMin'],
      ['walk', 'walkIntervalMin'],
    ];
    for (const [type, key] of mapping) {
      if (prev[key] !== next[key]) {
        const newIntervalMs = next[key] * 60_000;
        if (next.paused) {
          this.timers[type].remainingWhenPausedMs = Math.min(
            this.timers[type].remainingWhenPausedMs ?? newIntervalMs,
            newIntervalMs
          );
        } else {
          const remaining = this.timers[type].dueAt - nowMs;
          if (remaining > newIntervalMs || remaining <= 0) {
            this.timers[type].dueAt = nowMs + newIntervalMs;
          }
        }
      }
    }

    this.emit('state', this.getState());
    return this.getState();
  }

  getRemainingMs(type, nowMs = this.now()) {
    const slot = this.timers[type];
    if (this.config.paused) {
      return Math.max(0, slot.remainingWhenPausedMs ?? this.intervalMsFor(type));
    }
    return Math.max(0, slot.dueAt - nowMs);
  }

  getState() {
    this.ensureTodayStats();
    const nowMs = this.now();
    return {
      config: { ...this.config },
      stats: { ...this.stats },
      activeReminder: this.activeReminder ? { ...this.activeReminder } : null,
      timers: {
        water: {
          remainingMs: this.getRemainingMs('water', nowMs),
          intervalMs: this.intervalMsFor('water'),
          dueAt: this.config.paused ? null : this.timers.water.dueAt,
        },
        eye: {
          remainingMs: this.getRemainingMs('eye', nowMs),
          intervalMs: this.intervalMsFor('eye'),
          dueAt: this.config.paused ? null : this.timers.eye.dueAt,
        },
        stand: {
          remainingMs: this.getRemainingMs('stand', nowMs),
          intervalMs: this.intervalMsFor('stand'),
          dueAt: this.config.paused ? null : this.timers.stand.dueAt,
        },
        stretch: {
          remainingMs: this.getRemainingMs('stretch', nowMs),
          intervalMs: this.intervalMsFor('stretch'),
          dueAt: this.config.paused ? null : this.timers.stretch.dueAt,
        },
        walk: {
          remainingMs: this.getRemainingMs('walk', nowMs),
          intervalMs: this.intervalMsFor('walk'),
          dueAt: this.config.paused ? null : this.timers.walk.dueAt,
        },
      },
      serverTime: nowMs,
      pid: process.pid,
    };
  }
}
