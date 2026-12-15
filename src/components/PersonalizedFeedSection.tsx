import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Mic,
  MicOff,
  RotateCcw,
  Send,
  X,
  Volume2,
  ChevronRight,
} from 'lucide-react';
import { Product } from '../types';
import { ProductCard } from './ProductCard';
import {
  RankedProductResult,
  SpeechExtractionResult,
} from '../utils/recommendationEngine';

interface PersonalizedFeedSectionProps {
  rankedProducts: RankedProductResult[];
  activeTopics: string[];
  hasPersonalization: boolean;
  lastSpokenPhrase?: string;
  cartMap: Map<string, number>;
  wishlistSet: Set<string>;
  onAddToCart: (product: Product) => void;
  onUpdateCartQuantity: (productId: string, quantity: number) => void;
  onToggleWishlist: (product: Product) => void;
  onQuickView: (product: Product) => void;
  onCaptureSpokenIntent: (text: string) => SpeechExtractionResult | null;
  onRemoveTopic: (topic: string) => void;
  onResetPersonalization: () => void;
  onSeeAllForYou: () => void;
}

// Browser SpeechRecognition type declaration
interface SpeechRecognitionEventLike {
  resultIndex: number;
  results: {
    length: number;
    [index: number]: {
      isFinal: boolean;
      0: { transcript: string };
    };
  };
}

interface SpeechRecognitionErrorEventLike {
  error: string;
}

interface SpeechRecognitionInstance {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start: () => void;
  stop: () => void;
  abort: () => void;
  onstart: (() => void) | null;
  onend: (() => void) | null;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: ((event: SpeechRecognitionErrorEventLike) => void) | null;
}

function getSpeechRecognitionConstructor(): (new () => SpeechRecognitionInstance) | null {
  if (typeof window === 'undefined') return null;
  const win = window as unknown as Record<string, unknown>;
  const Ctor = win.SpeechRecognition || win.webkitSpeechRecognition;
  return typeof Ctor === 'function' ? (Ctor as new () => SpeechRecognitionInstance) : null;
}

export const PersonalizedFeedSection: React.FC<PersonalizedFeedSectionProps> = ({
  rankedProducts,
  activeTopics,
  hasPersonalization,
  lastSpokenPhrase,
  cartMap,
  wishlistSet,
  onAddToCart,
  onUpdateCartQuantity,
  onToggleWishlist,
  onQuickView,
  onCaptureSpokenIntent,
  onRemoveTopic,
  onResetPersonalization,
  onSeeAllForYou,
}) => {
  const [isListening, setIsListening] = useState(false);
  const [interimTranscript, setInterimTranscript] = useState('');
  const [manualInput, setManualInput] = useState('');
  const [voiceFeedback, setVoiceFeedback] = useState<string | null>(null);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const [speechSupported, setSpeechSupported] = useState(true);

  const recognitionRef = useRef<SpeechRecognitionInstance | null>(null);
  const keepListeningRef = useRef(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const onCaptureRef = useRef(onCaptureSpokenIntent);

  useEffect(() => {
    onCaptureRef.current = onCaptureSpokenIntent;
  }, [onCaptureSpokenIntent]);

  useEffect(() => {
    setSpeechSupported(getSpeechRecognitionConstructor() !== null);
    return () => {
      keepListeningRef.current = false;
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // ignore cleanup errors
        }
      }
    };
  }, []);

  const processPhrase = (phrase: string) => {
    const cleaned = phrase.trim();
    if (!cleaned) return;
    const result = onCaptureRef.current(cleaned);
    if (result && result.matchedProducts.length > 0) {
      const topNames = result.matchedProducts
        .slice(0, 2)
        .map((p) => p.name)
        .join(', ');
      setVoiceFeedback(
        `Shaped your home page for "${cleaned}" — matched ${topNames}${
          result.matchedProducts.length > 2 ? ` +${result.matchedProducts.length - 2} more` : ''
        }`
      );
      setVoiceError(null);
    } else if (result && result.extractedTerms.length > 0) {
      setVoiceFeedback(`Saved your interest in "${cleaned}" to tailor upcoming picks.`);
      setVoiceError(null);
    } else {
      setVoiceFeedback(`Heard "${cleaned}" — mention a grocery item like tomato, banana, ghee, oil, or snacks.`);
    }
  };

  const stopListening = () => {
    keepListeningRef.current = false;
    setIsListening(false);
    setInterimTranscript('');
    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // ignore stop errors
      }
      recognitionRef.current = null;
    }
  };

  const startListening = () => {
    const SpeechRec = getSpeechRecognitionConstructor();
    if (!SpeechRec) {
      setSpeechSupported(false);
      setVoiceError('Voice recognition is not supported in this browser. Type what you want below.');
      inputRef.current?.focus();
      return;
    }

    setVoiceError(null);
    keepListeningRef.current = true;

    try {
      const recognition = new SpeechRec();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-IN';

      recognition.onstart = () => {
        setIsListening(true);
        setVoiceError(null);
      };

      recognition.onresult = (event: SpeechRecognitionEventLike) => {
        let interim = '';
        let finalText = '';

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0]?.transcript || '';
          if (event.results[i].isFinal) {
            finalText += transcript + ' ';
          } else {
            interim += transcript;
          }
        }

        setInterimTranscript(interim.trim());

        if (finalText.trim()) {
          processPhrase(finalText.trim());
          setInterimTranscript('');
        }
      };

      recognition.onerror = (event: SpeechRecognitionErrorEventLike) => {
        if (event.error === 'not-allowed' || event.error === 'service-not-allowed') {
          keepListeningRef.current = false;
          setIsListening(false);
          setVoiceError('Microphone access was blocked. Allow mic permission or type what you want below.');
        } else if (event.error === 'no-speech') {
          // Keep listening silently if user pauses while speaking
        } else if (event.error !== 'aborted') {
          setVoiceError('Could not hear clearly. Try speaking again or type below.');
        }
      };

      recognition.onend = () => {
        if (keepListeningRef.current) {
          // Auto-restart continuous session so it stays ready while customer talks
          try {
            recognition.start();
          } catch {
            keepListeningRef.current = false;
            setIsListening(false);
          }
        } else {
          setIsListening(false);
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch {
      keepListeningRef.current = false;
      setIsListening(false);
      setVoiceError('Unable to start microphone right now. Type what you want to buy below.');
    }
  };

  const handleToggleMic = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    processPhrase(manualInput);
    setManualInput('');
  };

  const topPicks = rankedProducts.slice(0, 6);
  if (topPicks.length === 0) return null;

  return (
    <section
      id="for-you-feed-section"
      aria-label="Personalized For You Feed"
      className="pt-5 pb-2"
    >
      <div className="max-w-7xl mx-auto px-4">
        <div className="bg-white rounded-2xl border border-amber-200/75 shadow-2xs p-4 sm:p-6 space-y-5">
          {/* Header Row */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex items-center gap-3 flex-wrap">
                <h2 className="text-lg sm:text-xl font-black text-slate-900 tracking-tight">
                  {hasPersonalization ? 'Shaped For You' : 'For You Today'}
                </h2>
                <span className="text-xs text-slate-500 font-medium">
                  {hasPersonalization
                    ? 'Updates live from what you speak, like, and browse'
                    : 'Speak or browse to personalize your home page'}
                </span>
              </div>

              {/* Active Interest Topics (Clean unboxed text with removable buttons) */}
              {activeTopics.length > 0 && (
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-xs text-slate-600">
                  <span className="font-semibold text-slate-400">Tuned to:</span>
                  {activeTopics.map((topic, idx) => (
                    <span key={topic} className="inline-flex items-center gap-1">
                      {idx > 0 && <span className="text-slate-300 mr-1" aria-hidden="true">·</span>}
                      <span className="font-semibold text-[#15733A]">{topic}</span>
                      <button
                        type="button"
                        onClick={() => onRemoveTopic(topic)}
                        className="text-slate-400 hover:text-rose-600 p-0.5 rounded transition-colors cursor-pointer"
                        aria-label={`Remove ${topic} from your feed`}
                        title={`Remove ${topic}`}
                      >
                        <X className="w-3 h-3" />
                      </button>
                    </span>
                  ))}
                  <button
                    type="button"
                    onClick={() => {
                      onResetPersonalization();
                      setVoiceFeedback(null);
                    }}
                    className="inline-flex items-center gap-1 text-slate-500 hover:text-slate-900 font-semibold underline underline-offset-2 ml-1 cursor-pointer whitespace-nowrap"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span>Reset feed</span>
                  </button>
                </div>
              )}
            </div>

            {/* Opt-In Voice Listener + Natural Intent Input */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 w-full lg:w-auto">
              <form
                onSubmit={handleManualSubmit}
                className="flex items-center flex-1 sm:w-72 md:w-80 bg-[#F5FAF7] border border-emerald-200/80 rounded-xl px-3 focus-within:border-[#15733A] focus-within:bg-white transition-colors"
              >
                <input
                  ref={inputRef}
                  type="text"
                  value={manualInput}
                  onChange={(e) => setManualInput(e.target.value)}
                  placeholder='Say or type "I want banana and ghee"...'
                  className="w-full py-2.5 bg-transparent text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none"
                  aria-label="Tell us what product you want to buy or like"
                />
                {manualInput.trim() && (
                  <button
                    type="submit"
                    className="p-1.5 text-[#15733A] hover:text-emerald-800 cursor-pointer shrink-0"
                    aria-label="Shape home page with this request"
                    title="Shape home page"
                  >
                    <Send className="w-4 h-4" />
                  </button>
                )}
              </form>

              <button
                type="button"
                id="voice-feed-listen-btn"
                onClick={handleToggleMic}
                className={`min-h-[44px] px-4 py-2.5 rounded-xl font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-2 whitespace-nowrap shrink-0 cursor-pointer ${
                  isListening
                    ? 'bg-rose-600 hover:bg-rose-700 text-white shadow-sm'
                    : 'bg-[#15733A] hover:bg-[#116030] text-white border border-emerald-700/20 shadow-sm'
                }`}
                aria-pressed={isListening}
              >
                {isListening ? (
                  <>
                    <MicOff className="w-4 h-4 shrink-0" />
                    <span>Stop Listening</span>
                  </>
                ) : (
                  <>
                    <Mic className="w-4 h-4 shrink-0 text-amber-300" />
                    <span>{speechSupported ? 'Voice Match' : 'Voice Unavailable'}</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Live Voice Listening / Transcript Bar */}
          <AnimatePresence>
            {(isListening || voiceFeedback || voiceError || (lastSpokenPhrase && hasPersonalization)) && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.18 }}
                className={`rounded-xl px-4 py-3 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 border ${
                  voiceError
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : isListening
                      ? 'bg-amber-50 border-amber-300 text-slate-900'
                      : 'bg-[#faf8f3] border-amber-200/70 text-slate-700'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {isListening ? (
                    <span className="flex items-center gap-1 shrink-0" aria-hidden="true">
                      <span className="w-1 h-3 bg-amber-500 rounded-full animate-bounce" />
                      <span className="w-1 h-4 bg-[#15733A] rounded-full animate-bounce [animation-delay:120ms]" />
                      <span className="w-1 h-2.5 bg-amber-500 rounded-full animate-bounce [animation-delay:240ms]" />
                    </span>
                  ) : (
                    <Volume2 className="w-4 h-4 text-[#15733A] shrink-0" />
                  )}

                  <p className="truncate font-medium">
                    {voiceError ? (
                      voiceError
                    ) : isListening ? (
                      interimTranscript ? (
                        <>
                          <span className="font-bold text-[#15733A]">Listening: </span>
                          <span>"{interimTranscript}"</span>
                        </>
                      ) : (
                        'Listening live — say what you want to buy (e.g. "I want to buy fresh tomatoes and ghee")'
                      )
                    ) : voiceFeedback ? (
                      voiceFeedback
                    ) : (
                      <>
                        <span className="text-slate-500">Last heard: </span>
                        <span className="font-semibold text-slate-900">"{lastSpokenPhrase}"</span>
                      </>
                    )}
                  </p>
                </div>

                {voiceFeedback && !isListening && (
                  <button
                    type="button"
                    onClick={() => setVoiceFeedback(null)}
                    className="text-slate-400 hover:text-slate-700 text-[11px] font-semibold shrink-0 self-end sm:self-auto cursor-pointer"
                  >
                    Dismiss
                  </button>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Personalized Ranked Product Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 gap-3 sm:gap-4">
            {topPicks.map((item) => {
              const qty = cartMap.get(String(item.product.id)) || 0;
              const isWishlisted = wishlistSet.has(String(item.product.id));

              return (
                <motion.div
                  key={item.product.id}
                  layout
                  transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
                  className="flex flex-col"
                >
                  <div className="flex-1">
                    <ProductCard
                      product={item.product}
                      cartQuantity={qty}
                      isWishlisted={isWishlisted}
                      onAddToCart={onAddToCart}
                      onUpdateCartQuantity={onUpdateCartQuantity}
                      onToggleWishlist={onToggleWishlist}
                      onQuickView={onQuickView}
                    />
                  </div>
                  <p
                    className={`mt-1.5 px-1 text-[11px] leading-snug truncate ${
                      item.matchedByVoice
                        ? 'text-amber-800 font-semibold'
                        : 'text-slate-500 font-normal'
                    }`}
                    title={item.reason}
                  >
                    {item.reason}
                  </p>
                </motion.div>
              );
            })}
          </div>

          {/* Subtle Footer Action Row */}
          {rankedProducts.length > 6 && (
            <div className="flex items-center justify-between pt-1 border-t border-amber-100 text-xs">
              <span className="text-slate-500">
                Showing top {topPicks.length} of {rankedProducts.length} items ranked for your preferences
              </span>
              <button
                type="button"
                onClick={onSeeAllForYou}
                className="inline-flex items-center gap-1 font-bold text-[#15733A] hover:text-emerald-800 transition-colors cursor-pointer whitespace-nowrap"
              >
                <span>View full ranked catalog</span>
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
};
