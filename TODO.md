# Punti aperti

I punti rimandati a più avanti. Aggiungine uno quando si decide di vederlo dopo; toglilo quando è fatto o quando si decide di lasciarlo perdere.

## save(): compenetrazioni

- **Casi non segnalati.** `pezzi compenetrati` segnala un pezzo con almeno il 30% del volume dentro altri pezzi. Restano fuori:
  - i pezzi sotto il 30%, come i candelabri della navata di Auréval piantati nella base dei pilastri;
  - due oggetti disegnati dalla stessa riga, come due pini di uno stesso ciclo, che contano come un oggetto solo;
  - un solido disegnato al rovescio, che `save()` gira (`riorientati`) solo dopo questo controllo e quello delle facce interne;
  - ciò che buca un foglio, che non ha volume, come il cespuglio di Vespro che esce da un tetto o la fiamma del lampione che buca il tettuccio del pozzo.
- **Dettagli di `pezzi compenetrati`.** Un cespuglio di 4 coni conta come 4 pezzi.
- **`quasi sepolti` minimi.** Sotto 10 mm² (`leastShown`) un triangolo conta come coperto e viene tolto, ma un residuo di 1 cm² pesa ancora quanto uno di 300. Da valutare l'ordine per residuo e se giudicare la faccia intera invece del triangolo: la base dei merli di Vespro sporge apposta del 10%, ma un suo triangolo è coperto al 99%.
- **Rimozione delle parti nascoste.** Sospesa, sia per le facce nascoste solo in parte (basi dei camini nei tetti, plinti nei muri) sia per i triangoli coperti da più solidi insieme. Coperchi virtuali, unione CSG e test a raggi sono già stati provati e scartati; con più solidi il solo controllo costava circa 8 s su Brumalia, la rimozione 140 s.

## save(): chiusura dei volumi

- **Fogli che chiudono un volume.** Una superficie a due facce non conta come chiusura: un pezzo aperto coperto solo da un foglio non diventa un solido, anche quando nessun punto esplorabile ne vede l'interno. Esempi:
  - le case di Neravia con le falde del tetto a due facce, come erano prima del 15 dicembre (commit `3eddf50`), dove la falda passa sopra il cornicione senza spigoli in comune con i muri;
  - il sottotetto della navata di Auréval, chiuso dalla volta a due facce, dai riempimenti sopra le campate e dal tetto: riconoscendolo, il dorso della volta e il retro dei riempimenti potrebbero diventare a una faccia;
  - le soffitte di Vespro: i timpani potrebbero diventare a una faccia e le nove lucciole chiuse dentro risulterebbero `pezzi nascosti`.

  La regola dovrebbe essere quella del cielo, dove dal 23 dicembre ogni superficie piana può sporgere oltre le pareti e le chiude (`trimShell()` in `solids.js`): oggi una scatola aperta sotto un piano più largo dà 4 `aperti`, mentre sotto una lastra spessa o un piano a filo risulta chiusa. A differenza del cielo, la parte che sporge si vede anche da sotto e deve restare a due facce, come `save()` fa già. Partire da una misura senza cambiare i mondi: quali volumi risulterebbero chiusi, quali avvisi sparirebbero e quali facce verrebbero tolte in più; poi decidere.

- **Aperture ad anello.** Un pezzo aperto su un anello, come le rovine delle capanne di Nuraxi appoggiate al terreno (56 `pezzi non chiusi`, «apertura con un foro»), non viene mai certificato: le chiusure dell'analisi coprono un contorno alla volta e non sanno descrivere un foro. Da valutare se trattare il foro sottraendolo alla chiusura esterna.
- **Aperture non piane.** `save()` chiude solo aperture piane: un pezzo aperto su due facce vicine, come una navata laterale aperta sotto sul terreno e di lato contro la navata, ha un'unica apertura piegata a L e non viene certificato (`pezzi non chiusi`). Da valutare se dividere l'apertura lungo lo spigolo e chiudere ogni parte sul suo piano.

## save(): altri controlli e messaggi

- **`aperti` lontano dalla causa.** Un bordo aperto può comparire lontano dal punto in cui il generatore ha lasciato il pezzo aperto. Né dice perché il pezzo vicino non lo chiude: ad Auréval l'apertura sotto un abbaino stava in parte sul sottogronda e in parte dentro la casa, e risultava solo come 144 `aperti`. Nel nuovo Albaris un solo errore di contatto sotto la terrazza della basilica ha prodotto 250 `aperti` su ciò che le stava sopra (basilica, pinnacoli, statue), e il gruppo più grande indicava i pinnacoli invece della causa.
- **Sovrapposizioni su piani ruotati.** `overlaps` raggruppa le facce per piano arrotondando normale e distanza: facce complanari ruotate possono finire in gruppi diversi e sfuggire. Ad Auréval, degli archi rampanti dell'abside solo il segmento allineato agli assi risultava `sovrapposto` al muro.
- **Quale elemento di un ciclo.** «vespro.js:pyramid ← 515» indica il ciclo che disegna tutti i cespugli, non quale: per trovare la voce in `tools/worlds/data/` l'agente cerca le coordinate a mano. Da valutare il centro in pianta del pezzo o il suo indice nel ciclo.
- **Fogli liberi.** Le 16 lucciole di Vespro vicine a una superficie tornano a ogni verifica tra le `decorazioni staccate`. Da valutare un modo per dichiararle nel generatore o un messaggio che distingua i due casi.

## Mondi e skill

- **Agenti sui mondi.** Far migliorare ogni mondo a un agente con avvisi e INFO di `save()` e raccogliere le difficoltà con messaggi, strumenti e skill. Neravia e Vespro sono serviti da prova: le modifiche degli agenti non sono state applicate e sono da rifare.
- **Neravia.** La terza barca del canale trasversale (x = 19,2) poggia per circa 5 m sul selciato dell'attraversamento; le colonne del padiglione hanno il centro sul bordo del gradino più alto e sporgono per metà nel vuoto; il cornicione delle case potrebbe essere una lastra unica che sporge, come sul ponte, e la gronda una falda unica a due facce, se i fogli chiuderanno i volumi. Da decidere se rendere visibile la fascia d'oro sul retro dei ponti.
- **Vespro.** Cespugli e cipressi stanno dentro case e torri, e alcuni escono dai tetti o da un comignolo. `save()` non segnala il cespuglio in (−5,66; 2,81), che esce di circa 0,9 m dal tetto della casa a (−7,2; 1,05), né il cipresso in (−11,05; 6,41), che attraversa una gronda. Il tronco dell'albero grande (riga 479) parte dentro una casa. Per ognuno decide l'agente se lasciarlo, toglierlo o spostarlo.
- **Illuminazione statica.** Formalizzare nella skill la luce cotta nei colori: sorgenti, rapporto con i modi VSolid/VLight/VShade del motore, eventuale funzione comune in `model.js`.
- **Convenzioni dei mondi.** Telecamera e cavità sigillate.

## Motore e demo

- **Fisica della telecamera.** Fermarsi contro i solidi e camminare sui pavimenti con la gravità, ad esempio per scendere le scale della terrazza di Aryan. Eviterebbe anche di vedere i buchi entrando nei muri, come nelle torri di Nuraxi o nel disco di Umbra.
- **Sfumature in software.** Il rasterizzatore software dimezza circa i fotogrammi rispetto a WebGL (visto su iPhone). In Sfumature `gradient()` in `future.js` percorre tutto il rettangolo attorno al triangolo e per ogni pixel ricalcola da capo il peso dei tre vertici: provare a procedere riga per riga, come `tri()`, sommando a ogni pixel il passo costante del colore. Confrontare immagine e tempi prima e dopo.
- **LOD.** Livelli di dettaglio, da discutere più avanti.

## Lingua

- **Testi nuovi in inglese.** Restano in italiano solo i testi del 2003: i commenti originali del BASIC in `engine.js` e `light.js` e i nomi originali di routine e variabili. Da portare in inglese: README, AGENTS.md (che oggi prescrive l'italiano per README e demo), la skill `new-world`, questo file, i messaggi degli strumenti (report di `save()` con livelli e categorie, aiuto ed errori dei comandi) e i test che li controllano. Per la demo (interfaccia, sottotitoli dei mondi, errori del motore) è da decidere. Da fare dopo il giro degli agenti su Neravia, che usa i testi attuali, e prima dei giri sugli altri mondi.

## Routine

- **Tempi.** Non aspettare la fine del deploy a ogni pubblicazione; durante il lavoro eseguire solo i test del modulo toccato.
- **Velocità di `save()`.** Albaris (circa 9 s) e Flavia (circa 7 s) sono i mondi più lenti. Il tempo che resta è sparso in tante parti piccole. Ottimizzazioni rimandate, dalla più promettente:
  - un albero di ingombri (BVH) al posto della griglia: in Albaris circa metà dei triangoli letti dai cubi è nel cubo giusto ma troppo lontana. Cambierebbe l'ordine di visita, e quindi forse qualche messaggio;
  - le celle in pochi array numerici lunghi invece che in tante liste: letture più veloci e meno lavoro per la garbage collection, che in Albaris pesa circa 1 s. Farlo anche per i triangoli vorrebbe dire riscrivere gran parte di `solids.js` e rendere le formule meno leggibili;
  - celle più fitte solo dove i triangoli sono tanti: servirebbe soprattutto a Nuraxi, per circa 0,5 s. Celle più piccole ovunque sono già state provate: con cubi da 1 m Albaris raddoppia, con celle da 1 m viste dall'alto Nuraxi guadagna 0,5 s ma Albaris e Aryan ne perdono 0,2–0,3.

  Già provato e scartato: in `above()`, saltare subito i triangoli tutti da un lato del punto. Fa guadagnare pochissimo e cambia un messaggio di Albaris.
