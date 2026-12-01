// Boot and the one loop: input is read every frame, the world advances in fixed 1/60 s steps
// (several in a slow frame, none in a fast one), and the renderer paints what is there. The game
// moves between four screens: title, play, paused and game over. The craft menu opens over play.
//
// ?seed=N fixes the world. ?shot=day|night|craft|storm|end (with &seed=N) stages that scene
// instead of running the loop, paints it twice and sets window.__shotReady for a screenshot.
import { BEST_KEY, STEP } from './config.js';
import { createRandom } from './random.js';
import {
  EVENT_ATTACK,
  EVENT_CRAFT,
  EVENT_DAY,
  EVENT_EAT,
  EVENT_GATHER,
  EVENT_HIT,
  EVENT_KILL,
  EVENT_OVER,
  EVENT_WOLF,
  createWorld,
  stepWorld,
} from './world.js';
import {
  ACTION_ATTACK,
  ACTION_CRAFT_1,
  ACTION_CRAFT_2,
  ACTION_CRAFT_3,
  ACTION_CRAFT_4,
  ACTION_CRAFT_5,
  ACTION_CRAFT_MENU,
  ACTION_CONFIRM,
  ACTION_EAT,
  ACTION_GATHER,
  ACTION_MUTE,
  ACTION_PAUSE,
  createInput,
} from './input.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';
import { createAudio } from './audio.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;
const CRAFT_ACTIONS = ACTION_CRAFT_1 | ACTION_CRAFT_2 | ACTION_CRAFT_3 | ACTION_CRAFT_4 | ACTION_CRAFT_5;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const audio = createAudio();
let world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best score then lasts this visit only.
  }
}

function runShot(name) {
  const scene = stageShot(name, world);
  let painted = 0;
  function paint() {
    renderer.draw(world, scene.screen, scene.best, scene.craftOpen, 1 / 60);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  const input = createInput(canvas);
  let screen = SCREEN_TITLE;
  let best = readBest();
  let craftOpen = false;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each hit.
  function announce(message) {
    status.textContent = message;
  }

  function startGame() {
    world = createWorld(createRandom(Math.floor(Math.random() * 4294967296)));
    accumulator = 0;
    craftOpen = false;
    screen = SCREEN_PLAY;
    announce('Playing. Gather wood, stone, berries and fiber. Build a fire before night.');
  }

  function endGame() {
    screen = SCREEN_OVER;
    if (world.day > best) {
      best = world.day;
      saveBest(best);
    }
    announce(`The hollow claims another. You survived ${world.day} day${world.day === 1 ? '' : 's'}. Best ${best}.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_MUTE) audio.toggleMute();
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      audio.unlock();
      startGame();
      return 0;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      craftOpen = false;
      announce('Paused.');
      return 0;
    }
    if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
      return 0;
    }
    if (screen !== SCREEN_PLAY) return 0;
    if (actions & ACTION_CRAFT_MENU) craftOpen = !craftOpen;
    // Everything else is for the world: attack, gather, eat and the craft number keys.
    return actions & (ACTION_ATTACK | ACTION_GATHER | ACTION_EAT | CRAFT_ACTIONS);
  }

  function playSounds(events) {
    if (events & EVENT_DAY) audio.dawn();
    if (events & EVENT_WOLF) audio.wolf();
    if (events & EVENT_HIT) audio.hurt();
    if (events & EVENT_GATHER) audio.chop();
    if (events & EVENT_ATTACK) {
      audio.swing();
      if (world.lastAttack && world.lastAttack.hit) audio.hit();
    }
    if (events & EVENT_KILL) audio.hit();
    if (events & EVENT_EAT) audio.eat();
    if (events & EVENT_CRAFT) audio.craft();
    if (events & EVENT_OVER) audio.gameOver();
  }

  function step(worldActions) {
    if (screen === SCREEN_TITLE) return;
    const move = input.direction();
    const mouse = input.mouse();
    const aim = mouse.inside ? renderer.screenToWorld(mouse.x, mouse.y, world.player) : null;
    if (screen !== SCREEN_PLAY) return;
    const events = stepWorld(world, STEP, move, input.sprinting(), aim, worldActions);
    playSounds(events);
    if (events & EVENT_OVER) endGame();
    else if (events & EVENT_HIT) announce(world.player.health <= 25 ? 'Hurt badly. Find safety.' : `Hit. Health ${Math.ceil(world.player.health)}.`);
    else if (events & EVENT_DAY) announce(`Day ${world.day}.`);
  }

  function frame(now) {
    requestAnimationFrame(frame);
    const dt = Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    // Input is read every frame, on every screen, so a press on the title screen starts
    // the game and a press while paused resumes it. The one-shot actions go to the first
    // step of the frame only; later steps in a slow frame get none.
    let worldActions = handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      accumulator += dt;
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step(worldActions);
        worldActions = 0;
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world, screen, best, craftOpen, dt);
  }

  // Leaving the tab pauses a running game rather than letting wolves hunt unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      craftOpen = false;
      announce('Paused.');
    }
  });

  announce('Emberfall. Press Space or click to start.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
