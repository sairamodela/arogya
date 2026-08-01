import { Injectable, computed, inject, signal } from '@angular/core';
import type { Backend } from './backend';
import { LocalBackend, SupabaseBackend } from './backend';
import { AuthService } from './auth.service';
import { StorageService } from './storage.service';
import type { FoodItem } from '../models';
import { uid } from '../date-utils';
import { SEED_FOODS } from './seed-foods';

@Injectable({ providedIn: 'root' })
export class FoodService {
  private local = inject(LocalBackend);
  private supabase = inject(SupabaseBackend);
  private auth = inject(AuthService);
  private storage = inject(StorageService);

  readonly customFoods = signal<FoodItem[]>([]);
  readonly loaded = signal(false);

  /** Recently added food ids (across all days) — for quick add. */
  private readonly recentIds = signal<string[]>(this.storage.get<string[]>('arogya_recent_foods') ?? []);

  private backend(): Backend { return this.supabase.getClient() ? this.supabase : this.local; }
  private get uid(): string { return this.auth.user()?.id ?? 'anonymous'; }

  async load() {
    try { this.customFoods.set(await this.backend().listCustomFoods(this.uid)); }
    catch (e) { console.error('custom foods load failed', e); }
    this.loaded.set(true);
  }

  /** Instant local search (seed + user's pantry) — always works, no network. */
  search(query: string, limit = 25): FoodItem[] {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const all = [...SEED_FOODS, ...this.customFoods()];
    return all
      .filter(f => f.name.toLowerCase().includes(q))
      .sort((a, b) => {
        const aStarts = a.name.toLowerCase().startsWith(q) ? 0 : 1;
        const bStarts = b.name.toLowerCase().startsWith(q) ? 0 : 1;
        return aStarts - bStarts || a.name.length - b.name.length;
      })
      .slice(0, limit);
  }

  /**
   * Full search: local foods + shared DB foods (cloud mode) +
   * Open Food Facts live API (free, no key, ~3M packaged products).
   * `partial` fires as soon as local results are ready so the UI
   * never waits on the network; OFF results are merged in after.
   */
  async searchAll(query: string, limit = 30, partial?: (items: FoodItem[]) => void): Promise<FoodItem[]> {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    const results = new Map<string, FoodItem>();
    for (const f of this.search(query, limit)) results.set(f.name.toLowerCase(), f);
    partial?.([...results.values()].slice(0, limit));

    // Shared curated foods from the database (cloud mode)
    const client = this.supabase.getClient();
    if (client) {
      try {
        const { data } = await client.from('food_items')
          .select('*')
          .or(`source.eq.system,shared.eq.true`)   // curated + community foods (RLS hides others)
          .ilike('name', `%${q}%`)
          .limit(25);
        for (const r of data ?? []) {
          const f: FoodItem = {
            id: r.id, name: r.name, brand: r.brand, source: 'system', barcode: r.barcode,
            servingSizeG: r.serving_size_g ?? undefined, servingLabel: r.serving_label,
            calories: Number(r.calories), proteinG: Number(r.protein_g), carbsG: Number(r.carbs_g),
            fatG: Number(r.fat_g), fiberG: r.fiber_g ?? undefined, sugarG: r.sugar_g ?? undefined,
            imageUrl: r.image_url ?? undefined
          };
          if (!results.has(f.name.toLowerCase())) results.set(f.name.toLowerCase(), f);
        }
      } catch (e) { console.warn('shared food search failed', e); }
    }

    // Live packaged-food search (works in local AND cloud mode)
    for (const f of await this.searchOpenFoodFacts(query)) {
      if (!results.has(f.name.toLowerCase())) results.set(f.name.toLowerCase(), f);
    }
    return [...results.values()].slice(0, limit);
  }

  /** Open Food Facts — free, no API key, CORS-enabled. Tries v2 (India → global) then v1. */
  private async searchOpenFoodFacts(query: string): Promise<FoodItem[]> {
    const q = encodeURIComponent(query);
    const v2fields = 'fields=code,product_name,brands,nutriments,image_front_small_url,serving_size';
    const urls = [
      `https://world.openfoodfacts.org/api/v2/search?query=${q}&page_size=10&${v2fields}&countries_tags_en=india`,
      `https://world.openfoodfacts.org/api/v2/search?query=${q}&page_size=10&${v2fields}`,
      `https://world.openfoodfacts.org/cgi/search.pl?search_terms=${q}&search_simple=1&action=process&json=1&page_size=10&tagtype_0=countries&tag_contains_0=contains&tag_0=india`
    ];
    for (const url of urls) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) continue;
        const data: any = await res.json();
        const products = (data.products ?? []).filter((p: any) => p.product_name && Number(p.nutriments?.['energy-kcal_100g']) > 0);
        if (products.length) return this.mapOffProducts(products);
      } catch { /* try next endpoint */ }
    }
    return [];
  }

  private mapOffProducts(products: any[]): FoodItem[] {
    return products.map((p: any): FoodItem => {
      const n = p.nutriments ?? {};
      return {
        id: `off-${p.code ?? Math.random().toString(36).slice(2, 10)}`,
        name: p.product_name,
        brand: p.brands,
        source: 'off',
        barcode: p.code,
        servingSizeG: 100,
        servingLabel: p.serving_size ? `100 g (${p.serving_size})` : '100 g',
        calories: Math.round(Number(n['energy-kcal_100g']) || 0),
        proteinG: Math.round((Number(n.proteins_100g) || 0) * 10) / 10,
        carbsG: Math.round((Number(n.carbohydrates_100g) || 0) * 10) / 10,
        fatG: Math.round((Number(n.fat_100g) || 0) * 10) / 10,
        fiberG: Math.round((Number(n.fiber_100g) || 0) * 10) / 10,
        sugarG: Math.round((Number(n.sugars_100g) || 0) * 10) / 10,
        imageUrl: p.image_front_small_url ?? p.image_front_url
      };
    });
  }

  /** Barcode lookup for the scanner (EAN/UPC → product). v2 first, v1 fallback. */
  async lookupBarcode(barcode: string): Promise<FoodItem | null> {
    const urls = [
      `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(barcode)}.json?fields=code,product_name,brands,nutriments,image_front_small_url,serving_size`,
      `https://world.openfoodfacts.org/api/v0/product/${encodeURIComponent(barcode)}.json`
    ];
    for (const url of urls) {
      try {
        const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
        if (!res.ok) continue;
        const data: any = await res.json();
        const p = data.product;
        if (!p || !Number(p.nutriments?.['energy-kcal_100g'])) continue;
        const mapped = this.mapOffProducts([p]);
        return mapped[0] ?? null;
      } catch { /* try next */ }
    }
    return null;
  }

  popular(): FoodItem[] {
    const byId = new Map([...SEED_FOODS, ...this.customFoods()].map(f => [f.id, f]));
    const recent = this.recentIds().map(id => byId.get(id)).filter((f): f is FoodItem => !!f);
    const fallback = SEED_FOODS.filter(f => ['banana', 'egg', 'rice', 'chai'].some(k => f.id.includes(k)));
    return [...recent, ...fallback].slice(0, 8);
  }

  async addCustom(f: Omit<FoodItem, 'id' | 'source'>, shared = false): Promise<FoodItem> {
    const item: FoodItem = { ...f, id: uid(), source: 'user', shared };
    await this.backend().saveCustomFood(this.uid, item);
    this.customFoods.update(list => [...list, item]);
    return item;
  }

  /** Every local food the NL parser can match (seed + user's pantry). */
  allLocalFoods(): FoodItem[] {
    return [...SEED_FOODS, ...this.customFoods()];
  }

  async removeCustom(id: string) {
    await this.backend().deleteCustomFood(this.uid, id);
    this.customFoods.update(list => list.filter(f => f.id !== id));
  }

  trackRecent(id: string) {
    const list = [id, ...this.recentIds().filter(x => x !== id)].slice(0, 12);
    this.recentIds.set(list);
    this.storage.set('arogya_recent_foods', list);
  }
}
