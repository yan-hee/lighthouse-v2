// Canvas setup, rendering orchestration, HUD, and the screen-edge
// danger glow.

let canvas, ctx;
let particlePool = [];

function resizeCanvas() {
  canvas.width  = window.innerWidth;
  canvas.height = window.innerHeight;
  STATE.width   = canvas.width;
  STATE.height  = canvas.height;
  STATE.centerX = STATE.width  / 2;
  STATE.centerY = STATE.height / 2;
  STATE.arenaRadius = Math.min(STATE.width, STATE.height) * 0.44;
}

function setupCanvas() {
  canvas = document.getElementById("gameCanvas");
  ctx = canvas.getContext("2d");
  resizeCanvas();
  STATE.mouse.x = STATE.centerX + STATE.arenaRadius;
  STATE.mouse.y = STATE.centerY;
}

// ---------------------------------------------------------------------
// Ambient particles — tiny drifting specks in the dark that give the
// arena a sense of life without being distracting.
// ---------------------------------------------------------------------

function initParticles() {
  particlePool = [];
  for (let i = 0; i < 55; i++) {
    resetParticle({ x: 0, y: 0, life: 0, maxLife: 0, vx: 0, vy: 0, r: 0 }, true);
  }
}

function resetParticle(p, randomInit) {
  const angle = Math.random() * Math.PI * 2;
  const dist  = Math.random() * STATE.arenaRadius * 0.92;
  p.x    = STATE.centerX + Math.cos(angle) * dist;
  p.y    = STATE.centerY + Math.sin(angle) * dist;
  p.vx   = (Math.random() - 0.5) * 0.25;
  p.vy   = (Math.random() - 0.5) * 0.25;
  p.r    = 0.6 + Math.random() * 1.0;
  p.maxLife = 4 + Math.random() * 6;
  p.life = randomInit ? Math.random() * p.maxLife : 0;
  particlePool.push(p);
  return p;
}

function updateAndDrawParticles(dt) {
  if (particlePool.length === 0) initParticles();

  for (let i = particlePool.length - 1; i >= 0; i--) {
    const p = particlePool[i];
    p.life += dt;
    if (p.life >= p.maxLife) {
      particlePool.splice(i, 1);
      resetParticle({}, false);
      continue;
    }
    p.x += p.vx;
    p.y += p.vy;

    const lifeFrac = p.life / p.maxLife;
    // Fade in for first 20%, fade out for last 20%.
    const alpha = lifeFrac < 0.2
      ? lifeFrac / 0.2 * 0.25
      : lifeFrac > 0.8
        ? (1 - lifeFrac) / 0.2 * 0.25
        : 0.25;

    ctx.fillStyle = `rgba(94,210,190,${alpha})`;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

// ---------------------------------------------------------------------
// Background and arena
// ---------------------------------------------------------------------

function clearScreen() {
  ctx.fillStyle = "#080810";
  ctx.fillRect(0, 0, STATE.width, STATE.height);
}

function drawArenaFloor() {
  const { centerX, centerY, arenaRadius } = STATE;

  // Faint gradient floor so the arena boundary is readable.
  const floorGrad = ctx.createRadialGradient(centerX, centerY, 0, centerX, centerY, arenaRadius);
  floorGrad.addColorStop(0, "rgba(255,248,231,0.025)");
  floorGrad.addColorStop(0.75, "rgba(255,248,231,0.008)");
  floorGrad.addColorStop(1, "rgba(255,248,231,0)");
  ctx.fillStyle = floorGrad;
  ctx.beginPath();
  ctx.arc(centerX, centerY, arenaRadius, 0, Math.PI * 2);
  ctx.fill();

  // Arena boundary ring.
  ctx.strokeStyle = "rgba(255,255,255,0.07)";
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.arc(centerX, centerY, arenaRadius, 0, Math.PI * 2);
  ctx.stroke();
}

// Screen-edge glow driven by the zombie-proximity threat score. Pulses
// in time with the heartbeat by reading STATE.dangerPulsePhase.
function drawDangerGlow() {
  if (!STATE.dangerWasActive) return;

  const phase = STATE.dangerPulsePhase;
  // Sharp at beat onset, eases off — like a heartbeat.
  const intensity = Math.pow(1 - phase, 1.6);
  const { width, height } = STATE;
  const color = CONFIG.DANGER_GLOW_COLOR;

  const grad = ctx.createRadialGradient(
    width / 2, height / 2, Math.min(width, height) * 0.2,
    width / 2, height / 2, Math.max(width, height) * 0.75,
  );
  grad.addColorStop(0, `rgba(${color},0)`);
  grad.addColorStop(0.65, `rgba(${color},0)`);
  grad.addColorStop(1, `rgba(${color},${0.45 * intensity})`);

  ctx.save();
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
}

// ---------------------------------------------------------------------
// Cannon charge ring
// ---------------------------------------------------------------------

function drawCannonCharge() {
  if (!STATE.cannon.charging) return;
  const ratio = Math.min(1, STATE.cannon.chargeTime / CONFIG.CANNON_MAX_CHARGE_SEC);
  const canFire = STATE.cannon.chargeTime >= CONFIG.CANNON_MIN_CHARGE_SEC;

  ctx.save();
  ctx.translate(STATE.centerX, STATE.centerY);

  // Background track.
  ctx.strokeStyle = "rgba(255,255,255,0.06)";
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(0, 0, 36, 0, Math.PI * 2);
  ctx.stroke();

  // Filled arc — shifts from warm white to hot orange once fireable.
  const color = canFire
    ? `rgba(255,${Math.round(180 - ratio * 80)},60,${0.5 + 0.5 * ratio})`
    : `rgba(255,248,231,0.45)`;
  ctx.strokeStyle = color;
  ctx.lineWidth = 3;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.arc(0, 0, 36, -Math.PI / 2, -Math.PI / 2 + ratio * Math.PI * 2);
  ctx.stroke();
  ctx.lineCap = "butt";

  ctx.restore();
}

// ---------------------------------------------------------------------
// Wave announcement banner (Campaign only)
// ---------------------------------------------------------------------

let waveAnnouncementTimer = 0;
let waveAnnouncementText = "";

function showWaveAnnouncement(text) {
  waveAnnouncementText = text;
  waveAnnouncementTimer = 2.5;
}

function drawWaveAnnouncement(dt) {
  if (waveAnnouncementTimer <= 0) return;
  waveAnnouncementTimer -= dt;
  const alpha = Math.min(1, waveAnnouncementTimer / 0.5) * Math.min(1, (2.5 - waveAnnouncementTimer + 0.5) / 0.5);

  ctx.save();
  ctx.globalAlpha = Math.max(0, alpha);
  ctx.font = "bold 28px -apple-system, BlinkMacSystemFont, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillStyle = "#fff8e7";
  ctx.shadowColor = "rgba(255,248,231,0.6)";
  ctx.shadowBlur = 20;
  ctx.fillText(waveAnnouncementText, STATE.centerX, STATE.height * 0.28);
  ctx.restore();
}

// ---------------------------------------------------------------------
// HUD
// ---------------------------------------------------------------------

function updateHud() {
  document.getElementById("healthDisplay").textContent =
    `${Math.round(STATE.lighthouseHealth)} / ${CONFIG.LIGHTHOUSE_MAX_HEALTH}`;
  document.getElementById("killDisplay").textContent =
    `${STATE.totalKilled} / ${STATE.totalSpawned}`;
  document.getElementById("breachDisplay").textContent = `${STATE.totalBreaches}`;

  // Low-health glow on the health panel.
  const hp = document.getElementById("healthPanel");
  if (STATE.lighthouseHealth < CONFIG.LIGHTHOUSE_LOW_HEALTH_THRESHOLD) {
    hp.classList.add("lowHealth");
  } else {
    hp.classList.remove("lowHealth");
  }

  // Mode-specific HUD element.
  const modeEl = document.getElementById("modeInfo");
  if (modeEl) {
    if (STATE.mode === "campaign") {
      const restText = STATE.betweenWaves ? ` (rest ${Math.ceil(STATE.waveRestTimer)}s)` : "";
      modeEl.textContent = `Wave ${STATE.currentWave} / ${STATE.totalWaves}${restText}`;
    } else if (STATE.mode === "timer") {
      const sec = Math.ceil(STATE.timeRemainingSec);
      const m = Math.floor(sec / 60);
      const s = sec % 60;
      modeEl.textContent = `${m}:${s.toString().padStart(2, "0")} left`;
      modeEl.classList.toggle("urgentTimer", sec <= 30);
    } else {
      const m = Math.floor(STATE.survivalTimeSec / 60);
      const s = Math.floor(STATE.survivalTimeSec % 60);
      modeEl.textContent = `${m}:${s.toString().padStart(2, "0")}`;
    }
  }
}

// ---------------------------------------------------------------------
// Full render frame
// ---------------------------------------------------------------------

function renderFrame(dt) {
  clearScreen();
  drawArenaFloor();
  updateAndDrawParticles(dt);
  drawDangerGlow();
  drawBeam(ctx);
  drawZombies(ctx);
  drawProjectiles(ctx);
  drawLighthouse(ctx);
  drawCannonCharge();
  drawWaveAnnouncement(dt || 0);
  updateHud();
}
