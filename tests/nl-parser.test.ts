import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseFoodText, NaturalLanguageParser } from '../src/app/core/services/natural-language.service';

function find(items: any[], name: string) { return items.find((i: any) => i.food.name.toLowerCase().includes(name.toLowerCase())); }

test('"I had breakfast 4 idly" → meal breakfast, 4 idli', () => {
  const r = parseFoodText('I had breakfast 4 idly');
  assert.equal(r.meal, 'breakfast');
  const idli = find(r.items, 'idli');
  assert.ok(idli, 'idli found');
  assert.equal(idli.quantity, 4);
});

test('"lunch 100gr rice with 1 cup of tomato curry" → 0.67 rice + 1 tomato curry', () => {
  const r = parseFoodText('lunch 100gr rice with 1 cup of tomato curry');
  assert.equal(r.meal, 'lunch');
  const rice = find(r.items, 'rice');
  const curry = find(r.items, 'tomato curry');
  assert.ok(rice && curry, 'both found');
  assert.ok(Math.abs(rice.quantity - 100 / 150) < 0.001, `rice servings ${rice.quantity} ≈ 0.667`);
  assert.equal(curry.quantity, 1);
});

test('"i ate 2 chapathis with some curry in gr" → 2 chapatis + 1 curry, no noise', () => {
  const r = parseFoodText('i ate 2 chapathis with some curry in gr');
  const chapati = find(r.items, 'chapati');
  const curry = find(r.items, 'curry');
  assert.ok(chapati && curry, 'both found');
  assert.equal(chapati.quantity, 2);
  assert.equal(curry.quantity, 1);
});

test('"I had 4 boiled eggs" → 4 boiled egg', () => {
  const r = parseFoodText('I had 4 boiled eggs');
  const egg = find(r.items, 'boiled egg');
  assert.ok(egg, 'egg found');
  assert.equal(egg.quantity, 4);
});

test('"i ate 2 omelets with less oil" → 2 omelette (less oil noted, no oil food)', () => {
  const r = parseFoodText('i ate 2 omelets with less oil');
  const omelette = find(r.items, 'omelette');
  assert.ok(omelette, 'omelette found');
  assert.equal(omelette.quantity, 2);
  assert.ok(!find(r.items, 'oil'), 'no oil item created');
});

test('"I had 100 ml of thumsup" → cola scaled by ml', () => {
  const r = parseFoodText('I had 100 ml of thumsup');
  const cola = find(r.items, 'cola');
  assert.ok(cola, 'cola found');
  // Cola servingSizeG=330 → 100/330 servings
  assert.ok(Math.abs(cola.quantity - 100 / 330) < 0.001);
});

test('"200 ml mango juice" → packaged juice ×1', () => {
  const r = parseFoodText('200 ml mango juice');
  const juice = find(r.items, 'juice');
  assert.ok(juice, 'juice found');
  assert.ok(Math.abs(juice.quantity - 200 / 200) < 0.001);
});

test('"1 glass milk and 2 bananas" → milk ×1 + banana ×2, meal split works', () => {
  const r = parseFoodText('1 glass milk and 2 bananas');
  const milk = find(r.items, 'milk');
  const banana = find(r.items, 'banana');
  assert.ok(milk && banana, 'both found');
  assert.equal(milk.quantity, 1);
  assert.equal(banana.quantity, 2);
});

test('"dinner 1 cup dal with 3 chapatis" → dal ×1 + chapati ×3', () => {
  const r = parseFoodText('dinner 1 cup dal with 3 chapatis');
  assert.equal(r.meal, 'dinner');
  const dal = find(r.items, 'dal');
  const chapati = find(r.items, 'chapati');
  assert.ok(dal && chapati);
  assert.equal(dal.quantity, 1);
  assert.equal(chapati.quantity, 3);
});

test('"half plate biryani" → biryani (assumed chicken, note present)', () => {
  const r = parseFoodText('half plate biryani');
  const b = find(r.items, 'biryani');
  assert.ok(b, 'biryani found');
  assert.ok(b.note && b.note.includes('assumed'), 'note tells user assumption');
});

test('unknown food surfaces in unmatched, not silently guessed', () => {
  const r = parseFoodText('i had a pizza for lunch');
  assert.equal(r.items.length, 0);
  assert.ok(r.unmatched.some((w: string) => w.includes('pizza')), 'pizza in unmatched');
});

test('grams conversion is exact: 300g rice = 2 servings', () => {
  const r = parseFoodText('300 g rice');
  const rice = find(r.items, 'rice');
  assert.ok(Math.abs(rice.quantity - 2) < 0.001);
});

test('custom food from pantry is parseable', () => {
  const custom = {
    id: 'x1', name: 'Home Style Chicken Biryani', source: 'user' as const,
    servingLabel: '1 plate (300 g)', servingSizeG: 300, calories: 550, proteinG: 30, carbsG: 60, fatG: 18
  };
  const r = new NaturalLanguageParser([custom]).parse('I ate 1 home style chicken biryani');
  const found = r.items.find(i => i.food.id === 'x1');
  assert.ok(found, 'custom food matched');
  assert.equal(found.quantity, 1);
});

test('fractions: "1/2 cup of rice" → 0.5 servings', () => {
  const r = parseFoodText('1/2 cup of rice');
  const rice = find(r.items, 'rice');
  assert.ok(rice);
  assert.ok(Math.abs(rice.quantity - 0.5) < 0.001);
});
