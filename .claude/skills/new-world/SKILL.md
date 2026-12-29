---
name: new-world
description: Procedura e controlli per creare, ampliare o correggere un mondo esplorabile del Graphic Engine (modelli TXT in docs/worlds, generatori in tools/worlds/). Usala ogni volta che l'utente chiede un nuovo mondo, una nuova scena, città, edificio o ambientazione, o di modificare la geometria di un mondo esistente (Neravia, Vespro, Nuraxi, Auréval, Umbra, Ninfea, Albaris, Brumalia, Aryan, Flavia), anche se non nomina la skill.
---

# Creare o modificare un mondo

## 1. Principi generali

Un mondo è un file TXT nel formato del 2003, prodotto da un generatore JavaScript. Rispondi all'utente in italiano e segui le regole generali di `AGENTS.md`.

- **Modifica sempre il generatore** e rigenera il TXT. Non correggere il TXT a mano.
- Usa solo triangoli e colori RGB. Niente texture, Z-buffer o modifiche al motore per far funzionare un modello.

## 2. Progettazione

- Prima di iniziare, concorda con l'utente ambientazione, nome e atmosfera se non li ha già indicati.
- Usa sempre le immagini di riferimento fornite dall'utente per guidare la modellazione. Segui i contorni, le proporzioni e i dettagli distintivi visibili. Se hai solo una descrizione, interpreta liberamente gli aspetti che l'utente lascia aperti.
- Luoghi reali solo come ispirazione, con un nome di fantasia e la dicitura "ispirata a" nel README, come Auréval per Notre-Dame.

### Posizione iniziale

Se il mondo ha un soggetto principale, genera una prima inquadratura dalla posizione iniziale appena la sua forma di base è pronta. Verifica che sia ben inquadrato e riconoscibile dalla silhouette prima di rifinire il resto della scena. Usa il comando della sezione 8 anche per questa prima prova.

- **Scala umana.** Il terreno naturale sta a y = 0 e le misure sono quelle reali: porte, gradini e lampioni devono avere proporzioni credibili per una persona. Terrazze, piattaforme e piani rialzati sono costruzioni sopra il terreno, come la terrazza di Aryan a 5,5 m sulla piana.
- **Altezza degli occhi.** La telecamera parte 1,7 m sopra il pavimento che ha sotto. Se si parte da una parte rialzata, come una terrazza, l'altezza si misura da quel pavimento. In `docs/app/worlds.js` la Y dello `spawn` ha il segno invertito: vale circa `-1.7` sul terreno e `-7.2` sulla terrazza di Aryan. X, Z e direzione dello sguardo sono libere. Nei mondi senza terreno, come lo spazio di Umbra, la partenza è libera.

## 3. Generatore

### Struttura e percorso di uscita

Registra l’identificatore e la posizione iniziale in `docs/app/worlds.js` prima di chiamare `createWorld(id)`. Per i modelli di prova isolati puoi usare `createModel()`.

Per un mondo esistente parti dal suo generatore. Per uno nuovo crea `tools/worlds/<id>.js` e importa le primitive condivise da `tools/model.js`.

```js
import { createWorld } from "../model.js";

const { boundary, unlit, background, local, doubleSided, poly, save } =
  createWorld("<id>");

boundary(() => {
  // The inward shell: the sky, then the terrain and the water.
  unlit(() => sky());
  ground();
});
background(() => {
  // The sun or the moon, the stars, the far mountains.
});

// Build the geometry here.

save(690);
```

`node tools/worlds/<id>.js` verifica il mondo senza scrivere niente. Con un file, come `node tools/worlds/<id>.js /scratchpad/X.TXT`, scrive anche il TXT: usalo per le prove, e indica `docs/worlds/<FILE>.TXT` solo per aggiornare il mondo pubblicato.

### Primitive condivise e forme proprie del mondo

`model.js` offre primitive neutre: `poly`, rettangoli, scatole, dischi e `local`. Per dire a `save()` che cosa sta disegnando ci sono `boundary` e `background` (sezione 5), `doubleSided` (sezione 5) e `unlit` (sezione 6). Se modifichi una primitiva, verificane il comportamento con le fixture in `test/fixtures/models.js`.

Mantieni forme, tavolozza e illuminazione nel generatore di ciascun mondo. Non importare forme da altri mondi. Inventane di nuove quando lo richiede la scena.

- In `aureval.js` trovi `lancet`, `rose`, `portal` e l'arco acuto `arch`.
- In `nuraxi.js` trovi le pietre in rilievo e le capanne.
- Vespro, Neravia e Nuraxi hanno ciascuno la propria copia di prismi e anelli, così possono evolvere indipendentemente.

### Coordinate, precisione e riproducibilità

- Coordinate in metri, con Y verso l'alto. `vertex()` inverte la Y per il motore e unisce i vertici coincidenti, arrotondati a 4 decimali.
- **Dettagli casuali**. Usa un generatore pseudo-casuale con un seme fisso, così il TXT è riproducibile. Mai `Math.random()`. Dai a ogni elemento una sequenza propria ricavata dal suo nome, come `chance()` in `nuraxi.js` (`"keep"`, `"tower 1"`, `"hut 3"`). Non mettere coordinate nel nome: così modificare o spostare un elemento non cambia i dettagli casuali, né i suoi né quelli degli altri.
- **Cicli con passo decimale**. Conta i passi con un intero e ricava la posizione, come `const z = -3.3 + 2.4 * k`. Un ciclo come `z += 2.4` accumula errori di arrotondamento e può fare un giro in più o in meno. Per lo stesso motivo non confrontare coordinate calcolate con `===`: confronta l'indice.

### Formato TXT

```text
Risoluzione,ViewportX,ViewportY,Zoom,Modalità
NumeroVertici,NumeroTriangoli
X,Y,Z                          (una riga per vertice)
V1,V2,V3,R,G,B,Culling         (una riga per triangolo)
```

Il campo `Culling` vale `0` per una faccia visibile dalla vista iniziale, `1` per una nascosta e `2` per una visibile da entrambi i lati. La sezione 5 spiega come vengono assegnati i flag. Se la torcia non deve cambiare la faccia il valore aumenta di 4 (`4`, `5`, `6`): lo scrive `save()` per ciò che è dichiarato con `unlit()` (sezione 6).

L'intestazione è `3,1024,768,<Zoom>,2`. Lo zoom è fisso per ogni mondo e decide l'effetto scenico: sceglilo in base all'inquadratura e passalo a `save(zoom)`. Uno zoom alto, con la telecamera più lontana, mostra una facciata monumentale con poca deformazione prospettica. Uno zoom basso dà un campo largo, adatto a strade e spazi in cui ci si muove tra gli oggetti. Con 520 la visuale orizzontale è di circa 89°, con 690 di circa 73°. Auréval usa 690, Albaris 670, Flavia 600, Vespro 570, Umbra 560, Nuraxi 550 e Aryan, Brumalia, Neravia e Ninfea usano 520.

## 4. Modellazione

`poly()` divide i poligoni a ventaglio dal primo vertice, quindi ogni poligono deve essere **convesso**, o almeno tutto visibile dal primo vertice, come un timpano diviso partendo dal colmo. Altrimenti `save()` segnala i `ventagli ripiegati`. Per girare un poligono tieni fermo il primo punto e inverti gli altri, `[p[0], ...p.slice(1).reverse()]`: invertire tutti i punti fa partire il ventaglio da un altro vertice.

### Architettura

- Fai seguire a solai, soffitti e travi la pianta delle pareti. Controlla soprattutto absidi, piante circolari e coperture. Ad esempio, il soffitto rettangolare del coro di Auréval usciva dall'abside a semi-decagono.
- Chiudi le fessure tra pareti, volte, tetti e raccordi. Dove cambia l'altezza del soffitto usa pennacchi di riempimento.
- Allinea le finestre interne ed esterne e mantienile alla stessa altezza.

### Forme complesse e organiche

Per forme complesse o organiche, ricava i profili geometrici dai contorni delle immagini disponibili. Confronta la silhouette con il riferimento dalla stessa angolazione e controlla il volume da altri punti di vista prima di aggiungere i dettagli. Preferisci superfici continue quando assemblare primitive produce forme innaturali o compenetrazioni.

### Contatti e bassorilievi

- Un tetto e un muro possono restare solidi separati quando appoggiarli produce una giunzione pulita. Uniscili se serve a correggere fessure, culling o facce interne visibili e se il raccordo è più economico.
- Stacca finestre, rosoni e decorazioni piane da ciò che hanno dietro, con le distanze della sezione 5. Anche due superfici a due facce sullo stesso piano si contendono l'ordine di disegno: separale di 1 cm.
- **Rilievi e superfici appoggiate**. Un elemento a una faccia, anche tridimensionale, può restare aperto sul retro se il supporto lo chiude completamente. Per un bassorilievo come i guardiani di Aryan, mantieni il muro semplice e verifica che ogni bordo libero del rilievo poggi sul supporto. Elimina le porzioni complanari sovrapposte e controlla il raccordo da vicino, di fronte e di lato.

## 5. Visibilità e culling

### Orientamento e solidi chiusi

L'ordine dei vertici decide la faccia visibile. Mantieni lo stesso verso di `box()`: la faccia superiore è `(x-,z-) → (x+,z-) → (x+,z+) → (x-,z+)`, e la faccia opposta usa l'ordine inverso.

Lascia che `save()` calcoli i flag di culling. La funzione carica il modello con `Engine()` e imposta `1` dove `PoliCull(1)` avrebbe scambiato i vertici.

Modella gli oggetti indipendenti dotati di spessore come solidi chiusi a una faccia, con ogni spigolo percorso una volta per verso. Evita che due solidi si tocchino soltanto lungo uno spigolo. Al salvataggio `save()` applica queste semplificazioni.

- Elimina le facce identiche e opposte a contatto, unendo ad esempio scatole in fila o tronchi di guglia sovrapposti.
- Valuta tutti i triangoli sui solidi originali, anche quando il contenitore perderà a sua volta una faccia. Decide le rimozioni insieme, senza ricostruire i volumi dopo ogni taglio.
- Un indice spaziale e gli ingombri dei solidi individuano i possibili contenitori. Un oggetto può chiudersi appoggiandosi all’involucro del mondo o a un solido già verificato. Lo spazio oltre l’involucro, sotto il terreno o dietro il cielo, conta come un solido: le facce che vi stanno per intero vengono eliminate e i bordi che vi finiscono sono chiusi.
- Le facce complanari vengono disegnate nell’ordine del file. Una faccia coperta per intero da facce complanari disegnate dopo, rivolte dalla stessa parte o a due facce, non si vede mai e viene eliminata (`coperti`). Le sovrapposizioni dello stesso colore servono a comporre forme con meno poligoni e non vengono segnalate. Lo stack risolve le dipendenze a partire dai supporti certi. Un ciclo da solo non dimostra la chiusura.
- Per le aperture piane semplici si verifica la copertura dell’intera area. Un pezzo può averne più di una, anche su piani diversi, come una torre aperta in basso sul terreno e in alto sotto il tetto: ognuna va chiusa da un solido certificato, anche senza vertici in comune. I contorni convessi si triangolano a ventaglio e quelli concavi con ear clipping. I contorni autointersecanti o non complanari e le aperture ad anello, con un foro, restano esclusi. Le chiusure temporanee servono solo all’analisi. Se la forma è ambigua, il pezzo non può certificare altri oggetti. Una T-junction è ammessa quando i tratti coincidono e hanno versi opposti.
- La verifica geometrica ammette un triangolo interno che tocca il confine del contenitore con un vertice o uno spigolo, o che va oltre il piano di una faccia vicino a uno spigolo concavo restando nel solido. Una base complanare di un solido si può eliminare solo se il supporto la copre interamente dal lato visibile. La base inferiore di una colonna può quindi sparire, mentre una finestra visibile sulla parete va conservata.
- **Elimina solo triangoli interi.** Conserva quelli parzialmente visibili, separati dal supporto o di contenimento incerto. Non ritagliare fori, suddividere superfici o aggiungere raccordi per eliminare parti nascoste. Sotto una colonna può bastare un piano di due triangoli.

### Superfici a due facce

Il double-sided si ottiene disegnando dentro `doubleSided(() => ...)`. Usalo solo per superfici senza spessore composte da più parti non complanari e visibili da entrambi i lati, come stendardi, vele, fogliame, tetti di paglia, gusci di muri sottili e colline.

**Non racchiudere un pezzo interamente piano in `doubleSided()`.** Lo sfondo conta come superficie di copertura. Per ogni pezzo piano `save()` decide in base a cosa lo copre.

**Stacca una decorazione di 1 cm da ciò che ha dietro**, come una finestra dal muro. Tra 2 e 20 cm è una decorazione staccata: di lato se ne vede il retro, `save()` la disegna a due facce e la segnala tra le `decorazioni staccate`. Oltre i 20 cm è un foglio libero, come una foglia o uno stendardo, e finisce tra i `convertiti a due facce`.

Con più strati, separali di 2 mm, così tutta la pila resta entro circa 1 cm dal muro: il motore li ordina bene lo stesso. Conta infatti ciò che uno strato ha dietro in ogni suo punto: una cornice che poggia in parte sullo zoccolo e in parte sul muro nudo deve stare vicina a entrambi. Conviene una distanza dal muro per ogni tipo di strato, uguale in tutto il mondo. Esempio, le distanze di Albaris (`layer` in `albaris.js`): conci 2 mm, zoccoli 4, cornici 6, vetri e porte 8, dettagli 10.

| Situazione                                                                                              | Comportamento                                   |
| ------------------------------------------------------------------------------------------------------- | ----------------------------------------------- |
| Ogni punto ha una superficie entro 2 cm dietro o è affondato in un solido, come una finestra su un muro | Mantiene una sola faccia                        |
| Il supporto è dal lato visibile                                                                         | Inverte il verso e lo conta tra i `riorientati` |
| Ogni triangolo è confermato interno da entrambi i lati                                                  | Lo elimina                                      |
| Entrambi i lati restano esposti                                                                         | Lo disegna a due facce                          |

Un pezzo a due facce chiuso diventa un solido a una faccia rivolto verso l’esterno e compare tra i `convertiti a una faccia`. Un solido chiuso a una faccia disegnato al rovescio, anche sullo sfondo, si vedrebbe solo da dentro: se la posizione iniziale non è al suo interno, viene girato e compare tra i `riorientati`. Molti `riorientati` dalla stessa riga, piani o chiusi, indicano un verso sbagliato nel generatore.

Il generatore proietta le superfici di supporto entro 2 cm lungo la normale. Verifica che la loro unione copra tutto il triangolo, tenendo conto delle porzioni dentro i solidi e dei contatti diretti con le loro pareti. Anche un bordo libero deve risultare coperto per tutta la lunghezza. I ritagli sono temporanei e non aggiungono triangoli al TXT.

### Cielo e sfondi

`CLS` pulisce lo schermo di nero. Modella cielo, sole, stelle e orizzonte con triangoli, come in `bands` di `aureval.js`. Il cielo deve avvolgere tutto il mondo e restare entro la distanza visibile di 640 da ogni punto esplorabile.

Raggruppa in una o più chiamate a `boundary(() => ...)` tutte le superfici che delimitano lo spazio esplorabile. La funzione opera solo nel generatore. Il TXT non dice quali superfici ne fanno parte. Gli spigoli devono chiudersi e la posizione iniziale deve essere interna. Il terreno naturale sta a y = 0 (sezione 2).

- Unisci pareti del cielo, terreno e acqua. Dove la strada è più alta del canale servono le sponde, come in Neravia. Evita fondi artificiali sotto un terreno bucato.
- Includi solo le superfici che racchiudono davvero la posizione iniziale. Non dedurre la chiusura dalla quota: un involucro aperto blocca il salvataggio.
- Un piano può oltrepassare le pareti come la Senna in Auréval. Il controllo ritaglia una copia delle pareti e verifica che il piano copra tutta la sezione piana. Se il raccordo è più complesso, fai coincidere i bordi nel generatore.
- Il terreno e un cielo piatto possono essere semplici quadrati più larghi delle pareti, che li tagliano: non serve seguirne il contorno. In Auréval lo sono il fiume e lo zenit. Se una superficie non arriva a tutte le pareti, l’involucro resta aperto.
- In uno spazio senza suolo, come Umbra, la sfera celeste può costituire da sola l’involucro.

Orienta il cielo verso l'interno e dichiaralo con `unlit()` dentro `boundary()`: è così che `save()` lo distingue dal terreno e dall'acqua, che invece prendono la luce.

```js
boundary(() => {
  unlit(() => sky());
  ground();
});
```

**Usa `background(() => ...)` solo per i veri sfondi**: sole, luna, stelle, nuvole e monti lontani. Uno sfondo sta ai confini del mondo e il giocatore lo vede sempre dalla stessa parte: è un foglio aperto, piano o piegato, con una sola faccia orientata verso la zona esplorabile. Dietro può avere solo il cielo o altri sfondi, come i dischi concentrici del sole. I suoi bordi liberi sono intenzionali e `save()` non li controlla.

Tutto il resto si disegna normalmente, e a scegliere le facce pensa `save()`:

- pavimenti, conci, fregi, porte, insegne e riflessi sull'acqua sono decorazioni: staccale di 1 cm da ciò che hanno dietro;
- foglie, stendardi e ninfee sono fogli liberi: se sono piegati usa `doubleSided()`;
- un volume resta un solido chiuso, anche se è lontano.

Se si può girare attorno a un foglio non è uno sfondo: da dietro sparirebbe, come succedeva alla fascia sotto l'ombra di Umbra. `save()` guarda dietro tutta la superficie dello sfondo, a qualsiasi distanza, e segnala un pezzo del mondo che sta dietro o che lo attraversa, anche solo in un angolo. Segnala anche un foglio tutto fuori dall'involucro, oltre il cielo.

Un foglio con dietro il suolo non è uno sfondo. Se sta tutto entro 2 cm da terreno o acqua, come un riflesso su uno stagno, è una decorazione e `save()` lo rifiuta. Tra 2 e 20 cm può essere una decorazione staccata o un foglio libero, come una foglia di ninfea: `save()` avvisa e la scelta è tua. Più lontano `save()` non se ne accorge. Un monte può invece toccare il terreno con il piede.

Anche il mondo deve fermarsi ai confini: ciò che finisce dietro i monti non si vede, e ciò che li attraversa risulta tagliato.

## 6. Illuminazione e colori

**Illuminazione statica in Colori piatti (`VSolid`)**. Precalcola nel generatore i colori RGB dei volumi usando le normali e le posizioni delle sorgenti visibili (luna, sole, bracieri). Mantieni continua la luce tra superfici dello stesso rilievo. Conserva i colori delle lastre del pavimento e verifica la resa da più angolazioni.

**Ciò che la torcia non cambia: `unlit(() => ...)`**. In Luce e Sfumature il motore scurisce le facce in base all'inclinazione con cui le raggiunge la luce che accompagna il giocatore, la torcia. Dichiara con `unlit()` ciò che fa luce: lampade, finestre accese, fuochi, lucciole. Queste facce tengono sempre il colore del TXT. Il cielo va dichiarato a mano (sezione 5), mentre tutto ciò che è in `background()` lo è già. `unlit()` non cambia la geometria. Dentro `boundary()` dice anche a `save()` qual è il cielo. Non usarlo per le superfici illuminate da una lampada, come il pavimento attorno a un braciere: anche loro prendono la torcia.

## 7. Ottimizzazione

Appoggia i solidi separati senza farli penetrare quando il contatto basta. Usa un piccolo distacco per evitare facce coincidenti che si contendono il disegno. Usa superfici di contatto semplici: una base piatta parzialmente coperta può costare meno di ritagliarne il bordo attorno a un fusto. Scegli in base alla resa visibile e al numero di triangoli. Verifica il risultato da fuori prima di ripetere il raccordo nel mondo.

Il costo per il motore cresce con i triangoli: ogni vertice viene proiettato a ogni fotogramma e ogni triangolo in vista viene disegnato, anche se più piccolo di un pixel. Misura il numero di triangoli con `render.js` e confronta la fluidità con gli altri mondi. Il motore smette di preparare un mondo che richiede più di 30 secondi.

**Mezzo milione di triangoli è troppo**: su un cellulare un mondo così girava a circa 15 FPS. Il più grande di oggi, Albaris, ne ha 247.000.

## 8. Verifiche

### Controlli geometrici

Lancia il generatore, con un file di prova se vuoi anche guardare il mondo (sezione 3), e leggi la diagnostica di `save()` su stderr.

I controlli usano i solidi prima della rimozione delle facce interne e verificano gli spigoli rimasti dopo le ottimizzazioni. Le coordinate degli esempi sono in metri, con Y verso l'alto, nello spazio del generatore. Ogni categoria riporta il totale e fino a tre esempi.

Gli errori sono problemi certi che `save()` non può risolvere: bloccano il salvataggio. Gli avvisi segnalano situazioni che `save()` non risolve e che possono essere un errore o una scelta voluta: serve giudizio, e lasciarli com'erano è una scelta valida. Le INFO riportano ciò che `save()` ha sistemato da solo e che il generatore potrebbe evitare di produrre: conviene correggerlo, ma non è indispensabile. Avvisi e INFO sono quindi spunti, non obblighi, e lo sono anche le strade possibili indicate nella tabella: la scelta dipende dallo stile del mondo. Ridurre i triangoli è utile, ma non deve cambiare l'aspetto che il mondo vuole avere. Nel resoconto spiega i bordi aperti e le superfici a due facce che restano. Lavora sui triangoli che il generatore disegna e sul loro aspetto, non sui frammenti del BSP, che è un passaggio del motore a runtime. Il riepilogo distingue i poligoni collassati scartati, i triangoli coincidenti opposti, interni e coperti rimossi, i vertici ripetuti tolti, i triangoli scartati per vertici ripetuti, le conversioni a una o due facce, i riorientamenti e i conteggi finali.

| Livello | Risultato                                                                                           | Come intervenire                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------- | --------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Errore  | `involucro`                                                                                         | Verifica i raccordi, il verso delle facce, la posizione iniziale e le superfici incluse in `boundary()`.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Errore  | `fessure`                                                                                           | Un bordo libero segue tutto il perimetro di una superficie piana di un solido lasciando una striscia scoperta. Verifica il raccordo e riusa le stesse coordinate per entrambi i profili.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                               |
| Errore  | `invertiti`, `condivisi`                                                                            | Correggi gli spigoli percorsi due volte nello stesso verso o da più di due triangoli. Due solidi chiusi possono toccarsi lungo uno spigolo, e un pezzo aperto può appoggiarsi lì se un solido lo chiude, come una volta che finisce sulla faccia di un muro: non serve affondarli l'uno nell'altro.                                                                                                                                                                                                                                                                                                                                                                                                    |
| Errore  | `degeneri`                                                                                          | Controlla i vertici dei poligoni interamente privi di area dopo l'arrotondamento.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| Errore  | `doppi chiusi`                                                                                      | Le facce di un pezzo chiuso a due facce non concordano lungo gli spigoli condivisi. Rifallo come solido a una faccia.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| Errore  | `sfondi non validi`                                                                                 | Un pezzo dentro `background()` che è un volume chiuso, ha due facce, sta oltre il cielo, è appoggiato a terreno o acqua, ha dietro un pezzo del mondo o ne è attraversato: in questi ultimi casi il pezzo è nominato per primo nel messaggio. Strade possibili: se non è uno sfondo, toglierlo da `background()`, come la fascia sotto l’ombra di Umbra; se lo è, accorciare, spostare o non generare il pezzo che ha dietro, come i campi di Aryan che continuavano sotto i monti, oppure allontanare lo sfondo, come i monti di Nuraxi che tagliavano le capanne in rovina.                                                                                                                          |
| Avviso  | `aperti`                                                                                            | Bordi liberi, esclusi quelli intenzionali dello sfondo e i raccordi che il supporto chiude. Strade possibili: chiudere la fessura riusando le stesse coordinate, appoggiare il bordo su un supporto, o lasciarlo se è voluto.                                                                                                                                                                                                                                                                                                                                                                                                                                                                          |
| Avviso  | `quasi appoggiati`                                                                                  | Un pezzo piano a due facce poggia quasi tutto su un supporto, ad esempio una fascia che oltrepassa il muro. Strade possibili: farlo finire entro il supporto, allungare il supporto, o lasciarlo se sporge apposta.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                    |
| Avviso  | `quasi sepolti`                                                                                     | Un triangolo quasi tutto dentro un solido, nominato dopo «con». I triangoli di un solido sono contati insieme, un caso per ogni pezzo in cui entra, a partire dal meno coperto: `--line` li elenca. Se il pezzo è già tra i `pezzi compenetrati`, sono segnalati solo lì. Strade possibili: non generarlo, farlo finire del tutto dentro e lasciarlo togliere a `save()`, o lasciarlo se la parte che sporge serve.                                                                                                                                                                                                                                                                                    |
| Avviso  | `quasi chiusi`                                                                                      | Un’apertura piana quasi chiusa dai volumi di appoggio. Strade possibili: allineare il raccordo perché l’apertura finisca del tutto nel volume, chiuderla con una faccia, o lasciarla. Esempio: ad Albaris il fondo aperto di un piedistallo passava su un vertice dell’argine, dove il contorno dell’argine piega, e ne restava scoperto un triangolo di 0,13 m² (copertura 99,03%).                                                                                                                                                                                                                                                                                                                   |
| Avviso  | `allineati`                                                                                         | Un triangolo del ventaglio ha area nulla, perché il primo vertice è in linea con altri due. Strade possibili: far partire il ventaglio da un vertice che non sia in linea con gli altri; togliere i vertici in più, se non suddividono un bordo condiviso con un altro pezzo; oppure lasciarli, se servono a quel raccordo.                                                                                                                                                                                                                                                                                                                                                                            |
| Avviso  | `ventagli ripiegati`                                                                                | Un poligono si divide in triangoli a ventaglio dal primo punto. Se il contorno è concavo, o il ventaglio parte dall'angolo sbagliato, un triangolo si ripiega fuori dal contorno e copre i vicini. Il triangolo ripiegato copre spesso facce vicine sullo stesso piano, che compaiono anche tra i `sovrapposti` o i `coperti`: conviene correggere prima i ventagli. Strade possibili: far partire il poligono da un vertice che vede tutto il contorno, o dividerlo in poligoni convessi.                                                                                                                                                                                                             |
| Avviso  | `sovrapposti`                                                                                       | Facce complanari di colori diversi che si sovrappongono: si vede quella disegnata dopo. Non sono segnalate se una superficie entro 2 cm chiude il lato visibile, come per le finestre. Se il generatore ha anche `ventagli ripiegati`, correggi prima quelli. Strade possibili: lasciarlo se è un decoro voluto, staccare il decoro di 1 cm dalla superficie, o far finire una faccia dove inizia l'altra.                                                                                                                                                                                                                                                                                             |
| Avviso  | `pezzi non chiusi`                                                                                  | Un pezzo con aperture che nessun solido certificato chiude. I suoi bordi poggiano su altri pezzi, quindi non compaiono tra gli `aperti`, ma il pezzo non conta come solido: non nasconde ciò che contiene e non chiude gli altri. Strade possibili: rimettere la faccia che lo chiudeva; chiudere l’altro pezzo; fondere i due in un solido unico, con le facce che si incontrano sugli stessi spigoli; per un’`apertura non piana`, lasciare aperta una faccia sola invece di due facce vicine, così che ogni apertura stia su un piano; oppure lasciarlo, se è voluto, come un rilievo aperto sul retro.                                                                                             |
| Avviso  | `decorazioni staccate`                                                                              | Un pezzo piano che dietro ha qualcosa, ma a più di 2 cm ed entro 20: di solito è una decorazione rimasta staccata. Di lato se ne vede il retro, e `save()` lo disegna a due facce. Il messaggio dice quanto è lontano da ciò che ha dietro, e che cos'è. Strade possibili: portarlo a 1 cm da ciò che ha dietro; se in mezzo passa qualcosa, come una colonna, avvicinare il muro; su un muro inclinato, inclinare anche lui; dargli uno spessore, se è un oggetto; oppure lasciarlo, se è un foglio libero voluto, come una foglia vicina a un ramo.                                                                                                                                                  |
| Avviso  | `sfondi vicini al suolo`                                                                            | Un pezzo di `background()` tutto tra 2 e 20 cm da terreno o acqua. Non è uno sfondo: va disegnato fuori da `background()`. Strade possibili: se è una decorazione staccata, portarla a 1 cm dal suolo; se è un foglio libero, come le foglie di ninfea, lasciarlo dov’è, visibile dai due lati.                                                                                                                                                                                                                                                                                                                                                                                                        |
| Avviso  | `pezzi compenetrati`                                                                                | Un pezzo che si vede ancora, ma con almeno il 30% del volume dentro un altro, o diviso tra più pezzi. Si parte dal più immerso; di due che si attraversano parla il più piccolo, e i pezzi disegnati dalla stessa chiamata non contano. Se è voluto o no lo sa solo chi progetta il mondo: lancia il comando `vista` che trovi con `--line` e decidi guardando l’immagine. Strade possibili: spostarlo o toglierlo, se non doveva stare lì, come un cipresso dentro una casa; lasciarlo, se è voluto, come un abbaino nel tetto o un rilievo nel muro.                                                                                                                                                 |
| Info    | `pezzi nascosti`                                                                                    | Un pezzo intero mai visibile, tolto da `save()` insieme alle sue facce: il generatore lo disegna per niente, o sta dove non doveva. Leggi tutti i gruppi: a Neravia porte e finestre nascoste indicavano due case con la facciata dentro una torre. Strade possibili: non generarlo; spostarlo dove si vede; oppure lasciarlo togliere a `save()` quando evitarlo complicherebbe il generatore, ad esempio per una finestra che una funzione disegna uguale su ogni casa, o cambierebbe la composizione del mondo.                                                                                                                                                                                     |
| Info    | `coincidenti`, `interni`, `coperti`                                                                 | Facce mai visibili tolte: a contatto faccia a faccia, dentro un solido o oltre l’involucro, coperte da facce complanari disegnate dopo. Molte `coperti` indicano un poligono, o un triangolo condiviso da due poligoni, disegnato due volte. Solo le facce in poligoni interi si possono evitare nel generatore senza spezzare un poligono, purché il pezzo resti chiuso, come per il coperchio tra due prismi impilati: le altre sono parti di poligoni in parte visibili, come un muro con un triangolo dentro il tetto, e lì non c'è niente da correggere. Strade possibili: non generare le facce che restano sempre nascoste, o lasciarle togliere a `save()` se evitarle complica il generatore. |
| Info    | `convertiti a una faccia`, `convertiti a due facce`, `riorientati`                                  | Correzioni automatiche del verso e delle facce. Un pezzo convertito a due facce è un foglio libero, come una foglia, e va bene così. Se però il messaggio dice che un muro è vicino, può essere una decorazione staccata di più di 20 cm, o che sporge dal muro: trattala come le `decorazioni staccate`. Molti casi dalla stessa riga possono indicare un verso sbagliato nel generatore. Strade possibili: invertire l’ordine dei vertici nel generatore, togliere o aggiungere `doubleSided()`, o lasciare la correzione a `save()`.                                                                                                                                                                |
| Info    | `vertici ripetuti tolti`, `poligoni collassati scartati`, `triangoli con vertici ripetuti scartati` | Vertici consecutivi che coincidono dopo l'arrotondamento, tolti prima di dividere il poligono e di calcolarne la luce statica; poligoni e triangoli rimasti senza area, scartati. Strade possibili: non generare i vertici ripetuti e i poligoni troppo piccoli, o lasciarli togliere a `save()`.                                                                                                                                                                                                                                                                                                                                                                                                      |

Il controllo delle fessure cerca anelli complanari con lati corrispondenti, anche su gusci a due facce. La distanza perpendicolare massima è 10 cm e può variare fino a 2 mm lungo ciascun lato. Gli estremi devono distare al massimo il 5% della lunghezza del lato e comunque meno di 20 cm. Controlla anche visivamente giunti parziali o con suddivisioni diverse.

I tre avvisi `quasi` indicano una copertura di almeno il 99% con area residua positiva. Per un pezzo quasi nascosto la soluzione più pulita è non generarlo. Per una faccia di un solido chiuso conviene spesso farla finire del tutto dentro e lasciarla togliere a `save()`: toglierla dal generatore lascerebbe il solido aperto. Un residuo più sottile di 0,1 mm, la precisione delle coordinate scritte, non viene segnalato. Un triangolo dentro un solido che ne sporge per meno di 10 mm² conta come coperto: `save()` lo toglie con gli `interni`. Controlla le coordinate e l’area scoperta prima di modificare il generatore. La soglia del 99% vale solo per la diagnostica.

### Localizzare le anomalie

Anche le INFO sulle modifiche automatiche riportano fino a tre esempi per categoria. Per i vertici ripetuti, i poligoni collassati e i triangoli scartati per vertici ripetuti, le coordinate precedono l’arrotondamento. Usa i gruppi per individuare conversioni ricorrenti e controlla il generatore prima di correggerle. I totali nel riepilogo restano globali.

Quando i tre esempi non bastano, aggiungi un’opzione allo stesso comando, con o senza il file. Ogni esempio indica le righe del generatore che hanno disegnato il poligono, dalla più interna ai chiamanti, con il nome della funzione quando c’è (`aureval.js:308 outward ← 353 house`). Dopo «con» seguono le righe dei pezzi con cui il triangolo segnalato interagisce.

```bash
node tools/worlds/aryan.js --groups
node tools/worlds/aryan.js /tmp/ARYAN.TXT --groups
node tools/worlds/aryan.js --groups --bounds -20 20 40 80
```

Un esempio inventato, con un lampione piantato nel bordo di un pozzo:

```
$ node tools/worlds/mondo.js /tmp/MONDO.TXT --only "pezzi compenetrati" --line 40
AVVISO pezzi compenetrati: 1 alla riga 40 su 12 · con almeno il 30% del volume dentro altri pezzi, dal più immerso: forse nel posto sbagliato, forse voluto
  1,0,5 → 1.2,0,5 → 1.1,3,5.1 · diviso tra 2 pezzi (25%, 10%) · 35% del volume · mondo.js:lamp ← 40 dentro well ← 30 e well ← 31
    ingombro da 1,0,5 a 1.2,3,5.2
    dentro un pezzo da 0,0,4 a 2,0.75,6
    dentro un pezzo da -0.1,0.75,3.9 a 2.1,1.05,6.1
    vista: node tools/render.js /tmp/MONDO.TXT vista.png …
```

- `--groups` raggruppa ogni categoria per righe del generatore, con un esempio per gruppo: tutti i gruppi degli errori e degli avvisi, i primi 12 delle INFO. Accanto a ogni gruppo «×N» dice cosa conta: triangoli, spigoli, pezzi, aperture, contorni, poligoni o casi. Con `--all` mostra tutti anche delle INFO; senza `--groups`, `--all` mostra invece tutti gli esempi, uno per riga. Con `--only` mostra solo le categorie che contengono il testo indicato, ad esempio `--only "quasi sepolti"` o `--only collassati`; gli errori restano sempre visibili. Un gruppo corrisponde di solito a una sola causa da correggere. Le segnalazioni senza righe, come quelle dei test, si raggruppano per cubi di 8 m indicati dall’angolo minimo X, Y, Z.
- `--line <riga>` mostra tutto ciò che quella riga del generatore ha disegnato, e i `pezzi compenetrati` che entrano in ciò che ha disegnato, senza limite di esempi. Parti dai gruppi e usala per il dettaglio di uno. Per i `pezzi compenetrati` aggiunge dove sta il pezzo, dove quelli in cui entra e, in `vista`, il comando `render.js` già pronto che li mostra in wireframe; senza `VWrFrm` e la distanza che lo segue li mostra a colori, come si vedono nel mondo. Usa il file che hai indicato o, senza, il mondo pubblicato. Elenca anche, uno per uno, i triangoli `quasi sepolti` di ogni pezzo. Se non c'è niente lo dice, e avverte quando la riga non disegna niente: i numeri cambiano a ogni modifica del generatore.
- `--bounds xMin xMax zMin zMax` seleziona gli spigoli e i triangoli con tutti i vertici nel rettangolo X/Z, estremi inclusi. Per i pezzi a due facce deve rientrare tutta la componente connessa. Il filtro precede il raggruppamento. I totali globali restano visibili e gli errori fuori zona bloccano comunque la generazione.

### Verifica visiva

Usa `tools/render.js`, che disegna un fotogramma con il rasterizzatore software senza browser. Mentre lavori, disegna il TXT temporaneo generato per la prova; il TXT in `docs/worlds` serve per confrontare con il mondo pubblicato.

```bash
node tools/render.js /tmp/<FILE>.TXT /percorso/scratchpad/vista.png x y z yaw pitch [VPoint|VWrFrm|VSolid|VLight|VShade] [distanza] [--mark x y z]… [--before PRIMA.TXT]
```

- Le coordinate sono nello spazio del motore. La Y è verso il basso, quindi `y = -10` significa 10 metri d'altezza. `yaw = 0` guarda verso +Z e `yaw = π` verso −Z.
- Lo script stampa vertici, triangoli, percentuale double-sided e pixel neri, insieme ad alcuni dati interni del motore.
- Riprendi almeno il punto di partenza, gli interni principali e il retro. Aggiungi una vista ravvicinata di ogni elemento appena costruito. Guarda davvero le immagini.
- **Percorri tutto il mondo dall'alto, una zona alla volta**, e cerca oggetti che si attraversano o stanno dove non dovrebbero: sotto il 30% del volume `save()` non li segnala. A Neravia una barca attraversava il pilone di un ponte e poggiava sul selciato.
- I **pixel neri** contano solo dove il cielo dovrebbe coprire tutto. Nei mondi notturni come Neravia il cielo è scuro per scelta.
- **Per capire come stanno i volumi usa prima `VWrFrm`**, con una distanza di pochi metri: si vede attraverso le superfici, senza ciò che sta dietro. A colori si vede solo la superficie, cioè proprio ciò che nasconde una compenetrazione. Con `--mark x y z` il pezzo che ha un vertice lì diventa verde, con altri `--mark` arancione, e il resto grigio. Poi guarda a colori come appare davvero. In Flavia, con 4 metri, una volta che entrava di 6 cm nel muro si riconosceva da due linee parallele vicine, invisibili a colori.
- Quando correggi qualcosa, confronta la stessa inquadratura prima e dopo con `--before`: affianca il modello di prima, quello nuovo e i pixel cambiati. Guarda anche di lato e di spigolo, dove uno spostamento di pochi centimetri si vede di più.

### Test

Per provare i controlli di `save()` usa `npm run test:tools`. Prima della pubblicazione esegui `npm test`. La suite verifica il codice senza rigenerare i mondi. Per un refactoring confronta anche i fotogrammi dalle stesse inquadrature. Devono restare identici.

## 9. Integrazione e pubblicazione

Prima di finire, per un mondo nuovo o esistente, esamina avvisi e INFO con `node tools/worlds/<mondo>.js --groups`. Decidi per ciascun gruppo se correggerlo o lasciarlo, come spiegato nella sezione 8, e nel resoconto di' cosa hai corretto, cosa hai lasciato e perché.

### Nuovo mondo

1. Verifica la voce già creata in `docs/app/worlds.js`, con `id` uguale al nome del mondo in minuscolo e senza accenti. Questo diventa il link `?world=<id>`. Imposta `name`, `subtitle`, `file: "<FILE>.TXT?v=1"` e `spawn` con il punto di partenza verificato con `render.js`.
2. Aggiungi una sezione al README con il link diretto, il link al TXT, il numero di vertici e triangoli, la quota di double-sided se rilevante e una breve descrizione.
3. Se il mondo fa emergere un errore nel motore o negli strumenti, riproducilo con una fixture sintetica in `test/fixtures/` e verifica la correzione nel test del modulo interessato.

### Mondo esistente

- **A ogni modifica di un modello già pubblicato aumenta `?v=`**, anche se cambia solo l'ordine dei vertici: altrimenti i browser possono tenere il TXT vecchio in cache.
- Se rinomini un mondo, aggiungi il vecchio `id` alla tabella `renamed` in `worlds.js`, così i link pubblicati restano validi.
- Aggiorna le statistiche del README quando cambiano.

### Pubblicazione

Segui la sezione «Verifiche e pubblicazione» di `AGENTS.md`, che dice anche quando pubblicare, per refactoring, formattazione con Prettier di VS Code, `npm test`, commit, push su `master` e verifica del deploy con `gh run list`.

## 10. Strumenti disponibili

Controlla prima gli strumenti esistenti. Salva gli script generici riutilizzabili in `tools/` e aggiungili a questo elenco. I generatori dei mondi vanno in `tools/worlds/`.

- `tools/model.js` — primitive neutre e salvataggio del TXT con i flag di culling.
- `tools/render.js` — un fotogramma con il rasterizzatore software, in tutte le modalità del motore, fino alla distanza richiesta e con i pezzi indicati evidenziati, più le statistiche del modello.
- `tools/compare.js` — confronta due TXT triangolo per triangolo (posizione al millimetro, colore, lato visibile, double-sided, `unlit()`), ignorando ordine e numerazione. Una superficie piana divisa con altre diagonali risulta uguale.
- `tools/analyze.js` — formati, ordine dei vertici, colori, flag e facce senza luce di un TXT; con `--parti` elenca le parti connesse con ingombro e colori.
- `tools/part.js` — stampa i triangoli di una parte, in coordinate con la Y verso l'alto.
- `tools/diagnostics.js` — le segnalazioni di `save()` e le opzioni dei generatori per sceglierle, per zona, riga o gruppo. Vedi `node tools/worlds/<mondo>.js --help`.
- `tools/shell.js` — spigoli, contorni delle aperture e controllo dell’involucro.
- `tools/solids.js` — analisi dei solidi, contenimento, superfici appoggiate e verifica degli spigoli durante `save()`.
- `test/fixtures/models.js` — piccoli modelli isolati per verificare `save()`. Senza argomenti elenca i casi. Per confrontare un rilievo con e senza muro, genera `node test/fixtures/models.js supportedRelief /tmp/con.TXT` e `node test/fixtures/models.js relief /tmp/senza.TXT`. I casi volutamente errati devono fallire prima della scrittura. Queste fixture non sono mondi da pubblicare.
- `tools/worlds/` — un generatore per ogni mondo, con i dati casuali in `tools/worlds/data/`.
