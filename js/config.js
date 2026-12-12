/* =========================================================
   CONFIGURATION DU SITE
   Les informations viennent du dossier de sponsoring Women Business.
   Ce qui est marqué  À COMPLÉTER  est encore provisoire.
   ========================================================= */
window.WB_CONFIG = {
  /* Base de données Supabase — projet « sites-clients » (le même que Restaurant L'Express),
     espace « womenbusiness » créé par supabase.sql. Voir LISEZMOI.md.
     La clé « anon public » est faite pour être publique : la sécurité vient des règles de supabase.sql.
     NE JAMAIS mettre ici la clé « service_role » ni la clé « Secret ». */
  supabaseUrl: "https://oyrheihunysjkfgtisle.supabase.co",
  supabaseKey: "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im95cmhlaWh1bnlzamtmZ3Rpc2xlIiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTcwMjgyMDYsImV4cCI6MjExMjYwNDIwNn0.Ep2RmxtHUTrb2zoauZB_YF_QFx5ARuJZycIbFJLWm3Q",
  schema: "womenbusiness",   // l'espace de Women Business dans le projet (ne pas changer)
  /* Adresses où le site utilise la vraie base. Ailleurs (aperçu, fichier ouvert sur l'ordinateur),
     il reste en mode démonstration et n'écrit rien dans la base. */
  domaines: ["women-business971.fr", "beatrice971pro-art.github.io"],

  nom: "Women Business",
  slogan: "Inspirer et former les femmes dans leur parcours entrepreneurial",

  email: "womenbusiness971@gmail.com",
  telephones: ["0690 64 98 87", "0690 72 24 80"],
  instagram: "https://www.instagram.com/women_business_officiel/",
  instagramNom: "@women_business_officiel",
  tiktok: "",            // À COMPLÉTER : lien du compte TikTok
  facebook: "",
  linkedin: "",
  adresse: "Baie-Mahault, Guadeloupe",
  fondation: "27 mai 2024",
  siret: "",             // À COMPLÉTER : n° RNA ou SIRET pour les mentions légales

  // Formulaires : créez un formulaire gratuit sur https://formspree.io
  // et collez son adresse ici. Tant que c'est vide, les formulaires
  // ouvrent la messagerie de la visiteuse avec un e-mail pré-rempli.
  formspree: "",

  // Lien de paiement en ligne de la cotisation (HelloAsso, SumUp…). Vide = masqué.
  paiementAdhesion: "",

  // Dons ponctuels : lien du formulaire de don HelloAsso. Vide = bouton « bientôt disponible ».
  don: "",
  // À COMPLÉTER : passez à true seulement si l'association peut délivrer des reçus fiscaux
  // (association d'intérêt général, à vérifier auprès des impôts) : le site l'annoncera alors.
  recuFiscal: false,

  // À COMPLÉTER : formules d'adhésion (montants provisoires)
  formules: [
    { nom: "Adhérente", prix: "40 €", periode: "par an", pour: "Entrepreneures, porteuses de projet, indépendantes",
      avantages: ["Tarif réduit sur tous les événements", "Accès au réseau d'entraide entre membres", "Mise en avant de votre entreprise sur nos réseaux", "Priorité d'inscription aux ateliers"], vedette: true },
    { nom: "Solidaire", prix: "20 €", periode: "par an", pour: "Étudiantes, jeunes diplômées, demandeuses d'emploi",
      avantages: ["Les mêmes avantages que la formule Adhérente", "Sur simple déclaration, sans justificatif"] },
    { nom: "Bienfaitrice", prix: "dès 80 €", periode: "par an", pour: "Celles et ceux qui veulent soutenir davantage l'association",
      avantages: ["Tous les avantages Adhérente", "Votre nom sur la page des soutiens", "Une invitation au cocktail du gala"] }
  ],

  // Chiffres clés de l'accueil
  chiffres: [
    { valeur: 300, prefixe: "+", suffixe: "", label: "femmes impactées depuis 2024" },
    { valeur: 4, prefixe: "", suffixe: "", label: "éditions de la conférence, dont une en Martinique" },
    { valeur: 3000, prefixe: "+", suffixe: "", label: "abonné·es sur Instagram" },
    { valeur: 500, prefixe: "", suffixe: "", label: "femmes : notre prochain objectif" }
  ],

  // Le conseil d'administration (page L'association)
  // photo : chemin d'une image dans le dossier img/ (vide = initiales) · mantra : sa phrase, affichée entre guillemets (vide = rien)
  // À COMPLÉTER : les photos et les mantras de chacune.
  conseil: [
    { nom: "Johana Alvarade-Mozar", role: "Présidente et fondatrice", photo: "img/johana.jpg", mantra: "",
      bio: "Entrepreneuse engagée, fondatrice de HAIRLY, marque de produits cosmétiques 100 % naturels." },
    { nom: "Mélissa Mozar", role: "Vice-présidente", photo: "", mantra: "", bio: "" },
    { nom: "Idrissa Zonzon", role: "Secrétaire", photo: "", mantra: "", bio: "" },
    { nom: "Ophélie Thérésine", role: "Trésorière", photo: "", mantra: "", bio: "" }
  ],

  // Le bureau et ses commissions (page L'association). La rubrique reste cachée tant que la liste est vide.
  // À COMPLÉTER, sur ce modèle :
  //   { nom: "Communication", mission: "Réseaux sociaux, visuels, relations presse", responsable: "Prénom Nom", membres: ["Prénom Nom", "Prénom Nom"] },
  commissions: [],

  // Les éditions de la conférence
  editions: [
    { num: "1re", date: "12 avril 2024", lieu: "Jarry", photo: "img/conf-2024-panel.jpg",
      texte: "La toute première conférence Women Business.", panel: "Avec Nutella Dolce (influenceuse), Émily Lapuly (MUA) et Bénédicte Baker (rédactrice en chef et animatrice)." },
    { num: "2e", date: "30 novembre 2024", lieu: "Martinique", photo: "img/conf-2024-martinique.jpg",
      texte: "Women Business traverse le canal pour sa première édition hors de Guadeloupe.", panel: "Avec Melissa Brownie (influenceuse), Célia Doris Minatchy, Fadila B., Linda N., Marie O-L. et Bénédicte Baker (animatrice)." },
    { num: "3e", date: "18 octobre 2025", lieu: "Petit-Bourg", photo: "img/conf-2025-groupe.jpg",
      texte: "Animée par Danitzia Logis, directrice artistique de Creola Mag et de Mango Butter.", panel: "Avec Yvelise Rubrice (décoration d'intérieur), Milène Paul (accompagnement des femmes) et Marydza Mulciba alias Miss Z (artiste et autrice)." },
    { num: "4e", date: "17 octobre 2026", lieu: "Le Sensoriel, Baie-Mahault", photo: "",
      texte: "Sur le thème « Née pour impacter », de 18 h 30 à 22 h 30, un événement privé sur invitation.", panel: "Avec Audrey Cornelie et Dolla." },
    { num: "5e", date: "26 juin 2027", lieu: "Espace régional", photo: "", a_venir: true,
      texte: "La prochaine grande conférence : conférencières, table ronde, pitchs et vote du public.", panel: "" }
  ],

  // Galerie photo (accueil)
  galerie: [
    { src: "img/conf-2024-panel.jpg", legende: "Conférence Women Business, Jarry, avril 2024", forme: "wide" },
    { src: "img/conf-2025-animation.jpg", legende: "Conférence Women Business, 2025", forme: "tall" },
    { src: "img/conf-2025-groupe.jpg", legende: "3e édition, Petit-Bourg, octobre 2025", forme: "" },
    { src: "img/presidente.jpg", legende: "Johana Alvarade-Mozar à la conférence Women Business Martinique", forme: "" },
    { src: "img/conf-2024-public.jpg", legende: "Le public de la conférence, avril 2024", forme: "wide" },
    { src: "img/conf-2025-panel.jpg", legende: "Le panel de la 3e édition, octobre 2025", forme: "wide" },
    { src: "img/conf-2025-echange.jpg", legende: "Échanges pendant la conférence, 2025", forme: "" }
  ],

  // Formules partenaires (dossier de sponsoring)
  sponsoring: [
    { niveau: "Gold", cls: "gold", prix: "1 500 à 3 000 €", avantages: ["Visibilité maximale et de premier choix sur tous les supports", "Prise de parole sur scène", "Stand premium pour un contact direct avec le public", "4 invitations VIP pour vos collaborateurs", "Valorisation forte dans tous nos médias"] },
    { niveau: "Silver", cls: "silver", prix: "500 à 1 500 €", avantages: ["Logo sur les supports principaux", "Stand standard lors de l'événement", "Courte prise de parole", "3 invitations VIP", "Mise en valeur sur nos réseaux sociaux"] },
    { niveau: "Bronze", cls: "bronze", prix: "150 à 500 €", avantages: ["Logo sur nos supports", "2 invitations à l'événement", "Distribution de vos goodies aux participantes", "Remerciement public pendant l'événement"] },
    { niveau: "En nature", cls: "nature", prix: "Sur mesure", avantages: ["Produits, services ou matériel", "Visibilité conçue ensemble selon votre apport", "Mention spéciale pendant l'événement", "Présence sur les supports liés à votre apport"] }
  ],

  // Questions fréquentes (page Adhérer)
  faq: [
    ["Faut-il être cheffe d'entreprise pour adhérer ?", "Non. Women Business est ouverte aux entrepreneures, aux professionnelles, aux étudiantes et jeunes diplômées, et à toutes celles qui ont un projet."],
    ["Peut-on participer aux événements sans être adhérente ?", "Oui, la plupart de nos événements sont ouverts. Les adhérentes bénéficient d'un tarif réduit et d'une priorité d'inscription."],
    ["Combien de temps dure l'adhésion ?", "Un an, de date à date : une adhésion prise le 20 avril 2027 est valable jusqu'au 20 avril 2028. Si vous renouvelez avant la fin, la nouvelle année s'ajoute à la suite."],
    ["Comment régler ma cotisation ?", "Après votre demande, nous vous envoyons les modalités de paiement par e-mail."],
    ["Je n'ai pas les moyens de payer un atelier, que faire ?", "Chaque atelier réserve des places solidaires gratuites. Écrivez-nous, ou passez par l'une de nos structures partenaires."]
  ]
};
