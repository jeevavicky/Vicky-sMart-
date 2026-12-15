import { Product } from '../types';

export type SignalType =
  | 'voice_intent'
  | 'purchase'
  | 'cart'
  | 'like'
  | 'search'
  | 'view'
  | 'category';

export interface InterestSignal {
  id: string;
  type: SignalType;
  timestamp: number;
  weight: number;
  productId?: string;
  productName?: string;
  category?: string;
  brand?: string;
  keywords: string[];
  rawText?: string;
  dwellSeconds?: number;
}

export interface CustomerInterestProfile {
  customerKey: string;
  signals: InterestSignal[];
  updatedAt: number;
  lastSpokenPhrase?: string;
  lastSpokenAt?: number;
}

export interface RankedProductResult {
  product: Product;
  score: number;
  reason: string;
  matchedByVoice: boolean;
  matchedTerms: string[];
}

export interface SpeechExtractionResult {
  rawText: string;
  matchedProducts: Product[];
  matchedCategories: string[];
  extractedTerms: string[];
  hasStrongBuyIntent: boolean;
  excludedTerms: string[];
}

// Base Instagram-style signal weights (higher = stronger intent to shape home feed)
const SIGNAL_BASE_WEIGHTS: Record<SignalType, number> = {
  voice_intent: 60,
  purchase: 46,
  cart: 38,
  like: 34,
  search: 26,
  view: 16,
  category: 12,
};

// Recency half-life in hours (recent speech/views dominate right away, then decay smoothly)
const DECAY_HALF_LIFE_HOURS: Record<SignalType, number> = {
  voice_intent: 48,
  purchase: 240,
  cart: 96,
  like: 168,
  search: 36,
  view: 24,
  category: 48,
};

// Natural conversational filler words to ignore when extracting grocery intent
const STOP_WORDS = new Set([
  'i', 'me', 'my', 'we', 'our', 'you', 'your', 'they', 'them', 'someone', 'friend',
  'told', 'tell', 'said', 'say', 'speak', 'want', 'wanted', 'need', 'needed', 'buy',
  'buying', 'get', 'getting', 'like', 'liked', 'love', 'loved', 'extra', 'more',
  'some', 'any', 'this', 'that', 'these', 'those', 'the', 'a', 'an', 'and', 'or',
  'for', 'to', 'of', 'in', 'on', 'at', 'with', 'from', 'please', 'today', 'tomorrow',
  'home', 'kitchen', 'cooking', 'make', 'making', 'product', 'products', 'item', 'items',
  'grocery', 'groceries', 'shop', 'store', 'mart', 'looking', 'search', 'find', 'show',
  'give', 'bring', 'order', 'ordering', 'pack', 'packs', 'kg', 'gm', 'grams', 'litre',
  'liter', 'ml', 'piece', 'pieces', 'good', 'best', 'fresh', 'nice', 'really', 'very',
  'also', 'too', 'much', 'many', 'can', 'will', 'would', 'should', 'could', 'have',
  'has', 'had', 'is', 'am', 'are', 'was', 'were', 'be', 'been', 'it', 'its', 'just',
  'now', 'here', 'there', 'about', 'into', 'out', 'up', 'down', 'one', 'two', 'three'
]);

// Intent strength phrases that amplify interest score
const STRONG_INTENT_PHRASES = [
  'want to buy',
  'want this',
  'i want',
  'i need',
  'need to buy',
  'love this',
  'i like',
  'really like',
  'buy extra',
  'extra',
  'craving',
  'order',
  'must buy',
  'favorite',
  'favourite',
  'looking for',
  'get me',
  'add to cart',
  'venum',
  'vaanganum',
  'pidikkum',
];

// Negative phrases that prevent matching negated items
const NEGATIVE_PREFIXES = ["don't want", "dont want", "do not want", "no ", "not ", "without ", "vendam"];

// English + Tamil-English / Indian grocery synonyms so natural speech matches catalog items
const GROCERY_SYNONYMS: Record<string, string[]> = {
  thakkali: ['tomato', 'tomatoes'],
  tomatoes: ['tomato'],
  vengayam: ['onion', 'onions'],
  onions: ['onion'],
  vazhaipazham: ['banana', 'plantain'],
  vazhakkai: ['raw green banana', 'banana', 'plantain'],
  bananas: ['banana'],
  plantain: ['banana'],
  mosambi: ['sweet lime', 'mosambi'],
  sathukudi: ['sweet lime', 'mosambi'],
  orange: ['sweet lime', 'mosambi', 'citrus'],
  citrus: ['sweet lime', 'mosambi'],
  juice: ['sweet lime', 'mosambi', 'fruit'],
  paal: ['milk', 'dairy'],
  nei: ['ghee', 'cow ghee', 'dairy'],
  ghee: ['ghee', 'dairy', 'amul'],
  butter: ['dairy', 'ghee'],
  curd: ['dairy'],
  dahi: ['dairy'],
  arisi: ['rice'],
  maavu: ['atta', 'flour', 'wheat'],
  wheat: ['atta', 'aashirvaad'],
  roti: ['atta', 'wheat'],
  chapati: ['atta', 'wheat'],
  ennai: ['oil', 'sunflower oil'],
  oil: ['sunflower oil', 'cooking essentials'],
  oils: ['oil', 'sunflower oil'],
  biscuit: ['biscuits', 'parle', 'snacks'],
  biscuits: ['parle', 'snacks'],
  cookie: ['biscuits', 'snacks'],
  cookies: ['biscuits', 'snacks'],
  tea: ['biscuits', 'parle', 'snacks'],
  coffee: ['biscuits', 'snacks'],
  snack: ['snacks', 'biscuits'],
  kaikari: ['vegetables', 'onion', 'tomato', 'banana'],
  veggies: ['vegetables'],
  vegetable: ['vegetables'],
  pazham: ['fruits', 'banana', 'sweet lime'],
  fruit: ['fruits'],
  fruits: ['fruits', 'banana', 'sweet lime'],
  sambar: ['onion', 'tomato', 'vegetables'],
  biryani: ['onion', 'tomato', 'ghee', 'oil'],
  curry: ['onion', 'tomato', 'banana', 'oil'],
};

// Complementary category/product affinities ("extra" pairing like Instagram Explore)
const COMPLEMENTARY_PAIRS: Record<string, string[]> = {
  onion: ['tomato', 'oil'],
  tomato: ['onion', 'oil'],
  atta: ['oil', 'ghee'],
  oil: ['atta', 'onion', 'tomato'],
  ghee: ['atta', 'milk'],
  biscuits: ['milk', 'snacks'],
  banana: ['sweet lime', 'fruits'],
  'sweet lime': ['banana', 'fruits'],
};

const STORAGE_KEY_PREFIX = 'nethaji_interest_profile_v1_';
const MAX_SIGNALS = 120;

function normalizeToken(word: string): string {
  const cleaned = word.toLowerCase().replace(/[^a-z0-9]/g, '');
  if (cleaned.length > 4 && cleaned.endsWith('es') && !cleaned.endsWith('ees')) {
    return cleaned.slice(0, -2);
  }
  if (cleaned.length > 3 && cleaned.endsWith('s') && !cleaned.endsWith('ss')) {
    return cleaned.slice(0, -1);
  }
  return cleaned;
}

export function getProfileStorageKey(customerPhone?: string | null): string {
  const safeKey = customerPhone ? customerPhone.replace(/[^0-9a-zA-Z]/g, '') : 'guest';
  return `${STORAGE_KEY_PREFIX}${safeKey || 'guest'}`;
}

export function loadInterestProfile(customerPhone?: string | null): CustomerInterestProfile {
  const key = getProfileStorageKey(customerPhone);
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw) as CustomerInterestProfile;
      if (parsed && Array.isArray(parsed.signals)) {
        return parsed;
      }
    }
  } catch (e) {
    console.warn('Could not load customer interest profile', e);
  }

  return {
    customerKey: customerPhone || 'guest',
    signals: [],
    updatedAt: Date.now(),
  };
}

export function saveInterestProfile(profile: CustomerInterestProfile, customerPhone?: string | null): void {
  const key = getProfileStorageKey(customerPhone);
  try {
    const trimmed: CustomerInterestProfile = {
      ...profile,
      signals: profile.signals.slice(-MAX_SIGNALS),
      updatedAt: Date.now(),
    };
    localStorage.setItem(key, JSON.stringify(trimmed));
  } catch (e) {
    console.warn('Could not save customer interest profile', e);
  }
}

export function clearInterestProfile(customerPhone?: string | null): CustomerInterestProfile {
  const empty: CustomerInterestProfile = {
    customerKey: customerPhone || 'guest',
    signals: [],
    updatedAt: Date.now(),
  };
  saveInterestProfile(empty, customerPhone);
  return empty;
}

/**
 * Extracts grocery product & category intent from natural spoken or typed customer text.
 */
export function extractIntentFromSpeech(
  rawText: string,
  catalog: Product[]
): SpeechExtractionResult {
  const cleanedText = rawText.trim();
  const lowerText = cleanedText.toLowerCase();

  const hasStrongBuyIntent = STRONG_INTENT_PHRASES.some((phrase) => lowerText.includes(phrase));

  // Identify negated terms (e.g., "no onion", "don't want banana")
  const excludedTerms: string[] = [];
  for (const neg of NEGATIVE_PREFIXES) {
    const regex = new RegExp(`${neg.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\s*([a-z0-9]+)`, 'gi');
    let match: RegExpExecArray | null;
    while ((match = regex.exec(lowerText)) !== null) {
      if (match[1]) {
        excludedTerms.push(normalizeToken(match[1]));
      }
    }
  }
  const excludedSet = new Set(excludedTerms);

  // Extract meaningful words and expand synonyms
  const rawTokens = lowerText
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));

  const expandedTermSet = new Set<string>();
  for (const token of rawTokens) {
    const norm = normalizeToken(token);
    if (excludedSet.has(norm) || excludedSet.has(token)) continue;
    expandedTermSet.add(token);
    if (norm.length >= 2) expandedTermSet.add(norm);

    const syns = GROCERY_SYNONYMS[token] || GROCERY_SYNONYMS[norm];
    if (syns) {
      for (const s of syns) {
        expandedTermSet.add(s.toLowerCase());
      }
    }
  }

  const extractedTerms = Array.from(expandedTermSet);
  const matchedProducts: Product[] = [];
  const matchedCategoriesSet = new Set<string>();

  for (const product of catalog) {
    const nameLower = product.name.toLowerCase();
    const catLower = (product.category || '').toLowerCase();
    const brandLower = (product.brand || '').toLowerCase();
    const descLower = (product.description || '').toLowerCase();
    const tagsLower = (product.tags || []).map((t) => t.toLowerCase());

    // Skip if product explicitly negated
    const nameWords = nameLower.split(/[^a-z0-9]+/).map(normalizeToken);
    if (nameWords.some((w) => w && excludedSet.has(w))) {
      continue;
    }

    let score = 0;

    // Full product name mention
    if (lowerText.includes(nameLower)) {
      score += 10;
    }

    for (const term of extractedTerms) {
      if (term.length < 3) continue;
      if (nameLower.includes(term)) score += 5;
      else if (tagsLower.some((t) => t.includes(term) || term.includes(t))) score += 4;
      else if (brandLower && brandLower.includes(term)) score += 3.5;
      else if (catLower.includes(term)) {
        score += 3;
        matchedCategoriesSet.add(product.category);
      } else if (descLower.includes(term)) {
        score += 1.5;
      }
    }

    if (score >= 3) {
      matchedProducts.push(product);
      if (product.category) matchedCategoriesSet.add(product.category);
    }
  }

  return {
    rawText: cleanedText,
    matchedProducts,
    matchedCategories: Array.from(matchedCategoriesSet),
    extractedTerms,
    hasStrongBuyIntent,
    excludedTerms,
  };
}

/**
 * Records a new customer behavioral or voice signal into the profile.
 */
export function recordInterestSignal(
  profile: CustomerInterestProfile,
  params: {
    type: SignalType;
    product?: Product;
    category?: string;
    keywords?: string[];
    rawText?: string;
    dwellSeconds?: number;
    boostMultiplier?: number;
  }
): CustomerInterestProfile {
  const now = Date.now();
  let weight = SIGNAL_BASE_WEIGHTS[params.type] * (params.boostMultiplier ?? 1);

  // Instagram-style dwell time bonus when customer lingers on a product
  if (params.type === 'view' && params.dwellSeconds && params.dwellSeconds >= 3) {
    const dwellBonus = Math.min(18, Math.round(params.dwellSeconds * 1.4));
    weight += dwellBonus;
  }

  const keywordSet = new Set<string>();
  if (params.keywords) {
    params.keywords.forEach((k) => {
      const cleaned = k.trim().toLowerCase();
      if (cleaned.length >= 2 && !STOP_WORDS.has(cleaned)) {
        keywordSet.add(cleaned);
      }
    });
  }
  if (params.product) {
    params.product.name
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((w) => w.length >= 3 && !STOP_WORDS.has(w))
      .forEach((w) => keywordSet.add(normalizeToken(w)));
    (params.product.tags || []).forEach((t) => keywordSet.add(t.toLowerCase()));
  }

  const newSignal: InterestSignal = {
    id: `sig-${now}-${Math.random().toString(36).slice(2, 7)}`,
    type: params.type,
    timestamp: now,
    weight,
    productId: params.product?.id ? String(params.product.id) : undefined,
    productName: params.product?.name,
    category: params.product?.category || params.category,
    brand: params.product?.brand,
    keywords: Array.from(keywordSet),
    rawText: params.rawText,
    dwellSeconds: params.dwellSeconds,
  };

  return {
    ...profile,
    signals: [...profile.signals, newSignal].slice(-MAX_SIGNALS),
    updatedAt: now,
    lastSpokenPhrase: params.type === 'voice_intent' && params.rawText ? params.rawText : profile.lastSpokenPhrase,
    lastSpokenAt: params.type === 'voice_intent' ? now : profile.lastSpokenAt,
  };
}

/**
 * Removes all signals associated with a specific interest keyword or category
 * so customers can curate their feed transparently.
 */
export function removeInterestTopic(
  profile: CustomerInterestProfile,
  topic: string
): CustomerInterestProfile {
  const target = topic.toLowerCase().trim();
  const filteredSignals = profile.signals.filter((s) => {
    if (s.category && s.category.toLowerCase() === target) return false;
    if (s.productName && s.productName.toLowerCase() === target) return false;
    if (s.keywords.some((k) => k === target || normalizeToken(k) === normalizeToken(target))) {
      return false;
    }
    return true;
  });

  return {
    ...profile,
    signals: filteredSignals,
    updatedAt: Date.now(),
  };
}

/**
 * Summarizes top active interest topics for transparent display in the UI.
 */
export function getActiveInterestTopics(profile: CustomerInterestProfile, limit = 6): string[] {
  const now = Date.now();
  const topicScores = new Map<string, { label: string; score: number }>();

  for (const sig of profile.signals) {
    const ageHours = Math.max(0, (now - sig.timestamp) / (1000 * 60 * 60));
    const decay = Math.pow(0.5, ageHours / DECAY_HALF_LIFE_HOURS[sig.type]);
    const decayedWeight = sig.weight * decay;
    if (decayedWeight < 1) continue;

    if (sig.type === 'voice_intent' && sig.keywords.length > 0) {
      const primaryTerm = sig.productName || sig.keywords[0];
      const key = primaryTerm.toLowerCase();
      const prev = topicScores.get(key);
      topicScores.set(key, {
        label: primaryTerm.charAt(0).toUpperCase() + primaryTerm.slice(1),
        score: (prev?.score || 0) + decayedWeight * 1.2,
      });
    } else if (sig.productName) {
      const key = sig.productName.toLowerCase();
      const prev = topicScores.get(key);
      topicScores.set(key, {
        label: sig.productName,
        score: (prev?.score || 0) + decayedWeight,
      });
    } else if (sig.category && sig.category !== 'All') {
      const key = sig.category.toLowerCase();
      const prev = topicScores.get(key);
      topicScores.set(key, {
        label: sig.category,
        score: (prev?.score || 0) + decayedWeight * 0.85,
      });
    } else if (sig.keywords[0]) {
      const key = sig.keywords[0].toLowerCase();
      const prev = topicScores.get(key);
      topicScores.set(key, {
        label: sig.keywords[0].charAt(0).toUpperCase() + sig.keywords[0].slice(1),
        score: (prev?.score || 0) + decayedWeight * 0.8,
      });
    }
  }

  return Array.from(topicScores.values())
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map((item) => item.label);
}

/**
 * Instagram-style personalized ranking engine.
 * Combines voice intent, likes, searches, dwell-time views, cart, purchases,
 * category affinities, complementary pairings, and exponential time-decay.
 */
export function rankProductsForCustomer(
  products: Product[],
  profile: CustomerInterestProfile
): RankedProductResult[] {
  const now = Date.now();
  const hasSignals = profile.signals.length > 0;

  if (!hasSignals) {
    return products.map((product) => {
      const discountRatio = product.mrp > product.price ? (product.mrp - product.price) / product.mrp : 0;
      const baseScore =
        (product.isPopular ? 10 : 0) +
        (product.isOffer ? 6 : 0) +
        (product.rating || 4.5) * 2 +
        discountRatio * 12;
      return {
        product,
        score: baseScore,
        reason: product.isOffer ? 'Popular savings pick' : 'Store favorite',
        matchedByVoice: false,
        matchedTerms: [],
      };
    }).sort((a, b) => b.score - a.score);
  }

  // Pre-aggregate decayed affinities for O(N) scoring
  const productAffinity = new Map<string, { score: number; topType: SignalType; rawTerm?: string }>();
  const categoryAffinity = new Map<string, { score: number; topType: SignalType }>();
  const brandAffinity = new Map<string, number>();
  const keywordAffinity = new Map<string, { score: number; isVoice: boolean; rawTerm: string }>();

  for (const sig of profile.signals) {
    const ageHours = Math.max(0, (now - sig.timestamp) / (1000 * 60 * 60));
    const decay = Math.pow(0.5, ageHours / DECAY_HALF_LIFE_HOURS[sig.type]);
    const w = sig.weight * decay;
    if (w < 0.5) continue;

    if (sig.productId) {
      const prev = productAffinity.get(sig.productId);
      const nextScore = (prev?.score || 0) + w;
      const topType = !prev || w > prev.score * 0.4 ? sig.type : prev.topType;
      productAffinity.set(sig.productId, {
        score: nextScore,
        topType,
        rawTerm: sig.rawText || prev?.rawTerm,
      });
    }

    if (sig.category && sig.category !== 'All') {
      const catKey = sig.category.toLowerCase();
      const prev = categoryAffinity.get(catKey);
      categoryAffinity.set(catKey, {
        score: (prev?.score || 0) + w * 0.55,
        topType: !prev || w > prev.score * 0.4 ? sig.type : prev.topType,
      });
    }

    if (sig.brand) {
      const brandKey = sig.brand.toLowerCase();
      brandAffinity.set(brandKey, (brandAffinity.get(brandKey) || 0) + w * 0.3);
    }

    for (const kw of sig.keywords) {
      const norm = normalizeToken(kw);
      if (norm.length < 2) continue;
      const prev = keywordAffinity.get(norm);
      keywordAffinity.set(norm, {
        score: (prev?.score || 0) + w * (sig.type === 'voice_intent' ? 1.15 : 0.75),
        isVoice: Boolean(prev?.isVoice || sig.type === 'voice_intent'),
        rawTerm: sig.type === 'voice_intent' ? kw : (prev?.rawTerm || kw),
      });

      // Add complementary "extra" affinity boost
      const extras = COMPLEMENTARY_PAIRS[norm] || COMPLEMENTARY_PAIRS[kw];
      if (extras) {
        for (const extraTerm of extras) {
          const extraNorm = normalizeToken(extraTerm);
          const existingExtra = keywordAffinity.get(extraNorm);
          keywordAffinity.set(extraNorm, {
            score: (existingExtra?.score || 0) + w * 0.28,
            isVoice: Boolean(existingExtra?.isVoice),
            rawTerm: existingExtra?.rawTerm || extraTerm,
          });
        }
      }
    }
  }

  const ranked = products.map((product) => {
    const pid = String(product.id);
    const nameLower = product.name.toLowerCase();
    const catLower = (product.category || '').toLowerCase();
    const brandLower = (product.brand || '').toLowerCase();
    const descLower = (product.description || '').toLowerCase();
    const tagsLower = (product.tags || []).map((t) => t.toLowerCase());

    let score = 0;
    let matchedByVoice = false;
    const matchedTerms: string[] = [];
    let bestReason = product.isPopular ? 'Trending today' : 'Fresh in stock';
    let bestReasonWeight = 0;

    // 1. Direct product match
    const direct = productAffinity.get(pid);
    if (direct) {
      score += direct.score * 1.4;
      if (direct.topType === 'voice_intent') {
        matchedByVoice = true;
        bestReason = 'Matched what you spoke about';
        bestReasonWeight = direct.score * 1.5;
      } else if (direct.topType === 'like') {
        bestReason = 'Because you liked this';
        bestReasonWeight = direct.score;
      } else if (direct.topType === 'cart') {
        bestReason = 'In your shopping interest';
        bestReasonWeight = direct.score;
      } else if (direct.topType === 'purchase') {
        bestReason = 'Buy again favorite';
        bestReasonWeight = direct.score;
      } else if (direct.topType === 'view') {
        bestReason = 'Recently viewed by you';
        bestReasonWeight = direct.score;
      }
    }

    // 2. Spoken / search / tag keyword affinity
    let keywordScore = 0;
    let topVoiceTerm = '';
    let topVoiceTermScore = 0;
    let topGeneralTerm = '';
    let topGeneralTermScore = 0;

    for (const [normKw, info] of keywordAffinity.entries()) {
      if (normKw.length < 3) continue;
      let matchMultiplier = 0;
      if (nameLower.includes(normKw)) {
        matchMultiplier = 1.25;
      } else if (tagsLower.some((t) => t.includes(normKw) || normKw.includes(t))) {
        matchMultiplier = 0.9;
      } else if (catLower.includes(normKw)) {
        matchMultiplier = 0.65;
      } else if (descLower.includes(normKw)) {
        matchMultiplier = 0.4;
      }

      if (matchMultiplier > 0) {
        const contribution = info.score * matchMultiplier;
        keywordScore += contribution;
        if (!matchedTerms.includes(info.rawTerm)) {
          matchedTerms.push(info.rawTerm);
        }
        if (info.isVoice) {
          matchedByVoice = true;
          if (contribution > topVoiceTermScore) {
            topVoiceTermScore = contribution;
            topVoiceTerm = info.rawTerm;
          }
        } else if (contribution > topGeneralTermScore) {
          topGeneralTermScore = contribution;
          topGeneralTerm = info.rawTerm;
        }
      }
    }

    score += keywordScore;

    if (topVoiceTerm && topVoiceTermScore > bestReasonWeight * 0.7) {
      bestReason = `Heard "${topVoiceTerm}"`;
      bestReasonWeight = topVoiceTermScore * 1.2;
    } else if (topGeneralTerm && topGeneralTermScore > bestReasonWeight) {
      bestReason = `Matches "${topGeneralTerm}"`;
      bestReasonWeight = topGeneralTermScore;
    }

    // 3. Category affinity
    const catAff = categoryAffinity.get(catLower);
    if (catAff) {
      score += catAff.score;
      if (catAff.score > bestReasonWeight) {
        bestReason =
          catAff.topType === 'voice_intent'
            ? `More from ${product.category}`
            : `Because you browse ${product.category}`;
        bestReasonWeight = catAff.score;
      }
    }

    // 4. Brand affinity
    const brandAff = brandAffinity.get(brandLower);
    if (brandAff) {
      score += brandAff;
    }

    // 5. Out-of-stock demotion + slight quality tie-breaker
    if (product.stock <= 0) {
      score *= 0.25;
    }
    const qualityTieBreaker =
      (product.isPopular ? 3 : 0) +
      (product.isOffer ? 2 : 0) +
      (product.rating || 4.5) * 0.6;
    score += qualityTieBreaker;

    return {
      product,
      score,
      reason: bestReason,
      matchedByVoice,
      matchedTerms: matchedTerms.slice(0, 3),
    };
  });

  return ranked.sort((a, b) => b.score - a.score);
}
