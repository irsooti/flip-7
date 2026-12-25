// Regole di punteggio di Flip 7. Nessuna dipendenza dal DOM.
//
// Una "mano" è uno di questi oggetti:
//   { type: 'cards', numbers: [0..12], bonuses: [2,4,6,8,10], double: bool }
//   { type: 'bust' }
//   { type: 'manual', points: n }

export const NUMBERS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const BONUSES = [2, 4, 6, 8, 10];
export const FLIP7_COUNT = 7;
export const FLIP7_BONUS = 15;
export const MAX_POINTS = 171; // (12+11+10+9+8+7+6) x2 + 30 + 15

const sum = (list) => list.reduce((a, b) => a + b, 0);

export const isFlip7 = (hand) =>
  hand?.type === 'cards' && hand.numbers.length === FLIP7_COUNT;

export function scoreHand(hand) {
  if (!hand || hand.type === 'bust') return 0;
  if (hand.type === 'manual') return hand.points;
  // Il x2 raddoppia solo le carte numero, non i bonus né i 15 del Flip 7.
  return (
    sum(hand.numbers) * (hand.double ? 2 : 1) +
    sum(hand.bonuses) +
    (isFlip7(hand) ? FLIP7_BONUS : 0)
  );
}

export const totalFor = (game, id) =>
  sum(game.rounds.map((round) => scoreHand(round[id])));

// Classifica con posizioni a pari merito (1, 1, 3...).
export function standings(game) {
  const rows = game.players.map((p) => ({ ...p, total: totalFor(game, p.id) }));
  return rows
    .map((r) => ({ ...r, rank: 1 + rows.filter((o) => o.total > r.total).length }))
    .sort((a, b) => a.rank - b.rank);
}

// La partita finisce a round concluso, se qualcuno ha raggiunto il traguardo.
// In caso di parità in testa si gioca un altro round.
export function outcome(game) {
  const leaders = standings(game).filter((r) => r.rank === 1);
  if (leaders[0].total < game.target) return { status: 'playing' };
  return leaders.length > 1
    ? { status: 'tie', leaders }
    : { status: 'won', winner: leaders[0] };
}
