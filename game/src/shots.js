// The screenshot scenes behind ?shot=day|night|craft|storm. Each one plays the real rules
// forward from a fresh world with a scripted autopilot (walk to the nearest node a need names,
// gather it, craft what the scene needs), so the frame is what real play looks like and the
// same seed always gives the same frame. The clock and the weather are then set where the scene
// needs them; the renderer paints the result.
import { PLAYER, STEP } from './config.js';
import { ACTION_CRAFT_1, ACTION_CRAFT_4, ACTION_GATHER } from './input.js';
import { nearestFire, nearestNode, setTimeOfDay, setWeather, spawnWolvesForShot, stepWorld } from './world.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const NODE_FOR_ITEM = { wood: 'tree', stone: 'rock', berry: 'bush', fiber: 'fiber' };

/** The autopilot's next move and actions for one step, working down `needs` in order. */
function autopilot(state, needs, wantCraft) {
  const p = state.player;
  for (const need of needs) {
    if ((p.inv[need.item] ?? 0) >= need.amount) continue;
    const kind = NODE_FOR_ITEM[need.item];
    const node = nearestNode(state, kind, p.x, p.y, 4000);
    if (!node) continue;
    const dx = node.x - p.x;
    const dy = node.y - p.y;
    const d = Math.hypot(dx, dy);
    const aim = { x: node.x, y: node.y };
    if (d <= PLAYER.gatherRange) return { move: { x: 0, y: 0 }, actions: ACTION_GATHER, aim };
    return { move: { x: dx / d, y: dy / d }, actions: 0, aim };
  }
  // Needs met: craft what the scene asked for, then stand by the fire.
  if (wantCraft && !wantCraft.done) {
    wantCraft.done = true;
    return { move: { x: 0, y: 0 }, actions: wantCraft.action, aim: { x: p.x + Math.cos(p.facing) * 60, y: p.y + Math.sin(p.facing) * 60 } };
  }
  const fire = nearestFire(state, p.x, p.y, 4000, true);
  if (fire) {
    const dx = fire.x - p.x;
    const dy = fire.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d > 90) return { move: { x: dx / d, y: dy / d }, actions: 0, aim: { x: fire.x, y: fire.y } };
  }
  return { move: { x: 0, y: 0 }, actions: 0, aim: null };
}

function runFor(state, seconds, needs, wantCraft) {
  const steps = Math.floor(seconds / STEP);
  for (let i = 0; i < steps; i += 1) {
    const decision = autopilot(state, needs, wantCraft);
    stepWorld(state, STEP, decision.move, false, decision.aim, decision.actions);
    if (state.over) break;
  }
}

function gatherNeeds(state, needs, seconds) {
  runFor(state, seconds, needs, null);
}

/**
 * Set `state` to the named scene and return the screen to draw over it, the best score to show
 * and whether the craft menu is open.
 */
export function stageShot(name, state) {
  if (name === 'day') {
    gatherNeeds(state, [{ item: 'wood', amount: 3 }, { item: 'berry', amount: 3 }], 30);
    return { screen: SCREEN_PLAY, best: 0, craftOpen: false };
  }
  if (name === 'night') {
    gatherNeeds(state, [{ item: 'wood', amount: 5 }, { item: 'stone', amount: 3 }], 40);
    runFor(state, 2, [], { action: ACTION_CRAFT_1, done: false });
    setTimeOfDay(state, 82);
    spawnWolvesForShot(state, 2, false);
    runFor(state, 4, [], null);
    return { screen: SCREEN_PLAY, best: 0, craftOpen: false };
  }
  if (name === 'craft') {
    gatherNeeds(state, [{ item: 'wood', amount: 6 }, { item: 'stone', amount: 3 }, { item: 'fiber', amount: 4 }, { item: 'berry', amount: 3 }], 45);
    setWeather(state, 'clear');
    return { screen: SCREEN_PLAY, best: 0, craftOpen: true };
  }
  if (name === 'storm') {
    gatherNeeds(state, [{ item: 'wood', amount: 12 }, { item: 'stone', amount: 3 }], 50);
    runFor(state, 2, [], { action: ACTION_CRAFT_1, done: false });
    runFor(state, 2, [], { action: ACTION_CRAFT_4, done: false });
    setTimeOfDay(state, 70);
    setWeather(state, 'rain');
    spawnWolvesForShot(state, 3, false);
    runFor(state, 4, [], null);
    return { screen: SCREEN_PLAY, best: 0, craftOpen: false };
  }
  if (name === 'end') {
    // A long night that ends the run: wolves close in while the player has nothing.
    setTimeOfDay(state, 80);
    spawnWolvesForShot(state, 3, true);
    state.player.health = 18;
    state.player.hunger = 12;
    state.player.warmth = 20;
    runFor(state, 25, [], null);
    return { screen: state.over ? SCREEN_OVER : SCREEN_PLAY, best: state.day, craftOpen: false };
  }
  // The title scene: a quiet morning, nothing gathered yet.
  runFor(state, 5, [], null);
  return { screen: SCREEN_TITLE, best: 0, craftOpen: false };
}
