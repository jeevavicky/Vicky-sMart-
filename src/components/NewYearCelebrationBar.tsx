import React, { useState } from 'react';
import { X, ArrowRight, Sparkles } from 'lucide-react';

interface NewYearCelebrationBarProps {
  storeName?: string;
  onExploreOffers?: () => void;
  fireworksEnabled?: boolean;
  onToggleFireworks?: () => void;
  onLaunchSkyShot?: () => void;
}

/**
 * Lightweight inline SVG champagne-gold firework/starburst filigree accent
 * for New Year celebration framing across header, splash, and showcase bands.
 */
export const NewYearFireworkAccent: React.FC<{ className?: string }> = ({ className = '' }) => (
  <svg
    viewBox="0 0 120 120"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    aria-hidden="true"
    className={`pointer-events-none select-none ${className}`}
  >
    {/* Primary 8-ray champagne starburst */}
    <g stroke="#F5C542" strokeLinecap="round" opacity="0.72">
      <line x1="60" y1="14" x2="60" y2="34" strokeWidth="1.6" />
      <line x1="60" y1="86" x2="60" y2="106" strokeWidth="1.6" />
      <line x1="14" y1="60" x2="34" y2="60" strokeWidth="1.6" />
      <line x1="86" y1="60" x2="106" y2="60" strokeWidth="1.6" />
      <line x1="27" y1="27" x2="41" y2="41" strokeWidth="1.3" />
      <line x1="79" y1="79" x2="93" y2="93" strokeWidth="1.3" />
      <line x1="93" y1="27" x2="79" y2="41" strokeWidth="1.3" />
      <line x1="41" y1="79" x2="27" y2="93" strokeWidth="1.3" />
    </g>
    {/* Fine inner sparks */}
    <g stroke="#FDE68A" strokeLinecap="round" opacity="0.6">
      <line x1="60" y1="42" x2="60" y2="50" strokeWidth="1.2" />
      <line x1="60" y1="70" x2="60" y2="78" strokeWidth="1.2" />
      <line x1="42" y1="60" x2="50" y2="60" strokeWidth="1.2" />
      <line x1="70" y1="60" x2="78" y2="60" strokeWidth="1.2" />
    </g>
    {/* Center 4-point diamond star */}
    <path
      d="M60 49 L62.5 57.5 L71 60 L62.5 62.5 L60 71 L57.5 62.5 L49 60 L57.5 57.5 Z"
      fill="#FCD34D"
      opacity="0.9"
    />
    {/* Accent sparkle dots */}
    <circle cx="24" cy="44" r="1.8" fill="#FDE68A" opacity="0.8" />
    <circle cx="96" cy="44" r="1.5" fill="#F5C542" opacity="0.75" />
    <circle cx="44" cy="96" r="1.5" fill="#FDE68A" opacity="0.7" />
    <circle cx="88" cy="84" r="1.8" fill="#FCD34D" opacity="0.8" />
  </svg>
);

export const NewYearCelebrationBar: React.FC<NewYearCelebrationBarProps> = ({
  storeName = "Vicky's Mart",
  onExploreOffers,
  fireworksEnabled = true,
  onToggleFireworks,
  onLaunchSkyShot,
}) => {
  const [dismissed, setDismissed] = useState(false);

  if (dismissed) return null;

  return (
    <div
      role="region"
      aria-label="New Year 2027 Celebration Announcement"
      className="relative z-40 bg-gradient-to-r from-[#FFF9E6] via-[#FEF3C7] to-[#FFF9E6] text-emerald-950 border-b border-amber-200/90 overflow-hidden"
    >
      <div className="max-w-7xl mx-auto px-3 sm:px-4 h-9 flex items-center justify-between gap-2 text-[11px] sm:text-xs">
        <div className="flex items-center gap-2 min-w-0">
          {/* Crisp 4-point New Year star mark */}
          <svg
            viewBox="0 0 20 20"
            fill="none"
            className="w-3.5 h-3.5 shrink-0 text-amber-600 ny-twinkle"
            aria-hidden="true"
          >
            <path
              d="M10 1L12.1 7.9L19 10L12.1 12.1L10 19L7.9 12.1L1 10L7.9 7.9L10 1Z"
              fill="currentColor"
            />
          </svg>
          <p className="truncate font-semibold tracking-wide">
            <span className="font-black text-amber-800">Happy New Year 2027</span>
            <span className="mx-1.5 text-amber-500/70" aria-hidden="true">·</span>
            <span className="text-emerald-950/90">
              Festive grocery savings live at <span className="font-brand-serif font-extrabold text-emerald-950">{storeName}</span>
            </span>
          </p>
        </div>

        <div className="flex items-center gap-2 sm:gap-3 shrink-0">
          {onLaunchSkyShot && fireworksEnabled && (
            <button
              type="button"
              onClick={onLaunchSkyShot}
              className="inline-flex items-center gap-1 text-[11px] font-extrabold text-amber-800 hover:text-amber-950 transition-colors cursor-pointer whitespace-nowrap"
              title="Launch festive sky shots"
            >
              <Sparkles className="w-3 h-3 text-amber-600" />
              <span className="hidden xs:inline sm:inline">Sky Shots</span>
            </button>
          )}
          {onToggleFireworks && (
            <button
              type="button"
              onClick={onToggleFireworks}
              className="text-[11px] font-bold text-emerald-900/75 hover:text-emerald-950 transition-colors cursor-pointer whitespace-nowrap"
              aria-pressed={fireworksEnabled}
              title={fireworksEnabled ? 'Pause fireworks animation' : 'Enable fireworks animation'}
            >
              {fireworksEnabled ? 'Pause FX' : 'Play FX'}
            </button>
          )}
          {onExploreOffers && (
            <button
              type="button"
              onClick={onExploreOffers}
              className="hidden md:inline-flex items-center gap-1 text-[11px] font-extrabold text-[#15733A] hover:text-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
            >
              <span>Shop Festive Deals</span>
              <ArrowRight className="w-3 h-3" />
            </button>
          )}
          <button
            type="button"
            onClick={() => setDismissed(true)}
            className="p-1 text-amber-800/70 hover:text-emerald-950 rounded-md transition-colors cursor-pointer"
            aria-label="Dismiss New Year banner"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
