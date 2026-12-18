---
name: new-world
description: Procedura e controlli per creare, ampliare o correggere un mondo esplorabile del Graphic Engine (modelli TXT in docs/models, generatori in tools/worlds/). Usala ogni volta che l'utente chiede un nuovo mondo, una nuova scena, città, edificio o ambientazione, o di modificare la geometria di un mondo esistente (Neravia, Vespro, Nuraxi, Auréval), anche se non nomina la skill.
---

# Creare un nuovo mondo

Un mondo è un file TXT nel formato del 2003, prodotto da un generatore JavaScript e visualizzato senza modifiche al motore. Il generatore è la fonte: per correggere un mondo modifica il generatore e rigenera il TXT, mai il TXT a mano. Le regole generali del progetto sono in `AGENTS.md`. Rispondi all'utente in italiano.

## Regole del progetto

- Solo triangoli e colori RGB: niente texture, niente Z-buffer, niente modifiche al motore per far funzionare un modello.
- Il formato TXT resta invariato:
  ```text
  Risoluzione,ViewportX,ViewportY,Zoom,Modalità
  NumeroVertici,NumeroTriangoli
  X,Y,Z                          (una riga per vertice)
  V1,V2,V3,R,G,B,Culling         (una riga per triangolo)
  ```
  Culling: `0` visibile dalla vista iniziale, `1` nascosto, `2` due facce.
- Luoghi reali solo come ispirazione, con un nome di fantasia e la dicitura "ispirata a" nel README, come Auréval per Notre-Dame.
- Prima di iniziare, concorda con l'utente ambientazione, nome e atmosfera se non li ha già indicati.

## 1. Generatore

Crea `tools/worlds/<id>.js` e importa le primitive condivise da `tools/model.js`. In `tools/` stanno solo gli strumenti generici: i generatori dei mondi vanno tutti in `tools/worlds/`.

```js
import { createModel } from "../model.js";
const { local, doubleSided, poly, save } = createModel();
// ... geometria ...
console.log(
  save(new URL("../../docs/models/<FILE>.TXT", import.meta.url), 690),
);
```

**Ogni mondo ha il suo vocabolario di forme.** `model.js` offre solo strumenti neutri (`poly`, `local`, `doubleSided`, `save` e qualche rettangolo, scatola e disco) e non impone uno stile. Le forme di un mondo, con la sua tavolozza e la sua "luce", restano nel suo generatore: `lancet`, `rose`, `portal` e l'arco acuto `arch` in `aureval.js`, le pietre in rilievo e le capanne in `nuraxi.js`. Tra mondi diversi non si condividono forme: se due mondi hanno qualcosa in comune, ognuno tiene la sua copia nel proprio generatore, così ciascuno resta libero di cambiare senza toccare gli altri. Vespro, Neravia e Nuraxi hanno per questo una copia ciascuno di prismi e anelli. In comune c'è solo `model.js`. Inventa forme nuove quando il mondo lo chiede, invece di riusare le stesse per abitudine.

Se modifichi `model.js`, verifica che i generatori esistenti producano lo stesso TXT (`npm test` lo controlla).

- **Dettagli casuali**: usa un generatore pseudo-casuale con un seme fisso, così il TXT è riproducibile. Mai `Math.random()`. Dai a ogni elemento una sequenza propria ricavata dal suo nome, come `chance()` in `nuraxi.js`: così modificare un elemento non cambia i dettagli casuali degli altri.
- Per scrivere i triangoli con decimali a 3 cifre, come i modelli più vecchi, usa `createModel({ decimals: 3 })`.

- Coordinate in metri, con Y verso l'alto. `vertex()` inverte la Y per il motore e unisce i vertici coincidenti, arrotondati a 4 decimali.
- `poly()` divide i poligoni a ventaglio dal primo vertice, quindi ogni poligono deve essere **convesso**.
- L'ordine dei vertici decide la faccia visibile. Mantieni lo stesso verso di `box()`: la faccia superiore è `(x-,z-) → (x+,z-) → (x+,z+) → (x-,z+)`, e la faccia opposta usa l'ordine inverso.
- **Flag di culling**: non scriverli a mano. `save()` li ricava dal motore stesso: carica il modello con `Engine()` e imposta `1` dove `PoliCull(1)` avrebbe scambiato i vertici.
- Il double-sided si ottiene disegnando dentro `doubleSided(() => ...)`. Usalo per le superfici senza spessore fatte di più pezzi non complanari: stendardi, vele, fogliame, tetti di paglia, gusci di muri sottili, colline. Tutto ciò che ha uno spessore è un solido chiuso a una faccia. Un pezzo piatto (tutto su un piano) decide da solo, e non va mai chiuso in `doubleSided()`: `save()` lo lascia a una faccia se è appoggiato a qualcosa, cioè ogni suo punto ha una superficie entro 50 cm dietro o sta affondato in un solido, come una finestra su un muro; lo gira se è appoggiato dal lato visibile; lo toglie se è sepolto da entrambi i lati; altrimenti lo disegna a due facce. Lo sfondo conta come superficie che copre. Un tetto e un muro possono restare solidi separati quando appoggiarli produce una giunzione pulita. Uniscili se serve a correggere fessure, culling o facce interne visibili e se il raccordo è più economico.
- Gli elementi appoggiati a una parete (finestre, rosoni, decorazioni) vanno staccati di qualche centimetro (`0.02`–`0.15`). Due superfici complanari si contendono l'ordine di disegno.
- Lo sfondo va modellato: `CLS` pulisce lo schermo di nero, quindi cielo, sole, stelle e orizzonte sono triangoli (vedi `bands` in `aureval.js`). Il cielo deve avvolgere tutto il mondo e stare entro la distanza visibile di 640 da ogni punto esplorabile.
- Orienta il cielo verso l'interno. Per stelle, dischi e sagome all'orizzonte usa `background(() => ...)` e orienta le facce verso la zona esplorabile. I bordi liberi di queste sagome sono intenzionali.
- Le intestazioni usano `3,1024,768,<Zoom>,2`. Lo zoom è una scelta del mondo: 690 per Auréval, 520 per gli altri.
- Il generatore accetta un percorso di uscita (`node tools/worlds/<id>.js /scratchpad/X.TXT`), utile per provare senza toccare `docs/models/`. Aggiungi il mondo a `test/worlds.test.js`, che verifica che il TXT pubblicato coincida con quello generato.

## 2. Controlli geometrici

Prima di dichiarare finito un mondo, controlla questi punti:

- **Niente che sporga**: solai, soffitti e travi devono seguire la pianta delle pareti. Esempio: il soffitto rettangolare del coro di Auréval usciva dall'abside a semi-decagono. Controlla soprattutto le absidi, le piante circolari e le coperture.
- **Niente fessure**: pareti, volte, tetti e raccordi devono chiudersi. Dove cambia l'altezza del soffitto servono i pennacchi di riempimento.
- **Interni e esterni coerenti**: le finestre interne e quelle esterne devono essere allineate e alla stessa altezza.
- **Dimensione**: il BSP si ferma solo oltre 30 secondi di costruzione o 200 livelli, ma ogni vertice si proietta a ogni fotogramma e ogni frammento in vista si disegna, anche se più piccolo di un pixel. Albaris, con 1,1 milioni di frammenti, gira a circa 15 FPS su un cellulare. Auréval ha circa 60.000 triangoli e ne produce circa 180.000 dopo il BSP: misura i frammenti con `render.js` e confronta la fluidità con gli altri mondi.

- **Illuminazione statica in modalità Z**. Precalcola nel generatore i colori RGB dei volumi usando le normali e le posizioni delle sorgenti visibili (luna, sole, bracieri). Mantieni continua la luce tra superfici dello stesso rilievo. Conserva i colori delle lastre del pavimento e verifica la resa da più angolazioni.
- **Contatti e costo BSP**: appoggia i solidi separati senza farli penetrare quando il contatto basta. Usa un piccolo distacco per evitare facce coincidenti che si contendono il disegno. Una base piatta parzialmente coperta può costare meno di ritagliarne il bordo attorno a un fusto. Verifica il risultato da fuori e confronta i frammenti BSP prima di ripetere il raccordo nel mondo.
- **Solidi chiusi**: ogni superficie a una faccia deve far parte di un solido chiuso, oppure essere un pezzo piatto appoggiato; il resto va disegnato a due facce. Due solidi che si toccano faccia a faccia (scatole in fila, tronchi di guglia sovrapposti) si uniscono da soli: `save()` toglie le due facce identiche e opposte, che restano dentro. Toglie anche i solidi che stanno tutti dentro un altro solido chiuso (al più aperto sul suolo), che non si vedono mai, e ogni faccia che sta tutta dentro un solo solido chiuso, come la base di un comignolo affondato nel tetto, purché quel solido resti intero: è lui a chiudere il buco, e `closed.js` considera chiuso uno spigolo che vi resta dentro. Non devono invece toccarsi su uno spigolo soltanto. Due superfici a due facce sullo stesso piano si contendono l'ordine di disegno: staccale di qualche centimetro. `node tools/closed.js docs/models/<FILE>.TXT` deve dare zero facce invertite e zero spigoli condivisi, e i bordi aperti rimasti devono avere una ragione (il suolo li chiude già). Per le facce a due lati deve dare zero pezzi chiusi (da rifare come solidi), zero sepolti e zero appoggiati (da fare a una faccia); le altre, gusci sottili e billboard, devono avere una ragione.

## 3. Verifica visiva

Se il mondo ha un soggetto principale, genera una prima inquadratura dalla posizione iniziale appena la sua forma di base è pronta. Verifica che sia ben inquadrato e riconoscibile dalla silhouette prima di rifinire il resto della scena.

Usa `tools/render.js`, che disegna un fotogramma con il rasterizzatore software senza browser:

```bash
node tools/render.js docs/models/<FILE>.TXT /percorso/scratchpad/vista.png x y z yaw pitch [VSolid|VLight|VShade]
```

- Le coordinate sono nello spazio del motore: la Y è verso il basso, quindi `y = -10` significa 10 metri d'altezza. `yaw = 0` guarda verso +Z e `yaw = π` verso −Z.
- Lo script stampa vertici, triangoli, percentuale double-sided, triangoli BSP, triangoli disegnati e pixel neri.
- Fai almeno queste inquadrature: punto di partenza, interni principali, retro, una vista dall'alto e una ravvicinata a ogni elemento appena costruito. Guarda davvero le immagini.
- I **pixel neri** contano solo dove il cielo dovrebbe coprire tutto. Nei mondi notturni come Neravia il cielo è scuro per scelta.
- Quando correggi qualcosa, salva la stessa inquadratura prima e dopo e confrontale.

## 4. Pubblicazione

1. Aggiungi la voce in `docs/src/worlds.js`, con `id` uguale al nome del mondo in minuscolo e senza accenti. Questo diventa il link `?world=<id>`. Imposta `name`, `subtitle`, `file: "<FILE>.TXT?v=1"` e `spawn` con il punto di partenza verificato con `render.js`.
2. **A ogni modifica di un modello già pubblicato aumenta `?v=`**, altrimenti i browser possono tenere il TXT vecchio in cache.
3. Se rinomini un mondo, aggiungi il vecchio `id` alla tabella `renamed` in `worlds.js`, così i link pubblicati restano validi.
4. Aggiungi una sezione al README con il link diretto, il link al TXT, il numero di vertici e triangoli, la quota di double-sided se rilevante e il comando per rigenerare il modello.
5. Aggiungi il mondo a `test/worlds.test.js` e, se serve, un test di caricamento in `test/engine.test.js`.
6. Formatta con il Prettier dell'estensione VS Code:
   ```bash
   node ~/.vscode/extensions/esbenp.prettier-vscode-*/node_modules/prettier/bin/prettier.cjs --write "docs/**/*.{js,html,css}" "test/**/*.js" "tools/**/*.{js,mjs}" README.md AGENTS.md ".claude/**/*.md"
   ```
7. Fai refactoring se serve ed esegui `npm test`. A mondo finito e verificato, fai commit e push su `master` senza chiedere conferma, poi verifica che il deploy di GitHub Pages sia andato a buon fine con `gh run list`.

## Strumenti

Gli script che scrivi per costruire o verificare un mondo vanno salvati in `tools/`, non nello scratchpad, così sono disponibili la volta successiva. Prima di scriverne uno nuovo controlla cosa c'è già:

- `tools/model.js` — primitive neutre e salvataggio del TXT con i flag di culling.
- `tools/render.js` — un fotogramma con il rasterizzatore software, più le statistiche del modello.
- `tools/compare.js` — confronta due TXT triangolo per triangolo (posizione al millimetro, colore, lato visibile, double-sided), ignorando ordine e numerazione.
- `tools/analyze.js` — formati, ordine dei vertici, colori e flag di un TXT; con `--parti` elenca le parti connesse con ingombro e colori.
- `tools/part.js` — stampa i triangoli di una parte, in coordinate con la Y verso l'alto.
- `tools/solids.js` — i solidi di un modello e il test «dentro un altro solido», condiviso da `model.js` e `closed.js`.
- `tools/closed.js` — verifica che i triangoli a una faccia compongano solidi chiusi e orientati: segnala bordi aperti (fessure), bordi di pezzi piatti appoggiati (ammessi), facce girate al contrario, spigoli condivisi da più di due triangoli e facce che stanno dentro un altro solido, nascoste da fuori e visibili da dentro: triangoli sprecati, a meno che i due solidi non debbano compenetrarsi. Divide poi i pezzi a due facce in chiusi, sepolti, appoggiati e gli altri, che vanno spiegati.
- `tools/worlds/` — un generatore per ogni mondo, con i dati casuali in `tools/worlds/data/`.

Se uno strumento nuovo è utile in generale, aggiungilo all'elenco qui sopra.

## Da valutare nella prossima revisione

- Rilievi su muri piani, come i guardiani di Aryan. Confrontare lo stipite scolpito con un muro semplice e una mesh a una faccia aperta sul retro. Verificare che ogni bordo libero poggi sul muro, tagliare le porzioni complanari agli spigoli e controllare entrambi i profili da vicino. Misurare i triangoli prima e dopo il BSP.
- Distinguere nei controlli i bordi chiusi dal supporto dalle fessure reali. Segnalare anche le superfici piane suddivise inutilmente e le sovrapposizioni complanari parziali, che il solo conteggio degli spigoli può non rilevare.
