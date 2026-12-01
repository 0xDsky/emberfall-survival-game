// Emberfall — every tuning number, colour and recipe in one place.
// The world is 2560x1440; the camera shows a 1280x720 window of it and follows the player,
// so no rule below depends on the screen size. Times are seconds, distances pixels.

export const FIELD = { width: 1280, height: 720 };
export const WORLD = { width: 2560, height: 1440 };

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** One full day: dawn, day, dusk and night, in seconds of game time. */
export const DAY_LENGTH = 100;
export const PHASE = { dawn: [0, 10], day: [10, 65], dusk: [65, 75], night: [75, 100] };

export const PLAYER = {
  radius: 16,
  walkSpeed: 210,
  sprintSpeed: 330,
  attackRange: 52,
  attackArc: 1.9,
  attackDamage: 10,
  attackCost: 10,
  attackCooldown: 0.38,
  gatherRange: 64,
  gatherTime: 0.55,
  invulnerable: 0.7,
};

export const VITALS = {
  maxHealth: 100,
  maxHunger: 100,
  maxWarmth: 100,
  maxStamina: 100,
  hungerDrain: 0.5,
  hungerSprintDrain: 0.9,
  warmthNightDrain: 2.0,
  warmthRainDrain: 1.0,
  warmthDuskDrain: 0.5,
  warmthNearFire: 9,
  warmthDay: 3,
  healthRegen: 1.5,
  healthStarveDrain: 2,
  healthFreezeDrain: 2,
  staminaSprintDrain: 22,
  staminaRegen: 16,
  berryHunger: 12,
  cookedBerryHunger: 35,
  berryHealth: 2,
  cookedBerryHealth: 6,
};

/** How many hits a node takes and what it yields. */
export const NODE = {
  tree: { hits: 3, yield: { wood: 3 }, respawn: 90 },
  rock: { hits: 3, yield: { stone: 3 }, respawn: 120 },
  bush: { hits: 1, yield: { berry: 3 }, respawn: 60 },
  fiber: { hits: 1, yield: { fiber: 2 }, respawn: 45 },
};

export const CRAFT = {
  campfire: { wood: 5, stone: 3, name: 'Campfire', desc: 'Light, warmth, cooks berries' },
  spear: { wood: 3, fiber: 2, name: 'Wooden spear', desc: '+damage, +reach' },
  torch: { wood: 2, fiber: 1, name: 'Torch', desc: 'Light that keeps wolves back' },
  wall: { wood: 4, name: 'Spike wall', desc: 'Blocks and wounds wolves' },
  cooked: { berry: 1, name: 'Cooked berry', desc: 'Near a campfire: +35 hunger', needsFire: true },
};

/** Campfire: how long it burns, how far its light and warmth reach, how much wood refuels it. */
export const FIRE = { burnTime: 90, lightRadius: 300, warmthRadius: 240, refuelWood: 2, refuelTime: 45 };

export const WOLF = {
  radius: 15,
  health: 40,
  speed: 175,
  damage: 12,
  attackRange: 34,
  attackCooldown: 0.85,
  fireKeepOut: 120,
  torchKeepOut: 70,
  fleeHealth: 10,
};

export const STALKER = {
  radius: 18,
  health: 90,
  speed: 195,
  damage: 20,
  attackRange: 38,
  attackCooldown: 1.0,
  firstDay: 3,
};

/** Weather: how long a spell lasts and how likely each kind is when one ends. */
export const WEATHER = { spell: 40, clear: 0.6, rain: 0.25, fog: 0.15 };

export const PALETTE = {
  backdrop: '#0b0e14',
  grassA: '#4a7a3d',
  grassB: '#3f6d35',
  grassC: '#557f45',
  dirt: '#7a5c38',
  dirtDark: '#6b4f30',
  pond: '#2f6f8f',
  pondDeep: '#25607e',
  flower: '#e8a0b4',
  flowerB: '#f2d06b',
  trunk: '#5d4126',
  leafA: '#2e6b2f',
  leafB: '#3a7d33',
  leafC: '#276125',
  rock: '#8d9299',
  rockDark: '#6f747b',
  berry: '#c93b4a',
  bushLeaf: '#2f7a33',
  fiber: '#a8b545',
  playerCloak: '#b8452e',
  playerHood: '#8f3423',
  playerSkin: '#e8b98a',
  playerBoot: '#4a3220',
  wolf: '#5c5f66',
  wolfDark: '#43464d',
  wolfEye: '#ffb02e',
  stalker: '#1a1226',
  stalkerEye: '#c94bff',
  fireCore: '#ffd23e',
  fireMid: '#ff8a2a',
  fireOut: '#e5533a',
  wall: '#7a5a30',
  wallSpike: '#d8c9a3',
  text: '#f2ead8',
  muted: '#b8b09a',
  panel: 'rgba(20, 24, 18, 0.92)',
  panelEdge: '#6b5f45',
  barBack: 'rgba(0, 0, 0, 0.55)',
  health: '#d94848',
  hunger: '#e8a13c',
  warmth: '#e86a2a',
  stamina: '#7fc94b',
  night: 'rgba(6, 10, 30, 0.62)',
  dusk: 'rgba(40, 16, 40, 0.28)',
  dawn: 'rgba(255, 170, 90, 0.10)',
  rain: 'rgba(140, 170, 220, 0.35)',
  fog: 'rgba(200, 210, 220, 0.16)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Where the best run is kept between visits (this browser only). */
export const BEST_KEY = 'emberfall.best.days';
export const MUTE_KEY = 'emberfall.muted';
