# Segnapunti Flip 7

Web app per tenere i conti di una partita a Flip 7. Si usa dal telefono, salva la partita nel browser e, dopo la prima visita, funziona anche offline.

- Si toccano le carte di ogni giocatore e i punti si calcolano da soli; in alternativa si scrive il punteggio a mano.
- I round già chiusi si possono correggere.
- La partita finisce quando, a fine round, qualcuno raggiunge il traguardo (200 punti, modificabile). Vince il totale più alto; in caso di parità si gioca un altro round.

## Punteggio

Somma delle carte numero, raddoppiata dal ×2, più le carte bonus, più 15 con sette numeri diversi (Flip 7). Chi sballa fa 0.

## Sviluppo

Sono file statici: nessuna dipendenza e nessuna build.

```sh
npm start   # http://localhost:8000
npm test
```

Si pubblica caricando la cartella su un qualsiasi hosting statico (Vercel, GitHub Pages...). L'uso offline richiede HTTPS.

Il font Bebas Neue è distribuito con licenza OFL (`fonts/LICENSE.txt`).
