/* =========================================================
   MON ESPACE — tableau de bord selon le profil
   adhérente · partenaire · bureau (administratrice)
   ========================================================= */
(function () {
  "use strict";
  var API = window.WB_API, WB = window.WB, C = window.WB_CONFIG || {};
  if (!API || !WB || document.body.dataset.page !== "espace") return;
  var esc = WB.esc;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var contenu = $("#espace-contenu"), tabsEl = $("#espace-tabs");
  var user = null, onglet = null, onglets = [];
  var ROLES = { adherente: "Espace adhérente", partenaire: "Espace partenaire", admin: "Espace du bureau" };
  var statutPartenaire = { en_attente: ["En attente de validation", ""], publie: ["Publiée", "ok"], masque: ["Masquée", "past"] };

  var toast = function (msg) {
    var t = document.createElement("div");
    $$(".toast").forEach(function (x) { x.remove(); }); // un seul message à la fois
    t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3400);
  };
  var erreur = function (st) { return function (e) { if (st) { st.className = "form-status err"; st.textContent = e.message; } else toast(e.message); }; };
  var donnees = function (f) { var d = {}; new FormData(f).forEach(function (v, k) { d[k] = typeof v === "string" ? v.trim() : v; }); return d; };
  var valide = function (f) {
    var ok = true;
    $$("input, textarea, select", f).forEach(function (i) { var bad = !i.checkValidity(); i.classList.toggle("invalid", bad); if (bad) ok = false; });
    if (!ok) { var st = $(".form-status", f); st.className = "form-status err"; st.textContent = "Complétez les champs obligatoires."; }
    return ok;
  };
  var dateFr = function (iso) { return iso ? new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }) : ""; };
  var idCompte = function (v) { return /^\d+$/.test(String(v)) ? Number(v) : String(v); };
  var aujourdhuiGp = function () { return new Date(Date.now() - 4 * 36e5).toISOString().slice(0, 10); }; // date du jour en Guadeloupe
  var vide = function (txt) { return '<p class="empty-box">' + txt + "</p>"; };

  /* ---------------- En-tête ---------------- */
  var entete = function () {
    $("#espace-role").textContent = user ? ROLES[user.role] : "Mon espace";
    $("#espace-titre").innerHTML = user ? "Bonjour <em>" + esc(user.prenom || "") + "</em>" : "Mon <em>espace</em>";
    $("#espace-intro").textContent = !user ? "Connectez-vous pour retrouver vos avantages, les offres de nos partenaires ou gérer votre fiche partenaire." :
      user.role === "partenaire" ? "Gérez votre fiche et vos offres réservées aux adhérentes Women Business." :
      user.role === "admin" ? "Validez les adhésions et les partenaires, partagez les documents (supports, replays, kit, bilans, conventions), gérez les offres et la billetterie adhérente." :
      "Vos avantages, les offres de nos partenaires et de l'association.";
    $("#espace-actions").innerHTML = user ? (user.role === "admin" ? '<a class="btn btn-small" href="gestion.html">Outil de gestion</a>' : "") + '<button class="btn btn-ghost btn-small" data-logout>Se déconnecter</button>' :
      '<button class="btn" data-open-account="connexion">Se connecter</button><button class="btn btn-ghost" data-open-account="creer">Créer mon compte</button>';
    document.title = (user ? ROLES[user.role] : "Mon espace") + " · Women Business";
  };

  /* ---------------- Onglets ---------------- */
  var definirOnglets = function () {
    if (!user) return [];
    if (user.role === "partenaire") return [["fiche", "Ma fiche"], ["annonces", "Infos du bureau"], ["offres", "Mes offres"], ["evenements", "Mes événements"], ["docs", "Kit, bilans, convention"], ["reseau", "Le réseau"], ["achats", "Mes achats et avis"], ["infos", "Mon compte"]];
    if (user.role === "admin") return [["membres", "Adhésions"], ["messages", "Messages reçus"], ["pointage", "Accueil et pointage"], ["partenaires", "Partenaires"], ["participations", "Participations et avis"], ["docs", "Documents"], ["secteurs", "Secteurs"], ["asso", "Offres de l'association"], ["billets", "Billetterie adhérente"], ["reseau", "Vue adhérente"], ["infos", "Mon compte"]];
    return [["accueil", "Mon adhésion"], ["annonces", "Infos du bureau"], ["reseau", "Offres et partenaires"], ["annuaire", "Annuaire des membres"], ["docs", "Supports et replays"], ["billets", "Billetterie adhérente"], ["achats", "Mes achats et avis"], ["infos", "Ma fiche"]];
  };
  var afficher = function (id) {
    onglet = id;
    if (typeof stopScanner === "function") stopScanner(); // on coupe la caméra en quittant le pointage
    tabsEl.innerHTML = onglets.map(function (o) { return '<button role="tab" data-onglet="' + o[0] + '" aria-selected="' + (o[0] === id) + '">' + o[1] + "</button>"; }).join("");
    try { history.replaceState(null, "", "#" + id); } catch (e) {}
    contenu.innerHTML = '<p class="small-muted">Chargement…</p>';
    (VUES[id] || VUES.infos)();
  };
  tabsEl.addEventListener("click", function (e) { var b = e.target.closest("[data-onglet]"); if (b) afficher(b.dataset.onglet); });

  /* ---------------- Cartes communes ---------------- */
  var carteOffre = function (o, nomPartenaire) {
    return '<article class="offer">' + (o.avantage ? '<span class="offer-tag">' + esc(o.avantage) + "</span>" : "") +
      "<h3>" + esc(o.titre) + "</h3>" + (nomPartenaire ? '<p class="offer-by">' + esc(nomPartenaire) + "</p>" : "") +
      (o.description ? "<p>" + esc(o.description) + "</p>" : "") +
      '<div class="offer-foot">' + (o.code ? 'Code : <code class="code">' + esc(o.code) + "</code>" : "") +
      (o.fin ? "<span>Jusqu'au " + esc(dateFr(o.fin)) + "</span>" : "") +
      (o.lien ? '<a href="' + esc(o.lien) + '" target="_blank" rel="noopener">En profiter →</a>' : "") + "</div></article>";
  };
  var carteLogo = function (p) {
    return '<div class="partner-logo">' + (p.logo ? '<img src="' + esc(p.logo) + '" alt="">' : "<span>" + esc((p.nom || "?").charAt(0)) + "</span>") + "</div>";
  };

  var VUES = {};

  /* Adhérente : statut d'adhésion */
  VUES.accueil = function () {
    var a = user.adhesionActive, d = user.adhesion === "demande";
    contenu.innerHTML = '<div class="dash-grid">' +
      '<section class="dash-card"><h3>Mon adhésion</h3>' +
        (a ? '<span class="badge ok">Adhérente' + (user.adhesionFin ? " jusqu'au " + esc(dateFr(user.adhesionFin)) : "") + "</span>" +
            (user.adhesionDebut ? '<p class="small-muted">Membre depuis le ' + esc(dateFr(user.adhesionDebut)) + "</p>" : "") +
            "<p>Vous profitez du tarif adhérente sur tous nos événements et des offres de nos partenaires.</p>" +
            (user.adhesionFin && user.adhesionFin <= new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10) ? '<p><b>Votre adhésion se termine bientôt.</b> Renouvelez-la pour garder vos avantages : la nouvelle année s\'ajoute à la fin de celle en cours.</p><a class="btn btn-small" href="adherer.html#formulaire">Renouveler</a>' : "") :
         user.adhesion === "active" && user.adhesionFin ? '<span class="badge past">Adhésion terminée le ' + esc(dateFr(user.adhesionFin)) + "</span><p>Renouvelez votre adhésion pour retrouver le tarif adhérente et les offres de nos partenaires.</p><a class=\"btn btn-small\" href=\"adherer.html#formulaire\">Renouveler</a>" :
         d ? '<span class="badge">Demande en cours</span><p>Nous avons bien reçu votre demande' + (user.formule ? " (" + esc(user.formule) + ")" : "") + ". Dès réception de votre cotisation, le bureau active votre adhésion : vos avantages apparaîtront ici.</p>" :
         '<span class="badge past">Non adhérente</span><p>Adhérez pour profiter du tarif réduit sur nos événements et des offres de nos partenaires.</p><a class="btn btn-small" href="adherer.html#formulaire">Adhérer</a>') +
      "</section>" +
      '<section class="dash-card"><h3>Prochain rendez-vous</h3>' + prochain() + "</section></div>" + carteAdherente();
  };
  /* Carte d'adhérente numérique : les partenaires scannent le QR code pour vérifier l'adhésion */
  var carteAdherente = function () {
    if (!a_carte()) return "";
    return '<section class="carte-adh" aria-label="Ma carte d\'adhérente"><div class="carte-recto">' +
      '<div class="carte-tete"><img src="img/logo.png" alt="" width="44" height="44"><span>Women <em>Business</em></span></div>' +
      '<p class="carte-titre">Carte d\'adhérente</p><p class="carte-nom">' + esc(user.prenom + " " + user.nom) + "</p>" +
      (user.adhesionFin ? '<p class="carte-fin">Valable jusqu\'au ' + esc(dateFr(user.adhesionFin)) + "</p>" : "") +
      '</div><div class="carte-qr">' + window.WB_QR.svg(window.WB_QR.lien("carte", user.carteJeton), "QR code de ma carte d'adhérente") + "</div></section>" +
      '<div class="carte-actions"><button class="btn btn-small" data-carte-grand>Afficher en grand</button><button class="linkish" data-carte-nouvelle>Carte perdue ou partagée ? Générer un nouveau QR code</button></div>' +
      '<p class="small-muted">Présentez ce QR code chez nos partenaires : en le scannant avec leur téléphone, ils voient votre prénom et la validité de votre adhésion, rien d\'autre.</p>';
  };
  var a_carte = function () { return user.role === "adherente" && user.adhesionActive && user.carteJeton && window.WB_QR; };
  var prochain = function () {
    var n = WB.upcoming()[0];
    return n ? "<p><b>" + esc(n.titre) + "</b><br>" + esc(WB.quand(n)) + '</p><button class="btn btn-ghost btn-small" data-event="' + n.id + '">Programme et billets</button>' : "<p>Le programme arrive bientôt.</p>";
  };

  /* Publications du bureau adressées aux adhérentes ou aux partenaires (outil de gestion) */
  VUES.annonces = function () {
    API.mesPublications().then(function (l) {
      if (!l.length) {
        contenu.innerHTML = vide(user.role === "adherente" && !user.adhesionActive ? "Les informations du bureau sont réservées aux adhérentes à jour de leur cotisation." : "Pas de nouvelle information du bureau pour le moment.");
        return;
      }
      contenu.innerHTML = '<div class="annonces">' + l.map(function (p) {
        var lignes = String(p.contenu || "").split(/\n+/).filter(function (x) { return x.trim(); });
        return '<article class="annonce">' + (p.image ? '<img src="' + esc(p.image) + '" alt="">' : "") + "<div>" +
          '<p class="small-muted"><span class="pill">' + esc(p.categorie) + "</span> " + esc(dateFr(p.date)) + "</p><h3>" + esc(p.titre) + "</h3>" +
          (p.resume ? "<p><b>" + esc(p.resume) + "</b></p>" : "") + lignes.slice(0, 3).map(function (x) { return "<p>" + esc(x.replace(/^(## |- )/, "")) + "</p>"; }).join("") +
          '<a class="btn btn-ghost btn-small" href="article.html?id=' + encodeURIComponent(p.id) + '">Lire en entier</a></div></article>';
      }).join("") + "</div>";
    }).catch(erreur());
  };

  /* Annuaire des partenaires et offres (adhérentes, partenaires publiés, bureau) */
  VUES.reseau = function () {
    API.espace().then(function (d) {
      if (!d.acces) {
        contenu.innerHTML = '<div class="locked"><h2>Réservé aux adhérentes</h2><p>' +
          (user.role === "partenaire" ? "Le réseau sera visible dès que le bureau aura validé votre fiche." :
           user.adhesion === "demande" ? "Votre adhésion est en cours de validation : les offres apparaîtront ici dès qu'elle sera active." :
           "Les offres de nos partenaires et de l'association sont réservées aux adhérentes.") + "</p>" +
          (user.role === "adherente" && user.adhesion !== "demande" ? '<a class="btn" href="adherer.html">Adhérer</a>' : "") + "</div>";
        return;
      }
      var toutes = [];
      d.partenaires.forEach(function (p) { p.offres.forEach(function (o) { toutes.push(carteOffre(o, p.nom)); }); });
      contenu.innerHTML =
        '<div class="espace-block"><h2>Les offres de l\'association</h2>' + (d.association.length ? '<div class="offers">' + d.association.map(function (o) { return carteOffre(o, "Women Business"); }).join("") + "</div>" : vide("Aucune offre pour le moment.")) + "</div>" +
        '<div class="espace-block"><h2>Les offres de nos partenaires</h2>' + (toutes.length ? '<div class="offers">' + toutes.join("") + "</div>" : vide("Nos partenaires préparent leurs offres : revenez bientôt !")) + "</div>" +
        '<div class="espace-block"><h2>L\'annuaire des partenaires</h2>' + (d.partenaires.length ? '<div class="partners">' + d.partenaires.map(function (p) {
          var liens = [];
          if (p.site) liens.push('<a href="' + esc(p.site) + '" target="_blank" rel="noopener">Site</a>');
          if (p.instagram) liens.push('<a href="' + esc(p.instagram) + '" target="_blank" rel="noopener">Instagram</a>');
          if (p.telephone) liens.push('<a href="tel:' + esc(p.telephone.replace(/\s/g, "")) + '">' + esc(p.telephone) + "</a>");
          return '<article class="partner">' + carteLogo(p) + "<div><h3>" + esc(p.nom) + "</h3>" + (p.categorie ? '<p class="offer-by">' + esc(p.categorie) + "</p>" : "") +
            (p.description ? "<p>" + esc(p.description) + "</p>" : "") + (p.adresse ? '<p class="small-muted">' + esc(p.adresse) + "</p>" : "") +
            (liens.length ? '<p class="partner-links">' + liens.join(" · ") + "</p>" : "") + "</div></article>";
        }).join("") + "</div>" : vide("Aucun partenaire publié pour le moment.")) + "</div>";
    }, erreur());
  };

  /* Adhérente : liens de billetterie réservés aux adhérentes, pour les événements à venir */
  VUES.billets = function () {
    if (user.role === "admin") return VUES.billetsAdmin();
    var evts = WB.upcoming();
    if (!user.adhesionActive) {
      contenu.innerHTML = '<div class="locked"><h2>Réservé aux adhérentes</h2><p>Une fois votre adhésion active, vous retrouverez ici le lien de billetterie réservé aux adhérentes pour chaque événement.</p></div>';
      return;
    }
    API.billetterie().then(function (liens) {
      contenu.innerHTML = evts.length ? '<div class="tickets">' + evts.map(function (e) {
        var l = liens[e.id];
        return '<article class="ticket-line"><div><b>' + esc(e.titre) + "</b><span>" + esc(WB.quand(e)) + "</span></div>" +
          (l ? '<a class="btn btn-small" href="' + esc(l.lien) + '" target="_blank" rel="noopener">Acheter mon billet</a>' + (l.code ? '<small>Code : <code class="code">' + esc(l.code) + "</code></small>" : "") :
            '<span class="small-muted">Billetterie bientôt ouverte</span>') + "</article>";
      }).join("") + "</div>" : vide("Aucun événement à venir pour le moment.");
    }, erreur());
  };

  /* Annuaire des membres (adhérentes qui ont accepté d'y figurer, avec ce qu'elles ont choisi de montrer) */
  VUES.annuaire = function () {
    Promise.all([API.annuaire(), API.secteurs()]).then(function (r) {
      var d = r[0], secteurs = r[1];
      if (!d.acces) { contenu.innerHTML = '<div class="locked"><h2>Réservé aux adhérentes</h2><p>L\'annuaire des membres et de leurs entreprises est accessible aux adhérentes.</p></div>'; return; }
      var moi = d.membres.some(function (m) { return m.id === user.id; });
      contenu.innerHTML = '<div class="status-line">' + (moi ? "Votre fiche figure dans l'annuaire. " : "Vous n'apparaissez pas dans l'annuaire. ") +
          '<button class="linkish" data-onglet-aller="infos">' + (moi ? "Modifier ma fiche" : "Y figurer") + "</button></div>" +
        '<div class="annuaire-filtres"><label class="search"><span class="sr-only">Rechercher une membre</span><input type="search" id="annuaire-q" placeholder="Rechercher : nom, activité, ville…"></label>' +
        '<label class="select-filtre"><span class="sr-only">Secteur d\'activité</span><select id="annuaire-secteur"><option value="">Tous les secteurs</option>' +
          secteurs.map(function (s) { return '<option value="' + s.id + '">' + esc(s.nom) + "</option>"; }).join("") + "</select></label></div>" +
        '<div class="partners" id="annuaire-liste"></div>';
      var n = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };
      var rendre = function () {
        var q = $("#annuaire-q").value.trim(), sec = Number($("#annuaire-secteur").value) || 0;
        var liste = d.membres.filter(function (m) {
          var sm = m.secteurs || [];
          return (!sec || sm.some(function (s) { return s.id === sec; })) &&
            (!q || n([m.nom, m.entreprise, m.activite, m.ville, m.presentation, sm.map(function (s) { return s.nom; }).join(" ")].join(" ")).indexOf(n(q)) > -1);
        });
        $("#annuaire-liste").innerHTML = liste.length ? liste.map(function (m) {
          var liens = [];
          if (m.email) liens.push('<a href="mailto:' + esc(m.email) + '">Écrire</a>');
          if (m.telephone) liens.push('<a href="tel:' + esc(m.telephone.replace(/\s/g, "")) + '">' + esc(m.telephone) + "</a>");
          if (m.site) liens.push('<a href="' + esc(m.site) + '" target="_blank" rel="noopener">Site</a>');
          if (m.instagram) liens.push('<a href="' + esc(m.instagram) + '" target="_blank" rel="noopener">Instagram</a>');
          var init = m.nom.split(/\s+/).map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase();
          return '<article class="partner"><div class="partner-logo"><span>' + esc(init || "?") + "</span></div><div><h3>" + esc(m.nom) + "</h3>" +
            ([m.entreprise, m.activite].filter(Boolean).length ? '<p class="offer-by">' + esc([m.entreprise, m.activite].filter(Boolean).join(" · ")) + "</p>" : "") +
            (m.secteurs && m.secteurs.length ? '<p class="tags">' + m.secteurs.map(function (s) { return '<span class="tag-secteur">' + esc(s.nom) + "</span>"; }).join("") + "</p>" : "") +
            (m.presentation ? "<p>" + esc(m.presentation) + "</p>" : "") + (m.ville ? '<p class="small-muted">' + esc(m.ville) + "</p>" : "") +
            (liens.length ? '<p class="partner-links">' + liens.join(" · ") + "</p>" : "") + "</div></article>";
        }).join("") : vide(q || sec ? "Aucune membre ne correspond à votre recherche." : "Aucune fiche publiée pour le moment.");
      };
      rendre();
      $("#annuaire-q").addEventListener("input", rendre);
      $("#annuaire-secteur").addEventListener("change", rendre);
    }, erreur());
  };

  /* Documents : supports et replays (adhérentes), kit, bilans et convention (partenaires), gestion (bureau) */
  var CATS = { support: "Support d'atelier", replay: "Replay", kit: "Kit de communication", bilan: "Bilan de visibilité", convention: "Convention", autre: "Document" };
  var carteDoc = function (d, admin) {
    var pour = d.destinataires === "adherentes" ? "Adhérentes" : d.destinataires === "partenaires" ? "Tous les partenaires" : "Partenaire : " + (d.partenaire_nom || "?");
    return '<article class="doc"><span class="doc-cat">' + esc(CATS[d.categorie] || "Document") + "</span><h3>" + esc(d.titre) + "</h3>" +
      (d.description ? "<p>" + esc(d.description) + "</p>" : "") +
      '<div class="offer-foot">' + (d.fichier ? '<button class="linkish" data-telecharger="' + d.id + '">⤓ Télécharger</button>' : "") + (d.lien ? '<a href="' + esc(d.lien) + '" target="_blank" rel="noopener">Ouvrir →</a>' : "") + (admin ? "<span>" + esc(pour) + "</span>" : "") + "</div>" +
      (admin ? '<div class="offer-admin-bar"><button class="linkish" data-doc-modif="' + d.id + '">Modifier</button><button class="link-danger" data-doc-suppr="' + d.id + '">Supprimer</button></div>' : "") + "</article>";
  };
  VUES.docs = function () {
    if (user.role === "admin") return VUES.docsAdmin();
    if (user.role === "adherente" && !user.adhesionActive) { contenu.innerHTML = '<div class="locked"><h2>Réservé aux adhérentes</h2><p>Les supports et replays de nos ateliers sont accessibles aux adhérentes.</p></div>'; return; }
    API.documents().then(function (docs) {
      var ordre = user.role === "partenaire" ? ["convention", "bilan", "kit", "autre"] : ["support", "replay", "autre"];
      var html = ordre.map(function (c) {
        var l = docs.filter(function (d) { return (d.categorie === c) || (c === "autre" && ordre.indexOf(d.categorie) < 0); });
        return l.length ? '<div class="espace-block"><h2>' + esc(c === "kit" ? "Kit de communication" : c === "bilan" ? "Bilans de visibilité" : c === "convention" ? "Ma convention" : c === "support" ? "Supports des ateliers" : c === "replay" ? "Replays" : "Autres documents") + '</h2><div class="offers">' + l.map(function (d) { return carteDoc(d); }).join("") + "</div></div>" : "";
      }).join("");
      contenu.innerHTML = html || vide(user.role === "partenaire" ? "Le bureau déposera ici votre kit de communication, vos bilans de visibilité et votre convention." : "Les supports et replays des prochains ateliers seront déposés ici.");
    }, erreur());
  };
  var formDoc = function (d, partenaires) {
    d = d || { destinataires: "adherentes", categorie: "support" };
    var opt = function (v, t, cur) { return '<option value="' + v + '"' + (v === cur ? " selected" : "") + ">" + t + "</option>"; };
    return '<form class="card form" data-esp="doc" data-id="' + (d.id || "") + '" novalidate><h3>' + (d.id ? "Modifier le document" : "Partager un document") + "</h3>" +
      '<div class="row2"><label>Pour<select name="destinataires" data-doc-pour>' + opt("adherentes", "Les adhérentes", d.destinataires) + opt("partenaires", "Tous les partenaires", d.destinataires) + opt("partenaire", "Un partenaire en particulier", d.destinataires) + "</select></label>" +
      '<label>Type<select name="categorie">' + Object.keys(CATS).map(function (k) { return opt(k, CATS[k], d.categorie); }).join("") + "</select></label></div>" +
      '<label data-doc-partenaire' + (d.destinataires === "partenaire" ? "" : " hidden") + '>Partenaire<select name="partenaire_id">' + partenaires.map(function (p) { return opt(String(p.id), esc(p.nom || "Sans nom"), String(d.partenaire_id)); }).join("") + "</select></label>" +
      '<label>Titre<input name="titre" required maxlength="150" value="' + esc(d.titre || "") + '"></label>' +
      '<label>Pièce jointe (PDF, Word, Excel, image… 4 Mo maximum)<input type="file" data-doc-fichier accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.zip,image/*"></label>' +
      (d.fichier ? '<p class="small-muted">Pièce jointe actuelle : <b>' + esc(d.fichier.nom) + "</b>. Choisissez un autre fichier pour la remplacer.</p>" : "") +
      '<label>ou un lien (Google Drive, YouTube non répertorié, Dropbox…)<input type="url" name="lien" placeholder="https://" value="' + esc(d.lien || "") + '"></label>' +
      '<label>Description (facultatif)<textarea name="description" rows="2" maxlength="600">' + esc(d.description || "") + "</textarea></label>" +
      '<p class="small-muted">Pensez à régler le partage du fichier sur « toute personne disposant du lien » : seules les personnes concernées voient ce lien sur le site.</p>' +
      '<div class="form-actions"><button class="btn" type="submit">' + (d.id ? "Enregistrer" : "Partager") + "</button>" + (d.id ? '<button class="btn btn-ghost" type="button" data-doc-annuler>Annuler</button>' : "") + '</div><p class="form-status" role="status"></p></form>';
  };
  VUES.docsAdmin = function () {
    Promise.all([API.documents(), API.admin()]).then(function (r) {
      var docs = r[0], partenaires = r[1].partenaires;
      contenu._docs = {}; docs.forEach(function (d) { contenu._docs[d.id] = d; });
      contenu._partenaires = partenaires;
      contenu.innerHTML = '<div class="split offers-admin"><div>' + formDoc(null, partenaires) + '</div><div><h2>Documents partagés</h2>' +
        (docs.length ? '<div class="docs-list">' + docs.map(function (d) { return carteDoc(d, true); }).join("") + "</div>" : vide("Aucun document partagé pour le moment.")) + "</div></div>";
    }, erreur());
  };

  /* Mon compte (tout le monde) — et fiche annuaire pour les adhérentes */
  var CHAMPS_VISIBLES = [["email", "Mon e-mail"], ["telephone", "Mon téléphone"], ["entreprise", "Mon entreprise et mon activité"], ["secteurs", "Mes secteurs d'activité"],
    ["ville", "Ma ville"], ["presentation", "Ma présentation"], ["site", "Mon site internet"], ["instagram", "Mon Instagram"]];
  VUES.infos = function () {
    var adh = user.role === "adherente";
    var rendre = function (secteurs) {
      var a = user.affichage || {}, mes = user.secteurs || [];
      var opt = function (v, t) { return '<option value="' + v + '"' + ((a.nom || "complet") === v ? " selected" : "") + ">" + t + "</option>"; };
      contenu.innerHTML = '<form class="card form narrow-form" data-esp="profil" novalidate><h3>Mes informations</h3>' +
        '<div class="row2"><label>Prénom<input name="prenom" required value="' + esc(user.prenom) + '"></label><label>Nom<input name="nom" required value="' + esc(user.nom) + '"></label></div>' +
        '<div class="row2"><label>E-mail<input type="email" name="email" required value="' + esc(user.email) + '"></label><label>Téléphone<input type="tel" name="telephone" value="' + esc(user.telephone || "") + '"></label></div>' +
        '<label>Entreprise ou projet<input name="entreprise" value="' + esc(user.entreprise || "") + '"></label>' +
        (adh ? '<fieldset class="annuaire-fiche"><legend>Ma fiche dans l\'annuaire des membres</legend>' +
          '<div class="row2"><label>Pseudo (facultatif)<input name="pseudo" maxlength="40" placeholder="ex. MaëlysCrée" value="' + esc(user.pseudo || "") + '"></label>' +
          '<label>Je m\'affiche sous<select name="nomAffiche">' + opt("complet", "Mon prénom et mon nom") + opt("prenom", "Mon prénom seulement") + opt("pseudo", "Mon pseudo") + "</select></label></div>" +
          '<div class="row2"><label>Activité<input name="activite" maxlength="80" placeholder="ex. Cosmétiques naturels" value="' + esc(user.activite || "") + '"></label><label>Ville<input name="ville" maxlength="80" value="' + esc(user.ville || "") + '"></label></div>' +
          '<fieldset class="secteurs-choix"><legend>Mes secteurs d\'activité <small>(5 maximum)</small></legend><div class="checks">' +
            secteurs.map(function (s) { return '<label class="check-pill"><input type="checkbox" name="secteur" value="' + s.id + '"' + (mes.indexOf(s.id) > -1 ? " checked" : "") + "><span>" + esc(s.nom) + "</span></label>"; }).join("") + "</div></fieldset>" +
          '<label>Présentation<textarea name="presentation" rows="3" maxlength="600" placeholder="Votre activité, ce que vous proposez, ce que vous cherchez…">' + esc(user.presentation || "") + "</textarea></label>" +
          '<div class="row2"><label>Site internet<input type="url" name="site" placeholder="https://" value="' + esc(user.site || "") + '"></label><label>Instagram<input type="url" name="instagram" placeholder="https://www.instagram.com/…" value="' + esc(user.instagram || "") + '"></label></div>' +
          '<fieldset class="secteurs-choix"><legend>Ce que je montre dans l\'annuaire</legend><div class="checks">' +
            CHAMPS_VISIBLES.map(function (c) { return '<label class="check-pill"><input type="checkbox" name="voir_' + c[0] + '"' + (a[c[0]] ? " checked" : "") + "><span>" + c[1] + "</span></label>"; }).join("") + "</div></fieldset>" +
          '<label class="check"><input type="checkbox" name="annuaire"' + (user.annuaire ? " checked" : "") + "> J'accepte de figurer dans l'annuaire des membres, visible par les autres adhérentes, avec uniquement les informations cochées ci-dessus. Je peux retirer ma fiche à tout moment en décochant cette case.</label></fieldset>" : "") +
        '<label>Nouveau mot de passe (laisser vide pour le garder)<input type="password" name="mdp" minlength="8" autocomplete="new-password"></label>' +
        '<button class="btn" type="submit">Enregistrer</button><p class="form-status" role="status"></p></form>' +
        '<div class="danger-zone"><p>Supprimer mon compte efface définitivement mes informations' + (user.role === "partenaire" ? ", ma fiche, mes offres et mes événements" : "") + '.</p><button class="link-danger" data-delete>Supprimer mon compte</button></div>';
    };
    if (adh) API.secteurs().then(rendre, erreur()); else rendre([]);
  };

  /* Historique : achats, participations et avis (adhérentes et partenaires) */
  var PRESENCE = { inscrite: "Inscrite", presente: "Présente", absente: "Absente" };
  var etoilesHtml = function (n) { return '<span class="stars" aria-label="' + n + ' sur 5">' + "★★★★★".slice(0, n) + '<span class="off">' + "★★★★★".slice(n) + "</span></span>"; };
  VUES.achats = function () {
    API.mesAchats().then(function (r) {
      var avis = {}; r.avis.forEach(function (a) { avis[a.evenement] = a; });
      var passes = [], lignes = r.achats.map(function (a) {
        var ev = a.evenement ? WB.findEvent(a.evenement) : null, passe = ev && WB.isPast(ev);
        if (passe && a.presence !== "absente" && passes.indexOf(ev) < 0) passes.push(ev);
        return "<tr><td>" + esc(dateFr(a.date)) + "</td><td><b>" + esc(ev ? ev.titre : a.libelle) + "</b>" + (ev && a.libelle && a.libelle !== ev.titre ? "<br><small>" + esc(a.libelle) + "</small>" : "") + "</td>" +
          "<td>" + (a.type === "adhesion" ? "Cotisation" : a.type === "billet" ? "Billet" : "Achat") + "</td><td>" + (a.montant ? String(a.montant).replace(".", ",") + " €" : "Gratuit") + "</td>" +
          "<td>" + (a.type === "billet" ? '<span class="badge ' + (a.presence === "presente" ? "ok" : a.presence === "absente" ? "past" : "") + '">' + (passe || a.presence !== "inscrite" ? PRESENCE[a.presence] : "À venir") + "</span>" +
            (a.jeton && ev && !passe && window.WB_QR ? ' <button class="btn btn-small btn-ghost" data-billet="' + esc(a.jeton) + '" data-billet-ev="' + ev.id + '">Mon billet</button>' : "") : "") + "</td></tr>";
      });
      /* les dons rejoignent l'historique, à leur date */
      var dons = r.dons || [], totalDons = dons.reduce(function (s, d) { return s + d.montant; }, 0);
      dons.forEach(function (d) { lignes.push({ date: d.date, html: "<tr><td>" + esc(dateFr(d.date)) + "</td><td><b>Don à Women Business</b><br><small>Merci pour votre soutien !</small></td><td>Don</td><td>" + String(d.montant).replace(".", ",") + " €</td><td></td></tr>" }); });
      lignes = lignes.map(function (l, i) { return typeof l === "string" ? { date: (r.achats[i] || {}).date || "", html: l } : l; })
        .sort(function (x, y) { return x.date < y.date ? 1 : x.date > y.date ? -1 : 0; }).map(function (l) { return l.html; });
      contenu.innerHTML = (r.emailConfirme ? "" : '<div class="status-line">Confirmez votre adresse e-mail pour retrouver ici vos billets et votre cotisation. <button class="linkish" data-renvoyer>Renvoyer l\'e-mail de confirmation</button></div>') +
        '<div class="espace-block"><h2>Mes participations et mes avis</h2>' + (passes.length ? '<div class="offers">' + passes.map(function (ev) {
          var a = avis[ev.id];
          return '<article class="doc avis-carte"><span class="doc-cat">' + esc(WB.fmtDate(ev.start)) + "</span><h3>" + esc(ev.titre) + "</h3>" +
            (a ? "<p>" + etoilesHtml(a.note) + (a.statut === "masque" ? ' <small class="small-muted">(masqué par le bureau)</small>' : "") + "</p>" + (a.commentaire ? "<p>« " + esc(a.commentaire) + " »</p>" : "") +
              '<div class="offer-admin-bar"><button class="linkish" data-avis-ecrire="' + ev.id + '">Modifier mon avis</button><button class="link-danger" data-avis-suppr="' + ev.id + '">Supprimer</button></div>' :
              '<button class="btn btn-small" data-avis-ecrire="' + ev.id + '">Donner mon avis</button>') + "</article>";
        }).join("") + "</div>" : vide("Après chaque événement auquel vous avez participé, vous pourrez donner votre avis ici.")) + "</div>" +
        '<div class="espace-block"><h2>Mes achats et mes dons</h2>' + (totalDons ? '<p class="status-line">Vous avez soutenu l\'association à hauteur de <b>' + String(Math.round(totalDons * 100) / 100).replace(".", ",") + " €</b>. Merci !</p>" : "") +
          (lignes.length ? '<div class="table-wrap"><table class="admin-table"><thead><tr><th>Date</th><th>Achat</th><th>Type</th><th>Montant</th><th>Participation</th></tr></thead><tbody>' + lignes.join("") + "</tbody></table></div>" :
          vide("Vos billets, votre cotisation et vos dons apparaîtront ici, quelques minutes après votre paiement sur HelloAsso.")) +
          '<p class="small-muted">Envie de soutenir l\'association ? <a href="association.html#don">Faire un don</a></p></div>';
      contenu._avis = avis;
    }, erreur());
  };
  var formAvis = function (ev, a) {
    a = a || {};
    return '<h2 id="modal-title">Mon avis</h2><p class="lead">' + esc(ev.titre) + " · " + esc(WB.fmtDate(ev.start)) + "</p>" +
      '<form class="form" data-esp="avis" data-ev="' + ev.id + '" novalidate><fieldset class="note-choix"><legend>Ma note</legend>' +
        [5, 4, 3, 2, 1].map(function (n) { return '<label><input type="radio" name="note" value="' + n + '"' + (a.note === n ? " checked" : "") + ' required><span aria-hidden="true">★</span><span class="sr-only">' + n + " sur 5</span></label>"; }).join("") + "</fieldset>" +
        '<label>Mon commentaire (facultatif)<textarea name="commentaire" rows="4" maxlength="1000" placeholder="Ce que vous avez aimé, ce qui pourrait être amélioré…">' + esc(a.commentaire || "") + "</textarea></label>" +
        '<p class="small-muted">Votre avis est publié sur la fiche de l\'événement, signé de votre ' + ((user.affichage || {}).nom === "pseudo" && user.pseudo ? "pseudo" : "prénom") + ".</p>" +
        '<button class="btn" type="submit">Publier mon avis</button><p class="form-status" role="status"></p></form>';
  };

  /* Partenaire : ses événements (publiés dans l'agenda après validation du bureau) */
  var STATUT_EV = { en_attente: ["En attente de validation", ""], publie: ["Publié dans l'agenda", "ok"], refuse: ["Non retenu", "past"] };
  var formEvP = function (e) {
    e = e || {};
    return '<form class="card form" data-esp="evp" data-id="' + (e.id || "") + '" novalidate><h3>' + (e.id ? "Modifier l'événement" : "Proposer un événement") + "</h3>" +
      '<label>Titre<input name="titre" required maxlength="120" value="' + esc(e.titre || "") + '"></label>' +
      '<div class="row2"><label>Début<input type="datetime-local" name="debut" required value="' + esc(e.debut || "") + '"></label><label>Fin (facultatif)<input type="datetime-local" name="fin" value="' + esc(e.fin || "") + '"></label></div>' +
      '<div class="row2"><label>Lieu<input name="lieu" maxlength="200" value="' + esc(e.lieu || "") + '"></label><label>Tarif (facultatif)<input name="tarif" maxlength="120" placeholder="ex. 20 € · -20 % adhérentes" value="' + esc(e.tarif || "") + '"></label></div>' +
      '<label>Description<textarea name="description" rows="3" maxlength="1500">' + esc(e.description || "") + "</textarea></label>" +
      '<label>Lien d\'inscription ou d\'information (facultatif)<input type="url" name="lien" placeholder="https://" value="' + esc(e.lien || "") + '"></label>' +
      '<p class="small-muted">Le bureau valide chaque événement avant sa publication dans l\'agenda du site. Une modification repasse par la validation.</p>' +
      '<div class="form-actions"><button class="btn" type="submit">' + (e.id ? "Enregistrer" : "Proposer") + "</button>" + (e.id ? '<button class="btn btn-ghost" type="button" data-evp-annuler>Annuler</button>' : "") + '</div><p class="form-status" role="status"></p></form>';
  };
  var carteEvP = function (e, admin) {
    var st = STATUT_EV[e.statut] || STATUT_EV.en_attente, d = new Date(e.debut + ":00-04:00");
    return '<article class="doc"><span class="doc-cat">' + esc(WB.fmtLong(d)) + " · " + WB.fmtHeure(d) + "</span><h3>" + esc(e.titre) + "</h3>" +
      (admin ? '<p class="offer-by">' + esc(e.partenaire || "") + "</p>" : "") + (e.lieu ? "<p>" + esc(e.lieu) + (e.tarif ? " · " + esc(e.tarif) : "") + "</p>" : "") +
      (e.description ? "<p>" + esc(e.description) + "</p>" : "") +
      '<div class="offer-admin-bar"><span class="badge ' + st[1] + '">' + st[0] + "</span>" +
      (admin ? (e.statut !== "publie" ? '<button class="btn btn-small" data-evp-statut="publie" data-id="' + e.id + '">Publier</button>' : "") + (e.statut !== "refuse" ? '<button class="link-danger" data-evp-statut="refuse" data-id="' + e.id + '">Refuser</button>' : "") :
        '<button class="linkish" data-evp-modif="' + e.id + '">Modifier</button><button class="link-danger" data-evp-suppr="' + e.id + '">Supprimer</button>') + "</div></article>";
  };
  VUES.evenements = function () {
    API.mesEvenements().then(function (liste) {
      contenu._evp = {}; liste.forEach(function (e) { contenu._evp[e.id] = e; });
      contenu.innerHTML = (user.partenaire && user.partenaire.statut !== "publie" ? '<div class="status-line">Vos événements seront visibles dans l\'agenda une fois votre fiche partenaire publiée par le bureau.</div>' : "") +
        '<div class="split offers-admin"><div>' + formEvP() + '</div><div><h2>Mes événements</h2>' +
        (liste.length ? '<div class="docs-list">' + liste.map(function (e) { return carteEvP(e); }).join("") + "</div>" : vide("Proposez votre premier événement : atelier, lancement, portes ouvertes…")) + "</div></div>";
    }, erreur());
  };

  /* Bureau : les dons reçus, avec le total de l'année en cours */
  var listeDons = function (dons) {
    var annee = String(new Date().getFullYear()), total = dons.filter(function (d) { return d.date.slice(0, 4) === annee; }).reduce(function (s, d) { return s + d.montant; }, 0);
    var euros = function (n) { return String(Math.round(n * 100) / 100).replace(".", ",") + " €"; };
    return '<div class="espace-block"><h2>Dons</h2>' + (dons.length ? '<p class="status-line"><b>' + euros(total) + "</b> reçus en " + annee + " · " + dons.length + " don" + (dons.length > 1 ? "s" : "") + " au total.</p>" +
      '<div class="table-wrap"><table class="admin-table"><thead><tr><th>Date</th><th>Donatrice ou donateur</th><th>Montant</th><th></th></tr></thead><tbody>' +
      dons.map(function (d) {
        return "<tr><td>" + esc(dateFr(d.date)) + "</td><td>" + (d.prenom ? "<b>" + esc(d.prenom + " " + (d.nom || "")) + "</b><br>" : "") + "<small>" + esc(d.email) + "</small></td><td>" + euros(d.montant) + "</td><td><small>" + (d.source === "helloasso" ? "HelloAsso" : "Saisie manuelle") + "</small></td></tr>";
      }).join("") + "</tbody></table></div>" : vide("Aucun don pour le moment. Les dons faits sur HelloAsso apparaîtront ici automatiquement.")) + "</div>";
  };

  /* Bureau : participations (achats, présence) et avis */
  VUES.participations = function () {
    API.adminParticipations().then(function (r) {
      var evs = (window.WB_EVENTS || []).slice().sort(function (a, b) { return a.debut < b.debut ? 1 : -1; });
      var titre = function (id) { var e = WB.findEvent(id); return e ? e.titre + " · " + WB.fmtDate(e.start) : id; };
      contenu.innerHTML = '<p class="status-line">Les achats HelloAsso arrivent automatiquement (voir la notice de mise en ligne). Ajoutez ici ceux payés autrement (AssoConnect, espèces, virement) : ils sont rattachés au compte qui a la même adresse e-mail.</p>' +
        '<form class="card form achat-form" data-esp="achat" novalidate><h3>Ajouter un achat ou une participation</h3>' +
          '<div class="row2"><label>E-mail de la personne<input type="email" name="email" required></label><label>Type<select name="type" data-achat-type><option value="billet">Billet</option><option value="adhesion">Cotisation</option><option value="don">Don</option><option value="autre">Autre</option></select></label></div>' +
          '<div class="row2" data-achat-ev><label>Événement<select name="evenement">' + evs.map(function (e) { return '<option value="' + e.id + '">' + esc(titre(e.id)) + "</option>"; }).join("") + "</select></label>" +
            '<label>Tarif payé<select name="tarif"><option value="normal">Tarif normal</option><option value="adherente">Tarif adhérente</option></select></label></div>' +
          '<div class="row2"><label>Montant (€)<input type="number" name="montant" min="0" step="0.01" value="0"></label><label>Date du paiement<input type="date" name="date"></label></div>' +
          '<label data-achat-ev>Présence<select name="presence"><option value="inscrite">Inscrite</option><option value="presente">Présente</option><option value="absente">Absente</option></select></label>' +
          '<button class="btn" type="submit">Ajouter</button><p class="form-status" role="status"></p></form>' +
        '<div class="espace-block"><h2>Derniers achats</h2>' + (r.achats.length ? '<div class="table-wrap"><table class="admin-table"><thead><tr><th>Date</th><th>Personne</th><th>Achat</th><th>Montant</th><th>Présence</th><th></th></tr></thead><tbody>' +
          r.achats.map(function (a) {
            return "<tr><td>" + esc(dateFr(a.date)) + "</td><td>" + (a.prenom ? "<b>" + esc(a.prenom + " " + (a.nom || "")) + "</b><br>" : "") + "<small>" + esc(a.email) + (a.prenom ? "" : " · pas de compte") + "</small></td>" +
              "<td>" + esc(a.evenement ? titre(a.evenement) : a.libelle) + "<br><small>" + (a.source === "helloasso" ? "HelloAsso" : "Saisie manuelle") + "</small> " + badgeTarif(a) + "</td><td>" + (a.montant ? String(a.montant).replace(".", ",") + " €" : "—") + "</td>" +
              "<td>" + (a.type === "billet" ? '<select data-presence="' + a.id + '" aria-label="Présence">' + Object.keys(PRESENCE).map(function (k) { return '<option value="' + k + '"' + (a.presence === k ? " selected" : "") + ">" + PRESENCE[k] + "</option>"; }).join("") + "</select>" : "Cotisation") + "</td>" +
              '<td><button class="link-danger" data-achat-suppr="' + a.id + '">Retirer</button></td></tr>';
          }).join("") + "</tbody></table></div>" : vide("Aucun achat enregistré pour le moment.")) + "</div>" +
        listeDons(r.dons || []) +
        '<div class="espace-block"><h2>Avis des participantes</h2>' + (r.avis.length ? '<div class="docs-list">' + r.avis.map(function (a) {
          return '<article class="doc"><span class="doc-cat">' + esc(titre(a.evenement)) + "</span><p>" + etoilesHtml(a.note) + " · <b>" + esc((a.prenom || "") + " " + (a.nom || "")) + "</b></p>" + (a.commentaire ? "<p>« " + esc(a.commentaire) + " »</p>" : "") +
            '<div class="offer-admin-bar"><span class="badge ' + (a.statut === "publie" ? "ok" : "past") + '">' + (a.statut === "publie" ? "Publié" : "Masqué") + "</span>" +
            '<button class="linkish" data-avis-statut="' + (a.statut === "publie" ? "masque" : "publie") + '" data-id="' + a.id + '">' + (a.statut === "publie" ? "Masquer" : "Publier") + "</button></div></article>";
        }).join("") + "</div>" : vide("Aucun avis pour le moment.")) + "</div>";
    }, erreur());
  };

  /* Bureau : accueil des participantes le jour J — scan des billets (QR code) et liste des présences */
  var badgeTarif = function (a) {
    if (a.tarif !== "adherente") return "";
    return a.alerteTarif ? '<span class="badge alerte" title="Tarif adhérente payé sans adhésion active">Tarif adhérente · adhésion introuvable</span>' : '<span class="badge tarif-adh">Tarif adhérente</span>';
  };
  var arretScanner = null, dernierScan = { texte: "", t: 0 };
  var stopScanner = function () { if (arretScanner) { arretScanner(); arretScanner = null; } };
  VUES.pointage = function () {
    stopScanner();
    var maintenant = Date.now();
    var evs = (window.WB_EVENTS || []).filter(function (e) { return e.end.getTime() > maintenant - 864e5; }).sort(function (a, b) { return a.start - b.start; });
    if (!evs.length) evs = (window.WB_EVENTS || []).slice().sort(function (a, b) { return b.start - a.start; });
    var evId = contenu._pointageEv && evs.some(function (e) { return e.id === contenu._pointageEv; }) ? contenu._pointageEv : evs[0].id;
    contenu._pointageEv = evId;
    contenu.innerHTML = '<div class="pointage">' +
      '<label class="pointage-ev">Événement<select id="pointage-ev">' + evs.map(function (e) { return '<option value="' + e.id + '"' + (e.id === evId ? " selected" : "") + ">" + esc(e.titre + " · " + WB.fmtDate(e.start)) + "</option>"; }).join("") + "</select></label>" +
      '<div class="scan-zone"><div class="scan-video"><video id="scan-video" playsinline muted></video><div class="scan-cadre" aria-hidden="true"></div><p class="scan-repos" id="scan-repos">Caméra éteinte</p></div>' +
        '<div class="scan-cote"><button class="btn" id="scan-btn">Scanner les billets</button>' +
        '<div class="scan-resultat" id="scan-resultat" role="status" aria-live="assertive"><p class="small-muted">Scannez le QR code du billet (sur le téléphone de la participante ou imprimé).</p></div>' +
        '<form class="pointage-manuel" id="pointage-manuel"><label>Ou saisissez le code du billet<input name="code" autocomplete="off" placeholder="32 caractères sous le QR code"></label><button class="btn btn-ghost btn-small" type="submit">Valider</button></form></div></div>' +
      '<div class="espace-block"><h2 id="pointage-compte">Participantes</h2><div id="pointage-liste"><p class="small-muted">Chargement…</p></div></div></div>';
    var resultat = $("#scan-resultat");
    var afficherResultat = function (etat, titre, detail) {
      resultat.className = "scan-resultat " + etat;
      resultat.innerHTML = '<p class="scan-titre">' + titre + "</p>" + (detail ? "<p>" + detail + "</p>" : "");
    };
    var chargerListe = function () {
      API.adminParticipations().then(function (r) {
        var billets = r.achats.filter(function (a) { return a.type === "billet" && a.evenement === contenu._pointageEv; });
        var presentes = billets.filter(function (a) { return a.presence === "presente"; }).length;
        $("#pointage-compte").textContent = presentes + " présente" + (presentes > 1 ? "s" : "") + " sur " + billets.length + " billet" + (billets.length > 1 ? "s" : "");
        $("#pointage-liste").innerHTML = billets.length ? '<div class="table-wrap"><table class="admin-table"><thead><tr><th>Participante</th><th>Billet</th><th>Présence</th></tr></thead><tbody>' +
          billets.sort(function (a, b) { return ((a.prenom || a.email) + "").localeCompare((b.prenom || b.email) + "", "fr"); }).map(function (a) {
            return "<tr><td><b>" + esc(a.prenom ? a.prenom + " " + (a.nom || "") : a.email) + "</b>" + (a.prenom ? "<br><small>" + esc(a.email) + "</small>" : "") + "</td><td>" + esc(a.libelle || "") + "<br><small>" + (a.montant ? String(a.montant).replace(".", ",") + " €" : "Gratuit") + "</small> " + badgeTarif(a) + "</td>" +
              '<td><select data-presence="' + a.id + '" aria-label="Présence">' + Object.keys(PRESENCE).map(function (k) { return '<option value="' + k + '"' + (a.presence === k ? " selected" : "") + ">" + PRESENCE[k] + "</option>"; }).join("") + "</select></td></tr>";
          }).join("") + "</tbody></table></div>" : vide("Aucun billet pour cet événement pour le moment.");
      }, erreur());
    };
    var pointer = function (texte) {
      var now = Date.now();
      if (texte === dernierScan.texte && now - dernierScan.t < 3000) return; // même billet encore devant la caméra
      dernierScan = { texte: texte, t: now };
      var q = window.WB_QR.lire(texte);
      if (!q) return afficherResultat("non", "QR code non reconnu", "Ce n'est pas un billet Women Business.");
      if (q.type === "carte") return afficherResultat("attention", "C'est une carte d'adhérente", "Demandez le billet de l'événement (dans Mon espace › Mes achats et avis).");
      API.pointage(q.jeton, contenu._pointageEv).then(function (r) {
        if (r.mauvaisEvenement) afficherResultat("non", "Billet d'un autre événement", esc(r.nom) + " · " + esc(r.titre));
        else if (r.deja) afficherResultat("attention", "Déjà accueillie", esc(r.nom) + " a déjà été pointée pour cet événement.");
        else if (r.alerteTarif) {
          afficherResultat("attention", "Tarif adhérente à vérifier", esc(r.nom) + (r.email && r.email !== r.nom ? " (" + esc(r.email) + ")" : "") + " a payé le <b>tarif adhérente</b>, mais aucune adhésion active n'est trouvée pour cette adresse." +
            '<p class="scan-alerte">Demandez sa carte d\'adhérente (QR code dans Mon espace), ou proposez d\'adhérer ou de régler la différence. Présence enregistrée.</p>');
          if (navigator.vibrate) navigator.vibrate([80, 60, 80]);
        }
        else { afficherResultat("ok", "Bienvenue " + esc(r.nom) + " !", "Présence enregistrée."); if (navigator.vibrate) navigator.vibrate(120); }
        chargerListe();
      }, function (e) { afficherResultat("non", "Billet introuvable", esc(e.message)); });
    };
    $("#pointage-ev").addEventListener("change", function (e) { contenu._pointageEv = e.target.value; chargerListe(); afficherResultat("", "", ""); resultat.innerHTML = '<p class="small-muted">Événement changé : vous pouvez scanner.</p>'; });
    $("#pointage-manuel").addEventListener("submit", function (e) { e.preventDefault(); var c = e.target.code.value.trim(); if (c) { dernierScan = { texte: "", t: 0 }; pointer(c); e.target.code.value = ""; } });
    $("#scan-btn").addEventListener("click", function () {
      var btn = this;
      if (arretScanner) { stopScanner(); btn.textContent = "Scanner les billets"; $("#scan-repos").hidden = false; return; }
      btn.textContent = "Arrêter la caméra"; $("#scan-repos").hidden = true;
      arretScanner = window.WB_QR.scanner($("#scan-video"), pointer, function (err) {
        stopScanner(); btn.textContent = "Scanner les billets"; $("#scan-repos").hidden = false;
        afficherResultat("non", "Caméra indisponible", esc(err.message || "Impossible d'ouvrir la caméra.") + " Vous pouvez saisir le code à la main.");
      });
    });
    chargerListe();
  };

  /* Bureau : les formulaires du site (adhésion, inscription, contact, partenariat, Awards, lettre d'information) */
  var TYPES_DEM = { adhesion: "Adhésion", inscription: "Inscription à un événement", contact: "Contact", partenariat: "Partenariat", candidature: "Candidature Awards", newsletter: "Lettre d'information" };
  var CHAMPS_DEM = { prenom: "Prénom", nom: "Nom", email: "E-mail", telephone: "Téléphone", entreprise: "Entreprise", structure: "Structure", activite: "Activité", situation: "Situation",
    formule: "Formule", objet: "Objet", message: "Message", evenement: "Événement", tarif: "Tarif", besoins: "Besoins particuliers", soutien: "Formule envisagée",
    candidate: "Candidate", trophee: "Trophée", statuts: "Valeurs acceptées" };
  VUES.messages = function () {
    API.adminDemandes().then(function (liste) {
      var filtre = contenu._filtreDem || "", aTraiter = liste.filter(function (d) { return !d.traite; }).length;
      var vues = liste.filter(function (d) { return !filtre || (filtre === "atraiter" ? !d.traite : d.type === filtre); });
      contenu.innerHTML = '<p class="status-line"><b>' + aTraiter + " message" + (aTraiter > 1 ? "s" : "") + " à traiter</b> sur " + liste.length + ". Les formulaires du site arrivent ici ; cochez « Traité » une fois la réponse faite.</p>" +
        '<label class="select-filtre"><span class="sr-only">Filtrer</span><select data-dem-filtre><option value="">Tous les messages</option><option value="atraiter"' + (filtre === "atraiter" ? " selected" : "") + ">À traiter</option>" +
          Object.keys(TYPES_DEM).map(function (k) { return '<option value="' + k + '"' + (filtre === k ? " selected" : "") + ">" + TYPES_DEM[k] + "</option>"; }).join("") + "</select></label>" +
        (vues.length ? '<div class="docs-list messages">' + vues.map(function (d) {
          var champs = Object.keys(d.donnees || {}).filter(function (k) { return d.donnees[k]; }).map(function (k) {
            var v = esc(d.donnees[k]);
            if (k === "email") v = '<a href="mailto:' + esc(d.donnees[k]) + '">' + v + "</a>";
            if (k === "telephone") v = '<a href="tel:' + esc(String(d.donnees[k]).replace(/\s/g, "")) + '">' + v + "</a>";
            return "<dt>" + esc(CHAMPS_DEM[k] || k) + "</dt><dd>" + v + "</dd>";
          }).join("");
          return '<article class="doc message' + (d.traite ? " traite" : "") + '"><span class="doc-cat">' + esc(TYPES_DEM[d.type] || d.type) + " · " + esc(new Date(d.cree_le).toLocaleString("fr-FR", { dateStyle: "long", timeStyle: "short" })) + "</span>" +
            '<dl class="message-champs">' + champs + "</dl>" +
            '<div class="offer-admin-bar"><label class="check"><input type="checkbox" data-dem-traite="' + d.id + '"' + (d.traite ? " checked" : "") + "> Traité</label>" +
            (d.email ? '<a class="linkish" href="mailto:' + esc(d.email) + "?subject=" + encodeURIComponent("Women Business · " + (TYPES_DEM[d.type] || "")) + '">Répondre</a>' : "") +
            '<button class="link-danger" data-dem-suppr="' + d.id + '">Supprimer</button></div></article>';
        }).join("") + "</div>" : vide(filtre ? "Aucun message dans cette catégorie." : "Aucun message pour le moment. Les formulaires du site arriveront ici."));
    }, erreur());
  };

  /* Bureau : liste des secteurs d'activité proposés dans les fiches */
  VUES.secteurs = function () {
    API.secteurs().then(function (liste) {
      contenu.innerHTML = '<div class="narrow-form"><p class="status-line">Les adhérentes choisissent jusqu\'à 5 secteurs dans cette liste pour leur fiche. Supprimer un secteur le retire aussi des fiches qui l\'avaient choisi.</p>' +
        '<form class="card form secteur-ajout" data-esp="secteur" novalidate><label>Nouveau secteur<input name="nom" required maxlength="60" placeholder="ex. Agriculture et environnement"></label><button class="btn" type="submit">Ajouter</button><p class="form-status" role="status"></p></form>' +
        '<ul class="secteurs-liste">' + liste.map(function (s) {
          return '<li><form class="secteur-ligne" data-esp="secteur" data-id="' + s.id + '" novalidate><input name="nom" required maxlength="60" value="' + esc(s.nom) + '" aria-label="Nom du secteur"><button class="linkish" type="submit">Renommer</button><button class="link-danger" type="button" data-secteur-suppr="' + s.id + '">Supprimer</button><p class="form-status" role="status"></p></form></li>';
        }).join("") + "</ul></div>";
    }, erreur());
  };

  /* Partenaire : fiche */
  VUES.fiche = function () {
    var p = user.partenaire || {};
    var st = statutPartenaire[p.statut] || statutPartenaire.en_attente;
    contenu.innerHTML = '<div class="status-line">Statut de votre fiche : <span class="badge ' + st[1] + '">' + st[0] + "</span>" +
      (p.statut === "publie" ? " Elle est visible par les adhérentes connectées et votre logo apparaît sur la page Partenaires." :
       p.statut === "masque" ? " Contactez le bureau pour la rendre à nouveau visible." : " Complétez-la : le bureau la publie après vérification.") + "</div>" +
      '<form class="card form" data-esp="fiche" novalidate><h3>Ma fiche partenaire</h3>' +
      '<div class="logo-edit">' + carteLogo(p) + '<div><label>Logo (PNG ou JPEG)<input type="file" accept="image/png,image/jpeg,image/webp" data-logo-file></label><input type="hidden" name="logo" value="' + esc(p.logo || "") + '">' + (p.logo ? '<button type="button" class="linkish" data-logo-remove>Retirer le logo</button>' : "") + "</div></div>" +
      '<div class="row2"><label>Nom de l\'entreprise<input name="nom" required value="' + esc(p.nom || "") + '"></label><label>Activité<input name="categorie" placeholder="ex. Beauté, Restauration, Conseil" value="' + esc(p.categorie || "") + '"></label></div>' +
      '<label>Présentation<textarea name="description" rows="4" maxlength="1500" placeholder="Votre activité en quelques lignes">' + esc(p.description || "") + "</textarea></label>" +
      '<div class="row2"><label>Site internet<input type="url" name="site" placeholder="https://" value="' + esc(p.site || "") + '"></label><label>Instagram<input type="url" name="instagram" placeholder="https://www.instagram.com/…" value="' + esc(p.instagram || "") + '"></label></div>' +
      '<div class="row2"><label>Téléphone<input type="tel" name="telephone" value="' + esc(p.telephone || "") + '"></label><label>Adresse<input name="adresse" value="' + esc(p.adresse || "") + '"></label></div>' +
      '<button class="btn" type="submit">Enregistrer ma fiche</button><p class="form-status" role="status"></p></form>';
  };

  /* Offres : partenaire (les siennes) ou bureau (celles de l'association) */
  var formOffre = function (o) {
    o = o || {};
    return '<form class="card form" data-esp="offre" data-id="' + (o.id || "") + '" novalidate><h3>' + (o.id ? "Modifier l'offre" : "Nouvelle offre") + "</h3>" +
      '<div class="row2"><label>Titre<input name="titre" required maxlength="120" placeholder="ex. Soin du visage découverte" value="' + esc(o.titre || "") + '"></label><label>Avantage<input name="avantage" maxlength="60" placeholder="ex. -20 %, 1 offert…" value="' + esc(o.avantage || "") + '"></label></div>' +
      '<label>Description et conditions<textarea name="description" rows="3" maxlength="1000">' + esc(o.description || "") + "</textarea></label>" +
      '<div class="row2"><label>Code promo (facultatif)<input name="code" maxlength="60" value="' + esc(o.code || "") + '"></label><label>Valable jusqu\'au (facultatif)<input type="date" name="fin" value="' + esc(o.fin || "") + '"></label></div>' +
      '<label>Lien pour en profiter (facultatif)<input type="url" name="lien" placeholder="https://" value="' + esc(o.lien || "") + '"></label>' +
      '<label class="check"><input type="checkbox" name="active"' + (o.id && !o.active ? "" : " checked") + "> Offre visible par les adhérentes</label>" +
      '<div class="form-actions"><button class="btn" type="submit">' + (o.id ? "Enregistrer" : "Publier l'offre") + "</button>" + (o.id ? '<button class="btn btn-ghost" type="button" data-offre-annuler>Annuler</button>' : "") + '</div><p class="form-status" role="status"></p></form>';
  };
  var listeOffres = function () {
    API.mesOffres().then(function (offres) {
      var cache = {}; offres.forEach(function (o) { cache[o.id] = o; });
      contenu.innerHTML = '<div class="split offers-admin"><div>' + formOffre() + '</div><div><h2>' + (user.role === "admin" ? "Offres de l'association" : "Mes offres") + "</h2>" +
        (offres.length ? offres.map(function (o) {
          var expiree = o.fin && o.fin < new Date().toISOString().slice(0, 10);
          return '<div class="offer-admin">' + carteOffre(o) + '<div class="offer-admin-bar"><span class="badge ' + (o.active && !expiree ? "ok" : "past") + '">' + (expiree ? "Expirée" : o.active ? "Visible" : "Masquée") + "</span>" +
            '<button class="linkish" data-offre-modif="' + o.id + '">Modifier</button><button class="link-danger" data-offre-suppr="' + o.id + '">Supprimer</button></div></div>';
        }).join("") : vide("Aucune offre pour le moment. Créez la première avec le formulaire.")) + "</div></div>";
      contenu._offres = cache;
    }, erreur());
  };
  VUES.offres = listeOffres;
  VUES.asso = listeOffres;

  /* Bureau : adhésions */
  VUES.membres = function () {
    API.admin().then(function (d) {
      var membres = d.utilisateurs.filter(function (u) { return u.role === "adherente"; });
      var demandes = membres.filter(function (u) { return u.adhesion === "demande"; }).length;
      contenu.innerHTML = '<p class="status-line">' + membres.length + " compte" + (membres.length > 1 ? "s" : "") + " adhérente · <b>" + demandes + " demande" + (demandes > 1 ? "s" : "") + " à valider</b>. Activez l'adhésion dès que la cotisation est reçue (HelloAsso, AssoConnect, espèces…).</p>" +
        '<div class="table-wrap"><table class="admin-table"><thead><tr><th>Nom</th><th>Contact</th><th>Formule</th><th>Annuaire</th><th>Adhésion</th></tr></thead><tbody>' +
        membres.map(function (u) {
          return "<tr><td><b>" + esc(u.prenom + " " + u.nom) + "</b>" + (u.entreprise ? "<br><small>" + esc(u.entreprise) + "</small>" : "") + "</td>" +
            '<td><a href="mailto:' + esc(u.email) + '">' + esc(u.email) + "</a>" + (u.telephone ? "<br><small>" + esc(u.telephone) + "</small>" : "") +
              (u.emailConfirme ? "" : '<br><small class="non-confirme">Adresse non confirmée</small>' + '<small> : elle doit cliquer sur le lien reçu par e-mail</small>') + "</td><td>" + esc(u.formule || "—") + "</td>" +
            "<td>" + (u.annuaire ? "Oui" : '<small>Non</small>') + "</td>" +
            '<td><select data-adhesion="' + u.id + '" aria-label="Adhésion de ' + esc(u.prenom) + '">' +
              [["non", "Non adhérente"], ["demande", "Demande en cours"], ["active", "Active"]].map(function (o) { return '<option value="' + o[0] + '"' + (u.adhesion === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") +
            "</select>" +
            (u.adhesion === "active" && u.adhesionFin ? '<label class="fin-adhesion' + (u.adhesionFin < aujourdhuiGp() ? " expiree" : "") + '">' + (u.adhesionFin < aujourdhuiGp() ? "Terminée le" : "Jusqu'au") +
              ' <input type="date" data-fin="' + u.id + '" value="' + esc(u.adhesionFin) + '"></label>' : "") + "</td></tr>";
        }).join("") + "</tbody></table></div>" + (membres.length ? "" : vide("Aucun compte adhérente pour le moment."));
    }, erreur());
  };

  /* Bureau : partenaires */
  VUES.partenaires = function () {
    API.admin().then(function (d) {
      var evp = d.evenementsPartenaires || [], attente = evp.filter(function (e) { return e.statut === "en_attente"; }).length;
      contenu.innerHTML = '<div class="espace-block"><h2>Événements proposés par les partenaires' + (attente ? ' <span class="badge">' + attente + " à valider</span>" : "") + "</h2>" +
        (evp.length ? '<div class="offers">' + evp.map(function (e) { return carteEvP(e, true); }).join("") + "</div>" : vide("Aucun événement proposé pour le moment.")) + "</div>" +
        '<div class="espace-block"><h2>Fiches partenaires</h2>' + (d.partenaires.length ? '<div class="partners">' + d.partenaires.map(function (p) {
        var st = statutPartenaire[p.statut] || statutPartenaire.en_attente;
        return '<article class="partner">' + carteLogo(p) + "<div><h3>" + esc(p.nom || "Sans nom") + ' <span class="badge ' + st[1] + '">' + st[0] + "</span></h3>" +
          '<p class="small-muted">' + esc(p.categorie || "Activité non renseignée") + (p.email ? " · " + esc(p.email) : "") + " · " + p.offres.length + " offre" + (p.offres.length > 1 ? "s" : "") + "</p>" +
          (p.description ? "<p>" + esc(p.description) + "</p>" : "") +
          '<div class="form-actions">' + (p.statut !== "publie" ? '<button class="btn btn-small" data-partenaire="' + p.id + '" data-statut="publie">Publier</button>' : "") +
          (p.statut === "publie" ? '<button class="btn btn-ghost btn-small" data-partenaire="' + p.id + '" data-statut="masque">Masquer</button>' : "") + "</div></div></article>";
      }).join("") + "</div>" : vide("Aucun partenaire inscrit pour le moment. Les entreprises créent leur espace depuis la page Partenaires.")) + "</div>";
    }, erreur());
  };

  /* Bureau : liens de billetterie au tarif adhérente */
  VUES.billetsAdmin = function () {
    API.admin().then(function (d) {
      var liens = {}; (d.billetterie || []).forEach(function (l) { liens[l.evenement] = l; });
      contenu.innerHTML = '<p class="status-line">Le <b>lien d\'inscription public</b> se renseigne dans l\'<a href="gestion.html#agenda">outil de gestion › Agenda</a>. Ici, collez le lien HelloAsso ou AssoConnect <b>réservé aux adhérentes</b> (ou le code promo) : seules les adhérentes le verront.</p>' +
        WB.upcoming().map(function (e) {
          var l = liens[e.id] || {};
          return '<form class="card form ticket-admin" data-esp="billet" data-ev="' + e.id + '" novalidate><div><b>' + esc(e.titre) + "</b><span>" + esc(WB.quand(e)) + "</span>" +
            '<span class="small-muted">Lien public : ' + (e.billetterie ? "renseigné ✓" : "à renseigner dans l\'outil de gestion") + "</span></div>" +
            '<label>Lien réservé aux adhérentes<input type="url" name="lien" placeholder="https://www.helloasso.com/…" value="' + esc(l.lien || "") + '"></label>' +
            '<label>Code promo (facultatif)<input name="code" value="' + esc(l.code || "") + '"></label>' +
            '<button class="btn btn-small" type="submit">Enregistrer</button><p class="form-status" role="status"></p></form>';
        }).join("");
    }, erreur());
  };

  /* ---------------- Actions ---------------- */
  var majUser = function (u) { API.definirUtilisateur(u); user = u; entete(); };
  document.addEventListener("submit", function (e) {
    var f = e.target.closest("form[data-esp]"); if (!f) return;
    e.preventDefault();
    if (!valide(f)) return;
    var st = $(".form-status", f), btn = $("button[type=submit]", f), d = donnees(f), type = f.dataset.esp, p;
    btn.disabled = true; st.className = "form-status"; st.textContent = "Enregistrement…";
    if (type === "profil") {
      if (user.role === "adherente") {
        d.annuaire = !!f.querySelector("[name=annuaire]").checked;
        d.secteurs = $$("[name=secteur]:checked", f).map(function (c) { return Number(c.value); });
        if (d.secteurs.length > 5) { btn.disabled = false; st.className = "form-status err"; st.textContent = "Choisissez 5 secteurs au maximum."; return; }
        d.affichage = { nom: d.nomAffiche };
        CHAMPS_VISIBLES.forEach(function (c) { d.affichage[c[0]] = !!f.querySelector("[name=voir_" + c[0] + "]").checked; delete d["voir_" + c[0]]; });
        delete d.secteur; delete d.nomAffiche;
      }
      p = API.majProfil(d).then(function (u) { majUser(u); return u.annuaire && user.role === "adherente" ? "Enregistré. Votre fiche est visible dans l'annuaire." : "Informations enregistrées."; });
    }
    if (type === "doc") p = new Promise(function (ok, ko) {
      var fichier = f.querySelector("[data-doc-fichier]").files[0];
      if (!fichier) return ok(null);
      if (fichier.size > 4 * 1024 * 1024) return ko(new Error("Fichier trop lourd (4 Mo maximum) : partagez plutôt un lien Google Drive."));
      var r = new FileReader();
      r.onerror = function () { ko(new Error("Fichier illisible.")); };
      r.onload = function () { ok({ nom: fichier.name, type: fichier.type || "application/octet-stream", data: String(r.result).split(",")[1] || "" }); };
      r.readAsDataURL(fichier);
    }).then(function (pj) { if (pj) d.fichier = pj; return f.dataset.id ? API.majDocument(Number(f.dataset.id), d) : API.creerDocument(d); }).then(function () { VUES.docsAdmin(); toast(f.dataset.id ? "Document modifié." : "Document partagé."); return null; });
    if (type === "fiche") p = API.majFiche(d).then(function (u) { majUser(u); VUES.fiche(); toast("Fiche enregistrée."); return null; });
    if (type === "offre") {
      d.active = !!f.querySelector("[name=active]").checked;
      p = (f.dataset.id ? API.majOffre(Number(f.dataset.id), d) : API.creerOffre(d)).then(function () { listeOffres(); toast(f.dataset.id ? "Offre modifiée." : "Offre publiée."); return null; });
    }
    if (type === "billet") p = API.adminBilletterie(f.dataset.ev, d.lien, d.code).then(function () { return "Enregistré."; });
    if (type === "avis") p = API.donnerAvis(f.dataset.ev, Number(d.note), d.commentaire).then(function () { WB.closeModal(); toast("Merci pour votre avis !"); if (onglet === "achats") VUES.achats(); return null; });
    if (type === "evp") p = (f.dataset.id ? API.majEvenement(Number(f.dataset.id), d) : API.creerEvenement(d)).then(function () { VUES.evenements(); toast("Événement envoyé au bureau pour validation."); return null; });
    if (type === "achat") p = API.adminAjouterAchat(d).then(function (r) { VUES.participations(); toast(r.rattache ? "Ajouté et rattaché au compte." : "Ajouté. Il sera rattaché si la personne crée son compte avec cette adresse."); return null; });
    if (type === "secteur") p = (f.dataset.id ? API.majSecteur(Number(f.dataset.id), d.nom) : API.creerSecteur(d.nom)).then(function () { VUES.secteurs(); toast(f.dataset.id ? "Secteur renommé." : "Secteur ajouté."); return null; });
    p.then(function (msg) { btn.disabled = false; if (msg && document.contains(st)) { st.className = "form-status ok"; st.textContent = msg; } },
      function (err) { btn.disabled = false; erreur(st)(err); });
  });

  document.addEventListener("change", function (e) {
    var s = e.target.closest("[data-adhesion]");
    if (s) API.adminUtilisateur(idCompte(s.dataset.adhesion), { adhesion: s.value }).then(function () { VUES.membres(); toast(s.value === "active" ? "Adhésion activée pour un an." : "Adhésion mise à jour."); }, erreur());
    var fin = e.target.closest("[data-fin]");
    if (fin && fin.value) API.adminUtilisateur(idCompte(fin.dataset.fin), { adhesion: "active", adhesionFin: fin.value }).then(function () { VUES.membres(); toast("Date de fin enregistrée."); }, erreur());
    var fdem = e.target.closest("[data-dem-filtre]");
    if (fdem) { contenu._filtreDem = fdem.value; VUES.messages(); }
    var tdem = e.target.closest("[data-dem-traite]");
    if (tdem) API.adminDemande(Number(tdem.dataset.demTraite), tdem.checked).then(function () { tdem.closest(".message").classList.toggle("traite", tdem.checked); }, erreur());
    var pres = e.target.closest("[data-presence]");
    if (pres) API.adminPresence(Number(pres.dataset.presence), pres.value).then(function () { toast("Présence enregistrée."); }, erreur());
    var ty = e.target.closest("[data-achat-type]");
    if (ty) $$("[data-achat-ev]", ty.form).forEach(function (z) { z.hidden = ty.value !== "billet"; });
    var pour = e.target.closest("[data-doc-pour]");
    if (pour) $("[data-doc-partenaire]", pour.form).hidden = pour.value !== "partenaire";
    var fi = e.target.closest("[data-logo-file]");
    if (fi && fi.files[0]) {
      /* le logo est réduit dans le navigateur avant l'envoi (360 px maximum) */
      var lecteur = new FileReader();
      lecteur.onload = function () {
        var img = new Image();
        img.onload = function () {
          var k = Math.min(1, 360 / Math.max(img.width, img.height)), c = document.createElement("canvas");
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
          var url = c.toDataURL("image/png");
          if (url.length > 390000) url = c.toDataURL("image/jpeg", 0.85);
          var form = fi.form;
          form.logo.value = url;
          $(".partner-logo", form).innerHTML = '<img src="' + url + '" alt="">';
        };
        img.onerror = function () { toast("Image illisible : choisissez un fichier PNG ou JPEG."); };
        img.src = lecteur.result;
      };
      lecteur.readAsDataURL(fi.files[0]);
    }
  });

  document.addEventListener("click", function (e) {
    var t;
    if ((t = e.target.closest("[data-logout]"))) API.deconnexion().then(function () { API.definirUtilisateur(null); location.href = "index.html"; });
    if ((t = e.target.closest("[data-switch]"))) WB.openAccount("connexion", { forcer: true, apres: function (u) { user = u; try { history.replaceState(null, "", location.pathname); } catch (er) {} demarrer(); } });
    if ((t = e.target.closest("[data-delete]")) && confirm("Supprimer définitivement votre compte ?")) API.supprimerCompte().then(function () { API.definirUtilisateur(null); location.href = "index.html"; }, erreur());
    if ((t = e.target.closest("[data-logo-remove]"))) { var f = t.closest("form"); f.logo.value = ""; $(".partner-logo", f).innerHTML = "<span>" + esc((f.nom.value || "?").charAt(0)) + "</span>"; t.remove(); }
    if ((t = e.target.closest("[data-offre-modif]"))) {
      var o = (contenu._offres || {})[t.dataset.offreModif];
      if (o) { var zone = $(".offers-admin > div", contenu); zone.innerHTML = formOffre(o); zone.scrollIntoView({ behavior: "smooth", block: "start" }); }
    }
    if (e.target.closest("[data-offre-annuler]")) listeOffres();
    if ((t = e.target.closest("[data-onglet-aller]"))) afficher(t.dataset.ongletAller);
    if ((t = e.target.closest("[data-doc-modif]"))) {
      var doc = (contenu._docs || {})[t.dataset.docModif];
      if (doc) { var z = $(".offers-admin > div", contenu); z.innerHTML = formDoc(doc, contenu._partenaires || []); z.scrollIntoView({ behavior: "smooth", block: "start" }); }
    }
    if (e.target.closest("[data-doc-annuler]")) VUES.docsAdmin();
    if ((t = e.target.closest("[data-telecharger]"))) API.telechargerDocument(Number(t.dataset.telecharger)).catch(erreur());
    if ((t = e.target.closest("[data-doc-suppr]")) && confirm("Supprimer ce document du site ? (Le fichier lui-même n'est pas supprimé de votre Drive.)")) API.supprimerDocument(Number(t.dataset.docSuppr)).then(function () { VUES.docsAdmin(); toast("Document retiré."); }, erreur());
    if ((t = e.target.closest("[data-offre-suppr]")) && confirm("Supprimer cette offre ?")) API.supprimerOffre(Number(t.dataset.offreSuppr)).then(function () { listeOffres(); toast("Offre supprimée."); }, erreur());
    if ((t = e.target.closest("[data-billet]"))) {
      var evb = WB.findEvent(t.dataset.billetEv), code = t.dataset.billet;
      WB.openModal('<div class="billet"><p class="eyebrow">Mon billet</p><h2 id="modal-title">' + esc(evb ? evb.titre : "Événement") + "</h2>" +
        (evb ? '<p class="lead">' + esc(WB.quand(evb)) + "</p>" : "") +
        '<div class="billet-qr">' + window.WB_QR.svg(window.WB_QR.lien("billet", code), "QR code de mon billet") + "</div>" +
        '<p class="billet-nom">' + esc(user.prenom + " " + user.nom) + '</p><p class="billet-code">Code : <code>' + esc(code) + "</code></p>" +
        '<p class="small-muted">Présentez ce QR code à l\'accueil : il est scanné pour enregistrer votre présence. Astuce : faites une capture d\'écran pour l\'avoir même sans connexion.</p>' +
        '<button class="btn btn-ghost btn-small" onclick="window.print()">Imprimer</button></div>');
    }
    if (e.target.closest("[data-carte-grand]") && a_carte()) WB.openModal('<div class="billet carte-grand"><h2 id="modal-title">Ma carte d\'adhérente</h2><p class="billet-nom">' + esc(user.prenom + " " + user.nom) + "</p>" +
      (user.adhesionFin ? '<p class="lead">Valable jusqu\'au ' + esc(dateFr(user.adhesionFin)) + "</p>" : "") + '<div class="billet-qr">' + window.WB_QR.svg(window.WB_QR.lien("carte", user.carteJeton), "QR code de ma carte d'adhérente") + "</div>" +
      '<p class="small-muted">Montez la luminosité de votre écran pour faciliter la lecture.</p></div>');
    if (e.target.closest("[data-carte-nouvelle]") && confirm("Générer un nouveau QR code ? L'ancien ne fonctionnera plus (utile si votre carte a été partagée ou si vous avez perdu votre téléphone).")) API.nouvelleCarte().then(function (r) { user.carteJeton = r.carteJeton; API.definirUtilisateur(user); VUES.accueil(); toast("Nouveau QR code créé. L'ancien ne fonctionne plus."); }, erreur());
    if ((t = e.target.closest("[data-avis-ecrire]"))) { var ev = WB.findEvent(t.dataset.avisEcrire); if (ev) WB.openModal('<div class="account">' + formAvis(ev, (contenu._avis || {})[ev.id]) + "</div>"); }
    if ((t = e.target.closest("[data-avis-suppr]")) && confirm("Supprimer votre avis ?")) API.supprimerAvis(t.dataset.avisSuppr).then(function () { VUES.achats(); toast("Avis supprimé."); }, erreur());
    if ((t = e.target.closest("[data-avis-statut]"))) API.adminAvis(Number(t.dataset.id), t.dataset.avisStatut).then(function () { VUES.participations(); }, erreur());
    if ((t = e.target.closest("[data-achat-suppr]")) && confirm("Retirer cet achat de l'historique ?")) API.adminSupprimerAchat(Number(t.dataset.achatSuppr)).then(function () { VUES.participations(); toast("Achat retiré."); }, erreur());
    if ((t = e.target.closest("[data-evp-modif]"))) { var evp = (contenu._evp || {})[t.dataset.evpModif]; if (evp) { var ze = $(".offers-admin > div", contenu); ze.innerHTML = formEvP(evp); ze.scrollIntoView({ behavior: "smooth", block: "start" }); } }
    if (e.target.closest("[data-evp-annuler]")) VUES.evenements();
    if ((t = e.target.closest("[data-evp-suppr]")) && confirm("Supprimer cet événement ?")) API.supprimerEvenement(Number(t.dataset.evpSuppr)).then(function () { VUES.evenements(); toast("Événement supprimé."); }, erreur());
    if ((t = e.target.closest("[data-evp-statut]"))) (function (statut) { API.adminEvenementPartenaire(Number(t.dataset.id), statut).then(function () { VUES.partenaires(); toast(statut === "publie" ? "Événement publié dans l'agenda." : "Événement refusé."); }, erreur()); })(t.dataset.evpStatut);
    if ((t = e.target.closest("[data-secteur-suppr]")) && confirm("Supprimer ce secteur ? Il sera retiré des fiches qui l'avaient choisi.")) API.supprimerSecteur(Number(t.dataset.secteurSuppr)).then(function () { VUES.secteurs(); toast("Secteur supprimé."); }, erreur());
    if ((t = e.target.closest("[data-confirmer-email]")) && confirm("Confirmer cette adresse e-mail ? Faites-le seulement si vous êtes sûre qu'elle appartient bien à cette personne : ses achats y seront rattachés.")) API.adminUtilisateur(idCompte(t.dataset.confirmerEmail), { emailConfirme: true }).then(function () { VUES.membres(); toast("Adresse confirmée."); }, erreur());
    if ((t = e.target.closest("[data-renvoyer]"))) API.renvoyerConfirmation().then(function (r) { toast(r.dejaConfirme ? "Votre adresse est déjà confirmée." : r.envoye ? "E-mail envoyé : cliquez sur le lien qu'il contient." : "L'envoi d'e-mails n'est pas encore configuré : le bureau peut confirmer votre adresse."); }, erreur());
    if ((t = e.target.closest("[data-dem-suppr]")) && confirm("Supprimer ce message ?")) API.adminSupprimerDemande(Number(t.dataset.demSuppr)).then(function () { VUES.messages(); toast("Message supprimé."); }, erreur());
    if ((t = e.target.closest("[data-partenaire]"))) API.adminPartenaire(Number(t.dataset.partenaire), t.dataset.statut).then(function () { VUES.partenaires(); toast(t.dataset.statut === "publie" ? "Partenaire publié." : "Partenaire masqué."); }, erreur());
  });

  /* ---------------- Démarrage ---------------- */
  var demarrer = function () {
    entete();
    onglets = definirOnglets();
    if (!user) {
      tabsEl.innerHTML = "";
      contenu.innerHTML = '<div class="locked"><h2>Connectez-vous</h2><p>Adhérentes : vos avantages et les offres de nos partenaires. Partenaires : votre fiche et vos offres.</p><button class="btn" data-open-account="connexion">Se connecter</button></div>';
      WB.openAccount("connexion", { apres: function (u) { user = u; demarrer(); } });
      return;
    }
    var voulu = location.hash.slice(1);
    afficher(onglets.some(function (o) { return o[0] === voulu; }) ? voulu : onglets[0][0]);
    /* bureau : la base reçoit la dernière version de l'agenda (js/events.js) */
    if (user.role === "admin" && API.syncEvenements) API.syncEvenements((window.WB_EVENTS || []).map(function (e) {
      return { id: e.id, titre: e.titre, debut: e.debut, fin: e.fin, billetterie: e.billetterie || "", tarifAdherente: "", gratuit: false };
    })).catch(function (e) { console.warn("Agenda non synchronisé :", e.message); });
    /* retour du lien de confirmation reçu par e-mail */
    var conf = new URLSearchParams(location.search).get("confirmation");
    if (conf) { toast(conf === "ok" ? "Adresse e-mail confirmée, merci !" : "Ce lien de confirmation n'est plus valable."); try { history.replaceState(null, "", location.pathname + location.hash); } catch (e) {} }
  };
  Promise.all([API.charge, WB.agendaPret]).then(function (r) { user = r[0]; if (user && API.journal) API.journal("espace"); demarrer(); });
})();
