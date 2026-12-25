import test from 'node:test';
import assert from 'node:assert/strict';
import { scoreHand, standings, outcome, MAX_POINTS } from '../scoring.js';

const cards = (numbers, bonuses = [], double = false) => ({ type: 'cards', numbers, bonuses, double });
const points = (n) => ({ type: 'manual', points: n });
const game = (...rounds) => ({
  target: 200,
  players: [{ id: 'a', name: 'A' }, { id: 'b', name: 'B' }, { id: 'c', name: 'C' }],
  rounds: rounds.map(([a, b, c]) => ({ a: points(a), b: points(b), c: points(c) })),
});

test('somma numeri e bonus', () => {
  assert.equal(scoreHand(cards([12, 5, 0], [4, 10])), 31);
});
test('il x2 raddoppia solo i numeri', () => {
  assert.equal(scoreHand(cards([12, 5], [10], true)), 44);
  assert.equal(scoreHand(cards([], [10], true)), 10);
});
test('Flip 7: sette numeri, zero incluso, danno +15 non raddoppiati', () => {
  assert.equal(scoreHand(cards([0, 1, 2, 3, 4, 5, 6])), 36);
  assert.equal(scoreHand(cards([0, 1, 2, 3, 4, 5, 6], [], true)), 57);
  assert.equal(scoreHand(cards([6, 7, 8, 9, 10, 11, 12], [2, 4, 6, 8, 10], true)), MAX_POINTS);
});
test('chi sballa fa zero', () => assert.equal(scoreHand({ type: 'bust' }), 0));
test('posizioni a pari merito', () => {
  assert.deepEqual(standings(game([10, 30, 30])).map((r) => [r.id, r.rank]), [['b', 1], ['c', 1], ['a', 3]]);
});
test('esito: in corso, vinta dal più alto, spareggio', () => {
  assert.equal(outcome(game()).status, 'playing');
  assert.equal(outcome(game([199, 0, 0])).status, 'playing');
  assert.equal(outcome(game([150, 160, 0], [50, 60, 0])).winner.id, 'b');
  assert.equal(outcome(game([200, 200, 0])).status, 'tie');
  assert.equal(outcome(game([200, 200, 0], [1, 0, 0])).winner.id, 'a');
});
