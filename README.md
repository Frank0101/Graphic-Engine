# Graphic Engine 6.4

Nel 2003, quando ero alle superiori, ho scritto un motore 3D in QBasic. Nel 2026 ho ripreso in mano `Engine61.bas` e l’ho portato in JavaScript per farlo girare nel browser.

- **GitHub Pages:** https://frank0101.github.io/Graphic-Engine/
- **Local:** http://localhost:8000 (dopo aver eseguito `python3 -m http.server 8000 --directory docs` dalla radice del repository)

## Perché farlo a mano?

Una delle cose che mi divertono di più è che per costruire una città mi basta un file di testo. In [NERAVIA.TXT](docs/models/NERAVIA.TXT) ci sono 26.343 vertici e 25.951 triangoli. Per ogni triangolo specifico tre indici, un colore RGB e come trattare la faccia posteriore.

Il resto voglio continuare a farlo a mano, come nel 2003. A ogni fotogramma calcolo dove proiettare i vertici sullo schermo, quali facce mostrare e in che ordine disegnarle. Ho conservato anche molti nomi e commenti del BASIC originale. Se apri [engine.js](docs/src/engine.js), trovi ancora `Traslazione`, `CheckRange`, `Conversione` e `PoliCull`.

La modifica più importante riguarda l’ordine di disegno. In QBasic usavo un insertion sort per ordinare i triangoli in base alla profondità media. Il problema è che, quando passi accanto a una parete molto lunga, il suo centro può essere più lontano di un oggetto che dovrebbe restare nascosto dietro la parete.

Oggi costruisco un [albero BSP](docs/src/bsp.js) quando carico la città. A ogni fotogramma lo percorro in base alla posizione della telecamera, disegnando dal fondo verso di me. Il principio è ancora quello dell’algoritmo del pittore. I triangoli più vicini coprono quelli che ho già disegnato, senza bisogno di uno Z-buffer.

## Quanto lavoro lascio alla GPU?

Nel 2003 affidavo il riempimento dei triangoli a una libreria chiamata `Future.Bi`. Quando ho recuperato i sorgenti, la libreria mancava. Ho ricreato in [future.js](docs/src/future.js) le funzioni di disegno che mi servivano.

È qui che uso WebGL. Alla GPU passo triangoli 2D già proiettati e ordinati, tutti alla stessa profondità. Ho disabilitato il depth test e il culling hardware. Se WebGL non è disponibile, riempio i triangoli via software, riga per riga, su Canvas.

## Neravia · La città dell’eclissi

| Tasti | Azione |
| --- | --- |
| WASD | Muoviti |
| Frecce | Guardati intorno |
| Shift | Corri |
| Esc | Metti in pausa o riprendi |

Per esplorare liberamente la scena ho lasciato la [telecamera](docs/src/main.js) senza collisioni.

## Comandi

Eseguo questi comandi dalla radice del repository.

```bash
python3 -m http.server 8000 --directory docs  # Avvia il server locale
node --test                                   # Esegue i test con Node.js 22 o successivo
```

A ogni push su `master`, [GitHub Actions](.github/workflows/deploy.yml) verifica l’arrotondamento QBasic, la costruzione del BSP e il clipping geometrico. Se i test passano, pubblica `docs/` su GitHub Pages.
