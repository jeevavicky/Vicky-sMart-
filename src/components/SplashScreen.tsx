import React, { useState, useEffect, useCallback, useRef, useMemo } from 'react';
import { motion, AnimatePresence, useReducedMotion } from 'motion/react';
import { Volume2, VolumeX } from 'lucide-react';
import { NewYearFireworkAccent } from './NewYearCelebrationBar';
import { FireworksCanvas } from './FireworksCanvas';
import {
  createSplashAudioController,
  getSavedSplashMuted,
  saveSplashMuted,
  SplashAudioController,
  GroceryDropSoundVariant,
} from '../utils/splashSoundEngine';

interface SplashScreenProps {
  onComplete?: () => void;
  minDuration?: number; // in milliseconds
  storeName?: string;
}

interface RealGroceryDropItem {
  id: string;
  label: string;
  imageSrc: string;
  dropDelay: number;
  startX: number;
  endX: number;
  endY: number;
  startRotate: number;
  endRotate: number;
  width: number;
  height: number;
  zLayer: number;
}

const REAL_GROCERY_DROP_ITEMS: RealGroceryDropItem[] = [
  {
    id: 'milk',
    label: 'Fresh Farm Milk Bottle',
    imageSrc: '/splash-products/milk.png',
    dropDelay: 0.34,
    startX: -54,
    endX: -40,
    endY: -18,
    startRotate: -18,
    endRotate: -8,
    width: 44,
    height: 76,
    zLayer: 1,
  },
  {
    id: 'rice',
    label: 'Premium Indian Basmati Rice',
    imageSrc: '/splash-products/rice.png',
    dropDelay: 0.52,
    startX: 2,
    endX: -4,
    endY: -14,
    startRotate: 14,
    endRotate: 2,
    width: 58,
    height: 74,
    zLayer: 2,
  },
  {
    id: 'oil',
    label: 'Pure Golden Cooking Oil',
    imageSrc: '/splash-products/oil.png',
    dropDelay: 0.7,
    startX: 56,
    endX: 40,
    endY: -22,
    startRotate: 20,
    endRotate: 9,
    width: 34,
    height: 82,
    zLayer: 1,
  },
  {
    id: 'veggies',
    label: 'Fresh Broccoli, Tomatoes & Carrots',
    imageSrc: '/splash-products/veggies.png',
    dropDelay: 0.88,
    startX: 32,
    endX: 22,
    endY: 4,
    startRotate: 24,
    endRotate: 6,
    width: 72,
    height: 58,
    zLayer: 3,
  },
  {
    id: 'apple',
    label: 'Fresh Red Kashmir Apple',
    imageSrc: '/splash-products/apple.png',
    dropDelay: 1.06,
    startX: -34,
    endX: -24,
    endY: 6,
    startRotate: -26,
    endRotate: -9,
    width: 50,
    height: 54,
    zLayer: 4,
  },
];

interface SparkPop {
  id: number;
  delay: number;
  x: number;
  dx: number;
  dy: number;
}

const IMPACT_SPARKS: SparkPop[] = [
  { id: 1, delay: 0.6, x: -38, dx: -18, dy: -28 },
  { id: 2, delay: 0.6, x: -26, dx: 12, dy: -34 },
  { id: 3, delay: 0.78, x: -2, dx: -14, dy: -36 },
  { id: 4, delay: 0.78, x: 8, dx: 16, dy: -30 },
  { id: 5, delay: 0.96, x: 36, dx: 18, dy: -32 },
  { id: 6, delay: 0.96, x: 26, dx: -10, dy: -28 },
  { id: 7, delay: 1.14, x: 20, dx: 20, dy: -26 },
  { id: 8, delay: 1.32, x: -22, dx: -20, dy: -28 },
];

export const SplashScreen: React.FC<SplashScreenProps> = ({
  onComplete,
  minDuration = 3550,
  storeName = "Vicky's Mart",
}) => {
  const prefersReducedMotion = useReducedMotion();
  const [isVisible, setIsVisible] = useState(true);
  const [failedImages, setFailedImages] = useState<Record<string, boolean>>({});
  const [isMuted, setIsMuted] = useState<boolean>(() => getSavedSplashMuted());
  const [audioNeedsGesture, setAudioNeedsGesture] = useState(false);
  const [playSession, setPlaySession] = useState(0);
  const completedRef = useRef(false);
  const audioRef = useRef<SplashAudioController | null>(null);
  const preUnlockedAudioRef = useRef<SplashAudioController | null>(null);
  const sessionStartRef = useRef<number>(Date.now());

  const triggerExit = useCallback(() => {
    audioRef.current?.stop();
    preUnlockedAudioRef.current?.stop();
    preUnlockedAudioRef.current = null;
    setIsVisible(false);
  }, []);

  const notifyComplete = useCallback(() => {
    audioRef.current?.stop();
    preUnlockedAudioRef.current?.stop();
    preUnlockedAudioRef.current = null;
    if (!completedRef.current) {
      completedRef.current = true;
      if (onComplete) {
        onComplete();
      }
    }
  }, [onComplete]);

  useEffect(() => {
    const duration = prefersReducedMotion ? 850 : minDuration;
    const timer = setTimeout(() => {
      triggerExit();
    }, duration);

    return () => {
      clearTimeout(timer);
    };
  }, [minDuration, prefersReducedMotion, triggerExit, playSession]);

  // Safety fallback in case exit animation does not fire onExitComplete
  useEffect(() => {
    if (!isVisible) {
      const safetyTimer = setTimeout(notifyComplete, 520);
      return () => clearTimeout(safetyTimer);
    }
  }, [isVisible, notifyComplete]);

  // Pre-compute word-grouped letter timings so letters appear one-by-one right after groceries land in cart
  const letterSchedule = useMemo(() => {
    const words = storeName.trim().split(/\s+/);
    let runningIndex = 0;
    const startDelay = 1.44; // starts right after the 5th real grocery lands & cart hops
    const perLetterStep = 0.072;

    const grouped = words.map((word, wordIdx) => {
      const letters = Array.from(word).map((char, charIdx) => {
        const delay = startDelay + runningIndex * perLetterStep;
        const globalIdx = runningIndex;
        runningIndex += 1;
        return { char, delay, globalIdx, key: `${wordIdx}-${charIdx}-${char}` };
      });
      return { word, wordIdx, letters };
    });

    const underlineDelay = startDelay + runningIndex * perLetterStep + 0.08;
    return { grouped, underlineDelay };
  }, [storeName]);

  // Synchronized sound choreography matching cart roll, real product drops, hop, letters, and brand chime
  const soundSchedule = useMemo(() => {
    const impactOffsetSec = 0.24;
    return {
      drops: REAL_GROCERY_DROP_ITEMS.map((item) => ({
        variant: item.id as GroceryDropSoundVariant,
        dropStartSec: item.dropDelay,
        impactSec: item.dropDelay + impactOffsetSec,
      })),
      cartHopSec: 1.35,
      letterDelaysSec: letterSchedule.grouped.flatMap((g) => g.letters.map((l) => l.delay)),
      brandChimeSec: letterSchedule.underlineDelay,
    };
  }, [letterSchedule]);

  // Start synchronized Web Audio timeline on mount / replay
  useEffect(() => {
    if (!isVisible || prefersReducedMotion) return;

    sessionStartRef.current = Date.now();
    const adopted = preUnlockedAudioRef.current;
    preUnlockedAudioRef.current = null;
    const controller = adopted || createSplashAudioController(soundSchedule, isMuted);
    audioRef.current = controller;

    let cancelled = false;
    if (!adopted) {
      controller.unlockAndPlay(0).then((started) => {
        if (!cancelled) {
          setAudioNeedsGesture(!started && !isMuted);
        }
      });
    }

    // If browser blocks autoplay until first gesture, unlock on first key press
    const handleKeyUnlock = () => {
      if (cancelled || !audioRef.current || audioRef.current.isUnlocked) return;
      const elapsedSec = (Date.now() - sessionStartRef.current) / 1000;
      audioRef.current.unlockAndPlay(elapsedSec).then((started) => {
        if (!cancelled && started) {
          setAudioNeedsGesture(false);
        }
      });
    };

    window.addEventListener('keydown', handleKeyUnlock, { once: true });

    return () => {
      cancelled = true;
      window.removeEventListener('keydown', handleKeyUnlock);
      controller.stop();
      if (audioRef.current === controller) {
        audioRef.current = null;
      }
    };
  }, [isVisible, prefersReducedMotion, soundSchedule, playSession]);

  // Keep live mute state in sync without restarting animation
  useEffect(() => {
    audioRef.current?.setMuted(isMuted);
  }, [isMuted]);

  const handleSoundButtonClick = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();

      const startSyncedReplay = () => {
        audioRef.current?.stop();
        preUnlockedAudioRef.current?.stop();
        // Create & unlock AudioContext synchronously inside user click gesture (required by Safari/iOS)
        const freshController = createSplashAudioController(soundSchedule, false);
        freshController.unlockAndPlay(0).then((started) => {
          if (started) setAudioNeedsGesture(false);
        });
        preUnlockedAudioRef.current = freshController;
        setAudioNeedsGesture(false);
        setPlaySession((prev) => prev + 1);
      };

      // If browser autoplay blocked initial sound, one tap unlocks audio and replays the intro with full sound
      if (audioNeedsGesture && !isMuted) {
        startSyncedReplay();
        return;
      }

      const nextMuted = !isMuted;
      setIsMuted(nextMuted);
      saveSplashMuted(nextMuted);

      if (!nextMuted && audioRef.current && !audioRef.current.isUnlocked) {
        startSyncedReplay();
      }
    },
    [audioNeedsGesture, isMuted, soundSchedule]
  );

  return (
    <AnimatePresence onExitComplete={notifyComplete}>
      {isVisible && (
        <motion.div
          key="vickys-mart-real-grocery-cart-splash"
          initial={{ opacity: 1 }}
          exit={
            prefersReducedMotion
              ? { opacity: 0, transition: { duration: 0.22 } }
              : {
                  opacity: 0,
                  scale: 1.04,
                  y: -14,
                  transition: { duration: 0.45, ease: [0.22, 1, 0.36, 1] },
                }
          }
          onClick={triggerExit}
          role="presentation"
          className="fixed inset-0 z-[9999] bg-[#14743B] flex flex-col items-center justify-center cursor-pointer select-none overflow-hidden"
          style={{ willChange: 'opacity, transform' }}
        >
          {/* Layer 1: Sunlit Warm Gold & Fresh Natural Green Radial Halo */}
          <motion.div
            initial={prefersReducedMotion ? { opacity: 0.85 } : { opacity: 0, scale: 0.55 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
            className="absolute inset-0 bg-[radial-gradient(circle_at_center,_rgba(254,240,138,0.34)_0%,_rgba(30,152,79,0.55)_36%,_rgba(20,116,59,0.92)_68%,_rgba(13,84,42,0.98)_100%)] pointer-events-none"
          />

          {/* Layer 1.5: Live Celebratory Sky Shots & Firecrackers */}
          {!prefersReducedMotion && (
            <FireworksCanvas
              variant="splash"
              enabled={true}
              className="absolute inset-0 z-[4]"
            />
          )}

          {/* Layer 2: Soft Concentric Orbital Rings */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none z-[5]">
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0.2 } : { opacity: 0, scale: 0.72 }}
              animate={{ opacity: 0.28, scale: 1 }}
              transition={{ duration: 0.85, ease: [0.16, 1, 0.3, 1] }}
              className="w-[340px] h-[340px] sm:w-[470px] sm:h-[470px] rounded-full border border-amber-300/30 splash-orbit-cw relative"
            >
              <span className="absolute -top-1 left-1/2 -translate-x-1/2 w-2 h-2 rounded-full bg-amber-300 shadow-[0_0_12px_rgba(245,197,66,0.9)]" />
              <span className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-1.5 h-1.5 rounded-full bg-emerald-300 shadow-[0_0_10px_rgba(110,231,183,0.9)]" />
            </motion.div>
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0.16 } : { opacity: 0, scale: 0.6 }}
              animate={{ opacity: 0.2, scale: 1 }}
              transition={{ duration: 1.0, delay: 0.1, ease: [0.16, 1, 0.3, 1] }}
              className="absolute w-[430px] h-[430px] sm:w-[590px] sm:h-[590px] rounded-full border border-dashed border-amber-300/25 splash-orbit-ccw"
            />
          </div>

          {/* Layer 3: Subtle Corner Starbursts */}
          <NewYearFireworkAccent className="absolute top-5 left-3 sm:top-10 sm:left-14 w-24 h-24 sm:w-36 sm:h-36 opacity-45 ny-sparkle-drift z-[5]" />
          <NewYearFireworkAccent className="absolute bottom-14 right-3 sm:bottom-16 sm:right-14 w-28 h-28 sm:w-40 sm:h-40 opacity-40 ny-twinkle-delayed z-[5]" />

          {/* Top-right Sound Toggle / Autoplay Unlock Button */}
          {!prefersReducedMotion && (
            <button
              type="button"
              onClick={handleSoundButtonClick}
              aria-label={
                audioNeedsGesture && !isMuted
                  ? 'Tap to play intro with sound'
                  : isMuted
                  ? 'Unmute intro sound'
                  : 'Mute intro sound'
              }
              className="absolute top-5 right-5 z-20 flex items-center gap-2 px-3 py-1.5 rounded-full bg-emerald-950/55 hover:bg-emerald-950/75 border border-amber-300/40 text-amber-100 text-[11px] font-bold tracking-wide backdrop-blur-md shadow-lg transition-all active:scale-95 cursor-pointer"
            >
              {isMuted ? (
                <>
                  <VolumeX className="w-3.5 h-3.5 text-amber-200/80" />
                  <span>Sound Off</span>
                </>
              ) : audioNeedsGesture ? (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-amber-300 animate-pulse" />
                  <span>Tap for Sound</span>
                </>
              ) : (
                <>
                  <Volume2 className="w-3.5 h-3.5 text-amber-300" />
                  <span>Sound On</span>
                </>
              )}
            </button>
          )}

          {/* Layer 4: Main Choreography Stage */}
          <div key={`splash-stage-${playSession}`} className="relative z-10 flex flex-col items-center justify-center px-5 text-center w-full max-w-xl">
            {/* Festive Eyebrow */}
            <motion.div
              initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1, duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
              className="flex items-center gap-3 mb-2"
            >
              <motion.span
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.2, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="h-px w-8 sm:w-12 bg-gradient-to-r from-transparent to-amber-300/80 origin-right"
              />
              <span className="text-[11px] sm:text-xs font-black text-amber-200 uppercase tracking-[0.26em]">
                Happy New Year 2027
              </span>
              <motion.span
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{ delay: 0.2, duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="h-px w-8 sm:w-12 bg-gradient-to-l from-transparent to-amber-300/80 origin-left"
              />
            </motion.div>

            {/* STAGE A: Animated Grocery Cart + Real Photorealistic Dropping Products */}
            <div className="relative w-[270px] sm:w-[310px] h-[196px] sm:h-[214px] flex items-end justify-center mt-1">
              {/* Soft Ambient Floor Shadow under Cart */}
              <motion.div
                initial={prefersReducedMotion ? { opacity: 0.48, scaleX: 1 } : { opacity: 0, scaleX: 0.4 }}
                animate={{ opacity: 0.48, scaleX: 1 }}
                transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                className="absolute bottom-2.5 w-40 sm:w-48 h-4 rounded-full bg-emerald-950/65 blur-md"
              />

              {/* Cart + Real Groceries Chassis (rolls in, recoils on drops, hops when full!) */}
              <motion.div
                initial={
                  prefersReducedMotion
                    ? { x: 0, opacity: 1, scaleY: 1 }
                    : { x: -125, opacity: 0, rotate: -4 }
                }
                animate={
                  prefersReducedMotion
                    ? { x: 0, opacity: 1 }
                    : {
                        x: 0,
                        opacity: 1,
                        rotate: [0, 0, 0, 0, 0, 0, -2.5, 0],
                        y: [0, 0, 5, 0, 5, 0, -10, 0],
                        scaleY: [1, 1, 0.95, 1.02, 0.95, 1.02, 1.05, 1],
                      }
                }
                transition={
                  prefersReducedMotion
                    ? { duration: 0.2 }
                    : {
                        x: { duration: 0.45, ease: [0.16, 1, 0.3, 1] },
                        opacity: { duration: 0.25 },
                        y: {
                          duration: 1.5,
                          times: [0, 0.36, 0.45, 0.56, 0.72, 0.82, 0.91, 1],
                          ease: 'easeInOut',
                        },
                        scaleY: {
                          duration: 1.5,
                          times: [0, 0.36, 0.45, 0.56, 0.72, 0.82, 0.91, 1],
                          ease: 'easeInOut',
                        },
                        rotate: {
                          duration: 1.5,
                          times: [0, 0.36, 0.45, 0.56, 0.72, 0.82, 0.91, 1],
                          ease: 'easeInOut',
                        },
                      }
                }
                className="relative w-[224px] sm:w-[248px] h-[170px] sm:h-[186px] origin-bottom"
              >
                {/* Warm celebratory glow aura behind cart once real products fill in */}
                {!prefersReducedMotion && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.65 }}
                    animate={{ opacity: [0, 0, 0.68, 0.42], scale: [0.65, 0.85, 1.14, 1] }}
                    transition={{ duration: 1.65, times: [0, 0.65, 0.88, 1], ease: 'easeOut' }}
                    className="absolute inset-x-4 bottom-6 top-6 rounded-full bg-amber-300/30 blur-2xl pointer-events-none"
                  />
                )}

                {/* Back Basket Wall & Handle Frame (z-10) */}
                <svg
                  viewBox="0 0 220 170"
                  fill="none"
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full z-10 pointer-events-none"
                >
                  {/* Push Handle */}
                  <path
                    d="M22 44H42L58 118H166"
                    stroke="#FEF3C7"
                    strokeWidth="6.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  {/* Golden Grip Cap */}
                  <rect x="14" y="38.5" width="18" height="11" rx="5.5" fill="#F5C542" stroke="#78350F" strokeWidth="1.6" />
                  {/* Back interior basket panel */}
                  <path
                    d="M46 58H188L172 115H60L46 58Z"
                    fill="#0D552A"
                    fillOpacity="0.68"
                    stroke="#FDE68A"
                    strokeWidth="2.5"
                    strokeLinejoin="round"
                  />
                  {/* Lower undercarriage */}
                  <path
                    d="M60 118L56 132H166"
                    stroke="#FEF3C7"
                    strokeWidth="5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>

                {/* REAL Photorealistic Cutout Grocery Products Dropping Inside Basket (z-20) */}
                <div className="absolute inset-0 z-20 flex items-center justify-center pointer-events-none">
                  {REAL_GROCERY_DROP_ITEMS.map((item) => (
                    <motion.div
                      key={item.id}
                      initial={
                        prefersReducedMotion
                          ? { x: item.endX + 10, y: item.endY - 8, rotate: item.endRotate, opacity: 1, scale: 1 }
                          : {
                              x: item.startX + 10,
                              y: -170,
                              rotate: item.startRotate,
                              opacity: 0,
                              scale: 0.78,
                            }
                      }
                      animate={{
                        x: item.endX + 10,
                        y: item.endY - 8,
                        rotate: item.endRotate,
                        opacity: 1,
                        scale: 1,
                      }}
                      transition={
                        prefersReducedMotion
                          ? { duration: 0.15 }
                          : {
                              delay: item.dropDelay,
                              type: 'spring',
                              stiffness: 250,
                              damping: 17,
                              mass: 0.9,
                              opacity: { delay: item.dropDelay, duration: 0.12 },
                            }
                      }
                      style={{
                        width: item.width,
                        height: item.height,
                        zIndex: item.zLayer,
                      }}
                      className="absolute flex items-center justify-center"
                    >
                      {!failedImages[item.id] ? (
                        <img
                          src={item.imageSrc}
                          alt={item.label}
                          loading="eager"
                          decoding="sync"
                          referrerPolicy="no-referrer"
                          onError={() =>
                            setFailedImages((prev) => ({ ...prev, [item.id]: true }))
                          }
                          className="w-full h-full object-contain drop-shadow-[0_8px_14px_rgba(0,0,0,0.42)]"
                        />
                      ) : (
                        <div className="w-10 h-10 rounded-full bg-amber-100/90 border border-amber-300 shadow-md" />
                      )}
                    </motion.div>
                  ))}
                </div>

                {/* Front Cart Metallic Grille & Badge (z-30, overlays lower part of groceries so they sit INSIDE!) */}
                <svg
                  viewBox="0 0 220 170"
                  fill="none"
                  aria-hidden="true"
                  className="absolute inset-0 w-full h-full z-30 pointer-events-none"
                >
                  {/* Front Basket Subtle Translucent Glassy Depth */}
                  <path
                    d="M49 66H186L172 115H60L49 66Z"
                    fill="url(#cartFrontGlassReal)"
                  />
                  {/* Horizontal Metallic Wire Ribs */}
                  <path d="M52 78H182" stroke="#FDE68A" strokeWidth="2.4" strokeLinecap="round" opacity="0.92" />
                  <path d="M56 94H177" stroke="#FEF3C7" strokeWidth="2.4" strokeLinecap="round" opacity="0.92" />
                  <path d="M59 108H174" stroke="#F5C542" strokeWidth="2.8" strokeLinecap="round" />

                  {/* Vertical Metallic Wire Ribs */}
                  <path d="M78 65L84 115" stroke="#FEF3C7" strokeWidth="2.3" strokeLinecap="round" opacity="0.88" />
                  <path d="M104 65L108 115" stroke="#FEF3C7" strokeWidth="2.3" strokeLinecap="round" opacity="0.88" />
                  <path d="M130 65L131 115" stroke="#FEF3C7" strokeWidth="2.3" strokeLinecap="round" opacity="0.88" />
                  <path d="M156 65L152 115" stroke="#FEF3C7" strokeWidth="2.3" strokeLinecap="round" opacity="0.88" />

                  {/* Outer Crisp Champagne-White Basket Rim */}
                  <path
                    d="M48 62H188L172 115H60L48 62Z"
                    stroke="#FFFFFF"
                    strokeWidth="4.2"
                    strokeLinejoin="round"
                  />

                  {/* Signature Vicky's Mart New Logo Medallion on Cart */}
                  <defs>
                    <clipPath id="cartLogoClip">
                      <rect x="86" y="72" width="62" height="34" rx="8" />
                    </clipPath>
                    <linearGradient id="cartFrontGlassReal" x1="118" y1="64" x2="118" y2="115" gradientUnits="userSpaceOnUse">
                      <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.06" />
                      <stop offset="100%" stopColor="#0E5A2E" stopOpacity="0.42" />
                    </linearGradient>
                  </defs>
                  <rect x="85" y="71" width="64" height="36" rx="9" fill="#FFFFFF" stroke="#F5C542" strokeWidth="2.2" />
                  <image
                    href="/assets/aistudio/IMG_3128_890cd1e3.jpeg"
                    x="88"
                    y="74"
                    width="58"
                    height="30"
                    preserveAspectRatio="xMidYMid meet"
                    clipPath="url(#cartLogoClip)"
                  />
                </svg>

                {/* Animated Spinning Wheels */}
                <motion.svg
                  viewBox="0 0 36 36"
                  fill="none"
                  aria-hidden="true"
                  initial={{ rotate: 0 }}
                  animate={prefersReducedMotion ? { rotate: 0 } : { rotate: 360 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute bottom-[10px] left-[58px] sm:left-[66px] w-7 h-7 sm:w-8 sm:h-8 z-30"
                >
                  <circle cx="18" cy="18" r="13" fill="#0A3A1D" stroke="#FEF3C7" strokeWidth="3.5" />
                  <circle cx="18" cy="18" r="4.5" fill="#F5C542" />
                  <line x1="18" y1="6" x2="18" y2="13" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
                  <line x1="18" y1="23" x2="18" y2="30" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
                </motion.svg>

                <motion.svg
                  viewBox="0 0 36 36"
                  fill="none"
                  aria-hidden="true"
                  initial={{ rotate: 0 }}
                  animate={prefersReducedMotion ? { rotate: 0 } : { rotate: 360 }}
                  transition={{ duration: 0.55, ease: [0.16, 1, 0.3, 1] }}
                  className="absolute bottom-[10px] right-[46px] sm:right-[50px] w-7 h-7 sm:w-8 sm:h-8 z-30"
                >
                  <circle cx="18" cy="18" r="13" fill="#0A3A1D" stroke="#FEF3C7" strokeWidth="3.5" />
                  <circle cx="18" cy="18" r="4.5" fill="#F5C542" />
                  <line x1="18" y1="6" x2="18" y2="13" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
                  <line x1="18" y1="23" x2="18" y2="30" stroke="#FDE68A" strokeWidth="2" strokeLinecap="round" />
                </motion.svg>

                {/* Crisp Impact Sparkles popping up when each real product lands */}
                {!prefersReducedMotion &&
                  IMPACT_SPARKS.map((sp) => (
                    <motion.svg
                      key={sp.id}
                      viewBox="0 0 20 20"
                      fill="none"
                      aria-hidden="true"
                      initial={{ opacity: 0, x: sp.x + 10, y: 0, scale: 0.2 }}
                      animate={{
                        opacity: [0, 1, 0],
                        x: [sp.x + 10, sp.x + 10 + sp.dx],
                        y: [0, sp.dy],
                        scale: [0.3, 1.15, 0.2],
                      }}
                      transition={{
                        delay: sp.delay,
                        duration: 0.48,
                        ease: 'easeOut',
                      }}
                      className="absolute left-1/2 top-[56px] w-3.5 h-3.5 text-amber-200 z-40 pointer-events-none"
                    >
                      <path
                        d="M10 0L12.4 7.6L20 10L12.4 12.4L10 20L7.6 12.4L0 10L7.6 7.6L10 0Z"
                        fill="currentColor"
                      />
                    </motion.svg>
                  ))}
              </motion.div>
            </div>

            {/* STAGE B: Letter-by-Letter Animated Shop Name ("Vicky's Mart") */}
            <div className="mt-4 flex flex-col items-center">
              <h1
                aria-label={storeName}
                className="font-brand-serif flex flex-wrap items-baseline justify-center gap-x-3 sm:gap-x-4 text-4xl sm:text-5xl font-black tracking-normal leading-none"
              >
                {letterSchedule.grouped.map(({ wordIdx, letters }) => (
                  <span key={wordIdx} className="inline-flex whitespace-nowrap">
                    {letters.map(({ char, delay, globalIdx, key }) => (
                      <motion.span
                        key={key}
                        aria-hidden="true"
                        initial={
                          prefersReducedMotion
                            ? { opacity: 1 }
                            : {
                                opacity: 0,
                                y: 30,
                                scale: 0.45,
                                rotate: globalIdx % 2 === 0 ? -10 : 10,
                              }
                        }
                        animate={{
                          opacity: 1,
                          y: 0,
                          scale: 1,
                          rotate: 0,
                        }}
                        transition={
                          prefersReducedMotion
                            ? { duration: 0.15 }
                            : {
                                delay,
                                type: 'spring',
                                stiffness: 390,
                                damping: 18,
                                mass: 0.7,
                              }
                        }
                        className={`inline-block drop-shadow-[0_4px_14px_rgba(0,0,0,0.28)] ${
                          wordIdx === 0
                            ? 'text-white'
                            : 'text-amber-300'
                        }`}
                      >
                        {char}
                      </motion.span>
                    ))}
                  </span>
                ))}
              </h1>

              {/* Gleaming Gold Underline Ribbon sweeping in right after the final letter */}
              <div className="relative mt-2.5 w-48 sm:w-64 h-1 rounded-full overflow-hidden">
                <motion.div
                  initial={prefersReducedMotion ? { scaleX: 1 } : { scaleX: 0 }}
                  animate={{ scaleX: 1 }}
                  transition={{
                    delay: prefersReducedMotion ? 0 : letterSchedule.underlineDelay,
                    duration: 0.52,
                    ease: [0.16, 1, 0.3, 1],
                  }}
                  className="h-full w-full origin-left bg-gradient-to-r from-amber-200/40 via-[#F5C542] to-amber-200 rounded-full"
                />
              </div>
            </div>

            {/* Crisp Tagline */}
            <motion.p
              initial={prefersReducedMotion ? { opacity: 0.92 } : { opacity: 0, y: 10 }}
              animate={{ opacity: 0.92, y: 0 }}
              transition={{
                delay: prefersReducedMotion ? 0 : letterSchedule.underlineDelay + 0.12,
                duration: 0.42,
                ease: [0.16, 1, 0.3, 1],
              }}
              className="text-[11px] sm:text-xs font-bold text-amber-100/95 uppercase tracking-[0.22em] mt-3.5"
            >
              Fresh Everyday · Express Local Delivery
            </motion.p>

            {/* Determinate Golden Loading Track */}
            <div className="w-44 sm:w-56 h-1.5 bg-emerald-950/45 rounded-full mt-4 overflow-hidden relative border border-amber-300/35 shadow-inner">
              <motion.div
                initial={{ scaleX: 0 }}
                animate={{ scaleX: 1 }}
                transition={{
                  duration: Math.max(0.6, (prefersReducedMotion ? 650 : minDuration - 250) / 1000),
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="h-full w-full origin-left bg-gradient-to-r from-amber-200 via-[#F5C542] to-white rounded-full"
              />
            </div>
          </div>

          {/* Bottom Skip Hint */}
          <motion.span
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.65 }}
            transition={{ delay: 1.0, duration: 0.35 }}
            className="absolute bottom-7 text-[10px] text-amber-100/85 font-semibold tracking-[0.18em] uppercase z-10"
          >
            Tap anywhere to enter
          </motion.span>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
