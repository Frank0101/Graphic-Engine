# Graphic Engine

Porting ed evoluzione del motore 3D che Francesco ha scritto in QBasic nel 2003 (Engine 6.1). I sorgenti originali sono in [OldSources](https://github.com/Frank0101/OldSources/tree/master/QBasic/Engine61): consultali quando una scelta riguarda il comportamento originale.

## Lingua

- Rispondi sempre in italiano.
- README e testi della demo in italiano. Commenti nel nuovo codice e messaggi di commit in inglese.
- I commenti originali del BASIC (`' ...`) restano in italiano, con i nomi originali di variabili e routine.
- Nomi di file e cartelle in inglese. Nel codice, dove un concetto corrisponde a una routine o a una variabile di `Engine61.bas`, usa il suo nome originale con le maiuscole originali (`Punti`, `ColorR`, `LVettX`, `RotateNorm`, `ReadKey`, `ShowInfo`), come tributo al motore del 2003; il resto è in inglese.

## Filosofia

L'obiettivo è riconoscere ancora il motore del 2003 in ogni evoluzione.

- Nessun motore grafico esterno né libreria 3D. Nessuna dipendenza npm.
- Niente Z-buffer, niente texture, niente algoritmi di illuminazione moderni (Phong e Z-buffer sono stati provati e scartati apposta).
- Geometria, proiezione, visibilità e illuminazione si calcolano sulla CPU. La GPU disegna solo triangoli, linee e punti 2D già proiettati e colorati, nell'ordine deciso dalla CPU.
- Precalcola tutto ciò che è ragionevole, come le tabelle di seni e coseni del 2003.
- Il formato TXT dei modelli resta compatibile con quello originale.
- Conserva gli algoritmi originali (`Conversione`, `PoliCull`, `CheckRange`, `PoliNorm`, `VLight`…) e, quando una routine resta la stessa, il suo stile e i suoi commenti. Si conservano la logica e le formule, non i limiti di QBasic e dell’hardware di allora: i calcoli usano la precisione nativa di JavaScript (`double`) senza imitare `SINGLE`, `INTEGER` o la palette VGA, e i colori si arrotondano una volta sola, quando diventano RGB.
- Prima di allontanarti dal comportamento originale, spiega perché e chiedi conferma. Esempio: la proiezione ora usa coordinate decimali invece che `INTEGER` per eliminare le fessure tra i triangoli.

## Struttura

| Percorso        | Contenuto                                                                                                                                                      |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/`         | La demo pubblicata su GitHub Pages: motore, rasterizzatori e modelli                                                                                           |
| `docs/app/`     | Demo, comandi, navigazione e catalogo dei mondi                                                                                                                |
| `docs/engine/`  | Motore grafico, rasterizzatori e worker BSP                                                                                                                    |
| `docs/worlds/`  | I mondi in formato TXT                                                                                                                                         |
| `tools/`        | Strumenti generici: `model.js` (primitive), `render.js`, `compare.js`, `analyze.js`, `part.js`, `diagnostics.js`, `shell.js`, `solids.js` (verifica e analisi) |
| `tools/worlds/` | Un generatore per ogni mondo, che produce il suo TXT; i dati casuali in `tools/worlds/data/`                                                                   |
| `test/`         | Test del motore in `test/engine/`, degli strumenti in `test/tools/` e modelli di prova in `test/fixtures/`                                                     |
| `TODO.md`       | I punti rimandati a più avanti: aggiungi ogni punto che si decide di vedere dopo, togli quelli fatti                                                           |

Per creare, ampliare o correggere un mondo segui la skill [new-world](.claude/skills/new-world/SKILL.md). Correggi un mondo modificando il suo generatore, mai il TXT a mano.

## Strumenti

Gli script riutilizzabili per costruire, verificare o misurare vanno salvati in `tools/`, non lasciati in cartelle temporanee. Controlla cosa c'è già prima di scriverne uno nuovo. Per sintassi ed esempi di `analyze`, `compare`, `part` e `render` esegui `node tools/<strumento>.js --help`; per i generatori, `node tools/worlds/<mondo>.js --help`.

## Verifiche e pubblicazione

- `npm test` deve passare. Organizza i test per modulo in `test/engine/` e `test/tools/`. Usa fixture sintetiche indipendenti dai mondi pubblicati. In `test/fixtures/`, `geometry.js` prepara dati geometrici, `models.js` costruisce oggetti con le primitive del generatore e `cli.js` esegue i comandi su file temporanei.
- `save()` in `tools/model.js` verifica la geometria prima di scrivere il TXT. La skill `new-world` spiega come leggerne la diagnostica e usarla nei mondi. Per verificare rapidamente questi controlli usa `npm run test:tools`. Mantieni la geometria dei casi di prova in `test/fixtures/models.js` e le aspettative in `test/tools/model.test.js`.
- Quando aggiungi o modifichi una categoria di `save()`, fai che il messaggio riporti ciò che il controllo sa già: il pezzo, le righe del generatore, «con» gli altri pezzi coinvolti, «attorno a» il punto. Il messaggio deve spiegarsi da solo: se una parte va spiegata nella skill, migliora il messaggio invece di aggiungere la spiegazione. Nella tabella della skill elenca le strade possibili, compresa quella di lasciare com'è, e aggiungi un esempio solo se è un caso reale. Sono spunti per l'agente, non obblighi.
- Verifica visivamente le modifiche alla geometria o al rendering con `tools/render.js`. Per i refactoring confronta le stesse inquadrature prima e dopo: devono restare identiche.
- "Solito reformat, commit e push" significa:
  1. Refactoring se serve: codice morto, import inutilizzati, duplicazioni. I refactoring devono preservare la geometria e la resa dei modelli interessati.
  2. Prettier dell'estensione VS Code su tutti i file supportati:
     ```bash
     node ~/.vscode/extensions/esbenp.prettier-vscode-*/node_modules/prettier/bin/prettier.cjs --write "docs/**/*.{js,html,css}" "test/**/*.js" "tools/**/*.js" README.md AGENTS.md TODO.md ".claude/skills/**/*.md"
     ```
     Nei file JavaScript lascia una riga vuota prima di ogni funzione e di ogni commento, tranne all'inizio di un blocco, subito dopo un altro commento o dove Prettier non la ammette (tra le variabili di una stessa dichiarazione).
  3. `npm test`.
  4. Commit su `master` e push.
  5. Verifica che il deploy di GitHub Pages sia andato a buon fine (`gh run list`).
- Si lavora direttamente su `master`, quindi ogni commit è subito pubblico. Pubblica solo quando il lavoro è finito e Francesco ha visto e approvato il risultato, oppure quando te lo chiede; a quel punto segui la routine qui sopra senza chiedere altro. Non committare mai passi intermedi, misure o strumenti non ancora usati.
- Quando cambia un TXT già pubblicato, aumenta il suo `?v=` in `docs/app/worlds.js`. I moduli JavaScript sono versionati automaticamente dal deploy.
- Tieni aggiornati i numeri del README (vertici, triangoli, test) quando cambiano.
