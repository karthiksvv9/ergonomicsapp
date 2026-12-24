import { EXERCISES, FEATURED_PILL_IDS } from './exercises.js';
import { SvgErgoAnimator } from './svg-animator.js';
import { playGentleChime } from './audio.js';

const bridge = window.deskwell;

const els = {
  coachView: document.getElementById('coachView'),
  settingsView: document.getElementById('settingsView'),
  coachPanel: document.getElementById('coachPanel'),
  libraryPanel: document.getElementById('libraryPanel'),
  tabCoachBtn: document.getElementById('tabCoachBtn'),
  tabLibraryBtn: document.getElementById('tabLibraryBtn'),
  exerciseCountBadge: document.getElementById('exerciseCountBadge'),

  companyNameLabel: document.getElementById('companyNameLabel'),
  statusDot: document.getElementById('statusDot'),
  bgStatusText: document.getElementById('bgStatusText'),
  pinToggleBtn: document.getElementById('pinToggleBtn'),
  pauseToggleBtn: document.getElementById('pauseToggleBtn'),
  pauseSvg: document.getElementById('pauseSvg'),
  playSvg: document.getElementById('playSvg'),
  themeToggleBtn: document.getElementById('themeToggleBtn'),
  settingsBtn: document.getElementById('settingsBtn'),
  minimizeBtn: document.getElementById('minimizeBtn'),

  greetingHeading: document.getElementById('greetingHeading'),
  greetingSub: document.getElementById('greetingSub'),
  summaryWater: document.getElementById('summaryWater'),
  summaryEye: document.getElementById('summaryEye'),
  summaryStand: document.getElementById('summaryStand'),
  summaryStretch: document.getElementById('summaryStretch'),
  summaryWalk: document.getElementById('summaryWalk'),

  activeReminderBanner: document.getElementById('activeReminderBanner'),
  bannerBadge: document.getElementById('bannerBadge'),
  bannerTitle: document.getElementById('bannerTitle'),
  bannerMessage: document.getElementById('bannerMessage'),
  bannerSnoozeBtn: document.getElementById('bannerSnoozeBtn'),
  bannerDoneBtn: document.getElementById('bannerDoneBtn'),

  routineCategory: document.getElementById('routineCategory'),
  routinePostureBadge: document.getElementById('routinePostureBadge'),
  routineTitle: document.getElementById('routineTitle'),
  stageProgressRing: document.getElementById('stageProgressRing'),
  stageCountdown: document.getElementById('stageCountdown'),
  ergoSvg: document.getElementById('ergoSvg'),
  liveCueText: document.getElementById('liveCueText'),
  liveRepText: document.getElementById('liveRepText'),
  routinePills: document.getElementById('routinePills'),
  animPlayPauseBtn: document.getElementById('animPlayPauseBtn'),
  animSpeedBtn: document.getElementById('animSpeedBtn'),
  camModeBtn: document.getElementById('camModeBtn'),
  nextRoutineBtn: document.getElementById('nextRoutineBtn'),
  completeCurrentBtn: document.getElementById('completeCurrentBtn'),

  librarySearchInput: document.getElementById('librarySearchInput'),
  libraryCategoryBar: document.getElementById('libraryCategoryBar'),
  libraryList: document.getElementById('libraryList'),

  waterCountdown: document.getElementById('waterCountdown'),
  waterProgressFill: document.getElementById('waterProgressFill'),
  eyeCountdown: document.getElementById('eyeCountdown'),
  eyeProgressFill: document.getElementById('eyeProgressFill'),
  standCountdown: document.getElementById('standCountdown'),
  standProgressFill: document.getElementById('standProgressFill'),
  stretchCountdown: document.getElementById('stretchCountdown'),
  stretchProgressFill: document.getElementById('stretchProgressFill'),
  walkCountdown: document.getElementById('walkCountdown'),
  walkProgressFill: document.getElementById('walkProgressFill'),

  backToCoachBtn: document.getElementById('backToCoachBtn'),
  cancelSettingsBtn: document.getElementById('cancelSettingsBtn'),
  settingsForm: document.getElementById('settingsForm'),
  inputUserName: document.getElementById('inputUserName'),
  inputCompanyName: document.getElementById('inputCompanyName'),
  inputAccentColor: document.getElementById('inputAccentColor'),
  accentHexLabel: document.getElementById('accentHexLabel'),
  colorSwatches: document.getElementById('colorSwatches'),
  inputWaterMin: document.getElementById('inputWaterMin'),
  inputEyeMin: document.getElementById('inputEyeMin'),
  inputStandMin: document.getElementById('inputStandMin'),
  inputStretchMin: document.getElementById('inputStretchMin'),
  inputWalkMin: document.getElementById('inputWalkMin'),
  inputWaterGoal: document.getElementById('inputWaterGoal'),
  inputOsNotify: document.getElementById('inputOsNotify'),
  inputSound: document.getElementById('inputSound'),
  inputAutoOpen: document.getElementById('inputAutoOpen'),
  testNotifyBtn: document.getElementById('testNotifyBtn'),
  quitAppBtn: document.getElementById('quitAppBtn'),
  toast: document.getElementById('toast'),
};

let appState = null;
let serverOffsetMs = 0;
let activeRoutine = EXERCISES[0];
let selectedCategory = 'All';

function getContrastColor(hex) {
  const clean = hex.replace('#', '');
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const luminance = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return luminance > 0.62 ? '#0F172A' : '#FFFFFF';
}

function applyThemeAndBranding(config) {
  document.documentElement.setAttribute('data-theme', config.theme === 'dark' ? 'dark' : 'light');
  document.documentElement.style.setProperty('--accent', config.accentColor);
  document.documentElement.style.setProperty('--accent-contrast', getContrastColor(config.accentColor));

  els.companyNameLabel.textContent = config.companyName;
  const hour = new Date().getHours();
  const part = hour < 12 ? 'Good morning' : hour < 17 ? 'Good afternoon' : 'Good evening';
  els.greetingHeading.textContent = `${part}, ${config.userName}`;
}

function formatMs(ms) {
  const totalSec = Math.max(0, Math.ceil(ms / 1000));
  const min = Math.floor(totalSec / 60);
  const sec = totalSec % 60;
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.remove('hidden');
  clearTimeout(showToast._timer);
  showToast._timer = setTimeout(() => {
    els.toast.classList.add('hidden');
  }, 2400);
}

const animator = new SvgErgoAnimator({
  svgEl: els.ergoSvg,
  onCueChange(cue, cycleNum) {
    if (els.liveCueText.textContent !== cue) {
      els.liveCueText.textContent = cue;
    }
    els.liveRepText.textContent = `#${cycleNum}`;
  },
  onTimerTick(remSec, ratio) {
    els.stageCountdown.textContent = `${remSec}s`;
    const circumference = 2 * Math.PI * 18;
    els.stageProgressRing.style.strokeDashoffset = String(circumference * (1 - ratio));
  },
});

function switchMainTab(tab) {
  const isLibrary = tab === 'library';
  els.tabCoachBtn.classList.toggle('active', !isLibrary);
  els.tabLibraryBtn.classList.toggle('active', isLibrary);
  els.tabCoachBtn.setAttribute('aria-selected', String(!isLibrary));
  els.tabLibraryBtn.setAttribute('aria-selected', String(isLibrary));
  els.coachPanel.classList.toggle('hidden', isLibrary);
  els.libraryPanel.classList.toggle('hidden', !isLibrary);
  if (isLibrary) renderLibraryList();
}

function selectRoutine(routineId) {
  activeRoutine = animator.setRoutine(routineId);
  els.routineCategory.textContent = activeRoutine.category;
  els.routinePostureBadge.textContent = activeRoutine.posture;
  els.routineTitle.textContent = activeRoutine.title;

  for (const btn of els.routinePills.querySelectorAll('.routine-pill')) {
    btn.classList.toggle('active', btn.dataset.routine === activeRoutine.id);
  }
  switchMainTab('coach');
}

function renderRoutinePills() {
  els.routinePills.innerHTML = '';
  for (const id of FEATURED_PILL_IDS) {
    const r = EXERCISES.find((e) => e.id === id);
    if (!r) continue;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'routine-pill';
    btn.dataset.routine = r.id;
    btn.textContent = r.label;
    btn.addEventListener('click', () => selectRoutine(r.id));
    els.routinePills.appendChild(btn);
  }
}

function renderCategoryChips() {
  const cats = ['All', ...new Set(EXERCISES.map((e) => e.category))];
  els.libraryCategoryBar.innerHTML = '';
  for (const cat of cats) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `cat-chip${cat === selectedCategory ? ' active' : ''}`;
    btn.textContent = cat;
    btn.addEventListener('click', () => {
      selectedCategory = cat;
      renderCategoryChips();
      renderLibraryList();
    });
    els.libraryCategoryBar.appendChild(btn);
  }
}

function renderLibraryList() {
  const q = els.librarySearchInput.value.trim().toLowerCase();
  const filtered = EXERCISES.filter((e) => {
    if (selectedCategory !== 'All' && e.category !== selectedCategory) return false;
    if (!q) return true;
    return (
      e.title.toLowerCase().includes(q) ||
      e.category.toLowerCase().includes(q) ||
      e.posture.toLowerCase().includes(q) ||
      e.label.toLowerCase().includes(q)
    );
  });

  els.libraryList.innerHTML = '';
  if (filtered.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'lib-item-meta';
    empty.textContent = 'No matching exercises.';
    els.libraryList.appendChild(empty);
    return;
  }

  for (const ex of filtered) {
    const row = document.createElement('div');
    row.className = `lib-item${ex.id === activeRoutine.id ? ' active' : ''}`;

    const info = document.createElement('div');
    info.className = 'lib-item-info';

    const title = document.createElement('div');
    title.className = 'lib-item-title';
    title.textContent = ex.title;

    const meta = document.createElement('div');
    meta.className = 'lib-item-meta';
    meta.textContent = `${ex.category} · ${ex.posture} · ${ex.durationSec}s`;

    info.append(title, meta);

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'btn btn-ghost btn-xs';
    btn.textContent = 'Practice';
    btn.addEventListener('click', () => selectRoutine(ex.id));

    row.append(info, btn);
    els.libraryList.appendChild(row);
  }
}

function renderState(state) {
  appState = state;
  serverOffsetMs = state.serverTime - Date.now();
  const { config, stats, activeReminder, pinned } = state;

  applyThemeAndBranding(config);

  els.statusDot.classList.toggle('paused', config.paused);
  els.bgStatusText.textContent = config.paused ? 'Paused' : 'DeskWell · Tray';
  els.pauseSvg.classList.toggle('hidden', config.paused);
  els.playSvg.classList.toggle('hidden', !config.paused);
  els.pinToggleBtn.classList.toggle('active', Boolean(pinned));

  els.summaryWater.textContent = `${stats.waterCount}/${config.dailyWaterGoal}`;
  els.summaryEye.textContent = String(stats.eyeBreaks);
  els.summaryStand.textContent = String(stats.standsCompleted || 0);
  els.summaryStretch.textContent = String(stats.stretchesCompleted);
  els.summaryWalk.textContent = String(stats.walksCompleted || 0);

  const waterGoalPct = Math.min(100, Math.round((stats.waterCount / Math.max(1, config.dailyWaterGoal)) * 100));
  els.waterProgressFill.style.width = `${waterGoalPct}%`;

  if (activeReminder) {
    els.activeReminderBanner.classList.remove('hidden');
    els.bannerBadge.textContent =
      activeReminder.type === 'water'
        ? 'Water'
        : activeReminder.type === 'eye'
          ? 'Eyes'
          : activeReminder.type === 'stand'
            ? 'Stand Desk'
            : activeReminder.type === 'walk'
              ? '1h Walk'
              : 'Stretch';
    els.bannerTitle.textContent = activeReminder.title;
    els.bannerMessage.textContent = activeReminder.message;
  } else {
    els.activeReminderBanner.classList.add('hidden');
  }

  updateLiveCountdowns();
}

function updateLiveCountdowns() {
  if (!appState) return;
  const nowServer = Date.now() + serverOffsetMs;
  const { timers, config } = appState;

  const getRem = (slot) => {
    if (!slot) return 0;
    if (config.paused || slot.dueAt === null) return slot.remainingMs;
    return Math.max(0, slot.dueAt - nowServer);
  };

  const wRem = getRem(timers.water);
  const eRem = getRem(timers.eye);
  const dRem = getRem(timers.stand);
  const sRem = getRem(timers.stretch);
  const kRem = getRem(timers.walk);

  els.waterCountdown.textContent = formatMs(wRem);
  els.eyeCountdown.textContent = formatMs(eRem);
  els.standCountdown.textContent = formatMs(dRem);
  els.stretchCountdown.textContent = formatMs(sRem);
  els.walkCountdown.textContent = formatMs(kRem);

  const eyePct = Math.min(100, Math.max(0, Math.round((1 - eRem / Math.max(1, timers.eye.intervalMs)) * 100)));
  const standPct = Math.min(100, Math.max(0, Math.round((1 - dRem / Math.max(1, timers.stand?.intervalMs || 1200000)) * 100)));
  const stretchPct = Math.min(100, Math.max(0, Math.round((1 - sRem / Math.max(1, timers.stretch.intervalMs)) * 100)));
  const walkPct = Math.min(100, Math.max(0, Math.round((1 - kRem / Math.max(1, timers.walk?.intervalMs || 3600000)) * 100)));
  els.eyeProgressFill.style.width = `${eyePct}%`;
  els.standProgressFill.style.width = `${standPct}%`;
  els.stretchProgressFill.style.width = `${stretchPct}%`;
  els.walkProgressFill.style.width = `${walkPct}%`;

  const nextMin = Math.max(1, Math.ceil(Math.min(wRem, eRem, dRem, sRem, kRem) / 60_000));
  els.greetingSub.textContent = config.paused
    ? 'Reminders paused · click Play to resume'
    : `Next break in ~${nextMin}m · ${EXERCISES.length} guided exercises`;
}

function openSettingsView() {
  if (!appState) return;
  const c = appState.config;
  els.inputUserName.value = c.userName;
  els.inputCompanyName.value = c.companyName;
  els.inputAccentColor.value = c.accentColor;
  els.accentHexLabel.textContent = c.accentColor;
  syncSwatchSelection(c.accentColor);
  els.inputWaterMin.value = c.waterIntervalMin;
  els.inputEyeMin.value = c.eyeIntervalMin;
  els.inputStandMin.value = c.standIntervalMin || 20;
  els.inputStretchMin.value = c.stretchIntervalMin;
  els.inputWalkMin.value = c.walkIntervalMin || 60;
  els.inputWaterGoal.value = c.dailyWaterGoal;
  els.inputOsNotify.checked = c.osNotificationsEnabled;
  els.inputSound.checked = c.soundEnabled;
  els.inputAutoOpen.checked = c.autoOpenOnBreak;

  els.coachView.classList.add('hidden');
  els.settingsView.classList.remove('hidden');
}

function closeSettingsView() {
  els.settingsView.classList.add('hidden');
  els.coachView.classList.remove('hidden');
}

function syncSwatchSelection(hex) {
  const upper = String(hex).toUpperCase();
  for (const btn of els.colorSwatches.querySelectorAll('.swatch')) {
    btn.classList.toggle('selected', btn.dataset.color.toUpperCase() === upper);
  }
}

function bindEvents() {
  els.tabCoachBtn.addEventListener('click', () => switchMainTab('coach'));
  els.tabLibraryBtn.addEventListener('click', () => switchMainTab('library'));
  els.librarySearchInput.addEventListener('input', renderLibraryList);

  els.pinToggleBtn.addEventListener('click', async () => {
    const pinned = await bridge.togglePin();
    els.pinToggleBtn.classList.toggle('active', Boolean(pinned));
    showToast(pinned ? 'Popover pinned open' : 'Auto-hide restored');
  });

  els.pauseToggleBtn.addEventListener('click', async () => {
    if (!appState) return;
    const next = await bridge.updateSettings({ paused: !appState.config.paused });
    renderState(next);
  });

  els.themeToggleBtn.addEventListener('click', async () => {
    if (!appState) return;
    const nextTheme = appState.config.theme === 'dark' ? 'light' : 'dark';
    const next = await bridge.updateSettings({ theme: nextTheme });
    renderState(next);
  });

  els.settingsBtn.addEventListener('click', openSettingsView);
  els.minimizeBtn.addEventListener('click', () => bridge.hideWindow());
  els.backToCoachBtn.addEventListener('click', closeSettingsView);
  els.cancelSettingsBtn.addEventListener('click', closeSettingsView);

  for (const presetBtn of document.querySelectorAll('.js-preset')) {
    presetBtn.addEventListener('click', () => {
      els.inputWaterMin.value = presetBtn.dataset.water;
      els.inputEyeMin.value = presetBtn.dataset.eye;
      els.inputStandMin.value = presetBtn.dataset.stand;
      els.inputStretchMin.value = presetBtn.dataset.stretch;
      els.inputWalkMin.value = presetBtn.dataset.walk;
    });
  }

  for (const swatch of els.colorSwatches.querySelectorAll('.swatch')) {
    swatch.addEventListener('click', () => {
      const color = swatch.dataset.color;
      els.inputAccentColor.value = color;
      els.accentHexLabel.textContent = color;
      syncSwatchSelection(color);
    });
  }

  els.inputAccentColor.addEventListener('input', () => {
    const color = els.inputAccentColor.value.toUpperCase();
    els.accentHexLabel.textContent = color;
    syncSwatchSelection(color);
  });

  els.settingsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const payload = {
      userName: els.inputUserName.value.trim(),
      companyName: els.inputCompanyName.value.trim(),
      accentColor: els.inputAccentColor.value.toUpperCase(),
      waterIntervalMin: Number(els.inputWaterMin.value),
      eyeIntervalMin: Number(els.inputEyeMin.value),
      standIntervalMin: Number(els.inputStandMin.value),
      stretchIntervalMin: Number(els.inputStretchMin.value),
      walkIntervalMin: Number(els.inputWalkMin.value),
      dailyWaterGoal: Number(els.inputWaterGoal.value),
      osNotificationsEnabled: els.inputOsNotify.checked,
      soundEnabled: els.inputSound.checked,
      autoOpenOnBreak: els.inputAutoOpen.checked,
    };
    const next = await bridge.updateSettings(payload);
    renderState(next);
    closeSettingsView();
    showToast('Settings saved');
  });

  els.testNotifyBtn.addEventListener('click', async () => {
    const res = await bridge.testNotification('walk');
    if (res.reminder?.routineId) selectRoutine(res.reminder.routineId);
    if (res.state) renderState(res.state);
    closeSettingsView();
    if (appState?.config?.soundEnabled) playGentleChime('walk');
    showToast('Walk break triggered');
  });

  els.quitAppBtn.addEventListener('click', async () => {
    await bridge.quitApp();
  });

  els.animPlayPauseBtn.addEventListener('click', () => {
    const next = !animator.playing;
    animator.setPlaying(next);
    els.animPlayPauseBtn.textContent = next ? 'Pause' : 'Play';
  });

  els.animSpeedBtn.addEventListener('click', () => {
    const speed = animator.cycleSpeed();
    els.animSpeedBtn.textContent = `${speed}×`;
  });

  els.camModeBtn.addEventListener('click', () => {
    const mode = animator.cycleCameraMode();
    const labels = { auto: 'Auto', face: 'Close', upper: 'Upper', full: 'Full' };
    els.camModeBtn.textContent = labels[mode] || 'Auto';
  });

  els.nextRoutineBtn.addEventListener('click', () => {
    const idx = EXERCISES.findIndex((e) => e.id === activeRoutine.id);
    const nextEx = EXERCISES[(idx + 1) % EXERCISES.length];
    selectRoutine(nextEx.id);
  });

  els.completeCurrentBtn.addEventListener('click', async () => {
    const next = await bridge.completeAction(activeRoutine.type);
    renderState(next);
    showToast('Logged & timer reset');
  });

  els.bannerDoneBtn.addEventListener('click', async () => {
    if (!appState?.activeReminder) return;
    const next = await bridge.completeAction(appState.activeReminder.type);
    renderState(next);
    showToast('Completed');
  });

  els.bannerSnoozeBtn.addEventListener('click', async () => {
    if (!appState?.activeReminder) return;
    const next = await bridge.snoozeAction(appState.activeReminder.type, 5);
    renderState(next);
    showToast('Snoozed 5m');
  });

  for (const btn of document.querySelectorAll('.js-practice')) {
    btn.addEventListener('click', async () => {
      const type = btn.dataset.type;
      const routine = btn.dataset.routine;
      const res = await bridge.triggerNow(type, routine);
      if (res.reminder?.routineId) selectRoutine(res.reminder.routineId);
      if (res.state) renderState(res.state);
    });
  }

  for (const btn of document.querySelectorAll('.js-done')) {
    btn.addEventListener('click', async () => {
      const type = btn.dataset.type;
      const next = await bridge.completeAction(type);
      renderState(next);
      showToast('Logged');
    });
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!els.settingsView.classList.contains('hidden')) {
        closeSettingsView();
      } else {
        bridge.hideWindow();
      }
    }
  });
}

async function init() {
  els.exerciseCountBadge.textContent = String(EXERCISES.length);
  renderRoutinePills();
  renderCategoryChips();
  selectRoutine('posture-reset');
  animator.start();

  bindEvents();

  bridge.onState((state) => renderState(state));
  bridge.onReminder((reminder) => {
    if (reminder.routineId) selectRoutine(reminder.routineId);
    if (appState?.config?.soundEnabled) playGentleChime(reminder.type);
  });
  bridge.onSelectRoutine((routineId) => selectRoutine(routineId));
  bridge.onPinChanged((pinned) => {
    els.pinToggleBtn.classList.toggle('active', Boolean(pinned));
  });

  const state = await bridge.getState();
  renderState(state);
  if (state.activeReminder?.routineId) {
    selectRoutine(state.activeReminder.routineId);
  }

  setInterval(updateLiveCountdowns, 1000);
}

init().catch((err) => {
  console.error(err);
});
