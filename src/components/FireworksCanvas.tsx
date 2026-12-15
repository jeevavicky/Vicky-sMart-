import React, { useEffect, useRef } from 'react';

export interface FireworksCanvasProps {
  /** 'splash' uses luminous gold/white/coral tones on emerald backdrop; 'storefront' uses vivid jewel/gold/vermilion tones tuned for light surfaces */
  variant?: 'splash' | 'storefront';
  /** Enable or pause ambient sky shots & firecrackers */
  enabled?: boolean;
  /** Increment this counter to trigger an immediate celebratory multi-rocket volley */
  burstSignal?: number;
  className?: string;
}

interface TrailPoint {
  x: number;
  y: number;
}

interface Rocket {
  x: number;
  y: number;
  vx: number;
  vy: number;
  targetY: number;
  color: string;
  secondaryColor: string;
  pattern: 'chrysanthemum' | 'double-ring' | 'willow';
  trail: TrailPoint[];
  scale: number;
}

interface Spark {
  x: number;
  y: number;
  vx: number;
  vy: number;
  alpha: number;
  decay: number;
  color: string;
  size: number;
  gravity: number;
  drag: number;
  twinkle: boolean;
  crackle?: boolean;
  prevX: number;
  prevY: number;
  streak: boolean;
}

interface ShockRing {
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  color: string;
  lineWidth: number;
}

interface CrackerChain {
  x: number;
  y: number;
  popsLeft: number;
  nextPopAt: number;
  direction: number;
}

interface FountainEmitter {
  x: number;
  y: number;
  endAt: number;
  colorPalette: string[];
}

const STOREFRONT_PALETTES: [string, string][] = [
  ['#D97706', '#F59E0B'], // Burnished Festive Gold
  ['#E11D48', '#FB7185'], // Firecracker Vermilion Rose
  ['#059669', '#F59E0B'], // Vicky's Mart Emerald & Gold
  ['#EA580C', '#FACC15'], // Warm Cracker Orange & Amber
  ['#9333EA', '#F59E0B'], // Festive Magenta-Violet & Gold
];

const SPLASH_PALETTES: [string, string][] = [
  ['#FEF08A', '#F5C542'], // Bright Champagne Gold
  ['#FFFFFF', '#FDE047'], // Starlight White & Gold
  ['#FDA4AF', '#FDE68A'], // Warm Rose Spark & Champagne
  ['#6EE7B7', '#FEF08A'], // Luminous Mint & Gold
  ['#FDBA74', '#FFFBEB'], // Festive Amber Spark
];

const rand = (min: number, max: number) => Math.random() * (max - min) + min;
const pick = <T,>(arr: T[]): T => arr[Math.floor(Math.random() * arr.length)];

export const FireworksCanvas: React.FC<FireworksCanvasProps> = ({
  variant = 'storefront',
  enabled = true,
  burstSignal = 0,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const enabledRef = useRef(enabled);
  const prevEnabledRef = useRef(enabled);
  const triggerSaluteRef = useRef<(() => void) | null>(null);
  const triggerWelcomeRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const wasEnabled = prevEnabledRef.current;
    enabledRef.current = enabled;
    prevEnabledRef.current = enabled;
    if (!wasEnabled && enabled && triggerWelcomeRef.current) {
      triggerWelcomeRef.current();
    }
  }, [enabled]);

  useEffect(() => {
    if (burstSignal > 0 && enabledRef.current && triggerSaluteRef.current) {
      triggerSaluteRef.current();
    }
  }, [burstSignal]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      window.matchMedia &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const isSplash = variant === 'splash';
    const palettes = isSplash ? SPLASH_PALETTES : STOREFRONT_PALETTES;
    const maxParticles = isSplash ? 260 : 190;

    let width = 0;
    let height = 0;
    let dpr = 1;
    let rafId = 0;
    let lastTime = performance.now();

    const rockets: Rocket[] = [];
    const sparks: Spark[] = [];
    const rings: ShockRing[] = [];
    const chains: CrackerChain[] = [];
    const fountains: FountainEmitter[] = [];

    const resize = () => {
      dpr = Math.min(window.devicePixelRatio || 1, 2);
      const rect = canvas.parentElement?.getBoundingClientRect();
      width = isSplash && rect && rect.width > 0 ? rect.width : window.innerWidth;
      height = isSplash && rect && rect.height > 0 ? rect.height : window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };

    resize();
    window.addEventListener('resize', resize);

    const pushSpark = (spark: Spark) => {
      if (sparks.length >= maxParticles) {
        sparks.shift();
      }
      sparks.push(spark);
    };

    const launchSkyShot = (xRatio?: number, targetYRatio?: number, forcePattern?: Rocket['pattern']) => {
      const [primary, secondary] = pick(palettes);
      const patterns: Rocket['pattern'][] = ['chrysanthemum', 'double-ring', 'willow'];
      const startX = xRatio !== undefined ? width * xRatio : rand(width * 0.1, width * 0.9);
      const startY = height + 8;
      const targetY =
        targetYRatio !== undefined
          ? height * targetYRatio
          : isSplash
          ? rand(height * 0.14, height * 0.42)
          : rand(height * 0.12, height * 0.36);

      // Gentle drift toward center-ish sky so edge launches stay cleanly in view
      const centerBias = (width * 0.5 - startX) * rand(0.04, 0.14);
      const flightFrames = rand(36, 48);
      const vx = centerBias / flightFrames + rand(-0.6, 0.6);
      const vy = -((startY - targetY) / flightFrames) - rand(1.1, 1.8);

      rockets.push({
        x: startX,
        y: startY,
        vx,
        vy,
        targetY,
        color: primary,
        secondaryColor: secondary,
        pattern: forcePattern || pick(patterns),
        trail: [{ x: startX, y: startY }],
        scale: isSplash ? rand(0.95, 1.2) : rand(0.82, 1.08),
      });
    };

    const explodeSkyShot = (rocket: Rocket) => {
      const { x, y, color, secondaryColor, pattern, scale } = rocket;

      // Crisp expanding flash ring
      rings.push({
        x,
        y,
        radius: 4,
        maxRadius: (isSplash ? 56 : 46) * scale,
        alpha: isSplash ? 0.65 : 0.42,
        color,
        lineWidth: isSplash ? 2.2 : 1.8,
      });

      if (pattern === 'double-ring') {
        const outerCount = Math.floor((isSplash ? 30 : 24) * scale);
        const innerCount = Math.floor((isSplash ? 16 : 14) * scale);

        for (let i = 0; i < outerCount; i++) {
          const angle = (Math.PI * 2 * i) / outerCount + rand(-0.06, 0.06);
          const speed = rand(3.1, 4.4) * scale;
          pushSpark({
            x,
            y,
            prevX: x,
            prevY: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alpha: 1,
            decay: rand(0.014, 0.022),
            color,
            size: rand(1.9, 2.9),
            gravity: 0.055,
            drag: 0.962,
            twinkle: true,
            crackle: i % 4 === 0,
            streak: true,
          });
        }

        for (let i = 0; i < innerCount; i++) {
          const angle = (Math.PI * 2 * i) / innerCount + rand(-0.08, 0.08);
          const speed = rand(1.5, 2.4) * scale;
          pushSpark({
            x,
            y,
            prevX: x,
            prevY: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alpha: 1,
            decay: rand(0.017, 0.025),
            color: secondaryColor,
            size: rand(1.6, 2.5),
            gravity: 0.045,
            drag: 0.958,
            twinkle: true,
            streak: true,
          });
        }
      } else if (pattern === 'willow') {
        const count = Math.floor((isSplash ? 34 : 26) * scale);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + rand(-0.1, 0.1);
          const speed = rand(1.4, 3.9) * scale;
          pushSpark({
            x,
            y,
            prevX: x,
            prevY: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 0.5,
            alpha: 1,
            decay: rand(0.011, 0.017),
            color: i % 3 === 0 ? secondaryColor : color,
            size: rand(1.8, 2.7),
            gravity: 0.085,
            drag: 0.968,
            twinkle: true,
            streak: true,
          });
        }
      } else {
        // Classic Chrysanthemum burst with crackling tips
        const count = Math.floor((isSplash ? 36 : 28) * scale);
        for (let i = 0; i < count; i++) {
          const angle = (Math.PI * 2 * i) / count + rand(-0.09, 0.09);
          const speed = rand(1.9, 4.6) * scale;
          pushSpark({
            x,
            y,
            prevX: x,
            prevY: y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed,
            alpha: 1,
            decay: rand(0.015, 0.024),
            color: i % 2 === 0 ? color : secondaryColor,
            size: rand(1.7, 2.8),
            gravity: 0.06,
            drag: 0.96,
            twinkle: true,
            crackle: i % 5 === 0,
            streak: true,
          });
        }
      }
    };

    const spawnFirecrackerPop = (x: number, y: number, small = false) => {
      const [primary, secondary] = pick(palettes);
      const count = small ? 10 : 16;
      rings.push({
        x,
        y,
        radius: 2,
        maxRadius: small ? 18 : 26,
        alpha: isSplash ? 0.55 : 0.4,
        color: primary,
        lineWidth: 1.5,
      });

      for (let i = 0; i < count; i++) {
        const angle = rand(0, Math.PI * 2);
        const speed = rand(1.1, small ? 2.6 : 3.6);
        pushSpark({
          x,
          y,
          prevX: x,
          prevY: y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - rand(0.3, 1.0),
          alpha: 1,
          decay: rand(0.026, 0.042),
          color: i % 2 === 0 ? primary : secondary,
          size: rand(1.5, 2.4),
          gravity: 0.09,
          drag: 0.94,
          twinkle: true,
          streak: true,
        });
      }
    };

    const launchCrackerChain = () => {
      const onLeft = Math.random() > 0.5;
      const startX = onLeft ? rand(width * 0.08, width * 0.24) : rand(width * 0.76, width * 0.92);
      const startY = rand(height * 0.22, height * 0.45);
      chains.push({
        x: startX,
        y: startY,
        popsLeft: Math.floor(rand(4, 7)),
        nextPopAt: performance.now(),
        direction: onLeft ? 1 : -1,
      });
    };

    const launchFlowerPotFountain = () => {
      const onLeft = Math.random() > 0.5;
      const x = onLeft ? rand(width * 0.06, width * 0.16) : rand(width * 0.84, width * 0.94);
      const y = height - 4;
      const [c1, c2] = pick(palettes);
      fountains.push({
        x,
        y,
        endAt: performance.now() + rand(1200, 1750),
        colorPalette: [c1, c2, '#F59E0B'],
      });
    };

    const triggerSalute = () => {
      launchSkyShot(0.2, 0.22, 'double-ring');
      setTimeout(() => {
        if (enabledRef.current) launchSkyShot(0.8, 0.2, 'chrysanthemum');
      }, 220);
      setTimeout(() => {
        if (enabledRef.current) launchSkyShot(0.5, 0.17, 'willow');
      }, 480);
      setTimeout(() => {
        if (enabledRef.current) launchCrackerChain();
      }, 650);
    };

    const triggerWelcome = () => {
      launchSkyShot(0.16, 0.2, 'chrysanthemum');
      window.setTimeout(() => {
        if (enabledRef.current) launchSkyShot(0.84, 0.22, 'double-ring');
      }, 360);
    };

    triggerSaluteRef.current = triggerSalute;
    triggerWelcomeRef.current = triggerWelcome;

    // Initial welcoming bursts
    const initialTimers: number[] = [];
    if (enabledRef.current) {
      if (isSplash) {
        initialTimers.push(window.setTimeout(() => launchSkyShot(0.18, 0.24, 'double-ring'), 120));
        initialTimers.push(window.setTimeout(() => launchSkyShot(0.82, 0.22, 'chrysanthemum'), 340));
        initialTimers.push(window.setTimeout(() => launchSkyShot(0.32, 0.18, 'willow'), 780));
        initialTimers.push(window.setTimeout(() => launchSkyShot(0.72, 0.26, 'double-ring'), 1120));
        initialTimers.push(window.setTimeout(() => launchCrackerChain(), 520));
      } else {
        // Gentle storefront welcome volley
        initialTimers.push(window.setTimeout(() => {
          if (enabledRef.current) triggerWelcome();
        }, 450));
      }
    }

    let nextSkyShotAt = performance.now() + (isSplash ? 1200 : 2800);
    let nextCrackerAt = performance.now() + (isSplash ? 1500 : 5600);

    const animate = (now: number) => {
      rafId = window.requestAnimationFrame(animate);

      if (document.hidden) {
        lastTime = now;
        return;
      }

      const dt = Math.min((now - lastTime) / 16.667, 2.2);
      lastTime = now;

      // Clear frame cleanly so the light theme stays crystal-clear
      ctx.clearRect(0, 0, width, height);

      // Schedule ambient sky shots & firecrackers when enabled
      if (enabledRef.current) {
        if (now >= nextSkyShotAt) {
          launchSkyShot();
          if (isSplash && Math.random() > 0.45) {
            launchSkyShot();
          }
          nextSkyShotAt = now + (isSplash ? rand(700, 1250) : rand(2600, 4400));
        }

        if (now >= nextCrackerAt) {
          if (Math.random() > 0.45) {
            launchCrackerChain();
          } else {
            launchFlowerPotFountain();
          }
          nextCrackerAt = now + (isSplash ? rand(1300, 2100) : rand(5400, 8200));
        }
      }

      // Process active firecracker chains (pop-pop-pop!)
      for (let i = chains.length - 1; i >= 0; i--) {
        const chain = chains[i];
        if (now >= chain.nextPopAt) {
          spawnFirecrackerPop(chain.x, chain.y, true);
          chain.popsLeft -= 1;
          chain.x += chain.direction * rand(14, 28);
          chain.y += rand(-16, 18);
          chain.nextPopAt = now + rand(95, 165);
          if (chain.popsLeft <= 0) {
            chains.splice(i, 1);
          }
        }
      }

      // Process active Anaar (flower-pot) ground fountains
      for (let i = fountains.length - 1; i >= 0; i--) {
        const f = fountains[i];
        if (now > f.endAt) {
          fountains.splice(i, 1);
          continue;
        }
        if (Math.random() < 0.7) {
          const spreadAngle = -Math.PI / 2 + rand(-0.34, 0.34);
          const speed = rand(3.2, 6.2);
          pushSpark({
            x: f.x + rand(-3, 3),
            y: f.y,
            prevX: f.x,
            prevY: f.y,
            vx: Math.cos(spreadAngle) * speed,
            vy: Math.sin(spreadAngle) * speed,
            alpha: 0.95,
            decay: rand(0.022, 0.034),
            color: pick(f.colorPalette),
            size: rand(1.5, 2.4),
            gravity: 0.14,
            drag: 0.98,
            twinkle: true,
            streak: true,
          });
        }
      }

      // Update & draw ascending Sky Shot rockets
      for (let i = rockets.length - 1; i >= 0; i--) {
        const r = rockets[i];
        r.trail.push({ x: r.x, y: r.y });
        if (r.trail.length > 10) r.trail.shift();

        r.x += r.vx * dt;
        r.y += r.vy * dt;
        r.vy += 0.045 * dt; // light gravity during ascent

        // Emit subtle rocket tail embers
        if (Math.random() < 0.55) {
          pushSpark({
            x: r.x,
            y: r.y,
            prevX: r.x,
            prevY: r.y,
            vx: rand(-0.45, 0.45),
            vy: rand(0.4, 1.3),
            alpha: 0.8,
            decay: 0.055,
            color: '#F59E0B',
            size: 1.4,
            gravity: 0.05,
            drag: 0.95,
            twinkle: false,
            streak: false,
          });
        }

        // Draw glowing comet tail
        if (r.trail.length > 1) {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(r.trail[0].x, r.trail[0].y);
          for (let t = 1; t < r.trail.length; t++) {
            ctx.lineTo(r.trail[t].x, r.trail[t].y);
          }
          ctx.strokeStyle = isSplash ? 'rgba(254, 240, 138, 0.85)' : 'rgba(217, 119, 6, 0.72)';
          ctx.lineWidth = isSplash ? 2.4 : 2.1;
          ctx.lineCap = 'round';
          ctx.stroke();

          // Bright rocket nose head
          ctx.beginPath();
          ctx.arc(r.x, r.y, isSplash ? 3.1 : 2.6, 0, Math.PI * 2);
          ctx.fillStyle = isSplash ? '#FFFFFF' : r.color;
          ctx.fill();
          ctx.restore();
        }

        // Explode at apex or target altitude
        if (r.y <= r.targetY || r.vy >= -0.8) {
          explodeSkyShot(r);
          rockets.splice(i, 1);
        }
      }

      // Update & draw expanding shockwave rings
      for (let i = rings.length - 1; i >= 0; i--) {
        const ring = rings[i];
        ring.radius += (ring.maxRadius - ring.radius) * 0.14 * dt;
        ring.alpha -= 0.028 * dt;
        if (ring.alpha <= 0.01) {
          rings.splice(i, 1);
          continue;
        }
        ctx.save();
        ctx.globalAlpha = Math.max(0, ring.alpha);
        ctx.beginPath();
        ctx.arc(ring.x, ring.y, ring.radius, 0, Math.PI * 2);
        ctx.strokeStyle = ring.color;
        ctx.lineWidth = ring.lineWidth;
        ctx.stroke();
        ctx.restore();
      }

      // Update & draw explosion & firecracker sparks
      for (let i = sparks.length - 1; i >= 0; i--) {
        const s = sparks[i];
        s.prevX = s.x;
        s.prevY = s.y;

        s.vx *= Math.pow(s.drag, dt);
        s.vy *= Math.pow(s.drag, dt);
        s.vy += s.gravity * dt;
        s.x += s.vx * dt;
        s.y += s.vy * dt;
        s.alpha -= s.decay * dt;

        // Secondary crackle micro-spark when fading out
        if (s.crackle && s.alpha < 0.38 && s.alpha > 0.25) {
          s.crackle = false;
          for (let c = 0; c < 3; c++) {
            const a = rand(0, Math.PI * 2);
            pushSpark({
              x: s.x,
              y: s.y,
              prevX: s.x,
              prevY: s.y,
              vx: Math.cos(a) * rand(0.9, 2.0),
              vy: Math.sin(a) * rand(0.9, 2.0),
              alpha: 0.9,
              decay: 0.048,
              color: isSplash ? '#FFFFFF' : '#F59E0B',
              size: 1.4,
              gravity: 0.06,
              drag: 0.93,
              twinkle: true,
              streak: false,
            });
          }
        }

        if (s.alpha <= 0.02) {
          sparks.splice(i, 1);
          continue;
        }

        const flicker = s.twinkle ? 0.65 + 0.35 * Math.sin(now * 0.04 + i) : 1;
        const finalAlpha = Math.max(0, Math.min(1, s.alpha * flicker * (isSplash ? 0.95 : 0.82)));

        ctx.save();
        ctx.globalAlpha = finalAlpha;

        if (s.streak) {
          ctx.beginPath();
          ctx.moveTo(s.prevX, s.prevY);
          ctx.lineTo(s.x, s.y);
          ctx.strokeStyle = s.color;
          ctx.lineWidth = s.size;
          ctx.lineCap = 'round';
          ctx.stroke();
        }

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size * 0.7, 0, Math.PI * 2);
        ctx.fillStyle = s.alpha > 0.65 && isSplash ? '#FFFBEB' : s.color;
        ctx.fill();

        ctx.restore();
      }
    };

    rafId = window.requestAnimationFrame(animate);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      initialTimers.forEach((t) => window.clearTimeout(t));
      triggerSaluteRef.current = null;
      triggerWelcomeRef.current = null;
    };
  }, [variant]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`pointer-events-none select-none ${className}`}
    />
  );
};
