// Beam, zombies (including wave/campaign logic), and lighthouse — their
// update logic and rendering all live together here.

// ---------------------------------------------------------------------
// Beam
// ---------------------------------------------------------------------

function updateBeam(dt) {
  const { beam, mouse, keys, centerX, centerY, cannon, controlMode } = STATE;

  if (controlMode === "mouse") {
    beam.angle = Math.atan2(mouse.y - centerY, mouse.x - centerX);
  } else {
    const speedMultiplier = cannon.charging
      ? CONFIG.BEAM_DEFAULT_SPEED_MULT * 0.5
      : CONFIG.BEAM_DEFAULT_SPEED_MULT;
    const speedRad = speedMultiplier * CONFIG.BEAM_MAX_SPEED_DEG_PER_SEC * Math.PI / 180;
    if (keys.left)  beam.angle -= speedRad * dt;
    if (keys.right) beam.angle += speedRad * dt;
  }
}

function isAngleInBeam(targetAngle) {
  const halfWidth = CONFIG.BEAM_WIDTH_DEG * Math.PI / 360;
  let diff = targetAngle - STATE.beam.angle;
  diff = Math.atan2(Math.sin(diff), Math.cos(diff));
  return Math.abs(diff) <= halfWidth;
}

function drawBeam(ctx) {
  const { centerX, centerY, arenaRadius, beam } = STATE;
  const halfWidth = CONFIG.BEAM_WIDTH_DEG * Math.PI / 360;

  ctx.save();

  // Single smooth cone — bright at the source, fades to almost nothing
  // at the edge. One gradient, no hard inner/outer boundary.
  const grad = ctx.createRadialGradient(
    centerX, centerY, 0,
    centerX, centerY, arenaRadius
  );
  grad.addColorStop(0,    'rgba(255,252,220,0.55)');
  grad.addColorStop(0.08, 'rgba(255,248,210,0.38)');
  grad.addColorStop(0.35, 'rgba(255,245,200,0.18)');
  grad.addColorStop(0.7,  'rgba(255,242,190,0.07)');
  grad.addColorStop(1,    'rgba(255,240,180,0.01)');

  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(centerX, centerY);
  ctx.arc(centerX, centerY, arenaRadius, beam.angle - halfWidth, beam.angle + halfWidth);
  ctx.closePath();
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------
// Zombie stats — applies the difficulty multiplier on top of base stats.
// ---------------------------------------------------------------------

function getZombieStats(type) {
  const base = CONFIG.ZOMBIE_TYPES[type];
  const mult = CONFIG.DIFFICULTY_MULTIPLIERS[STATE.difficultyIndex] || CONFIG.DIFFICULTY_MULTIPLIERS[1];
  return {
    ...base,
    health: Math.round(base.health * mult.healthMult),
    minSpeedMps: base.minSpeedMps * mult.speedMult,
    maxSpeedMps: base.maxSpeedMps * mult.speedMult,
  };
}

// ---------------------------------------------------------------------
// Zombies
// ---------------------------------------------------------------------

function spawnZombie(type) {
  const stats = getZombieStats(type);
  const spawnAngle = Math.random() * Math.PI * 2;
  const speedMps = stats.minSpeedMps + Math.random() * (stats.maxSpeedMps - stats.minSpeedMps);

  STATE.zombies.push({
    id: STATE.nextZombieId++,
    type,
    angle: spawnAngle,
    distance: STATE.arenaRadius,
    speedPxPerSec: speedMps * CONFIG.PIXELS_PER_METER,
    health: stats.health,
    maxHealth: stats.health,
    revealAmount: 0,
    size: stats.size,
    contactDamage: stats.contactDamage,
  });
  STATE.totalSpawned++;
}

function zombiePos(z) {
  return {
    x: STATE.centerX + Math.cos(z.angle) * z.distance,
    y: STATE.centerY + Math.sin(z.angle) * z.distance,
  };
}

function pickSpawnType() {
  const wantsTank = Math.random() < CONFIG.TANK_SPAWN_CHANCE;
  if (wantsTank && STATE.tankCooldownRemaining <= 0) {
    STATE.tankCooldownRemaining = CONFIG.TANK_MIN_INTERVAL_SEC;
    return "tank";
  }
  return "normal";
}

// Endless / Timer: ramp-based continuous spawning.
function updateSpawningContinuous(dt) {
  STATE.spawnTimer += dt;
  if (STATE.tankCooldownRemaining > 0)
    STATE.tankCooldownRemaining = Math.max(0, STATE.tankCooldownRemaining - dt);

  const rampT = Math.min(1, STATE.gameElapsedSec / CONFIG.SPAWN_RAMP_DURATION_SEC);
  const interval = CONFIG.SPAWN_INTERVAL_START_SEC +
    (CONFIG.SPAWN_INTERVAL_FLOOR_SEC - CONFIG.SPAWN_INTERVAL_START_SEC) * rampT;

  if (STATE.spawnTimer >= interval && STATE.zombies.length < CONFIG.MAX_ZOMBIES_ON_SCREEN) {
    STATE.spawnTimer = 0;
    spawnZombie(pickSpawnType());
  }
}

// Campaign: spawns exactly waveTargetCount zombies per wave, then rests.
function updateSpawningCampaign(dt) {
  if (STATE.tankCooldownRemaining > 0)
    STATE.tankCooldownRemaining = Math.max(0, STATE.tankCooldownRemaining - dt);

  if (STATE.betweenWaves) {
    STATE.waveRestTimer -= dt;
    if (STATE.waveRestTimer <= 0) startNextWave();
    return;
  }

  if (STATE.currentWave === 0) { startNextWave(); return; }

  // Still have zombies to spawn this wave.
  if (STATE.waveSpawnedCount < STATE.waveTargetCount) {
    STATE.waveSpawnTimer += dt;
    if (STATE.waveSpawnTimer >= CONFIG.WAVE_SPAWN_INTERVAL &&
        STATE.zombies.length < CONFIG.MAX_ZOMBIES_ON_SCREEN) {
      STATE.waveSpawnTimer = 0;
      spawnZombie(pickSpawnType());
      STATE.waveSpawnedCount++;
    }
    return;
  }

  // All spawned for this wave — wait for the last zombie to die.
  if (STATE.zombies.length === 0) {
    if (STATE.currentWave >= STATE.totalWaves) {
      triggerWin();
    } else {
      STATE.betweenWaves = true;
      STATE.waveRestTimer = CONFIG.WAVE_REST_SEC;
    }
  }
}

function startNextWave() {
  STATE.currentWave++;
  STATE.betweenWaves = false;
  STATE.waveSpawnedCount = 0;
  STATE.waveTargetCount = CONFIG.WAVE_BASE_COUNT + (STATE.currentWave - 1) * CONFIG.WAVE_COUNT_STEP;
  STATE.waveSpawnTimer = 0;
}

function updateSpawning(dt) {
  if (STATE.mode === "campaign") {
    updateSpawningCampaign(dt);
  } else {
    updateSpawningContinuous(dt);
  }
}

function updateZombies(dt) {
  for (const z of STATE.zombies) {
    z.distance -= z.speedPxPerSec * dt;
    if (z.distance < 0) z.distance = 0;

    const inBeam = isAngleInBeam(z.angle);
    const fadeStep = dt / CONFIG.FADE_DURATION_SEC;
    z.revealAmount = inBeam
      ? Math.min(1, z.revealAmount + fadeStep)
      : Math.max(0, z.revealAmount - fadeStep);

    if (z.distance <= 6 && !z.dead) {
      STATE.lighthouseHealth = Math.max(0, STATE.lighthouseHealth - z.contactDamage);
      z.dead = true;
      z.diedByBreach = true;
    }
  }

  let breachesThisFrame = STATE.zombies.filter(z => z.dead && z.diedByBreach).length;
  const before = STATE.zombies.length;
  STATE.zombies = STATE.zombies.filter(z => !z.dead);
  STATE.totalBreaches += breachesThisFrame;
  STATE.totalKilled += (before - STATE.zombies.length) - breachesThisFrame;

  if (STATE.lighthouseHealth <= 0 && !STATE.gameOver && !STATE.gameWon) {
    triggerGameOver();
  }
}

// ---------------------------------------------------------------------
// Lighthouse rendering
// ---------------------------------------------------------------------

function drawLighthouse(ctx) {
  const { centerX, centerY } = STATE;
  ctx.save();
  ctx.translate(centerX, centerY);

  const r = 22;

  // Multi-layer bloom — brighter at the center, fades outward.
  [r * 5, r * 3.2].forEach((bloomR, i) => {
    const bloom = ctx.createRadialGradient(0, 0, 0, 0, 0, bloomR);
    bloom.addColorStop(0, i === 0 ? "rgba(255,248,231,0.08)" : "rgba(255,248,231,0.22)");
    bloom.addColorStop(1, "rgba(255,248,231,0)");
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(0, 0, bloomR, 0, Math.PI * 2);
    ctx.fill();
  });

  // Cylinder body with diagonal shading gradient.
  const shade = ctx.createLinearGradient(-r, -r, r, r);
  shade.addColorStop(0, "#3a3a44");
  shade.addColorStop(0.45, "#1e1e28");
  shade.addColorStop(1, "#0e0e14");
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.fill();

  // Subtle highlight arc on the top-left edge to suggest a light source.
  ctx.save();
  ctx.beginPath();
  ctx.arc(0, 0, r, Math.PI * 1.1, Math.PI * 1.7);
  ctx.strokeStyle = "rgba(255,255,255,0.18)";
  ctx.lineWidth = 2.5;
  ctx.stroke();
  ctx.restore();

  // Thin outer rim.
  ctx.strokeStyle = "rgba(255,255,255,0.12)";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.stroke();

  // Lamp glow and core.
  const lampGlow = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 0.85);
  lampGlow.addColorStop(0, "rgba(255,248,231,0.65)");
  lampGlow.addColorStop(1, "rgba(255,248,231,0)");
  ctx.fillStyle = lampGlow;
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.85, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = "#fff8e7";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2);
  ctx.fill();

  // Tiny bright inner core — the actual "bulb."
  ctx.fillStyle = "#ffffff";
  ctx.beginPath();
  ctx.arc(0, 0, r * 0.12, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

// ---------------------------------------------------------------------
// Zombie rendering
// ---------------------------------------------------------------------

function drawZombie(ctx, z) {
  const t = z.revealAmount;
  const renderedAlpha = 0.10 + 0.90 * t;
  const pos = zombiePos(z);
  const isTank = z.type === "tank";

  ctx.save();
  ctx.translate(pos.x, pos.y);

  // Health-fraction-based glow intensity — wounded zombies glow a bit
  // less brightly, which gives a visual read of how damaged they are.
  const healthFrac = z.health / z.maxHealth;
  const glowAlpha = 0.9 * t * (0.5 + 0.5 * healthFrac);

  if (t > 0.05) {
    const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, z.size * 2.6);
    glow.addColorStop(0, `rgba(5,25,15,${glowAlpha})`);
    glow.addColorStop(1, "rgba(5,25,15,0)");
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(0, 0, z.size * 2.6, 0, Math.PI * 2);
    ctx.fill();
  }

  ctx.globalAlpha = renderedAlpha;
  ctx.fillStyle = "#05190F";

  ctx.beginPath();
  if (isTank) {
    const r = z.size;
    ctx.moveTo(-r * 0.55, -r);
    ctx.lineTo( r * 0.55, -r);
    ctx.lineTo( r,  0);
    ctx.lineTo( r * 0.55,  r);
    ctx.lineTo(-r * 0.55,  r);
    ctx.lineTo(-r,  0);
  } else {
    ctx.moveTo(0, -z.size);
    ctx.lineTo(z.size * 0.75, 0);
    ctx.lineTo(0, z.size);
    ctx.lineTo(-z.size * 0.75, 0);
  }
  ctx.closePath();
  ctx.fill();

  ctx.strokeStyle = "rgba(10,40,20,0.95)";
  ctx.lineWidth = isTank ? 3 : 1.5;
  ctx.stroke();

  // Tank inner ring.
  if (isTank) {
    ctx.strokeStyle = `rgba(20,90,55,${0.7 * t})`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(0, 0, z.size * 0.4, 0, Math.PI * 2);
    ctx.stroke();
  }

  // Health bar — only shown when the zombie is revealed and damaged.
  if (t > 0.4 && healthFrac < 0.99) {
    const barW = z.size * 2.2, barH = 3;
    const barX = -barW / 2, barY = z.size + 5;
    ctx.globalAlpha = t * 0.85;
    ctx.fillStyle = "rgba(0,0,0,0.5)";
    ctx.fillRect(barX, barY, barW, barH);
    ctx.fillStyle = healthFrac > 0.5 ? "#22c55e" : healthFrac > 0.25 ? "#eab308" : "#ef4444";
    ctx.fillRect(barX, barY, barW * healthFrac, barH);
  }

  ctx.restore();
}

function drawZombies(ctx) {
  for (const z of STATE.zombies) drawZombie(ctx, z);
}
