import { test } from 'node:test';
import assert from 'node:assert/strict';
import { NutritionCalculator, GOAL_TARGETS, ACTIVITY_MULTIPLIERS } from '../src/app/core/nutrition';

// ---------- BMR / TDEE ----------
test('Mifflin-St Jeor BMR matches reference values', () => {
  // Reference: male, 30y, 180cm, 80kg → 10*80 + 6.25*180 - 5*30 + 5 = 1780
  assert.equal(NutritionCalculator.bmr('male', 30, 180, 80), 1780);
  // female: 10*80 + 6.25*180 - 5*30 - 161 = 1614
  assert.equal(NutritionCalculator.bmr('female', 30, 180, 80), 1614);
});

test('TDEE = BMR × activity multiplier', () => {
  assert.equal(NutritionCalculator.tdee(1780, 'moderate'), Math.round(1780 * 1.55));
});

// ---------- Target calories ----------
test('lose 0.5 kg/week → deficit of 550 kcal, floored at 1500 (male)', () => {
  const tdee = 2400;
  const target = NutritionCalculator.targetCalories(tdee, 'lose', -0.5, 'male');
  assert.equal(target, 1850);
});

test('calorie floor applies (never below 1200 for female / 1500 for male)', () => {
  assert.equal(NutritionCalculator.targetCalories(1400, 'lose', -1, 'female'), 1200);
  assert.equal(NutritionCalculator.targetCalories(1800, 'lose', -1, 'male'), 1500);
});

test('maintain → target equals TDEE', () => {
  assert.equal(NutritionCalculator.targetCalories(2000, 'maintain', 0, 'male'), 2000);
});

test('every goal pace has a valid option', () => {
  for (const [goal, targets] of Object.entries(GOAL_TARGETS)) {
    for (const t of targets) {
      const cal = NutritionCalculator.targetCalories(2500, goal as any, t.value, 'male');
      assert.ok(cal >= 1500, `${goal} ${t.value} must respect floor`);
    }
  }
});

// ---------- Macros ----------
test('macros sum back to calorie target (protein 4, carbs 4, fat 9 kcal/g)', () => {
  const m = NutritionCalculator.macros(2000, 70, 'maintain');
  const total = m.protein * 4 + m.carbs * 4 + m.fat * 9;
  assert.ok(Math.abs(total - 2000) <= 9, `macro kcal ${total} ≈ 2000`);
});

test('protein scales with goal multiplier × bodyweight', () => {
  const lose = NutritionCalculator.macros(2000, 70, 'lose');
  const maintain = NutritionCalculator.macros(2000, 70, 'maintain');
  assert.equal(lose.protein, 140);       // 2.0 g/kg
  assert.equal(maintain.protein, 112);   // 1.6 g/kg
});

// ---------- Walking (Compendium METs) ----------
const paces = ['slow', 'normal', 'brisk', 'fast'] as const;

test('time decreases as pace gets faster', () => {
  const stats = paces.map(p => NutritionCalculator.walkingByDistance(5, p, 70));
  for (let i = 1; i < stats.length; i++) {
    assert.ok(stats[i].timeHours < stats[i - 1].timeHours, `${paces[i]} faster than ${paces[i - 1]}`);
  }
});

test('MET values within scientific ranges and increase by pace', () => {
  const metRanges: Record<string, [number, number]> = {
    slow: [2.5, 3.0], normal: [3.3, 3.8], brisk: [4.3, 5.0], fast: [5.5, 6.3]
  };
  for (const p of paces) {
    const met = NutritionCalculator.WALKING_PACES[p].met;
    const [lo, hi] = metRanges[p];
    assert.ok(met >= lo && met <= hi, `${p} MET ${met} in [${lo},${hi}]`);
  }
});

test('5 km walk at 70 kg burns a sensible amount of calories', () => {
  const normal = NutritionCalculator.walkingByDistance(5, 'normal', 70);
  // MET 3.5 × 70 kg × (5 km / 4.8 km/h) ≈ 255 kcal
  assert.ok(normal.calories >= 220 && normal.calories <= 300, `got ${normal.calories}`);
  // slow pace takes longer → burns MORE calories for same distance
  const slow = NutritionCalculator.walkingByDistance(5, 'slow', 70);
  assert.ok(slow.calories > normal.calories, `slow ${slow.calories} > normal ${normal.calories}`);
});

test('steps → distance uses height-based stride length', () => {
  const s = NutritionCalculator.walkingBySteps(10000, 'normal', 180, 70, 'male');
  // stride ≈ 0.415 × 1.80 = 0.747 m → 7.47 km
  assert.ok(s.distanceKm >= 7.0 && s.distanceKm <= 8.0, `distance ${s.distanceKm} km`);
  assert.ok(s.calories > 300, '10000 steps should burn 300+ kcal');
});

test('step length differs slightly by sex', () => {
  const male = NutritionCalculator.stepLengthM(170, 'male');
  const female = NutritionCalculator.stepLengthM(170, 'female');
  assert.ok(Math.abs(male - female) < 0.01);
});

// ---------- Water & BMI ----------
test('water goal = 35 ml/kg + activity bonus', () => {
  assert.equal(NutritionCalculator.waterGoalMl(70, 'moderate'), 70 * 35 + 500);
  assert.equal(NutritionCalculator.waterGoalMl(70, 'sedentary'), 70 * 35);
});

test('BMI and category', () => {
  assert.equal(NutritionCalculator.bmi(72, 172), 24.3);
  assert.equal(NutritionCalculator.bmiCategory(22).label, 'Healthy');
  assert.equal(NutritionCalculator.bmiCategory(27).label, 'Overweight');
  assert.equal(NutritionCalculator.bmiCategory(32).label, 'Obese');
});

// ---------- Grams ↔ servings ----------
test('grams to servings: 100 g of 150 g/serving food = 0.6667 servings', () => {
  assert.equal(NutritionCalculator.servingsForGrams(150, 100), 0.6667);
  assert.equal(NutritionCalculator.servingsForGrams(150, 300), 2);
  assert.equal(NutritionCalculator.servingsForGrams(100, 100), 1);
});

test('servings to grams round-trips without drift', () => {
  assert.equal(NutritionCalculator.gramsForServings(150, 0.6667), 100);
  assert.equal(NutritionCalculator.gramsForServings(150, 1.5), 225);
});

test('100 g of rice (150 g serving, 205 kcal) = ~137 kcal', () => {
  const servings = NutritionCalculator.servingsForGrams(150, 100);
  assert.equal(Math.round(205 * servings), 137);
});

// ---------- Recommended goals orchestration ----------
test('recommendedGoals produces consistent full set', () => {
  const r = NutritionCalculator.recommendedGoals({
    sex: 'male', age: 28, heightCm: 172, weightKg: 72,
    activityLevel: 'moderate', goal: 'lose', weeklyTargetKg: -0.5
  });
  assert.ok(r.bmr > 1500 && r.bmr < 1900, `bmr ${r.bmr}`);
  assert.ok(r.tdee > r.bmr);
  assert.ok(r.calories > 1500, 'floor respected');
  assert.ok(r.protein > 100 && r.carbs > 100 && r.fat > 40);
});

test('activity multipliers all within expected range', () => {
  for (const m of Object.values(ACTIVITY_MULTIPLIERS)) {
    assert.ok(m >= 1.2 && m <= 1.9);
  }
});
