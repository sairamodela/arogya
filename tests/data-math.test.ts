import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SEED_FOODS } from '../src/app/core/services/seed-foods';
import { addDays, toDayKey, todayKey } from '../src/app/core/date-utils';

test('seed foods: unique ids, sensible values', () => {
  const ids = new Set(SEED_FOODS.map(f => f.id));
  assert.equal(ids.size, SEED_FOODS.length, 'all ids unique');
  for (const f of SEED_FOODS) {
    assert.ok(f.calories > 0, `${f.name} has calories`);
    assert.ok(f.proteinG >= 0 && f.carbsG >= 0 && f.fatG >= 0);
    assert.ok(f.name.length > 2);
  }
  // includes Indian staples
  assert.ok(SEED_FOODS.some(f => f.name.includes('Idli')));
  assert.ok(SEED_FOODS.some(f => f.name.includes('Dosa')));
});

test('day math across month boundaries', () => {
  assert.equal(addDays('2026-08-01', 1), '2026-08-02');
  assert.equal(addDays('2026-08-01', -1), '2026-07-31');
  assert.equal(addDays('2026-12-31', 1), '2027-01-01');
  assert.equal(addDays('2026-03-01', -1), '2026-02-28');
  assert.equal(toDayKey(new Date(2026, 7, 1)), '2026-08-01');
  assert.equal(todayKey().length, 10);
});

test('day totals math (snapshot-based)', () => {
  const totals = (entries: { calories: number; proteinG: number; carbsG: number; fatG: number; quantity: number }[]) =>
    entries.reduce((acc, e) => ({
      calories: Math.round(acc.calories + e.calories * e.quantity),
      proteinG: Math.round((acc.proteinG + e.proteinG * e.quantity) * 10) / 10,
      carbsG: Math.round((acc.carbsG + e.carbsG * e.quantity) * 10) / 10,
      fatG: Math.round((acc.fatG + e.fatG * e.quantity) * 10) / 10
    }), { calories: 0, proteinG: 0, carbsG: 0, fatG: 0 });

  const day = [
    { calories: 190, proteinG: 12, carbsG: 2, fatG: 14, quantity: 1 },
    { calories: 80, proteinG: 3, carbsG: 14, fatG: 1, quantity: 2 }
  ];
  const t = totals(day);
  assert.equal(t.calories, 350);
  assert.equal(t.proteinG, 18);
});
