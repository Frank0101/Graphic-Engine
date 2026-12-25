# Graphic Engine 6.4

Porting ed evoluzione di un motore 3D che ho scritto in QBasic nel 2003.
Ho cercato di mantenere la filosofia originale del rendering manuale per mostrare, in una demo tecnica, cosa si può fare riducendo al minimo l’uso dell’accelerazione hardware.

- **GitHub Pages:** https://frank0101.github.io/Graphic-Engine
- **Local:** http://localhost:8000 (dopo `npm run dev`)

## Specifiche tecniche

| Caratteristica      | Graphic Engine 6.1 · 2003                                                | Graphic Engine 6.4 · 2026                                                           |
| ------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------- |
| Ambiente            | QBasic su DOS                                                            | JavaScript nel browser                                                              |
| Risoluzione         | Selezionabile da 320 × 200 a 1280 × 1024                                 | 1024 × 768                                                                          |
| Modelli             | File TXT con vertici, triangoli, colori RGB e flag di culling            | Stesso formato, con un valore in più nel flag per le facce che la luce non cambia   |
| Navigazione         | Rotazione e traslazione del modello                                      | Telecamera in prima persona                                                         |
| Proiezione          | Prospettica calcolata sulla CPU                                          | Stessa formula, con numeri in `double` e coordinate 2D decimali                     |
| Back-face culling   | `PoliCull` sui vertici proiettati                                        | `PoliCull` e controllo dell’orientamento dei frammenti ritagliati                   |
| Ordine di disegno   | Algoritmo del pittore con insertion sort per profondità media            | Algoritmo del pittore con albero BSP precalcolato; i rami fuori vista si saltano    |
| Profondità visibile | Da 10 a 160 unità dalla telecamera                                       | Da 0,1 a 640 unità dalla telecamera                                                 |
| Clipping            | Scarto dell’intero triangolo se un vertice supera i limiti di profondità | Ritaglio geometrico sui piani vicino e lontano                                      |
| Rendering           | Vertici, wireframe, colori piatti, illuminazione dinamica e sfumature    | Vertici, wireframe, colori piatti, illuminazione per faccia e sfumature per vertice |
| Rasterizzazione     | Libreria `Future.Bi`                                                     | WebGL per triangoli, linee e punti 2D, con alternativa software su Canvas           |
| Z-buffer            | Assente                                                                  | Assente                                                                             |

Il caricatore dei modelli accetta conteggi e indici oltre 32.767, il limite del tipo `INTEGER` di QBasic.

## Mondi

Il selettore in alto apre il mondo scelto alla sua posizione iniziale senza ricaricare la pagina. Durante il caricamento resta visibile la scena precedente. Il cambio conserva modalità grafica, luce e rasterizzatore. Ogni mondo ha un link diretto, ad esempio [Neravia](https://frank0101.github.io/Graphic-Engine/?world=neravia).

Per aggiungere un mondo, crea prima una voce nel [catalogo](docs/app/worlds.js) con un identificatore univoco, nome, sottotitolo, file e posizione iniziale. Gli angoli `yaw` e `pitch` sono in radianti. La prima voce è il mondo predefinito. Il generatore usa `createWorld(id)` e verifica che le superfici di `boundary()` racchiudano la posizione iniziale prima di scrivere il TXT in [docs/worlds](docs/worlds/).

Ogni mondo è prodotto da un generatore in [tools/worlds](tools/worlds/): per rigenerarlo esegui `node tools/worlds/<mondo>.js`. I generatori di Vespro, Neravia e Nuraxi sono stati ricostruiti dai modelli, perché gli script originali erano andati perduti. Vespro e Neravia inizialmente coincidevano triangolo per triangolo con i modelli di partenza. In seguito abbiamo raccordato il terreno al cielo e aggiunto le sponde ai canali di Neravia. Il generatore di Nuraxi riproduceva all'inizio il modello di partenza triangolo per triangolo; da lì il nuraghe è stato rifatto a secco, con pietre irregolari e una tholos nel mastio.

### Flavia · Ispirata al Colosseo

[L’anfiteatro dell’alba](https://frank0101.github.io/Graphic-Engine/?world=flavia) · [FLAVIA.TXT](docs/worlds/FLAVIA.TXT) · 109.644 vertici e 153.428 triangoli. Il BSP conta 538.396 frammenti.

Un anfiteatro in rovina all’alba, con il sole che sorge dietro la cavea e i rondoni in volo. Dalla posizione iniziale tieni premuto **W** per seguire la strada di basalto, attraversare la porta occidentale e uscire sul piano di legno dell’arena. Da lì una passerella attraversa i sotterranei scoperti fino alla porta opposta. Le misure seguono il monumento: un’ellisse di 188 × 156 metri, ottanta arcate e quattro ordini alti 48,5 metri. L’anello esterno resta in piedi solo a nord, tra i due speroni di mattoni dei restauri; altrove la facciata è il secondo anello. I corridoi voltati, i muri radiali e le arcate si possono percorrere al piano terra. Accanto sorgono un arco trionfale e, alle spalle della partenza, le colonne di un tempio. Tre gatti si aggirano tra le rovine. Il crollo della cavea e la città all’orizzonte sono interpretazioni di fantasia. Per rigenerare il mondo esegui `node tools/worlds/flavia.js`.

### Aryan · Ricostruzione ispirata a Persepoli

[Persepoli all’ora blu](https://frank0101.github.io/Graphic-Engine/?world=aryan) · [ARYAN.TXT](docs/worlds/ARYAN.TXT) · 118.019 vertici e 195.098 triangoli. Il BSP conta 308.700 frammenti.

La visita inizia di fronte alla sala d’udienza, con i due lamassu che incorniciano il portico. A sinistra, sopra la doppia scalinata, si trova la Porta con i guardiani scolpiti. Un passaggio laterale in piano collega i due edifici. Un terzo lamassu affianca il cammino verso i giardini.

La pianta è una composizione scenografica ispirata a [Persepoli achemenide](https://www.iranicaonline.org/articles/persepolis/). I pannelli con la figura alata riprendono l’[iconografia achemenide](https://www.iranicaonline.org/articles/achaemenid-visual-reps/), e il villaggio e i campi sullo sfondo si ispirano alle [ricerche sulla pianura](https://archeologie.culture.gouv.fr/en/persepolis). Per rigenerare il mondo esegui `node tools/worlds/aryan.js`.

### Brumalia

[Il mercatino degli gnomi](https://frank0101.github.io/Graphic-Engine/?world=brumalia) · [BRUMALIA.TXT](docs/worlds/BRUMALIA.TXT) · 40.235 vertici e 62.853 triangoli. Il BSP conta 229.645 frammenti.

Un mercatino di Natale al crepuscolo, tra colline innevate, boschi di abeti e montagne lontane. Oltre la porta con la ghirlanda, un viale di casette di legno con le botteghe illuminate e le luci sotto la gronda porta alla piazza, con la pista di pattinaggio e il grande albero addobbato, da cui partono i fili di luci verso i lampioni. Gli gnomi accolgono i visitatori alla porta, passeggiano tra le casette, pattinano sul ghiaccio e fanno la guardia ai regali sotto l’albero. Per rigenerare il mondo esegui `node tools/worlds/brumalia.js`.

### Albaris

[La città della luna d’argento](https://frank0101.github.io/Graphic-Engine/?world=albaris) · [ALBARIS.TXT](docs/worlds/ALBARIS.TXT) · 254.683 vertici e 246.808 triangoli. Il BSP conta 485.487 frammenti.

Una città murata di pietra grigio-azzurra attorno a un lago ghiacciato, in una notte d’inverno sotto una luna circondata da un alone azzurro. Un arco ogivale introduce alla piazza della loggia. Sulle rive si distinguono una torre con orologio astronomico e un osservatorio dalla cupola a costoloni. Dalla piazza lastricata, con la colonna votiva, le panchine e il pozzo, un lungo ponte a nove archi acuti attraversa il ghiaccio fino alla basilica, tra due file di cavalieri di pietra sui parapetti. La basilica sorge sulla sua terrazza con la scalinata: due torri con celle campanarie traforate e guglie con i rampanti di pietra, una facciata con portali a ghiere, rosone e gallerie di statue nelle nicchie, due ordini di archi rampanti con pinnacoli e doccioni, una torre sopra la navata e un’abside con le cappelle radiali. A sinistra, su uno scoglio raggiunto da un secondo ponte, sorge un oratorio ottagonale. Attorno al lago le file di case alte e strette, con timpani ripidi o acuti, abbaini, bovindi, balconi e lanterne alle porte, si alternano a case torri con guglie sottili, palazzi con portici, merli e torrette, e piccole cappelle; le finestre accese e le lanterne sono le sole luci calde. La porta a sud ha due torri merlate, una volta a costoloni e una saracinesca; oltre le mura, colline innevate, boschi di abeti e montagne. Per rigenerare il mondo esegui `node tools/worlds/albaris.js`.

### Ninfea

[Lo stagno delle lucciole](https://frank0101.github.io/Graphic-Engine/?world=ninfea) · [NINFEA.TXT](docs/worlds/NINFEA.TXT) · 24.070 vertici e 31.794 triangoli.

Una radura al chiaro di luna, con ninfee in fiore, rane e lucciole tra le liane. Segui le rive dello stagno per scoprire le felci, i funghi e le rane sulle pietre. Il chiarore lunare e i riflessi sull’acqua sono modellati con triangoli colorati. Per rigenerare il mondo esegui `node tools/worlds/ninfea.js`.

### Umbra

[L’orizzonte degli eventi](https://frank0101.github.io/Graphic-Engine/?world=umbra) · [UMBRA.TXT](docs/worlds/UMBRA.TXT) · 20.158 vertici e 27.171 triangoli. Per rigenerarlo esegui `node tools/worlds/umbra.js`.

Un buco nero con un disco di accrescimento ambrato e sei pianeti e lune, tra cui un gigante ad anelli, in un cielo di stelle e nebulose. Il disco si curva sopra l’ombra e una fascia più sottile ricompare sotto, come approssimazione geometrica della lente gravitazionale. Gira la visuale per vedere i pianeti alle tue spalle.

### Auréval · Ispirata a Notre-Dame de Paris

[La cattedrale del sole](https://frank0101.github.io/Graphic-Engine/?world=aureval) · [AUREVAL.TXT](docs/worlds/AUREVAL.TXT) · 59.341 vertici e 58.802 triangoli.

Dalla posizione iniziale tieni premuto **W** per attraversare il portale centrale e seguire la navata fino all’altare. Anche i portali laterali sono aperti. Le proporzioni della [facciata occidentale](https://www.notredamedeparis.fr/comprendre/architecture/la-facade-occidentale/) seguono le misure di 41 × 69 metri. Gli interni e le case lungo la Senna sono interpretazioni di fantasia. La luce dorata diurna è resa attraverso i colori dei triangoli.

### Nuraxi

[Il nuraghe delle ceneri](https://frank0101.github.io/Graphic-Engine/?world=nuraxi) · [NURAXI.TXT](docs/worlds/NURAXI.TXT) · 41.972 vertici e 69.712 triangoli.

Un villaggio fantastico ispirato a Su Nuraxi di Barumini. Tra capanne circolari e ruderi in pietra, una strada illuminata dai bracieri conduce al mastio attraverso il bastione a quattro torri. Le torri, slanciate e a profilo curvo come le tholos che racchiudono, e i muri sono a secco, con massi irregolari grandi alla base e più piccoli salendo. Oltre il cancello si apre il cortile del bastione; da lì una porta architravata, con il finestrino di scarico, entra nel mastio, dove la camera è chiusa da una tholos.

### Vespro

[Il borgo dell’albero luminoso](https://frank0101.github.io/Graphic-Engine/?world=vespro) · [VESPRO.TXT](docs/worlds/VESPRO.TXT) · 12.353 vertici e 11.250 triangoli, di cui 613 a due facce.

### Neravia

[NERAVIA.TXT](docs/worlds/NERAVIA.TXT) contiene **24.638 vertici e 24.358 triangoli**. La suddivisione BSP genera 43.343 triangoli prima del culling e del clipping.

**WASD** per muoversi, **frecce** per guardarsi intorno, **Shift** per correre ed **Esc** per mettere in pausa o riprendere.

**N** alterna WebGL (predefinito) e il rasterizzatore software su Canvas. Funziona anche in pausa, così puoi confrontare lo stesso fotogramma. La legenda mostra il rasterizzatore attivo. Se WebGL non è disponibile, la demo continua su Canvas.

Su smartphone i comandi touch compaiono sotto la scena, oppure ai suoi lati con il telefono in orizzontale. Tieni premute le frecce a sinistra per muoverti e quelle a destra per guardarti intorno. Puoi usare entrambi i pollici insieme. **Corri** attiva o disattiva la corsa. Con **Luce** o **Sfumature**, lo slider **Intensità** regola `LPow`.

### Modalità grafiche

I tasti da **Z** a **B** sono quelli del motore del 2003.

| Tasto   | Funzione                                                                      |
| ------- | ----------------------------------------------------------------------------- |
| **Z**   | `VPoint` · vertici: un punto per ogni vertice, nel colore del suo triangolo   |
| **X**   | `VWrFrm` · wireframe: i lati di tutti i triangoli del modello, in trasparenza |
| **C**   | `VSolid` · colori piatti, attivi all’avvio                                    |
| **V**   | `VLight` · illuminazione per faccia                                           |
| **B**   | `VShade` · illuminazione per vertice, sfumata dentro ogni faccia              |
| **U/O** | Riduce o aumenta `LPow` di 5, da 0 a 200 (valore iniziale 50)                 |

In entrambe le modalità di illuminazione la luce ti segue, in due modi diversi:

- **V** · la luce va dove guardi, con la stessa direzione per tutto il mondo. Come nel 2003 è ferma rispetto a te, ma allora era il modello a girarle davanti. Ogni faccia ha un colore solo, che cambia quando giri la testa.
- **B** · la luce sta dove sei, come una lampadina che tieni in mano, e raggiunge ogni punto dalla sua direzione. Le superfici grandi e vicine si sfumano. I colori cambiano quando ti sposti, non quando giri la testa.

Nel 2003 `VShade` sfumava le facce in base alla distanza dalla luce. Nei mondi grandi serviva soprattutto a scurire ciò che è lontano, quindi ora conta l’inclinazione dei raggi e non la distanza.

Le [routine di illuminazione](docs/engine/light.js) calcolano i colori sulla CPU. Come nel BASIC, `LPow` regola quanto si scuriscono le superfici in base al loro orientamento. Con `LPow` a zero i colori restano quelli del modello. In `VShade` la rasterizzazione interpola i tre colori del triangolo in 2D.

Il motore calcola le normali al caricamento e `RotateNorm` le ruota con lo sguardo. Un triangolo a due facce prende la luce dal lato che mostra. In `VLight` riutilizza i colori per faccia finché non giri la testa o cambi l’intensità.

Cielo, sfondi, lampade, finestre accese e fuochi non prendono questa luce e tengono il loro colore. Nel TXT il flag di culling di queste facce aumenta di 4.

## Comandi

```bash
npm run dev         # Avvia il server locale con Python 3
npm run test:engine # Solo il motore grafico
npm run test:tools  # Solo gli strumenti, con piccoli modelli di prova
npm test            # Test del motore e degli strumenti con Node.js 22 o successivo
```

La suite usa geometrie sintetiche e file temporanei. Non legge né rigenera i mondi pubblicati. Per elencare i modelli di prova esegui `node test/fixtures/models.js`. Puoi riprodurre un caso singolo con `node test/fixtures/models.js chimney /tmp/CHIMNEY.TXT`.

A ogni push su `master`, [GitHub Actions](.github/workflows/deploy.yml) esegue i test e, se passano, pubblica `docs/` su GitHub Pages.
