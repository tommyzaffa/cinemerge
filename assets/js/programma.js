/*
  CINEMERGE — programma delle proiezioni
  ---------------------------------------------------------------
  Per aggiornare il sito basta modificare questo file.

  Ogni proiezione è un blocco { ... } dentro "proiezioni".
  - data:       "AAAA-MM-GG" (sempre un lunedì)
  - ora:        "HH:MM"
  - locandina:  immagine verticale 2:3 in assets/img/film/
  - dopo:       la particolarità della serata (cibo, drink, ospite…)
      tipo:   etichetta breve, es. "Da bere", "Da mangiare", "Ospite in sala"
      titolo: frase breve
      testo:  una o due righe di dettaglio

  Il sito sceglie da solo il "prossimo film" in base alla data di oggi
  e mostra il programma del mese di quella proiezione.
*/
window.CINEMERGE = {
  luogo: "Cine…ma, Via San Gottardo 119, 6596 Gordola",
  sito: "https://cinemerge.mergefestival.ch",

  proiezioni: [
    {
      data: "2027-01-11",
      ora: "20:00",
      titolo: "Il grande Lebowski",
      originale: "The Big Lebowski",
      regia: "Joel ed Ethan Coen",
      anno: 1998,
      paese: "USA",
      durata: 117,
      locandina: "assets/img/film/lebowski.webp",
      sinossi:
        "Los Angeles, inizio anni Novanta. Jeffrey Lebowski, detto Drugo, chiede alla vita solo il bowling e un tappeto che dia un tono all'ambiente. Uno scambio di persona con un milionario omonimo lo trascina in un rapimento che non ha nessuna voglia di risolvere.",
      dopo: {
        tipo: "Da bere",
        titolo: "White Russian per tutti",
        testo: "Il drink del Drugo, anche in versione analcolica. Accappatoio facoltativo."
      }
    },
    {
      data: "2027-01-18",
      ora: "20:00",
      titolo: "Una separazione",
      originale: "Jodaeiye Nader az Simin",
      regia: "Asghar Farhadi",
      anno: 2011,
      paese: "Iran",
      durata: 123,
      locandina: "assets/img/film/una-separazione.webp",
      sinossi:
        "Teheran. Simin vuole lasciare il Paese con la figlia, Nader vuole restare ad accudire il padre malato. Una separazione diventa un caso giudiziario in cui nessuno ha del tutto torto. Orso d'oro a Berlino e Oscar al miglior film straniero.",
      dopo: {
        tipo: "Da mangiare",
        titolo: "Tè persiano e dolci iraniani",
        testo: "Tè al cardamomo, datteri e dolci della tradizione persiana, per restare ancora un po' a Teheran."
      }
    },
    {
      data: "2027-01-25",
      ora: "20:00",
      titolo: "Je tu il elle",
      regia: "Chantal Akerman",
      anno: 1974,
      paese: "Belgio, Francia",
      durata: 86,
      locandina: "assets/img/film/je-tu-il-elle.webp",
      sinossi:
        "Una giovane donna chiusa in una stanza sposta i mobili, scrive lettere e mangia zucchero dal sacchetto. Poi esce, accetta un passaggio da un camionista e raggiunge un'ex amante. Il primo lungometraggio di Chantal Akerman, che ne è anche la protagonista.",
      dopo: {
        tipo: "Ospite in sala",
        titolo: "Incontro su Chantal Akerman",
        testo: "Una critica cinematografica ci accompagna nel cinema di Akerman. Al bar, zucchero a volontà: chi vedrà il film capirà."
      }
    }
  ]
};
