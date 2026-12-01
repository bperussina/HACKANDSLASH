export const FIXED_DT = 1 / 60;
export const MAX_SUBSTEPS = 5;
export const DELTA_CAP = 0.1;
export const PIXEL_RATIO_CAP = 2;
export const STICK_DEADZONE = 0.15;
export const AIM_DEADZONE = 2.2;

export const DEMOLISHER = {
  HEALTH: 220,
  SPEED: 9,
  RADIUS: 0.55,
  HEIGHT: 1.9,
  SHOTGUN_DAMAGE: 42,
  SLASH_DAMAGE: 55,
  HURT_LOCK: 0.55,
};

export const SHOTGUN = {
  RANGE: 11,
  SPREAD: Math.PI / 4.2,
  STARTUP: 0.04,
  ACTIVE: 0.08,
  RECOVERY: 0.38,
};

export const SLASH = {
  RANGE: 2.55,
  ARC: Math.PI * 0.7,
  STARTUP: 0.05,
  ACTIVE: 0.1,
  RECOVERY: 0.28,
};

export const EXECUTE = {
  RANGE: 2.2,
  DURATION: 0.7,
};

export const FODDER = {
  HEALTH: 40,
  SPEED: 5.2,
  DAMAGE: 12,
  RADIUS: 0.36,
  HEIGHT: 1.05,
  MELEE_RANGE: 1.45,
  STARTUP: 0.34,
  ACTIVE: 0.12,
  RECOVERY: 0.4,
  DEATH_FLASH: 0.18,
  MUTT_HEALTH: 78,
  MUTT_SPEED: 4.3,
  MUTT_DAMAGE: 16,
  MUTT_RADIUS: 0.48,
  POOL: 12,
};

export const CHAMPION = {
  HEALTH: 160,
  SPEED: 3.6,
  DAMAGE: 22,
  STAGGER_THRESHOLD: 1,
};

export const WAVE = {
  PAUSE: 1.6,
  SPAWN_SAFE_RADIUS: 8,
};

export const CAMERA_OTS = {
  DISTANCE: 5.6,
  HEIGHT: 2.35,
  LOOK_AHEAD: 4.6,
  LOOK_HEIGHT: 1.45,
  SHOULDER: 1.05,
  LERP: 10,
  LOOK_SENS: 0.0032,
  LOOK_MAX: 0.4,
};

export const CAMERA_ISO = {
  OFFSET_X: 11,
  OFFSET_Y: 16,
  OFFSET_Z: 11,
  LERP: 8,
};

export const WOUND = {
  SIZE: 42,
  WALL_HEIGHT: 4.5,
  WALL_THICKNESS: 1.4,
  DUMMY_X: 0,
  DUMMY_Z: -8,
};

export const HELL = {
  ASH_BLACK: 0x1a1410,
  IRON: 0x3d342c,
  RUST: 0x8b3a1f,
  EMBER: 0xe85d04,
  BONE: 0xc4b7a6,
  BLOOD: 0x6b1212,
};

export const HEAVEN = {
  MARBLE: 0xe8e4dc,
  COLD_WHITE: 0xf5f7fa,
  PALE_GOLD: 0xc9a227,
  SURGICAL: 0xa8d4d8,
  HALO_SHADOW: 0x2a3340,
  ERASE_LIGHT: 0xfff8e7,
};

export const UI = {
  VISOR: 0xff6b1a,
  GROUND_WOUND: 0x4a4540,
  HUD_BLOOD: 0xc41e3a,
  HUD_GOLD: 0xe0c36a,
};

export const WOUND_LOOK = {
  SKY: 0x24151a,
  FOG: 0x1a1410,
};

export const COLORS = {
  FOG: WOUND_LOOK.FOG,
  SKY: WOUND_LOOK.SKY,
  AMBIENT: 0x2a2420,
  DIRECTIONAL: 0xb8a090,
  FLOOR: UI.GROUND_WOUND,
  WALL: HELL.ASH_BLACK,
  ASH: HELL.ASH_BLACK,
  IRON: HELL.IRON,
  RUST: HELL.RUST,
  BONE: HELL.BONE,
  EMBER: HELL.EMBER,
  BLOOD: HELL.BLOOD,
  VISOR: UI.VISOR,
  MUZZLE: HELL.EMBER,
  BLADE: HELL.BONE,
};

export const ASSET_PATHS = {
  DEMOLISHER: '/models/demolisher.glb',
  DUMMY: '/models/dummy.glb',
  WOUND: '/models/wound.glb',
};

/** Zombie Truck Defense. Scalar balance only — wave scripts live with the maps. */
export const TD = {
  UNIT_COUNT: 2000,
  ROLL_COST: 100,
  STARTING_BANK: 500,
  REWARD_EASY: 200,
  REWARD_MEDIUM: 350,
  REWARD_HARD: 500,
  REWARD_NIGHTMARE: 1000,
  ENDLESS_PER_WAVE: 40,
  SWORD_DAMAGE: 36,
  SWORD_RANGE: 4.6,
  SWORD_COOLDOWN: 0.38,
  HERO_SPEED: 7.2,
  GOLD_CHANCE: 0.025,
  GALAXY_CHANCE: 0.005,
  PITY_GOLD: 40,
  PITY_GALAXY: 160,
  GOLD_POWER: 1.85,
  GALAXY_POWER: 3,
  GOLD_RANGE: 1.08,
  GALAXY_RANGE: 1.18,
  MIN_PLAYERS: 1,
  MAX_PLAYERS: 4,
  EXTRA_PLAYER_HP: 0.35,
  EXTRA_PLAYER_CASH: 60,
  TILE: 2,
  CASH_EASY: 250,
  CASH_MEDIUM: 265,
  CASH_HARD: 280,
  CASH_NIGHTMARE: 320,
  CASH_ENDLESS: 250,
  ZOMBIE_POOL: 200,
  MAX_TOWERS: 40,
  YARD_SPEED: 7.5,
  SLOW_FACTOR: 0.55,
} as const;
