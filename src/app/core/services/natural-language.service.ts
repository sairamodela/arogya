// ============================================================
// Arogya Natural-Language Food Logger
// Parses sentences like:
//   "I had breakfast 4 idly"
//   "lunch 100gr rice with 1 cup of tomato curry"
//   "i ate 2 chapathis with some curry"
//   "4 boiled eggs", "2 omelets with less oil", "100 ml thumsup"
// Strategy: deterministic rules + explicit aliases + quantity
// extraction. NEVER logs silently — caller must show a preview
// the user can edit before saving (that's the accuracy safety).
// ============================================================
import type { FoodItem, MealType } from '../models';
import { SEED_FOODS } from './seed-foods';

export interface ParsedFood {
  food: FoodItem;
  quantity: number;              // servings (grams/ml already converted)
  confidence: 'high' | 'medium' | 'low';
  note?: string;                 // e.g. 'assumed chicken biryani — edit if different'
}

export interface ParseResult {
  items: ParsedFood[];
  meal: MealType | null;
  unmatched: string[];           // words we couldn't map (surfaced to the user)
}

const MEAL_PATTERNS: { re: RegExp; meal: MealType }[] = [
  { re: /\bbreakfast\b/, meal: 'breakfast' },
  { re: /\blunch\b/, meal: 'lunch' },
  { re: /\bdinner\b/, meal: 'dinner' },
  { re: /\bsnacks?\b/, meal: 'snack' }
];

const STOPWORDS = new Set([
  'i', 'had', 'have', 'ate', 'eat', 'eaten', 'took', 'taken', 'with', 'some', 'for', 'my', 'our',
  'and', 'then', 'also', 'in', 'of', 'a', 'an', 'the', 'on', 'after', 'before', 'today', 'yesterday',
  'morning', 'evening', 'night', 'less', 'little', 'no', 'more', 'about', 'around', 'approx', 'was',
  'is', 'are', 'which', 'can', 'be', 'based', 'depending', 'if', 'or', 'but', 'so', 'just', 'only',
  'g', 'gr', 'gm', 'gram', 'grams', 'gms', 'ml', 'kg', 'kgs', 'cup', 'cups', 'glass', 'glasses',
  'bowl', 'bowls', 'plate', 'plates', 'piece', 'pieces', 'no', 'nos', 'num', 'pcs', 'pc', 'slice',
  'slices', 'x', 'tbsp', 'tsp', 'spoon', 'spoons', 'handful', 'oil', 'fried', 'home', 'style',
  'cooked', 'plain', 'fresh', 'whole', 'curd', 'side', 'sides', 'main', 'course', 'dish',
  'breakfast', 'lunch', 'dinner', 'snack', 'snacks'
]);

/** Aliases map common words/phrases/typos → canonical database food names. */
const ALIASES: Record<string, { name: string; note?: string }> = {
  idli: { name: 'Idli (steamed rice cake)' },
  idly: { name: 'Idli (steamed rice cake)' },
  idlis: { name: 'Idli (steamed rice cake)' },
  idlies: { name: 'Idli (steamed rice cake)' },
  dosa: { name: 'Plain Dosa' },
  dosas: { name: 'Plain Dosa' },
  dose: { name: 'Plain Dosa' },
  chapathi: { name: 'Chapati (roti)' },
  chapathis: { name: 'Chapati (roti)' },
  chapati: { name: 'Chapati (roti)' },
  chapatis: { name: 'Chapati (roti)' },
  roti: { name: 'Chapati (roti)' },
  rotis: { name: 'Chapati (roti)' },
  phulka: { name: 'Chapati (roti)' },
  paratha: { name: 'Plain Paratha' },
  parathas: { name: 'Plain Paratha' },
  omelette: { name: 'Masala Omelette' },
  omelettes: { name: 'Masala Omelette' },
  omelet: { name: 'Masala Omelette' },
  omlet: { name: 'Masala Omelette' },
  omlets: { name: 'Masala Omelette' },
  'boiled eggs': { name: 'Boiled Egg' },
  'boiled egg': { name: 'Boiled Egg' },
  eggs: { name: 'Boiled Egg', note: 'assumed boiled — edit if scrambled/fried' },
  egg: { name: 'Boiled Egg' },
  chai: { name: 'Masala Chai (with milk & sugar)' },
  tea: { name: 'Masala Chai (with milk & sugar)', note: 'assumed masala chai' },
  curd: { name: 'Curd / Yogurt (plain)' },
  dahi: { name: 'Curd / Yogurt (plain)' },
  dal: { name: 'Dal (lentil soup)' },
  daal: { name: 'Dal (lentil soup)' },
  dhal: { name: 'Dal (lentil soup)' },
  'tomato curry': { name: 'Tomato Curry (home style)' },
  curry: { name: 'Mixed Vegetable Curry', note: 'assumed vegetable curry — edit if different' },
  thumsup: { name: 'Cola (Soft Drink)', note: 'estimated from soft-drink values' },
  'thumps up': { name: 'Cola (Soft Drink)', note: 'estimated from soft-drink values' },
  thumpsup: { name: 'Cola (Soft Drink)', note: 'estimated from soft-drink values' },
  sprite: { name: 'Cola (Soft Drink)', note: 'estimated from soft-drink values' },
  coke: { name: 'Cola (Soft Drink)', note: 'estimated from soft-drink values' },
  pepsi: { name: 'Cola (Soft Drink)', note: 'estimated from soft-drink values' },
  'mango juice': { name: 'Packaged Fruit Juice', note: 'estimated packaged juice' },
  juice: { name: 'Packaged Fruit Juice', note: 'assumed packaged juice' },
  milk: { name: 'Milk (whole)' },
  bread: { name: 'Brown Bread' },
  samosa: { name: 'Samosa (fried)' },
  samosas: { name: 'Samosa (fried)' },
  paneer: { name: 'Paneer Butter Masala', note: 'assumed paneer butter masala' },
  rice: { name: 'Cooked White Rice' },
  biryani: { name: 'Chicken Biryani', note: 'assumed chicken biryani — edit if veg/egg' },
  banana: { name: 'Banana' },
  mango: { name: 'Mango (fresh)' },
  apple: { name: 'Apple' },
  chicken: { name: 'Chicken Curry (home style)', note: 'assumed chicken curry' },
  fish: { name: 'Fish Curry (Andhra style)', note: 'assumed fish curry' },
  poha: { name: 'Poha (flattened rice)' },
  upma: { name: 'Upma (semolina)' },
  oats: { name: 'Oats (cooked)' }
};

const UNITS: { re: RegExp; kind: 'weight' | 'volume' | 'count' }[] = [
  { re: /(kgs?|kilograms?)/, kind: 'weight' },   // kg → grams ×1000
  { re: /(grams?|gms?|\bgr\b|\bg\b)/, kind: 'weight' },
  { re: /(millilitres?|milliliters?|\bml\b)/, kind: 'volume' },
  { re: /(cups?|glasses?|bowls?|plates?|pieces?|slices?|nos?|pcs?|tbsp|tsp|spoons?|handfuls?)/, kind: 'count' }
];

/** Normalize a sentence: lowercase, unify punctuation, fix common typos. */
function normalize(text: string): string {
  return text
    .toLowerCase()
    .replace(/[–—]/g, ' ')
    .replace(/[.,;:!?"']+/g, ' ')
    .replace(/\b(\d+(?:\.\d+)?)(g|gr|gm|ml|kg)s?\b/g, '$1 $2')   // "100gr" → "100 gr"
    .replace(/\bgr\b/g, ' g ')            // "gr" → unit g
    .replace(/\bgm\b/g, ' g ')
    .replace(/\bmls\b/g, ' ml ')
    .replace(/\bchapath[ie]s?\b/g, ' chapathi ')
    .replace(/\bomle?t(te)?s?\b/g, ' omelette ')
    .replace(/\bidlys?\b/g, ' idli ')
    .replace(/\bthumps? ?up\b/g, ' thumsup ')
    .replace(/\s+/g, ' ')
    .trim();
}

function singularize(word: string): string {
  if (word.endsWith('ies')) return word.slice(0, -3) + 'y';
  if (word.endsWith('es')) return word.slice(0, -2);
  if (word.endsWith('s')) return word.slice(0, -1);
  return word;
}

/** Quantity right before a food match: "100 g", "1 cup of", "4", "1/2 plate of". */
function extractQuantity(before: string, food: FoodItem): { quantity: number; unitKind: string } | null {
  const tail = before.trim().slice(-40).replace(/\s+(?:of|the)\s*$/, '');
  const m = tail.match(/((?:\d+(?:\.\d+)?|\d+\s*\/\s*\d+))\s*(grams?|gms?|\bgr\b|\bg\b|kgs?|ml|millilitres?|cups?|glasses?|bowls?|plates?|pieces?|slices?|nos?|pcs?|tbsp|tsp|spoons?|handfuls?)?\s*$/);
  if (!m) return { quantity: 1, unitKind: 'default' };
  const num = m[1].includes('/')
    ? (() => { const [a, b] = m[1].split('/').map(Number); return b ? a / b : a; })()
    : parseFloat(m[1]);
  const unit = (m[2] ?? '').replace(/s$/, '');
  const size = food.servingSizeG || 100;

  if (unit === 'g' || unit === 'gr' || unit === 'gm' || unit === 'gram') {
    return { quantity: num / size, unitKind: 'grams' };
  }
  if (unit === 'kg') return { quantity: (num * 1000) / size, unitKind: 'grams' };
  if (unit === 'ml' || unit === 'millilitre') return { quantity: num / size, unitKind: 'volume' };
  return { quantity: num, unitKind: 'count' };   // cups, glasses, pieces, no unit → servings
}

export class NaturalLanguageParser {
  /** Foods the parser can match against (seed + user pantry). */
  private foods: FoodItem[] = [];

  constructor(extraFoods: FoodItem[] = []) {
    this.foods = [...SEED_FOODS, ...extraFoods];
  }

  setFoods(extra: FoodItem[]) { this.foods = [...SEED_FOODS, ...extra]; }

  parse(text: string): ParseResult {
    const norm = normalize(text);
    const meal = MEAL_PATTERNS.find(p => p.re.test(norm))?.meal ?? null;

    // Split into chunks: punctuation, "and", "with", "then"
    const segments = norm
      .split(/\s+(?:with|and|then|also)\s+|[,;]/)
      .map(s => s.trim())
      .filter(Boolean);

    const items: ParsedFood[] = [];
    const unmatched: string[] = [];

    for (const seg of segments) {
      const matches = this.findMatches(seg);
      if (matches.length === 0) {
        const leftover = this.cleanUnmatched(seg);
        if (leftover) unmatched.push(leftover);
        continue;
      }
      for (const m of matches) {
        const qty = extractQuantity(seg.slice(0, m.start), m.food) ?? { quantity: 1, unitKind: 'default' };
        const confidence: ParsedFood['confidence'] =
          m.viaAlias ? 'medium' : (qty.unitKind === 'default' ? 'medium' : 'high');
        items.push({
          food: m.food,
          quantity: Math.round(qty.quantity * 10000) / 10000,
          confidence,
          note: m.note
        });
      }
      const used = matches;
      // leftover words in this segment (food matched but trailing noise like "in gr")
      const leftover = this.cleanUnmatched(seg.replace(/[^a-z ]/g, ' '));
      void used; void leftover;
    }

    return { items, meal, unmatched: [...new Set(unmatched)].slice(0, 6) };
  }

  /** Longest-match food/alias detection with non-overlapping spans. */
  private findMatches(seg: string): { food: FoodItem; start: number; viaAlias: boolean; note?: string }[] {
    const segVariants = [seg, seg.split(' ').map(singularize).join(' ')];
    const candidates: { key: string; food: FoodItem; viaAlias: boolean; note?: string }[] = [];

    // DB foods (longest name first)
    for (const f of this.foods) {
      candidates.push({ key: f.name.toLowerCase(), food: f, viaAlias: false });
    }
    // Aliases (longest key first)
    for (const [key, val] of Object.entries(ALIASES)) {
      const food = this.foods.find(f => f.name.toLowerCase() === val.name.toLowerCase());
      if (food) candidates.push({ key, food, viaAlias: true, note: val.note });
    }
    candidates.sort((a, b) => b.key.length - a.key.length);

    const found: { food: FoodItem; start: number; end: number; viaAlias: boolean; note?: string }[] = [];
    for (const c of candidates) {
      let idx = -1;
      for (const v of segVariants) {
        idx = v.indexOf(c.key);
        if (idx >= 0) break;
      }
      if (idx < 0) continue;
      const end = idx + c.key.length;
      if (found.some(f => idx < f.end && end > f.start)) continue;  // overlap → skip shorter
      found.push({ food: c.food, start: idx, end, viaAlias: c.viaAlias, note: c.note });
    }
    return found.map(f => ({ food: f.food, start: f.start, viaAlias: f.viaAlias, note: f.note }));
  }

  private cleanUnmatched(seg: string): string {
    return seg
      .split(' ')
      .filter(w => w.length > 2 && !STOPWORDS.has(w))
      .join(' ');
  }
}

/** Convenience: one-shot parse with the default seed foods. */
export function parseFoodText(text: string, extraFoods: FoodItem[] = []): ParseResult {
  return new NaturalLanguageParser(extraFoods).parse(text);
}
