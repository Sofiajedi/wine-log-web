import test from 'node:test';
import assert from 'node:assert/strict';
import { categories, content } from '../assets/pairing-guide-2026-12-31.js';

const bottle = (id, grape, style, extra = {}) => ({
  id, name: id, grape, style, region: '', producer: '', foodPairing: '', ...extra,
});

const cases = [
  ['any', bottle('Unknown wine', '', 'Red'), bottle('Tawny', '', 'Dessert')],
  ['meat', bottle('Trapiche', 'Malbec', 'Red'), bottle('Chablis', 'Chardonnay', 'White')],
  ['poultry', bottle('Chablis', 'Chardonnay', 'White'), bottle('Barolo', 'Nebbiolo', 'Red')],
  ['seafood', bottle('Sancerre', 'Sauvignon Blanc', 'White'), bottle('Barolo', 'Nebbiolo', 'Red')],
  ['vegetarian', bottle('Trapiche', 'Malbec', 'Red'), bottle('Tawny', '', 'Dessert')],
  ['cheese', bottle('Pinot', 'Pinot Noir', 'Red'), bottle('Trapiche', 'Malbec', 'Red')],
  ['dessert', bottle('Sweet wine', '', 'Dessert'), bottle('Trapiche', 'Malbec', 'Red')],
];

for (const [filter, matching, unmatched] of cases) {
  test(filter + ': built-in guide and cellar states', () => {
    assert.ok(categories.some(category => category.id === filter));
    const populated = content(filter, [unmatched, matching]);
    assert.equal(populated.suggestions.length, 3);
    for (const item of populated.suggestions) {
      assert.ok(item.wine && item.dish && item.reason);
    }
    assert.ok(populated.cellarMatches.some(match => match.bottle.id === matching.id));
    assert.equal(populated.emptyStateMessage, null);

    const empty = content(filter, []);
    assert.deepEqual(empty.suggestions, populated.suggestions);
    assert.deepEqual(empty.cellarMatches, []);
    assert.match(empty.emptyStateMessage, /Private Wine Log Cellar is empty/);

    if (filter !== 'any') {
      assert.deepEqual(populated.cellarMatches.map(match => match.bottle.id), [matching.id]);
      assert.ok(populated.cellarMatches[0].pairings.every(pairing => pairing.meal === filter));
      const noMatch = content(filter, [unmatched]);
      assert.deepEqual(noMatch.suggestions, populated.suggestions);
      assert.deepEqual(noMatch.cellarMatches, []);
      assert.match(noMatch.emptyStateMessage, /Private Wine Log Cellar match/);
    }
    assert.doesNotMatch(JSON.stringify(populated), /Drink Now/i);
  });
}

test('personal pairings come first and missing fields are handled', () => {
  const custom = bottle('Custom', 'Malbec', 'Red', { foodPairing: '  Sunday dinner  ' });
  for (const { id } of categories) {
    const first = content(id, [custom]).cellarMatches[0].pairings[0];
    assert.equal(first.dish, 'Sunday dinner');
    assert.equal(first.isYours, true);
  }
  assert.equal(content('any', [{ id: 'incomplete' }]).cellarMatches.length, 1);
});
