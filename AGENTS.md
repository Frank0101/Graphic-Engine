# Graphic Engine

Porting ed evoluzione del motore 3D che Francesco ha scritto in QBasic nel 2003 (Engine 6.1). I sorgenti originali sono in [OldSources](https://github.com/Frank0101/OldSources/tree/master/QBasic/Engine61): consultali quando una scelta riguarda il comportamento originale.

## Lingua

- Rispondi sempre in italiano.
- README e testi della demo in italiano. Commenti nel nuovo codice e messaggi di commit in inglese.
- I commenti originali del BASIC (`' ...`) restano in italiano, con i nomi originali di variabili e routine.
- Nomi di file e cartelle in inglese. Nel codice, dove un concetto corrisponde a una routine o a una variabile di `Engine61.bas`, usa il suo nome originale con le maiuscole originali (`Punti`, `ColorR`, `LVettX`, `RotateLight`, `ReadKey`, `ShowInfo`), come tributo al motore del 2003; il resto è in inglese.

## Filosofia

L'obiettivo è riconoscere ancora il motore del 2003 in ogni evoluzione.

- Nessun motore grafico esterno né libreria 3D. Nessuna dipendenza npm.
- Niente Z-buffer, niente texture, niente algoritmi di illuminazione moderni (Phong e Z-buffer sono stati provati e scartati apposta).
- Geometria, proiezione, visibilità e illuminazione si calcolano sulla CPU. La GPU riempie solo triangoli 2D già ordinati e colorati.
- Precalcola tutto ciò che è ragionevole, come le tabelle di seni e coseni del 2003.
- Il formato TXT dei modelli resta compatibile con quello originale.
- Conserva gli algoritmi originali (`Conversione`, `PoliCull`, `CheckRange`, `PoliNorm`, `VLight`, `VShade`…) e, quando una routine resta la stessa, il suo stile e i suoi commenti. Precisione `SINGLE` con `Math.fround`, interi con le regole di QBasic.
- Prima di allontanarti dal comportamento originale, spiega perché e chiedi conferma. Esempio: la proiezione ora usa coordinate decimali (`SINGLE` invece di `INTEGER`) per eliminare le fessure tra i triangoli.

## Struttura

| Percorso        | Contenuto                                                                                                                                     |
| --------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/`         | La demo pubblicata su GitHub Pages: motore, rasterizzatori e modelli                                                                          |
| `docs/models/`  | I mondi in formato TXT                                                                                                                        |
| `tools/`        | Strumenti generici: `model.js` (primitive), `render.js`, `compare.js`, `analyze.js`, `part.js`, `solids.js`, `closed.js` (verifica e analisi) |
| `tools/worlds/` | Un generatore per ogni mondo, che produce il suo TXT; i dati casuali in `tools/worlds/data/`                                                  |
| `test/`         | Test con `node --test`                                                                                                                        |

Per creare, ampliare o correggere un mondo segui la skill [new-world](.claude/skills/new-world/SKILL.md). Correggi un mondo modificando il suo generatore, mai il TXT a mano.

## Strumenti

Gli script riutilizzabili per costruire, verificare o misurare vanno salvati in `tools/`, non lasciati in cartelle temporanee. Controlla cosa c'è già prima di scriverne uno nuovo.

## Verifiche e pubblicazione

- I cieli guardano verso l'interno. Sole, stelle, nuvole e sagome distanti sono a una faccia, orientata verso la zona esplorabile. I bordi liberi delle sagome sono intenzionali.

- `npm test` deve passare.
- I triangoli a una faccia devono comporre solidi chiusi: ogni spigolo percorso una volta in un verso e una nell'altro. Quelli a due facce sono billboard; un pezzo piatto appoggiato a una superficie, come una finestra su un muro, può restare a una faccia. Controlla con `node tools/closed.js MODELLO.TXT`: facce invertite e spigoli condivisi devono essere zero, e ogni bordo aperto va spiegato. Evita le compenetrazioni tra oggetti separati quando basta appoggiarli. Usa superfici di contatto semplici: una faccia piatta parzialmente coperta può costare meno di un raccordo triangolato. Scegli in base alla resa visibile e, quando il dettaglio si ripete, confronta i triangoli dopo il BSP. Anche i pezzi a due facce chiusi, sepolti o appoggiati devono essere zero, e ogni faccia a due lati rimasta va spiegata.
- Verifica visivamente le modifiche alla geometria o al rendering con `tools/render.js`. Per i refactoring confronta le stesse inquadrature prima e dopo: devono restare identiche.
- "Solito reformat, commit e push" significa:
  1. Refactoring se serve: codice morto, import inutilizzati, duplicazioni. I modelli generati devono restare identici (`npm test` lo verifica).
  2. Prettier dell'estensione VS Code su tutti i file supportati:
     ```bash
     node ~/.vscode/extensions/esbenp.prettier-vscode-*/node_modules/prettier/bin/prettier.cjs --write "docs/**/*.{js,html,css}" "test/**/*.js" "tools/**/*.js" README.md AGENTS.md ".claude/**/*.md"
     ```
     Nei file JavaScript lascia una riga vuota prima di ogni funzione e di ogni commento, tranne all'inizio di un blocco, subito dopo un altro commento o dove Prettier non la ammette (tra le variabili di una stessa dichiarazione).
  3. `npm test`.
  4. Commit su `master` e push.
  5. Verifica che il deploy di GitHub Pages sia andato a buon fine (`gh run list`).
- Si lavora direttamente su `master`, quindi ogni commit è subito pubblico. Pubblica solo quando il lavoro è finito e Francesco ha visto e approvato il risultato, oppure quando te lo chiede; a quel punto segui la routine qui sopra senza chiedere altro. Non committare mai passi intermedi, misure o strumenti non ancora usati.
- Quando cambia un TXT già pubblicato, aumenta il suo `?v=` in `docs/src/worlds.js`. I moduli JavaScript sono versionati automaticamente dal deploy.
- Tieni aggiornati i numeri del README (vertici, triangoli, test) quando cambiano.
