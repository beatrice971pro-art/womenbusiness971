/* =========================================================
   COMPTES, PARTENAIRES, OFFRES, BILLETTERIE
   Tout passe par Supabase, projet « sites-clients », espace « womenbusiness » :
   vrais comptes, e-mails de confirmation, données partagées.
   Toutes les fonctions renvoient une promesse.
   ========================================================= */
(function () {
  "use strict";
  var lire = function (k, d) { try { var v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch (e) { return d; } };
  var ecrire = function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} };
  var effacer = function (k) { try { localStorage.removeItem(k); } catch (e) {} };
  var Err = function (msg) { var e = new Error(msg); e.utilisateur = true; return e; };

  /* ---------------- Mode en ligne : Supabase ----------------
     Projet « sites-clients », espace « womenbusiness » (voir supabase.sql). */
  var C = window.WB_CONFIG || {};
  var sb = C.supabaseUrl && C.supabaseKey && window.supabase ? window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { db: { schema: C.schema || "womenbusiness" } }) : null;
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
      return auth(sb.auth.signInWithPassword({ email: String(email || "").trim().toLowerCase(), password: mdp || "" }))
        .then(function () { return rpc("journal_connexion", { quoi: "connexion" }).catch(function () {}); }) // historique des connexions
        .then(moiSupa);
    },
    /* historique : ouverture de l'outil de gestion ou de Mon espace (une trace par heure au plus) */
    journal: function (quoi) { return rpc("journal_connexion", { quoi: quoi }).catch(function () {}); },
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
    documentFichier: function (id) { return rpc("document_fichier", { did: id }); },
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
    /* le bureau tient à jour la copie des événements de js/events.js dans la base (dates, liens d'inscription) */
    syncEvenements: function (liste) { return rpc("sync_evenements", { liste: liste }); },
    /* formulaires du site, enregistrés en ligne et lus par le bureau */
    envoyerDemande: function (type, donnees) { return rpc("envoyer_demande", { type: type, donnees: donnees }); },
    adminDemandes: function () { return rpc("admin_demandes").then(function (r) { return r.demandes; }); },
    adminDemande: function (id, traite) { return rpc("admin_demande", { did: id, traite: !!traite }); },
    adminSupprimerDemande: function (id) { return rpc("admin_supprimer_demande", { did: id }); },
    /* lien « mot de passe oublié » : appelé quand la personne arrive depuis l'e-mail de réinitialisation */
    surRecuperation: function (fn) { sb.auth.onAuthStateChange(function (evenement) { if (evenement === "PASSWORD_RECOVERY") fn(); }); },
    /* ---- Outil de gestion ---- */
    agenda: function () { return rpc("agenda").then(function (r) { return r.agenda; }); },
    adminEvenement: function (d, publie) { return rpc("admin_evenement", { d: d, publie: publie !== false }); },
    adminRole: function (id, d) { return rpc("admin_role", { uid: id, d: d }); },
    adminJournal: function (f) { return rpc("admin_journal", { f: f || {} }); },
    adminRetirer: function (id) { return rpc("admin_retirer", { uid: id }); },
    creerCompte: function (d) { return comptes(Object.assign({ action: "creer" }, d)); },
    mdpCompte: function (id, mdp) { return comptes({ action: "mdp", uid: id, mdp: mdp }); },
    adminMajMembre: function (id, d) { return rpc("admin_maj_membre", { uid: id, d: d }); },
    /* supprime le compte, et l'identifiant de connexion s'il ne sert à aucun autre site du projet
       (si la fonction serveur n'est pas encore à jour : la fiche seule est supprimée) */
    supprimerCompte: function (id) {
      return comptes({ action: "supprimer", uid: id }).catch(function (e) {
        if (/Action inconnue|pas encore installée/.test(e.message)) return rpc("admin_retirer", { uid: id }).then(function () { return { ok: true, identifiantSupprime: false }; });
        throw e;
      });
    },
    publicationsPubliques: function () { return rpc("publications_publiques").then(function (r) { return r.publications; }); },
    publication: function (id) { return rpc("publication", { pid: Number(String(id).replace(/^p/, "")) }).then(function (r) { return r.publication; }); },
    mesPublications: function () { return rpc("mes_publications").then(function (r) { return r.publications; }); },
    adminPublications: function () { return rpc("admin_publications").then(function (r) { return r.publications; }); },
    enregistrerPublication: function (d) { return rpc("enregistrer_publication", { d: d }).then(function (r) { return r.publication; }); },
    supprimerPublication: function (num) { return rpc("supprimer_publication", { pid: num }); },
    parametresPublics: function () { return rpc("parametres_publics"); },
    adminParametres: function () { return rpc("admin_parametres"); },
    majParametre: function (cle, valeur) { return rpc("maj_parametre", { cle: cle, valeur: valeur }); },
    courriers: function () { return rpc("courriers").then(function (r) { return r.courriers; }); },
    enregistrerCourrier: function (d) { return rpc("enregistrer_courrier", { d: d }); },
    supprimerCourrier: function (id) { return rpc("supprimer_courrier", { cid: id }); },
    annuairePartenaires: function () { return rpc("annuaire_partenaires").then(function (r) { return r.fiches; }); },
    enregistrerFicheAnnuaire: function (d) { return rpc("enregistrer_fiche_annuaire", { d: d }).then(function (r) { return r.fiche; }); },
    supprimerFicheAnnuaire: function (id) { return rpc("supprimer_fiche_annuaire", { aid: id }); }
  };
  /* création de comptes et nouveaux mots de passe : fonction serveur « womenbusiness-comptes » (clé de service côté Supabase) */
  var comptes = function (corps) {
    return sb.functions.invoke("womenbusiness-comptes", { body: corps }).then(function (r) {
      if (!r.error) return r.data;
      var ctx = r.error.context;
      return (ctx && ctx.json ? ctx.json().catch(function () { return {}; }) : Promise.resolve({})).then(function (d) {
        if (d && d.erreur) throw Err(d.erreur);
        if (ctx && ctx.status === 404) throw Err("La fonction « womenbusiness-comptes » n'est pas encore installée dans Supabase (voir LISEZMOI).");
        throw traduire(r.error.message);
      });
    }, function (e) { throw traduire(e && e.message); });
  };

  var fusionnerAgenda = function (liste, lignes) {
    (lignes || []).forEach(function (l) {
      var i = -1; liste.forEach(function (e, j) { if (e.id === l.id) i = j; });
      if (l.publie === false) { if (i > -1) liste.splice(i, 1); return; }
      var e = JSON.parse(JSON.stringify(l.donnees || {})); e.id = l.id; e.gere = true;
      if (!e.deroule) e.deroule = [];
      if (i > -1) liste[i] = e; else liste.push(e);
    });
    liste.sort(function (a, b) { return a.debut < b.debut ? -1 : a.debut > b.debut ? 1 : 0; });
    return liste;
  };

  /* ---------------- Choix du mode ---------------- */
  var api = { mode: "supabase" };
  /* sans la bibliothèque Supabase (hors ligne), chaque appel répond par une erreur claire au lieu de bloquer la page */
  Object.keys(supa).forEach(function (k) {
    api[k] = sb ? supa[k] : function () { return Promise.reject(Err("Connexion à la base impossible. Vérifiez votre accès à Internet.")); };
  });
  if (!sb) { api.moi = function () { return Promise.resolve(null); }; api.agenda = function () { return Promise.resolve([]); }; api.surRecuperation = function () {}; }
  /* pièce jointe d'un document partagé : téléchargée depuis la base, puis enregistrée par le navigateur */
  api.telechargerDocument = function (id) {
    return api.documentFichier(id).then(function (f) {
      var bin = atob(f.data), octets = new Uint8Array(bin.length);
      for (var i = 0; i < bin.length; i++) octets[i] = bin.charCodeAt(i);
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob([octets], { type: f.type || "application/octet-stream" }));
      a.download = f.nom || "document";
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(a.href); }, 60000);
    });
  };
  /* anciennes données de démonstration gardées par le navigateur : effacées */
  effacer("wb_demo_db"); effacer("wb_demo_session");
  api.pret = Promise.resolve(api.mode);
  api.fusionnerAgenda = fusionnerAgenda;
  api.agendaFichier = JSON.parse(JSON.stringify(window.WB_EVENTS || [])); // js/events.js tel quel, avant les modifications de l'outil
  /* l'agenda du site, prêt avant l'affichage des pages (au plus 3 secondes d'attente ; sinon la dernière version connue) */
  var CLE_AGENDA = "wb_agenda_cache";
  api.agendaPret = new Promise(function (ok) {
    var fini = false, finir = function (lignes) { if (fini) return; fini = true; fusionnerAgenda(window.WB_EVENTS || (window.WB_EVENTS = []), lignes); ok(window.WB_EVENTS); };
    setTimeout(function () { finir(lire(CLE_AGENDA, [])); }, 3000);
    api.agenda().then(function (l) { ecrire(CLE_AGENDA, l); finir(l); }, function () { finir(lire(CLE_AGENDA, [])); });
  });

  /* Utilisatrice connectée, partagée par toutes les pages */
  var courant = null, abonnes = [];
  api.utilisateur = function () { return courant; };
  api.surChangement = function (fn) { abonnes.push(fn); };
  api.definirUtilisateur = function (u) { courant = u || null; abonnes.forEach(function (fn) { try { fn(courant); } catch (e) { console.error(e); } }); };
  api.charge = api.pret.then(function () { return api.moi(); }).then(function (u) { api.definirUtilisateur(u); return u; }, function () { api.definirUtilisateur(null); return null; });

  window.WB_API = api;
})();
