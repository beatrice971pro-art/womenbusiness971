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
  var vide = function (txt) { return '<p class="empty-box">' + txt + "</p>"; };

  /* ---------------- En-tête ---------------- */
  var entete = function () {
    $("#espace-role").textContent = user ? ROLES[user.role] : "Mon espace";
    $("#espace-titre").innerHTML = user ? "Bonjour <em>" + esc(user.prenom || "") + "</em>" : "Mon <em>espace</em>";
    $("#espace-intro").textContent = !user ? "Connectez-vous pour retrouver vos tarifs, les offres de nos partenaires ou gérer votre fiche partenaire." :
      user.role === "partenaire" ? "Gérez votre fiche et vos offres réservées aux adhérentes Women Business." :
      user.role === "admin" ? "Validez les adhésions et les partenaires, partagez les documents (supports, replays, kit, bilans, conventions), gérez les offres et la billetterie adhérente." :
      "Vos tarifs préférentiels, les offres de nos partenaires et de l'association.";
    $("#espace-actions").innerHTML = user ? '<button class="btn btn-ghost btn-small" data-logout>Se déconnecter</button>' + (API.mode === "demo" ? '<button class="btn btn-ghost btn-small" data-switch>Changer de profil (démo)</button>' : "") :
      '<button class="btn" data-open-account="connexion">Se connecter</button><button class="btn btn-ghost" data-open-account="creer">Créer mon compte</button>';
    document.title = (user ? ROLES[user.role] : "Mon espace") + " · Women Business";
  };

  /* ---------------- Onglets ---------------- */
  var definirOnglets = function () {
    if (!user) return [];
    if (user.role === "partenaire") return [["fiche", "Ma fiche"], ["offres", "Mes offres"], ["docs", "Kit, bilans, convention"], ["reseau", "Le réseau"], ["infos", "Mon compte"]];
    if (user.role === "admin") return [["membres", "Adhésions"], ["partenaires", "Partenaires"], ["docs", "Documents"], ["asso", "Offres de l'association"], ["billets", "Billetterie adhérente"], ["reseau", "Vue adhérente"], ["infos", "Mon compte"]];
    return [["accueil", "Mon adhésion"], ["reseau", "Offres et partenaires"], ["annuaire", "Annuaire des membres"], ["docs", "Supports et replays"], ["billets", "Mes tarifs événements"], ["infos", "Ma fiche"]];
  };
  var afficher = function (id) {
    onglet = id;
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
        (a ? '<span class="badge ok">Adhérente ' + esc(user.adhesionAnnee || new Date().getFullYear()) + "</span><p>Vous profitez du tarif adhérente sur tous nos événements et des offres de nos partenaires.</p>" :
         d ? '<span class="badge">Demande en cours</span><p>Nous avons bien reçu votre demande' + (user.formule ? " (" + esc(user.formule) + ")" : "") + ". Dès réception de votre cotisation, le bureau active votre adhésion : vos avantages apparaîtront ici.</p>" :
         '<span class="badge past">Non adhérente</span><p>Adhérez pour profiter du tarif réduit sur nos événements et des offres de nos partenaires.</p><a class="btn btn-small" href="adherer.html#formulaire">Adhérer</a>') +
      "</section>" +
      '<section class="dash-card"><h3>Prochain rendez-vous</h3>' + prochain() + "</section></div>";
  };
  var prochain = function () {
    var n = WB.upcoming()[0];
    return n ? "<p><b>" + esc(n.titre) + "</b><br>" + esc(WB.fmtLong(n.start)) + '</p><button class="btn btn-ghost btn-small" data-event="' + n.id + '">Programme et billets</button>' : "<p>Le programme arrive bientôt.</p>";
  };

  /* Annuaire des partenaires et offres (adhérentes à jour, partenaires publiés, bureau) */
  VUES.reseau = function () {
    API.espace().then(function (d) {
      if (!d.acces) {
        contenu.innerHTML = '<div class="locked"><h2>Réservé aux adhérentes</h2><p>' +
          (user.role === "partenaire" ? "Le réseau sera visible dès que le bureau aura validé votre fiche." :
           user.adhesion === "demande" ? "Votre adhésion est en cours de validation : les offres apparaîtront ici dès qu'elle sera active." :
           "Les offres de nos partenaires et de l'association sont réservées aux adhérentes à jour de leur cotisation.") + "</p>" +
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

  /* Adhérente : tarifs sur les événements à venir */
  VUES.billets = function () {
    if (user.role === "admin") return VUES.billetsAdmin();
    var evts = WB.upcoming().filter(function (e) { return !e.tarifs.gratuit; });
    if (!user.adhesionActive) {
      contenu.innerHTML = '<div class="locked"><h2>Tarifs réservés aux adhérentes</h2><p>Une fois votre adhésion active, vous retrouverez ici le lien de billetterie au tarif adhérente pour chaque événement.</p></div>';
      return;
    }
    API.billetterie().then(function (liens) {
      contenu.innerHTML = '<div class="tickets">' + evts.map(function (e) {
        var l = liens[e.id];
        return '<article class="ticket-line"><div><b>' + esc(e.titre) + "</b><span>" + esc(WB.fmtLong(e.start)) + '</span></div><div class="ticket-prices"><s>' + e.tarifs.nonAdherente + " €</s> <b>" + e.tarifs.adherente + " €</b></div>" +
          (l ? '<a class="btn btn-small" href="' + esc(l.lien) + '" target="_blank" rel="noopener">Acheter mon billet</a>' + (l.code ? '<small>Code : <code class="code">' + esc(l.code) + "</code></small>" : "") :
            '<span class="small-muted">Billetterie bientôt ouverte</span>') + "</article>";
      }).join("") + "</div>";
    }, erreur());
  };

  /* Annuaire des membres (adhérentes à jour qui ont accepté d'y figurer) */
  VUES.annuaire = function () {
    API.annuaire().then(function (d) {
      if (!d.acces) { contenu.innerHTML = '<div class="locked"><h2>Réservé aux adhérentes</h2><p>L\'annuaire des membres et de leurs entreprises est accessible aux adhérentes à jour de leur cotisation.</p></div>'; return; }
      var moi = d.membres.some(function (m) { return m.id === user.id; });
      contenu.innerHTML = '<div class="status-line">' + (moi ? "Votre fiche figure dans l'annuaire. " : "Vous n'apparaissez pas dans l'annuaire. ") +
          '<button class="linkish" data-onglet-aller="infos">' + (moi ? "Modifier ma fiche" : "Y figurer") + "</button></div>" +
        '<label class="search annuaire-search"><span class="sr-only">Rechercher une membre</span><input type="search" id="annuaire-q" placeholder="Rechercher : nom, activité, ville…"></label>' +
        '<div class="partners" id="annuaire-liste"></div>';
      var rendre = function (q) {
        var n = function (s) { return String(s || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };
        var liste = d.membres.filter(function (m) { return !q || n([m.prenom, m.nom, m.entreprise, m.activite, m.ville, m.presentation].join(" ")).indexOf(n(q)) > -1; });
        $("#annuaire-liste").innerHTML = liste.length ? liste.map(function (m) {
          var liens = ['<a href="mailto:' + esc(m.email) + '">Écrire</a>'];
          if (m.site) liens.push('<a href="' + esc(m.site) + '" target="_blank" rel="noopener">Site</a>');
          if (m.instagram) liens.push('<a href="' + esc(m.instagram) + '" target="_blank" rel="noopener">Instagram</a>');
          return '<article class="partner"><div class="partner-logo"><span>' + esc((m.prenom || "?").charAt(0) + (m.nom || "").charAt(0)) + "</span></div><div><h3>" + esc(m.prenom + " " + m.nom) + "</h3>" +
            '<p class="offer-by">' + esc([m.entreprise, m.activite].filter(Boolean).join(" · ") || "Membre Women Business") + "</p>" +
            (m.presentation ? "<p>" + esc(m.presentation) + "</p>" : "") + (m.ville ? '<p class="small-muted">' + esc(m.ville) + "</p>" : "") +
            '<p class="partner-links">' + liens.join(" · ") + "</p></div></article>";
        }).join("") : vide(q ? "Aucune membre ne correspond à votre recherche." : "Aucune fiche publiée pour le moment.");
      };
      rendre("");
      $("#annuaire-q").addEventListener("input", function (e) { rendre(e.target.value.trim()); });
    }, erreur());
  };

  /* Documents : supports et replays (adhérentes), kit, bilans et convention (partenaires), gestion (bureau) */
  var CATS = { support: "Support d'atelier", replay: "Replay", kit: "Kit de communication", bilan: "Bilan de visibilité", convention: "Convention", autre: "Document" };
  var carteDoc = function (d, admin) {
    var pour = d.destinataires === "adherentes" ? "Adhérentes" : d.destinataires === "partenaires" ? "Tous les partenaires" : "Partenaire : " + (d.partenaire_nom || "?");
    return '<article class="doc"><span class="doc-cat">' + esc(CATS[d.categorie] || "Document") + "</span><h3>" + esc(d.titre) + "</h3>" +
      (d.description ? "<p>" + esc(d.description) + "</p>" : "") +
      '<div class="offer-foot"><a href="' + esc(d.lien) + '" target="_blank" rel="noopener">Ouvrir →</a>' + (admin ? "<span>" + esc(pour) + "</span>" : "") + "</div>" +
      (admin ? '<div class="offer-admin-bar"><button class="linkish" data-doc-modif="' + d.id + '">Modifier</button><button class="link-danger" data-doc-suppr="' + d.id + '">Supprimer</button></div>' : "") + "</article>";
  };
  VUES.docs = function () {
    if (user.role === "admin") return VUES.docsAdmin();
    if (user.role === "adherente" && !user.adhesionActive) { contenu.innerHTML = '<div class="locked"><h2>Réservé aux adhérentes</h2><p>Les supports et replays de nos ateliers sont accessibles aux adhérentes à jour de leur cotisation.</p></div>'; return; }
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
      '<label>Lien (Google Drive, YouTube non répertorié, Dropbox…)<input type="url" name="lien" required placeholder="https://" value="' + esc(d.lien || "") + '"></label>' +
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
  VUES.infos = function () {
    var adh = user.role === "adherente";
    contenu.innerHTML = '<form class="card form narrow-form" data-esp="profil" novalidate><h3>Mes informations</h3>' +
      '<div class="row2"><label>Prénom<input name="prenom" required value="' + esc(user.prenom) + '"></label><label>Nom<input name="nom" required value="' + esc(user.nom) + '"></label></div>' +
      '<div class="row2"><label>E-mail<input type="email" name="email" required value="' + esc(user.email) + '"></label><label>Téléphone<input type="tel" name="telephone" value="' + esc(user.telephone || "") + '"></label></div>' +
      '<label>Entreprise ou projet<input name="entreprise" value="' + esc(user.entreprise || "") + '"></label>' +
      (adh ? '<fieldset class="annuaire-fiche"><legend>Ma fiche dans l\'annuaire des membres</legend>' +
        '<div class="row2"><label>Activité<input name="activite" maxlength="80" placeholder="ex. Cosmétiques naturels" value="' + esc(user.activite || "") + '"></label><label>Ville<input name="ville" maxlength="80" value="' + esc(user.ville || "") + '"></label></div>' +
        '<label>Présentation<textarea name="presentation" rows="3" maxlength="600" placeholder="Votre activité, ce que vous proposez, ce que vous cherchez…">' + esc(user.presentation || "") + "</textarea></label>" +
        '<div class="row2"><label>Site internet<input type="url" name="site" placeholder="https://" value="' + esc(user.site || "") + '"></label><label>Instagram<input type="url" name="instagram" placeholder="https://www.instagram.com/…" value="' + esc(user.instagram || "") + '"></label></div>' +
        '<label class="check"><input type="checkbox" name="annuaire"' + (user.annuaire ? " checked" : "") + "> J'accepte que ma fiche (nom, prénom, e-mail, entreprise, activité, ville, présentation et liens) soit visible par les autres adhérentes à jour de leur cotisation. Je peux retirer ma fiche à tout moment en décochant cette case. Mon téléphone n'est jamais affiché.</label></fieldset>" : "") +
      (API.mode === "serveur" ? '<label>Nouveau mot de passe (laisser vide pour le garder)<input type="password" name="mdp" minlength="8" autocomplete="new-password"></label>' : "") +
      '<button class="btn" type="submit">Enregistrer</button><p class="form-status" role="status"></p></form>' +
      '<div class="danger-zone"><p>Supprimer mon compte efface définitivement mes informations' + (user.role === "partenaire" ? ", ma fiche et mes offres" : "") + '.</p><button class="link-danger" data-delete>Supprimer mon compte</button></div>';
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
            '<td><a href="mailto:' + esc(u.email) + '">' + esc(u.email) + "</a>" + (u.telephone ? "<br><small>" + esc(u.telephone) + "</small>" : "") + "</td><td>" + esc(u.formule || "—") + "</td>" +
            "<td>" + (u.annuaire ? "Oui" : '<small>Non</small>') + "</td>" +
            '<td><select data-adhesion="' + u.id + '" aria-label="Adhésion de ' + esc(u.prenom) + '">' +
              [["non", "Non adhérente"], ["demande", "Demande en cours"], ["active", "Active " + new Date().getFullYear()]].map(function (o) { return '<option value="' + o[0] + '"' + (u.adhesion === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") +
            "</select></td></tr>";
        }).join("") + "</tbody></table></div>" + (membres.length ? "" : vide("Aucun compte adhérente pour le moment."));
    }, erreur());
  };

  /* Bureau : partenaires */
  VUES.partenaires = function () {
    API.admin().then(function (d) {
      contenu.innerHTML = d.partenaires.length ? '<div class="partners">' + d.partenaires.map(function (p) {
        var st = statutPartenaire[p.statut] || statutPartenaire.en_attente;
        return '<article class="partner">' + carteLogo(p) + "<div><h3>" + esc(p.nom || "Sans nom") + ' <span class="badge ' + st[1] + '">' + st[0] + "</span></h3>" +
          '<p class="small-muted">' + esc(p.categorie || "Activité non renseignée") + (p.email ? " · " + esc(p.email) : "") + " · " + p.offres.length + " offre" + (p.offres.length > 1 ? "s" : "") + "</p>" +
          (p.description ? "<p>" + esc(p.description) + "</p>" : "") +
          '<div class="form-actions">' + (p.statut !== "publie" ? '<button class="btn btn-small" data-partenaire="' + p.id + '" data-statut="publie">Publier</button>' : "") +
          (p.statut === "publie" ? '<button class="btn btn-ghost btn-small" data-partenaire="' + p.id + '" data-statut="masque">Masquer</button>' : "") + "</div></div></article>";
      }).join("") + "</div>" : vide("Aucun partenaire inscrit pour le moment. Les entreprises créent leur espace depuis la page Partenaires.");
    }, erreur());
  };

  /* Bureau : liens de billetterie au tarif adhérente */
  VUES.billetsAdmin = function () {
    API.admin().then(function (d) {
      var liens = {}; (d.billetterie || []).forEach(function (l) { liens[l.evenement] = l; });
      contenu.innerHTML = '<p class="status-line">Le <b>lien public</b> (tarif normal) se renseigne dans le fichier <code>js/events.js</code>. Ici, collez le lien HelloAsso ou AssoConnect du <b>tarif adhérente</b> (ou le code promo) : seules les adhérentes à jour le verront.</p>' +
        WB.upcoming().filter(function (e) { return !e.tarifs.gratuit; }).map(function (e) {
          var l = liens[e.id] || {};
          return '<form class="card form ticket-admin" data-esp="billet" data-ev="' + e.id + '" novalidate><div><b>' + esc(e.titre) + "</b><span>" + esc(WB.fmtLong(e.start)) + " · " + e.tarifs.adherente + " € adhérente / " + e.tarifs.nonAdherente + " € public</span>" +
            '<span class="small-muted">Lien public : ' + (e.billetterie ? "renseigné ✓" : "à renseigner dans events.js") + "</span></div>" +
            '<label>Lien tarif adhérente<input type="url" name="lien" placeholder="https://www.helloasso.com/…" value="' + esc(l.lien || "") + '"></label>' +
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
      if (user.role === "adherente") d.annuaire = !!f.querySelector("[name=annuaire]").checked;
      p = API.majProfil(d).then(function (u) { majUser(u); return u.annuaire && user.role === "adherente" ? "Enregistré. Votre fiche est visible dans l'annuaire." : "Informations enregistrées."; });
    }
    if (type === "doc") p = (f.dataset.id ? API.majDocument(Number(f.dataset.id), d) : API.creerDocument(d)).then(function () { VUES.docsAdmin(); toast(f.dataset.id ? "Document modifié." : "Document partagé."); return null; });
    if (type === "fiche") p = API.majFiche(d).then(function (u) { majUser(u); VUES.fiche(); toast("Fiche enregistrée."); return null; });
    if (type === "offre") {
      d.active = !!f.querySelector("[name=active]").checked;
      p = (f.dataset.id ? API.majOffre(Number(f.dataset.id), d) : API.creerOffre(d)).then(function () { listeOffres(); toast(f.dataset.id ? "Offre modifiée." : "Offre publiée."); return null; });
    }
    if (type === "billet") p = API.adminBilletterie(f.dataset.ev, d.lien, d.code).then(function () { return "Enregistré."; });
    p.then(function (msg) { btn.disabled = false; if (msg && document.contains(st)) { st.className = "form-status ok"; st.textContent = msg; } },
      function (err) { btn.disabled = false; erreur(st)(err); });
  });

  document.addEventListener("change", function (e) {
    var s = e.target.closest("[data-adhesion]");
    if (s) API.adminUtilisateur(Number(s.dataset.adhesion), { adhesion: s.value }).then(function () { toast("Adhésion mise à jour."); }, erreur());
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
    if ((t = e.target.closest("[data-doc-suppr]")) && confirm("Supprimer ce document du site ? (Le fichier lui-même n'est pas supprimé de votre Drive.)")) API.supprimerDocument(Number(t.dataset.docSuppr)).then(function () { VUES.docsAdmin(); toast("Document retiré."); }, erreur());
    if ((t = e.target.closest("[data-offre-suppr]")) && confirm("Supprimer cette offre ?")) API.supprimerOffre(Number(t.dataset.offreSuppr)).then(function () { listeOffres(); toast("Offre supprimée."); }, erreur());
    if ((t = e.target.closest("[data-partenaire]"))) API.adminPartenaire(Number(t.dataset.partenaire), t.dataset.statut).then(function () { VUES.partenaires(); toast(t.dataset.statut === "publie" ? "Partenaire publié." : "Partenaire masqué."); }, erreur());
  });

  /* ---------------- Démarrage ---------------- */
  var demarrer = function () {
    entete();
    onglets = definirOnglets();
    if (!user) {
      tabsEl.innerHTML = "";
      contenu.innerHTML = '<div class="locked"><h2>Connectez-vous</h2><p>Adhérentes : vos tarifs préférentiels et les offres de nos partenaires. Partenaires : votre fiche et vos offres.</p><button class="btn" data-open-account="connexion">Se connecter</button></div>';
      WB.openAccount("connexion", { apres: function (u) { user = u; demarrer(); } });
      return;
    }
    var voulu = location.hash.slice(1);
    afficher(onglets.some(function (o) { return o[0] === voulu; }) ? voulu : onglets[0][0]);
  };
  API.charge.then(function (u) { user = u; demarrer(); });
})();
