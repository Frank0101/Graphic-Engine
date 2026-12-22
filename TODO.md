# Punti aperti

I punti rimandati a più avanti. Aggiungine uno quando si decide di vederlo dopo; toglilo quando è fatto o quando si decide di lasciarlo perdere.

## save() e diagnostica

- **Compenetrazioni parziali.** Sotto il 99% di copertura un pezzo che entra in un altro non viene segnalato, e le sue parti nascoste restano nel TXT. Da decidere se segnalarle, come trattare un triangolo coperto da più solidi insieme e se toglierlo: il controllo con più solidi costava circa 8 s su Brumalia, la rimozione 140 s. Esempi: le statue della galleria dei re di Auréval tagliate a metà dai contrafforti della facciata; i candelabri della navata di Auréval piantati nella base dei pilastri, visti solo perché una candela intera, sepolta, risultava tra i `pezzi nascosti`.
- **Facce sepolte.** La rimozione delle facce nascoste dove i solidi si compenetrano (basi dei camini nei tetti, plinti nei muri) è sospesa. Coperchi virtuali, unione CSG e test a raggi sono già stati provati e scartati.
- **`aperti` lontano dalla causa.** Un bordo aperto può comparire lontano dal punto in cui il generatore ha lasciato il pezzo aperto. Né dice perché il pezzo vicino non lo chiude: ad Auréval l'apertura sotto un abbaino stava in parte sul sottogronda e in parte dentro la casa, e risultava solo come 144 `aperti`. Nel nuovo Albaris un solo errore di contatto sotto la terrazza della basilica ha prodotto 250 `aperti` su ciò che le stava sopra (basilica, pinnacoli, statue), e il gruppo più grande indicava i pinnacoli invece della causa.
- **Sovrapposizioni su piani ruotati.** `overlaps` raggruppa le facce per piano arrotondando normale e distanza: facce complanari ruotate possono finire in gruppi diversi e sfuggire. Ad Auréval, degli archi rampanti dell'abside solo il segmento allineato agli assi risultava `sovrapposto` al muro.
- **Pezzi appoggiati a muri ruotati.** Con le coordinate scritte a 4 decimali, un pezzo il cui retro aperto poggia esattamente su un muro ruotato può risultare non chiuso: nel nuovo Albaris lesene, cornici e mensole delle case ruotate davano 3.333 `aperti` e diversi `quasi chiusi` al 99%, finché l'agente non ha fatto entrare il retro di 3 cm nel muro. La planarità delle aperture e il lato da cui sta il pezzo ora tollerano la precisione scritta, quindi gli abbaini ruotati possono restare aperti nel tetto. La causa probabile dei casi rimasti è `contactTolerance` in `solids.js` (1e-10), usata per il contatto con le facce di appoggio. Lo stesso valore decide quali facce sono nascoste e vengono tolte: allargarlo può eliminare facce visibili, quindi vanno separati i due usi e ricontrollati i risultati su tutti i mondi.
- **Aperture ad anello.** Un pezzo aperto su un anello, come le rovine delle capanne di Nuraxi appoggiate al terreno (56 `pezzi non chiusi`, «apertura con un foro»), non viene mai certificato: le chiusure dell'analisi coprono un contorno alla volta e non sanno descrivere un foro. Da valutare se trattare il foro sottraendolo alla chiusura esterna.
- **Fogli che chiudono un volume.** Una superficie a due facce non conta come chiusura: un pezzo aperto coperto solo da un foglio non diventa un solido, anche quando nessun punto esplorabile ne vede l'interno. Esempio: le case di Neravia con le falde del tetto a due facce, come erano prima del 15 dicembre (commit `3eddf50`), dove la falda passa sopra il cornicione senza spigoli in comune con i muri. Anche il sottotetto della navata di Auréval, chiuso dalla volta a due facce, dai riempimenti sopra le campate e dal tetto: riconoscendolo, il dorso della volta e il retro dei riempimenti potrebbero diventare a una faccia. Da valutare se `save()` può riconoscere questi casi.
- **Aperture non piane.** `save()` chiude solo aperture piane: un pezzo aperto su due facce vicine, come una navata laterale aperta sotto sul terreno e di lato contro la navata, ha un'unica apertura piegata a L e non viene certificato (`pezzi non chiusi`). Da valutare se dividere l'apertura lungo lo spigolo e chiudere ogni parte sul suo piano.
- **`background()`.** Toglie i pezzi dai controlli dei solidi. Sostituirlo con un indicatore stretto e verificato, dopo aver misurato i suoi usi in ogni mondo. Esempio: in Umbra la fascia sotto l'ombra, l'immagine della faccia inferiore del disco, è a una faccia dentro `background()`; ci si può girare dietro e da lì sparisce, ma `save()` non lo dice.

## Mondi e skill

- **Agenti sui mondi.** Far migliorare ogni mondo a un agente con avvisi e INFO di `save()` e raccogliere le difficoltà con messaggi, strumenti e skill. Su Neravia l'agente ha girato tre volte e le sue difficoltà sono state risolte negli strumenti, ma le sue modifiche al generatore non sono state applicate: da rifare insieme ai giri sugli altri mondi, decidendo se la fascia d'oro sul retro dei ponti va resa visibile.
- **Neravia, osservazioni di modellazione.** La terza barca del canale trasversale (x = 19,2) poggia per circa 5 m sul selciato dell'attraversamento; le colonne del padiglione hanno il centro sul bordo del gradino più alto e sporgono per metà nel vuoto; il cornicione delle case potrebbe essere una lastra unica che sporge, come sul ponte, e la gronda una falda unica a due facce (vedi «Fogli che chiudono un volume»).
- **Vespro, osservazioni di modellazione.** Il cespuglio più alto in (−5,66; 2,81) buca il tetto della casa a (−7,2; 1,05) e ne esce di circa 0,9 m: da togliere o spostare. I timpani delle case sono a due facce come le falde, anche se il loro lato interno si vede solo dal sottotetto chiuso: dovrebbe emergere da `save()` quando riconoscerà i volumi chiusi da fogli (vedi «Fogli che chiudono un volume»), non da una correzione a mano.
- **Illuminazione statica.** Formalizzare nella skill la luce cotta nei colori: sorgenti, rapporto con i modi VSolid/VLight/VShade del motore, eventuale funzione comune in `model.js`.
- **Convenzioni dei mondi.** Percorso di uscita dei generatori per i TXT di prova, telecamera, cavità sigillate, revisione dei generatori con le nuove INFO.

## Motore e demo

- **Fisica della telecamera.** Fermarsi contro i solidi e camminare sui pavimenti con la gravità, ad esempio per scendere le scale della terrazza di Aryan. Eviterebbe anche di vedere i buchi entrando nei muri, come nelle torri di Nuraxi o nel disco di Umbra.
- **LOD.** Livelli di dettaglio, da discutere più avanti.

## Lingua

- **Testi nuovi in inglese.** Restano in italiano solo i testi del 2003: i commenti originali del BASIC in `engine.js` e `light.js` e i nomi originali di routine e variabili. Da portare in inglese: README, AGENTS.md (che oggi prescrive l'italiano per README e demo), la skill `new-world`, questo file, i messaggi degli strumenti (report di `save()` con livelli e categorie, aiuto ed errori dei comandi) e i test che li controllano. Per la demo (interfaccia, sottotitoli dei mondi, errori del motore) è da decidere. Da fare dopo il giro degli agenti su Neravia, che usa i testi attuali, e prima dei giri sugli altri mondi.

## Routine

- **Tempi.** Non aspettare la fine del deploy a ogni pubblicazione; durante il lavoro eseguire solo i test del modulo toccato. Rivedere il tempo di generazione di Albaris, il mondo più lento.
