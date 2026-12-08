// Boot and the one loop: input is read every frame, the world advances in
// fixed 1/60 s steps (several in a slow frame, none in a fast one), and the
// renderer paints what is there. The game moves between four screens:
// title, play, paused and full time.
//
// ?seed=N fixes the match's random turns. ?shot=start|play|goal|end (with
// &seed=N) stages that scene instead of running the loop, paints it twice
// and sets window.__shotReady for a screenshot.

import { FIELD, STEP } from './config.js';
import { createRandom } from './random.js';
import { createWorld, EVENT_END, EVENT_GOAL, EVENT_KICK, EVENT_SAVE } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_SHOOT, createInput } from './input.js';
import { createSounds } from './sound.js';
import { createRenderer, SCREEN_OVER, SCREEN_PAUSED, SCREEN_PLAY, SCREEN_TITLE } from './render.js';
import { stageShot } from './shots.js';

/** The longest frame the loop catches up on; a longer stall (a hidden tab) is dropped, not replayed. */
const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const sounds = createSounds();

/** Undo the renderer's letterbox: a pointer in page pixels to a field point. */
function toField(px, py, rectW, rectH) {
  const scale = Math.min(rectW / FIELD.width, rectH / FIELD.height);
  const ox = (rectW - FIELD.width * scale) / 2;
  const oy = (rectH - FIELD.height * scale) / 2;
  return { x: (px - ox) / scale, y: (py - oy) / scale };
}

const input = createInput(canvas, toField);

function runShot(name) {
  const scene = stageShot(name, world, createRandom(seed));
  let painted = 0;
  function paint() {
    renderer.draw(world.state, scene.screen);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  let screen = SCREEN_TITLE;
  let accumulator = 0;
  let last = performance.now();

  // Screen readers (and anyone watching the page's text) hear the screen changes and each goal.
  function announce(message) {
    status.textContent = message;
  }

  function startMatch() {
    world.reset();
    accumulator = 0;
    screen = SCREEN_PLAY;
    sounds.whistle(false);
    announce('Playing. Sunset Strikers against Harbor Rovers, two minutes.');
  }

  function endMatch() {
    screen = SCREEN_OVER;
    sounds.whistle(true);
    const s = world.state.score;
    announce(s[0] > s[1] ? `Full time. Sunset Strikers win ${s[0]} ${s[1]}.`
      : s[0] < s[1] ? `Full time. Harbor Rovers win ${s[1]} ${s[0]}.`
      : `Full time. A ${s[0]} all draw.`);
  }

  function handleActions() {
    const actions = input.takeActions();
    const click = input.takeClick();
    if (actions & ACTION_RESTART) {
      startMatch();
      return;
    }
    if (actions & ACTION_CONFIRM && (screen === SCREEN_TITLE || screen === SCREEN_OVER)) {
      startMatch();
      return;
    }
    if (actions & ACTION_PAUSE && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    } else if (actions & (ACTION_PAUSE | ACTION_CONFIRM) && screen === SCREEN_PAUSED) {
      screen = SCREEN_PLAY;
      announce('Playing.');
    }
    // A click during play is a shot aimed at the pointer; Space shoots at goal.
    if (screen === SCREEN_PLAY && (actions & ACTION_SHOOT)) {
      pendingShot = click ? { tx: click.x, ty: click.y } : { tx: null, ty: null };
    }
  }

  let pendingShot = null;

  function step() {
    if (screen === SCREEN_TITLE) {
      // The title's backdrop plays on, but the clock stands still.
      world.step(STEP, { mx: 0, my: 0, shoot: false, tx: null, ty: null }, true);
      return;
    }
    const dir = input.direction();
    const shot = pendingShot;
    pendingShot = null;
    const events = world.step(STEP, {
      mx: dir.mx,
      my: dir.my,
      shoot: shot !== null,
      tx: shot?.tx ?? null,
      ty: shot?.ty ?? null,
    });
    if (events & EVENT_GOAL) {
      sounds.goal();
      const s = world.state.score;
      announce(`Goal! ${s[0]} ${s[1]}.`);
    }
    if (events & EVENT_KICK) sounds.kick();
    if (events & EVENT_SAVE) sounds.save();
    if (events & EVENT_END) endMatch();
  }

  function frame(now) {
    requestAnimationFrame(frame);
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === SCREEN_TITLE || screen === SCREEN_PLAY) {
      while (accumulator >= STEP && (screen === SCREEN_TITLE || screen === SCREEN_PLAY)) {
        step();
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    renderer.draw(world.state, screen);
  }

  // Leaving the tab pauses a running match rather than letting the clock run unseen.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === SCREEN_PLAY) {
      screen = SCREEN_PAUSED;
      announce('Paused.');
    }
  });

  // A handle for the builder's play-tests, not part of the game.
  window.__game = { world, state: world.state };
  announce('Sunset Street Cup. Press Space or click to kick off.');
  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
