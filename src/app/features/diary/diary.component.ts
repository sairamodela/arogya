import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { DataService } from '../../core/services/data.service';
import { NutritionCalculator } from '../../core/nutrition';
import { FoodService } from '../../core/services/food.service';
import { ModalComponent } from '../../shared/components/modal/modal.component';
import { IconComponent } from '../../shared/components/icon/icon.component';
import { EmptyStateComponent } from '../../shared/components/empty-state/empty-state.component';
import { QuantityStepperComponent } from '../../shared/components/quantity-stepper/quantity-stepper.component';
import { ToastService } from '../../core/services/toast.service';
import { NaturalLanguageParser, type ParseResult } from '../../core/services/natural-language.service';
import { MEAL_TYPES, type FoodItem, type MealType, type MealEntry } from '../../core/models';
import { addDays, timeLabel, todayKey } from '../../core/date-utils';

interface PendingFood { food: FoodItem; quantity: number; }

@Component({
  selector: 'app-diary',
  standalone: true,
  imports: [FormsModule, ModalComponent, IconComponent, EmptyStateComponent, QuantityStepperComponent],
  templateUrl: './diary.component.html',
  styleUrls: ['./diary.component.scss']
})
export class DiaryComponent {
  private data = inject(DataService);
  private foodService = inject(FoodService);
  private toast = inject(ToastService);

  protected readonly dataService = this.data;
  protected readonly MEAL_TYPES = MEAL_TYPES;
  protected readonly timeLabel = timeLabel;
  protected readonly Math = Math;
  protected readonly isToday = () => this.data.day() === todayKey();
  protected readonly dayLabel = () => new Date(this.data.day() + 'T12:00:00').toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' });

  readonly modalOpen = signal(false);
  readonly activeMeal = signal<MealType>('breakfast');
  readonly tab = signal<'search' | 'custom' | 'quick'>('search');
  // quick-log (natural language) state
  readonly quickText = signal('');
  readonly quickResult = signal<ParseResult | null>(null);
  readonly quickBusy = signal(false);
  private nlParser = new NaturalLanguageParser();
  readonly query = signal('');
  readonly pending = signal<PendingFood | null>(null);
  readonly saving = signal(false);

  custom = { name: '', servingLabel: '', calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };
  customShared = false;

  /** Debounced async results: local + shared DB + Open Food Facts. */
  readonly results = signal<FoodItem[]>([]);
  readonly searching = signal(false);
  private searchTimer: ReturnType<typeof setTimeout> | null = null;

  readonly popular = computed(() => this.query().trim() ? [] : this.foodService.popular(this.data.recentFoodNames()));

  constructor() {
    effect(() => {
      const q = this.query();          // re-run when query changes
      void this.modalOpen();           // re-run when modal opens
      this.runSearch(q);
    });
  }

  private runSearch(q: string) {
    if (this.searchTimer) clearTimeout(this.searchTimer);
    const query = q.trim();
    if (!query) { this.results.set([]); this.searching.set(false); return; }
    this.searching.set(true);
    this.searchTimer = setTimeout(() => {
      // Local foods appear instantly; OFF/DB results merge in via partial().
      void this.foodService.searchAll(query, 30, merged => {
        this.results.set(merged);
        this.searching.set(false);
      });
    }, 300);
  }

  readonly entriesByMeal = computed(() => {
    const map = new Map<MealType, MealEntry[]>();
    for (const m of MEAL_TYPES) map.set(m.id, []);
    for (const e of this.data.mealEntries()) map.get(e.mealType)?.push(e);
    return map;
  });

  readonly dayTotals = this.data.dayTotals;

  /** Grams shown for the pending selection (null when food has no gram serving). */
  readonly pendingGrams = computed(() => {
    const p = this.pending();
    if (!p?.food.servingSizeG) return null;
    return NutritionCalculator.gramsForServings(p.food.servingSizeG, p.quantity);
  });

  setPendingQty(q: number) {
    const p = this.pending();
    if (!p) return;
    this.pending.set({ ...p, quantity: q });
  }

  setPendingGrams(g: number) {
    const p = this.pending();
    if (!p?.food.servingSizeG || !g || g <= 0) return;
    this.pending.set({ ...p, quantity: NutritionCalculator.servingsForGrams(p.food.servingSizeG, g) });
  }

  mealKcal(entries: MealEntry[]): number {
    return Math.round(entries.reduce((s, e) => s + e.calories * e.quantity, 0));
  }

  mealLabel(m: MealType): string { return MEAL_TYPES.find(x => x.id === m)?.label ?? m; }
  mealEmoji(m: MealType): string {
    return { breakfast: '🌅', lunch: '🍛', dinner: '🌙', snack: '🍪' }[m] ?? '🍽️';
  }
  qtyLabel(q: number): string {
    return (Math.round(q * 100) / 100).toString();
  }

  /** Human quantity for quick-log rows: "100 g" when gram-derived, else servings. */
  quickQtyLabel(item: { food: FoodItem; quantity: number }): string {
    const size = item.food.servingSizeG;
    if (size && size > 0) {
      const g = Math.round(item.quantity * size);
      if (g >= 5) return item.food.servingLabel.toLowerCase().includes('ml') ? `${g} ml` : `${g} g`;
    }
    return `${item.quantity} serving${item.quantity === 1 ? '' : 's'}`;
  }

  macroText(e: MealEntry): string {
    return `${Math.round(e.proteinG * e.quantity)}P · ${Math.round(e.carbsG * e.quantity)}C · ${Math.round(e.fatG * e.quantity)}F`;
  }

  shiftDay(delta: number) { void this.data.loadDay(addDays(this.data.day(), delta)); }

  parseQuick() {
    const text = this.quickText();
    if (!text.trim()) return;
    this.quickBusy.set(true);
    try {
      this.nlParser.setFoods(this.foodService.allLocalFoods());
      const result = this.nlParser.parse(text);
      this.quickResult.set(result);
      if (result.meal) this.activeMeal.set(result.meal);
    } finally {
      this.quickBusy.set(false);
    }
  }

  async addQuickAll() {
    const result = this.quickResult();
    if (!result || result.items.length === 0 || this.saving()) return;
    this.saving.set(true);
    try {
      for (const item of result.items) {
        await this.data.addMeal({
          foodItemId: undefined,
          foodName: item.food.name,
          mealType: this.activeMeal(),
          quantity: item.quantity,
          calories: item.food.calories, proteinG: item.food.proteinG, carbsG: item.food.carbsG, fatG: item.food.fatG,
          fiberG: item.food.fiberG, sugarG: item.food.sugarG
        });
      }
      this.toast.show(`Added ${result.items.length} item${result.items.length > 1 ? 's' : ''} to ${this.mealLabel(this.activeMeal())}`);
      this.modalOpen.set(false);
      this.quickText.set('');
      this.quickResult.set(null);
    } finally {
      this.saving.set(false);
    }
  }

  setQuickQty(i: number, q: number) {
    this.quickResult.update(r => {
      if (!r) return r;
      r.items[i].quantity = q;
      return { ...r };
    });
  }

  removeQuick(i: number) {
    this.quickResult.update(r => {
      if (!r) return r;
      const items = r.items.filter((_, idx) => idx !== i);
      return { ...r, items };
    });
  }

  openAdd(meal: MealType) {
    this.activeMeal.set(meal);
    this.query.set('');
    this.pending.set(null);
    this.tab.set('search');
    this.modalOpen.set(true);
  }

  pick(food: FoodItem) { this.pending.set({ food, quantity: 1 }); }

  async confirmAdd() {
    const p = this.pending();
    if (!p || this.saving()) return;
    this.saving.set(true);
    try {
      await this.data.addMeal({
        foodItemId: undefined,   // seed-food ids don't exist in the DB — store the name snapshot instead
        foodName: p.food.name,
        mealType: this.activeMeal(),
        quantity: p.quantity,
        calories: p.food.calories, proteinG: p.food.proteinG, carbsG: p.food.carbsG, fatG: p.food.fatG,
        fiberG: p.food.fiberG, sugarG: p.food.sugarG
      });
      this.toast.show(`Added ${p.food.name}`);
      this.modalOpen.set(false);
    } catch (e) {
      console.error('add failed', e);
      this.toast.show('Could not save — check your connection and try again', 'error');
    } finally {
      this.saving.set(false);
    }
  }

  async addCustom() {
    if (!this.custom.name.trim()) { this.toast.show('Please name your food', 'error'); return; }
    const f = await this.foodService.addCustom({
      name: this.custom.name.trim(),
      servingLabel: this.custom.servingLabel || '1 serving',
      calories: Number(this.custom.calories) || 0,
      proteinG: Number(this.custom.proteinG) || 0,
      carbsG: Number(this.custom.carbsG) || 0,
      fatG: Number(this.custom.fatG) || 0
    }, this.customShared);
    this.custom = { name: '', servingLabel: '', calories: 0, proteinG: 0, carbsG: 0, fatG: 0 };
    this.toast.show('Saved to your pantry');
    // add it to the meal right away (1 serving) — user adjusts qty afterwards
    await this.data.addMeal({
      foodItemId: undefined, foodName: f.name, mealType: this.activeMeal(), quantity: 1,
      calories: f.calories, proteinG: f.proteinG, carbsG: f.carbsG, fatG: f.fatG,
      fiberG: f.fiberG, sugarG: f.sugarG
    });
    this.toast.show(`Added ${f.name}`);
    this.modalOpen.set(false);
  }

  async setQty(id: string, qty: number) { await this.data.updateMealQuantity(id, qty); }

  async remove(id: string, name: string) {
    await this.data.deleteMeal(id);
    this.toast.show(`Removed ${name}`, 'info');
  }
}
