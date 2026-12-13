/* =========================================================
   PROGRAMME 2027 — le plus simple : gestion.html › Agenda (sans toucher à ce fichier).
   Un événement modifié, créé ou masqué dans l'outil de gestion prend le pas
   sur ce fichier ; ici, on peut encore modifier ceux jamais touchés dans l'outil.
   - debut / fin : heure de Guadeloupe, format "AAAA-MM-JJTHH:MM"
   - confirme : passez à true quand le lieu et les intervenantes sont validés.
     Tant que c'est false, le site affiche « à confirmer » et ne publie
     PAS le nom des intervenantes.
   - complet : passez à true pour fermer les inscriptions.
   - datePrecise: false + dateTexte : quand la date n'est pas encore fixée
     (le site affiche « Date à préciser » au lieu d'une date).
   - horaires : false pour ne pas afficher d'heure, ou un texte (« 19 h à 23 h »).
   - billetterie : lien public HelloAsso ou AssoConnect, au TARIF NORMAL.
     Le lien au tarif adhérente ne se met PAS ici (tout le monde pourrait
     le lire) : le bureau le saisit dans Mon espace > Administration,
     et seules les adhérentes le voient.
     Tant que billetterie est vide, le site propose une pré-inscription.
   ========================================================= */
window.WB_EVENTS = [
  {
    id: "vision-board",
    type: "Atelier",
    categorie: "developpement",
    titre: "Je me choisis",
    sousTitre: "Poser sa vision et ses objectifs de l'année",
    debut: "2027-01-16T14:00", fin: "2027-01-16T18:00",
    lieu: "Douce Hibiscus",
    confirme: true, complet: false,
    places: 20,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 15, nonAdherente: 25, inclus: "matériel et collation compris" },
    intervenantes: "Avec Emilie Julisson",
    accroche: "Posez vos intentions pour l'année, en images, entourée d'autres entrepreneures.",
    deroule: [
      ["14 h", "Accueil, café et tour de table : « En 2027, je veux… »"],
      ["14 h 30", "Réflexion guidée par domaine : entreprise, finances, santé, famille, épanouissement"],
      ["15 h 15", "Création du vision board en musique, avec pause collation"],
      ["16 h 45", "Partage des tableaux"],
      ["17 h 30", "Passage à l'action : trois objectifs du trimestre confiés à une binôme"],
      ["17 h 50", "Photos des tableaux et photo de groupe"]
    ],
    offert: "Un carnet « Mes objectifs 2027 », un stylo et la photo de votre tableau en fond d'écran."
  },
  {
    id: "brain-apero",
    type: "Afterwork",
    categorie: "reseau",
    titre: "Ti kozé business",
    sousTitre: "Temps de partage et de pause entre femmes",
    debut: "2027-03-25T18:30", fin: "2027-03-25T20:00",
    lieu: "L'Escale",
    confirme: true, complet: false,
    places: 40,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 25, nonAdherente: 35, inclus: "boisson offerte aux adhérentes" },
    intervenantes: "",
    accroche: "Un moment pour souffler, échanger entre entrepreneures et repartir avec de nouvelles idées et de nouveaux contacts.",
    deroule: [],
    offert: ""
  },
  {
    id: "mompreneur",
    type: "Journée",
    categorie: "developpement",
    titre: "Mumpreneur",
    sousTitre: "Vie de famille et vie pro, soins bien-être",
    debut: "2027-05-22T09:30", fin: "2027-05-22T16:00",
    lieu: "Ti Eden Villa",
    confirme: true, complet: false,
    places: 25,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 40, nonAdherente: 55, inclus: "atelier, déjeuner et soins au choix" },
    intervenantes: "Chaque participante apporte sa pierre à l'édifice",
    accroche: "Une journée d'entraide entre mamans entrepreneures : astuces, outils, réseau et un vrai temps pour soi.",
    preparer: "Venez avec une astuce, un outil ou une habitude qui vous aide à concilier famille et entreprise.",
    deroule: [
      ["9 h 30", "Petit-déjeuner : « Être mumpreneur, pour moi, c'est… »"],
      ["10 h", "Le cercle des pierres : chacune partage son astuce en 2 minutes"],
      ["10 h 45", "Tables d'échange : culpabilité, vacances scolaires, aide qu'on n'ose pas demander"],
      ["12 h", "Déjeuner partagé dans le jardin"],
      ["13 h 30", "Soins bien-être au choix et construire ma semaine idéale"],
      ["15 h", "Le mur d'entraide des mamans"],
      ["15 h 30", "Engagements, cadeau de Fête des mères et photo de groupe"]
    ],
    offert: "Le livret « La boîte à outils des mumpreneurs » et un cadeau de Fête des mères d'une créatrice locale."
  },
  {
    id: "conference",
    type: "Conférence",
    categorie: "phare",
    titre: "La Conférence Women Business",
    sousTitre: "Le grand rendez-vous de l'année et son cocktail",
    debut: "2027-06-26T18:30", fin: "2027-06-26T22:00",
    lieu: "Espace régional",
    confirme: true, complet: false,
    places: 150,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 30, nonAdherente: 45, inclus: "cocktail compris" },
    intervenantes: "Avec Rosy Daily",
    accroche: "La 5e édition de la conférence Women Business : témoignages inspirants, échanges et réseautage, suivis d'un cocktail.",
    deroule: [
      ["18 h 30", "Accueil, badges et visite des stands membres et partenaires"],
      ["19 h", "Ouverture par la présidente"],
      ["19 h 15", "Conférences inspirantes, suivies de questions"],
      ["20 h 45", "Table ronde avec des entrepreneures"],
      ["21 h 15", "Cocktail et réseautage"]
    ],
    offert: "Un tote bag garni d'échantillons et de bons de réduction des membres et partenaires."
  },
  {
    id: "ia",
    type: "Atelier",
    categorie: "formation",
    titre: "L'IA et l'entrepreneuriat",
    sousTitre: "Des outils concrets pour gagner du temps",
    debut: "2027-09-18T09:00", fin: "2027-09-18T13:00",
    lieu: "Les Bonnifieurs",
    confirme: false, complet: false,
    places: 20,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 15, nonAdherente: 25, inclus: "collation et support compris" },
    intervenantes: "",
    accroche: "Un atelier pratique pour gagner du temps avec l'IA, sur un vrai besoin de votre entreprise.",
    preparer: "Apportez votre ordinateur portable (ou à défaut votre téléphone).",
    deroule: [
      ["9 h", "Café et sondage : qui utilise déjà l'IA ?"],
      ["9 h 20", "Comprendre l'IA simplement, les outils gratuits ou peu chers"],
      ["10 h", "Démos : publication réseaux sociaux, mail client, fiche produit, visuel"],
      ["10 h 55", "Atelier pratique sur votre propre activité"],
      ["12 h 10", "Les précautions : RGPD, vérification, droits d'auteur"],
      ["12 h 35", "Mon plan d'action du mois"]
    ],
    offert: "La fiche « 20 questions à poser à l'IA pour mon business » et le support en PDF."
  },
  {
    id: "octobre-rose",
    type: "En ligne",
    categorie: "bien-etre",
    titre: "Octobre Rose",
    sousTitre: "Entrepreneures et cancer du sein, prévention",
    /* date pas encore fixée : le site affiche « Date à préciser » (les dates ci-dessous servent seulement à classer) */
    datePrecise: false, dateTexte: "Date à préciser",
    debut: "2027-10-01T00:00", fin: "2027-10-31T23:59",
    horaires: false,
    lieu: "En direct sur l'Instagram de Women Business",
    confirme: false, complet: false,
    places: 0,
    billetterie: "",
    tarifs: { gratuit: true, inclus: "en ligne et gratuit, sur l'Instagram @women_business_officiel" },
    intervenantes: "Avec Jalylane Maes (à valider)",
    accroche: "Octobre Rose : parler prévention et dépistage, et de la façon de protéger son activité quand la santé vacille.",
    deroule: [],
    offert: ""
  },
  {
    id: "handicap",
    type: "Atelier",
    categorie: "formation",
    titre: "Entreprendre en situation de handicap",
    sousTitre: "Dispositifs, témoignages et réseau",
    debut: "2027-11-20T09:00", fin: "2027-11-20T13:00",
    lieu: "Lieu à venir",
    confirme: false, complet: false,
    places: 30,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { gratuit: true, inclus: "gratuit sous réserve de financement, sinon 10 €" },
    intervenantes: "Avec Kristina et Mme Filomin (à valider)",
    accroche: "Pendant la Semaine européenne pour l'emploi des personnes handicapées : les dispositifs qui existent, des témoignages et un réseau pour avancer.",
    deroule: [
      ["9 h", "Accueil et présentation de la matinée"],
      ["9 h 30", "Témoignage d'ouverture : faire de son handicap une force"],
      ["10 h 10", "Table ronde d'entrepreneures, handicap visible ou invisible"],
      ["11 h 15", "Les dispositifs et aides à la création d'entreprise"],
      ["12 h", "Échanges en petits groupes"],
      ["12 h 45", "Remise de la fiche des contacts utiles"]
    ],
    offert: "La fiche des contacts utiles et une collation offerte."
  },
  {
    id: "gala",
    type: "Gala",
    categorie: "phare",
    titre: "Women Business Awards",
    sousTitre: "Gala de charité et remise des trophées",
    /* date pas encore fixée : le site affiche « Date à venir » (les dates ci-dessous servent seulement à classer) */
    datePrecise: false, dateTexte: "Date à venir",
    debut: "2027-12-01T19:00", fin: "2027-12-31T23:00",
    horaires: "19 h à 23 h",
    lieu: "Lieu à venir",
    confirme: false, complet: false,
    places: 120,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 75, nonAdherente: 95, inclus: "cocktail dînatoire compris · table entreprise de 10 places : 800 €" },
    intervenantes: "",
    accroche: "Une soirée de gala au profit d'une cause solidaire, pour célébrer les entrepreneures de l'année et leur remettre leurs trophées.",
    dressCode: "Tenue de soirée, avec une touche de madras ou de doré.",
    deroule: [
      ["19 h", "Accueil, tapis rouge et photocall"],
      ["20 h", "Ouverture et vidéo bilan de l'année"],
      ["20 h 30", "Cocktail dînatoire et remise des trophées"],
      ["22 h 30", "Annonce de la saison 2028"]
    ],
    offert: "Un sac cadeau des sponsors et votre photo du photocall."
  },

  /* ----- Événements passés : on les garde pour l'historique des participantes et leurs avis ----- */
  {
    id: "conference-2026",
    type: "Conférence",
    categorie: "phare",
    titre: "Conférence Women Business",
    sousTitre: "4e édition · « Née pour impacter »",
    debut: "2026-10-17T18:30", fin: "2026-10-17T22:30",
    lieu: "Le Sensoriel, Baie-Mahault",
    confirme: true, complet: false,
    places: 0,
    billetterie: "",
    tarifs: { surInvitation: true, inclus: "événement privé, sur invitation" },
    intervenantes: "Avec Audrey Cornelie et Dolla",
    accroche: "Le rendez-vous des femmes d'aujourd'hui et de demain, pour échanger, créer des opportunités et avancer ensemble.",
    deroule: [],
    offert: ""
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
