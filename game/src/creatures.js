// The threats: wolves that hunt at night and the Night Stalker that comes from day three.
// Each creature has a small state machine (stalk, chase, attack, flee) and keeps out of campfire
// light unless it is desperate. Nothing here draws; the renderer reads the same objects.
import { STALKER, WOLF, WORLD } from './config.js';

export const CREATURE_WOLF = 'wolf';
export const CREATURE_STALKER = 'stalker';

export function createWolf(x, y) {
  return {
    kind: CREATURE_WOLF,
    x,
    y,
    radius: WOLF.radius,
    health: WOLF.health,
    maxHealth: WOLF.health,
    speed: WOLF.speed,
    attackCooldown: 0,
    state: 'stalk',
    howlTimer: 0,
    fleeing: false,
    walkPhase: Math.random() * 6,
  };
}

export function createStalker(x, y) {
  return {
    kind: CREATURE_STALKER,
    x,
    y,
    radius: STALKER.radius,
    health: STALKER.health,
    maxHealth: STALKER.health,
    speed: STALKER.speed,
    attackCooldown: 0,
    state: 'stalk',
    howlTimer: 0,
    fleeing: false,
    walkPhase: Math.random() * 6,
  };
}

function statsOf(creature) {
  return creature.kind === CREATURE_STALKER ? STALKER : WOLF;
}

function clampToWorld(creature) {
  creature.x = Math.min(WORLD.width - creature.radius, Math.max(creature.radius, creature.x));
  creature.y = Math.min(WORLD.height - creature.radius, Math.max(creature.radius, creature.y));
}

/**
 * One creature's step. `player` is the survivor, `fires` the campfires, `walls` the spike walls,
 * `pond` the water. Returns 'bite' when it lands a bite on the player, 'wall' when it hits a
 * spike wall, or null. The caller applies the damage and the sounds.
 */
export function stepCreature(creature, dt, player, fires, walls, pond) {
  const stats = statsOf(creature);
  if (creature.attackCooldown > 0) creature.attackCooldown = Math.max(0, creature.attackCooldown - dt);
  const dx = player.x - creature.x;
  const dy = player.y - creature.y;
  const dist = Math.hypot(dx, dy) || 1;
  const ux = dx / dist;
  const uy = dy / dist;

  // A wounded wolf breaks off and runs from the player; a stalker never flees.
  if (creature.kind === CREATURE_WOLF && creature.health <= WOLF.fleeHealth) creature.fleeing = true;
  if (creature.fleeing) {
    creature.x -= ux * stats.speed * 1.15 * dt;
    creature.y -= uy * stats.speed * 1.15 * dt;
    creature.walkPhase += dt * 11;
    clampToWorld(creature);
    return null;
  }

  // Campfire light holds a wolf back; a torch keeps it at arm's length. The stalker ignores both.
  let keepOut = 0;
  if (creature.kind === CREATURE_WOLF) {
    for (const fire of fires) {
      if (fire.burnLeft > 0) {
        const fd = Math.hypot(fire.x - creature.x, fire.y - creature.y);
        if (fd < WOLF.fireKeepOut + 130) keepOut = Math.max(keepOut, WOLF.fireKeepOut);
      }
    }
    if (player.torch) keepOut = Math.max(keepOut, WOLF.torchKeepOut);
  }
  const minDist = keepOut > 0 ? keepOut : stats.attackRange;
  if (dist > minDist) {
    // Close in, but circle a fire's edge rather than walking straight through its light.
    let mx = ux;
    let my = uy;
    if (keepOut > 0 && dist < keepOut + 90) {
      const px = -uy;
      const py = ux;
      const side = (creature.x * 7 + creature.y * 13) % 2 < 1 ? 1 : -1;
      mx = (ux + px * side * 0.9);
      my = (uy + py * side * 0.9);
      const ml = Math.hypot(mx, my) || 1;
      mx /= ml;
      my /= ml;
    }
    creature.x += mx * stats.speed * dt;
    creature.y += my * stats.speed * dt;
    creature.state = 'chase';
  } else if (dist <= stats.attackRange && creature.attackCooldown === 0) {
    creature.attackCooldown = stats.attackCooldown;
    creature.state = 'attack';
    return 'bite';
  } else {
    creature.state = 'stalk';
  }
  creature.walkPhase += dt * 10;

  // Spike walls: a creature that blunders into one is wounded and shoved back.
  for (const wall of walls) {
    const wd = Math.hypot(wall.x - creature.x, wall.y - creature.y);
    if (wd < wall.radius + creature.radius) {
      const push = wall.radius + creature.radius - wd;
      const nx = (creature.x - wall.x) / (wd || 1);
      const ny = (creature.y - wall.y) / (wd || 1);
      creature.x += nx * push;
      creature.y += ny * push;
      creature.health -= 15;
      if (creature.kind === CREATURE_WOLF && creature.health <= WOLF.fleeHealth) creature.fleeing = true;
      return 'wall';
    }
  }

  // The pond is water for creatures too.
  if (pond) {
    const pdx = creature.x - pond.x;
    const pdy = creature.y - pond.y;
    const pd = Math.hypot(pdx, pdy);
    const min = pond.r + creature.radius;
    if (pd < min && pd > 0) {
      creature.x = pond.x + (pdx / pd) * min;
      creature.y = pond.y + (pdy / pd) * min;
    }
  }
  clampToWorld(creature);
  return null;
}

/** How many creatures the night should hold, by day: it gets worse as the run goes on. */
export function nightSpawnCount(day) {
  return Math.min(1 + Math.floor(day / 2), 4);
}

/** Where a creature enters: just off the camera's edge, on the far side from the player. */
export function spawnPoint(random, player) {
  const angle = random() * Math.PI * 2;
  const dist = 700 + random() * 250;
  return {
    x: Math.min(WORLD.width - 40, Math.max(40, player.x + Math.cos(angle) * dist)),
    y: Math.min(WORLD.height - 40, Math.max(40, player.y + Math.sin(angle) * dist)),
  };
}
