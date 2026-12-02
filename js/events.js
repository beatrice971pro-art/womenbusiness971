/* =========================================================
   PROGRAMME 2027 — modifiez ce fichier pour mettre l'agenda à jour.
   - debut / fin : heure de Guadeloupe, format "AAAA-MM-JJTHH:MM"
   - confirme : passez à true quand le lieu et les intervenantes sont validés.
     Tant que c'est false, le site affiche « à confirmer » et ne publie
     PAS le nom des intervenantes.
   - complet : passez à true pour fermer les inscriptions.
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
    titre: "Vision et objectifs 2027",
    sousTitre: "Atelier vision board",
    debut: "2027-01-16T09:00", fin: "2027-01-16T13:00",
    lieu: "Taonaba, Les Abymes",
    confirme: false, complet: false,
    places: 20,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 15, nonAdherente: 25, inclus: "matériel et collation compris" },
    intervenantes: "Coach en développement personnel",
    accroche: "Posez vos intentions pour l'année, en images, entourée d'autres entrepreneures.",
    deroule: [
      ["9 h", "Accueil, café et tour de table : « En 2027, je veux… »"],
      ["9 h 30", "Réflexion guidée par domaine : entreprise, finances, santé, famille, épanouissement"],
      ["10 h 15", "Création du vision board en musique, avec pause collation"],
      ["11 h 45", "Partage des tableaux"],
      ["12 h 30", "Passage à l'action : trois objectifs du trimestre confiés à une binôme"],
      ["12 h 50", "Photos des tableaux et photo de groupe"]
    ],
    offert: "Un carnet « Mes objectifs 2027 », un stylo et la photo de votre tableau en fond d'écran."
  },
  {
    id: "brain-apero",
    type: "Afterwork",
    categorie: "reseau",
    titre: "Brain Apéro Ti Kozé Business",
    sousTitre: "Le leadership féminin",
    debut: "2027-03-20T17:00", fin: "2027-03-20T21:00",
    lieu: "Rooftop L'Escale",
    confirme: false, complet: false,
    places: 40,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 25, nonAdherente: 35, inclus: "apéro dînatoire compris" },
    intervenantes: "",
    accroche: "Un talk-show, des tables de kozé et du réseautage au coucher du soleil.",
    deroule: [
      ["17 h", "Accueil et cartes à questions pour briser la glace"],
      ["17 h 30", "Le ti kozé : talk-show avec nos invitées, la salle intervient"],
      ["18 h 30", "Tables de kozé : oser prendre sa place, diriger sans s'épuiser, le syndrome de l'imposteur, déléguer, leadership à la guadeloupéenne"],
      ["19 h 30", "Le mot de la fin et ouverture de la billetterie de la conférence"],
      ["19 h 50", "Réseautage et apéro dînatoire aux saveurs locales"]
    ],
    offert: "Une boisson de bienvenue, votre carte à questions et un passage au photocall Women Business."
  },
  {
    id: "mompreneur",
    type: "Journée",
    categorie: "developpement",
    titre: "Mom'preneur",
    sousTitre: "Concilier vie de famille et vie pro",
    debut: "2027-05-22T09:00", fin: "2027-05-22T16:00",
    lieu: "Villa Ti Eden, Saint-François",
    confirme: false, complet: false,
    places: 25,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 40, nonAdherente: 55, inclus: "petit-déjeuner et déjeuner compris" },
    intervenantes: "Chaque participante apporte sa pierre à l'édifice",
    accroche: "Une journée d'entraide entre mamans entrepreneures : astuces, outils et réseau.",
    preparer: "Venez avec une astuce, un outil ou une habitude qui vous aide à concilier famille et entreprise.",
    deroule: [
      ["9 h", "Petit-déjeuner : « Être mom'preneur, pour moi, c'est… »"],
      ["9 h 30", "Le cercle des pierres : chacune partage son astuce en 2 minutes"],
      ["10 h 30", "Tables d'échange : culpabilité, vacances scolaires, aide qu'on n'ose pas demander"],
      ["12 h", "Déjeuner partagé dans le jardin"],
      ["13 h 30", "Construire ma semaine idéale"],
      ["14 h 30", "Le mur d'entraide des mamans"],
      ["15 h 15", "Engagements, cadeau de Fête des mères et photo de groupe"]
    ],
    offert: "Le livret « La boîte à outils des mom'preneurs », un cadeau de Fête des mères d'une créatrice locale."
  },
  {
    id: "conference",
    type: "Conférence",
    categorie: "phare",
    titre: "Grande conférence Women Business",
    sousTitre: "5e édition",
    debut: "2027-06-19T18:30", fin: "2027-06-19T22:30",
    lieu: "WTC ou Espace régional du Raizet",
    confirme: false, complet: false,
    places: 150,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 30, nonAdherente: 45, inclus: "cocktail dînatoire compris" },
    intervenantes: "",
    accroche: "Le rendez-vous phare de l'année : conférences, table ronde, pitchs et vote du public.",
    deroule: [
      ["18 h 30", "Accueil, badges et visite des stands membres et partenaires"],
      ["19 h", "Ouverture par la présidente"],
      ["19 h 15", "Deux conférences inspirantes, suivies de questions"],
      ["20 h 45", "Table ronde avec une entrepreneure locale"],
      ["21 h 15", "Pitchs : 4 entrepreneures, 3 minutes chacune, vote du public"],
      ["21 h 35", "Prix du public et photo de groupe"],
      ["21 h 45", "Cocktail dînatoire et réseautage"]
    ],
    offert: "Un tote bag garni d'échantillons et de bons de réduction des membres et partenaires."
  },
  {
    id: "ia",
    type: "Atelier",
    categorie: "formation",
    titre: "L'IA et l'entrepreneuriat",
    sousTitre: "Se former à l'IA pour son business",
    debut: "2027-09-18T09:00", fin: "2027-09-18T13:00",
    lieu: "Colin's Business",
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
    type: "Journée",
    categorie: "bien-etre",
    titre: "Entreprendre en rose",
    sousTitre: "Prendre soin de soi pour faire grandir son entreprise",
    debut: "2027-10-16T09:00", fin: "2027-10-16T17:00",
    lieu: "Domaine de Saint-François",
    confirme: false, complet: false,
    places: 30,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 45, nonAdherente: 60, inclus: "déjeuner et soins compris, 5 € reversés à l'association Amazone" },
    intervenantes: "",
    accroche: "Octobre Rose : prendre soin de soi, c'est aussi prendre soin de son entreprise.",
    deroule: [
      ["9 h", "Accueil en rose et petit-déjeuner"],
      ["9 h 30", "Prendre soin de soi quand on dirige une entreprise"],
      ["10 h 30", "Prévenir : information sur le dépistage et témoignage"],
      ["11 h", "Massages, soins du visage, manucure, sophrologie"],
      ["12 h 30", "Déjeuner sain"],
      ["13 h 45", "Yoga doux en extérieur"],
      ["14 h 45", "Protéger son activité : prévoyance, assurance, relais"],
      ["16 h 30", "Photo en rose et remise du don"]
    ],
    offert: "Une trousse bien-être de cosmétiques locaux et un bon de réduction chez une praticienne membre."
  },
  {
    id: "handicap",
    type: "Atelier",
    categorie: "formation",
    titre: "Femme, entrepreneure et en situation de handicap",
    sousTitre: "Témoignages et aides concrètes",
    debut: "2027-11-20T09:00", fin: "2027-11-20T13:00",
    lieu: "Taonaba, Les Abymes",
    confirme: false, complet: false,
    places: 30,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { gratuit: true, inclus: "gratuit sous réserve de financement, sinon 10 €" },
    intervenantes: "Avec des conseillères Agefiph et Cap emploi",
    accroche: "Pendant la Semaine européenne pour l'emploi des personnes handicapées.",
    deroule: [
      ["9 h", "Accueil et présentation de la matinée"],
      ["9 h 30", "Témoignage d'ouverture : faire de son handicap une force"],
      ["10 h 10", "Table ronde d'entrepreneures, handicap visible ou invisible"],
      ["11 h 15", "Les aides concrètes à la création d'entreprise"],
      ["12 h", "Échanges en petits groupes avec les conseillères"],
      ["12 h 45", "Remise de la fiche des contacts utiles"]
    ],
    accessibilite: "Salle de plain-pied, stationnement réservé, supports en gros caractères.",
    offert: "La fiche des contacts utiles et une collation offerte."
  },
  {
    id: "gala",
    type: "Gala",
    categorie: "phare",
    titre: "Women Business Awards",
    sousTitre: "Soirée de gala",
    debut: "2027-12-11T19:00", fin: "2027-12-12T01:00",
    lieu: "Gosier ou Petit-Bourg",
    confirme: false, complet: false,
    places: 120,
    billetterie: "", // lien HelloAsso ou AssoConnect au tarif normal (à compléter)
    tarifs: { adherente: 75, nonAdherente: 95, inclus: "dîner compris · table entreprise de 10 places : 800 €" },
    intervenantes: "",
    accroche: "Tapis rouge, dîner et remise des trophées pour célébrer les entrepreneures de l'année.",
    dressCode: "Tenue de soirée, avec une touche de madras ou de doré.",
    deroule: [
      ["19 h", "Cocktail, tapis rouge et photocall"],
      ["20 h", "Ouverture et vidéo bilan de l'année"],
      ["20 h 30", "Dîner et remise des trophées"],
      ["22 h 30", "Annonce de la saison 2028"],
      ["22 h 45", "Soirée dansante"]
    ],
    offert: "Un sac cadeau des sponsors et votre photo du photocall imprimée sur place."
  },

  /* ----- Événements passés : on les garde pour l'historique des participantes et leurs avis ----- */
  {
    id: "conference-2026",
    type: "Conférence",
    categorie: "phare",
    titre: "Conférence Women Business",
    sousTitre: "4e édition · « Née pour impacter »",
    debut: "2026-10-17T00:00", fin: "2026-10-17T23:59",
    horaires: false, // heure non renseignée : le site n'affiche pas d'horaire
    lieu: "Le Sensoriel, Baie-Mahault",
    confirme: true, complet: false,
    places: 0,
    billetterie: "",
    tarifs: { surInvitation: true, inclus: "événement privé, sur invitation" },
    intervenantes: "",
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
