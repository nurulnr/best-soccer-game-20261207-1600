// The screenshot scenes behind ?shot=start|play|goal|end. Each one plays the
// real rules forward from a fresh kickoff for a fixed stretch, steered by a
// simple autopilot (chase the ball, dribble at the goal, shoot from range),
// so the frame is what a short match really looks like and the same seed
// always gives the same frame.

import { CENTRE_Y, EVENT_GOAL } from './world.js';
import { PITCH, STEP } from './config.js';
import { SCREEN_OVER, SCREEN_PLAY, SCREEN_TITLE } from './render.js';

const START_SECONDS = 5;
const PLAY_SECONDS = 35;
const GOAL_LIMIT_SECONDS = 100;
const SAMPLE_CORNER = 58;

/**
 * Drive the ringed player the way a decent striker would: chase the ball,
 * carry it at the goal, and shoot for a corner once in range.
 */
function autopilot(state, random) {
  const controlled = state.players[state.controlled];
  const ball = state.ball;
  let targetX;
  let targetY;
  let shoot = false;
  let shotX = null;
  let shotY = null;
  if (ball.owner === controlled) {
    targetX = PITCH.right;
    targetY = CENTRE_Y + Math.sin(state.clock * 2) * 50;
    if (PITCH.right - ball.x < 360) {
      shoot = true;
      shotX = PITCH.right;
      shotY = CENTRE_Y + (random() < 0.5 ? -SAMPLE_CORNER : SAMPLE_CORNER);
    }
  } else {
    targetX = ball.x;
    targetY = ball.y;
  }
  const dx = targetX - controlled.x;
  const dy = targetY - controlled.y;
  const len = Math.hypot(dx, dy) || 1;
  return { mx: dx / len, my: dy / len, shoot, tx: shotX, ty: shotY };
}

/**
 * Put `world` into the named scene (start, play, goal or end; any other name
 * is start) and return the screen to draw over it.
 */
export function stageShot(name, world, random) {
  world.reset();
  const state = world.state;
  if (name !== 'play' && name !== 'goal' && name !== 'end') {
    for (let index = 0; index < START_SECONDS / STEP; index += 1) {
      world.step(STEP, { mx: 0, my: 0, shoot: false, tx: null, ty: null }, true);
    }
    return { screen: SCREEN_TITLE, best: 0 };
  }
  if (name === 'play') {
    for (let index = 0; index < PLAY_SECONDS / STEP; index += 1) {
      world.step(STEP, autopilot(state, random));
    }
    // Do not let the play shot land on a goal celebration: play on until
    // the teams are back at kickoff and the ball is live again.
    for (let index = 0; index < 4 / STEP && state.phase === 'goal'; index += 1) {
      world.step(STEP, autopilot(state, random));
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  if (name === 'goal') {
    let scored = false;
    for (let index = 0; index < GOAL_LIMIT_SECONDS / STEP; index += 1) {
      if (world.step(STEP, autopilot(state, random)) & EVENT_GOAL) {
        scored = true;
        break;
      }
    }
    if (!scored) {
      // The keeper held every shot: stage the celebration by hand, a goal
      // the rules really award, ball in the net and the score moved.
      state.score[0] += 1;
      state.phase = 'goal';
      state.goalTeam = 0;
      state.goalTimer = 2.4;
      state.ball.owner = null;
      state.ball.x = PITCH.right + 12;
      state.ball.y = CENTRE_Y;
      state.ball.vx = 0;
      state.ball.vy = 0;
    }
    return { screen: SCREEN_PLAY, best: 0 };
  }
  // end: the whole two minutes, then the whistle. Goal pauses stretch the
  // step count past the clock, so run until the whistle, not for a fixed time.
  for (let index = 0; index < 600 / STEP; index += 1) {
    if (state.phase === 'done') break;
    world.step(STEP, autopilot(state, random));
  }
  return { screen: SCREEN_OVER, best: 0 };
}
