/**
 * Rebond Étoilé : jeu de lancer et de rebond
 * Créé par Geoffroy Streit (Hylst), avec l'aide d'une IA
 */

import React, { useState, useRef, useEffect, useCallback } from 'react';
import {
  GameState,
  initializeGame,
  launchBall,
  updateGame,
  moveBucket,
  moveBucketDelta,
  getConstants,
} from '../game/physics';
import { audioEngine } from '../audio/AudioEngine';

const CANVAS_WIDTH = 900;
const CANVAS_HEIGHT = 1400;
const MAX_POWER = 1;
const MIN_POWER = 0.15;

// Peg color definitions
const PEG_COLORS: Record<string, { fill: string; glow: string; inner: string }> = {
  blue: {
    fill: '#3b82f6',
    glow: 'rgba(59, 130, 246, 0.8)',
    inner: '#93c5fd',
  },
  green: {
    fill: '#10b981',
    glow: 'rgba(16, 185, 129, 0.8)',
    inner: '#6ee7b7',
  },
  red: {
    fill: '#ef4444',
    glow: 'rgba(239, 68, 68, 0.8)',
    inner: '#fca5a5',
  },
  purple: {
    fill: '#a855f7',
    glow: 'rgba(168, 85, 247, 0.8)',
    inner: '#d8b4fe',
  },
  gold: {
    fill: '#fbbf24',
    glow: 'rgba(251, 191, 36, 1)',
    inner: '#fef3c7',
  },
};



export function RebondEtoileGame() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const shellRef = useRef<HTMLDivElement>(null);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [gameState, setGameState] = useState<GameState>(() => initializeGame(1));
  const [aimAngle, setAimAngle] = useState(Math.PI * 0.5);
  const [aimPower, setAimPower] = useState(0.55);
  const [isAiming, setIsAiming] = useState(true);
  const [audioStarted, setAudioStarted] = useState(false);
  const [showInstructions, setShowInstructions] = useState(true);
  const [musicEnabled, setMusicEnabled] = useState(true);
  const [sfxEnabled, setSfxEnabled] = useState(true);

  const animationFrameRef = useRef<number | null>(null);
  const lastTimeRef = useRef<number>(Date.now());
  const gameStateRef = useRef(gameState);
  const isAimingRef = useRef(isAiming);
  const aimAngleRef = useRef(aimAngle);
  const aimPowerRef = useRef(aimPower);
  const lastSoundComboRef = useRef(0);

  const constants = getConstants();

  useEffect(() => {
    const onChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onChange);
    return () => document.removeEventListener('fullscreenchange', onChange);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (!document.fullscreenElement) await shellRef.current?.requestFullscreen?.();
      else await document.exitFullscreen?.();
    } catch {
      /* refus du navigateur */
    }
  }, []);

  // Sync refs
  useEffect(() => {
    gameStateRef.current = gameState;
  }, [gameState]);
  useEffect(() => {
    isAimingRef.current = isAiming;
  }, [isAiming]);
  useEffect(() => {
    aimAngleRef.current = aimAngle;
  }, [aimAngle]);
  useEffect(() => {
    aimPowerRef.current = aimPower;
  }, [aimPower]);

  // Initialize audio on first interaction
  const initAudio = useCallback(() => {
    if (!audioStarted) {
      audioEngine.init();
      setAudioStarted(true);
    }
    audioEngine.resume();
  }, [audioStarted]);

  // Start music
  useEffect(() => {
    if (audioStarted && musicEnabled) {
      audioEngine.startMusic();
    }
    return () => audioEngine.stopMusic();
  }, [audioStarted, musicEnabled]);

  // Sound effects based on game state changes
  useEffect(() => {
    if (!audioStarted || !sfxEnabled) return;
    const prev = lastSoundComboRef.current;
    if (gameState.combo > prev && gameState.ball.active) {
      // Find the last hit peg
      const lastHitPeg = gameState.pegs
        .filter((p) => p.hit)
        .sort((a, b) => b.hitTime - a.hitTime)[0];
      if (lastHitPeg) {
        audioEngine.playPegHit(lastHitPeg.color, gameState.combo);
      }
    }
    lastSoundComboRef.current = gameState.combo;

    if (gameState.ballCaught) {
      audioEngine.playBucketCatch();
    }
    if (gameState.gameOver) {
      audioEngine.playGameOver();
    }
    if (gameState.gameWon) {
      audioEngine.playClearAll();
    }
  }, [gameState.combo, gameState.ballCaught, gameState.gameOver, gameState.gameWon, audioStarted, sfxEnabled, gameState.pegs]);

  // Game loop
  useEffect(() => {
    const animate = () => {
      const now = Date.now();
      const deltaTime = now - lastTimeRef.current;
      lastTimeRef.current = now;

      setGameState((prevState) => {
        const newState = updateGame(prevState, deltaTime);

        // Check if ball should reset to aiming
        if (
          !newState.ball.active &&
          !newState.ballCaught &&
          !newState.gameOver &&
          !newState.gameWon &&
          !newState.showLevelStart
        ) {
          if (!isAimingRef.current) {
            setIsAiming(true);
          }
        }

        return newState;
      });

      animationFrameRef.current = requestAnimationFrame(animate);
    };

    animationFrameRef.current = requestAnimationFrame(animate);
    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  // ── Rendering ────────────────────────────────────────────────────

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.save();
    ctx.clearRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

    // Screen shake offset
    const shakeX = gameState.screenShakeX || 0;
    const shakeY = gameState.screenShakeY || 0;
    ctx.translate(shakeX, shakeY);

    drawBackground(ctx, gameState);
    drawPegs(ctx, gameState);
    drawParticles(ctx, gameState);
    drawBucket(ctx, gameState);
    drawBall(ctx, gameState);
    if (isAiming) drawAim(ctx, gameState, aimAngle, aimPower);
    drawFloatingTexts(ctx, gameState);
    drawHUD(ctx, gameState);
    drawLevelStart(ctx, gameState);
    drawGameOver(ctx, gameState);
    drawGameWon(ctx, gameState);

    ctx.restore();
  }, [gameState, isAiming, aimAngle, aimPower]);

  // ── Input ────────────────────────────────────────────────────────

  const handleMouseMove = useCallback(
    (e: { clientX: number; clientY: number }) => {
      initAudio();
      const canvas = canvasRef.current;
      if (!canvas) return;

      const rect = canvas.getBoundingClientRect();
      const scaleX = CANVAS_WIDTH / rect.width;
      const scaleY = CANVAS_HEIGHT / rect.height;
      const mouseX = (e.clientX - rect.left) * scaleX;
      const mouseY = (e.clientY - rect.top) * scaleY;

      // Always move bucket
      setGameState((prev) => moveBucket(prev, mouseX));

      // Aim
      if (isAiming) {
        const dx = mouseX - gameStateRef.current.ball.x;
        const dy = mouseY - gameStateRef.current.ball.y;
        const angle = Math.atan2(dy, dx);

        // Only allow aiming downward
        if (dy > 10) {
          setAimAngle(angle);
        }
      }
    },
    [isAiming, initAudio]
  );

  const handleCanvasClick = useCallback(() => {
    initAudio();
    if (isAiming && !gameStateRef.current.gameOver) {
      setGameState((prev) => launchBall(prev, aimAngleRef.current, aimPowerRef.current));
      setIsAiming(false);
      if (sfxEnabled) audioEngine.playLaunch();
      setShowInstructions(false);
    }
  }, [isAiming, initAudio, sfxEnabled]);

  // Keyboard controls
  useEffect(() => {
    const keysPressed = new Set<string>();

    const handleKeyDown = (e: KeyboardEvent) => {
      initAudio();
      keysPressed.add(e.key);

      if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        if (isAiming && !gameStateRef.current.gameOver) {
          setGameState((prev) =>
            launchBall(prev, aimAngleRef.current, aimPowerRef.current)
          );
          setIsAiming(false);
          if (sfxEnabled) audioEngine.playLaunch();
          setShowInstructions(false);
        }
      }

      if (e.key === 'ArrowUp') {
        e.preventDefault();
        setAimPower((p) => Math.min(MAX_POWER, p + 0.03));
      }
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setAimPower((p) => Math.max(MIN_POWER, p - 0.03));
      }
      if (e.key === 'ArrowLeft') {
        e.preventDefault();
        setAimAngle((a) => Math.max(0.15, a - 0.04));
      }
      if (e.key === 'ArrowRight') {
        e.preventDefault();
        setAimAngle((a) => Math.min(Math.PI - 0.15, a + 0.04));
      }

      // Bucket movement with Q/D (AZERTY) or A/D
      if (e.key === 'q' || e.key === 'Q' || e.key === 'a' || e.key === 'A') {
        setGameState((prev) => moveBucketDelta(prev, -60));
      }
      if (e.key === 'd' || e.key === 'D') {
        setGameState((prev) => moveBucketDelta(prev, 60));
      }

      if ((e.key === 'r' || e.key === 'R') && gameStateRef.current.gameOver) {
        setGameState(initializeGame(1));
        setIsAiming(true);
        lastTimeRef.current = Date.now();
      }
      if ((e.key === 'r' || e.key === 'R') && gameStateRef.current.gameWon) {
        setGameState(initializeGame(gameStateRef.current.level + 1));
        setIsAiming(true);
        lastTimeRef.current = Date.now();
      }

      if (e.key === 'm' || e.key === 'M') {
        setMusicEnabled((v) => !v);
      }
      if (e.key === 'n' || e.key === 'N') {
        setSfxEnabled((v) => !v);
      }
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      keysPressed.delete(e.key);
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
    };
  }, [isAiming, initAudio, constants.BUCKET_WIDTH, sfxEnabled]);

  // ── Component ────────────────────────────────────────────────────

  return (
    <div ref={shellRef} role="main" className={`flex flex-col items-center justify-center min-h-screen bg-[#0a0a1a] gap-3 p-4 select-none overflow-hidden ${isFullscreen ? 'justify-start pt-2' : ''}`}>
      {/* Header */}
      <div className="text-center relative z-10">
        <h1
          className="text-5xl font-bold tracking-tight mb-1"
          style={{
            fontFamily: "'Fredoka', sans-serif",
            background: 'linear-gradient(135deg, #60a5fa, #a78bfa, #f472b6)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            filter: 'drop-shadow(0 2px 8px rgba(120,80,255,0.5))',
          }}
        >
          ✨ REBOND ÉTOILÉ ✨
        </h1>
        <p className="text-violet-300/70 text-sm" style={{ fontFamily: "'Fredoka', sans-serif" }}>
          Créé par Geoffroy Streit (Hylst), avec l'aide d'une IA · Graphismes générés par IA
        </p>
      </div>

      {/* Canvas */}
      <div className="relative">
        <canvas
          ref={canvasRef}
          width={CANVAS_WIDTH}
          height={CANVAS_HEIGHT}
          onClick={handleCanvasClick}
          onMouseMove={handleMouseMove}
          onPointerMove={handleMouseMove}
          className="rounded-2xl shadow-[0_0_60px_rgba(120,80,255,0.3)] cursor-crosshair w-auto"
          style={{
            border: '3px solid rgba(120,80,255,0.3)',
            imageRendering: 'auto',
            maxWidth: '100%',
            maxHeight: isFullscreen ? 'calc(100dvh - 7.5rem)' : '75vh',
            touchAction: 'none',
          }}
        />

        {/* Overlay instructions */}
        {showInstructions && (
          <div className="absolute inset-0 flex items-center justify-center rounded-2xl pointer-events-none">
            <div className="bg-black/80 backdrop-blur-md rounded-2xl p-6 border border-violet-500/30 max-w-xs text-center pointer-events-auto">
              <h2 className="text-violet-300 text-xl font-bold mb-3" style={{ fontFamily: "'Fredoka', sans-serif" }}>
                Comment Jouer
              </h2>
              <div className="text-slate-300 text-sm space-y-2 text-left">
                <p>🖱️ <b>Souris</b> : Viser et déplacer le panier</p>
                <p>📱 <b>Tactile</b> : le doigt vise et déplace le panier</p>
                <p>⬆️⬇️ <b>Flèches haut/bas</b> : Puissance ±</p>
                <p>⬅️➡️ <b>Flèches gauche/droite</b> : Angle ±</p>
                <p>🎯 <b>Clic, tap ou Espace</b> : Lancer la balle</p>
                <p>🅰️♎ <b>Q/D</b> ou <b>A/D</b> : Déplacer le panier</p>
                <p>🎵 <b>M</b> : Musique ON/OFF | <b>N</b> : SFX ON/OFF</p>
                <p>🔄 <b>R</b> : Recommencer / Niveau suivant</p>
              </div>
              <p className="text-violet-400 text-xs mt-3">Cliquez ou touchez pour jouer !</p>
            </div>
          </div>
        )}
      </div>

      {/* Controls bar */}
      <div className="flex flex-wrap items-center justify-center gap-3 text-slate-400 text-sm" style={{ fontFamily: "'Fredoka', sans-serif" }}>
        <button
          onClick={() => setMusicEnabled((v) => !v)}
          className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 transition-colors border border-slate-700 hover:border-violet-500/50"
        >
          {musicEnabled ? '🎵 ON' : '🔇 OFF'}
        </button>
        <button
          onClick={() => setSfxEnabled((v) => !v)}
          className="px-3 py-1.5 rounded-lg bg-slate-800/80 hover:bg-slate-700 transition-colors border border-slate-700 hover:border-violet-500/50"
        >
          {sfxEnabled ? '🔊 ON' : '🔇 OFF'}
        </button>
        <button
          onClick={toggleFullscreen}
          aria-label={isFullscreen ? 'Quitter le plein écran' : 'Passer en plein écran'}
          className="min-h-11 px-4 py-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 transition-colors border border-slate-700 hover:border-violet-500/50"
        >
          {isFullscreen ? '⤡ Quitter' : '⛶ Plein écran'}
        </button>
        <span className="text-slate-600 hidden sm:inline">|</span>
        <span>🎯 Puissance: <b className="text-indigo-300">{Math.round(aimPower * 100)}%</b></span>
        <span className="text-slate-600 hidden sm:inline">|</span>
        <span>🏀 Panier: <b className="text-orange-400">+50 000</b></span>
      </div>
    </div>
  );
}

// ── Drawing Functions ──────────────────────────────────────────────────

function drawBackground(ctx: CanvasRenderingContext2D, state: GameState) {
  // Deep gradient background
  const grad = ctx.createLinearGradient(0, 0, 0, CANVAS_HEIGHT);
  grad.addColorStop(0, '#0f0c29');
  grad.addColorStop(0.3, '#1a1040');
  grad.addColorStop(0.6, '#24243e');
  grad.addColorStop(1, '#0f0c29');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Animated stars
  const time = state.time * 0.02;
  for (let i = 0; i < 50; i++) {
    const x = ((i * 137.5) % CANVAS_WIDTH);
    const y = ((i * 97.3) % CANVAS_HEIGHT);
    const twinkle = Math.sin(time + i * 0.7) * 0.5 + 0.5;
    ctx.fillStyle = `rgba(200, 200, 255, ${0.1 + twinkle * 0.3})`;
    ctx.beginPath();
    ctx.arc(x, y, 1 + twinkle, 0, Math.PI * 2);
    ctx.fill();
  }

  // Side borders glow
  const borderGrad = ctx.createLinearGradient(0, 0, 40, 0);
  borderGrad.addColorStop(0, 'rgba(100, 50, 200, 0.3)');
  borderGrad.addColorStop(1, 'rgba(100, 50, 200, 0)');
  ctx.fillStyle = borderGrad;
  ctx.fillRect(0, 0, 40, CANVAS_HEIGHT);

  const borderGrad2 = ctx.createLinearGradient(CANVAS_WIDTH, 0, CANVAS_WIDTH - 40, 0);
  borderGrad2.addColorStop(0, 'rgba(100, 50, 200, 0.3)');
  borderGrad2.addColorStop(1, 'rgba(100, 50, 200, 0)');
  ctx.fillStyle = borderGrad2;
  ctx.fillRect(CANVAS_WIDTH - 40, 0, 40, CANVAS_HEIGHT);

  // Fever mode background pulse
  if (state.feverMode) {
    const pulse = Math.sin(state.time * 0.1) * 0.5 + 0.5;
    ctx.fillStyle = `rgba(255, 200, 0, ${0.03 + pulse * 0.05})`;
    ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);
  }
}

function drawPegs(ctx: CanvasRenderingContext2D, state: GameState) {
  const time = state.time * 0.03;

  for (const peg of state.pegs) {
    const colors = PEG_COLORS[peg.color];
    const bob = Math.sin(time + peg.bobOffset) * 2;

    if (peg.hit) {
      // Hit peg : fading ghost
      const alpha = Math.max(0, 0.15 - peg.glowIntensity * 0.1);
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#334155';
      ctx.beginPath();
      ctx.arc(peg.x, peg.y + bob, peg.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;
      continue;
    }

    // Glow ring
    if (peg.glowIntensity > 0) {
      const glowRadius = peg.radius + 15 * peg.glowIntensity;
      const glowGrad = ctx.createRadialGradient(
        peg.x, peg.y + bob, peg.radius * 0.5,
        peg.x, peg.y + bob, glowRadius
      );
      glowGrad.addColorStop(0, colors.glow);
      glowGrad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glowGrad;
      ctx.beginPath();
      ctx.arc(peg.x, peg.y + bob, glowRadius, 0, Math.PI * 2);
      ctx.fill();
    }

    // Outer glow (always on for gold)
    if (peg.color === 'gold') {
      const goldGlow = ctx.createRadialGradient(
        peg.x, peg.y + bob, peg.radius,
        peg.x, peg.y + bob, peg.radius + 10
      );
      goldGlow.addColorStop(0, 'rgba(251, 191, 36, 0.4)');
      goldGlow.addColorStop(1, 'rgba(251, 191, 36, 0)');
      ctx.fillStyle = goldGlow;
      ctx.beginPath();
      ctx.arc(peg.x, peg.y + bob, peg.radius + 10, 0, Math.PI * 2);
      ctx.fill();
    }

    // Main peg body
    const pegGrad = ctx.createRadialGradient(
      peg.x - peg.radius * 0.3, peg.y + bob - peg.radius * 0.3, peg.radius * 0.1,
      peg.x, peg.y + bob, peg.radius
    );
    pegGrad.addColorStop(0, colors.inner);
    pegGrad.addColorStop(0.7, colors.fill);
    pegGrad.addColorStop(1, darkenColor(colors.fill, 0.6));

    ctx.fillStyle = pegGrad;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y + bob, peg.radius, 0, Math.PI * 2);
    ctx.fill();

    // Shine highlight
    ctx.fillStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.beginPath();
    ctx.arc(peg.x - peg.radius * 0.25, peg.y + bob - peg.radius * 0.25, peg.radius * 0.35, 0, Math.PI * 2);
    ctx.fill();

    // Thin border
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.25)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(peg.x, peg.y + bob, peg.radius, 0, Math.PI * 2);
    ctx.stroke();

    // Gold sparkle animation
    if (peg.color === 'gold') {
      const sparkle = Math.sin(time * 3 + peg.bobOffset * 5) * 0.5 + 0.5;
      ctx.fillStyle = `rgba(255, 255, 200, ${sparkle * 0.8})`;
      ctx.beginPath();
      ctx.arc(
        peg.x + Math.cos(time * 2 + peg.bobOffset) * 5,
        peg.y + bob + Math.sin(time * 2 + peg.bobOffset) * 5,
        2 + sparkle * 2,
        0,
        Math.PI * 2
      );
      ctx.fill();
    }
  }
}

function drawBall(ctx: CanvasRenderingContext2D, state: GameState) {
  const ball = state.ball;

  // Trail
  if (ball.trail.length > 1) {
    for (let i = 0; i < ball.trail.length - 1; i++) {
      const alpha = (1 - i / ball.trail.length) * 0.5;
      const size = ball.radius * (1 - i / ball.trail.length) * 0.8;
      ctx.fillStyle = state.feverMode
        ? `rgba(255, 200, 50, ${alpha})`
        : `rgba(150, 180, 255, ${alpha})`;
      ctx.beginPath();
      ctx.arc(ball.trail[i].x, ball.trail[i].y, size, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (!ball.active && state.hitPegsThisShot === 0 && !state.ballCaught) {
    // Static ball at launcher
    drawLauncherBall(ctx, ball.x, ball.y, ball.radius);
    return;
  }

  if (!ball.active && state.ballCaught) return;
  if (!ball.active && state.ballsRemaining > 0) {
    drawLauncherBall(ctx, ball.x, ball.y, ball.radius);
    return;
  }

  if (!ball.active) return;

  // Ball glow
  const glowColor = state.feverMode ? 'rgba(255, 200, 50, 0.5)' : 'rgba(150, 180, 255, 0.5)';
  const ballGlow = ctx.createRadialGradient(ball.x, ball.y, ball.radius, ball.x, ball.y, ball.radius * 3);
  ballGlow.addColorStop(0, glowColor);
  ballGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = ballGlow;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius * 3, 0, Math.PI * 2);
  ctx.fill();

  // Ball body
  const ballGrad = ctx.createRadialGradient(
    ball.x - ball.radius * 0.3, ball.y - ball.radius * 0.3, 1,
    ball.x, ball.y, ball.radius
  );
  if (state.feverMode) {
    ballGrad.addColorStop(0, '#fffbe8');
    ballGrad.addColorStop(0.5, '#fbbf24');
    ballGrad.addColorStop(1, '#d97706');
  } else {
    ballGrad.addColorStop(0, '#ffffff');
    ballGrad.addColorStop(0.5, '#c7d2fe');
    ballGrad.addColorStop(1, '#818cf8');
  }

  ctx.fillStyle = ballGrad;
  ctx.beginPath();
  ctx.arc(ball.x, ball.y, ball.radius, 0, Math.PI * 2);
  ctx.fill();

  // Shine
  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
  ctx.beginPath();
  ctx.arc(ball.x - ball.radius * 0.2, ball.y - ball.radius * 0.2, ball.radius * 0.35, 0, Math.PI * 2);
  ctx.fill();
}

function drawLauncherBall(ctx: CanvasRenderingContext2D, x: number, y: number, r: number) {
  // Static launcher ball
  const grad = ctx.createRadialGradient(x - r * 0.3, y - r * 0.3, 1, x, y, r);
  grad.addColorStop(0, '#e0e7ff');
  grad.addColorStop(0.5, '#a5b4fc');
  grad.addColorStop(1, '#6366f1');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();

  ctx.fillStyle = 'rgba(255, 255, 255, 0.5)';
  ctx.beginPath();
  ctx.arc(x - r * 0.2, y - r * 0.2, r * 0.3, 0, Math.PI * 2);
  ctx.fill();

  // Pulsing ring
  const pulse = Math.sin(Date.now() * 0.005) * 0.3 + 0.7;
  ctx.strokeStyle = `rgba(129, 140, 248, ${pulse * 0.5})`;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.arc(x, y, r + 8 + pulse * 4, 0, Math.PI * 2);
  ctx.stroke();
}

function drawAim(
  ctx: CanvasRenderingContext2D,
  state: GameState,
  angle: number,
  power: number
) {
  const bx = state.ball.x;
  const by = state.ball.y;

  // Project trajectory with physics
  const speed = 6 + power * 18;
  let vx = Math.cos(angle) * speed;
  let vy = Math.sin(angle) * speed;
  let px = bx;
  let py = by;

  ctx.setLineDash([4, 8]);
  ctx.strokeStyle = 'rgba(165, 180, 252, 0.4)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(px, py);

  const gravity = 0.55;
  for (let i = 0; i < 120; i++) {
    vy += gravity;
    vx *= 0.998;
    vy *= 0.998;
    px += vx;
    py += vy;

    // Wall bounce
    if (px < 0) { px = 0; vx = -vx * 0.82; }
    if (px > CANVAS_WIDTH) { px = CANVAS_WIDTH; vx = -vx * 0.82; }
    if (py < 0) { py = 0; vy = -vy * 0.6; }

    if (i % 3 === 0) {
      const alpha = 0.4 * (1 - i / 120);
      ctx.fillStyle = `rgba(165, 180, 252, ${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, 2, 0, Math.PI * 2);
      ctx.fill();
    }

    if (py > CANVAS_HEIGHT + 50) break;
  }
  ctx.setLineDash([]);

  // Direction arrow at ball
  const arrowLen = 50 + power * 30;
  const ax = bx + Math.cos(angle) * arrowLen;
  const ay = by + Math.sin(angle) * arrowLen;

  const arrowGrad = ctx.createLinearGradient(bx, by, ax, ay);
  arrowGrad.addColorStop(0, 'rgba(129, 140, 248, 0.8)');
  arrowGrad.addColorStop(1, 'rgba(165, 180, 252, 0.2)');

  ctx.strokeStyle = arrowGrad;
  ctx.lineWidth = 3;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(ax, ay);
  ctx.stroke();

  // Arrowhead
  const headAngle = angle;
  const headLen = 12;
  ctx.fillStyle = 'rgba(165, 180, 252, 0.8)';
  ctx.beginPath();
  ctx.moveTo(ax, ay);
  ctx.lineTo(
    ax - Math.cos(headAngle - 0.4) * headLen,
    ay - Math.sin(headAngle - 0.4) * headLen
  );
  ctx.lineTo(
    ax - Math.cos(headAngle + 0.4) * headLen,
    ay - Math.sin(headAngle + 0.4) * headLen
  );
  ctx.closePath();
  ctx.fill();

  // Power bar
  drawPowerBar(ctx, power);

  // Angle indicator
  ctx.fillStyle = 'rgba(200, 200, 255, 0.5)';
  ctx.font = '12px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(
    `${Math.round((angle * 180) / Math.PI)}°`,
    bx + Math.cos(angle) * 70,
    by + Math.sin(angle) * 70 - 10
  );
}

function drawPowerBar(ctx: CanvasRenderingContext2D, power: number) {
  const x = 20;
  const y = 30;
  const w = 180;
  const h = 16;

  // Background
  ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.beginPath();
  ctx.roundRect(x - 2, y - 2, w + 4, h + 4, 6);
  ctx.fill();

  // Track
  ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 4);
  ctx.fill();

  // Fill
  const powerGrad = ctx.createLinearGradient(x, y, x + w * power, y);
  if (power < 0.5) {
    powerGrad.addColorStop(0, '#34d399');
    powerGrad.addColorStop(1, '#10b981');
  } else if (power < 0.8) {
    powerGrad.addColorStop(0, '#fbbf24');
    powerGrad.addColorStop(1, '#f59e0b');
  } else {
    powerGrad.addColorStop(0, '#f97316');
    powerGrad.addColorStop(1, '#ef4444');
  }
  ctx.fillStyle = powerGrad;
  ctx.beginPath();
  ctx.roundRect(x, y, w * power, h, 4);
  ctx.fill();

  // Glow
  ctx.shadowColor = power > 0.7 ? '#ef4444' : '#34d399';
  ctx.shadowBlur = 8;
  ctx.beginPath();
  ctx.roundRect(x, y, w * power, h, 4);
  ctx.fill();
  ctx.shadowBlur = 0;

  // Text
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px Fredoka, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText(`Puissance: ${Math.round(power * 100)}%`, x + 6, y + 12);
}

function drawBucket(ctx: CanvasRenderingContext2D, state: GameState) {
  const c = getConstants();
  const bx = state.bucketX;
  const by = c.BUCKET_Y;
  const bw = c.BUCKET_WIDTH;
  const bh = c.BUCKET_HEIGHT;
  const gap = c.BUCKET_GAP;

  // Glow under bucket
  const bucketGlow = ctx.createRadialGradient(
    bx + bw / 2, by + bh, bw * 0.3,
    bx + bw / 2, by + bh, bw * 0.8
  );
  bucketGlow.addColorStop(0, 'rgba(249, 115, 22, 0.3)');
  bucketGlow.addColorStop(1, 'rgba(249, 115, 22, 0)');
  ctx.fillStyle = bucketGlow;
  ctx.beginPath();
  ctx.arc(bx + bw / 2, by + bh, bw * 0.8, 0, Math.PI * 2);
  ctx.fill();

  // Bucket body (trapezoidal)
  const bucketGrad = ctx.createLinearGradient(bx, by, bx, by + bh);
  bucketGrad.addColorStop(0, '#fb923c');
  bucketGrad.addColorStop(0.5, '#ea580c');
  bucketGrad.addColorStop(1, '#c2410c');

  ctx.fillStyle = bucketGrad;
  ctx.beginPath();
  ctx.moveTo(bx, by);
  ctx.lineTo(bx + bw, by);
  ctx.lineTo(bx + bw - 5, by + bh);
  ctx.lineTo(bx + 5, by + bh);
  ctx.closePath();
  ctx.fill();

  // Inner (opening)
  ctx.fillStyle = 'rgba(0, 0, 0, 0.4)';
  ctx.beginPath();
  ctx.moveTo(bx + gap / 2, by);
  ctx.lineTo(bx + bw - gap / 2, by);
  ctx.lineTo(bx + bw - gap / 2 - 3, by + 8);
  ctx.lineTo(bx + gap / 2 + 3, by + 8);
  ctx.closePath();
  ctx.fill();

  // Rim
  ctx.strokeStyle = '#fdba74';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(bx - 2, by);
  ctx.lineTo(bx + bw + 2, by);
  ctx.stroke();

  // Bucket catch flash
  if (state.ballCaught && state.ball.active === false) {
    const flash = Math.sin(state.time * 0.2) * 0.3 + 0.5;
    ctx.fillStyle = `rgba(255, 215, 0, ${flash})`;
    ctx.beginPath();
    ctx.roundRect(bx - 5, by - 5, bw + 10, bh + 10, 4);
    ctx.fill();
  }
}

function drawParticles(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const p of state.particles) {
    const alpha = Math.max(0, p.life / p.maxLife);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);
    ctx.globalAlpha = alpha;

    if (p.type === 'star') {
      drawStar(ctx, 0, 0, p.size, p.color);
    } else if (p.type === 'spark') {
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.size * 2, -0.5, p.size * 4, 1);
      ctx.fillRect(-0.5, -p.size * 2, 1, p.size * 4);
    } else {
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, p.size, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

function drawStar(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const angle = (Math.PI * 2 * i) / 5 - Math.PI / 2;
    const innerAngle = angle + Math.PI / 5;
    ctx.lineTo(x + Math.cos(angle) * size, y + Math.sin(angle) * size);
    ctx.lineTo(x + Math.cos(innerAngle) * size * 0.4, y + Math.sin(innerAngle) * size * 0.4);
  }
  ctx.closePath();
  ctx.fill();
}

function drawFloatingTexts(ctx: CanvasRenderingContext2D, state: GameState) {
  for (const ft of state.floatingTexts) {
    const alpha = Math.max(0, ft.life / ft.maxLife);
    const scale = 1 + (1 - alpha) * 0.3;
    ctx.save();
    ctx.translate(ft.x, ft.y);
    ctx.scale(scale, scale);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = ft.color;
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.6)';
    ctx.lineWidth = 3;
    ctx.font = `bold ${ft.size}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeText(ft.text, 0, 0);
    ctx.fillText(ft.text, 0, 0);
    ctx.globalAlpha = 1;
    ctx.restore();
  }
}

function drawHUD(ctx: CanvasRenderingContext2D, state: GameState) {
  // Score
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 28px Fredoka, sans-serif';
  ctx.textAlign = 'right';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 3;
  ctx.strokeText(`${state.score.toLocaleString()} pts`, CANVAS_WIDTH - 20, CANVAS_HEIGHT - 20);
  ctx.fillText(`${state.score.toLocaleString()} pts`, CANVAS_WIDTH - 20, CANVAS_HEIGHT - 20);

  // Balls remaining
  ctx.textAlign = 'left';
  ctx.fillStyle = '#c4b5fd';
  ctx.font = 'bold 22px Fredoka, sans-serif';
  ctx.strokeText(`Balles: ${state.ballsRemaining}`, 20, CANVAS_HEIGHT - 20);
  ctx.fillText(`Balles: ${state.ballsRemaining}`, 20, CANVAS_HEIGHT - 20);

  // Balls visual
  for (let i = 0; i < state.ballsRemaining; i++) {
    const bx = 140 + i * 28;
    const by = CANVAS_HEIGHT - 28;
    ctx.fillStyle = '#a5b4fc';
    ctx.beginPath();
    ctx.arc(bx, by, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,0.4)';
    ctx.beginPath();
    ctx.arc(bx - 2, by - 2, 3, 0, Math.PI * 2);
    ctx.fill();
  }

  // Combo
  if (state.combo > 0) {
    const comboAlpha = Math.min(1, state.combo / 5);
    ctx.globalAlpha = comboAlpha;
    ctx.fillStyle = '#fbbf24';
    ctx.font = `bold ${20 + state.combo}px Fredoka, sans-serif`;
    ctx.textAlign = 'center';
    ctx.strokeText(`COMBO x${state.combo}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 60);
    ctx.fillText(`COMBO x${state.combo}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 60);
    ctx.globalAlpha = 1;
  }

  // Multiplier
  if (state.multiplier > 1) {
    const pulse = Math.sin(state.time * 0.1) * 0.2 + 0.8;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 24px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText(`MULTIPLICATEUR x${state.multiplier}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 90);
    ctx.fillText(`MULTIPLICATEUR x${state.multiplier}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT - 90);
    ctx.globalAlpha = 1;
  }

  // Level
  ctx.fillStyle = 'rgba(200, 200, 255, 0.5)';
  ctx.font = '14px Fredoka, sans-serif';
  ctx.textAlign = 'right';
  ctx.fillText(`Niveau ${state.level}`, CANVAS_WIDTH - 20, 25);

  // Pegs remaining
  const remaining = state.pegs.filter((p) => !p.hit).length;
  const total = state.pegs.length;
  ctx.textAlign = 'left';
  ctx.fillText(`Clous: ${remaining}/${total}`, 20, 60);

  // Fever indicator
  if (state.feverMode) {
    const pulse = Math.sin(state.time * 0.15) * 0.3 + 0.7;
    ctx.globalAlpha = pulse;
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 32px Fredoka, sans-serif';
    ctx.textAlign = 'center';
    ctx.strokeText('🔥 FEVER ! 🔥', CANVAS_WIDTH / 2, 100);
    ctx.fillText('🔥 FEVER ! 🔥', CANVAS_WIDTH / 2, 100);
    ctx.globalAlpha = 1;
  }
}

function drawLevelStart(ctx: CanvasRenderingContext2D, state: GameState) {
  if (!state.showLevelStart) return;

  const alpha = Math.min(1, state.levelStartTimer / 30);
  ctx.fillStyle = `rgba(0, 0, 0, ${alpha * 0.6})`;
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#a78bfa';
  ctx.font = 'bold 60px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`NIVEAU ${state.level}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 40);

  ctx.fillStyle = '#c4b5fd';
  ctx.font = '24px Fredoka, sans-serif';
  ctx.fillText(`Clous bleus à éliminer: ${state.bluePegsRemaining}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 20);

  ctx.fillStyle = '#fbbf24';
  ctx.fillText(`Clous or: ${state.orangePegsRemaining}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 60);

  ctx.globalAlpha = 1;
}

function drawGameOver(ctx: CanvasRenderingContext2D, state: GameState) {
  if (!state.gameOver) return;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.75)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  ctx.fillStyle = '#ef4444';
  ctx.font = 'bold 56px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 4;
  ctx.strokeText('PARTIE TERMINÉE', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 80);
  ctx.fillText('PARTIE TERMINÉE', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 80);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px Fredoka, sans-serif';
  ctx.strokeText(`Score Final: ${state.score.toLocaleString()}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
  ctx.fillText(`Score Final: ${state.score.toLocaleString()}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);

  ctx.fillStyle = '#c4b5fd';
  ctx.font = '22px Fredoka, sans-serif';
  ctx.strokeText(`Combo Max: x${state.maxCombo}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);
  ctx.fillText(`Combo Max: x${state.maxCombo}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);

  const clousRestants = state.pegs.filter((p) => !p.hit).length;
  ctx.strokeText(`Clous restants: ${clousRestants}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 65);
  ctx.fillText(`Clous restants: ${clousRestants}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 65);

  ctx.fillStyle = '#fbbf24';
  ctx.font = '20px Fredoka, sans-serif';
  ctx.strokeText('Appuyez sur R pour recommencer', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 120);
  ctx.fillText('Appuyez sur R pour recommencer', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 120);
}

function drawGameWon(ctx: CanvasRenderingContext2D, state: GameState) {
  if (!state.gameWon) return;

  ctx.fillStyle = 'rgba(0, 0, 0, 0.7)';
  ctx.fillRect(0, 0, CANVAS_WIDTH, CANVAS_HEIGHT);

  // Confetti effect
  const time = state.time * 0.05;
  for (let i = 0; i < 30; i++) {
    const x = (Math.sin(time + i * 1.3) * 0.5 + 0.5) * CANVAS_WIDTH;
    const y = ((time * 50 + i * 97) % CANVAS_HEIGHT);
    const colors = ['#fbbf24', '#a78bfa', '#f472b6', '#34d399', '#60a5fa'];
    ctx.fillStyle = colors[i % colors.length];
    ctx.globalAlpha = 0.7;
    ctx.fillRect(x, y, 8, 8);
  }
  ctx.globalAlpha = 1;

  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 64px Fredoka, sans-serif';
  ctx.textAlign = 'center';
  ctx.strokeStyle = 'rgba(0, 0, 0, 0.5)';
  ctx.lineWidth = 4;
  ctx.strokeText('🎉 VICTOIRE ! 🎉', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 80);
  ctx.fillText('🎉 VICTOIRE ! 🎉', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 80);

  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 36px Fredoka, sans-serif';
  ctx.strokeText(`Score: ${state.score.toLocaleString()}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);
  ctx.fillText(`Score: ${state.score.toLocaleString()}`, CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 - 20);

  ctx.fillStyle = '#c4b5fd';
  ctx.font = '24px Fredoka, sans-serif';
  ctx.strokeText('Tous les clous bleus éliminés !', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);
  ctx.fillText('Tous les clous bleus éliminés !', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 30);

  ctx.fillStyle = '#34d399';
  ctx.font = '22px Fredoka, sans-serif';
  ctx.strokeText('Appuyez sur R pour le niveau suivant', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 80);
  ctx.fillText('Appuyez sur R pour le niveau suivant', CANVAS_WIDTH / 2, CANVAS_HEIGHT / 2 + 80);
}

// ── Helpers ────────────────────────────────────────────────────────

function darkenColor(hex: string, factor: number): string {
  const r = parseInt(hex.slice(1, 3), 16);
  const g = parseInt(hex.slice(3, 5), 16);
  const b = parseInt(hex.slice(5, 7), 16);
  return `rgb(${Math.floor(r * factor)}, ${Math.floor(g * factor)}, ${Math.floor(b * factor)})`;
}


