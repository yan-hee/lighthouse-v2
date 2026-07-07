// Wires everything together: reads URL params, starts the game loop,
// handles pause, win, lose, restart, and going back home.

let deathScreenEl, winScreenEl, pauseOverlayEl;
let lastTime = 0;
let prevWave = 0;

function readUrlParams() {
  const params = new URLSearchParams(window.location.search);
  STATE.mode           = params.get('mode') || 'endless';
  STATE.difficultyIndex = parseInt(params.get('diff') || '1', 10);

  if (STATE.mode === 'timer') {
    const d = CONFIG.TIMER_DIFFICULTIES[STATE.difficultyIndex];
    STATE.timeRemainingSec = d ? d.seconds : 120;
  }
  if (STATE.mode === 'campaign') {
    const d = CONFIG.CAMPAIGN_DIFFICULTIES[STATE.difficultyIndex];
    STATE.totalWaves = d ? d.waves : 5;
  }
}

// ------------------------------------------------------------------
// Pause
// ------------------------------------------------------------------

function togglePause() {
  if (STATE.gameOver || STATE.gameWon) return;
  STATE.paused = !STATE.paused;
  pauseOverlayEl.classList.toggle('visible', STATE.paused);
  if (STATE.paused) {
    heartbeatAudio.pause();
    sirenAudio.pause();
  } else {
    if (STATE.dangerWasActive) heartbeatAudio.play().catch(()=>{});
    if (STATE.sirenActive)     sirenAudio.play().catch(()=>{});
    lastTime = performance.now(); // avoid a dt spike after unpausing
  }
}

// ------------------------------------------------------------------
// Win / Lose
// ------------------------------------------------------------------

function triggerGameOver() {
  STATE.gameOver = true;
  stopSiren();
  stopDangerSystem();
  playDeathKick();

  const el = document.getElementById('deathSummary');
  if (el) {
    const m = Math.floor(STATE.survivalTimeSec / 60);
    const s = Math.floor(STATE.survivalTimeSec % 60);
    el.textContent = `${m}m ${s}s · ${STATE.totalKilled} kills · ${STATE.totalBreaches} breaches`;
  }
  deathScreenEl.classList.add('visible');
}

function triggerWin() {
  STATE.gameWon = true;
  stopSiren();
  stopDangerSystem();
  playSfxWin();

  const el = document.getElementById('winSummary');
  if (el) {
    if (STATE.mode === 'endless') {
      const m = Math.floor(STATE.survivalTimeSec / 60);
      const s = Math.floor(STATE.survivalTimeSec % 60);
      el.textContent = `Survived ${m}m ${s}s — ${STATE.totalKilled} kills`;
    } else if (STATE.mode === 'campaign') {
      el.textContent = `All ${STATE.totalWaves} waves cleared — ${STATE.totalKilled} kills`;
    } else {
      const d = CONFIG.TIMER_DIFFICULTIES[STATE.difficultyIndex];
      el.textContent = `Survived ${d ? d.label : ''} — ${STATE.totalKilled} kills`;
    }
  }
  winScreenEl.classList.add('visible');
}

// ------------------------------------------------------------------
// Navigation
// ------------------------------------------------------------------

function goHome() { window.location.href = 'index.html'; }

function restartGame() {
  resetState();
  stopSiren();
  stopDangerSystem();
  deathScreenEl.classList.remove('visible');
  winScreenEl.classList.remove('visible');
  pauseOverlayEl.classList.remove('visible');
  prevWave = 0;
  lastTime = performance.now();
  updateHud();
}

// ------------------------------------------------------------------
// Per-frame mode logic
// ------------------------------------------------------------------

function updateModeLogic(dt) {
  STATE.survivalTimeSec += dt;

  if (STATE.mode === 'timer') {
    STATE.timeRemainingSec = Math.max(0, STATE.timeRemainingSec - dt);
    if (STATE.timeRemainingSec <= 0 && !STATE.gameOver && !STATE.gameWon)
      triggerWin();
  }

  // Campaign wave announcements
  if (STATE.mode === 'campaign') {
    if (STATE.currentWave !== prevWave) {
      if (STATE.currentWave > 0 && !STATE.betweenWaves)
        showWaveAnnouncement(`Wave ${STATE.currentWave}`);
      if (STATE.betweenWaves)
        showWaveAnnouncement('Wave cleared!');
      prevWave = STATE.currentWave;
    }
  }
}

// ------------------------------------------------------------------
// Main loop
// ------------------------------------------------------------------

function frame(now) {
  let dt = (now - lastTime) / 1000;
  lastTime = now;
  if (dt > 0.05) dt = 0.05;

  if (!STATE.gameOver && !STATE.gameWon && !STATE.paused) {
    STATE.gameElapsedSec += dt;
    updateBeam(dt);
    updateSpawning(dt);
    updateZombies(dt);
    updateAttacks(dt);
    updateSiren();
    updateDangerSystem(dt);
    updateModeLogic(dt);
  }

  renderFrame(dt);
  requestAnimationFrame(frame);
}

// ------------------------------------------------------------------
// Startup
// ------------------------------------------------------------------

function startGame() {
  readUrlParams();
  setupCanvas();
  setupInput();
  initParticles();

  deathScreenEl   = document.getElementById('deathScreen');
  winScreenEl     = document.getElementById('winScreen');
  pauseOverlayEl  = document.getElementById('pauseOverlay');

  document.getElementById('btnRestart').addEventListener('click', restartGame);
  document.getElementById('btnHomeFromDeath').addEventListener('click', goHome);
  document.getElementById('btnHomeFromWin').addEventListener('click', goHome);
  document.getElementById('btnRestartFromWin').addEventListener('click', restartGame);
  document.getElementById('btnResume').addEventListener('click', togglePause);
  document.getElementById('btnPauseHomeBtn').addEventListener('click', goHome);
  document.getElementById('btnPause').addEventListener('click', togglePause);

  // P key also toggles pause
  window.addEventListener('keydown', e => {
    if (e.code === 'KeyP' || e.code === 'Escape') togglePause();
  });

  // Mode label in HUD
  const modeLabel = document.getElementById('modeLabelDisplay');
  if (modeLabel) {
    const base = { endless:'Endless', campaign:'Campaign', timer:'Timer' };
    const sub  = {
      campaign: (CONFIG.CAMPAIGN_DIFFICULTIES[STATE.difficultyIndex]||{}).label,
      timer:    (CONFIG.TIMER_DIFFICULTIES[STATE.difficultyIndex]||{}).label,
    };
    modeLabel.textContent = base[STATE.mode] + (sub[STATE.mode] ? ` · ${sub[STATE.mode]}` : '');
  }

  // modeInfo label
  const infoLabel = document.getElementById('modeInfoLabel');
  if (infoLabel) {
    const labels = { endless:'Survived', campaign:'Wave', timer:'Time Left' };
    infoLabel.textContent = labels[STATE.mode] || 'Survived';
  }

  lastTime = performance.now();
  requestAnimationFrame(frame);
}

startGame();
