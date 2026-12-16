# Graphic Engine 6.4

Porting ed evoluzione di un motore 3D che ho scritto in QBasic nel 2003.
Ho cercato di mantenere la filosofia originale del rendering manuale per mostrare, in una demo tecnica, cosa si può fare riducendo al minimo l’uso dell’accelerazione hardware.

- **GitHub Pages:** https://frank0101.github.io/Graphic-Engine
- **Local:** http://localhost:8000 (dopo `npm run dev`)

## Specifiche tecniche

| Caratteristica      | Graphic Engine 6.1 · 2003                                                | Graphic Engine 6.4 · 2026                                                        |
| ------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------- |
| Ambiente            | QBasic su DOS                                                            | JavaScript nel browser                                                           |
| Risoluzione         | Selezionabile da 320 × 200 a 1280 × 1024                                 | 1024 × 768                                                                       |
| Modelli             | File TXT con vertici, triangoli, colori RGB e flag di culling            | Stesso formato                                                                   |
| Navigazione         | Rotazione e traslazione del modello                                      | Telecamera in prima persona                                                      |
| Proiezione          | Prospettica calcolata sulla CPU                                          | Stessa formula, con coordinate 2D decimali (`SINGLE` invece di `INTEGER`)        |
| Back-face culling   | `PoliCull` sui vertici proiettati                                        | `PoliCull` e controllo dell’orientamento dei frammenti ritagliati                |
| Ordine di disegno   | Algoritmo del pittore con insertion sort per profondità media            | Algoritmo del pittore con albero BSP precalcolato; i rami fuori vista si saltano |
| Profondità visibile | Da 10 a 160 unità dalla telecamera                                       | Da 1 a 640 unità dalla telecamera                                                |
| Clipping            | Scarto dell’intero triangolo se un vertice supera i limiti di profondità | Ritaglio geometrico sui piani vicino e lontano                                   |
| Rendering           | Vertici, wireframe, colori piatti, illuminazione dinamica e sfumature    | Colori piatti, illuminazione per faccia e sfumature per vertice                  |
| Rasterizzazione     | Libreria `Future.Bi`                                                     | WebGL per il riempimento dei triangoli 2D, con alternativa software su Canvas    |
| Z-buffer            | Assente                                                                  | Assente                                                                          |

## Mondi

Il selettore in alto apre il mondo scelto alla sua posizione iniziale senza ricaricare la pagina. Durante il caricamento resta visibile la scena precedente. Il cambio conserva modalità grafica, luce e rasterizzatore. Ogni mondo ha un link diretto, ad esempio [Neravia](https://frank0101.github.io/Graphic-Engine/?world=neravia).

Per aggiungere un mondo, salva il TXT in [docs/models](docs/models/) e aggiungi una voce al [catalogo](docs/src/worlds.js) con un identificatore univoco, nome, sottotitolo, file e posizione iniziale. Gli angoli `yaw` e `pitch` sono in radianti. La prima voce è il mondo predefinito.

Ogni mondo è prodotto da un generatore in [tools/worlds](tools/worlds/): per rigenerarlo esegui `node tools/worlds/<mondo>.js`. I generatori di Vespro, Neravia e Nuraxi sono stati ricostruiti dai modelli, perché gli script originali erano andati perduti. Vespro e Neravia coincidono triangolo per triangolo con i modelli di partenza (`node tools/compare.js`). Il generatore di Nuraxi riproduceva all'inizio il modello di partenza triangolo per triangolo; da lì il nuraghe è stato rifatto a secco, con pietre irregolari e una tholos nel mastio.

### Aryan · Ricostruzione ispirata a Persepoli

[Persepoli all’ora blu](https://frank0101.github.io/Graphic-Engine/?world=aryan) · [ARYAN.TXT](docs/models/ARYAN.TXT) · 59.121 vertici e 84.078 triangoli. Il BSP conta 148.436 frammenti.

La scena rappresenta il settore nord-ovest della terrazza achemenide intorno al 430 a.C. La doppia scalinata, la Porta di Tutte le Nazioni e l’Apadana si basano sulla [pianta archeologica](https://assets.cambridge.org/97810093/61293/excerpt/9781009361293_excerpt.pdf#page=5) e sulle [descrizioni dei monumenti](https://www.iranicaonline.org/articles/persepolis/). Le misure principali e la disposizione delle colonne seguono le fonti. Le sculture sono semplificate e la distribuzione dei colori, la luce e il belvedere sono interpretazioni sceniche.

La visita inizia sul pianerottolo superiore. Attraversa la Porta e gira a destra per l’Apadana, oppure segui il bordo occidentale verso il belvedere. La doppia scalinata si vede dall’alto e la pianura è resa con sagome colorate. Per rigenerare il mondo esegui `node tools/worlds/aryan.js`.

### Brumalia

[Il mercatino degli gnomi](https://frank0101.github.io/Graphic-Engine/?world=brumalia) · [BRUMALIA.TXT](docs/models/BRUMALIA.TXT) · 41.610 vertici e 65.527 triangoli. Il BSP conta 242.538 frammenti.

Un mercatino di Natale al crepuscolo, tra colline innevate, boschi di abeti e montagne lontane. Oltre la porta con la ghirlanda, un viale di casette di legno con le botteghe illuminate e le luci sotto la gronda porta alla piazza, con la pista di pattinaggio e il grande albero addobbato, da cui partono i fili di luci verso i lampioni. Gli gnomi accolgono i visitatori alla porta, passeggiano tra le casette, pattinano sul ghiaccio e fanno la guardia ai regali sotto l’albero. Per rigenerare il mondo esegui `node tools/worlds/brumalia.js`.

### Albaris

[La città delle guglie dorate](https://frank0101.github.io/Graphic-Engine/?world=albaris) · [ALBARIS.TXT](docs/models/ALBARIS.TXT) · 413.387 vertici e 496.285 triangoli. Il BSP conta 1.083.249 frammenti.

Una città originale su terrazze. Dalla terrazza d’arrivo un viadotto porta alla cattedrale tra due quartieri a quote diverse; la cattedrale, con la sua foresta di guglie e il tiburio, si ispira al Duomo di Milano. Oltre la porta posteriore un secondo viadotto sale all’altopiano del palazzo, con la rotonda, il cortile porticato e i giardini. Intorno scendono altre terrazze di case e campanili, una cinta di torri, la città alta e la città bassa, con statue sui parapetti e nelle piazze. Per rigenerare il mondo esegui `node tools/worlds/albaris.js`.

### Ninfea

[Lo stagno delle lucciole](https://frank0101.github.io/Graphic-Engine/?world=ninfea) · [NINFEA.TXT](docs/models/NINFEA.TXT) · 25.771 vertici e 37.146 triangoli.

Una radura al chiaro di luna, con ninfee in fiore, rane e lucciole tra le liane. Segui le rive dello stagno per scoprire le felci, i funghi e le rane sulle pietre. Il chiarore lunare e i riflessi sull’acqua sono modellati con triangoli colorati. Per rigenerare il mondo esegui `node tools/worlds/ninfea.js`.

### Umbra

[Nebulose e anelli attorno al buco nero](https://frank0101.github.io/Graphic-Engine/?world=umbra) · [UMBRA.TXT](docs/models/UMBRA.TXT) · 20.177 vertici e 27.171 triangoli. Per rigenerarlo esegui `node tools/worlds/umbra.js`.

Un buco nero con un disco di accrescimento ambrato e sei pianeti e lune, tra cui un gigante ad anelli, in un cielo di stelle e nebulose. Il disco si curva sopra l’ombra e una fascia più sottile ricompare sotto, come approssimazione geometrica della lente gravitazionale. Gira la visuale per vedere i pianeti alle tue spalle.

### Auréval · Ispirata a Notre-Dame de Paris

[La cattedrale del sole](https://frank0101.github.io/Graphic-Engine/?world=aureval) · [AUREVAL.TXT](docs/models/AUREVAL.TXT) · 59.806 vertici e 58.783 triangoli.

Dalla posizione iniziale tieni premuto **W** per attraversare il portale centrale e seguire la navata fino all’altare. Anche i portali laterali sono aperti. Le proporzioni della [facciata occidentale](https://www.notredamedeparis.fr/comprendre/architecture/la-facade-occidentale/) seguono le misure di 41 × 69 metri. Gli interni e le case lungo la Senna sono interpretazioni di fantasia. La luce dorata diurna è resa attraverso i colori dei triangoli.

Il formato TXT è invariato. Il caricatore JavaScript accetta conteggi e indici oltre il limite di 32.767 del tipo INTEGER di QBasic.

### Nuraxi

[Il nuraghe delle ceneri](https://frank0101.github.io/Graphic-Engine/?world=nuraxi) · [NURAXI.TXT](docs/models/NURAXI.TXT) · 36.224 vertici e 58.905 triangoli.

Un villaggio fantastico ispirato a Su Nuraxi di Barumini. Tra capanne circolari e ruderi in pietra, una strada illuminata dai bracieri conduce al mastio attraverso il bastione a quattro torri. Le torri, slanciate e a profilo curvo come le tholos che racchiudono, e i muri sono a secco, con massi irregolari grandi alla base e più piccoli salendo. Oltre il cancello si apre il cortile del bastione; da lì una porta architravata, con il finestrino di scarico, entra nel mastio, dove la camera è chiusa da una tholos.

### Vespro

[Il borgo dell’albero luminoso](https://frank0101.github.io/Graphic-Engine/?world=vespro) · [VESPRO.TXT](docs/models/VESPRO.TXT) · 13.145 vertici e 11.724 triangoli, di cui 702 a due facce.

### Neravia

[NERAVIA.TXT](docs/models/NERAVIA.TXT) contiene **25.179 vertici e 24.505 triangoli**. La suddivisione BSP genera 43.110 triangoli prima del culling e del clipping.

**WASD** per muoversi, **frecce** per guardarsi intorno, **Shift** per correre ed **Esc** per mettere in pausa o riprendere.

**V** alterna WebGL (predefinito) e il rasterizzatore software su Canvas. Funziona anche in pausa, così puoi confrontare lo stesso fotogramma. La legenda mostra il rasterizzatore attivo. Se WebGL non è disponibile, la demo continua su Canvas.

Su smartphone i comandi touch compaiono sotto la scena. Tieni premute le frecce a sinistra per muoverti e quelle a destra per guardarti intorno. Puoi usare entrambi i pollici insieme. **Corri** attiva o disattiva la corsa. Con **Luce** o **Sfumature**, **Ruota luce** assegna le frecce di destra alla luce. Toccalo di nuovo per tornare alla visuale.

### Illuminazione

| Tasto    | Funzione                                                                            |
| -------- | ----------------------------------------------------------------------------------- |
| **Z**    | `VSolid` · colori piatti con palette a 8 bit, attivi all’avvio                      |
| **X**    | `VLight` · illuminazione per faccia                                                 |
| **C**    | `VShade` · illuminazione con sfumature basate sulla distanza dei vertici dalla luce |
| **IJKL** | Ruota la luce in verticale (I/K) e in orizzontale (J/L)                             |
| **U/O**  | Riduce o aumenta `LPow` di 5, da 0 a 200 (valore iniziale 50)                       |

In entrambe le modalità di illuminazione (**X** e **C**), la luce è ancorata al mondo e puoi regolarne direzione e intensità.

Le [routine di illuminazione](docs/src/light.js) calcolano i colori sulla CPU. Come nel BASIC, `LPow` regola quanto si scuriscono le superfici in base al loro orientamento. In `VShade` la distanza dalla luce influisce sul colore anche con `LPow` a zero. La rasterizzazione interpola i tre colori del triangolo in 2D.

Il motore calcola le normali al caricamento. Riutilizza i colori per faccia finché direzione e intensità restano invariate. Per `VShade` memorizza anche le distanze dei vertici dalla luce e le aggiorna quando la luce ruota. I nuovi vertici generati dal clipping ricevono la loro posizione nel mondo per interpolazione lungo lo spigolo.

## Comandi

```bash
npm run dev  # Avvia il server locale con Python 3
npm test     # Esegue i test con Node.js 22 o successivo
```

A ogni push su `master`, [GitHub Actions](.github/workflows/deploy.yml) esegue i test e, se passano, pubblica `docs/` su GitHub Pages.
