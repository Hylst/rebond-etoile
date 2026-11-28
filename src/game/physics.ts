/**
 * Rebond Étoilé : moteur physique
 */

export interface Vector2 {
  x: number;
  y: number;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  trail: Vector2[];
  active: boolean;
}

export interface Peg {
  id: string;
  x: number;
  y: number;
  radius: number;
  hit: boolean;
  color: 'blue' | 'green' | 'red' | 'purple' | 'gold';
  hitTime: number;
  glowIntensity: number;
  bobOffset: number;
}

export interface GameState {
  ball: Ball;
  pegs: Peg[];
  score: number;
  ballsRemaining: number;
  gameOver: boolean;
  gameWon: boolean;
  bucketX: number;
  bucketTargetX: number;
  ballCaught: boolean;
  hitPegsThisShot: number;
  hitPegsTotal: number;
  multiplier: number;
  combo: number;
  maxCombo: number;
  particles: Particle[];
  floatingTexts: FloatingText[];
  screenShake: number;
  screenShakeX: number;
  screenShakeY: number;
  time: number;
  level: number;
  totalPegs: number;
  bluePegsRemaining: number;
  orangePegsRemaining: number;
  showLevelStart: boolean;
  levelStartTimer: number;
  feverMode: boolean;
  feverTimer: number;
}

export interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  maxLife: number;
  color: string;
  size: number;
  type: 'circle' | 'star' | 'spark';
  rotation: number;
  rotationSpeed: number;
}

export interface FloatingText {
  x: number;
  y: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
  size: number;
}

const GRAVITY = 0.55;
const FRICTION = 0.998;
const WALL_BOUNCE = 0.82;
const PEG_BOUNCE = 0.88;
const WIDTH = 900;
const HEIGHT = 1400;
const PEG_RADIUS = 18;
const BALL_RADIUS = 10;
const BUCKET_WIDTH = 100;
const BUCKET_HEIGHT = 30;
const BUCKET_Y = HEIGHT - 50;
const TRAIL_LENGTH = 18;
const BUCKET_GAP = 40;

export function initializeGame(level: number = 1): GameState {
  const pegs = generateLevel(level);
  const totalPegs = pegs.length;
  const bluePegs = pegs.filter((p) => p.color === 'blue' || p.color === 'purple').length;
  const orangePegs = pegs.filter((p) => p.color === 'gold').length;

  return {
    ball: {
      x: WIDTH / 2,
      y: 80,
      vx: 0,
      vy: 0,
      radius: BALL_RADIUS,
      trail: [],
      active: false,
    },
    pegs,
    score: 0,
    ballsRemaining: 5,
    gameOver: false,
    gameWon: false,
    bucketX: WIDTH / 2 - BUCKET_WIDTH / 2,
    bucketTargetX: WIDTH / 2 - BUCKET_WIDTH / 2,
    ballCaught: false,
    hitPegsThisShot: 0,
    hitPegsTotal: 0,
    multiplier: 1,
    combo: 0,
    maxCombo: 0,
    particles: [],
    floatingTexts: [],
    screenShake: 0,
    screenShakeX: 0,
    screenShakeY: 0,
    time: 0,
    level,
    totalPegs,
    bluePegsRemaining: bluePegs,
    orangePegsRemaining: orangePegs,
    showLevelStart: true,
    levelStartTimer: 120,
    feverMode: false,
    feverTimer: 0,
  };
}

function generateLevel(level: number): Peg[] {
  // Different patterns per level
  const patterns = [
    generateDiamondPattern,
    generateTrianglePattern,
    generateCirclePattern,
    generateHeartPattern,
    generateStarPattern,
  ];

  const generator = patterns[level % patterns.length];
  return generator();
}

function generateDiamondPattern(): Peg[] {
  const pegs: Peg[] = [];
  const centerY = 450;
  const centerX = WIDTH / 2;
  const rows = 10;
  let id = 0;

  for (let row = 0; row < rows; row++) {
    const halfWidth = row < rows / 2 ? row + 2 : rows - row;
    for (let col = -halfWidth; col <= halfWidth; col++) {
      const x = centerX + col * 75 + (row % 2 === 0 ? 37 : 0);
      const y = centerY + row * 55;

      if (x > 30 && x < WIDTH - 30 && y > 150 && y < HEIGHT - 150) {
        pegs.push(makePeg(id++, x, y));
      }
    }
  }
  return pegs;
}

function generateTrianglePattern(): Peg[] {
  const pegs: Peg[] = [];
  let id = 0;
  const startY = 200;

  for (let row = 0; row < 12; row++) {
    const cols = row + 3;
    const startX = WIDTH / 2 - (cols * 75) / 2;
    for (let col = 0; col < cols; col++) {
      const x = startX + col * 75 + 37;
      const y = startY + row * 55;
      if (x > 30 && x < WIDTH - 30 && y > 150 && y < HEIGHT - 150) {
        pegs.push(makePeg(id++, x, y));
      }
    }
  }
  return pegs;
}

function generateCirclePattern(): Peg[] {
  const pegs: Peg[] = [];
  let id = 0;
  const cx = WIDTH / 2;
  const cy = 500;

  // Outer ring
  for (let i = 0; i < 16; i++) {
    const angle = (Math.PI * 2 * i) / 16;
    pegs.push(makePeg(id++, cx + Math.cos(angle) * 280, cy + Math.sin(angle) * 200));
  }
  // Middle ring
  for (let i = 0; i < 10; i++) {
    const angle = (Math.PI * 2 * i) / 10 + 0.3;
    pegs.push(makePeg(id++, cx + Math.cos(angle) * 180, cy + Math.sin(angle) * 130));
  }
  // Inner ring
  for (let i = 0; i < 6; i++) {
    const angle = (Math.PI * 2 * i) / 6 + 0.6;
    pegs.push(makePeg(id++, cx + Math.cos(angle) * 90, cy + Math.sin(angle) * 65));
  }
  // Scatter
  for (let i = 0; i < 15; i++) {
    const x = 100 + Math.random() * (WIDTH - 200);
    const y = 200 + Math.random() * 600;
    if (Math.sqrt((x - cx) ** 2 + (y - cy) ** 2) > 320) {
      pegs.push(makePeg(id++, x, y));
    }
  }
  return pegs;
}

function generateHeartPattern(): Peg[] {
  const pegs: Peg[] = [];
  let id = 0;
  const cx = WIDTH / 2;
  const cy = 500;

  for (let i = 0; i < 60; i++) {
    const t = (i / 60) * Math.PI * 2;
    const x = 16 * Math.pow(Math.sin(t), 3);
    const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    const px = cx + x * 18;
    const py = cy + y * 18;
    if (px > 30 && px < WIDTH - 30 && py > 150 && py < HEIGHT - 150) {
      pegs.push(makePeg(id++, px, py));
    }
  }
  return pegs;
}

function generateStarPattern(): Peg[] {
  const pegs: Peg[] = [];
  let id = 0;
  const cx = WIDTH / 2;
  const cy = 500;

  for (let i = 0; i < 50; i++) {
    const angle = (Math.PI * 2 * i) / 50;
    const r = 250 + 100 * Math.cos(angle * 5);
    const x = cx + Math.cos(angle) * r * 0.8;
    const y = cy + Math.sin(angle) * r * 0.65;
    if (x > 30 && x < WIDTH - 30 && y > 150 && y < HEIGHT - 150) {
      pegs.push(makePeg(id++, x, y));
    }
  }
  // Fill center
  for (let i = 0; i < 12; i++) {
    const angle = (Math.PI * 2 * i) / 12;
    pegs.push(makePeg(id++, cx + Math.cos(angle) * 60, cy + Math.sin(angle) * 50));
  }
  return pegs;
}

function makePeg(id: number, x: number, y: number): Peg {
  const rand = Math.random();
  let color: Peg['color'];
  if (rand < 0.08) color = 'gold';
  else if (rand < 0.3) color = 'purple';
  else if (rand < 0.55) color = 'red';
  else if (rand < 0.8) color = 'green';
  else color = 'blue';

  return {
    id: `peg-${id}`,
    x,
    y,
    radius: PEG_RADIUS,
    hit: false,
    color,
    hitTime: 0,
    glowIntensity: 0,
    bobOffset: Math.random() * Math.PI * 2,
  };
}

export function launchBall(state: GameState, angle: number, power: number): GameState {
  const newState = cloneState(state);

  const speed = 6 + power * 18;
  newState.ball.vx = Math.cos(angle) * speed;
  newState.ball.vy = Math.sin(angle) * speed;
  newState.ball.active = true;
  newState.ball.trail = [];
  newState.hitPegsThisShot = 0;
  newState.combo = 0;
  newState.multiplier = 1;
  newState.showLevelStart = false;

  return newState;
}

export function updateGame(state: GameState, deltaTime: number): GameState {
  if (state.gameOver || state.gameWon) return state;

  const newState = cloneState(state);
  const dt = Math.min(deltaTime / 16.67, 3);

  newState.time++;

  // Level start countdown
  if (newState.showLevelStart) {
    newState.levelStartTimer--;
    if (newState.levelStartTimer <= 0) {
      newState.showLevelStart = false;
    }
    return newState;
  }

  // Fever mode timer
  if (newState.feverMode) {
    newState.feverTimer--;
    if (newState.feverTimer <= 0) {
      newState.feverMode = false;
    }
  }

  // Screen shake decay
  if (newState.screenShake > 0) {
    newState.screenShake *= 0.9;
    newState.screenShakeX = (Math.random() - 0.5) * newState.screenShake;
    newState.screenShakeY = (Math.random() - 0.5) * newState.screenShake;
    if (newState.screenShake < 0.5) newState.screenShake = 0;
  }

  // Peg glow decay
  for (const peg of newState.pegs) {
    if (peg.hit) {
      peg.glowIntensity = Math.max(0, peg.glowIntensity - 0.02);
    } else {
      peg.glowIntensity = 0;
    }
  }

  // Smooth bucket movement
  const bucketDiff = newState.bucketTargetX - newState.bucketX;
  newState.bucketX += bucketDiff * 0.15;

  // Update ball
  if (newState.ball.active) {
    const ball = newState.ball;

    // Store trail
    ball.trail.unshift({ x: ball.x, y: ball.y });
    if (ball.trail.length > TRAIL_LENGTH) ball.trail.pop();

    // Physics
    ball.vy += GRAVITY * dt;
    ball.vx *= Math.pow(FRICTION, dt);
    ball.vy *= Math.pow(FRICTION, dt);

    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;

    // Wall collisions
    if (ball.x - ball.radius < 0) {
      ball.x = ball.radius;
      ball.vx = Math.abs(ball.vx) * WALL_BOUNCE;
      newState.screenShake = 3;
    }
    if (ball.x + ball.radius > WIDTH) {
      ball.x = WIDTH - ball.radius;
      ball.vx = -Math.abs(ball.vx) * WALL_BOUNCE;
      newState.screenShake = 3;
    }
    if (ball.y - ball.radius < 0) {
      ball.y = ball.radius;
      ball.vy = Math.abs(ball.vy) * 0.6;
    }

    // Peg collisions (multiple per frame for fast balls)
    for (let iter = 0; iter < 3; iter++) {
      for (const peg of newState.pegs) {
        if (peg.hit) continue;

        const dx = ball.x - peg.x;
        const dy = ball.y - peg.y;
        const dist = Math.sqrt(dx * dx + dy * dy);
        const minDist = ball.radius + peg.radius;

        if (dist < minDist && dist > 0) {
          // First-time hit
          if (!peg.hit) {
            peg.hit = true;
            peg.hitTime = newState.time;
            peg.glowIntensity = 1;
            newState.hitPegsThisShot++;
            newState.hitPegsTotal++;
            newState.combo++;
            if (newState.combo > newState.maxCombo) newState.maxCombo = newState.combo;

            // Calculate points
            let basePoints = 10;
            if (peg.color === 'gold') {
              basePoints = 100;
              newState.multiplier = Math.min(32, newState.multiplier * 2);
              newState.feverMode = true;
              newState.feverTimer = 180;
            } else if (peg.color === 'purple') {
              basePoints = 50;
            } else if (peg.color === 'red') {
              basePoints = 20;
            }

            // Combo multiplier
            const comboMult = Math.floor(newState.combo / 3) + 1;
            const totalMult = newState.multiplier * comboMult;
            const points = basePoints * totalMult;
            newState.score += points;

            // Floating text
            newState.floatingTexts.push({
              x: peg.x,
              y: peg.y - 20,
              text: `+${points}`,
              color: peg.color === 'gold' ? '#FFD700' : '#ffffff',
              life: 60,
              maxLife: 60,
              size: 16 + Math.min(newState.combo * 2, 20),
            });

            // Big combo text
            if (newState.combo > 0 && newState.combo % 5 === 0) {
              newState.floatingTexts.push({
                x: WIDTH / 2,
                y: HEIGHT / 2 - 100,
                text: `COMBO x${newState.combo} !`,
                color: '#FFD700',
                life: 90,
                maxLife: 90,
                size: 40 + newState.combo * 2,
              });
              newState.screenShake = 8 + newState.combo;
            }

            // Combo sound info stored for the UI
            peg.glowIntensity = 1;

            // Check win condition
            const remaining = newState.pegs.filter(
              (p) => p.color === 'blue' || p.color === 'purple'
            );
            const blueRemaining = remaining.filter((p) => !p.hit).length;
            newState.bluePegsRemaining = blueRemaining;
            newState.orangePegsRemaining = newState.pegs.filter(
              (p) => p.color === 'gold' && !p.hit
            ).length;

            if (blueRemaining === 0 && !newState.ballCaught) {
              newState.gameWon = true;
            }
          }

          // Bounce
          const angle = Math.atan2(dy, dx);
          const speed = Math.sqrt(ball.vx ** 2 + ball.vy ** 2);
          const newSpeed = Math.max(speed * PEG_BOUNCE, 2.5);
          ball.vx = Math.cos(angle) * newSpeed;
          ball.vy = Math.sin(angle) * newSpeed;

          // Separate
          const overlap = minDist - dist;
          ball.x += Math.cos(angle) * overlap * 1.1;
          ball.y += Math.sin(angle) * overlap * 1.1;

          newState.screenShake = Math.max(newState.screenShake, 2 + newState.combo * 0.5);

          break; // One peg per sub-step
        }
      }
    }

    // Bucket collision (only bottom opening)
    const bucketLeft = newState.bucketX + BUCKET_GAP / 2;
    const bucketRight = newState.bucketX + BUCKET_WIDTH - BUCKET_GAP / 2;
    if (
      ball.x > bucketLeft &&
      ball.x < bucketRight &&
      ball.y > BUCKET_Y &&
      ball.y < BUCKET_Y + BUCKET_HEIGHT &&
      ball.vy > 0
    ) {
      newState.ballCaught = true;
      newState.score += 50000;
      ball.active = false;

      newState.floatingTexts.push({
        x: WIDTH / 2,
        y: BUCKET_Y - 30,
        text: 'PANIER ! +50 000',
        color: '#FFD700',
        life: 120,
        maxLife: 120,
        size: 36,
      });

      newState.screenShake = 15;

      // Epic particles
      createParticles(newState, ball.x, BUCKET_Y, '#FFD700', 40, 'star');
      createParticles(newState, ball.x, BUCKET_Y, '#FFA500', 30, 'spark');
    }

    // Ball lost
    if (ball.y > HEIGHT + 50) {
      ball.active = false;
      newState.ballsRemaining--;

      if (newState.hitPegsThisShot === 0) {
        newState.multiplier = 1;
        newState.combo = 0;
      }

      if (newState.ballsRemaining <= 0) {
        newState.gameOver = true;
      } else {
        resetBall(newState);
      }
    }
  }

  // Update particles
  for (let i = newState.particles.length - 1; i >= 0; i--) {
    const p = newState.particles[i];
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.vy += 0.15 * dt;
    p.vx *= 0.99;
    p.life -= dt;
    p.rotation += p.rotationSpeed * dt;
    p.size *= 0.995;
    if (p.life <= 0) newState.particles.splice(i, 1);
  }

  // Update floating texts
  for (let i = newState.floatingTexts.length - 1; i >= 0; i--) {
    const ft = newState.floatingTexts[i];
    ft.y -= 1.5 * dt;
    ft.life -= dt;
    if (ft.life <= 0) newState.floatingTexts.splice(i, 1);
  }

  // Limit particles
  if (newState.particles.length > 500) {
    newState.particles = newState.particles.slice(-500);
  }

  return newState;
}

function createParticles(
  state: GameState,
  x: number,
  y: number,
  color: string,
  count: number,
  type: Particle['type'] = 'circle'
) {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 1 + Math.random() * 5;
    state.particles.push({
      x,
      y,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 2,
      life: 40 + Math.random() * 30,
      maxLife: 70,
      color,
      size: 2 + Math.random() * 5,
      type,
      rotation: Math.random() * Math.PI * 2,
      rotationSpeed: (Math.random() - 0.5) * 0.3,
    });
  }
}

function resetBall(state: GameState) {
  state.ball.x = WIDTH / 2;
  state.ball.y = 80;
  state.ball.vx = 0;
  state.ball.vy = 0;
  state.ball.active = false;
  state.ball.trail = [];
  state.ballCaught = false;
  state.hitPegsThisShot = 0;
  state.combo = 0;
  state.multiplier = 1;
}

export function moveBucket(state: GameState, newX: number): GameState {
  const newState = cloneState(state);
  const target = Math.max(0, Math.min(WIDTH - BUCKET_WIDTH, newX));
  newState.bucketTargetX = target;
  return newState;
}

export function moveBucketDelta(state: GameState, delta: number): GameState {
  const newState = cloneState(state);
  const newTarget = newState.bucketTargetX + delta;
  newState.bucketTargetX = Math.max(0, Math.min(WIDTH - BUCKET_WIDTH, newTarget));
  return newState;
}

function cloneState(state: GameState): GameState {
  return {
    ...state,
    ball: { ...state.ball, trail: [...state.ball.trail] },
    pegs: state.pegs.map((p) => ({ ...p })),
    particles: state.particles.map((p) => ({ ...p })),
    floatingTexts: state.floatingTexts.map((ft) => ({ ...ft })),
  };
}

export function getConstants() {
  return {
    WIDTH,
    HEIGHT,
    PEG_RADIUS,
    BALL_RADIUS,
    BUCKET_WIDTH,
    BUCKET_HEIGHT,
    BUCKET_Y,
    BUCKET_GAP,
  };
}
