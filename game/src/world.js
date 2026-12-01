// The world: its state, its terrain, and the one step that advances everything. The player,
// the creatures, the nodes and the structures all live in `state`; this module owns the clock
// (day and night), the weather, gathering, crafting, combat and spawning, and reports what
// happened as bit flags so the caller can play sounds and announce without the world knowing
// about screens or speakers.
import { CRAFT, DAY_LENGTH, FIRE, NODE, PHASE, PLAYER, STALKER, VITALS, WEATHER, WORLD } from './config.js';
import { createPlayer, eatBerry, movePlayer, stepVitals } from './player.js';
import { createStalker, createWolf, nightSpawnCount, spawnPoint, stepCreature } from './creatures.js';
import { canCraft, craft, RECIPE_ORDER } from './crafting.js';
import { burstChop, burstEat, burstHit, burstPickup, burstStone, createParticles, spawnEmber, stepParticles } from './particles.js';
import {
  ACTION_ATTACK,
  ACTION_CRAFT_1,
  ACTION_CRAFT_2,
  ACTION_CRAFT_3,
  ACTION_CRAFT_4,
  ACTION_CRAFT_5,
  ACTION_EAT,
  ACTION_GATHER,
} from './input.js';

export const EVENT_HIT = 1;
export const EVENT_GATHER = 2;
export const EVENT_CRAFT = 4;
export const EVENT_KILL = 8;
export const EVENT_EAT = 16;
export const EVENT_OVER = 32;
export const EVENT_DAY = 64;
export const EVENT_WOLF = 128;
export const EVENT_ATTACK = 256;

const CRAFT_ACTIONS = [ACTION_CRAFT_1, ACTION_CRAFT_2, ACTION_CRAFT_3, ACTION_CRAFT_4, ACTION_CRAFT_5];

/** How dark the sky is at game-time `t` (0 = noon bright, 1 = midnight black). */
export function darknessAt(t) {
  if (t < PHASE.dawn[1]) return 0.55 * (1 - t / PHASE.dawn[1]);
  if (t < PHASE.day[1]) return 0;
  if (t < PHASE.dusk[1]) return 0.55 * ((t - PHASE.day[1]) / (PHASE.dusk[1] - PHASE.day[1]));
  const nightT = (t - PHASE.night[0]) / (PHASE.night[1] - PHASE.night[0]);
  return 0.55 + 0.12 * Math.sin(nightT * Math.PI);
}

export function isNight(t) {
  return t >= PHASE.night[0];
}

export function phaseName(t) {
  if (t < PHASE.dawn[1]) return 'Dawn';
  if (t < PHASE.day[1]) return 'Day';
  if (t < PHASE.dusk[1]) return 'Dusk';
  return 'Night';
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function makeNode(random, kind, x, y) {
  return { kind, x, y, hits: NODE[kind].hits, maxHits: NODE[kind].hits, active: true, respawnTimer: 0, phase: random() * Math.PI * 2 };
}

export function createWorld(random) {
  // The pond sits in the north-west, away from the spawn clearing at the centre.
  const pond = { x: 480 + random() * 200, y: 340 + random() * 160, r: 130 + random() * 40 };
  const terrain = { pond, flowers: [], pebbles: [], patches: [] };
  for (let i = 0; i < 90; i += 1) {
    terrain.flowers.push({ x: random() * WORLD.width, y: random() * WORLD.height, kind: random() < 0.5 ? 0 : 1 });
  }
  for (let i = 0; i < 70; i += 1) {
    terrain.pebbles.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: 2 + random() * 4 });
  }
  for (let i = 0; i < 26; i += 1) {
    terrain.patches.push({ x: random() * WORLD.width, y: random() * WORLD.height, r: 60 + random() * 130, kind: random() < 0.5 ? 0 : 1 });
  }

  const nodes = [];
  function scatter(kind, count, minDistFromSpawn) {
    let placed = 0;
    let guard = 0;
    while (placed < count && guard < count * 40) {
      guard += 1;
      const x = 60 + random() * (WORLD.width - 120);
      const y = 60 + random() * (WORLD.height - 120);
      if (dist(x, y, WORLD.width / 2, WORLD.height / 2) < minDistFromSpawn) continue;
      if (dist(x, y, pond.x, pond.y) < pond.r + 50) continue;
      let clash = false;
      for (const n of nodes) if (dist(x, y, n.x, n.y) < 46) { clash = true; break; }
      if (clash) continue;
      nodes.push(makeNode(random, kind, x, y));
      placed += 1;
    }
  }
  scatter('tree', 46, 130);
  scatter('rock', 22, 110);
  scatter('bush', 16, 110);
  scatter('fiber', 26, 100);

  const state = {
    random,
    time: 8,
    day: 1,
    weather: 'clear',
    weatherTimer: WEATHER.spell * (0.6 + random() * 0.5),
    nightSpawned: false,
    midnightSpawned: false,
    player: createPlayer(WORLD.width / 2, WORLD.height / 2),
    nodes,
    structures: [],
    creatures: [],
    particles: createParticles(),
    score: { kills: 0, gathered: 0 },
    over: false,
    messages: [],
    terrain,
    lastAttack: null,
    rainDrops: [],
  };
  for (let i = 0; i < 90; i += 1) {
    state.rainDrops.push({ x: random() * WORLD.width, y: random() * WORLD.height, speed: 520 + random() * 260 });
  }
  return state;
}

function addMessage(state, text) {
  state.messages.push({ text, ttl: 3.2 });
  if (state.messages.length > 4) state.messages.shift();
}

export function nearestNode(state, kind, x, y, maxDist) {
  let best = null;
  let bestD = maxDist;
  for (const node of state.nodes) {
    if (!node.active) continue;
    if (kind && node.kind !== kind) continue;
    const d = dist(x, y, node.x, node.y);
    if (d < bestD) {
      bestD = d;
      best = node;
    }
  }
  return best;
}

export function nearestFire(state, x, y, maxDist, litOnly) {
  let best = null;
  let bestD = maxDist;
  for (const s of state.structures) {
    if (s.kind !== 'campfire') continue;
    if (litOnly && s.burnLeft <= 0) continue;
    const d = dist(x, y, s.x, s.y);
    if (d < bestD) {
      bestD = d;
      best = s;
    }
  }
  return best;
}

export function nearLitFire(state, x, y) {
  return nearestFire(state, x, y, FIRE.warmthRadius, true) !== null;
}

function yieldNode(state, node) {
  const kind = node.kind;
  const gain = NODE[kind].yield;
  for (const item of Object.keys(gain)) state.player.inv[item] += gain[item];
  state.score.gathered += Object.values(gain).reduce((a, b) => a + b, 0);
  const names = { wood: 'wood', stone: 'stone', berry: 'berries', fiber: 'fiber' };
  const parts = Object.keys(gain).map((item) => `+${gain[item]} ${names[item]}`);
  addMessage(state, parts.join(', '));
}

function strikeNode(state, node) {
  const player = state.player;
  node.hits -= 1;
  if (node.kind === 'tree') burstChop(state.particles, node.x, node.y, state.random);
  else if (node.kind === 'rock') burstStone(state.particles, node.x, node.y, state.random);
  else burstPickup(state.particles, node.x, node.y, state.random);
  if (node.hits <= 0) {
    node.active = false;
    node.respawnTimer = NODE[node.kind].respawn;
    yieldNode(state, node);
    burstPickup(state.particles, node.x, node.y, state.random);
    return EVENT_GATHER;
  }
  return EVENT_GATHER;
}

function spawnNight(state) {
  const count = nightSpawnCount(state.day);
  for (let i = 0; i < count; i += 1) {
    const p = spawnPoint(state.random, state.player);
    state.creatures.push(createWolf(p.x, p.y));
  }
  if (state.day >= STALKER.firstDay) {
    const p = spawnPoint(state.random, state.player);
    state.creatures.push(createStalker(p.x, p.y));
  }
  addMessage(state, state.day >= STALKER.firstDay ? 'Something hunts tonight…' : 'Wolves are near — stay by the fire!');
  return EVENT_WOLF;
}

function placeStructure(state, kind, x, y) {
  const s = { kind, x, y, radius: kind === 'wall' ? 38 : 26, burnLeft: kind === 'campfire' ? FIRE.burnTime : 0, health: kind === 'wall' ? 60 : 0 };
  state.structures.push(s);
  return s;
}

function tryCraftKey(state, key) {
  const player = state.player;
  const nearFire = nearLitFire(state, player.x, player.y);
  if (!canCraft(player, key, nearFire)) return 0;
  const made = craft(player, key, nearFire);
  if (!made) return 0;
  if (key === 'campfire') {
    const fx = player.x + Math.cos(player.facing) * 62;
    const fy = player.y + Math.sin(player.facing) * 62;
    const cx = Math.min(WORLD.width - 40, Math.max(40, fx));
    const cy = Math.min(WORLD.height - 40, Math.max(40, fy));
    placeStructure(state, 'campfire', cx, cy);
    addMessage(state, 'Campfire built — light and warmth');
  } else if (key === 'wall') {
    const fx = player.x + Math.cos(player.facing) * 74;
    const fy = player.y + Math.sin(player.facing) * 74;
    const cx = Math.min(WORLD.width - 40, Math.max(40, fx));
    const cy = Math.min(WORLD.height - 40, Math.max(40, fy));
    placeStructure(state, 'wall', cx, cy);
    addMessage(state, 'Spike wall raised');
  } else if (key === 'spear') addMessage(state, 'Wooden spear crafted — +damage, +reach');
  else if (key === 'torch') addMessage(state, 'Torch lit — wolves keep their distance');
  else if (key === 'cooked') addMessage(state, 'Berry cooked — +35 hunger');
  return EVENT_CRAFT;
}

/**
 * One fixed step. `move` is a normalised {x, y} direction, `sprint` a held key, `aim` the mouse
 * in world coordinates, `actions` the ACTION_* flags since the last step. Returns event flags.
 */
export function stepWorld(state, dt, move, sprint, aim, actions) {
  if (state.over) return 0;
  let events = 0;
  const player = state.player;

  // The clock and the sky.
  const wasNight = isNight(state.time);
  state.time += dt;
  if (state.time >= DAY_LENGTH) {
    state.time -= DAY_LENGTH;
    state.day += 1;
    state.nightSpawned = false;
    state.midnightSpawned = false;
    events |= EVENT_DAY;
    addMessage(state, `Day ${state.day} — the hollow wakes`);
  }
  const night = isNight(state.time);
  const duskOrDawn = (state.time < PHASE.dawn[1] || (state.time >= PHASE.day[1] && state.time < PHASE.night[0]));
  if (night && !wasNight && !state.nightSpawned) {
    state.nightSpawned = true;
    events |= spawnNight(state);
  }
  if (night && state.time > 87 && !state.midnightSpawned) {
    state.midnightSpawned = true;
    if (state.creatures.length < 2) {
      const p = spawnPoint(state.random, player);
      state.creatures.push(createWolf(p.x, p.y));
      events |= EVENT_WOLF;
    }
  }
  if (!night && wasNight) {
    for (const c of state.creatures) c.fleeing = true;
  }
  state.weatherTimer -= dt;
  if (state.weatherTimer <= 0) {
    const roll = state.random();
    state.weather = roll < WEATHER.clear ? 'clear' : roll < WEATHER.clear + WEATHER.rain ? 'rain' : 'fog';
    state.weatherTimer = WEATHER.spell * (0.7 + state.random() * 0.6);
  }
  const raining = state.weather === 'rain';

  // Campfires burn down; rain hurries them.
  for (const s of state.structures) {
    if (s.kind === 'campfire' && s.burnLeft > 0) {
      s.burnLeft -= dt * (raining ? 1.5 : 1);
      if (state.random() < dt * 6) spawnEmber(state.particles, s.x, s.y, state.random);
    }
  }

  // The player: move, face the mouse, live or die by hunger and warmth.
  movePlayer(player, dt, move, sprint, state.terrain.pond);
  if (aim) player.facing = Math.atan2(aim.y - player.y, aim.x - player.x);
  else if (move.x !== 0 || move.y !== 0) player.facing = Math.atan2(move.y, move.x);
  const nearFire = nearLitFire(state, player.x, player.y);
  const vitalFlag = stepVitals(player, dt, nearFire, night, raining, duskOrDawn);
  if (vitalFlag === 'starving') addMessage(state, 'Starving! Eat berries (F)');
  else if (vitalFlag === 'freezing') addMessage(state, 'Freezing! Get to a campfire');

  // Nodes grow back.
  for (const node of state.nodes) {
    if (!node.active) {
      node.respawnTimer -= dt;
      if (node.respawnTimer <= 0) {
        node.active = true;
        node.hits = node.maxHits;
      }
    }
  }

  // Gather: one strike on the nearest node in reach, or refuel a dying fire.
  // A strike takes a moment to recover from, so mashing the key cannot machine-gun a tree.
  if (player.gatherCooldown > 0) player.gatherCooldown = Math.max(0, player.gatherCooldown - dt);
  if (actions & ACTION_GATHER) {
    if (player.gatherCooldown === 0) {
      const node = nearestNode(state, null, player.x, player.y, PLAYER.gatherRange + 14);
      if (node) {
        player.gatherCooldown = 0.35;
        events |= strikeNode(state, node);
      } else {
        const fire = nearestFire(state, player.x, player.y, PLAYER.gatherRange + 14, false);
        if (fire && fire.burnLeft <= 0 && player.inv.wood >= 2) {
          player.inv.wood -= 2;
          fire.burnLeft = 45;
          addMessage(state, 'Fire refuelled');
          events |= EVENT_CRAFT;
        }
      }
    }
  }

  // Eat: raw berries first, cooked when there are no raw ones left.
  if (actions & ACTION_EAT) {
    if (eatBerry(player, false)) {
      burstEat(state.particles, player.x, player.y, state.random);
      events |= EVENT_EAT;
    } else if (eatBerry(player, true)) {
      burstEat(state.particles, player.x, player.y, state.random);
      events |= EVENT_EAT;
    }
  }

  // Crafting, by number key.
  for (let i = 0; i < RECIPE_ORDER.length; i += 1) {
    if (actions & CRAFT_ACTIONS[i]) events |= tryCraftKey(state, RECIPE_ORDER[i]);
  }

  // Attack: toward the mouse. Creatures first; else the nearest node in the arc is struck.
  if (actions & ACTION_ATTACK) {
    if (player.attackCooldown === 0 && player.stamina >= PLAYER.attackCost) {
      player.attackCooldown = PLAYER.attackCooldown;
      player.stamina -= PLAYER.attackCost;
      const range = player.spear ? 78 : PLAYER.attackRange;
      const damage = player.spear ? 25 : PLAYER.attackDamage;
      state.lastAttack = { x: player.x, y: player.y, angle: player.facing, range, ttl: 0.18, hit: false };
      events |= EVENT_ATTACK;
      let hitCreature = false;
      for (const c of state.creatures) {
        const d = dist(player.x, player.y, c.x, c.y);
        if (d > range + c.radius) continue;
        const ang = Math.atan2(c.y - player.y, c.x - player.x);
        let diff = Math.abs(ang - player.facing);
        if (diff > Math.PI) diff = Math.PI * 2 - diff;
        if (diff > PLAYER.attackArc) continue;
        c.health -= damage;
        burstHit(state.particles, c.x, c.y, state.random);
        hitCreature = true;
      }
      state.lastAttack.hit = hitCreature;
      if (!hitCreature) {
        const node = nearestNode(state, null, player.x, player.y, range + 20);
        if (node) {
          const ang = Math.atan2(node.y - player.y, node.x - player.x);
          let diff = Math.abs(ang - player.facing);
          if (diff > Math.PI) diff = Math.PI * 2 - diff;
          if (diff <= PLAYER.attackArc + 0.4) {
            events |= strikeNode(state, node);
          }
        }
      }
    }
  }
  if (state.lastAttack) {
    state.lastAttack.ttl -= dt;
    if (state.lastAttack.ttl <= 0) state.lastAttack = null;
  }

  // Creatures: hunt, bite, die, flee at dawn.
  for (let i = state.creatures.length - 1; i >= 0; i -= 1) {
    const c = state.creatures[i];
    const result = stepCreature(c, dt, player, state.structures, state.structures.filter((s) => s.kind === 'wall'), state.terrain.pond);
    if (result === 'bite' && player.invulnerable === 0) {
      const dmg = c.kind === 'stalker' ? 20 : 12;
      player.health = Math.max(0, player.health - dmg);
      player.invulnerable = PLAYER.invulnerable;
      events |= EVENT_HIT;
    }
    if (c.health <= 0) {
      burstHit(state.particles, c.x, c.y, state.random);
      state.creatures.splice(i, 1);
      state.score.kills += 1;
      addMessage(state, c.kind === 'stalker' ? 'Night Stalker driven off!' : 'Wolf driven off! +1');
      events |= EVENT_KILL;
      continue;
    }
    if (c.fleeing && dist(c.x, c.y, player.x, player.y) > 750) state.creatures.splice(i, 1);
  }

  stepParticles(state.particles, dt);
  for (let i = state.messages.length - 1; i >= 0; i -= 1) {
    state.messages[i].ttl -= dt;
    if (state.messages[i].ttl <= 0) state.messages.splice(i, 1);
  }

  if (player.health <= 0) {
    state.over = true;
    events |= EVENT_OVER;
  }
  return events;
}

/** Put the clock and the sky where a screenshot needs them (staging only, never in play). */
export function setTimeOfDay(state, t) {
  state.time = t;
  state.nightSpawned = true;
  state.midnightSpawned = true;
}

export function setWeather(state, weather) {
  state.weather = weather;
  state.weatherTimer = WEATHER.spell;
}

export function spawnWolvesForShot(state, count, stalker) {
  for (let i = 0; i < count; i += 1) {
    const p = spawnPoint(state.random, state.player);
    const angle = (i / Math.max(1, count)) * Math.PI * 2;
    const w = createWolf(state.player.x + Math.cos(angle) * 260, state.player.y + Math.sin(angle) * 200);
    state.creatures.push(w);
  }
  if (stalker) {
    const s = createStalker(state.player.x + 320, state.player.y - 140);
    state.creatures.push(s);
  }
}
