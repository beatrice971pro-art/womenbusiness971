/* =========================================================
   ACTUALITÉS — pour publier un article, copiez un bloc { … }
   en haut de la liste et modifiez-le.
   - id : court, sans espace ni accent (sert à l'adresse de la page)
   - date : "AAAA-MM-JJ"
   - categorie : "Association", "Événements", "Awards", "Partenaires", "Portrait", "Conseils"
   - image : chemin d'une photo (ex. "img/gala.jpg") ou "" pour un visuel automatique
   - contenu : un paragraphe par ligne ; une ligne qui commence par "## " devient un intertitre,
     une ligne qui commence par "- " devient un élément de liste
   - evenement : (facultatif) id d'un événement de l'agenda pour afficher un bouton d'inscription
   - aLaUne : true pour mettre l'article en avant sur l'accueil
   Les articles ci-dessous sont des exemples à relire et adapter avant publication.
   ========================================================= */
window.WB_NEWS = [
  {
    id: "deux-ans-300-femmes",
    date: "2026-11-15",
    categorie: "Association",
    titre: "Deux ans, quatre conférences, plus de 300 femmes : le chemin parcouru",
    resume: "Fondée le 27 mai 2024 à Baie-Mahault, Women Business a déjà réuni plus de 300 femmes en Guadeloupe et en Martinique. Retour sur nos débuts.",
    image: "img/conf-2024-martinique.jpg",
    aLaUne: false,
    contenu: [
      "Women Business est une association loi 1901 à but non lucratif, fondée le 27 mai 2024 à Baie-Mahault par Johana Alvarade-Mozar, entrepreneuse et fondatrice de la marque de cosmétiques naturels HAIRLY.",
      "Son ambition : créer un espace d'échange et de partage pour des femmes inspirantes et passionnées, dans la Caraïbe.",
      "## Nos conférences",
      "- 12 avril 2024, Jarry : la première conférence Women Business",
      "- 30 novembre 2024 : notre première édition en Martinique",
      "- 18 octobre 2025, Petit-Bourg : la 3e édition, animée par Danitzia Logis",
      "- 17 octobre 2026, Baie-Mahault : la 4e édition, sur le thème « Née pour impacter »",
      "## Plus de 300 femmes impactées",
      "Témoignages inspirants, conseils pratiques, réseautage : les participantes ont salué la qualité des interventions et l'ambiance conviviale de nos événements. Notre prochain objectif : toucher plus de 500 femmes.",
      "Merci à toutes celles qui nous font confiance, et rendez-vous en 2027 pour une année encore plus riche !"
    ]
  },
  {
    id: "conference-2026-nee-pour-impacter",
    date: "2026-10-17",
    categorie: "Événements",
    titre: "« Née pour impacter » : la 4e conférence Women Business",
    resume: "Le 17 octobre 2026, la 4e édition de la conférence Women Business a réuni entrepreneuses, professionnelles et étudiantes au Sensoriel, à Baie-Mahault.",
    image: "",
    aLaUne: false,
    contenu: [
      "Le 17 octobre 2026, Women Business a organisé la 4e édition de sa conférence, au Sensoriel à Baie-Mahault, sur le thème « Née pour impacter ».",
      "C'est le rendez-vous des femmes d'aujourd'hui et de demain, pour échanger, créer des opportunités et avancer ensemble vers un même objectif : entreprendre avec passion.",
      "## Un public varié",
      "- Plus de la moitié d'entrepreneuses de tous horizons",
      "- 20 à 30 % de professionnelles ambitieuses",
      "- 20 % d'étudiantes et de jeunes diplômées",
      "- Des investisseurs et des mentors",
      "Merci à nos intervenantes, à nos partenaires et à toutes les participantes. Rendez-vous le 19 juin 2027 pour la 5e édition !"
    ]
  },
  {
    id: "programme-2027",
    date: "2026-11-20",
    categorie: "Événements",
    titre: "Le programme 2027 est en ligne : huit rendez-vous pour entreprendre ensemble",
    resume: "Vision board, Brain Apéro, Mom'preneur, grande conférence, atelier IA, Octobre Rose, atelier handicap et gala : découvrez l'année 2027 de Women Business.",
    image: "img/conf-2025-groupe.jpg",
    aLaUne: true,
    evenement: "vision-board",
    contenu: [
      "Nous sommes heureuses de vous dévoiler le programme 2027 de Women Business : huit événements, de janvier à décembre, pour s'inspirer, se former, faire réseau et prendre soin de soi.",
      "## Une année en huit temps",
      "- 16 janvier : Vision et objectifs 2027, atelier vision board",
      "- 20 mars : Brain Apéro Ti Kozé Business sur le leadership féminin",
      "- 22 mai : Mom'preneur, concilier vie de famille et vie pro",
      "- 19 juin : la grande conférence Women Business, 5e édition",
      "- 18 septembre : L'IA et l'entrepreneuriat",
      "- 16 octobre : Entreprendre en rose, pour Octobre Rose",
      "- 20 novembre : Femme, entrepreneure et en situation de handicap",
      "- 11 décembre : la soirée de gala des Women Business Awards",
      "## Les adhérentes à l'honneur",
      "Comme chaque année, les adhérentes bénéficient d'un tarif réduit sur tous les événements. Et parce que nous voulons que chacune puisse participer, deux places solidaires gratuites sont réservées à chaque atelier.",
      "Les inscriptions pour le vision board du 16 janvier sont ouvertes. Les places sont limitées à 20 participantes : ne tardez pas !"
    ]
  },
  {
    id: "awards-appel-candidatures",
    date: "2026-11-18",
    categorie: "Awards",
    titre: "Women Business Awards 2027 : proposez les entrepreneures de l'année",
    resume: "Six trophées seront remis le 11 décembre 2027. Vous pouvez dès maintenant proposer une candidate, ou votre propre candidature.",
    image: "img/conf-2025-echange.jpg",
    aLaUne: false,
    evenement: "gala",
    contenu: [
      "Le 11 décembre 2027, la soirée de gala des Women Business Awards célébrera les femmes qui font bouger l'entrepreneuriat en Guadeloupe.",
      "## Six trophées",
      "- Entrepreneure de l'année",
      "- Révélation de l'année, pour une jeune entreprise",
      "- Prix de l'engagement, pour la membre la plus active",
      "- Prix de l'innovation",
      "- Coup de cœur du public, élu par vos votes en ligne",
      "- Prix d'honneur, pour une femme inspirante de Guadeloupe",
      "## Comment proposer une candidate ?",
      "Remplissez le formulaire de la page Agenda (section Awards) ou écrivez-nous. Vous pouvez proposer une entrepreneure que vous admirez, ou vous proposer vous-même : il n'y a pas de fausse modestie chez Women Business !"
    ]
  },
  {
    id: "partenaires-2027",
    date: "2026-11-12",
    categorie: "Partenaires",
    titre: "Entreprises, commerçantes, institutions : devenez partenaires de la saison 2027",
    resume: "Sponsoriser un trophée, offrir des cadeaux, prêter un service : il existe mille façons de soutenir l'entrepreneuriat féminin.",
    image: "img/conf-2024-public.jpg",
    aLaUne: false,
    contenu: [
      "Nos événements existent grâce à celles et ceux qui nous soutiennent. Pour 2027, nous lançons un dossier de partenariat unique, valable pour toute l'année.",
      "## Comment nous soutenir",
      "- Sponsoriser l'un des six trophées des Women Business Awards",
      "- Offrir des échantillons, bons de réduction, boissons ou collations",
      "- Prêter un service : photo, vidéo, sonorisation, décoration, impression, transport",
      "- Réserver une table entreprise de 10 places au gala",
      "## Ce que nous vous offrons",
      "Votre logo sur nos supports, une publication dédiée sur nos réseaux, un stand ou une prise de parole lors de nos événements, et un remerciement au gala.",
      "Demandez le dossier depuis la page Partenaires : nous vous l'envoyons sous quelques jours."
    ]
  },
  {
    id: "conseil-objectifs",
    date: "2026-11-05",
    categorie: "Conseils",
    titre: "Trois conseils pour fixer ses objectifs d'entrepreneure avant janvier",
    resume: "Avant le vision board du 16 janvier, quelques pistes simples pour préparer votre année.",
    image: "img/intervention.jpg",
    aLaUne: false,
    evenement: "vision-board",
    contenu: [
      "La fin d'année est le bon moment pour prendre du recul sur son activité. Voici trois pistes simples, à tester avant notre atelier vision board.",
      "## 1. Faites le bilan avant de vous projeter",
      "Notez trois réussites de l'année, même petites, et une chose que vous ne referiez pas. On avance mieux quand on sait d'où l'on part.",
      "## 2. Pensez par domaine",
      "Entreprise, finances, santé, famille, épanouissement : un objectif par domaine suffit. Mieux vaut cinq objectifs tenus que vingt oubliés en février.",
      "## 3. Trouvez une binôme",
      "Confiez vos trois premières actions à une personne de confiance qui vous en reparlera dans trois mois. C'est exactement ce que nous ferons ensemble entre le vision board et le Brain Apéro de mars."
    ]
  }
];
