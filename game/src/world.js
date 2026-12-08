// Sunset Street Cup — the match itself, with no drawing and no browser in
// it: the players, the ball, kickoffs, goals, the clock and the AI that runs
// the other seven players. step() advances one fixed step and returns what
// happened as bit flags, so the caller can react (sounds, banners) without
// the world knowing about screens. Home attacks the right-hand goal.

import { BALL, FORMATION, GOAL_PAUSE, MATCH_SECONDS, PITCH, PLAYER, STEP, TEAMS } from './config.js';
import { jitter } from './random.js';

export const EVENT_GOAL = 1;
export const EVENT_END = 2;
export const EVENT_KICK = 4;
export const EVENT_SAVE = 8;

const CENTRE_Y = (PITCH.top + PITCH.bottom) / 2;
const GOAL_TOP = CENTRE_Y - PITCH.goalHalf;
const GOAL_BOTTOM = CENTRE_Y + PITCH.goalHalf;

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** Where a player stands at kickoff, from its formation spot. */
function spotX(team, spot) {
  const fx = FORMATION[spot].x;
  const x = PITCH.left + fx * (PITCH.right - PITCH.left);
  return team === 0 ? x : PITCH.right - (x - PITCH.left);
}
function spotY(team, spot) {
  const fy = FORMATION[spot].y;
  return PITCH.top + fy * (PITCH.bottom - PITCH.top);
}

export function createWorld(random) {
  const players = [];
  for (let team = 0; team < 2; team += 1) {
    for (let spot = 0; spot < FORMATION.length; spot += 1) {
      players.push({
        team,
        role: FORMATION[spot].role,
        num: spot === 0 ? 1 : spot + 1,
        x: 0,
        y: 0,
        vx: 0,
        vy: 0,
        fx: team === 0 ? 1 : -1,
        fy: 0,
        kickWait: 0,
        stealWait: 0,
        press: 0,
        spot,
      });
    }
  }
  const ball = { x: 0, y: 0, vx: 0, vy: 0, owner: null };
  const state = {
    players,
    ball,
    score: [0, 0],
    clock: MATCH_SECONDS,
    phase: 'play',
    goalTimer: 0,
    goalTeam: -1,
    controlled: 3,
    shots: [0, 0],
  };

  function placePlayers() {
    for (const p of players) {
      p.x = spotX(p.team, p.spot);
      p.y = spotY(p.team, p.spot);
      p.vx = 0;
      p.vy = 0;
      p.fx = p.team === 0 ? 1 : -1;
      p.fy = 0;
      p.kickWait = 0;
      p.stealWait = 0;
      p.press = 0;
    }
  }

  /** Kickoff after a goal (or at the start): `team` kicks off from the centre. */
  function kickoff(team) {
    placePlayers();
    const kicker = players.find((p) => p.team === team && p.role === 'field' && p.spot === 3);
    ball.x = (PITCH.left + PITCH.right) / 2;
    ball.y = CENTRE_Y;
    ball.vx = 0;
    ball.vy = 0;
    ball.owner = kicker ?? null;
    state.phase = 'play';
    state.goalTimer = 0;
    state.goalTeam = -1;
    // The human always drives a Striker, whoever kicks off.
    state.controlled = players.indexOf(nearestFieldPlayer(0, ball.x, ball.y));
  }

  function reset() {
    state.score = [0, 0];
    state.clock = MATCH_SECONDS;
    state.shots = [0, 0];
    kickoff(0);
  }

  function nearestFieldPlayer(team, x, y) {
    let best = null;
    let bestD = Infinity;
    for (const p of players) {
      if (p.team !== team || p.role !== 'field') continue;
      const d = dist(p.x, p.y, x, y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    return best;
  }

  /** Pick who the human drives: the ball carrier, else the nearest outfielder. */
  function pickControlled() {
    if (ball.owner && ball.owner.team === 0 && ball.owner.role === 'field') {
      state.controlled = players.indexOf(ball.owner);
      return;
    }
    const current = players[state.controlled];
    const near = nearestFieldPlayer(0, ball.x, ball.y);
    if (!near) return;
    if (current === near) return;
    if (current && current.role === 'field' && dist(current.x, current.y, ball.x, ball.y) < dist(near.x, near.y, ball.x, ball.y) + 40) return;
    state.controlled = players.indexOf(near);
  }

  function steer(player, tx, ty, speed, dt) {
    const dx = tx - player.x;
    const dy = ty - player.y;
    const d = Math.hypot(dx, dy);
    const wantX = d > 4 ? (dx / d) * speed : 0;
    const wantY = d > 4 ? (dy / d) * speed : 0;
    const blend = Math.min(1, 12 * dt);
    player.vx += (wantX - player.vx) * blend;
    player.vy += (wantY - player.vy) * blend;
    if (Math.abs(player.vx) > 20 || Math.abs(player.vy) > 20) {
      const sp = Math.hypot(player.vx, player.vy);
      player.fx = player.vx / sp;
      player.fy = player.vy / sp;
    }
  }

  function movePlayer(player, dt) {
    player.x += player.vx * dt;
    player.y += player.vy * dt;
    player.x = Math.min(PITCH.right + PITCH.goalDepth - 6, Math.max(PITCH.left - PITCH.goalDepth + 6, player.x));
    player.y = Math.min(PITCH.bottom - 4, Math.max(PITCH.top + 4, player.y));
    if (player.kickWait > 0) player.kickWait -= dt;
    if (player.stealWait > 0) player.stealWait -= dt;
  }

  function goalTarget(team) {
    return team === 0 ? PITCH.right : PITCH.left;
  }

  function shoot(player, tx, ty, power, events) {
    const dx = tx - ball.x;
    const dy = ty - ball.y;
    const d = Math.hypot(dx, dy) || 1;
    ball.vx = (dx / d) * power;
    ball.vy = (dy / d) * power;
    ball.owner = null;
    player.kickWait = PLAYER.kickCooldown;
    // A keeper's clearance is not a shot; only outfield strikes count.
    if (player.role === 'field') state.shots[player.team] += 1;
    return events | EVENT_KICK;
  }

  /** The AI for one player. `input` is the human's move for the controlled one. */
  function aiMove(player, input, dt, events, attract) {
    const targetX = goalTarget(player.team);
    const hasBall = ball.owner === player;
    if (player.role === 'gk') {
      const guardX = player.team === 0 ? PITCH.left + 16 : PITCH.right - 16;
      const guardY = Math.min(GOAL_BOTTOM - 12, Math.max(GOAL_TOP + 12, ball.y));
      if (ball.owner === null) {
        // A shot is coming at this goal: meet it where it will cross the line.
        const lineX = player.team === 0 ? PITCH.left : PITCH.right;
        const incoming = player.team === 0 ? ball.vx < -60 : ball.vx > 60;
        if (incoming) {
          const t = (lineX - ball.x) / ball.vx;
          if (t > 0 && t < 1.2) {
            const predY = Math.min(GOAL_BOTTOM - 10, Math.max(GOAL_TOP + 10, ball.y + ball.vy * t));
            steer(player, guardX, predY, PLAYER.keeperSpeed, dt);
            return events;
          }
        }
        if (dist(player.x, player.y, ball.x, ball.y) < 110) {
          steer(player, ball.x, ball.y, PLAYER.keeperSpeed, dt);
          return events;
        }
      }
      steer(player, guardX, guardY, PLAYER.keeperSpeed, dt);
      return events;
    }
    if (hasBall) {
      // Dribble at the goal, weaving a little, and shoot once in range.
      const wobble = Math.sin(state.clock * 3 + player.num) * 60;
      const gx = targetX;
      const gy = CENTRE_Y + wobble * 0.4;
      steer(player, gx, gy, PLAYER.maxSpeed * 0.92, dt);
      const dGoal = Math.abs(targetX - ball.x);
      // In range, pick the moment to shoot for a corner — a short delay
      // keeps the shot from the keeper's chest without dribbling into him.
      if (!attract && dGoal < 300 && Math.abs(ball.y - CENTRE_Y) < 190 && random() < dt * 2.2) {
        // Pick a corner, the way a striker would, not the keeper's chest.
        return shoot(player, targetX, CENTRE_Y + (random() < 0.5 ? -58 : 58), BALL.shootPower, events);
      }
      return events;
    }
    if (ball.owner && ball.owner.team === player.team) {
      // Support run: push upfield, spread wide of the carrier.
      const lane = player.spot === 1 ? -0.22 : player.spot === 2 ? 0.22 : 0;
      const upX = player.team === 0
        ? Math.min(PITCH.right - 60, ball.x + 150)
        : Math.max(PITCH.left + 60, ball.x - 150);
      steer(player, upX, CENTRE_Y + lane * (PITCH.bottom - PITCH.top), PLAYER.maxSpeed * 0.8, dt);
      return events;
    }
    // No ball: the nearest chases it, the rest hold a shifted formation.
    const chaser = nearestFieldPlayer(player.team, ball.x, ball.y);
    if (chaser === player) {
      steer(player, ball.x, ball.y, PLAYER.maxSpeed, dt);
    } else {
      const shift = (ball.x - (PITCH.left + PITCH.right) / 2) * 0.22;
      const homeX = spotX(player.team, player.spot) + (player.team === 0 ? shift : -shift);
      const homeY = spotY(player.team, player.spot) + (ball.y - CENTRE_Y) * 0.18;
      steer(player, homeX, homeY, PLAYER.maxSpeed * 0.75, dt);
    }
    return events;
  }

  function trapBall(player) {
    ball.owner = player;
    ball.vx = 0;
    ball.vy = 0;
    player.kickWait = Math.max(player.kickWait, 0.12);
  }

  /**
   * One fixed step. `input` is the human's { mx, my, shoot, tx, ty }: move
   * direction, whether Space/click fired, and the shot's target point (a mouse
   * click) or null to aim at the goal. With `attract` set (the title screen's
   * backdrop) the clock stands still, nobody shoots and nothing scores.
   * Returns event bit flags.
   */
  function step(dt, input, attract) {
    let events = 0;
    if (state.phase === 'goal') {
      state.goalTimer -= dt;
      if (state.goalTimer <= 0) kickoff(1 - state.goalTeam);
      return events;
    }
    if (state.phase !== 'play') return events;

    if (!attract) {
      state.clock -= dt;
      if (state.clock <= 0) {
        state.clock = 0;
        state.phase = 'done';
        return EVENT_END;
      }
    }

    pickControlled();
    const controlled = players[state.controlled];

    for (const p of players) {
      if (p === controlled) {
        const mx = input?.mx ?? 0;
        const my = input?.my ?? 0;
        const len = Math.hypot(mx, my) || 1;
        const speed = PLAYER.maxSpeed * (ball.owner === p ? 0.9 : 1);
        const wantX = mx === 0 && my === 0 ? 0 : (mx / len) * speed;
        const wantY = mx === 0 && my === 0 ? 0 : (my / len) * speed;
        const blend = Math.min(1, 12 * dt);
        p.vx += (wantX - p.vx) * blend;
        p.vy += (wantY - p.vy) * blend;
        if (Math.abs(p.vx) > 20 || Math.abs(p.vy) > 20) {
          const sp = Math.hypot(p.vx, p.vy);
          p.fx = p.vx / sp;
          p.fy = p.vy / sp;
        }
      } else {
        events = aiMove(p, input, dt, events, attract);
      }
      movePlayer(p, dt);
    }

    // The human's shot: Space aims at the goal, a click aims at the pointer.
    if (!attract && input?.shoot && ball.owner === controlled && controlled.kickWait <= 0) {
      const tx = input.tx ?? goalTarget(0);
      const ty = input.ty ?? CENTRE_Y + jitter(random, 40);
      events = shoot(controlled, tx, ty, BALL.shootPower, events);
    }

    // The ball: carried it rides its owner; loose it rolls, bounces and scores.
    if (ball.owner) {
      const o = ball.owner;
      ball.x = o.x + o.fx * BALL.dribbleGap;
      ball.y = o.y + o.fy * BALL.dribbleGap;
      ball.vx = o.vx;
      ball.vy = o.vy;
      // A tackle: a rival who stays on the carrier's ball for a beat steals
      // it — a head-on rush that only brushes the ball does not.
      for (const p of players) {
        if (p.team === o.team || p.stealWait > 0 || p.kickWait > 0.3) {
          p.press = 0;
          continue;
        }
        if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 3) {
          p.press += dt;
          if (p.press < 0.22) continue;
          ball.owner = p;
          o.stealWait = 0.6;
          p.press = 0;
          p.kickWait = Math.max(p.kickWait, 0.12);
          if (p.role === 'gk') {
            // A keeper who wins the ball clears it at once, never carries it.
            events = shoot(p, goalTarget(p.team), CENTRE_Y + jitter(random, 120), BALL.clearPower, events);
            events |= EVENT_SAVE;
          }
          break;
        }
        p.press = 0;
      }
    } else {
      const keep = Math.pow(BALL.keepPerSecond, dt);
      ball.vx *= keep;
      ball.vy *= keep;
      ball.x += ball.vx * dt;
      ball.y += ball.vy * dt;
      // Top and bottom boards bounce.
      if (ball.y < PITCH.top + BALL.radius) {
        ball.y = PITCH.top + BALL.radius;
        ball.vy = Math.abs(ball.vy) * 0.7;
      } else if (ball.y > PITCH.bottom - BALL.radius) {
        ball.y = PITCH.bottom - BALL.radius;
        ball.vy = -Math.abs(ball.vy) * 0.7;
      }
      // Goal lines: inside the mouth the ball rolls into the net and only
      // scores at its back, so the keeper has the box to make a save;
      // outside the mouth the line is a board and it bounces.
      const inMouth = ball.y > GOAL_TOP && ball.y < GOAL_BOTTOM;
      if (ball.x < PITCH.left - PITCH.goalDepth + BALL.radius) {
        if (inMouth) {
          state.score[1] += 1;
          state.phase = 'goal';
          state.goalTeam = 1;
          state.goalTimer = GOAL_PAUSE;
          ball.x = PITCH.left - PITCH.goalDepth + 6;
          ball.vx = 0;
          ball.vy = 0;
          return events | EVENT_GOAL;
        }
        ball.x = PITCH.left - PITCH.goalDepth + BALL.radius;
        ball.vx = Math.abs(ball.vx) * 0.7;
      } else if (ball.x < PITCH.left + BALL.radius) {
        if (!inMouth) {
          ball.x = PITCH.left + BALL.radius;
          ball.vx = Math.abs(ball.vx) * 0.7;
        }
      } else if (ball.x > PITCH.right + PITCH.goalDepth - BALL.radius) {
        if (inMouth) {
          state.score[0] += 1;
          state.phase = 'goal';
          state.goalTeam = 0;
          state.goalTimer = GOAL_PAUSE;
          ball.x = PITCH.right + PITCH.goalDepth - 6;
          ball.vx = 0;
          ball.vy = 0;
          return events | EVENT_GOAL;
        }
        ball.x = PITCH.right + PITCH.goalDepth - BALL.radius;
        ball.vx = -Math.abs(ball.vx) * 0.7;
      } else if (ball.x > PITCH.right - BALL.radius) {
        if (!inMouth) {
          ball.x = PITCH.right - BALL.radius;
          ball.vx = -Math.abs(ball.vx) * 0.7;
        }
      }
      // A ball inside a net cannot slip out through its sides.
      if (ball.x < PITCH.left || ball.x > PITCH.right) {
        ball.y = Math.min(GOAL_BOTTOM - BALL.radius, Math.max(GOAL_TOP + BALL.radius, ball.y));
      }
      // A loose ball is trapped by the first player who reaches it.
      for (const p of players) {
        if (dist(p.x, p.y, ball.x, ball.y) < PLAYER.radius + BALL.radius + 6) {
          if (p.role === 'gk') {
            trapBall(p);
            events = shoot(p, goalTarget(p.team), CENTRE_Y + jitter(random, 120), BALL.clearPower, events);
            events |= EVENT_SAVE;
          } else {
            trapBall(p);
          }
          break;
        }
      }
    }
    return events;
  }

  reset();
  return { state, reset, kickoff, step };
}

export { CENTRE_Y, GOAL_TOP, GOAL_BOTTOM, STEP };
