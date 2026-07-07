// Weapons, warning systems (danger glow + heartbeat, low-health siren),
// and all audio — both file-based and synthesized.

// ------------------------------------------------------------------
// Web Audio context — single shared instance for all synthesis
// ------------------------------------------------------------------

let _ac = null;
function ac() {
  if (!_ac) {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx) _ac = new Ctx();
  }
  if (_ac && _ac.state === 'suspended') _ac.resume();
  return _ac;
}

// ------------------------------------------------------------------
// Weapons
// ------------------------------------------------------------------

function fireQuickShot() {
  if (STATE.quickShotCooldownRemaining > 0) return;
  STATE.quickShotCooldownRemaining = CONFIG.QUICK_SHOT_COOLDOWN_SEC;
  const { centerX, centerY, beam } = STATE;
  STATE.projectiles.push({
    kind: 'quick',
    x: centerX, y: centerY, prevX: centerX, prevY: centerY,
    vx: Math.cos(beam.angle) * CONFIG.QUICK_SHOT_SPEED_PX_PER_SEC,
    vy: Math.sin(beam.angle) * CONFIG.QUICK_SHOT_SPEED_PX_PER_SEC,
    damage: CONFIG.QUICK_SHOT_DAMAGE,
    radius: CONFIG.QUICK_SHOT_RADIUS, splashRadius: 0, traveled: 0,
  });
  playSfxShoot();
}

function fireCannon(chargeSeconds) {
  const span = CONFIG.CANNON_MAX_CHARGE_SEC - CONFIG.CANNON_MIN_CHARGE_SEC;
  const t = span > 0 ? (chargeSeconds - CONFIG.CANNON_MIN_CHARGE_SEC) / span : 1;
  const damage = CONFIG.CANNON_MIN_DAMAGE + (CONFIG.CANNON_MAX_DAMAGE - CONFIG.CANNON_MIN_DAMAGE) * t;
  const { centerX, centerY, beam } = STATE;
  STATE.projectiles.push({
    kind: 'cannon',
    x: centerX, y: centerY, prevX: centerX, prevY: centerY,
    vx: Math.cos(beam.angle) * CONFIG.CANNON_SPEED_PX_PER_SEC,
    vy: Math.sin(beam.angle) * CONFIG.CANNON_SPEED_PX_PER_SEC,
    damage, radius: CONFIG.CANNON_RADIUS,
    splashRadius: CONFIG.CANNON_SPLASH_RADIUS_PX, traveled: 0,
  });
  playSfxCannon();
}

function onAttackInputDown() {
  STATE.cannon.charging = true;
  STATE.cannon.chargeTime = 0;
}

function onAttackInputUp() {
  if (!STATE.cannon.charging) return;
  STATE.cannon.charging = false;
  if (STATE.cannon.chargeTime < CONFIG.CANNON_MIN_CHARGE_SEC) {
    fireQuickShot();
  } else {
    fireCannon(STATE.cannon.chargeTime);
  }
  STATE.cannon.chargeTime = 0;
}

function ptSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2-x1, dy = y2-y1, l2 = dx*dx+dy*dy;
  if (l2 === 0) return Math.hypot(px-x1, py-y1);
  const t = Math.max(0, Math.min(1, ((px-x1)*dx+(py-y1)*dy)/l2));
  return Math.hypot(px-(x1+t*dx), py-(y1+t*dy));
}

function applyDamage(z, dmg) {
  z.health -= dmg;
  if (z.health <= 0) { z.health = 0; z.dead = true; }
}

function updateAttacks(dt) {
  if (STATE.quickShotCooldownRemaining > 0)
    STATE.quickShotCooldownRemaining = Math.max(0, STATE.quickShotCooldownRemaining - dt);
  if (STATE.cannon.charging)
    STATE.cannon.chargeTime = Math.min(CONFIG.CANNON_MAX_CHARGE_SEC, STATE.cannon.chargeTime + dt);

  for (const p of STATE.projectiles) {
    p.prevX = p.x; p.prevY = p.y;
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.traveled += Math.hypot(p.vx*dt, p.vy*dt);
  }
  STATE.projectiles = STATE.projectiles.filter(p => p.traveled <= STATE.arenaRadius + 40);

  for (const p of STATE.projectiles) {
    if (p.hit) continue;
    for (const z of STATE.zombies) {
      if (z.dead || z.revealAmount < 0.6) continue;
      const zp = zombiePos(z);
      if (ptSegDist(zp.x, zp.y, p.prevX, p.prevY, p.x, p.y) <= p.radius + z.size * 0.6) {
        applyDamage(z, p.damage);
        p.hit = true;
        if (p.splashRadius > 0) {
          for (const o of STATE.zombies) {
            if (o===z||o.dead||o.revealAmount<0.6) continue;
            const op = zombiePos(o);
            if (Math.hypot(op.x-p.x, op.y-p.y) <= p.splashRadius)
              applyDamage(o, p.damage * 0.5);
          }
        }
        break;
      }
    }
  }
  STATE.projectiles = STATE.projectiles.filter(p => !p.hit);
  const before = STATE.zombies.length;
  STATE.zombies = STATE.zombies.filter(z => !z.dead);
  STATE.totalKilled += before - STATE.zombies.length;
}

function drawProjectiles(ctx) {
  for (const p of STATE.projectiles) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(Math.atan2(p.vy, p.vx));
    if (p.kind === 'quick') {
      const len = p.radius * 8;
      const g = ctx.createLinearGradient(-len, 0, p.radius*2, 0);
      g.addColorStop(0, 'rgba(255,248,231,0)');
      g.addColorStop(0.7, 'rgba(255,248,231,0.6)');
      g.addColorStop(1, 'rgba(255,248,231,0.98)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.ellipse(-len/2+p.radius, 0, len/2, p.radius*0.8, 0, 0, Math.PI*2);
      ctx.fill();
      const tg = ctx.createRadialGradient(p.radius, 0, 0, p.radius, 0, p.radius*5);
      tg.addColorStop(0, 'rgba(255,255,240,1)');
      tg.addColorStop(1, 'rgba(255,248,231,0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(p.radius, 0, p.radius*5, 0, Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(p.radius*0.8, 0, p.radius, 0, Math.PI*2);
      ctx.fill();
    } else {
      const tail = p.radius*6;
      const tg = ctx.createLinearGradient(-tail, 0, 0, 0);
      tg.addColorStop(0, 'rgba(255,80,10,0)');
      tg.addColorStop(1, 'rgba(255,160,60,0.6)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.ellipse(-tail/2, 0, tail/2, p.radius*1.8, 0, 0, Math.PI*2);
      ctx.fill();
      const gw = ctx.createRadialGradient(0,0,0,0,0,p.radius*4.5);
      gw.addColorStop(0,'rgba(255,230,160,0.8)');
      gw.addColorStop(0.4,'rgba(255,160,60,0.35)');
      gw.addColorStop(1,'rgba(255,80,10,0)');
      ctx.fillStyle = gw;
      ctx.beginPath();
      ctx.arc(0,0,p.radius*4.5,0,Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#ffe090';
      ctx.beginPath();
      ctx.arc(0,0,p.radius,0,Math.PI*2);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-p.radius*0.2,-p.radius*0.2,p.radius*0.38,0,Math.PI*2);
      ctx.fill();
    }
    ctx.restore();
  }
}

// ------------------------------------------------------------------
// Synthesized SFX
// ------------------------------------------------------------------

function playSfxShoot() {
  const a = ac(); if (!a) return;
  const now = a.currentTime;
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(900, now);
  osc.frequency.exponentialRampToValueAtTime(400, now+0.08);
  g.gain.setValueAtTime(0.18, now);
  g.gain.exponentialRampToValueAtTime(0.001, now+0.12);
  osc.connect(g); g.connect(a.destination);
  osc.start(now); osc.stop(now+0.12);
}

function playSfxCannon() {
  const a = ac(); if (!a) return;
  const now = a.currentTime;
  // Low boom with overtone crunch
  [{ f:80, t:'sine', v:0.55, d:0.5 },
   { f:160,'t':'triangle', v:0.18, d:0.3 }].forEach(({ f, t, v, d }) => {
    const osc = a.createOscillator(), g = a.createGain();
    osc.type = t;
    osc.frequency.setValueAtTime(f, now);
    osc.frequency.exponentialRampToValueAtTime(f*0.4, now+d);
    g.gain.setValueAtTime(v, now);
    g.gain.exponentialRampToValueAtTime(0.001, now+d);
    osc.connect(g); g.connect(a.destination);
    osc.start(now); osc.stop(now+d);
  });
}

function playDeathKick() {
  const a = ac(); if (!a) return;
  const now = a.currentTime;
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(120, now);
  osc.frequency.exponentialRampToValueAtTime(28, now+0.4);
  g.gain.setValueAtTime(0.85, now);
  g.gain.exponentialRampToValueAtTime(0.001, now+0.55);
  osc.connect(g); g.connect(a.destination);
  osc.start(now); osc.stop(now+0.55);
}

function playSfxWin() {
  const a = ac(); if (!a) return;
  const now = a.currentTime;
  // Rising arpeggio chord
  [0, 0.12, 0.24, 0.4].forEach((offset, i) => {
    const freqs = [440, 554, 659, 880];
    const osc = a.createOscillator(), g = a.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(freqs[i], now+offset);
    g.gain.setValueAtTime(0.0001, now+offset);
    g.gain.linearRampToValueAtTime(0.22, now+offset+0.04);
    g.gain.exponentialRampToValueAtTime(0.001, now+offset+0.6);
    osc.connect(g); g.connect(a.destination);
    osc.start(now+offset); osc.stop(now+offset+0.7);
  });
}

// UI click boing for home page
function playSfxBoing() {
  const a = ac(); if (!a) return;
  const now = a.currentTime;
  const osc = a.createOscillator(), g = a.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(320, now);
  osc.frequency.exponentialRampToValueAtTime(520, now+0.06);
  osc.frequency.exponentialRampToValueAtTime(440, now+0.14);
  g.gain.setValueAtTime(0.12, now);
  g.gain.exponentialRampToValueAtTime(0.001, now+0.22);
  osc.connect(g); g.connect(a.destination);
  osc.start(now); osc.stop(now+0.22);
}

// ------------------------------------------------------------------
// File-based audio (siren + heartbeat)
// Both are loaded as <audio> elements. The key fix for the "can't
// hear it" problem: we no longer try to play-then-pause to "unlock"
// because that races with the autoplay policy in unpredictable ways.
// Instead, we just store that the user has gestured and call play()
// directly the next time we need sound. The AudioContext creation
// itself counts as enough of an unlock signal for most browsers when
// it happens inside a user gesture handler.
// ------------------------------------------------------------------

const sirenAudio     = new Audio(CONFIG.SIREN_AUDIO_SRC);
sirenAudio.loop      = true;
sirenAudio.volume    = CONFIG.SIREN_VOLUME;

const heartbeatAudio    = new Audio(CONFIG.DANGER_HEARTBEAT_AUDIO_SRC);
heartbeatAudio.loop     = true;
heartbeatAudio.volume   = CONFIG.DANGER_HEARTBEAT_VOLUME;

let _userGestured = false;

function unlockAudio() {
  // Just mark that we have a gesture. ac() already resumes the
  // AudioContext. The audio elements will play on demand from here.
  _userGestured = true;
  ac();
}

// ------------------------------------------------------------------
// Low-health siren
// ------------------------------------------------------------------

function updateSiren() {
  const low = STATE.lighthouseHealth > 0 &&
    STATE.lighthouseHealth < CONFIG.LIGHTHOUSE_LOW_HEALTH_THRESHOLD;

  if (low && !STATE.sirenActive) {
    STATE.sirenActive = true;
    if (_userGestured) sirenAudio.play().catch(() => {});
  } else if (!low && STATE.sirenActive) {
    STATE.sirenActive = false;
    sirenAudio.pause();
  }
}

function stopSiren() {
  sirenAudio.pause();
  sirenAudio.currentTime = 0;
  STATE.sirenActive = false;
}

// ------------------------------------------------------------------
// Danger system — zombie proximity → heartbeat + screen-edge glow
//
// BUG FIX: the previous version used a fixed 25m range which almost
// exactly equalled the arena radius in pixels, meaning zombies were
// outside the range their entire walk toward the lighthouse.
// Now we use a ratio of the arena radius instead, so the range
// covers ~75% of the arena regardless of window size.
// ------------------------------------------------------------------

function calculateThreat() {
  const rangePx = STATE.arenaRadius * CONFIG.DANGER_RANGE_RATIO;
  let count = 0, sumY = 0;
  for (const z of STATE.zombies) {
    // Exclude zombies at/past the lighthouse (distance 0) — they're
    // already breaching, not approaching threats.
    if (z.distance <= 0 || z.distance >= rangePx) continue;
    count++;
    // y = how far into the danger ring the zombie has penetrated
    // (0 at the edge, rangePx at the lighthouse)
    sumY += (rangePx - z.distance) / CONFIG.PIXELS_PER_METER;
  }
  return count === 0 ? 0 : count + Math.sqrt(sumY);
}

function updateDangerSystem(dt) {
  const threat = calculateThreat();
  const active = threat > 0 && !STATE.gameOver && !STATE.gameWon && !STATE.paused;

  if (active && !STATE.dangerWasActive) {
    STATE.dangerPulsePhase = 0;
    if (_userGestured) heartbeatAudio.play().catch(() => {});
  } else if (!active && STATE.dangerWasActive) {
    heartbeatAudio.pause();
  }
  STATE.dangerWasActive = active;

  if (!active) { STATE.currentDangerBpm = 0; return; }

  const ratio = Math.min(1, threat / CONFIG.DANGER_THREAT_AT_MAX_BPM);
  const bpm   = CONFIG.DANGER_MIN_BPM + (CONFIG.DANGER_MAX_BPM - CONFIG.DANGER_MIN_BPM) * ratio;
  STATE.currentDangerBpm = bpm;
  heartbeatAudio.playbackRate = Math.max(0.5, Math.min(4, bpm / CONFIG.DANGER_HEARTBEAT_NATURAL_BPM));

  STATE.dangerPulsePhase = (STATE.dangerPulsePhase + dt / (60/bpm)) % 1;
}

function stopDangerSystem() {
  heartbeatAudio.pause();
  STATE.dangerWasActive = false;
  STATE.currentDangerBpm = 0;
}
