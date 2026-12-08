// Sunset Street Cup — every tuning number, colour and team in one place.
// The pitch is a fixed 1280x720 logical area; the renderer scales it to the
// window, so no rule below depends on the screen size.

export const FIELD = { width: 1280, height: 720 };

export const PITCH = {
  left: 80,
  right: 1200,
  top: 84,
  bottom: 636,
  goalHalf: 72,
  goalDepth: 30,
};

/** The simulation's fixed step, in seconds: 60 updates a second whatever the display's rate. */
export const STEP = 1 / 60;

/** A full match lasts two minutes of play; the clock only runs while the ball is live. */
export const MATCH_SECONDS = 120;

export const PLAYER = {
  radius: 16,
  maxSpeed: 305,
  accel: 2600,
  keeperSpeed: 385,
  /** After a shot, a player needs a beat before shooting or tackling again. */
  kickCooldown: 0.35,
};

export const BALL = {
  radius: 10,
  /** Rolling resistance: velocity kept per second of free roll. */
  keepPerSecond: 0.42,
  dribbleGap: 24,
  shootPower: 820,
  passPower: 520,
  clearPower: 700,
};

export const TEAMS = [
  {
    name: 'Sunset Strikers',
    short: 'SUN',
    shirt: '#ff8c42',
    trim: '#c85a17',
    socks: '#7a3b12',
    keeper: '#ffd166',
  },
  {
    name: 'Harbor Rovers',
    short: 'HAR',
    shirt: '#2ec4b6',
    trim: '#177e74',
    socks: '#0f4f49',
    keeper: '#8ef0e4',
  },
];

/** Formation spots, as fractions of the pitch, for the team attacking right. */
export const FORMATION = [
  { x: 0.04, y: 0.5, role: 'gk' },
  { x: 0.28, y: 0.28, role: 'field' },
  { x: 0.28, y: 0.72, role: 'field' },
  { x: 0.44, y: 0.5, role: 'field' },
];

export const PALETTE = {
  duskTop: '#2b2350',
  duskBottom: '#c96f3f',
  apron: '#241f3d',
  grassA: '#3f9e4d',
  grassB: '#379147',
  line: 'rgba(255,255,255,0.92)',
  lineSoft: 'rgba(255,255,255,0.55)',
  net: 'rgba(255,255,255,0.75)',
  post: '#f4f6f8',
  panel: 'rgba(16, 18, 32, 0.88)',
  text: '#f4f1e8',
  muted: '#b9b4a8',
  accent: '#ffd166',
  shadow: 'rgba(10, 10, 20, 0.35)',
};

export const FONT = 'system-ui, -apple-system, "Segoe UI", sans-serif';

/** Goal celebration and kickoff pauses, in seconds. */
export const GOAL_PAUSE = 2.4;

/** Where the best result is kept between visits (this browser only). */
export const BEST_KEY = 'sunset-street-cup.best';
