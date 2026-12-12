/* =========================================================
   COMPTES, PARTENAIRES, OFFRES, BILLETTERIE
   - Sur le site en ligne (adresses de config.js), tout passe par
     Supabase, projet « sites-clients », espace « womenbusiness » :
     vrais comptes, e-mails de confirmation, données partagées.
   - Ailleurs (aperçu, fichier ouvert directement), le site passe en
     MODE DÉMONSTRATION : les données restent dans ce navigateur.
   Toutes les fonctions renvoient une promesse.
   ========================================================= */
(function () {
  "use strict";
  var DEMO_KEY = "wb_demo_db", DEMO_SESSION = "wb_demo_session";
  var lire = function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  var ecrire = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var effacer = function (k) { try { localStorage.removeItem(k); } catch (e) {} };
  var Err = function (msg) { var e = new Error(msg); e.utilisateur = true; return e; };
  var aujourdhui = function () { return new Date(Date.now() - 4 * 36e5).toISOString().slice(0, 10); }; // date du jour en Guadeloupe
  var annee = new Date().getFullYear();
  /* Adhésion valable un an de date à date */
  var plusUnAn = function (iso) { var d = new Date(iso + "T12:00:00Z"); d.setUTCFullYear(d.getUTCFullYear() + 1); return d.toISOString().slice(0, 10); };
  var ilYa = function (jours) { return new Date(Date.now() - jours * 864e5).toISOString().slice(0, 10); };
  var dateOk = function (s) { return /^\d{4}-\d{2}-\d{2}$/.test(s || ""); };
  /* jeton secret des QR codes (carte d'adhérente, billet) */
  var jeton = function () { var a = new Uint8Array(16); crypto.getRandomValues(a); return Array.prototype.map.call(a, function (x) { return ("0" + x.toString(16)).slice(-2); }).join(""); };

  /* ---------------- Mode en ligne : Supabase ----------------
     Projet « sites-clients », espace « womenbusiness » (voir supabase.sql).
     Actif seulement sur les adresses listées dans config.js (domaines) :
     ailleurs (aperçu, fichier ouvert en local), le site reste en démonstration. */
  var C = window.WB_CONFIG || {};
  var hote = location.hostname;
  var enLigne = !!(C.supabaseUrl && C.supabaseKey && window.supabase && /^https?:$/.test(location.protocol) &&
    (C.domaines || []).some(function (d) { return hote === d || hote.slice(-(d.length + 1)) === "." + d; }));
  var sb = enLigne ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { db: { schema: C.schema || "womenbusiness" } }) : null;
  var adresseSite = function () { return location.origin + location.pathname.replace(/[^/]*$/, ""); };
  /* messages de Supabase traduits pour les visiteuses */
  var traduire = function (m) {
    m = String(m || "");
    if (/Invalid login credentials/i.test(m)) return Err("E-mail ou mot de passe incorrect.");
    if (/Email not confirmed/i.test(m)) { var e = Err("Votre adresse e-mail n'est pas encore confirmée : cliquez sur le lien reçu par e-mail (pensez aux courriers indésirables)."); e.code = "non_confirme"; return e; }
    if (/already registered|already been registered/i.test(m)) return Err("Un compte existe déjà avec cette adresse. Connectez-vous.");
    if (/Password should be at least|weak password/i.test(m)) return Err("Le mot de passe doit faire au moins 8 caractères.");
    if (/rate limit|only request this after|too many/i.test(m)) return Err("Trop de demandes d'un coup. Réessayez dans quelques minutes.");
    if (/Signups not allowed|signup is disabled/i.test(m)) return Err("Les inscriptions sont fermées pour le moment. Écrivez-nous.");
    if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return Err("Connexion impossible. Vérifiez votre accès à Internet.");
    if (/JWT|session/i.test(m) && /expired|missing|invalid/i.test(m)) return Err("Votre session a expiré : reconnectez-vous.");
    return Err(m || "Une erreur est survenue. Réessayez.");
  };
  var rpc = function (fn, args) {
    return sb.rpc(fn, args || {}).then(function (r) { if (r.error) throw traduire(r.error.message); return r.data; },
      function (e) { throw traduire(e && e.message); });
  };
  var auth = function (p) { return p.then(function (r) { if (r.error) throw traduire(r.error.message); return r.data; }, function (e) { throw traduire(e && e.message); }); };
  var moiSupa = function () {
    return sb.auth.getSession().then(function (r) {
      if (!r.data || !r.data.session) return null;
      return rpc("moi").then(function (d) { return d.utilisateur; });
    });
  };
  var supa = {
    moi: moiSupa,
    inscription: function (d) {
      var email = String(d.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return Promise.reject(Err("Adresse e-mail invalide."));
      if (String(d.mdp || "").length < 8) return Promise.reject(Err("Le mot de passe doit faire au moins 8 caractères."));
      if (!String(d.prenom || "").trim() || !String(d.nom || "").trim()) return Promise.reject(Err("Indiquez votre prénom et votre nom."));
      if (d.type === "partenaire" && !String(d.entreprise || "").trim()) return Promise.reject(Err("Indiquez le nom de votre entreprise."));
      return auth(sb.auth.signUp({ email: email, password: d.mdp, options: { emailRedirectTo: adresseSite() + "espace.html",
        data: { site: "womenbusiness", type: d.type === "partenaire" ? "partenaire" : "adherente", prenom: d.prenom, nom: d.nom, telephone: d.telephone || "", entreprise: d.entreprise || "" } } }))
        .then(function (r) {
          if (r.session) return moiSupa(); // confirmation d'adresse désactivée dans Supabase
          return { confirmationEnvoyee: true, email: email }; // un e-mail avec le lien de confirmation vient de partir
        });
    },
    connexion: function (email, mdp) {
      return auth(sb.auth.signInWithPassword({ email: String(email || "").trim().toLowerCase(), password: mdp || "" })).then(moiSupa);
    },
    deconnexion: function () { return sb.auth.signOut().then(function () { return { ok: true }; }); },
    majProfil: function (d) {
      var etapes = Promise.resolve(), courantEmail = (api.utilisateur() || {}).email, nouveau = String(d.email || "").trim().toLowerCase();
      if (nouveau && nouveau !== courantEmail) etapes = etapes.then(function () { return auth(sb.auth.updateUser({ email: nouveau }, { emailRedirectTo: adresseSite() + "espace.html" })); });
      if (d.mdp) etapes = etapes.then(function () { return auth(sb.auth.updateUser({ password: d.mdp })); });
      return etapes.then(function () { return rpc("maj_profil", { d: d }); }).then(function (r) { return r.utilisateur; });
    },
    demanderAdhesion: function (formule) { return rpc("demander_adhesion", { formule: formule || "" }).then(function (r) { return r.utilisateur; }); },
    supprimerCompte: function () { return rpc("supprimer_compte").then(function (r) { return sb.auth.signOut().then(function () { return r; }); }); },
    partenairesPublics: function () { return rpc("partenaires_publics").then(function (r) { return r.partenaires; }); },
    espace: function () { return rpc("espace"); },
    billetterie: function () { return rpc("billetterie").then(function (r) { return r.liens || {}; }); },
    majFiche: function (d) { return rpc("maj_fiche", { d: d }).then(function (r) { return r.utilisateur; }); },
    mesOffres: function () { return rpc("mes_offres").then(function (r) { return r.offres; }); },
    creerOffre: function (d) { return rpc("creer_offre", { d: d }).then(function (r) { return r.offre; }); },
    majOffre: function (id, d) { return rpc("maj_offre", { oid: id, d: d }).then(function (r) { return r.offre; }); },
    supprimerOffre: function (id) { return rpc("supprimer_offre", { oid: id }); },
    admin: function () { return rpc("admin_donnees"); },
    adminUtilisateur: function (id, d) { return rpc("admin_utilisateur", { uid: id, d: d }); },
    adminPartenaire: function (id, statut) { return rpc("admin_partenaire", { pid: id, statut: statut }); },
    adminBilletterie: function (evenement, lien, code) { return rpc("admin_billetterie", { evenement: evenement, lien: lien || "", code: code || "" }); },
    annuaire: function () { return rpc("annuaire"); },
    documents: function () { return rpc("documents").then(function (r) { return r.documents; }); },
    creerDocument: function (d) { return rpc("creer_document", { d: d }); },
    majDocument: function (id, d) { return rpc("maj_document", { did: id, d: d }); },
    supprimerDocument: function (id) { return rpc("supprimer_document", { did: id }); },
    renvoyerConfirmation: function (email) {
      if (!email) return Promise.resolve({ ok: true, dejaConfirme: true });
      return auth(sb.auth.resend({ type: "signup", email: email, options: { emailRedirectTo: adresseSite() + "espace.html" } })).then(function () { return { ok: true, envoye: true }; });
    },
    reinitialiserMdp: function (email) { return auth(sb.auth.resetPasswordForEmail(String(email || "").trim().toLowerCase(), { redirectTo: adresseSite() + "espace.html" })); },
    changerMdp: function (mdp) { return auth(sb.auth.updateUser({ password: mdp })); },
    secteurs: function () { return rpc("secteurs").then(function (r) { return r.secteurs; }); },
    creerSecteur: function (nom) { return rpc("creer_secteur", { nom: nom }); },
    majSecteur: function (id, nom) { return rpc("maj_secteur", { sid: id, nom: nom }); },
    supprimerSecteur: function (id) { return rpc("supprimer_secteur", { sid: id }); },
    mesAchats: function () { return rpc("mes_achats"); },
    donnerAvis: function (evenement, note, commentaire) { return rpc("donner_avis", { evenement: evenement, note: note, commentaire: commentaire || "" }); },
    supprimerAvis: function (evenement) { return rpc("supprimer_avis", { evenement: evenement }); },
    avisEvenement: function (evenement) { return rpc("avis_evenement", { evenement: evenement }); },
    adminParticipations: function () { return rpc("admin_participations"); },
    adminAjouterAchat: function (d) { return rpc("admin_ajouter_achat", { d: d }); },
    adminPresence: function (id, presence) { return rpc("admin_presence", { aid: id, presence: presence }); },
    adminSupprimerAchat: function (id) { return rpc("admin_supprimer_achat", { aid: id }); },
    adminAvis: function (id, statut) { return rpc("admin_avis", { vid: id, statut: statut }); },
    evenementsPartenaires: function () { return rpc("evenements_partenaires").then(function (r) { return r.evenements; }); },
    mesEvenements: function () { return rpc("mes_evenements").then(function (r) { return r.evenements; }); },
    creerEvenement: function (d) { return rpc("creer_evenement", { d: d }); },
    majEvenement: function (id, d) { return rpc("maj_evenement", { eid: id, d: d }); },
    supprimerEvenement: function (id) { return rpc("supprimer_evenement", { eid: id }); },
    adminEvenementPartenaire: function (id, statut) { return rpc("admin_evenement_partenaire", { eid: id, statut: statut }); },
    verifier: function (type, jeton) { return rpc("verifier", { type: type === "billet" ? "billet" : "carte", jeton: jeton }); },
    nouvelleCarte: function () { return rpc("nouvelle_carte"); },
    pointage: function (jeton, evenement) { return rpc("pointage", { jeton: jeton, evenement: evenement || null }); },
    /* le bureau tient à jour la copie des événements de js/events.js dans la base (dates, liens HelloAsso, tarifs) */
    syncEvenements: function (liste) { return rpc("sync_evenements", { liste: liste }); },
    /* formulaires du site, enregistrés en ligne et lus par le bureau */
    envoyerDemande: function (type, donnees) { return rpc("envoyer_demande", { type: type, donnees: donnees }); },
    adminDemandes: function () { return rpc("admin_demandes").then(function (r) { return r.demandes; }); },
    adminDemande: function (id, traite) { return rpc("admin_demande", { did: id, traite: !!traite }); },
    adminSupprimerDemande: function (id) { return rpc("admin_supprimer_demande", { did: id }); },
    /* lien « mot de passe oublié » : appelé quand la personne arrive depuis l'e-mail de réinitialisation */
    surRecuperation: function (fn) { sb.auth.onAuthStateChange(function (evenement) { if (evenement === "PASSWORD_RECOVERY") fn(); }); }
  };

  /* ---------------- Mode démonstration ---------------- */
  var semer = function () {
    return {
      prochainId: 100,
      utilisateurs: [
        { id: 1, email: "adherente@demo.fr", role: "adherente", prenom: "Maëlys", nom: "Démo", telephone: "0690 11 11 11", entreprise: "Atelier Maëlys", adhesion: "active", formule: "Adhérente", adhesionDebut: ilYa(200), adhesionFin: plusUnAn(ilYa(200)), creeLe: aujourdhui(),
          annuaire: true, activite: "Créatrice de vêtements", presentation: "Créatrice de vêtements sur mesure (profil fictif de démonstration).", ville: "Le Gosier", site: "", instagram: "",
          pseudo: "MaëlysCrée", secteurs: [10, 1], affichage: { nom: "pseudo", email: true, telephone: false, entreprise: true, secteurs: true, ville: true, presentation: true, site: true, instagram: true } },
        { id: 5, email: "sandrine@demo.fr", role: "adherente", prenom: "Sandrine", nom: "Exemple", telephone: "", entreprise: "SL Conseil", adhesion: "active", formule: "Adhérente", adhesionDebut: ilYa(200), adhesionFin: plusUnAn(ilYa(200)), creeLe: aujourdhui(),
          annuaire: true, activite: "Expertise comptable", presentation: "Accompagne les créatrices dans leurs premiers pas (profil fictif).", ville: "Baie-Mahault", site: "", instagram: "",
          pseudo: "", secteurs: [5, 8], affichage: null },
        { id: 3, email: "partenaire@demo.fr", role: "partenaire", prenom: "Carole", nom: "Démo", telephone: "0690 00 00 00", entreprise: "Ti Kaz Beauté", adhesion: "non", formule: "", adhesionDebut: null, adhesionFin: null, creeLe: aujourdhui() },
        { id: 4, email: "admin@demo.fr", role: "admin", prenom: "Bureau", nom: "Women Business", telephone: "", entreprise: "", adhesion: "active", formule: "", adhesionDebut: null, adhesionFin: null, creeLe: aujourdhui() }
      ],
      partenaires: [
        { id: 1, utilisateur_id: 3, nom: "Ti Kaz Beauté (exemple)", categorie: "Beauté et bien-être", description: "Institut de beauté fictif, créé pour la démonstration de l'espace partenaire.", logo: "", site: "", instagram: "", telephone: "0690 00 00 00", adresse: "Baie-Mahault", statut: "publie" },
        { id: 2, utilisateur_id: null, nom: "Studio Photo Karukera (exemple)", categorie: "Photo et vidéo", description: "Partenaire fictif de démonstration.", logo: "", site: "", instagram: "", telephone: "", adresse: "Pointe-à-Pitre", statut: "publie" }
      ],
      offres: [
        { id: 1, partenaire_id: 1, titre: "Soin du visage découverte", avantage: "-20 %", description: "Sur présentation de votre carte d'adhérente Women Business.", code: "WB20", lien: "", fin: "", active: 1 },
        { id: 2, partenaire_id: 2, titre: "Portrait professionnel", avantage: "-15 %", description: "Séance portrait pour vos réseaux et votre site.", code: "", lien: "", fin: "", active: 1 },
        { id: 3, partenaire_id: null, titre: "Places solidaires", avantage: "Gratuit", description: "Deux places gratuites par atelier pour une adhérente en difficulté : écrivez-nous en toute discrétion.", code: "", lien: "", fin: "", active: 1 }
      ],
      billetterie: [],
      documents: [
        { id: 1, destinataires: "adherentes", partenaire_id: null, categorie: "replay", titre: "Replay : conférence Women Business 2025 (exemple)", description: "Les temps forts en vidéo.", lien: "https://www.instagram.com/women_business_officiel/", evenement: "" },
        { id: 2, destinataires: "partenaires", partenaire_id: null, categorie: "kit", titre: "Logo Women Business (PNG)", description: "À utiliser sur vos supports de communication.", lien: new URL("img/logo.png", location.href).href, evenement: "" },
        { id: 3, destinataires: "partenaire", partenaire_id: 1, categorie: "bilan", titre: "Bilan de visibilité : 4e conférence (exemple)", description: "Publications, portée et photos de votre stand.", lien: "https://www.instagram.com/women_business_officiel/", evenement: "" }
      ],
      secteurs: ["Art et artisanat", "Beauté et bien-être", "Commerce", "Communication et digital", "Conseil et services aux entreprises", "Éducation et formation",
        "Événementiel et tourisme", "Finance et assurance", "Immobilier", "Mode et couture", "Restauration et alimentation", "Santé", "Autre"]
        .map(function (n, i) { return { id: i + 1, nom: n }; }),
      achats: [
        { id: 1, utilisateur_id: 1, email: "adherente@demo.fr", evenement: "", type: "adhesion", libelle: "Cotisation · Adhérente", montant: 40, date: ilYa(200), presence: "inscrite" },
        { id: 2, utilisateur_id: 1, email: "adherente@demo.fr", evenement: "conference-2026", type: "billet", libelle: "Conférence Women Business, 4e édition", montant: 0, date: "2026-10-01", presence: "presente" },
        { id: 3, utilisateur_id: 1, email: "adherente@demo.fr", evenement: "vision-board", type: "billet", libelle: "Vision et objectifs 2027 · tarif adhérente", montant: 15, date: aujourdhui(), presence: "inscrite", tarif: "adherente" },
        { id: 4, utilisateur_id: 3, email: "partenaire@demo.fr", evenement: "conference-2026", type: "billet", libelle: "Conférence Women Business, 4e édition", montant: 0, date: "2026-10-02", presence: "presente" },
        { id: 6, utilisateur_id: null, email: "amie.de.maelys@exemple.fr", evenement: "vision-board", type: "billet", libelle: "Vision et objectifs 2027 · tarif adhérente", montant: 15, date: aujourdhui(), presence: "inscrite", tarif: "adherente" },
        { id: 5, utilisateur_id: 5, email: "sandrine@demo.fr", evenement: "conference-2026", type: "billet", libelle: "Conférence Women Business, 4e édition", montant: 0, date: "2026-10-03", presence: "presente" }
      ],
      avis: [
        { id: 1, utilisateur_id: 5, evenement: "conference-2026", note: 5, commentaire: "Des intervenantes inspirantes et une organisation au top. J'en suis repartie avec trois contacts utiles ! (avis d'exemple)", statut: "publie", cree_le: "2026-10-20" }
      ],
      dons: [
        { id: 1, utilisateur_id: 1, email: "adherente@demo.fr", montant: 20, date: ilYa(30), source: "helloasso" },
        { id: 2, utilisateur_id: null, email: "donatrice@exemple.fr", montant: 50, date: ilYa(12), source: "manuel" }
      ],
      demandes: [
        { id: 1, type: "contact", donnees: { nom: "Nadia Exemple", email: "nadia@exemple.fr", objet: "Devenir bénévole", message: "Bonjour, je voudrais aider pour l'organisation du gala. (message d'exemple)" }, email: "nadia@exemple.fr", utilisateur: null, traite: false, cree_le: new Date(Date.now() - 864e5).toISOString() },
        { id: 2, type: "newsletter", donnees: { email: "lectrice@exemple.fr" }, email: "lectrice@exemple.fr", utilisateur: null, traite: true, cree_le: new Date(Date.now() - 3 * 864e5).toISOString() }
      ],
      evenementsPartenaires: [
        { id: 1, partenaire_id: 1, titre: "Atelier maquillage pro (exemple)", description: "Apprendre un maquillage naturel pour vos photos et vos rendez-vous professionnels.", debut: "2027-02-13T10:00", fin: "2027-02-13T12:00", lieu: "Ti Kaz Beauté, Baie-Mahault", tarif: "20 € · -20 % pour les adhérentes", lien: "", statut: "publie" }
      ]
    };
  };
  var VERSION_DEMO = 7; // à augmenter quand les données d'exemple changent
  var base = function () {
    var b = lire(DEMO_KEY, null), change = false;
    if (!b || b.version !== VERSION_DEMO) { b = semer(); b.version = VERSION_DEMO; change = true; }
    /* chaque carte d'adhérente et chaque billet reçoit son jeton de QR code */
    b.utilisateurs.forEach(function (u) { if (u.role === "adherente" && !u.carteJeton) { u.carteJeton = jeton(); change = true; } });
    b.achats.forEach(function (a) { if (!a.jeton) { a.jeton = jeton(); change = true; } });
    if (change) ecrire(DEMO_KEY, b);
    return b;
  };
  var nomCourt = function (u) { return (u.prenom || "") + (u.nom ? " " + u.nom.charAt(0).toUpperCase() + "." : ""); };
  var sauver = function (b) { ecrire(DEMO_KEY, b); };
  var actuel = function (b) { var id = lire(DEMO_SESSION, null); return id == null ? null : b.utilisateurs.filter(function (u) { return u.id === id; })[0] || null; };
  var active = function (u) { return !!u && (u.role === "admin" || (u.adhesion === "active" && !!u.adhesionFin && u.adhesionFin >= aujourdhui())); };
  var ficheDe = function (b, u) { return b.partenaires.filter(function (p) { return p.utilisateur_id === u.id; })[0] || null; };
  var profil = function (b, u) {
    if (!u) return null;
    var p = JSON.parse(JSON.stringify(u));
    delete p.mdp;
    p.adhesionActive = active(u);
    p.pseudo = u.pseudo || ""; p.secteurs = u.secteurs || []; p.affichage = affichageDe(u);
    p.emailConfirme = true; // en démonstration, les adresses sont considérées comme confirmées
    if (u.role === "partenaire") p.partenaire = ficheDe(b, u);
    return p;
  };
  var AFFICHAGE_DEFAUT = { nom: "complet", email: true, telephone: false, entreprise: true, secteurs: true, ville: true, presentation: true, site: true, instagram: true };
  var affichageDe = function (u) { return Object.assign({}, AFFICHAGE_DEFAUT, u.affichage || {}); };
  var nomAffiche = function (u) { var a = affichageDe(u); return a.nom === "pseudo" && u.pseudo ? u.pseudo : a.nom === "prenom" ? u.prenom : (u.prenom + " " + u.nom).trim(); };
  var evSite = function (id) { return (window.WB_EVENTS || []).filter(function (e) { return e.id === id; })[0]; };
  var evPasse = function (e) { return !!e && new Date((e.fin || e.debut) + ":00-04:00") < new Date(); };
  var offresDe = function (b, pid, toutes) {
    return b.offres.filter(function (o) { return o.partenaire_id === pid && (toutes || (o.active && (!o.fin || o.fin >= aujourdhui()))); }).slice().reverse();
  };
  var exiger = function (u, roles) {
    if (!u) throw Err("Connectez-vous pour continuer.");
    if (roles && roles.indexOf(u.role) < 0) throw Err("Accès réservé.");
  };
  var lienOk = function (s) { s = String(s || "").trim(); if (s && !/^https?:\/\//i.test(s)) throw Err("Les liens doivent commencer par https://"); return s; };
  var champsOffre = function (d) {
    var o = { titre: String(d.titre || "").trim(), avantage: String(d.avantage || "").trim(), description: String(d.description || "").trim(), code: String(d.code || "").trim(), lien: lienOk(d.lien), fin: d.fin || "", active: d.active === false ? 0 : 1 };
    if (!o.titre) throw Err("Donnez un titre à l'offre.");
    return o;
  };
  var champsDocument = function (b, d) {
    var doc = { destinataires: d.destinataires, partenaire_id: null, categorie: d.categorie || "autre", titre: String(d.titre || "").trim(), description: String(d.description || "").trim(), lien: lienOk(d.lien), evenement: d.evenement || "" };
    if (["adherentes", "partenaires", "partenaire"].indexOf(doc.destinataires) < 0) throw Err("Choisissez à qui s'adresse le document.");
    if (doc.destinataires === "partenaire") {
      doc.partenaire_id = Number(d.partenaire_id) || null;
      if (!b.partenaires.some(function (p) { return p.id === doc.partenaire_id; })) throw Err("Choisissez le partenaire concerné.");
    }
    if (!doc.titre) throw Err("Donnez un titre au document.");
    if (!doc.lien) throw Err("Indiquez le lien du document (Google Drive, YouTube, Dropbox…).");
    return doc;
  };
  var champsEvP = function (d) {
    var e = { titre: String(d.titre || "").trim(), description: String(d.description || "").trim(), debut: d.debut || "", fin: d.fin || "", lieu: String(d.lieu || "").trim(), tarif: String(d.tarif || "").trim(), lien: lienOk(d.lien) };
    if (!e.titre) throw Err("Donnez un titre à l'événement.");
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(e.debut)) throw Err("Indiquez la date et l'heure de début.");
    if (e.fin && e.fin < e.debut) throw Err("La fin doit être après le début.");
    return e;
  };
  var offreAMoi = function (b, u, id) {
    var o = b.offres.filter(function (x) { return x.id === id; })[0];
    if (!o) throw Err("Offre introuvable.");
    if (u.role !== "admin") { var f = ficheDe(b, u); if (!f || o.partenaire_id !== f.id) throw Err("Cette offre ne vous appartient pas."); }
    return o;
  };
  /* chaque action démo s'exécute de façon asynchrone, comme le serveur */
  var demo = function (fn) { return function () { var args = arguments; return new Promise(function (ok) { ok(fn.apply(null, args)); }); }; };

  var demoApi = {
    moi: demo(function () { var b = base(); return profil(b, actuel(b)); }),
    inscription: demo(function (d) {
      var b = base(), email = String(d.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Err("Adresse e-mail invalide.");
      if (String(d.mdp || "").length < 8) throw Err("Le mot de passe doit faire au moins 8 caractères.");
      if (b.utilisateurs.some(function (u) { return u.email === email; })) throw Err("Un compte existe déjà avec cette adresse. Connectez-vous.");
      var u = { id: ++b.prochainId, email: email, role: d.type === "partenaire" ? "partenaire" : "adherente", prenom: d.prenom || "", nom: d.nom || "", telephone: d.telephone || "", entreprise: d.entreprise || "", adhesion: "non", formule: "", adhesionDebut: null, adhesionFin: null, creeLe: aujourdhui() };
      b.utilisateurs.push(u);
      if (u.role === "partenaire") b.partenaires.push({ id: ++b.prochainId, utilisateur_id: u.id, nom: u.entreprise, categorie: "", description: "", logo: "", site: "", instagram: "", telephone: u.telephone, adresse: "", statut: "en_attente" });
      sauver(b); ecrire(DEMO_SESSION, u.id);
      return profil(b, u);
    }),
    connexion: demo(function (email) {
      var b = base(), u = b.utilisateurs.filter(function (x) { return x.email === String(email || "").trim().toLowerCase(); })[0];
      if (!u) throw Err("Aucun compte avec cette adresse. En démonstration, utilisez un des comptes proposés.");
      ecrire(DEMO_SESSION, u.id);
      return profil(b, u);
    }),
    deconnexion: demo(function () { effacer(DEMO_SESSION); return { ok: true }; }),
    majProfil: demo(function (d) {
      var b = base(), u = actuel(b); exiger(u);
      var fiche = u.role === "adherente" && d.annuaire !== undefined;
      if (fiche) {
        var s = lienOk(d.site), ig = lienOk(d.instagram), pseudo = String(d.pseudo || "").trim().slice(0, 40), a = d.affichage || {}, aff = {};
        Object.keys(AFFICHAGE_DEFAUT).forEach(function (k) { aff[k] = k === "nom" ? (["complet", "prenom", "pseudo"].indexOf(a.nom) > -1 ? a.nom : "complet") : a[k] === true; });
        if (aff.nom === "pseudo" && !pseudo) throw Err("Choisissez un pseudo pour l'afficher dans l'annuaire.");
        if (pseudo && b.utilisateurs.some(function (x) { return x !== u && (x.pseudo || "").toLowerCase() === pseudo.toLowerCase(); })) throw Err("Ce pseudo est déjà pris.");
      }
      ["prenom", "nom", "email", "telephone", "entreprise"].forEach(function (k) { if (d[k] != null) u[k] = String(d[k]).trim(); });
      if (fiche) {
        ["activite", "presentation", "ville"].forEach(function (k) { u[k] = String(d[k] || "").trim(); });
        var ids = b.secteurs.map(function (x) { return x.id; });
        u.site = s; u.instagram = ig; u.annuaire = d.annuaire === true; u.pseudo = pseudo; u.affichage = aff;
        u.secteurs = (d.secteurs || []).map(Number).filter(function (id) { return ids.indexOf(id) > -1; }).slice(0, 5);
      }
      sauver(b); return profil(b, u);
    }),
    demanderAdhesion: demo(function (formule) {
      var b = base(), u = actuel(b); exiger(u, ["adherente"]);
      if (!active(u)) { u.adhesion = "demande"; u.formule = formule || ""; }
      sauver(b); return profil(b, u);
    }),
    supprimerCompte: demo(function () {
      var b = base(), u = actuel(b); exiger(u);
      b.utilisateurs = b.utilisateurs.filter(function (x) { return x !== u; });
      var f = ficheDe(b, u);
      if (f) { b.partenaires = b.partenaires.filter(function (p) { return p !== f; }); b.offres = b.offres.filter(function (o) { return o.partenaire_id !== f.id; }); }
      sauver(b); effacer(DEMO_SESSION); return { ok: true };
    }),
    partenairesPublics: demo(function () {
      return base().partenaires.filter(function (p) { return p.statut === "publie"; }).map(function (p) { return { id: p.id, nom: p.nom, categorie: p.categorie, logo: p.logo, site: p.site }; });
    }),
    espace: demo(function () {
      var b = base(), u = actuel(b); exiger(u);
      var f = u.role === "partenaire" ? ficheDe(b, u) : null;
      if (!active(u) && !(f && f.statut === "publie")) return { acces: false };
      return {
        acces: true,
        partenaires: b.partenaires.filter(function (p) { return p.statut === "publie"; }).map(function (p) { var c = JSON.parse(JSON.stringify(p)); c.offres = offresDe(b, p.id); return c; }),
        association: offresDe(b, null)
      };
    }),
    billetterie: demo(function () {
      var b = base(), u = actuel(b), liens = {};
      if (!active(u)) return liens;
      b.billetterie.forEach(function (l) { if (l.lien) liens[l.evenement] = { lien: l.lien, code: l.code }; });
      return liens;
    }),
    majFiche: demo(function (d) {
      var b = base(), u = actuel(b); exiger(u, ["partenaire"]);
      var f = ficheDe(b, u);
      if (!String(d.nom || "").trim()) throw Err("Indiquez le nom de votre entreprise.");
      ["nom", "categorie", "description", "telephone", "adresse", "logo"].forEach(function (k) { f[k] = String(d[k] || "").trim(); });
      f.site = lienOk(d.site); f.instagram = lienOk(d.instagram);
      sauver(b); return profil(b, u);
    }),
    mesOffres: demo(function () {
      var b = base(), u = actuel(b); exiger(u, ["partenaire", "admin"]);
      if (u.role === "admin") return offresDe(b, null, true);
      var f = ficheDe(b, u); return f ? offresDe(b, f.id, true) : [];
    }),
    creerOffre: demo(function (d) {
      var b = base(), u = actuel(b); exiger(u, ["partenaire", "admin"]);
      var o = champsOffre(d);
      o.id = ++b.prochainId;
      o.partenaire_id = u.role === "admin" ? null : ficheDe(b, u).id;
      b.offres.push(o); sauver(b); return o;
    }),
    majOffre: demo(function (id, d) {
      var b = base(), u = actuel(b); exiger(u, ["partenaire", "admin"]);
      var o = offreAMoi(b, u, id); Object.assign(o, champsOffre(d)); sauver(b); return o;
    }),
    supprimerOffre: demo(function (id) {
      var b = base(), u = actuel(b); exiger(u, ["partenaire", "admin"]);
      var o = offreAMoi(b, u, id); b.offres = b.offres.filter(function (x) { return x !== o; }); sauver(b); return { ok: true };
    }),
    admin: demo(function () {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      return {
        utilisateurs: b.utilisateurs.map(function (x) { return profil(b, x); }),
        partenaires: b.partenaires.map(function (p) {
          var c = JSON.parse(JSON.stringify(p)), owner = b.utilisateurs.filter(function (x) { return x.id === p.utilisateur_id; })[0];
          c.email = owner ? owner.email : ""; c.offres = offresDe(b, p.id, true); return c;
        }),
        billetterie: b.billetterie,
        evenementsPartenaires: b.evenementsPartenaires.map(function (e) {
          var c = JSON.parse(JSON.stringify(e)), p = b.partenaires.filter(function (x) { return x.id === e.partenaire_id; })[0]; c.partenaire = p ? p.nom : ""; return c;
        }).sort(function (a, c) { return (a.statut === "en_attente" ? 0 : 1) - (c.statut === "en_attente" ? 0 : 1) || (a.debut < c.debut ? 1 : -1); })
      };
    }),
    adminUtilisateur: demo(function (id, d) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      var c = b.utilisateurs.filter(function (x) { return x.id === id; })[0]; if (!c) throw Err("Compte introuvable.");
      if (d.adhesion) c.adhesion = d.adhesion;
      if (d.adhesion === "active") {
        if (d.adhesionDebut !== undefined && !dateOk(d.adhesionDebut)) throw Err("Date de début invalide.");
        if (d.adhesionFin !== undefined && !dateOk(d.adhesionFin)) throw Err("Date de fin invalide.");
        var etaitActive = active(c) && c.role !== "admin";
        if (dateOk(d.adhesionDebut)) { c.adhesionDebut = d.adhesionDebut; c.adhesionFin = plusUnAn(d.adhesionDebut); }
        else if (!etaitActive) { c.adhesionDebut = aujourdhui(); c.adhesionFin = plusUnAn(c.adhesionDebut); }
        if (dateOk(d.adhesionFin)) c.adhesionFin = d.adhesionFin;
      }
      sauver(b); return { ok: true };
    }),
    adminPartenaire: demo(function (id, statut) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      var p = b.partenaires.filter(function (x) { return x.id === id; })[0]; if (!p) throw Err("Partenaire introuvable.");
      p.statut = statut; sauver(b); return { ok: true };
    }),
    adminBilletterie: demo(function (evenement, lien, code) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      lien = lienOk(lien);
      var l = b.billetterie.filter(function (x) { return x.evenement === evenement; })[0];
      if (!l) { l = { evenement: evenement }; b.billetterie.push(l); }
      l.lien = lien; l.code = String(code || "").trim();
      sauver(b); return { ok: true };
    }),
    annuaire: demo(function () {
      var b = base(), u = actuel(b); exiger(u);
      if (!active(u)) return { acces: false, membres: [] };
      var noms = {}; b.secteurs.forEach(function (s) { noms[s.id] = s.nom; });
      return { acces: true, membres: b.utilisateurs.filter(function (x) { return x.role === "adherente" && x.annuaire && active(x); }).map(function (x) {
        var a = affichageDe(x), f = { id: x.id, nom: nomAffiche(x), pseudo: a.nom === "pseudo" };
        if (a.email) f.email = x.email;
        if (a.telephone && x.telephone) f.telephone = x.telephone;
        if (a.entreprise) { f.entreprise = x.entreprise; f.activite = x.activite; }
        if (a.secteurs) f.secteurs = (x.secteurs || []).filter(function (s) { return noms[s]; }).map(function (s) { return { id: s, nom: noms[s] }; });
        ["ville", "presentation", "site", "instagram"].forEach(function (k) { if (a[k] && x[k]) f[k] = x[k]; });
        return f;
      }).sort(function (p, q) { return p.nom.localeCompare(q.nom, "fr"); }) };
    }),
    documents: demo(function () {
      var b = base(), u = actuel(b); exiger(u);
      var docs = b.documents.slice().reverse();
      if (u.role === "admin") return docs.map(function (d) { var c = JSON.parse(JSON.stringify(d)), p = b.partenaires.filter(function (x) { return x.id === d.partenaire_id; })[0]; c.partenaire_nom = p ? p.nom : ""; return c; });
      if (u.role === "partenaire") { var f = ficheDe(b, u); return docs.filter(function (d) { return d.destinataires === "partenaires" || (d.destinataires === "partenaire" && f && d.partenaire_id === f.id); }); }
      return active(u) ? docs.filter(function (d) { return d.destinataires === "adherentes"; }) : [];
    }),
    creerDocument: demo(function (d) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      var doc = champsDocument(b, d); doc.id = ++b.prochainId; b.documents.push(doc); sauver(b); return { document: doc };
    }),
    majDocument: demo(function (id, d) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      var doc = b.documents.filter(function (x) { return x.id === id; })[0]; if (!doc) throw Err("Document introuvable.");
      Object.assign(doc, champsDocument(b, d)); sauver(b); return { ok: true };
    }),
    supprimerDocument: demo(function (id) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      b.documents = b.documents.filter(function (x) { return x.id !== id; }); sauver(b); return { ok: true };
    }),
    renvoyerConfirmation: demo(function () { return { ok: true, dejaConfirme: true }; }),
    secteurs: demo(function () { return base().secteurs.slice().sort(function (a, c) { return a.nom.localeCompare(c.nom, "fr"); }); }),
    creerSecteur: demo(function (nom) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]); nom = String(nom || "").trim();
      if (!nom) throw Err("Indiquez le nom du secteur.");
      if (b.secteurs.some(function (s) { return s.nom.toLowerCase() === nom.toLowerCase(); })) throw Err("Ce secteur existe déjà.");
      b.secteurs.push({ id: ++b.prochainId, nom: nom }); sauver(b); return { ok: true };
    }),
    majSecteur: demo(function (id, nom) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]); nom = String(nom || "").trim();
      if (!nom) throw Err("Indiquez le nom du secteur.");
      if (b.secteurs.some(function (s) { return s.id !== id && s.nom.toLowerCase() === nom.toLowerCase(); })) throw Err("Ce secteur existe déjà.");
      b.secteurs.forEach(function (s) { if (s.id === id) s.nom = nom; }); sauver(b); return { ok: true };
    }),
    supprimerSecteur: demo(function (id) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      b.secteurs = b.secteurs.filter(function (s) { return s.id !== id; });
      b.utilisateurs.forEach(function (x) { if (x.secteurs) x.secteurs = x.secteurs.filter(function (s) { return s !== id; }); });
      sauver(b); return { ok: true };
    }),
    mesAchats: demo(function () {
      var b = base(), u = actuel(b); exiger(u);
      return {
        achats: b.achats.filter(function (a) { return a.utilisateur_id === u.id; }).sort(function (a, c) { return a.date < c.date ? 1 : -1; }),
        avis: b.avis.filter(function (a) { return a.utilisateur_id === u.id; }).map(function (a) { return { evenement: a.evenement, note: a.note, commentaire: a.commentaire, statut: a.statut }; }),
        dons: b.dons.filter(function (d) { return d.utilisateur_id === u.id; }).sort(function (a, c) { return a.date < c.date ? 1 : -1; }),
        emailConfirme: true
      };
    }),
    donnerAvis: demo(function (evenement, note, commentaire) {
      var b = base(), u = actuel(b); exiger(u);
      var ok = evPasse(evSite(evenement)) && b.achats.some(function (a) { return a.utilisateur_id === u.id && a.evenement === evenement && a.presence !== "absente"; });
      if (!ok) throw Err("Vous pourrez donner votre avis après l'événement, si vous y avez participé.");
      note = Number(note); if (!(note >= 1 && note <= 5)) throw Err("Choisissez une note de 1 à 5.");
      var av = b.avis.filter(function (a) { return a.utilisateur_id === u.id && a.evenement === evenement; })[0];
      if (!av) { av = { id: ++b.prochainId, utilisateur_id: u.id, evenement: evenement, statut: "publie" }; b.avis.push(av); }
      av.note = note; av.commentaire = String(commentaire || "").trim().slice(0, 1000); av.cree_le = aujourdhui();
      sauver(b); return { ok: true };
    }),
    supprimerAvis: demo(function (evenement) {
      var b = base(), u = actuel(b); exiger(u);
      b.avis = b.avis.filter(function (a) { return !(a.utilisateur_id === u.id && a.evenement === evenement); }); sauver(b); return { ok: true };
    }),
    avisEvenement: demo(function (evenement) {
      var b = base();
      var liste = b.avis.filter(function (a) { return a.evenement === evenement && a.statut === "publie"; }).map(function (a) {
        var x = b.utilisateurs.filter(function (v) { return v.id === a.utilisateur_id; })[0] || { prenom: "Membre" };
        return { note: a.note, commentaire: a.commentaire, date: a.cree_le, auteur: affichageDe(x).nom === "pseudo" && x.pseudo ? x.pseudo : x.prenom };
      });
      return { avis: liste, moyenne: liste.length ? Math.round(liste.reduce(function (s, a) { return s + a.note; }, 0) / liste.length * 10) / 10 : null };
    }),
    adminParticipations: demo(function () {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      var qui = function (id) { return b.utilisateurs.filter(function (v) { return v.id === id; })[0] || {}; };
      return {
        achats: b.achats.slice().sort(function (a, c) { return a.date < c.date ? 1 : -1; }).map(function (a) { var c = JSON.parse(JSON.stringify(a)), v = qui(a.utilisateur_id); c.prenom = v.prenom; c.nom = v.nom; c.source = a.source || "manuel"; c.alerteTarif = a.tarif === "adherente" && !active(a.utilisateur_id ? v : null); return c; }),
        dons: b.dons.slice().sort(function (a, c) { return a.date < c.date ? 1 : -1; }).map(function (d) { var c = JSON.parse(JSON.stringify(d)), v = qui(d.utilisateur_id); c.prenom = v.prenom; c.nom = v.nom; return c; }),
        avis: b.avis.map(function (a) { var c = JSON.parse(JSON.stringify(a)), v = qui(a.utilisateur_id); c.prenom = v.prenom; c.nom = v.nom; c.email = v.email; return c; })
      };
    }),
    adminAjouterAchat: demo(function (d) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      var email = String(d.email || "").trim().toLowerCase();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw Err("Adresse e-mail invalide.");
      if (d.type === "don") {
        var mt = Math.max(0, Number(d.montant) || 0); if (!mt) throw Err("Indiquez le montant du don.");
        var vd = b.utilisateurs.filter(function (x) { return x.email === email; })[0];
        b.dons.push({ id: ++b.prochainId, utilisateur_id: vd ? vd.id : null, email: email, montant: mt, date: dateOk(d.date) ? d.date : aujourdhui(), source: "manuel" });
        sauver(b); return { ok: true, rattache: !!vd };
      }
      var type = ["billet", "adhesion", "autre"].indexOf(d.type) > -1 ? d.type : "billet", ev = type === "billet" ? evSite(d.evenement) : null;
      if (type === "billet" && !ev) throw Err("Choisissez l'événement.");
      var v = b.utilisateurs.filter(function (x) { return x.email === email; })[0];
      var date = /^\d{4}-\d{2}-\d{2}$/.test(d.date || "") ? d.date : aujourdhui();
      b.achats.push({ id: ++b.prochainId, utilisateur_id: v ? v.id : null, email: email, evenement: ev ? ev.id : "", type: type, libelle: String(d.libelle || "").trim() || (ev ? ev.titre : type === "adhesion" ? "Cotisation " + date.slice(0, 4) : "Achat"), montant: Math.max(0, Number(d.montant) || 0), date: date, presence: d.presence || "inscrite", tarif: type === "billet" && ["adherente", "normal"].indexOf(d.tarif) > -1 ? d.tarif : "" });
      if (v && type === "adhesion" && v.role === "adherente") {
        /* un an à partir du paiement, ou prolongation d'un an si l'adhésion court encore */
        var fin = active(v) && v.adhesionFin >= date ? plusUnAn(v.adhesionFin) : plusUnAn(date);
        if (fin >= aujourdhui()) { if (!(active(v) && v.adhesionFin >= date)) v.adhesionDebut = date; v.adhesion = "active"; v.adhesionFin = fin; }
      }
      sauver(b); return { ok: true, rattache: !!v };
    }),
    adminPresence: demo(function (id, presence) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      b.achats.forEach(function (a) { if (a.id === id) a.presence = presence; }); sauver(b); return { ok: true };
    }),
    adminSupprimerAchat: demo(function (id) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      b.achats = b.achats.filter(function (a) { return a.id !== id; }); sauver(b); return { ok: true };
    }),
    adminAvis: demo(function (id, statut) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      b.avis.forEach(function (a) { if (a.id === id) a.statut = statut; }); sauver(b); return { ok: true };
    }),
    evenementsPartenaires: demo(function () {
      var b = base(), limite = new Date(Date.now() - 4 * 36e5).toISOString().slice(0, 16);
      return b.evenementsPartenaires.filter(function (e) { return e.statut === "publie" && (e.fin || e.debut) >= limite; }).map(function (e) {
        var p = b.partenaires.filter(function (x) { return x.id === e.partenaire_id; })[0] || {};
        var c = JSON.parse(JSON.stringify(e)); c.partenaire = p.nom; c.logo = p.logo; c.site = p.site; return c;
      }).filter(function (e) { return e.partenaire; }).sort(function (a, c) { return a.debut < c.debut ? -1 : 1; });
    }),
    mesEvenements: demo(function () {
      var b = base(), u = actuel(b); exiger(u, ["partenaire"]);
      var f = ficheDe(b, u); return b.evenementsPartenaires.filter(function (e) { return f && e.partenaire_id === f.id; }).sort(function (a, c) { return a.debut < c.debut ? 1 : -1; });
    }),
    creerEvenement: demo(function (d) {
      var b = base(), u = actuel(b); exiger(u, ["partenaire"]);
      var e = champsEvP(d); e.id = ++b.prochainId; e.partenaire_id = ficheDe(b, u).id; e.statut = "en_attente";
      b.evenementsPartenaires.push(e); sauver(b); return { ok: true };
    }),
    majEvenement: demo(function (id, d) {
      var b = base(), u = actuel(b); exiger(u, ["partenaire"]);
      var f = ficheDe(b, u), e = b.evenementsPartenaires.filter(function (x) { return x.id === id && f && x.partenaire_id === f.id; })[0];
      if (!e) throw Err("Événement introuvable.");
      Object.assign(e, champsEvP(d), { statut: "en_attente" }); sauver(b); return { ok: true };
    }),
    supprimerEvenement: demo(function (id) {
      var b = base(), u = actuel(b); exiger(u, ["partenaire"]);
      var f = ficheDe(b, u);
      b.evenementsPartenaires = b.evenementsPartenaires.filter(function (x) { return !(x.id === id && f && x.partenaire_id === f.id); }); sauver(b); return { ok: true };
    }),
    adminEvenementPartenaire: demo(function (id, statut) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      b.evenementsPartenaires.forEach(function (e) { if (e.id === id) e.statut = statut; }); sauver(b); return { ok: true };
    }),
    verifier: demo(function (type, j) {
      var b = base();
      if (type === "carte") {
        var u = b.utilisateurs.filter(function (x) { return x.role === "adherente" && x.carteJeton === j; })[0];
        return u ? { type: "carte", trouve: true, nom: nomCourt(u), valide: active(u), fin: u.adhesionFin || null } : { type: "carte", trouve: false };
      }
      var a = b.achats.filter(function (x) { return x.type === "billet" && x.jeton === j; })[0];
      if (!a) return { type: "billet", trouve: false };
      var v = b.utilisateurs.filter(function (x) { return x.id === a.utilisateur_id; })[0], e = evSite(a.evenement);
      return { type: "billet", trouve: true, nom: v ? nomCourt(v) : "", evenement: a.evenement, titre: e ? e.titre : a.libelle, debut: e ? e.debut : null, passe: evPasse(e), presence: a.presence };
    }),
    nouvelleCarte: demo(function () {
      var b = base(), u = actuel(b); exiger(u, ["adherente"]);
      u.carteJeton = jeton(); sauver(b); return { carteJeton: u.carteJeton };
    }),
    pointage: demo(function (j, evenement) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      var a = b.achats.filter(function (x) { return x.type === "billet" && x.jeton === String(j || "").toLowerCase(); })[0];
      if (!a) throw Err("Billet introuvable.");
      var v = b.utilisateurs.filter(function (x) { return x.id === a.utilisateur_id; })[0], nom = v ? v.prenom + " " + v.nom : a.email;
      if (evenement && a.evenement !== evenement) { var e = evSite(a.evenement); return { ok: false, mauvaisEvenement: true, nom: nom, titre: e ? e.titre : a.libelle }; }
      var deja = a.presence === "presente"; a.presence = "presente"; sauver(b);
      return { ok: true, deja: deja, nom: nom, email: a.email, evenement: a.evenement, tarif: a.tarif || "", alerteTarif: a.tarif === "adherente" && !active(v || null) };
    }),
    reinitialiserMdp: demo(function () { throw Err("En démonstration, il n'y a pas de mot de passe : choisissez un des comptes d'exemple."); }),
    changerMdp: demo(function () { return { ok: true }; }),
    syncEvenements: demo(function () { return { ok: true }; }),
    envoyerDemande: demo(function (type, donnees) {
      var b = base(), u = actuel(b), d = {};
      Object.keys(donnees || {}).forEach(function (k) { if (k !== "rgpd" && k !== "_subject") d[k] = String(donnees[k]).slice(0, 2000); });
      b.demandes.push({ id: ++b.prochainId, type: type, donnees: d, email: String(d.email || "").toLowerCase(), utilisateur: u ? u.id : null, traite: false, cree_le: new Date().toISOString() });
      sauver(b); return { ok: true };
    }),
    adminDemandes: demo(function () { var b = base(), u = actuel(b); exiger(u, ["admin"]); return b.demandes.slice().reverse(); }),
    adminDemande: demo(function (id, traite) { var b = base(), u = actuel(b); exiger(u, ["admin"]); b.demandes.forEach(function (d) { if (d.id === id) d.traite = !!traite; }); sauver(b); return { ok: true }; }),
    adminSupprimerDemande: demo(function (id) { var b = base(), u = actuel(b); exiger(u, ["admin"]); b.demandes = b.demandes.filter(function (d) { return d.id !== id; }); sauver(b); return { ok: true }; }),
    surRecuperation: function () {},
    /* propre au mode démo : se connecter d'un clic avec un compte d'exemple */
    comptesDemo: [
      ["adherente@demo.fr", "Adhérente"],
      ["partenaire@demo.fr", "Partenaire"], ["admin@demo.fr", "Bureau (administratrice)"]
    ],
    reinitialiserDemo: function () { effacer(DEMO_KEY); effacer(DEMO_SESSION); }
  };

  /* ---------------- Choix du mode ---------------- */
  var api = { mode: "demo" };
  var choisir = function (impl, mode) { Object.keys(impl).forEach(function (k) { api[k] = impl[k]; }); api.mode = mode; };
  choisir(demoApi, "demo");
  if (enLigne) choisir(supa, "supabase");
  api.pret = Promise.resolve(api.mode);

  /* Utilisatrice connectée, partagée par toutes les pages */
  var courant = null, abonnes = [];
  api.utilisateur = function () { return courant; };
  api.surChangement = function (fn) { abonnes.push(fn); };
  api.definirUtilisateur = function (u) { courant = u || null; abonnes.forEach(function (fn) { try { fn(courant); } catch (e) { console.error(e); } }); };
  api.charge = api.pret.then(function () { return api.moi(); }).then(function (u) { api.definirUtilisateur(u); return u; }, function () { api.definirUtilisateur(null); return null; });

  window.WB_API = api;
})();
