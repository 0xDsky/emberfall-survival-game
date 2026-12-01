// Particles: short-lived sparks, chips, embers and puffs. One fixed pool, allocated once;
// nothing here allocates while the game runs. The renderer draws the live ones.
import { WORLD } from './config.js';

const MAX = 320;

export function createParticles() {
  const pool = [];
  for (let i = 0; i < MAX; i += 1) {
    pool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, life: 0, maxLife: 1, size: 2, color: '#fff', gravity: 0, rise: false });
  }
  return { pool, cursor: 0 };
}

function spawn(particles, x, y, vx, vy, life, size, color, gravity, rise) {
  const p = particles.pool[particles.cursor];
  particles.cursor = (particles.cursor + 1) % MAX;
  p.active = true;
  p.x = x;
  p.y = y;
  p.vx = vx;
  p.vy = vy;
  p.life = life;
  p.maxLife = life;
  p.size = size;
  p.color = color;
  p.gravity = gravity;
  p.rise = rise;
}

/** Wood chips and leaves when a tree is struck. */
export function burstChop(particles, x, y, random) {
  for (let i = 0; i < 10; i += 1) {
    const a = random() * Math.PI * 2;
    const s = 40 + random() * 90;
    spawn(particles, x, y, Math.cos(a) * s, Math.sin(a) * s - 40, 0.4 + random() * 0.3, 2 + random() * 2, i % 2 ? '#8a6a3a' : '#5d8a3a', 260, false);
  }
}

/** Stone shards when a rock is struck. */
export function burstStone(particles, x, y, random) {
  for (let i = 0; i < 8; i += 1) {
    const a = random() * Math.PI * 2;
    const s = 50 + random() * 80;
    spawn(particles, x, y, Math.cos(a) * s, Math.sin(a) * s - 30, 0.35 + random() * 0.25, 2 + random() * 2, '#b9bec6', 300, false);
  }
}

/** Gold sparkles when something is picked up. */
export function burstPickup(particles, x, y, random) {
  for (let i = 0; i < 8; i += 1) {
    const a = random() * Math.PI * 2;
    const s = 25 + random() * 55;
    spawn(particles, x, y, Math.cos(a) * s, Math.sin(a) * s, 0.45 + random() * 0.25, 2 + random() * 2, '#ffd23e', 0, true);
  }
}

/** White-red stars when a hit lands. */
export function burstHit(particles, x, y, random) {
  for (let i = 0; i < 12; i += 1) {
    const a = random() * Math.PI * 2;
    const s = 60 + random() * 130;
    spawn(particles, x, y, Math.cos(a) * s, Math.sin(a) * s, 0.25 + random() * 0.25, 2 + random() * 3, i % 3 ? '#fff2c9' : '#e5534b', 120, false);
  }
}

/** A rising ember from a campfire. */
export function spawnEmber(particles, x, y, random) {
  spawn(particles, x + (random() - 0.5) * 22, y - 6, (random() - 0.5) * 14, -28 - random() * 30, 0.9 + random() * 0.7, 1.5 + random() * 1.5, random() < 0.5 ? '#ffb02e' : '#ff7a2a', -20, true);
}

/** A soft green puff when a berry is eaten. */
export function burstEat(particles, x, y, random) {
  for (let i = 0; i < 6; i += 1) {
    const a = random() * Math.PI * 2;
    const s = 20 + random() * 40;
    spawn(particles, x, y - 10, Math.cos(a) * s, Math.sin(a) * s - 20, 0.4 + random() * 0.2, 2 + random() * 2, '#7fc94b', 0, true);
  }
}

export function stepParticles(particles, dt) {
  for (const p of particles.pool) {
    if (!p.active) continue;
    p.life -= dt;
    if (p.life <= 0) {
      p.active = false;
      continue;
    }
    p.vy += p.gravity * dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.x < 0 || p.x > WORLD.width || p.y < 0 || p.y > WORLD.height) p.active = false;
  }
}
