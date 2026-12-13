# Graphic Engine 6.4

[Esplora Neravia · La città dell’eclissi](https://frank0101.github.io/Graphic-Engine/)

Nel 2003 Francesco Cossu, ancora alle superiori, scrisse un motore 3D in QBasic.
In `Engine61.bas` c’erano le tabelle dei seni e dei coseni, la proiezione
prospettica, il calcolo delle facce visibili e persino un algoritmo di
illuminazione soprannominato _Cossu Shading_. Per riempire i triangoli sullo
schermo il programma chiamava una libreria esterna, `Future.Bi`.

Nel 2026, riaprendo i sorgenti, mancava proprio quella libreria.
Il primo passo è stato ricostruirne le funzioni di disegno su Canvas e
tradurre le routine BASIC in JavaScript. Poi è arrivato un faro. E una volta
aggiunti i comandi in prima persona, è venuta voglia di camminare per una città.

## Quanto si può fare a mano?

La regola del progetto è lasciare al motore il lavoro di capire **che cosa
disegnare, dove e in quale ordine**. Si può seguire il viaggio di un triangolo
dal file di testo fino allo schermo leggendo quattro file.

1. [main.js](docs/src/main.js) muove la telecamera e trasforma i punti della città.
2. [engine.js](docs/src/engine.js) conserva nomi e commenti del BASIC.
   `CheckRange` segnala i punti fuori campo, `Conversione` proietta i vertici
   e `PoliCull` determina quali facce mostrano il dorso. Si ritrovano anche
   la precisione `SINGLE` in passaggi chiave e l’arrotondamento al pari.
3. [bsp.js](docs/src/bsp.js) suddivide la scena statica una volta al caricamento.
   Nel 2003 `CreateBuffer` ordinava i triangoli per profondità media con un
   insertion sort. Camminando tra edifici vicini, due facciate potevano
   scambiarsi di posto sullo schermo. Ora il motore visita l’albero BSP
   dal fondo verso l’osservatore. Rimane il principio del pittore.
   Il clipping geometrico ritaglia i triangoli a cavallo dei piani vicino
   e lontano, così una parete può restare visibile anche quando un vertice
   passa dietro la telecamera.
4. [future.js](docs/src/future.js) riceve triangoli **già proiettati e ordinati**.
   WebGL accelera il riempimento in 2D. Tutti i vertici arrivano allo shader
   con la stessa profondità. Il contesto nasce con `depth: false`, il depth test
   e il culling hardware sono disabilitati. Se WebGL manca, una routine
   software riempie ciascun triangolo riga per riga su Canvas.

La 6.4 usa colori piatti, senza texture, Z-buffer o illuminazione dinamica.
Il modello [NERAVIA.TXT](docs/models/NERAVIA.TXT) contiene 26.343 vertici
e 25.951 triangoli. Le suddivisioni del BSP portano il totale a 45.486
triangoli prima della selezione delle facce visibili.

## A spasso per Neravia

Usa **WASD** per muoverti, **le frecce** per guardarti intorno, **Shift**
per correre ed **Esc** per mettere in pausa e riprendere. La telecamera
attraversa liberamente gli edifici.

Per eseguire il progetto in locale, dalla radice del repository avvia

```sh
python3 -m http.server 8000 --directory docs
```

Apri [localhost:8000](http://localhost:8000/). Il server locale permette al
browser di caricare i moduli e il modello TXT anche senza connessione a Internet.
Non ci sono dipendenze da installare.

## Test e pubblicazione

Con Node.js 22 o successivo, esegui `node --test`. I test verificano
l’arrotondamento, la costruzione del BSP di Neravia e il clipping su entrambi
i piani di profondità.

A ogni push su `master`, [GitHub Actions](.github/workflows/deploy.yml)
esegue i test e pubblica la cartella `docs/` su GitHub Pages se passano.
Il workflow può anche essere avviato manualmente dalla scheda Actions.
