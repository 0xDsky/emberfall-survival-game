// The survivor: position, vitals and inventory. Movement, hunger, warmth, stamina and health
// live here; the world calls these and reads the results. Nothing here draws or listens to input.
import { PLAYER, VITALS, WORLD } from './config.js';

export function createPlayer(x, y) {
  return {
    x,
    y,
    facing: 0,
    moving: false,
    sprinting: false,
    health: VITALS.maxHealth,
    hunger: VITALS.maxHunger,
    warmth: VITALS.maxWarmth,
    stamina: VITALS.maxStamina,
    inv: { wood: 0, stone: 0, berry: 0, fiber: 0, cooked: 0 },
    spear: false,
    torch: false,
    attackCooldown: 0,
    invulnerable: 0,
    gatherCooldown: 0,
    gatherProgress: 0,
    gatherTarget: null,
    walkPhase: 0,
  };
}

/** Move the player, spending stamina on a sprint. `move` is a normalised {x, y} direction. */
export function movePlayer(player, dt, move, sprint, pond) {
  const wantSprint = sprint && player.stamina > 1 && (move.x !== 0 || move.y !== 0);
  const speed = wantSprint ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  player.sprinting = wantSprint;
  player.moving = move.x !== 0 || move.y !== 0;
  if (player.moving) {
    player.x = Math.min(WORLD.width - PLAYER.radius, Math.max(PLAYER.radius, player.x + move.x * speed * dt));
    player.y = Math.min(WORLD.height - PLAYER.radius, Math.max(PLAYER.radius, player.y + move.y * speed * dt));
    // The pond is water: slide around it instead of wading in.
    if (pond) {
      const dx = player.x - pond.x;
      const dy = player.y - pond.y;
      const d = Math.hypot(dx, dy);
      const min = pond.r + PLAYER.radius;
      if (d < min && d > 0) {
        player.x = pond.x + (dx / d) * min;
        player.y = pond.y + (dy / d) * min;
      }
    }
    player.walkPhase += dt * (wantSprint ? 13 : 9);
  }
  if (wantSprint) player.stamina = Math.max(0, player.stamina - VITALS.staminaSprintDrain * dt);
  else player.stamina = Math.min(VITALS.maxStamina, player.stamina + VITALS.staminaRegen * dt);
  if (player.attackCooldown > 0) player.attackCooldown = Math.max(0, player.attackCooldown - dt);
  if (player.invulnerable > 0) player.invulnerable = Math.max(0, player.invulnerable - dt);
}

/**
 * Hunger, warmth and health for one step. `nearFire` is true inside a campfire's warmth radius,
 * `night` and `raining` describe the sky. Returns 'starving' | 'freezing' | null for the caller.
 */
export function stepVitals(player, dt, nearFire, night, raining, duskOrDawn) {
  const hungerRate = player.sprinting ? VITALS.hungerSprintDrain : VITALS.hungerDrain;
  player.hunger = Math.max(0, player.hunger - hungerRate * dt);
  if (nearFire) player.warmth = Math.min(VITALS.maxWarmth, player.warmth + VITALS.warmthNearFire * dt);
  else if (night) player.warmth = Math.max(0, player.warmth - (VITALS.warmthNightDrain + (raining ? VITALS.warmthRainDrain : 0)) * dt);
  else if (raining) player.warmth = Math.max(0, player.warmth - VITALS.warmthRainDrain * dt);
  else if (duskOrDawn) player.warmth = Math.max(0, player.warmth - VITALS.warmthDuskDrain * dt);
  else player.warmth = Math.min(VITALS.maxWarmth, player.warmth + VITALS.warmthDay * dt);

  let flag = null;
  if (player.hunger <= 0) {
    player.health = Math.max(0, player.health - VITALS.healthStarveDrain * dt);
    flag = 'starving';
  }
  if (player.warmth <= 0) {
    player.health = Math.max(0, player.health - VITALS.healthFreezeDrain * dt);
    flag = 'freezing';
  }
  if (player.hunger > 40 && player.warmth > 40 && player.health > 0 && player.health < VITALS.maxHealth) {
    player.health = Math.min(VITALS.maxHealth, player.health + VITALS.healthRegen * dt);
  }
  return flag;
}

/** Eat one berry (raw, or cooked when the caller says so). Returns true when something was eaten. */
export function eatBerry(player, cooked) {
  const key = cooked ? 'cooked' : 'berry';
  if (player.inv[key] <= 0) return false;
  if (player.hunger >= VITALS.maxHunger && player.health >= VITALS.maxHealth) return false;
  player.inv[key] -= 1;
  player.hunger = Math.min(VITALS.maxHunger, player.hunger + (cooked ? VITALS.cookedBerryHunger : VITALS.berryHunger));
  player.health = Math.min(VITALS.maxHealth, player.health + (cooked ? VITALS.cookedBerryHealth : VITALS.berryHealth));
  return true;
}

/** Total items carried, for the score line. */
export function carriedTotal(player) {
  return player.inv.wood + player.inv.stone + player.inv.berry + player.inv.fiber + player.inv.cooked;
}
