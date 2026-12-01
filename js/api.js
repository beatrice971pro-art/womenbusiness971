/* =========================================================
   COMPTES, PARTENAIRES, OFFRES, BILLETTERIE
   - Si le serveur Women Business répond (site hébergé sur le VPS),
     tout passe par lui : vrais comptes, mots de passe protégés.
   - Sinon (aperçu, fichier ouvert directement), le site passe en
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
  var aujourdhui = function () { return new Date().toISOString().slice(0, 10); };
  var annee = new Date().getFullYear();

  /* ---------------- Mode serveur ---------------- */
  var http = function (methode, chemin, corps) {
    return fetch(chemin, {
      method: methode, credentials: "same-origin",
      headers: corps ? { "Content-Type": "application/json" } : {},
      body: corps ? JSON.stringify(corps) : undefined
    }).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) throw Err(d.erreur || "Une erreur est survenue. Réessayez.");
        return d;
      });
    }, function () { throw Err("Connexion impossible. Vérifiez votre accès à Internet."); });
  };
  var serveur = {
    moi: function () { return http("GET", "/api/moi").then(function (d) { return d.utilisateur; }); },
    inscription: function (d) { return http("POST", "/api/inscription", d).then(function (r) { return r.utilisateur; }); },
    connexion: function (email, mdp) { return http("POST", "/api/connexion", { email: email, mdp: mdp }).then(function (r) { return r.utilisateur; }); },
    deconnexion: function () { return http("POST", "/api/deconnexion", {}); },
    majProfil: function (d) { return http("PUT", "/api/moi", d).then(function (r) { return r.utilisateur; }); },
    demanderAdhesion: function (formule) { return http("POST", "/api/moi/adhesion", { formule: formule }).then(function (r) { return r.utilisateur; }); },
    supprimerCompte: function () { return http("DELETE", "/api/moi", {}); },
    partenairesPublics: function () { return http("GET", "/api/partenaires").then(function (r) { return r.partenaires; }); },
    espace: function () { return http("GET", "/api/espace"); },
    billetterie: function () { return http("GET", "/api/billetterie").then(function (r) { return r.liens || {}; }); },
    majFiche: function (d) { return http("PUT", "/api/partenaire", d).then(function (r) { return r.utilisateur; }); },
    mesOffres: function () { return http("GET", "/api/mes-offres").then(function (r) { return r.offres; }); },
    creerOffre: function (d) { return http("POST", "/api/offres", d).then(function (r) { return r.offre; }); },
    majOffre: function (id, d) { return http("PUT", "/api/offres/" + id, d).then(function (r) { return r.offre; }); },
    supprimerOffre: function (id) { return http("DELETE", "/api/offres/" + id, {}); },
    admin: function () { return http("GET", "/api/admin"); },
    adminUtilisateur: function (id, d) { return http("PUT", "/api/admin/utilisateurs/" + id, d); },
    adminPartenaire: function (id, statut) { return http("PUT", "/api/admin/partenaires/" + id, { statut: statut }); },
    adminBilletterie: function (evenement, lien, code) { return http("PUT", "/api/admin/billetterie", { evenement: evenement, lien: lien, code: code }); },
    annuaire: function () { return http("GET", "/api/annuaire"); },
    documents: function () { return http("GET", "/api/documents").then(function (r) { return r.documents; }); },
    creerDocument: function (d) { return http("POST", "/api/admin/documents", d); },
    majDocument: function (id, d) { return http("PUT", "/api/admin/documents/" + id, d); },
    supprimerDocument: function (id) { return http("DELETE", "/api/admin/documents/" + id, {}); }
  };

  /* ---------------- Mode démonstration ---------------- */
  var semer = function () {
    return {
      prochainId: 100,
      utilisateurs: [
        { id: 1, email: "adherente@demo.fr", role: "adherente", prenom: "Maëlys", nom: "Démo", telephone: "", entreprise: "Atelier Maëlys", adhesion: "active", formule: "Adhérente", adhesionAnnee: annee, creeLe: aujourdhui(),
          annuaire: true, activite: "Couture et retouches", presentation: "Créatrice de vêtements sur mesure (profil fictif de démonstration).", ville: "Le Gosier", site: "", instagram: "" },
        { id: 5, email: "sandrine@demo.fr", role: "adherente", prenom: "Sandrine", nom: "Exemple", telephone: "", entreprise: "SL Conseil", adhesion: "active", formule: "Adhérente", adhesionAnnee: annee, creeLe: aujourdhui(),
          annuaire: true, activite: "Expertise comptable", presentation: "Accompagne les créatrices dans leurs premiers pas (profil fictif).", ville: "Baie-Mahault", site: "", instagram: "" },
        { id: 2, email: "visiteuse@demo.fr", role: "adherente", prenom: "Inès", nom: "Démo", telephone: "", entreprise: "", adhesion: "non", formule: "", adhesionAnnee: null, creeLe: aujourdhui() },
        { id: 3, email: "partenaire@demo.fr", role: "partenaire", prenom: "Carole", nom: "Démo", telephone: "0690 00 00 00", entreprise: "Ti Kaz Beauté", adhesion: "non", formule: "", adhesionAnnee: null, creeLe: aujourdhui() },
        { id: 4, email: "admin@demo.fr", role: "admin", prenom: "Bureau", nom: "Women Business", telephone: "", entreprise: "", adhesion: "active", formule: "", adhesionAnnee: annee, creeLe: aujourdhui() }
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
      ]
    };
  };
  var VERSION_DEMO = 2; // à augmenter quand les données d'exemple changent
  var base = function () { var b = lire(DEMO_KEY, null); if (!b || b.version !== VERSION_DEMO) { b = semer(); b.version = VERSION_DEMO; ecrire(DEMO_KEY, b); } return b; };
  var sauver = function (b) { ecrire(DEMO_KEY, b); };
  var actuel = function (b) { var id = lire(DEMO_SESSION, null); return id == null ? null : b.utilisateurs.filter(function (u) { return u.id === id; })[0] || null; };
  var active = function (u) { return !!u && (u.role === "admin" || (u.adhesion === "active" && (!u.adhesionAnnee || u.adhesionAnnee >= annee))); };
  var ficheDe = function (b, u) { return b.partenaires.filter(function (p) { return p.utilisateur_id === u.id; })[0] || null; };
  var profil = function (b, u) {
    if (!u) return null;
    var p = JSON.parse(JSON.stringify(u));
    delete p.mdp;
    p.adhesionActive = active(u);
    if (u.role === "partenaire") p.partenaire = ficheDe(b, u);
    return p;
  };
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
      var u = { id: ++b.prochainId, email: email, role: d.type === "partenaire" ? "partenaire" : "adherente", prenom: d.prenom || "", nom: d.nom || "", telephone: d.telephone || "", entreprise: d.entreprise || "", adhesion: "non", formule: "", adhesionAnnee: null, creeLe: aujourdhui() };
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
      if (u.role === "adherente" && d.annuaire !== undefined) { var s = lienOk(d.site), ig = lienOk(d.instagram); }
      ["prenom", "nom", "email", "telephone", "entreprise"].forEach(function (k) { if (d[k] != null) u[k] = String(d[k]).trim(); });
      if (u.role === "adherente" && d.annuaire !== undefined) {
        ["activite", "presentation", "ville"].forEach(function (k) { u[k] = String(d[k] || "").trim(); });
        u.site = s; u.instagram = ig; u.annuaire = d.annuaire === true;
      }
      sauver(b); return profil(b, u);
    }),
    demanderAdhesion: demo(function (formule) {
      var b = base(), u = actuel(b); exiger(u, ["adherente"]);
      if (u.adhesion !== "active") { u.adhesion = "demande"; u.formule = formule || ""; }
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
        billetterie: b.billetterie
      };
    }),
    adminUtilisateur: demo(function (id, d) {
      var b = base(), u = actuel(b); exiger(u, ["admin"]);
      var c = b.utilisateurs.filter(function (x) { return x.id === id; })[0]; if (!c) throw Err("Compte introuvable.");
      c.adhesion = d.adhesion; if (d.adhesion === "active") c.adhesionAnnee = Number(d.adhesionAnnee) || annee;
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
      return { acces: true, membres: b.utilisateurs.filter(function (x) { return x.role === "adherente" && x.annuaire && active(x); }).map(function (x) {
        return { id: x.id, prenom: x.prenom, nom: x.nom, email: x.email, entreprise: x.entreprise, activite: x.activite || "", presentation: x.presentation || "", ville: x.ville || "", site: x.site || "", instagram: x.instagram || "" };
      }) };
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
    /* propre au mode démo : se connecter d'un clic avec un compte d'exemple */
    comptesDemo: [
      ["adherente@demo.fr", "Adhérente à jour"], ["visiteuse@demo.fr", "Inscrite non adhérente"],
      ["partenaire@demo.fr", "Partenaire"], ["admin@demo.fr", "Bureau (administratrice)"]
    ],
    reinitialiserDemo: function () { effacer(DEMO_KEY); effacer(DEMO_SESSION); }
  };

  /* ---------------- Choix du mode ---------------- */
  var api = { mode: "demo" };
  var choisir = function (impl, mode) { Object.keys(impl).forEach(function (k) { api[k] = impl[k]; }); api.mode = mode; };
  choisir(demoApi, "demo");
  var essai = /^https?:$/.test(location.protocol) ?
    fetch("/api/sante", { credentials: "same-origin" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; }) :
    Promise.resolve(null);
  api.pret = essai.then(function (d) { if (d && d.mode === "serveur") choisir(serveur, "serveur"); return api.mode; });

  /* Utilisatrice connectée, partagée par toutes les pages */
  var courant = null, abonnes = [];
  api.utilisateur = function () { return courant; };
  api.surChangement = function (fn) { abonnes.push(fn); };
  api.definirUtilisateur = function (u) { courant = u || null; abonnes.forEach(function (fn) { try { fn(courant); } catch (e) { console.error(e); } }); };
  api.charge = api.pret.then(function () { return api.moi(); }).then(function (u) { api.definirUtilisateur(u); return u; }, function () { api.definirUtilisateur(null); return null; });

  window.WB_API = api;
})();
