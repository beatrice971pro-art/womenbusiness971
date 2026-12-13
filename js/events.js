/* =========================================================
   L'AGENDA — le plus simple : gestion.html › Agenda (sans toucher à ce fichier).
   Un événement modifié, créé ou masqué dans l'outil de gestion prend le pas
   sur ce fichier ; ici, on peut encore modifier ceux jamais touchés dans l'outil.
   Pour chaque événement, le site affiche seulement : la date, le thème
   (titre et sous-titre) et la description (accroche).
   - debut / fin : heure de Guadeloupe, format "AAAA-MM-JJTHH:MM"
   - datePrecise: false + dateTexte : quand la date n'est pas encore fixée
     (le site affiche « Date à préciser » au lieu d'une date).
   - billetterie : lien d'inscription public (HelloAsso…), facultatif.
     Tant qu'il est vide, le site propose une pré-inscription.
   ========================================================= */
window.WB_EVENTS = [
  {
    id: "vision-board",
    type: "Atelier",
    categorie: "developpement",
    titre: "Je me choisis",
    sousTitre: "Poser sa vision et ses objectifs de l'année",
    debut: "2027-01-16T14:00",
    fin: "2027-01-16T18:00",
    accroche: "Posez vos intentions pour l'année, en images, entourée d'autres entrepreneures.",
    billetterie: ""
  },
  {
    id: "brain-apero",
    type: "Afterwork",
    categorie: "reseau",
    titre: "Ti kozé business",
    sousTitre: "Temps de partage et de pause entre femmes",
    debut: "2027-03-25T18:30",
    fin: "2027-03-25T20:00",
    accroche: "Un moment pour souffler, échanger entre entrepreneures et repartir avec de nouvelles idées et de nouveaux contacts.",
    billetterie: ""
  },
  {
    id: "mompreneur",
    type: "Journée",
    categorie: "developpement",
    titre: "Mumpreneur",
    sousTitre: "Vie de famille et vie pro, soins bien-être",
    debut: "2027-05-22T09:30",
    fin: "2027-05-22T16:00",
    accroche: "Une journée d'entraide entre mamans entrepreneures : astuces, outils, réseau et un vrai temps pour soi.",
    billetterie: ""
  },
  {
    id: "conference",
    type: "Conférence",
    categorie: "phare",
    titre: "La Conférence Women Business",
    sousTitre: "Le grand rendez-vous de l'année et son cocktail",
    debut: "2027-06-26T18:30",
    fin: "2027-06-26T22:00",
    accroche: "La 5e édition de la conférence Women Business : témoignages inspirants, échanges et réseautage, suivis d'un cocktail.",
    billetterie: ""
  },
  {
    id: "ia",
    type: "Atelier",
    categorie: "formation",
    titre: "L'IA et l'entrepreneuriat",
    sousTitre: "Des outils concrets pour gagner du temps",
    debut: "2027-09-18T09:00",
    fin: "2027-09-18T13:00",
    accroche: "Un atelier pratique pour gagner du temps avec l'IA, sur un vrai besoin de votre entreprise.",
    billetterie: ""
  },
  {
    id: "octobre-rose",
    type: "En ligne",
    categorie: "bien-etre",
    titre: "Octobre Rose",
    sousTitre: "Entrepreneures et cancer du sein, prévention",
    debut: "2027-10-01T00:00",
    fin: "2027-10-31T23:59",
    datePrecise: false,
    dateTexte: "Date à préciser",
    accroche: "Octobre Rose : parler prévention et dépistage, et de la façon de protéger son activité quand la santé vacille.",
    billetterie: ""
  },
  {
    id: "handicap",
    type: "Atelier",
    categorie: "formation",
    titre: "Entreprendre en situation de handicap",
    sousTitre: "Dispositifs, témoignages et réseau",
    debut: "2027-11-20T09:00",
    fin: "2027-11-20T13:00",
    accroche: "Pendant la Semaine européenne pour l'emploi des personnes handicapées : les dispositifs qui existent, des témoignages et un réseau pour avancer.",
    billetterie: ""
  },
  {
    id: "gala",
    type: "Gala",
    categorie: "phare",
    titre: "Women Business Awards",
    sousTitre: "Gala de charité et remise des trophées",
    debut: "2027-12-01T19:00",
    fin: "2027-12-31T23:00",
    datePrecise: false,
    dateTexte: "Date à venir",
    accroche: "Une soirée de gala au profit d'une cause solidaire, pour célébrer les entrepreneures de l'année et leur remettre leurs trophées.",
    billetterie: ""
  },

  /* ----- Événements passés : gardés pour l'historique des participantes et leurs avis ----- */
  {
    id: "conference-2026",
    type: "Conférence",
    categorie: "phare",
    titre: "Conférence Women Business",
    sousTitre: "4e édition · « Née pour impacter »",
    debut: "2026-10-17T18:30",
    fin: "2026-10-17T22:30",
    accroche: "Le rendez-vous des femmes d'aujourd'hui et de demain, pour échanger, créer des opportunités et avancer ensemble.",
    billetterie: ""
  }
];

window.WB_AWARDS = [
  { titre: "Entrepreneure de l'année", texte: "Pour un parcours et des résultats remarquables." },
  { titre: "Révélation de l'année", texte: "Pour une jeune entreprise prometteuse." },
  { titre: "Prix de l'engagement", texte: "Pour la membre la plus active du réseau." },
  { titre: "Prix de l'innovation", texte: "Pour une idée qui fait bouger les lignes." },
  { titre: "Coup de cœur du public", texte: "Élue par vos votes en ligne." },
  { titre: "Prix d'honneur", texte: "Pour une femme inspirante de Guadeloupe." }
];
