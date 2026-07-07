// All the tunable numbers for the game live here. Change values in this
// file to rebalance the game without having to dig through the logic files.

const CONFIG = {
  // Beam
  BEAM_WIDTH_DEG: 45,
  BEAM_MAX_SPEED_DEG_PER_SEC: 90,
  BEAM_DEFAULT_SPEED_MULT: 0.75,

  FADE_DURATION_SEC: 0.6,
  PIXELS_PER_METER: 14,

  // Weapons
  QUICK_SHOT_DAMAGE: 50,
  QUICK_SHOT_SPEED_PX_PER_SEC: 900,
  QUICK_SHOT_RADIUS: 4,
  QUICK_SHOT_COOLDOWN_SEC: 0.18,

  CANNON_MIN_DAMAGE: 150,
  CANNON_MAX_DAMAGE: 350,
  CANNON_MIN_CHARGE_SEC: 0.5,
  CANNON_MAX_CHARGE_SEC: 3.0,
  CANNON_SPEED_PX_PER_SEC: 450,
  CANNON_RADIUS: 9,
  CANNON_SPLASH_RADIUS_PX: 34,

  // Lighthouse
  LIGHTHOUSE_MAX_HEALTH: 500,
  LIGHTHOUSE_LOW_HEALTH_THRESHOLD: 100,

  // Zombie base stats. Difficulty multipliers (below) scale health and
  // speed on top of these numbers.
  ZOMBIE_TYPES: {
    normal: { health: 150, minSpeedMps: 1, maxSpeedMps: 3, size: 13, contactDamage: 25 },
    tank:   { health: 500, minSpeedMps: 1, maxSpeedMps: 1, size: 20, contactDamage: 50 },
  },

  // Spawning baseline (Endless + wave gaps in Campaign/Timer)
  SPAWN_INTERVAL_START_SEC: 5,
  SPAWN_INTERVAL_FLOOR_SEC: 2,
  SPAWN_RAMP_DURATION_SEC: 120,
  TANK_MIN_INTERVAL_SEC: 30,
  TANK_SPAWN_CHANCE: 0.3,
  MAX_ZOMBIES_ON_SCREEN: 14,

  // Audio
  SIREN_AUDIO_SRC: "assets/audio/siren.mp3",
  SIREN_VOLUME: 0.75,
  DANGER_RANGE_RATIO: 0.75,        // danger zone = 75% of arena radius (fixes the old fixed-meter bug)
  DANGER_MIN_BPM: 72,
  DANGER_MAX_BPM: 192,
  DANGER_THREAT_AT_MAX_BPM: 22,
  DANGER_HEARTBEAT_AUDIO_SRC: "assets/audio/heartbeat.mp3",
  DANGER_HEARTBEAT_VOLUME: 0.75,
  DANGER_HEARTBEAT_NATURAL_BPM: 57,
  DANGER_GLOW_COLOR: "139,0,0",

  // ---------------------------------------------------------------
  // Mode definitions
  // ---------------------------------------------------------------

  // Endless: survive as long as possible, local high score stored.
  ENDLESS: {
    spawnRampDuration: 120,   // seconds to ramp from slow to fast spawning
    spawnStart: 5,
    spawnFloor: 2,
  },

  // Campaign: clear N waves in a row without dying.
  // Each difficulty level = a different total wave count.
  // Between waves: 6-second rest gap, no spawning.
  CAMPAIGN_DIFFICULTIES: [
    { label: "Recruit",  waves: 5  },
    { label: "Soldier",  waves: 10 },
    { label: "Veteran",  waves: 15 },
    { label: "Elite",    waves: 20 },
    { label: "Nightmare",waves: 25 },
  ],
  // How many zombies spawn per wave (scales with wave number).
  // wave 1 → WAVE_BASE_COUNT, each wave adds WAVE_COUNT_STEP.
  WAVE_BASE_COUNT: 5,
  WAVE_COUNT_STEP: 3,
  // Seconds per wave: zombies spawned every WAVE_SPAWN_INTERVAL until
  // the wave quota is reached.
  WAVE_SPAWN_INTERVAL: 2.5,
  WAVE_REST_SEC: 6,

  // Timer: survive a fixed duration without dying.
  TIMER_DIFFICULTIES: [
    { label: "2 min",  seconds: 120 },
    { label: "4 min",  seconds: 240 },
    { label: "6 min",  seconds: 360 },
    { label: "8 min",  seconds: 480 },
    { label: "10 min", seconds: 600 },
  ],

  // Difficulty stat multipliers applied on top of base ZOMBIE_TYPES
  // stats. Index maps to difficulty selection (0 = easiest, 4 = hardest).
  DIFFICULTY_MULTIPLIERS: [
    { healthMult: 0.7,  speedMult: 0.8 },   // Recruit / 2 min
    { healthMult: 1.0,  speedMult: 1.0 },   // Soldier / 4 min (baseline)
    { healthMult: 1.3,  speedMult: 1.15 },  // Veteran / 6 min
    { healthMult: 1.7,  speedMult: 1.3 },   // Elite / 8 min
    { healthMult: 2.2,  speedMult: 1.5 },   // Nightmare / 10 min
  ],
};
