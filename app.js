import {
  NUMBERS, BONUSES, FLIP7_COUNT, FLIP7_BONUS, MAX_POINTS,
  scoreHand, isFlip7, totalFor, standings, outcome,
} from './scoring.js';

const STORAGE_KEY = 'flip7';
const app = document.querySelector('#app');
const sheet = document.querySelector('#sheet');

// game: { players: [{id, name}], target, rounds: [{[id]: mano}], current: {[id]: mano} }
const state = { names: [], target: 200, game: null, ...load() };
let editing = null; // { playerId, round (null = round in corso), hand }

function load() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY)) ?? {};
  } catch {
    return {};
  }
}
function save() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch { /* memoria non disponibile: si gioca comunque */ }
}

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const WORDS = ['zero', 'uno', 'due', 'tre', 'quattro', 'cinque', 'sei', 'sette', 'otto', 'nove', 'dieci', 'undici', 'dodici'];
const pts = (n) => (n === 1 ? '1 punto' : `${n} punti`);
const emptyHand = () => ({ type: 'cards', numbers: [], bonuses: [], double: false });

// --- Schermate ---------------------------------------------------------

function setupView() {
  const rows = state.names.map((name, i) => `
    <li>
      <span class="seat">${i + 1}</span>
      <span class="name">${esc(name)}</span>
      <button class="icon" data-act="up" data-i="${i}" aria-label="Sposta su ${esc(name)}" ${i ? '' : 'disabled'}>↑</button>
      <button class="icon" data-act="remove" data-i="${i}" aria-label="Togli ${esc(name)}">✕</button>
    </li>`).join('');
  return `
    <header class="top"><h1>Segnapunti <b>Flip 7</b></h1></header>
    <section class="setup">
      <h2>Chi gioca?</h2>
      <p class="hint">Inserisci i nomi in ordine di posto: il primo dà le carte.</p>
      ${rows ? `<ol class="seats">${rows}</ol>` : ''}
      <form id="add" class="add">
        <input name="name" data-key="name" aria-label="Nome del giocatore" placeholder="Nome" maxlength="20" autocomplete="off" enterkeyhint="done">
        <button class="btn">Aggiungi</button>
      </form>
      <p id="add-error" class="error" role="alert"></p>
      <label class="target">Si vince a
        <input id="target" type="number" inputmode="numeric" min="1" max="9999" value="${state.target}"> punti
      </label>
    </section>
    <footer class="bar">
      <button class="btn primary" data-act="start" ${state.names.length < 2 ? 'disabled' : ''}>
        ${state.names.length < 2 ? 'Servono almeno 2 giocatori' : 'Inizia la partita'}
      </button>
    </footer>`;
}

function handChips(hand) {
  if (!hand) return '<span class="muted">Tocca per segnare</span>';
  if (hand.type === 'bust') return '<span class="tag bust">Sballato</span>';
  if (hand.type === 'manual') return '<span class="muted">Punteggio a mano</span>';
  const chips = [
    ...[...hand.numbers].sort((a, b) => a - b).map((n) => `<i class="chip" style="--c:var(--n${n})">${n}</i>`),
    ...(hand.double ? ['<i class="chip mod">×2</i>'] : []),
    ...hand.bonuses.map((n) => `<i class="chip mod">+${n}</i>`),
  ];
  return chips.join('') || '<span class="muted">Nessuna carta</span>';
}

function gameView() {
  const { game } = state;
  const result = outcome(game);
  const won = result.status === 'won';
  const ranks = standings(game);
  const rankOf = Object.fromEntries(ranks.map((r) => [r.id, r.rank]));
  const dealer = game.players[game.rounds.length % game.players.length];
  const missing = game.players.filter((p) => !game.current[p.id]).length;

  const row = (p) => {
    const total = totalFor(game, p.id);
    const hand = game.current[p.id];
    const bar = `<span class="progress" aria-hidden="true"><span style="width:${Math.min(100, (total / game.target) * 100)}%"></span></span>`;
    const rank = `<span class="rank ${game.rounds.length && rankOf[p.id] === 1 ? 'first' : ''}">${game.rounds.length ? `${rankOf[p.id]}º` : '–'}</span>`;
    if (won) {
      return `<li><div class="player">${rank}<span class="who"><span class="name">${esc(p.name)}</span></span><span class="total">${total}</span>${bar}</div></li>`;
    }
    return `
      <li><button class="player ${hand ? 'done' : ''}" data-act="edit" data-id="${p.id}" data-key="p-${p.id}">
        ${rank}
        <span class="who">
          <span class="name">${esc(p.name)}${p.id === dealer.id ? ' <span class="tag">Mazziere</span>' : ''}${isFlip7(hand) ? ' <span class="tag flip">Flip 7!</span>' : ''}</span>
          <span class="chips">${handChips(hand)}</span>
        </span>
        <span class="total">${total}${hand ? `<small>+${scoreHand(hand)}</small>` : ''}</span>
        ${bar}
      </button></li>`;
  };

  const banner = won
    ? `<section class="winner" role="status"><p>Vince</p><h2>${esc(result.winner.name)}</h2><p>con ${pts(result.winner.total)} in ${game.rounds.length} round</p></section>`
    : result.status === 'tie'
      ? `<p class="notice" role="status">Parità a ${result.leaders[0].total} tra ${result.leaders.map((l) => esc(l.name)).join(' e ')}: si gioca un altro round.</p>`
      : '';

  const history = game.rounds.length ? `
    <section class="history">
      <h2>Round giocati</h2>
      <p class="hint">Tocca un punteggio per correggerlo.</p>
      <div class="scroll"><table>
        <thead><tr><th scope="col">Round</th>${game.players.map((p) => `<th scope="col">${esc(p.name)}</th>`).join('')}</tr></thead>
        <tbody>${game.rounds.map((round, i) => `
          <tr><th scope="row">${i + 1}</th>${game.players.map((p) => {
            const h = round[p.id];
            const bust = h?.type === 'bust';
            return `<td><button data-act="edit" data-id="${p.id}" data-round="${i}" data-key="h-${i}-${p.id}"
              class="${bust ? 'bust' : isFlip7(h) ? 'flip' : ''}"
              aria-label="${esc(p.name)}, round ${i + 1}: ${bust ? 'sballato' : pts(scoreHand(h))}. Correggi">${bust ? '✕' : scoreHand(h)}</button></td>`;
          }).join('')}</tr>`).join('')}
        </tbody>
      </table></div>
    </section>` : '';

  return `
    <header class="top">
      <h1>${won ? 'Partita finita' : `Round <b>${game.rounds.length + 1}</b>`}</h1>
      <span class="goal">Traguardo ${game.target}</span>
      ${won ? '' : '<button class="btn quiet" data-act="quit">Esci</button>'}
    </header>
    ${banner}
    <ol class="players">${(won ? ranks : game.players).map(row).join('')}</ol>
    ${history}
    <footer class="bar">${won
      ? '<button class="btn" data-act="quit">Cambia giocatori</button><button class="btn primary" data-act="rematch">Rivincita</button>'
      : `<button class="btn primary" data-act="close-round" data-key="close" ${missing ? 'disabled' : ''}>
          ${missing ? (missing === 1 ? 'Manca 1 giocatore' : `Mancano ${missing} giocatori`) : 'Chiudi il round'}
        </button>`}
    </footer>`;
}

function sheetView() {
  const { hand, round, playerId } = editing;
  const player = state.game.players.find((p) => p.id === playerId);
  const manual = hand.type === 'manual';
  const cards = hand.type === 'cards' ? hand : emptyHand();
  const full = cards.numbers.length === FLIP7_COUNT;
  const slots = Array.from({ length: FLIP7_COUNT }, (_, i) => {
    const n = cards.numbers[i];
    return n === undefined ? '<i class="slot"></i>' : `<i class="slot on" style="--c:var(--n${n})">${n}</i>`;
  }).join('');
  const score = scoreHand(hand);

  return `
    <header>
      <div><h2 id="sheet-title">${esc(player.name)}</h2><span>Round ${(round ?? state.game.rounds.length) + 1}</span></div>
      <button class="icon" data-act="cancel" data-key="cancel" aria-label="Chiudi senza salvare">✕</button>
    </header>
    ${manual ? `
      <label class="manual">Punti del round
        <input id="points" data-key="points" type="number" inputmode="numeric" min="0" max="${MAX_POINTS}" value="${hand.points ?? ''}">
      </label>
      <p id="points-error" class="error" role="alert"></p>` : `
      <div class="slots ${full ? 'full' : ''}" aria-hidden="true">${slots}<span>${full ? `Flip 7! +${FLIP7_BONUS}` : `${cards.numbers.length} su 7`}</span></div>
      <div class="cards" role="group" aria-label="Carte numero">${NUMBERS.map((n) => {
        const on = cards.numbers.includes(n);
        return `<button class="card" style="--c:var(--n${n})" data-act="number" data-n="${n}" data-key="n${n}" aria-pressed="${on}" ${full && !on ? 'disabled' : ''}>${n}<small aria-hidden="true">${WORDS[n]}</small></button>`;
      }).join('')}</div>
      <div class="cards mods" role="group" aria-label="Carte bonus">
        ${BONUSES.map((n) => `<button class="card mod" data-act="bonus" data-n="${n}" data-key="b${n}" aria-pressed="${cards.bonuses.includes(n)}">+${n}</button>`).join('')}
        <button class="card mod" data-act="double" data-key="x2" aria-pressed="${cards.double}">×2</button>
      </div>`}
    <button class="link" data-act="mode" data-key="mode">${manual ? 'Scegli le carte' : 'Scrivi il punteggio a mano'}</button>
    <div class="actions">
      <button class="btn danger" data-act="bust" data-key="bust">Sballato</button>
      <button class="btn primary" data-act="save" data-key="save">${manual ? 'Salva' : `Salva ${pts(score)}`}</button>
    </div>`;
}

// Ridisegna mantenendo il focus sull'elemento con la stessa data-key.
function paint(root, html) {
  const key = root.contains(document.activeElement) && document.activeElement.dataset.key;
  root.innerHTML = html;
  if (key) root.querySelector(`[data-key="${key}"]`)?.focus({ preventScroll: true });
}
const render = () => paint(app, state.game ? gameView() : setupView());
const renderSheet = () => paint(sheet, sheetView());
function commit() {
  save();
  render();
}

// --- Azioni ------------------------------------------------------------

function newGame(players) {
  state.game = { players, target: state.target, rounds: [], current: {} };
  commit();
  scrollTo(0, 0);
}

function openSheet(playerId, round = null) {
  const source = round === null ? state.game.current : state.game.rounds[round];
  const saved = source[playerId];
  editing = {
    playerId,
    round,
    hand: saved && saved.type !== 'bust' ? structuredClone(saved) : emptyHand(),
  };
  renderSheet();
  if (!sheet.open) sheet.showModal();
  sheet.scrollTop = 0;
}

function storeHand(hand) {
  const { game } = state;
  const { playerId, round } = editing;
  (round === null ? game.current : game.rounds[round])[playerId] = hand;
  commit();
  // Nel round in corso si passa al prossimo giocatore ancora da segnare.
  const seat = game.players.findIndex((p) => p.id === playerId);
  const next = round === null
    && [...game.players.slice(seat + 1), ...game.players.slice(0, seat)].find((p) => !game.current[p.id]);
  if (next) openSheet(next.id);
  else sheet.close();
}

const toggle = (list, n) => (list.includes(n) ? list.filter((x) => x !== n) : [...list, n]);

const actions = {
  up: ({ i }) => {
    const n = Number(i);
    [state.names[n - 1], state.names[n]] = [state.names[n], state.names[n - 1]];
    commit();
  },
  remove: ({ i }) => {
    state.names.splice(Number(i), 1);
    commit();
  },
  start: () => newGame(state.names.map((name, i) => ({ id: `p${i}`, name }))),
  rematch: () => newGame(state.game.players),
  quit: () => {
    const { game } = state;
    const started = game.rounds.length || Object.keys(game.current).length;
    if (outcome(game).status !== 'won' && started && !confirm('Uscire dalla partita? I punteggi andranno persi.')) return;
    state.game = null;
    commit();
  },
  'close-round': () => {
    const { game } = state;
    game.rounds.push(game.current);
    game.current = {};
    commit();
    scrollTo(0, 0);
  },
  edit: ({ id, round }) => openSheet(id, round === undefined ? null : Number(round)),
  cancel: () => sheet.close(),
  number: ({ n }) => {
    editing.hand.numbers = toggle(editing.hand.numbers, Number(n));
    renderSheet();
  },
  bonus: ({ n }) => {
    editing.hand.bonuses = toggle(editing.hand.bonuses, Number(n)).sort((a, b) => a - b);
    renderSheet();
  },
  double: () => {
    editing.hand.double = !editing.hand.double;
    renderSheet();
  },
  mode: () => {
    editing.hand = editing.hand.type === 'manual' ? emptyHand() : { type: 'manual', points: null };
    renderSheet();
    sheet.querySelector('#points')?.focus();
  },
  bust: () => storeHand({ type: 'bust' }),
  save: () => {
    const input = sheet.querySelector('#points');
    if (!input) return storeHand(editing.hand);
    const points = input.valueAsNumber;
    if (!Number.isInteger(points) || points < 0 || points > MAX_POINTS) {
      sheet.querySelector('#points-error').textContent = `Scrivi un numero intero da 0 a ${MAX_POINTS}.`;
      input.focus();
      return;
    }
    storeHand({ type: 'manual', points });
  },
};

document.addEventListener('click', (e) => {
  if (e.target === sheet) return sheet.close(); // tocco sullo sfondo
  const el = e.target.closest('[data-act]');
  if (el) actions[el.dataset.act](el.dataset);
});

app.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = e.target.elements.name.value.trim();
  if (!name) return;
  if (state.names.some((n) => n.toLowerCase() === name.toLowerCase())) {
    app.querySelector('#add-error').textContent = `${name} c'è già: usa un nome diverso.`;
    return;
  }
  state.names.push(name);
  commit();
  app.querySelector('[name=name]').focus();
});

app.addEventListener('change', (e) => {
  if (e.target.id !== 'target') return;
  const n = e.target.valueAsNumber;
  if (Number.isInteger(n) && n >= 1 && n <= 9999) state.target = n;
  e.target.value = state.target;
  save();
});

sheet.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' && e.target.id === 'points') actions.save();
});
sheet.addEventListener('close', () => { editing = null; });

render();
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
