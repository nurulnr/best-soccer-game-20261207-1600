// Sunset Street Cup — every pixel: the dusk rooftop, the striped pitch, the
// goals and nets, the players and the ball, the scoreboard and the screens.
// The renderer knows nothing about rules; it paints the world's state.

import { BALL, FIELD, MATCH_SECONDS, PALETTE, PITCH, PLAYER, TEAMS } from './config.js';
import { CENTRE_Y, GOAL_BOTTOM, GOAL_TOP } from './world.js';

export const SCREEN_TITLE = 'title';
export const SCREEN_PLAY = 'play';
export const SCREEN_PAUSED = 'paused';
export const SCREEN_OVER = 'over';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function clockText(seconds) {
  const total = Math.max(0, Math.ceil(seconds));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');

  function fit() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = window.innerWidth;
    const h = window.innerHeight;
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    canvas.style.width = `${w}px`;
    canvas.style.height = `${h}px`;
    const scale = Math.min(canvas.width / FIELD.width, canvas.height / FIELD.height);
    const ox = (canvas.width - FIELD.width * scale) / 2;
    const oy = (canvas.height - FIELD.height * scale) / 2;
    ctx.setTransform(scale, 0, 0, scale, ox, oy);
  }

  function skyline() {
    const sky = ctx.createLinearGradient(0, 0, 0, FIELD.height);
    sky.addColorStop(0, PALETTE.duskTop);
    sky.addColorStop(0.55, '#7a4a63');
    sky.addColorStop(1, PALETTE.duskBottom);
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    // Rooftop silhouettes and lit windows along the top edge.
    ctx.fillStyle = '#1d1836';
    const roofs = [0, 150, 320, 470, 640, 800, 950, 1120];
    const heights = [46, 30, 58, 36, 52, 28, 44, 34];
    for (let i = 0; i < roofs.length; i += 1) {
      ctx.fillRect(roofs[i], 84 - heights[i], 130, heights[i]);
    }
    ctx.fillStyle = 'rgba(255, 209, 102, 0.85)';
    for (let i = 0; i < 26; i += 1) {
      const x = 24 + ((i * 137) % 1220);
      const y = 40 + ((i * 53) % 34);
      ctx.fillRect(x, y, 5, 7);
    }
    // Floodlight glow in the corners.
    const glow = ctx.createRadialGradient(60, 60, 4, 60, 60, 220);
    glow.addColorStop(0, 'rgba(255, 240, 190, 0.5)');
    glow.addColorStop(1, 'rgba(255, 240, 190, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, 300, 300);
    const glow2 = ctx.createRadialGradient(1220, 60, 4, 1220, 60, 220);
    glow2.addColorStop(0, 'rgba(255, 240, 190, 0.5)');
    glow2.addColorStop(1, 'rgba(255, 240, 190, 0)');
    ctx.fillStyle = glow2;
    ctx.fillRect(980, 0, 300, 300);
  }

  function pitch() {
    ctx.fillStyle = PALETTE.apron;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
    skyline();
    const stripes = 10;
    const stripeW = (PITCH.right - PITCH.left) / stripes;
    for (let i = 0; i < stripes; i += 1) {
      ctx.fillStyle = i % 2 === 0 ? PALETTE.grassA : PALETTE.grassB;
      ctx.fillRect(PITCH.left + i * stripeW, PITCH.top, stripeW + 1, PITCH.bottom - PITCH.top);
    }
    ctx.strokeStyle = PALETTE.line;
    ctx.lineWidth = 3;
    ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
    // Halfway line and centre circle.
    ctx.beginPath();
    ctx.moveTo((PITCH.left + PITCH.right) / 2, PITCH.top);
    ctx.lineTo((PITCH.left + PITCH.right) / 2, PITCH.bottom);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc((PITCH.left + PITCH.right) / 2, CENTRE_Y, 78, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = PALETTE.line;
    ctx.beginPath();
    ctx.arc((PITCH.left + PITCH.right) / 2, CENTRE_Y, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty boxes and arcs, both ends.
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? 1 : -1;
      ctx.strokeRect(Math.min(x0, x0 + dir * 150), CENTRE_Y - 150, 150, 300);
      ctx.strokeRect(Math.min(x0, x0 + dir * 62), CENTRE_Y - 92, 62, 184);
      ctx.beginPath();
      ctx.arc(x0 + dir * 110, CENTRE_Y, 4, 0, Math.PI * 2);
      ctx.fill();
      ctx.beginPath();
      ctx.arc(x0 + dir * 110, CENTRE_Y, 62, side === 0 ? -Math.PI / 3 : Math.PI * 2 / 3, side === 0 ? Math.PI / 3 : Math.PI * 4 / 3);
      ctx.stroke();
    }
    // Corner arcs.
    for (const [cx, cy, a0, a1] of [
      [PITCH.left, PITCH.top, 0, Math.PI / 2],
      [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
      [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5],
      [PITCH.left, PITCH.bottom, Math.PI * 1.5, Math.PI * 2],
    ]) {
      ctx.beginPath();
      ctx.arc(cx, cy, 14, a0, a1);
      ctx.stroke();
    }
  }

  function goals() {
    for (const side of [0, 1]) {
      const x0 = side === 0 ? PITCH.left : PITCH.right;
      const dir = side === 0 ? -1 : 1;
      const gx = x0 + dir * PITCH.goalDepth;
      // Net.
      ctx.fillStyle = 'rgba(255,255,255,0.10)';
      ctx.fillRect(Math.min(x0, gx), GOAL_TOP, PITCH.goalDepth, GOAL_BOTTOM - GOAL_TOP);
      ctx.strokeStyle = PALETTE.net;
      ctx.lineWidth = 1;
      for (let y = GOAL_TOP; y <= GOAL_BOTTOM; y += 12) {
        ctx.beginPath();
        ctx.moveTo(Math.min(x0, gx), y);
        ctx.lineTo(Math.max(x0, gx), y);
        ctx.stroke();
      }
      for (let x = Math.min(x0, gx); x <= Math.max(x0, gx); x += 12) {
        ctx.beginPath();
        ctx.moveTo(x, GOAL_TOP);
        ctx.lineTo(x, GOAL_BOTTOM);
        ctx.stroke();
      }
      // Posts and crossbar.
      ctx.strokeStyle = PALETTE.post;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.moveTo(gx, GOAL_TOP);
      ctx.lineTo(x0, GOAL_TOP);
      ctx.lineTo(x0, GOAL_BOTTOM);
      ctx.lineTo(gx, GOAL_BOTTOM);
      ctx.stroke();
    }
  }

  function shadow(x, y, r) {
    ctx.fillStyle = PALETTE.shadow;
    ctx.beginPath();
    ctx.ellipse(x, y + r * 0.85, r * 0.95, r * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  function players(state) {
    const controlled = state.players[state.controlled];
    for (const p of state.players) {
      const team = TEAMS[p.team];
      const shirt = p.role === 'gk' ? team.keeper : team.shirt;
      shadow(p.x, p.y, PLAYER.radius);
      if (p === controlled) {
        ctx.strokeStyle = 'rgba(255,255,255,0.95)';
        ctx.lineWidth = 3;
        ctx.setLineDash([8, 6]);
        ctx.beginPath();
        ctx.arc(p.x, p.y, PLAYER.radius + 8, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.moveTo(p.x, p.y - PLAYER.radius - 18);
        ctx.lineTo(p.x - 7, p.y - PLAYER.radius - 30);
        ctx.lineTo(p.x + 7, p.y - PLAYER.radius - 30);
        ctx.closePath();
        ctx.fill();
      }
      ctx.fillStyle = shirt;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PLAYER.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = team.trim;
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.fillStyle = p.role === 'gk' ? '#20303a' : '#ffffff';
      ctx.font = 'bold 15px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(p.num), p.x, p.y + 1);
    }
  }

  function ball(state) {
    const b = state.ball;
    shadow(b.x, b.y, BALL.radius);
    ctx.fillStyle = '#f8f8f2';
    ctx.beginPath();
    ctx.arc(b.x, b.y, BALL.radius, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#9aa0a6';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#3c4043';
    ctx.beginPath();
    ctx.arc(b.x - 2, b.y - 2, 2.6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(b.x + 3.5, b.y + 3, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }

  function scoreboard(state) {
    const w = 460;
    const h = 52;
    const x = (FIELD.width - w) / 2;
    const y = 12;
    ctx.fillStyle = PALETTE.panel;
    roundRect(ctx, x, y, w, h, 12);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.25)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = TEAMS[0].shirt;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(TEAMS[0].short, x + 52, y + h / 2 + 1);
    ctx.fillStyle = TEAMS[1].shirt;
    ctx.fillText(TEAMS[1].short, x + w - 52, y + h / 2 + 1);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText(`${state.score[0]}  –  ${state.score[1]}`, x + w / 2 - 62, y + h / 2 + 1);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 22px system-ui, sans-serif';
    ctx.fillText(clockText(state.clock), x + w / 2 + 108, y + h / 2 + 1);
  }

  function dim(alpha) {
    ctx.fillStyle = `rgba(12, 12, 26, ${alpha})`;
    ctx.fillRect(0, 0, FIELD.width, FIELD.height);
  }

  function titleScreen(state) {
    dim(0.55);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('ROOFTOP FOOTBALL AT DUSK', FIELD.width / 2, 168);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 76px system-ui, sans-serif';
    ctx.fillText('SUNSET STREET CUP', FIELD.width / 2, 248);
    ctx.fillStyle = TEAMS[0].shirt;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('Sunset Strikers', FIELD.width / 2 - 190, 312);
    ctx.fillStyle = PALETTE.muted;
    ctx.fillText('vs', FIELD.width / 2, 312);
    ctx.fillStyle = TEAMS[1].shirt;
    ctx.fillText('Harbor Rovers', FIELD.width / 2 + 190, 312);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '21px system-ui, sans-serif';
    ctx.fillText('Two minutes on the clock. Most goals wins. First whistle blows on your kick.', FIELD.width / 2, 372);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '19px system-ui, sans-serif';
    ctx.fillText('Move  WASD or Arrow keys      Shoot  SPACE (at the goal) or CLICK (aim at the pointer)', FIELD.width / 2, 428);
    ctx.fillText('P pauses    R restarts the match    You drive the ringed player — it switches to whoever is nearest the ball', FIELD.width / 2, 460);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press SPACE or click to kick off', FIELD.width / 2, 540);
    void state;
  }

  function goalBanner(state) {
    const team = TEAMS[state.goalTeam];
    dim(0.25);
    ctx.textAlign = 'center';
    ctx.fillStyle = team.shirt;
    ctx.font = 'bold 96px system-ui, sans-serif';
    ctx.fillText('GOAL!', FIELD.width / 2, 300);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 32px system-ui, sans-serif';
    ctx.fillText(`${team.name}  —  ${state.score[0]} : ${state.score[1]}`, FIELD.width / 2, 368);
  }

  function pausedScreen() {
    dim(0.6);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 64px system-ui, sans-serif';
    ctx.fillText('PAUSED', FIELD.width / 2, 330);
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText('Press P or SPACE to carry on', FIELD.width / 2, 388);
  }

  function fullTimeScreen(state) {
    dim(0.62);
    ctx.textAlign = 'center';
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 30px system-ui, sans-serif';
    ctx.fillText('THE WHISTLE BLOWS', FIELD.width / 2, 170);
    ctx.fillStyle = PALETTE.text;
    ctx.font = 'bold 84px system-ui, sans-serif';
    ctx.fillText('FULL TIME', FIELD.width / 2, 258);
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText(`${TEAMS[0].short}  ${state.score[0]}  –  ${state.score[1]}  ${TEAMS[1].short}`, FIELD.width / 2, 340);
    const result = state.score[0] > state.score[1]
      ? 'Sunset Strikers take the cup on the rooftop!'
      : state.score[0] < state.score[1]
        ? 'Harbor Rovers steal it at dusk.'
        : 'Dead level after two minutes — a draw under the floodlights.';
    ctx.fillStyle = PALETTE.muted;
    ctx.font = '24px system-ui, sans-serif';
    ctx.fillText(result, FIELD.width / 2, 408);
    ctx.fillStyle = PALETTE.text;
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(`Shots on the night:  ${TEAMS[0].short} ${state.shots[0]}  ·  ${TEAMS[1].short} ${state.shots[1]}`, FIELD.width / 2, 452);
    ctx.fillStyle = PALETTE.accent;
    ctx.font = 'bold 26px system-ui, sans-serif';
    ctx.fillText('Press R to play again', FIELD.width / 2, 530);
  }

  function draw(state, screen) {
    fit();
    pitch();
    goals();
    players(state);
    ball(state);
    scoreboard(state);
    if (screen === SCREEN_TITLE) titleScreen(state);
    else if (screen === SCREEN_PAUSED) pausedScreen();
    else if (screen === SCREEN_OVER) fullTimeScreen(state);
    else if (state.phase === 'goal') goalBanner(state);
  }

  return { draw, fit };
}

export { clockText, MATCH_SECONDS };
