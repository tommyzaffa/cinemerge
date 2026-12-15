# CINEMERGE

Sito one-page di CINEMERGE: **https://cinemerge.mergefestival.ch**
HTML, CSS e JavaScript statici, senza build, pubblicati con GitHub Pages.

## Aggiornare il programma (ogni mese)

Si modifica un solo file: `assets/js/programma.js`.

1. Aggiungi un blocco `{ ... }` per ogni proiezione: data, ora, titolo, regia, anno, sinossi e la particolarità della serata (`dopo`).
2. Metti la locandina in `assets/img/film/`, verticale 2:3 (es. 780×1170, `.webp` o `.jpg`), e scrivi il percorso in `locandina`.
3. Fatto. Il sito sceglie da solo il **prossimo film** in base alla data di oggi e mostra il **programma del mese** di quella proiezione. I film già passati appaiono come "Proiettato".

Le proiezioni vecchie si possono lasciare nel file oppure cancellare.

### Provare il sito come se fosse un altro giorno

Aggiungi `?oggi=AAAA-MM-GG` all'indirizzo, per esempio:
`https://cinemerge.mergefestival.ch/?oggi=2027-01-19`

## Anteprima in locale

```bash
python3 -m http.server 4173
```

Poi apri http://localhost:4173

## Struttura

```
index.html                 pagina principale
privacy.html, termini.html note legali (testo modificabile direttamente)
assets/css/style.css       stile (colori del brand in :root)
assets/js/programma.js     dati delle proiezioni  ← da aggiornare
assets/js/main.js          animazioni e logica
assets/img/                foto del Cine…ma, locandine, immagine social
assets/brand/              logo CINEMERGE in SVG
favicon.svg, *.png         icone
CNAME                      dominio per GitHub Pages
```

Le cartelle `img/` e `img brand/` contengono gli originali (HEIC, ecc.) e sono escluse da git tramite `.gitignore`.

In `index.html` (e per `style.css` anche in `privacy.html` e `termini.html`) gli indirizzi di `style.css` e `main.js` finiscono con `?v=…` (un'impronta del contenuto):
se si modifica uno dei due file va cambiato anche quel valore, altrimenti i browser (Safari in particolare)
possono tenere in cache la versione vecchia insieme alla pagina nuova. Per esempio:

```bash
md5 -q assets/js/main.js | cut -c1-8
```

Le pagine legali hanno una copia del footer di `index.html`: se lo si cambia, va aggiornato anche lì.


## Colori

| | |
|---|---|
| Viola | `#4E2B93` |
| Giallo | `#FFCC00` |
| Crema | `#FFF8EB` |

Font: Archivo (Google Fonts).

## Dominio

DNS di `mergefestival.ch`: record `CNAME` con nome `cinemerge` e valore `<utente-github>.github.io`.
Su GitHub: Settings → Pages → Custom domain `cinemerge.mergefestival.ch` → Enforce HTTPS.
