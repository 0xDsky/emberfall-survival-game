// Drawing only: the world's state and the current screen in, pixels out. A camera follows the
// player across a 2560x1440 world; the terrain is painted once to an offscreen canvas. Day and
// night are a darkness layer with light punched out around fires and the player, so a campfire
// really is the difference between seeing and not seeing. The HUD is drawn in the same art as
// the world: warm wood, parchment and ember colours.
import { CRAFT, DAY_LENGTH, FIELD, FIRE, FONT, PALETTE, PHASE, PLAYER, WORLD } from './config.js';
import { darknessAt, isNight, phaseName } from './world.js';
import { canCraft, RECIPE_ORDER } from './crafting.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

const PANEL = { width: 640, top: 150, line: 32, bottom: 64 };
const BAR = { width: 230, height: 15, gap: 8 };

function cachedLabel(prefix) {
  let value = -1;
  let text = '';
  return function label(next) {
    if (next !== value) {
      value = next;
      text = prefix + next;
    }
    return text;
  };
}

export function createRenderer(canvas) {
  const context = canvas.getContext('2d');
  const view = { scale: 1, x: 0, y: 0 };
  const lightCanvas = document.createElement('canvas');
  lightCanvas.width = FIELD.width;
  lightCanvas.height = FIELD.height;
  const light = lightCanvas.getContext('2d');
  let terrainCanvas = null;
  let terrainRef = null;
  const dayLabel = cachedLabel('Day ');
  const killLabel = cachedLabel('');
  const fonts = new Map();
  const rainStreaks = [];
  for (let i = 0; i < 110; i += 1) {
    rainStreaks.push({ x: Math.random() * FIELD.width, y: Math.random() * FIELD.height, speed: 640 + Math.random() * 260 });
  }

  function resize() {
    const ratio = window.devicePixelRatio || 1;
    const width = Math.round(window.innerWidth * ratio);
    const height = Math.round(window.innerHeight * ratio);
    canvas.width = width;
    canvas.height = height;
    view.scale = Math.min(width / FIELD.width, height / FIELD.height);
    view.x = (width - FIELD.width * view.scale) / 2;
    view.y = (height - FIELD.height * view.scale) / 2;
  }

  function text(value, x, y, size, color, align, baseline) {
    if (!fonts.has(size)) fonts.set(size, `${size}px ${FONT}`);
    context.font = fonts.get(size);
    context.fillStyle = color;
    context.textAlign = align;
    context.textBaseline = baseline || 'alphabetic';
    context.fillText(value, x, y);
  }

  function buildTerrain(terrain) {
    terrainCanvas = document.createElement('canvas');
    terrainCanvas.width = WORLD.width;
    terrainCanvas.height = WORLD.height;
    const g = terrainCanvas.getContext('2d');
    g.fillStyle = PALETTE.grassA;
    g.fillRect(0, 0, WORLD.width, WORLD.height);
    for (const patch of terrain.patches) {
      g.fillStyle = patch.kind === 0 ? PALETTE.grassB : PALETTE.grassC;
      g.globalAlpha = 0.5;
      g.beginPath();
      g.arc(patch.x, patch.y, patch.r, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
    // A dirt clearing where the survivor wakes.
    g.fillStyle = PALETTE.dirt;
    g.globalAlpha = 0.4;
    g.beginPath();
    g.arc(WORLD.width / 2, WORLD.height / 2, 110, 0, Math.PI * 2);
    g.fill();
    g.globalAlpha = 1;
    // The pond.
    const pond = terrain.pond;
    g.fillStyle = PALETTE.pondDeep;
    g.beginPath();
    g.arc(pond.x, pond.y, pond.r, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PALETTE.pond;
    g.beginPath();
    g.arc(pond.x, pond.y, pond.r - 14, 0, Math.PI * 2);
    g.fill();
    g.strokeStyle = 'rgba(220, 240, 255, 0.35)';
    g.lineWidth = 3;
    g.beginPath();
    g.arc(pond.x, pond.y, pond.r - 30, 0.4, 2.2);
    g.stroke();
    for (const pebble of terrain.pebbles) {
      g.fillStyle = 'rgba(0, 0, 0, 0.18)';
      g.beginPath();
      g.arc(pebble.x, pebble.y, pebble.r, 0, Math.PI * 2);
      g.fill();
    }
    for (const flower of terrain.flowers) {
      g.fillStyle = flower.kind === 0 ? PALETTE.flower : PALETTE.flowerB;
      g.beginPath();
      g.arc(flower.x, flower.y, 3, 0, Math.PI * 2);
      g.fill();
      g.fillStyle = 'rgba(255,255,255,0.7)';
      g.beginPath();
      g.arc(flower.x - 1, flower.y - 1, 1.2, 0, Math.PI * 2);
      g.fill();
    }
  }

  function cameraFor(player) {
    const cx = Math.min(WORLD.width - FIELD.width / 2, Math.max(FIELD.width / 2, player.x));
    const cy = Math.min(WORLD.height - FIELD.height / 2, Math.max(FIELD.height / 2, player.y));
    return { x: cx - FIELD.width / 2, y: cy - FIELD.height / 2 };
  }

  function drawTree(g, node, time) {
    const sway = Math.sin(time * 0.9 + node.phase) * 0.03;
    g.save();
    g.translate(node.x, node.y);
    g.rotate(sway);
    g.fillStyle = PALETTE.trunk;
    g.fillRect(-4, -6, 8, 22);
    g.fillStyle = PALETTE.leafC;
    g.beginPath();
    g.arc(0, -26, 24, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PALETTE.leafA;
    g.beginPath();
    g.arc(-12, -16, 18, 0, Math.PI * 2);
    g.arc(12, -16, 18, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PALETTE.leafB;
    g.beginPath();
    g.arc(0, -34, 15, 0, Math.PI * 2);
    g.fill();
    g.restore();
    if (node.hits < node.maxHits) {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(node.x - 16, node.y - 52, 32, 5);
      g.fillStyle = '#e8a13c';
      g.fillRect(node.x - 16, node.y - 52, 32 * (node.hits / node.maxHits), 5);
    }
  }

  function drawRock(g, node) {
    g.fillStyle = PALETTE.rockDark;
    g.beginPath();
    g.moveTo(node.x - 22, node.y + 10);
    g.lineTo(node.x - 14, node.y - 14);
    g.lineTo(node.x + 6, node.y - 20);
    g.lineTo(node.x + 22, node.y - 2);
    g.lineTo(node.x + 16, node.y + 12);
    g.closePath();
    g.fill();
    g.fillStyle = PALETTE.rock;
    g.beginPath();
    g.moveTo(node.x - 14, node.y - 12);
    g.lineTo(node.x + 6, node.y - 18);
    g.lineTo(node.x + 18, node.y - 2);
    g.lineTo(node.x - 2, node.y + 4);
    g.closePath();
    g.fill();
    if (node.hits < node.maxHits) {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(node.x - 16, node.y - 30, 32, 5);
      g.fillStyle = '#e8a13c';
      g.fillRect(node.x - 16, node.y - 30, 32 * (node.hits / node.maxHits), 5);
    }
  }

  function drawBush(g, node) {
    g.fillStyle = PALETTE.bushLeaf;
    g.beginPath();
    g.arc(node.x - 10, node.y - 4, 13, 0, Math.PI * 2);
    g.arc(node.x + 10, node.y - 4, 13, 0, Math.PI * 2);
    g.arc(node.x, node.y - 12, 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PALETTE.berry;
    const spots = [[-10, -8], [4, -14], [12, -4], [-2, -2]];
    for (const [sx, sy] of spots) {
      g.beginPath();
      g.arc(node.x + sx, node.y + sy, 3.4, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawFiber(g, node, time) {
    const sway = Math.sin(time * 1.4 + node.phase) * 3;
    g.strokeStyle = PALETTE.fiber;
    g.lineWidth = 2.5;
    g.beginPath();
    for (let i = -1; i <= 1; i += 1) {
      g.moveTo(node.x + i * 7, node.y + 6);
      g.quadraticCurveTo(node.x + i * 7 + sway, node.y - 8, node.x + i * 9 + sway * 1.4, node.y - 16);
    }
    g.stroke();
  }

  function drawCampfire(g, fire, time) {
    const flick = 0.85 + Math.sin(time * 11 + fire.x) * 0.1 + Math.sin(time * 23 + fire.y) * 0.05;
    const lit = fire.burnLeft > 0;
    g.fillStyle = PALETTE.rockDark;
    for (let i = 0; i < 7; i += 1) {
      const a = (i / 7) * Math.PI * 2;
      g.beginPath();
      g.arc(fire.x + Math.cos(a) * 22, fire.y + Math.sin(a) * 16, 5, 0, Math.PI * 2);
      g.fill();
    }
    g.strokeStyle = PALETTE.trunk;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(fire.x - 12, fire.y + 8);
    g.lineTo(fire.x + 12, fire.y - 6);
    g.moveTo(fire.x + 12, fire.y + 8);
    g.lineTo(fire.x - 12, fire.y - 6);
    g.stroke();
    if (lit) {
      g.fillStyle = PALETTE.fireOut;
      g.beginPath();
      g.moveTo(fire.x - 11 * flick, fire.y + 4);
      g.quadraticCurveTo(fire.x - 8, fire.y - 22 * flick, fire.x, fire.y - 26 * flick);
      g.quadraticCurveTo(fire.x + 8, fire.y - 22 * flick, fire.x + 11 * flick, fire.y + 4);
      g.closePath();
      g.fill();
      g.fillStyle = PALETTE.fireMid;
      g.beginPath();
      g.moveTo(fire.x - 7 * flick, fire.y + 4);
      g.quadraticCurveTo(fire.x - 5, fire.y - 14 * flick, fire.x, fire.y - 18 * flick);
      g.quadraticCurveTo(fire.x + 5, fire.y - 14 * flick, fire.x + 7 * flick, fire.y + 4);
      g.closePath();
      g.fill();
      g.fillStyle = PALETTE.fireCore;
      g.beginPath();
      g.arc(fire.x, fire.y - 2, 4.5 * flick, 0, Math.PI * 2);
      g.fill();
    } else {
      g.fillStyle = 'rgba(120, 110, 100, 0.8)';
      g.beginPath();
      g.arc(fire.x, fire.y, 7, 0, Math.PI * 2);
      g.fill();
    }
  }

  function drawWall(g, wall) {
    g.fillStyle = PALETTE.wall;
    g.fillRect(wall.x - 34, wall.y - 4, 68, 8);
    g.fillStyle = PALETTE.wallSpike;
    for (let i = -2; i <= 2; i += 1) {
      const x = wall.x + i * 14;
      g.beginPath();
      g.moveTo(x - 5, wall.y - 2);
      g.lineTo(x, wall.y - 22);
      g.lineTo(x + 5, wall.y - 2);
      g.closePath();
      g.fill();
    }
  }

  function drawWolf(g, c, time, night) {
    const bob = Math.sin(c.walkPhase) * 2;
    const moving = c.state === 'chase';
    g.save();
    g.translate(c.x, c.y + (moving ? bob : 0));
    g.fillStyle = PALETTE.wolfDark;
    g.beginPath();
    g.ellipse(0, 0, 20, 11, 0, 0, Math.PI * 2);
    g.fill();
    const face = Math.atan2(0, 1);
    void face;
    g.fillStyle = PALETTE.wolf;
    g.beginPath();
    g.arc(16, -4, 9, 0, Math.PI * 2);
    g.fill();
    g.beginPath();
    g.moveTo(10, -10);
    g.lineTo(12, -19);
    g.lineTo(17, -11);
    g.moveTo(18, -12);
    g.lineTo(21, -20);
    g.lineTo(24, -11);
    g.fill();
    g.strokeStyle = PALETTE.wolfDark;
    g.lineWidth = 4;
    g.beginPath();
    g.moveTo(-18, -2);
    g.quadraticCurveTo(-28, -8, -26, -14);
    g.stroke();
    g.strokeStyle = PALETTE.wolf;
    g.lineWidth = 3;
    const legSwing = moving ? Math.sin(c.walkPhase) * 4 : 0;
    g.beginPath();
    g.moveTo(-10, 8);
    g.lineTo(-10 + legSwing, 16);
    g.moveTo(10, 8);
    g.lineTo(10 - legSwing, 16);
    g.stroke();
    if (night) {
      g.fillStyle = PALETTE.wolfEye;
      g.beginPath();
      g.arc(19, -6, 1.8, 0, Math.PI * 2);
      g.arc(15, -7, 1.8, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
    if (c.health < c.maxHealth) {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(c.x - 16, c.y - 32, 32, 4);
      g.fillStyle = '#d94848';
      g.fillRect(c.x - 16, c.y - 32, 32 * (c.health / c.maxHealth), 4);
    }
  }

  function drawStalker(g, c, time) {
    const waver = Math.sin(time * 2 + c.x) * 3;
    g.save();
    g.translate(c.x + waver, c.y);
    g.globalAlpha = 0.9;
    g.fillStyle = PALETTE.stalker;
    g.beginPath();
    g.moveTo(-12, 20);
    g.quadraticCurveTo(-16, -10, -6, -24);
    g.quadraticCurveTo(0, -30, 6, -24);
    g.quadraticCurveTo(16, -10, 12, 20);
    g.quadraticCurveTo(0, 14, -12, 20);
    g.fill();
    g.fillStyle = PALETTE.stalkerEye;
    g.beginPath();
    g.arc(-4, -16, 2.4, 0, Math.PI * 2);
    g.arc(5, -16, 2.4, 0, Math.PI * 2);
    g.fill();
    g.restore();
    if (c.health < c.maxHealth) {
      g.fillStyle = 'rgba(0,0,0,0.5)';
      g.fillRect(c.x - 18, c.y - 38, 36, 4);
      g.fillStyle = '#c94bff';
      g.fillRect(c.x - 18, c.y - 38, 36 * (c.health / c.maxHealth), 4);
    }
  }

  function drawPlayer(g, player, time) {
    const bob = player.moving ? Math.sin(player.walkPhase) * 2 : 0;
    const blink = player.invulnerable > 0 && Math.floor(player.invulnerable * 10) % 2 === 0;
    if (blink) return;
    g.save();
    g.translate(player.x, player.y + bob);
    // Torch glow at the player's feet when lit.
    if (player.torch) {
      const grad = g.createRadialGradient(0, 0, 6, 0, 0, 70);
      grad.addColorStop(0, 'rgba(255, 176, 46, 0.28)');
      grad.addColorStop(1, 'rgba(255, 176, 46, 0)');
      g.fillStyle = grad;
      g.beginPath();
      g.arc(0, 0, 70, 0, Math.PI * 2);
      g.fill();
    }
    // Cloak.
    g.fillStyle = PALETTE.playerCloak;
    g.beginPath();
    g.moveTo(-13, 14);
    g.quadraticCurveTo(-15, -6, -7, -12);
    g.quadraticCurveTo(0, -16, 7, -12);
    g.quadraticCurveTo(15, -6, 13, 14);
    g.quadraticCurveTo(0, 18, -13, 14);
    g.fill();
    // Hood and face.
    g.fillStyle = PALETTE.playerHood;
    g.beginPath();
    g.arc(0, -14, 10, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = PALETTE.playerSkin;
    g.beginPath();
    g.arc(Math.cos(player.facing) * 3, -14 + Math.sin(player.facing) * 3, 5.5, 0, Math.PI * 2);
    g.fill();
    // Boots.
    g.fillStyle = PALETTE.playerBoot;
    g.fillRect(-9, 12, 6, 5);
    g.fillRect(3, 12, 6, 5);
    // Spear, held toward the facing.
    if (player.spear) {
      const sx = Math.cos(player.facing);
      const sy = Math.sin(player.facing);
      g.strokeStyle = '#8a6a3a';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(-sx * 10, -sy * 10);
      g.lineTo(sx * 30, sy * 30);
      g.stroke();
      g.fillStyle = '#d8d8d8';
      g.beginPath();
      g.moveTo(sx * 30, sy * 30);
      g.lineTo(sx * 38 - sy * 4, sy * 38 + sx * 4);
      g.lineTo(sx * 38 + sy * 4, sy * 38 - sx * 4);
      g.closePath();
      g.fill();
    }
    // Torch in the off hand.
    if (player.torch) {
      const tx = -Math.sin(player.facing);
      const ty = Math.cos(player.facing);
      g.strokeStyle = '#5d4126';
      g.lineWidth = 3;
      g.beginPath();
      g.moveTo(tx * 12, ty * 12);
      g.lineTo(tx * 22, ty * 22);
      g.stroke();
      g.fillStyle = PALETTE.fireCore;
      g.beginPath();
      g.arc(tx * 24, ty * 24 - 3, 4 + Math.sin(time * 12) * 1, 0, Math.PI * 2);
      g.fill();
    }
    g.restore();
  }

  function drawAttackArc(g, attack) {
    const alpha = Math.max(0, attack.ttl / 0.18);
    g.save();
    g.globalAlpha = alpha * 0.75;
    g.fillStyle = '#fff2c9';
    g.beginPath();
    g.moveTo(attack.x, attack.y);
    g.arc(attack.x, attack.y, attack.range, attack.angle - 0.95, attack.angle + 0.95);
    g.closePath();
    g.fill();
    g.restore();
  }

  function drawParticles(g, particles) {
    for (const p of particles.pool) {
      if (!p.active) continue;
      g.globalAlpha = Math.max(0, p.life / p.maxLife);
      g.fillStyle = p.color;
      g.beginPath();
      g.arc(p.x, p.y, p.size, 0, Math.PI * 2);
      g.fill();
    }
    g.globalAlpha = 1;
  }

  function drawLighting(cam, state) {
    const dark = darknessAt(state.time);
    light.setTransform(1, 0, 0, 1, 0, 0);
    light.clearRect(0, 0, FIELD.width, FIELD.height);
    if (dark <= 0.01) return;
    light.fillStyle = `rgba(6, 10, 30, ${dark})`;
    light.fillRect(0, 0, FIELD.width, FIELD.height);
    light.globalCompositeOperation = 'destination-out';
    function hole(wx, wy, radius, strength) {
      const sx = wx - cam.x;
      const sy = wy - cam.y;
      if (sx < -radius || sx > FIELD.width + radius || sy < -radius || sy > FIELD.height + radius) return;
      const grad = light.createRadialGradient(sx, sy, 8, sx, sy, radius);
      grad.addColorStop(0, `rgba(0,0,0,${strength})`);
      grad.addColorStop(0.6, `rgba(0,0,0,${strength * 0.55})`);
      grad.addColorStop(1, 'rgba(0,0,0,0)');
      light.fillStyle = grad;
      light.beginPath();
      light.arc(sx, sy, radius, 0, Math.PI * 2);
      light.fill();
    }
    for (const s of state.structures) {
      if (s.kind === 'campfire' && s.burnLeft > 0) {
        const flick = 0.92 + Math.sin(state.time * 9 + s.x) * 0.08;
        hole(s.x, s.y, FIRE.lightRadius * flick, 0.96);
      }
    }
    const p = state.player;
    hole(p.x, p.y, p.torch ? 210 : 110, 0.85);
    light.globalCompositeOperation = 'source-over';
  }

  function drawRain(dt) {
    context.save();
    context.strokeStyle = PALETTE.rain;
    context.lineWidth = 1.5;
    context.beginPath();
    for (const drop of rainStreaks) {
      drop.y += drop.speed * dt;
      drop.x += drop.speed * 0.22 * dt;
      if (drop.y > FIELD.height + 20) {
        drop.y = -20;
        drop.x = Math.random() * FIELD.width;
      }
      if (drop.x > FIELD.width + 20) drop.x = -20;
      context.moveTo(drop.x, drop.y);
      context.lineTo(drop.x - 5, drop.y + 16);
    }
    context.stroke();
    context.restore();
  }

  function drawFog(dt) {
    context.save();
    context.fillStyle = PALETTE.fog;
    const t = performance.now() / 1000;
    for (let i = 0; i < 5; i += 1) {
      const fx = ((t * 12 + i * 340) % (FIELD.width + 500)) - 250;
      const fy = 90 + i * 130;
      context.beginPath();
      context.ellipse(fx, fy, 260, 55, 0, 0, Math.PI * 2);
      context.fill();
    }
    context.restore();
  }

  function bar(x, y, width, frac, color, label, valueText) {
    // Label and value on a line above the bar, so neither ever touches the next bar.
    text(label, x, y, 13, PALETTE.text, 'left', 'top');
    text(valueText, x + width, y, 13, PALETTE.text, 'right', 'top');
    const barY = y + 16;
    context.fillStyle = PALETTE.barBack;
    context.fillRect(x, barY, width, BAR.height);
    context.fillStyle = color;
    context.fillRect(x, barY, width * Math.max(0, Math.min(1, frac)), BAR.height);
    context.strokeStyle = 'rgba(0,0,0,0.6)';
    context.strokeRect(x + 0.5, barY + 0.5, width, BAR.height);
  }

  function drawHud(state, screen, craftOpen) {
    const p = state.player;
    context.textBaseline = 'top';
    const bx = 22;
    let by = 18;
    bar(bx, by, BAR.width, p.health / 100, PALETTE.health, 'Health', `${Math.ceil(p.health)}`);
    by += BAR.height + 16 + 10;
    bar(bx, by, BAR.width, p.hunger / 100, PALETTE.hunger, 'Hunger', `${Math.ceil(p.hunger)}`);
    by += BAR.height + 16 + 10;
    bar(bx, by, BAR.width, p.warmth / 100, PALETTE.warmth, 'Warmth', `${Math.ceil(p.warmth)}`);
    // Day dial: sun and moon on an arc.
    const cx = FIELD.width / 2;
    const cy = 40;
    context.fillStyle = '#2e3442';
    context.beginPath();
    context.arc(cx, cy, 34, 0, Math.PI * 2);
    context.fill();
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.stroke();
    // The sun (by day) and the moon (by night) arc over the top of the dial, left to right,
    // as the day runs: dawn on the left horizon, noon at the top, dusk on the right.
    const dayFrac = isNight(state.time) ? (state.time - PHASE.night[0]) / (DAY_LENGTH - PHASE.night[0]) : state.time / PHASE.night[0];
    const ang = Math.PI + dayFrac * Math.PI;
    const sx = cx + Math.cos(ang) * 22;
    const sy = cy + Math.sin(ang) * 22;
    const night = isNight(state.time);
    context.fillStyle = night ? '#e8e4d8' : '#ffd23e';
    context.beginPath();
    context.arc(sx, sy, 9, 0, Math.PI * 2);
    context.fill();
    if (night) {
      context.fillStyle = 'rgba(6,10,30,0.7)';
      context.beginPath();
      context.arc(sx - 4, sy - 2, 7, 0, Math.PI * 2);
      context.fill();
    }
    text(dayLabel(state.day), cx, cy + 44, 20, PALETTE.text, 'center', 'top');
    text(phaseName(state.time), cx, cy + 66, 14, PALETTE.muted, 'center', 'top');
    // Right: weather, score.
    const rx = FIELD.width - 22;
    const weatherName = state.weather === 'rain' ? 'Rain' : state.weather === 'fog' ? 'Fog' : 'Clear';
    text(weatherName, rx, 18, 18, PALETTE.text, 'right', 'top');
    const feel = p.warmth < 25 ? 'Freezing' : p.warmth < 55 ? 'Cold' : p.hunger < 25 ? 'Starving' : 'Steady';
    text(feel, rx, 42, 14, PALETTE.muted, 'right', 'top');
    text(`Days ${state.day}   Kills ${state.score.kills}   Gathered ${state.score.gathered}`, rx, 64, 14, PALETTE.text, 'right', 'top');
    // Inventory bar.
    const slots = [
      { key: 'wood', name: 'Wood', color: '#8a6a3a' },
      { key: 'stone', name: 'Stone', color: '#8d9299' },
      { key: 'berry', name: 'Berry', color: '#c93b4a' },
      { key: 'fiber', name: 'Fiber', color: '#a8b545' },
      { key: 'cooked', name: 'Cooked', color: '#e86a2a' },
      { key: 'spear', name: 'Spear', color: '#d8c9a3', equipped: p.spear },
      { key: 'torch', name: 'Torch', color: '#ffd23e', equipped: p.torch },
    ];
    const slotW = 74;
    const slotH = 52;
    const totalW = slots.length * slotW + (slots.length - 1) * 6;
    let sx0 = (FIELD.width - totalW) / 2;
    const sy0 = FIELD.height - slotH - 14;
    for (const slot of slots) {
      context.fillStyle = slot.equipped ? 'rgba(232, 161, 60, 0.35)' : PALETTE.barBack;
      context.fillRect(sx0, sy0, slotW, slotH);
      context.strokeStyle = slot.equipped ? '#e8a13c' : 'rgba(0,0,0,0.6)';
      context.strokeRect(sx0 + 0.5, sy0 + 0.5, slotW, slotH);
      context.fillStyle = slot.color;
      context.beginPath();
      context.arc(sx0 + 16, sy0 + 16, 7, 0, Math.PI * 2);
      context.fill();
      const count = slot.key === 'spear' ? (p.spear ? 1 : 0) : slot.key === 'torch' ? (p.torch ? 1 : 0) : p.inv[slot.key];
      text(String(count), sx0 + slotW - 8, sy0 + 6, 18, PALETTE.text, 'right', 'top');
      text(slot.name, sx0 + slotW / 2, sy0 + 32, 12, PALETTE.muted, 'center', 'top');
      sx0 += slotW + 6;
    }
    // Toasts.
    let ty = 120;
    for (const m of state.messages) {
      context.globalAlpha = Math.min(1, m.ttl);
      text(m.text, FIELD.width / 2, ty, 17, PALETTE.text, 'center', 'top');
      context.globalAlpha = 1;
      ty += 24;
    }
    // Controls hint, just above the inventory bar so it never touches a slot label.
    text('WASD move · Mouse aim · Click/Space attack · E gather · F eat · C craft · P pause', FIELD.width / 2, sy0 - 8, 13, PALETTE.muted, 'center', 'bottom');
    if (craftOpen) drawCraftMenu(state);
    if (screen === SCREEN_TITLE) {
      // Title is drawn by drawPanel below, over the world.
    }
  }

  function drawCraftMenu(state) {
    const p = state.player;
    const nearFire = state.structures.some((s) => s.kind === 'campfire' && s.burnLeft > 0 && Math.hypot(s.x - p.x, s.y - p.y) < FIRE.warmthRadius);
    const x = FIELD.width - 330;
    const y = 110;
    const w = 308;
    const rowH = 46;
    const h = 34 + RECIPE_ORDER.length * rowH + 12;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, w, h);
    context.strokeStyle = PALETTE.panelEdge;
    context.strokeRect(x + 0.5, y + 0.5, w, h);
    text('Craft  (1-5)', x + 14, y + 10, 18, PALETTE.text, 'left', 'top');
    RECIPE_ORDER.forEach((key, i) => {
      const recipe = CRAFT[key];
      const ok = canCraft(p, key, nearFire);
      const ry = y + 38 + i * rowH;
      const parts = Object.keys(recipe)
        .filter((k) => k !== 'name' && k !== 'desc' && k !== 'needsFire')
        .map((k) => `${recipe[k]} ${k}`)
        .join(' + ');
      context.fillStyle = ok ? '#e8a13c' : 'rgba(255,255,255,0.25)';
      context.fillRect(x + 12, ry + 4, 14, 14);
      text(`${i + 1}. ${recipe.name}`, x + 34, ry, 16, ok ? PALETTE.text : PALETTE.muted, 'left', 'top');
      text(parts, x + w - 12, ry, 14, ok ? PALETTE.text : PALETTE.muted, 'right', 'top');
      text(recipe.desc + (recipe.needsFire && !nearFire ? '  (needs fire)' : ''), x + 34, ry + 21, 13, PALETTE.muted, 'left', 'top');
    });
  }

  function drawPanel(title, lines, prompt) {
    const height = PANEL.top + lines.length * PANEL.line + PANEL.bottom;
    const x = (FIELD.width - PANEL.width) / 2;
    const y = (FIELD.height - height) / 2;
    context.fillStyle = PALETTE.panel;
    context.fillRect(x, y, PANEL.width, height);
    context.strokeStyle = PALETTE.panelEdge;
    context.lineWidth = 2;
    context.strokeRect(x + 1, y + 1, PANEL.width - 2, height - 2);
    text(title, FIELD.width / 2, y + 62, 44, PALETTE.text, 'center', 'alphabetic');
    for (let index = 0; index < lines.length; index += 1) {
      text(lines[index], FIELD.width / 2, y + PANEL.top + index * PANEL.line, 20, PALETTE.muted, 'center', 'alphabetic');
    }
    text(prompt, FIELD.width / 2, y + height - 34, 20, '#f2c94c', 'center', 'alphabetic');
  }

  function draw(state, screen, best, craftOpen, dt) {
    if (!terrainCanvas || terrainRef !== state.terrain) {
      terrainRef = state.terrain;
      buildTerrain(state.terrain);
    }
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.fillStyle = PALETTE.backdrop;
    context.fillRect(0, 0, canvas.width, canvas.height);
    const cam = cameraFor(state.player);
    context.setTransform(view.scale, 0, 0, view.scale, view.x - cam.x * view.scale, view.y - cam.y * view.scale);
    context.drawImage(terrainCanvas, 0, 0);
    // Structures under the living things.
    for (const s of state.structures) {
      if (s.kind === 'campfire') drawCampfire(context, s, state.time);
      else drawWall(context, s);
    }
    for (const node of state.nodes) {
      if (!node.active) continue;
      if (node.kind === 'tree') drawTree(context, node, state.time);
      else if (node.kind === 'rock') drawRock(context, node);
      else if (node.kind === 'bush') drawBush(context, node);
      else drawFiber(context, node, state.time);
    }
    const night = isNight(state.time);
    for (const c of state.creatures) {
      if (c.kind === 'stalker') drawStalker(context, c, state.time);
      else drawWolf(context, c, state.time, night);
    }
    drawPlayer(context, state.player, state.time);
    if (state.lastAttack) drawAttackArc(context, state.lastAttack);
    drawParticles(context, state.particles);
    // Night falls over the world, then light is punched out of it.
    drawLighting(cam, state);
    context.setTransform(view.scale, 0, 0, view.scale, view.x, view.y);
    context.drawImage(lightCanvas, 0, 0, FIELD.width, FIELD.height);
    // Weather, in screen space.
    if (state.weather === 'rain') drawRain(dt);
    else if (state.weather === 'fog') drawFog(dt);
    if (screen === SCREEN_TITLE) {
      drawHud(state, screen, false);
      drawPanel('EMBERFALL', ['A lone survivor. A hollow that hunts at night.', 'Gather wood, stone, berries and fiber.', 'Build a fire, craft a spear, and see the dawn.', `Best run: ${best} day${best === 1 ? '' : 's'}`], 'Press Space or click to start');
      return;
    }
    drawHud(state, screen, craftOpen);
    if (screen === SCREEN_PAUSED) drawPanel('Paused', ['The hollow waits for you.'], 'Press P to resume');
    else if (screen === SCREEN_OVER) {
      drawPanel('The hollow claims another', [`You survived ${state.day} day${state.day === 1 ? '' : 's'} · ${state.score.kills} wolves driven off · ${state.score.gathered} gathered`, `Best run: ${best} day${best === 1 ? '' : 's'}`], 'Press Space or click to try again');
    }
  }

  resize();
  window.addEventListener('resize', resize);
  return {
    draw,
    /** A mouse position in CSS pixels, to a point in the world (for aiming). */
    screenToWorld(x, y, player) {
      const ratio = window.devicePixelRatio || 1;
      const cam = cameraFor(player);
      return {
        x: ((x * ratio - view.x) / view.scale) + cam.x,
        y: ((y * ratio - view.y) / view.scale) + cam.y,
      };
    },
  };
}
