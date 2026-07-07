// Shared mutable game state. Every module reads and writes through
// this object instead of keeping its own private variables.

const STATE = {
  // Canvas / arena geometry, set once on resize.
  width: 0, height: 0, centerX: 0, centerY: 0, arenaRadius: 0,

  // Input
  controlMode: "mouse",
  mouse: { x: 0, y: 0, down: false },
  keys: { left: false, right: false },

  // Beam
  beam: { angle: 0 },

  // Cannon charge
  cannon: { charging: false, chargeTime: 0 },

  // Zombies / projectiles
  zombies: [],
  nextZombieId: 1,
  projectiles: [],

  // Spawning (Endless / Timer)
  spawnTimer: 0,
  gameElapsedSec: 0,
  tankCooldownRemaining: 0,

  // Weapon cooldowns
  quickShotCooldownRemaining: 0,

  // Lighthouse / scoring
  lighthouseHealth: CONFIG.LIGHTHOUSE_MAX_HEALTH,
  totalSpawned: 0,
  totalKilled: 0,
  totalBreaches: 0,
  gameOver: false,
  gameWon: false,
  paused: false,

  // Endless: survival time tracked as elapsed seconds
  survivalTimeSec: 0,

  // Campaign mode
  currentWave: 0,      // 1-based, 0 = not started
  totalWaves: 0,       // set from difficulty on game start
  waveSpawnedCount: 0, // how many zombies have been spawned this wave
  waveTargetCount: 0,  // how many need to spawn this wave
  waveSpawnTimer: 0,
  betweenWaves: false,
  waveRestTimer: 0,

  // Timer mode
  timeRemainingSec: 0, // counts down to 0

  // Mode / difficulty — read from URL params at startup
  mode: "endless",        // "endless" | "campaign" | "timer"
  difficultyIndex: 1,     // 0-4

  // Audio warning states
  sirenActive: false,
  dangerPulsePhase: 0,
  dangerWasActive: false,
  currentDangerBpm: 0,
};

function resetState() {
  STATE.zombies = [];
  STATE.projectiles = [];
  STATE.nextZombieId = 1;

  STATE.totalSpawned = 0;
  STATE.totalKilled = 0;
  STATE.totalBreaches = 0;
  STATE.lighthouseHealth = CONFIG.LIGHTHOUSE_MAX_HEALTH;
  STATE.gameOver = false;
  STATE.gameWon = false;
  STATE.paused = false;
  STATE.survivalTimeSec = 0;

  STATE.spawnTimer = 0;
  STATE.gameElapsedSec = 0;
  STATE.tankCooldownRemaining = 0;

  STATE.quickShotCooldownRemaining = 0;
  STATE.cannon.charging = false;
  STATE.cannon.chargeTime = 0;
  STATE.beam.angle = 0;

  // Campaign
  STATE.currentWave = 0;
  STATE.waveSpawnedCount = 0;
  STATE.waveTargetCount = 0;
  STATE.waveSpawnTimer = 0;
  STATE.betweenWaves = false;
  STATE.waveRestTimer = 0;

  // Timer — restore from difficulty
  if (STATE.mode === "timer") {
    const diff = CONFIG.TIMER_DIFFICULTIES[STATE.difficultyIndex];
    STATE.timeRemainingSec = diff ? diff.seconds : 120;
  }

  // Campaign — restore wave count from difficulty
  if (STATE.mode === "campaign") {
    const diff = CONFIG.CAMPAIGN_DIFFICULTIES[STATE.difficultyIndex];
    STATE.totalWaves = diff ? diff.waves : 5;
  }

  STATE.sirenActive = false;
  STATE.dangerPulsePhase = 0;
  STATE.dangerWasActive = false;
  STATE.currentDangerBpm = 0;
}
