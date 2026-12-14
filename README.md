# Graphic Engine 6.4

Porting ed evoluzione di un motore 3D che ho scritto in QBasic nel 2003.
Ho cercato di mantenere la filosofia originale del rendering manuale per mostrare, in una demo tecnica, cosa si può fare riducendo al minimo l’uso dell’accelerazione hardware.

- **GitHub Pages:** https://frank0101.github.io/Graphic-Engine/
- **Local:** http://localhost:8000 (dopo `npm run dev`)

## Specifiche tecniche

| Caratteristica      | Graphic Engine 6.1 · 2003                                                | Graphic Engine 6.4 · 2026                                                     |
| ------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------- |
| Ambiente            | QBasic su DOS                                                            | JavaScript nel browser                                                        |
| Risoluzione         | Selezionabile da 320 × 200 a 1280 × 1024                                 | 1024 × 768                                                                    |
| Modelli             | File TXT con vertici, triangoli, colori RGB e flag di culling            | Stesso formato                                                                |
| Navigazione         | Rotazione e traslazione del modello                                      | Telecamera in prima persona                                                   |
| Proiezione          | Prospettica calcolata sulla CPU                                          | Stessa formula, con coordinate 2D oltre i limiti degli interi a 16 bit        |
| Back-face culling   | `PoliCull` sui vertici proiettati                                        | `PoliCull` e controllo dell’orientamento dei frammenti ritagliati             |
| Ordine di disegno   | Algoritmo del pittore con insertion sort per profondità media            | Algoritmo del pittore con albero BSP precalcolato                             |
| Profondità visibile | Da 10 a 160 unità dalla telecamera                                       | Da 1 a 320 unità dalla telecamera                                             |
| Clipping            | Scarto dell’intero triangolo se un vertice supera i limiti di profondità | Ritaglio geometrico sui piani vicino e lontano                                |
| Rendering           | Vertici, wireframe, colori piatti, illuminazione dinamica e sfumature    | Colori piatti con palette a 8 bit                                             |
| Rasterizzazione     | Libreria `Future.Bi`                                                     | WebGL per il riempimento dei triangoli 2D, con alternativa software su Canvas |
| Z-buffer            | Assente                                                                  | Assente                                                                       |

## Demo · Neravia

[NERAVIA.TXT](docs/models/NERAVIA.TXT) contiene **26.343 vertici e 25.951 triangoli**. La suddivisione BSP genera 45.486 triangoli prima del culling e del clipping.

**WASD** per muoversi, **frecce** per guardarsi intorno, **Shift** per correre ed **Esc** per mettere in pausa o riprendere.

## Comandi

```bash
npm run dev  # Avvia il server locale con Python 3
npm test     # Esegue i test con Node.js 22 o successivo
```

A ogni push su `master`, [GitHub Actions](.github/workflows/deploy.yml) esegue i test e, se passano, pubblica `docs/` su GitHub Pages.
