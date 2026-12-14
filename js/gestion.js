/* =========================================================
   OUTIL DE GESTION — réservé au bureau
   · administratrice : tableau de bord, publications (avec leur public),
     utilisatrices et profils, annuaire des partenaires à solliciter, mise à disposition, courriers et documents types
   · super administratrice : en plus, la structure du site (comptes du bureau,
     en-tête et signature des courriers, conseil d'administration, commissions)
     et l'historique des connexions et des actions
   Les droits sont vérifiés par la base (supabase.sql), l'écran ne fait que suivre.
   ========================================================= */
(function () {
  "use strict";
  var API = window.WB_API, C = window.WB_CONFIG || {}, EV = window.WB_EVENTS || (window.WB_EVENTS = []);
  if (!API) return;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var main = $("#g-main"), nav = $("#g-nav");
  var moi = null, rubrique = null, cache = {};

  /* ---------- Petits outils ---------- */
  var toast = function (msg, err) {
    $$(".toast").forEach(function (x) { x.remove(); });
    var t = document.createElement("div"); t.className = "toast" + (err ? " err" : ""); t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t); setTimeout(function () { t.remove(); }, 3800);
  };
  var echec = function (e) { toast(e && e.message ? e.message : "Une erreur est survenue.", true); };
  var idCompte = function (v) { return /^\d+$/.test(String(v)) ? Number(v) : String(v); };
  var jourFr = function (iso, opt) { if (!iso) return ""; var d = new Date(String(iso).length === 10 ? iso + "T12:00:00" : iso); return isNaN(d) ? "" : d.toLocaleDateString("fr-FR", opt || { day: "numeric", month: "long", year: "numeric" }); };
  var heureFr = function (iso) { var d = new Date(iso); return isNaN(d) ? "" : d.toLocaleString("fr-FR", { day: "numeric", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" }); };
  var aujourdhui = function () { return new Date(Date.now() - 4 * 36e5).toISOString().slice(0, 10); };
  var versLocal = function (iso) { if (!iso) return ""; var d = new Date(iso); if (isNaN(d)) return ""; return new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 16); };
  var versIso = function (v) { if (!v) return null; var d = new Date(v); return isNaN(d) ? null : d.toISOString(); };
  var champs = function (f) { var d = {}; $$("input, select, textarea", f).forEach(function (i) { if (!i.name) return; d[i.name] = i.type === "checkbox" ? i.checked : i.value.trim(); }); return d; };
  var vide = function (t) { return '<p class="empty-box">' + t + "</p>"; };
  var occupe = function (btn, oui) { if (btn) { btn.disabled = oui; btn.classList.toggle("is-busy", oui); } };
  /* photos : réduites dans le navigateur avant l'envoi (la base refuse les fichiers trop lourds) */
  var reduire = function (fichier, max, type, qualite) {
    return new Promise(function (ok, ko) {
      if (!fichier || !/^image\//.test(fichier.type)) return ko(new Error("Choisissez une image (JPG ou PNG)."));
      var r = new FileReader();
      r.onerror = function () { ko(new Error("Image illisible.")); };
      r.onload = function () {
        var img = new Image();
        img.onerror = function () { ko(new Error("Image illisible.")); };
        img.onload = function () {
          var k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement("canvas");
          c.width = Math.max(1, Math.round(img.width * k)); c.height = Math.max(1, Math.round(img.height * k));
          var x = c.getContext("2d");
          if (type === "image/jpeg") { x.fillStyle = "#fff"; x.fillRect(0, 0, c.width, c.height); }
          x.drawImage(img, 0, 0, c.width, c.height);
          ok(c.toDataURL(type || "image/jpeg", qualite || 0.82));
        };
        img.src = r.result;
      };
      r.readAsDataURL(fichier);
    });
  };
  var donneesAdmin = function (forcer) { if (forcer || !cache.admin) cache.admin = API.admin(); return cache.admin; };
  var parametres = function (forcer) { if (forcer || !cache.params) cache.params = API.adminParametres(); return cache.params; };
  var nomDe = function (u) { return ((u.prenom || "") + " " + (u.nom || "")).trim() || u.email; };
  var PROFILS = { adherente: "Adhérente", partenaire: "Partenaire", admin: "Administratrice", super: "Super administratrice" };
  var profilDe = function (u) { return u.role === "admin" && u.superAdmin ? "super" : u.role; };
  var peutGerer = function (u) { return moi.superAdmin || u.role !== "admin"; };
  var ASSOCIATION_DEFAUT = function () {
    return { nom: C.nom || "Women Business", forme: "Association loi 1901", adresse: C.adresse || "", ville: "Baie-Mahault",
      telephone: (C.telephones || []).join(" · "), email: C.email || "", site: "women-business971.fr", siret: C.siret || "", rna: "",
      logo: "", signature: "", signataire: "Johana Alvarade-Mozar", fonction: "Présidente", piedDePage: "" };
  };
  var association = function (p) { return Object.assign(ASSOCIATION_DEFAUT(), (p && p.association) || {}); };

  /* ---------- Rubriques ---------- */
  var RUBRIQUES = [
    ["accueil", "Tableau de bord", "◎"],
    ["publications", "Publications", "✎"],
    ["agenda", "Agenda", "◆"],
    ["adherentes", "Adhérentes", "❀"],
    ["annuaire", "Annuaire des partenaires", "☷"],
    ["comptes", "Utilisatrices et profils", "☺"],
    ["docs", "Mise à disposition", "⇩"],
    ["courriers", "Courriers et documents types", "✉"],
    ["historique", "Historique", "⏱", true],
    ["structure", "Structure du site", "⚙", true],
    ["compte", "Mon compte", "●"]
  ];
  var dessinerNav = function () {
    nav.innerHTML = RUBRIQUES.filter(function (r) { return !r[3] || moi.superAdmin; }).map(function (r) {
      return '<button data-rubrique="' + r[0] + '"' + (r[0] === rubrique ? ' aria-current="page"' : "") + '><span aria-hidden="true">' + r[2] + "</span>" + r[1] + (r[3] ? ' <small class="g-super">super admin</small>' : "") + "</button>";
    }).join("") + '<div class="g-nav-pied"><a href="espace.html">Mon espace (pointage, billetterie…)</a><a href="index.html">Voir le site</a></div>';
  };
  var aller = function (id) {
    var r = RUBRIQUES.filter(function (x) { return x[0] === id && (!x[3] || moi.superAdmin); })[0] || RUBRIQUES[0];
    rubrique = r[0];
    try { history.replaceState(null, "", "#" + rubrique); } catch (e) {}
    dessinerNav();
    document.body.classList.remove("g-nav-ouverte"); $("#g-menu").setAttribute("aria-expanded", "false");
    main.innerHTML = '<p class="small-muted">Chargement…</p>';
    window.scrollTo(0, 0);
    VUES[rubrique]();
  };
  nav.addEventListener("click", function (e) { var b = e.target.closest("[data-rubrique]"); if (b) aller(b.dataset.rubrique); });
  $("#g-menu").addEventListener("click", function () { var o = document.body.classList.toggle("g-nav-ouverte"); this.setAttribute("aria-expanded", String(o)); });
  main.addEventListener("click", function (e) { var b = e.target.closest("[data-aller]"); if (b) aller(b.dataset.aller); });

  var VUES = {};

  /* =========================================================
     TABLEAU DE BORD
     ========================================================= */
  VUES.accueil = function () {
    Promise.all([donneesAdmin(true), API.adminDemandes().catch(function () { return []; }), API.adminPublications().catch(function () { return []; })]).then(function (r) {
      var d = r[0], dem = r[1], pubs = r[2], ajd = aujourdhui();
      var us = d.utilisateurs || [];
      var actives = us.filter(function (u) { return u.role === "adherente" && u.adhesion === "active" && u.adhesionFin && u.adhesionFin >= ajd; }).length;
      var aValider = us.filter(function (u) { return u.adhesion === "demande"; }).length;
      var partAttente = (d.partenaires || []).filter(function (p) { return p.statut === "en_attente"; }).length;
      var evAttente = (d.evenementsPartenaires || []).filter(function (e) { return e.statut === "en_attente"; }).length;
      var messages = dem.filter(function (m) { return !m.traite; }).length;
      var enLigne = pubs.filter(function (p) { return etatPub(p)[0] === "en ligne"; }).length;
      var bientot = us.filter(function (u) { return u.role === "adherente" && u.adhesion === "active" && u.adhesionFin && u.adhesionFin >= ajd && u.adhesionFin <= new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10); });
      var tuile = function (n, t, lien, alerte) { return '<a class="g-tuile' + (alerte && n ? " alerte" : "") + '" href="' + lien + '"' + (lien.charAt(0) === "#" ? ' data-aller="' + lien.slice(1) + '"' : "") + "><b>" + n + "</b><span>" + t + "</span></a>"; };
      main.innerHTML = '<div class="g-titre"><h1>Bonjour ' + esc(moi.prenom || "") + '</h1><p>Voici l\'essentiel du jour pour Women Business.</p></div>' +
        '<div class="g-tuiles">' +
          tuile(actives, "adhérente" + (actives > 1 ? "s" : "") + " à jour", "#adherentes") +
          tuile(aValider, "adhésion" + (aValider > 1 ? "s" : "") + " à valider", "#adherentes", true) +
          tuile(partAttente + evAttente, "fiche" + (partAttente + evAttente > 1 ? "s" : "") + " ou événement" + (partAttente + evAttente > 1 ? "s" : "") + " de partenaire à valider", "espace.html#partenaires", true) +
          tuile(messages, "message" + (messages > 1 ? "s" : "") + " à traiter", "espace.html#messages", true) +
          tuile(enLigne, "publication" + (enLigne > 1 ? "s" : "") + " en ligne", "#publications") +
        "</div>" +
        '<div class="g-grille">' +
          '<section class="g-carte"><h2>Raccourcis</h2><div class="g-raccourcis">' +
            '<button class="btn" data-aller="publications">✎ Nouvelle publication</button>' +
            '<button class="btn btn-ghost" data-aller="agenda">◆ Ajouter un événement</button>' +
            '<button class="btn btn-ghost" data-aller="courriers">✉ Préparer un courrier</button>' +
            '<button class="btn btn-ghost" data-aller="comptes">☺ Créer un compte</button>' +
            '<button class="btn btn-ghost" data-aller="annuaire">☷ Annuaire des partenaires</button>' +
            '<a class="btn btn-ghost" href="espace.html#pointage">▣ Pointage à l\'entrée</a></div></section>' +
          '<section class="g-carte"><h2>Adhésions qui se terminent dans le mois</h2>' + (bientot.length ? "<ul class=\"g-liste\">" + bientot.map(function (u) { return "<li><b>" + esc(nomDe(u)) + "</b> · fin le " + esc(jourFr(u.adhesionFin)) + ' · <a href="mailto:' + esc(u.email) + '">écrire</a></li>'; }).join("") + "</ul>" : '<p class="small-muted">Aucune pour le moment.</p>') + "</section>" +
        "</div>" +
        '<section class="g-carte"><div class="g-entete"><h2>Prochains événements</h2><button class="linkish" data-aller="agenda">Gérer l\'agenda</button></div><ul class="g-liste">' + EV.filter(function (e) { return (e.fin || e.debut) >= ajd; }).sort(function (a, b) { return a.debut < b.debut ? -1 : 1; }).slice(0, 4).map(function (e) {
          return "<li><b>" + esc(e.titre) + "</b> · " + esc(e.datePrecise === false ? e.dateTexte || "date à préciser" : jourFr(e.debut.slice(0, 10))) + "</li>";
        }).join("") + "</ul></section>" + (window.innerWidth <= 820 ? carteInstaller() : "");
    }).catch(echec);
  };

  /* =========================================================
     PUBLICATIONS
     ========================================================= */
  var CATEGORIES = ["Actualité", "Vie de l'association", "Événements", "Partenaires", "Portrait", "Conseils", "Awards"];
  var etatPub = function (p) {
    var n = new Date().toISOString();
    if (!p.publie) return ["brouillon", "past"];
    if (p.debut && p.debut > n) return ["programmée", ""];
    if (p.fin && p.fin <= n) return ["terminée", "past"];
    return ["en ligne", "ok"];
  };
  var publics = function (p) {
    return [p.publicSite ? "Tout le site" : "", p.adherentes ? "Adhérentes" : "", p.partenaires ? "Partenaires" : ""].filter(Boolean).map(function (t) { return '<span class="g-public">' + t + "</span>"; }).join("");
  };
  VUES.publications = function () {
    var edition = null, image = "";
    main.innerHTML = '<div class="g-titre"><h1>Publications</h1><p>Écrivez une actualité, une annonce ou une information, et choisissez qui la voit : tout le site, les adhérentes, les partenaires.</p></div>' +
      '<section class="g-carte"><h2 id="pub-titre">Nouvelle publication</h2><form class="form g-form" id="pub-form" novalidate>' +
        '<label>Titre *<input name="titre" maxlength="160" required placeholder="ex : Appel à bénévoles pour le gala"></label>' +
        '<div class="g-ligne"><label>Catégorie<input name="categorie" list="pub-cats" maxlength="40" value="Actualité"><datalist id="pub-cats">' + CATEGORIES.map(function (c) { return '<option value="' + esc(c) + '">'; }).join("") + "</datalist></label>" +
          '<label>Résumé (une ou deux phrases)<input name="resume" maxlength="400" placeholder="Ce qu\'on lit sur la carte avant d\'ouvrir la publication"></label></div>' +
        '<label>Texte<textarea name="contenu" rows="9" placeholder="Votre texte. Une ligne = un paragraphe.&#10;## Un intertitre&#10;- un élément de liste"></textarea></label>' +
        '<p class="g-aide">Astuce : commencez une ligne par <code>## </code> pour un intertitre, par <code>- </code> pour une liste.</p>' +
        '<div class="g-photo"><div class="g-photo-apercu" id="pub-apercu" hidden></div><label class="btn btn-ghost btn-small g-fichier">Ajouter une photo<input type="file" accept="image/*" id="pub-photo"></label><button type="button" class="linkish" id="pub-sans-photo" hidden>Retirer la photo</button></div>' +
        '<fieldset class="g-publics"><legend>Qui voit cette publication ? *</legend>' +
          '<label class="g-coche"><input type="checkbox" name="publicSite" checked><span><b>Tout le site</b> · page Actualités, visible par tout le monde</span></label>' +
          '<label class="g-coche"><input type="checkbox" name="adherentes"><span><b>Les adhérentes</b> · dans leur espace (adhésion à jour)</span></label>' +
          '<label class="g-coche"><input type="checkbox" name="partenaires"><span><b>Les partenaires</b> · dans leur espace</span></label></fieldset>' +
        '<div class="g-ligne"><label>Mise en ligne<input type="datetime-local" name="debut"><small>Vide = tout de suite</small></label>' +
          '<label>Retrait automatique<input type="datetime-local" name="fin"><small>Vide = reste en ligne</small></label></div>' +
        '<label class="g-coche"><input type="checkbox" name="aLaUne"><span>Mettre « à la une » sur la page d\'accueil (publications pour tout le site)</span></label>' +
        '<label class="g-coche"><input type="checkbox" name="brouillon"><span>Brouillon : enregistrer sans publier</span></label>' +
        '<div class="g-actions"><button class="btn" type="submit" id="pub-ok">Publier</button><button class="btn btn-ghost" type="button" id="pub-annuler" hidden>Annuler la modification</button></div>' +
        '<p class="form-status" role="status"></p></form></section>' +
      '<section class="g-carte"><div class="g-entete"><h2>Toutes les publications</h2></div><div id="pub-liste"><p class="small-muted">Chargement…</p></div>' +
      '<p class="g-aide">Les articles d\'origine du site (avant l\'outil de gestion) restent dans le fichier js/news.js.</p></section>';
    var f = $("#pub-form"), st = $(".form-status", f);
    var apercu = function () {
      $("#pub-apercu").hidden = !image; $("#pub-sans-photo").hidden = !image;
      $("#pub-apercu").innerHTML = image ? '<img src="' + esc(image) + '" alt="">' : "";
    };
    var vider = function () {
      edition = null; image = ""; f.reset(); f.categorie.value = "Actualité"; f.publicSite.checked = true; apercu();
      $("#pub-titre").textContent = "Nouvelle publication"; $("#pub-ok").textContent = "Publier"; $("#pub-annuler").hidden = true; st.textContent = "";
    };
    $("#pub-photo").addEventListener("change", function () {
      var fi = this.files[0]; this.value = "";
      reduire(fi, 1200, "image/jpeg", 0.74).then(function (u) { image = u; apercu(); }, echec);
    });
    $("#pub-sans-photo").addEventListener("click", function () { image = ""; apercu(); });
    $("#pub-annuler").addEventListener("click", vider);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var d = champs(f);
      if (!d.titre) { st.className = "form-status err"; st.textContent = "Donnez un titre à la publication."; f.titre.focus(); return; }
      var corps = { num: edition, titre: d.titre, categorie: d.categorie, resume: d.resume, contenu: d.contenu, image: image,
        publicSite: d.publicSite, adherentes: d.adherentes, partenaires: d.partenaires, aLaUne: d.aLaUne && d.publicSite, publie: !d.brouillon,
        debut: versIso(d.debut), fin: versIso(d.fin) };
      occupe($("#pub-ok"), true);
      API.enregistrerPublication(corps).then(function () {
        toast(edition ? "Publication modifiée" : corps.publie ? "Publication en ligne" : "Brouillon enregistré"); vider(); liste();
      }, function (er) { st.className = "form-status err"; st.textContent = er.message; }).then(function () { occupe($("#pub-ok"), false); });
    });
    var toutes = [];
    var liste = function () {
      API.adminPublications().then(function (l) {
        toutes = l;
        $("#pub-liste").innerHTML = l.length ? '<div class="g-pubs">' + l.map(function (p) {
          var e = etatPub(p);
          return '<article class="g-pub">' + (p.image ? '<img src="' + esc(p.image) + '" alt="">' : '<div class="g-pub-vide" aria-hidden="true">✎</div>') +
            '<div><p class="g-meta"><span class="badge ' + e[1] + '">' + e[0] + "</span> " + esc(p.categorie) + " · " + esc(jourFr(p.date)) + (p.aLaUne ? ' · <b>à la une</b>' : "") + "</p>" +
            "<h3>" + esc(p.titre) + "</h3>" + (p.resume ? "<p>" + esc(p.resume) + "</p>" : "") + '<p class="g-publics-liste">' + publics(p) + "</p>" +
            (p.fin ? '<p class="small-muted">Retrait le ' + esc(heureFr(p.fin)) + "</p>" : "") +
            '<div class="g-actions"><button class="btn btn-small" data-modifier="' + p.num + '">Modifier</button>' +
            '<a class="btn btn-ghost btn-small" href="article.html?id=' + esc(p.id) + '" target="_blank" rel="noopener">Voir</a>' +
            '<button class="btn btn-ghost btn-small g-danger" data-supprimer="' + p.num + '">Supprimer</button></div></div></article>';
        }).join("") + "</div>" : vide("Aucune publication pour l'instant. La première s'écrit juste au-dessus !");
      }).catch(echec);
    };
    $("#pub-liste").addEventListener("click", function (e) {
      var m = e.target.closest("[data-modifier]"), s = e.target.closest("[data-supprimer]");
      if (m) {
        var p = toutes.filter(function (x) { return x.num === Number(m.dataset.modifier); })[0]; if (!p) return;
        edition = p.num; image = p.image || "";
        f.titre.value = p.titre; f.categorie.value = p.categorie; f.resume.value = p.resume || ""; f.contenu.value = p.contenu || "";
        f.publicSite.checked = !!p.publicSite; f.adherentes.checked = !!p.adherentes; f.partenaires.checked = !!p.partenaires;
        f.aLaUne.checked = !!p.aLaUne; f.brouillon.checked = !p.publie; f.debut.value = versLocal(p.debut); f.fin.value = versLocal(p.fin);
        apercu(); $("#pub-titre").textContent = "Modifier la publication"; $("#pub-ok").textContent = "Enregistrer"; $("#pub-annuler").hidden = false;
        f.scrollIntoView({ behavior: "smooth", block: "start" });
      }
      if (s) {
        if (!confirm("Supprimer définitivement cette publication ?")) return;
        API.supprimerPublication(Number(s.dataset.supprimer)).then(function () { toast("Publication supprimée"); liste(); }, echec);
      }
    });
    liste();
  };

  /* =========================================================
     AGENDA
     ========================================================= */
  var CAT_EV = { phare: "Temps fort", reseau: "Réseau", formation: "Formation", developpement: "Développement perso", "bien-etre": "Bien-être" };
  var TYPES_EV = ["Atelier", "Afterwork", "Conférence", "Journée", "Gala", "En ligne", "Sortie", "Autre"];
  var slug = function (t) { return String(t || "").toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 45) || "evenement"; };
  /* la liste complète pour l'outil : js/events.js + base, y compris les événements masqués */
  var agendaComplet = function () {
    return API.agenda().then(function (lignes) {
      var l = JSON.parse(JSON.stringify(API.agendaFichier || [])).map(function (e) { return { e: e, publie: true, gere: false }; });
      lignes.forEach(function (x) {
        var e = JSON.parse(JSON.stringify(x.donnees || {})); e.id = x.id;
        var i = -1; l.forEach(function (y, j) { if (y.e.id === x.id) i = j; });
        var item = { e: e, publie: x.publie !== false, gere: true, majLe: x.majLe };
        if (i > -1) l[i] = item; else l.push(item);
      });
      /* l'agenda du site affiché dans l'outil (courriers, tableau de bord) suit les modifications */
      EV.length = 0;
      JSON.parse(JSON.stringify(API.agendaFichier || [])).forEach(function (e) { EV.push(e); });
      API.fusionnerAgenda(EV, lignes);
      return l.sort(function (a, b) { return a.e.debut < b.e.debut ? -1 : 1; });
    });
  };
  VUES.agenda = function () {
    var liste = [], courant = null, filtre = "avenir";
    main.innerHTML = '<div class="g-titre"><h1>Agenda</h1><p>Créez et modifiez les événements de l\'association : ils s\'affichent aussitôt sur le site (Agenda, accueil, Mon espace). Le lien HelloAsso au tarif adhérente reste dans <a href="espace.html#billets">Mon espace › Billetterie adhérente</a>.</p></div>' +
      '<div class="g-actions"><button class="btn" id="ag-nouveau">+ Nouvel événement</button></div>' +
      '<div id="ag-editeur"></div>' +
      '<section class="g-carte"><div class="g-entete"><h2>Les événements</h2><div class="g-filtres" id="ag-filtres">' + [["avenir", "À venir"], ["passes", "Passés"], ["masques", "Masqués"], ["tous", "Tous"]].map(function (x) { return '<button class="chip' + (x[0] === filtre ? " is-active" : "") + '" data-filtre="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div></div>" +
      '<div id="ag-liste"><p class="small-muted">Chargement…</p></div></section>';
    var maintenant = function () { return new Date(Date.now() - 4 * 36e5).toISOString().slice(0, 16); };
    var dessiner = function () {
      var n = maintenant();
      var l = liste.filter(function (x) {
        var passe = (x.e.fin || x.e.debut) < n;
        return filtre === "tous" || (filtre === "masques" ? !x.publie : x.publie && (filtre === "passes" ? passe : !passe));
      });
      if (filtre === "passes") l = l.slice().reverse();
      $("#ag-liste").innerHTML = l.length ? '<div class="g-evs">' + l.map(function (x) {
        var e = x.e, d = new Date(e.debut + ":00");
        return '<article class="g-ev' + (x.publie ? "" : " masque") + '"><div class="g-ev-date"><b>' + (e.datePrecise === false ? "?" : d.getDate()) + "</b><span>" + d.toLocaleDateString("fr-FR", { month: "short", year: "2-digit" }) + "</span></div>" +
          '<div class="g-ev-corps"><p class="g-meta">' + esc(e.type || "") + (CAT_EV[e.categorie] ? " · " + CAT_EV[e.categorie] : "") +
            (x.publie ? "" : ' <span class="badge past">masqué</span>') +
            (x.gere ? "" : ' <span class="g-public" title="Pas encore modifié dans l\'outil : vient du fichier js/events.js">fichier d\'origine</span>') + "</p>" +
          "<h3>" + esc(e.titre) + "</h3><p>" + esc(e.datePrecise === false ? (e.dateTexte || "Date à préciser") : jourFr(e.debut.slice(0, 10), { weekday: "long", day: "numeric", month: "long", year: "numeric" })) + "</p>" + (e.sousTitre ? '<p class="small-muted">' + esc(e.sousTitre) + "</p>" : "") +
          '<div class="g-actions"><button class="btn btn-small" data-modifier="' + esc(e.id) + '">Modifier</button><button class="btn btn-ghost btn-small" data-dupliquer="' + esc(e.id) + '">Dupliquer</button>' +
          (x.publie ? '<a class="btn btn-ghost btn-small" href="agenda.html#evenement-' + esc(e.id) + '" target="_blank" rel="noopener">Voir</a><button class="btn btn-ghost btn-small g-danger" data-masquer="' + esc(e.id) + '">Masquer</button>' : '<button class="btn btn-ghost btn-small" data-retablir="' + esc(e.id) + '">Remettre en ligne</button>') + "</div></div></article>";
      }).join("") + "</div>" : vide(filtre === "masques" ? "Aucun événement masqué." : "Aucun événement ici. Créez-en un avec « Nouvel événement ».");
    };
    var charger = function () { return agendaComplet().then(function (l) { liste = l; dessiner(); }).catch(echec); };
    var trouver = function (id) { return liste.filter(function (x) { return x.e.id === id; })[0]; };
    var idLibre = function (base) { var id = base, i = 2; while (trouver(id)) id = base + "-" + i++; return id; };
    $("#ag-filtres").addEventListener("click", function (e) {
      var b = e.target.closest("[data-filtre]"); if (!b) return; filtre = b.dataset.filtre;
      $$("#ag-filtres .chip").forEach(function (c) { c.classList.toggle("is-active", c === b); }); dessiner();
    });
    var enregistrer = function (e, publie, msg) {
      return API.adminEvenement(e, publie).then(function () { toast(msg); return charger(); }, echec);
    };
    $("#ag-liste").addEventListener("click", function (ev) {
      var t;
      if ((t = ev.target.closest("[data-modifier]"))) ouvrir(trouver(t.dataset.modifier).e, false);
      if ((t = ev.target.closest("[data-dupliquer]"))) { var c = JSON.parse(JSON.stringify(trouver(t.dataset.dupliquer).e)); c.titre = c.titre + " (copie)"; ouvrir(c, true); }
      if ((t = ev.target.closest("[data-masquer]"))) { var x = trouver(t.dataset.masquer); if (confirm("Masquer « " + x.e.titre + " » ? Il disparaît du site (les billets déjà vendus et les avis sont gardés). Vous pourrez le remettre en ligne.")) enregistrer(x.e, false, "Événement masqué"); }
      if ((t = ev.target.closest("[data-retablir]"))) enregistrer(trouver(t.dataset.retablir).e, true, "Événement remis en ligne");
    });
    $("#ag-nouveau").addEventListener("click", function () {
      ouvrir({ type: "Atelier", categorie: "formation", titre: "", sousTitre: "", debut: "", fin: "", accroche: "", billetterie: "" }, true);
    });
    var ouvrir = function (e, nouveau) {
      courant = { e: e, nouveau: nouveau };
      var jour = function (v) { return v ? v.slice(0, 10) : ""; };
      $("#ag-editeur").innerHTML = '<section class="g-carte"><div class="g-entete"><h2>' + (nouveau ? "Nouvel événement" : "Modifier l'événement") + '</h2><button class="linkish" id="ag-fermer">Fermer</button></div>' +
        '<p class="g-aide">Le site affiche seulement la date, le thème et la description de l\'événement.</p>' +
        '<form class="form g-form" id="ag-form" novalidate>' +
          '<label>Titre *<input name="titre" required maxlength="120" value="' + esc(e.titre) + '"></label>' +
          '<label>Thème<input name="sousTitre" maxlength="160" value="' + esc(e.sousTitre || "") + '" placeholder="ex : « Née pour impacter »"></label>' +
          '<div class="g-ligne"><label>Date *<input type="date" name="debut" value="' + esc(jour(e.debut)) + '" required></label><label>Jusqu\'au (si plusieurs jours)<input type="date" name="fin" value="' + esc(jour(e.fin) !== jour(e.debut) ? jour(e.fin) : "") + '"></label></div>' +
          '<label class="g-coche"><input type="checkbox" name="imprecise"' + (e.datePrecise === false ? " checked" : "") + '><span>Le jour exact n\'est pas encore fixé (le site affiche le mois et le texte ci-dessous)</span></label>' +
          '<label data-si="imprecise">Texte affiché à la place du jour<input name="dateTexte" value="' + esc(e.dateTexte || "Date à préciser") + '"></label>' +
          '<label>Description<textarea name="accroche" rows="4" maxlength="1200">' + esc(e.accroche || "") + "</textarea></label>" +
          '<div class="g-ligne"><label>Type (facultatif)<input name="type" list="ag-types" value="' + esc(e.type || "") + '"><datalist id="ag-types">' + TYPES_EV.map(function (x) { return '<option value="' + x + '">'; }).join("") + "</datalist></label>" +
          '<label>Rubrique de l\'agenda<select name="categorie">' + Object.keys(CAT_EV).map(function (k) { return '<option value="' + k + '"' + (k === e.categorie ? " selected" : "") + ">" + CAT_EV[k] + "</option>"; }).join("") + "</select></label></div>" +
          '<label>Lien d\'inscription (HelloAsso…, facultatif)<input type="url" name="billetterie" value="' + esc(e.billetterie || "") + '" placeholder="https://www.helloasso.com/…"><small>Vide : le site propose un formulaire « Je souhaite participer ».</small></label>' +
          '<div class="g-actions"><button class="btn" type="submit" id="ag-ok">' + (nouveau ? "Créer et publier" : "Enregistrer") + '</button><button class="btn btn-ghost" type="button" id="ag-annuler">Annuler</button></div><p class="form-status" role="status"></p></form></section>';
      var f = $("#ag-form");
      var montrer = function () {
        $$("[data-si=imprecise]", f).forEach(function (x) { x.hidden = !f.imprecise.checked; });
      };
      f.addEventListener("change", montrer); montrer();
      var fermer = function () { $("#ag-editeur").innerHTML = ""; courant = null; };
      $("#ag-fermer").addEventListener("click", fermer); $("#ag-annuler").addEventListener("click", fermer);
      f.addEventListener("submit", function (ev) {
        ev.preventDefault();
        var d = champs(f), st = $(".form-status", f);
        var err = function (m) { st.className = "form-status err"; st.textContent = m; };
        if (!d.titre) return err("Donnez un titre à l'événement.");
        if (!d.debut) return err("Indiquez la date de l'événement.");
        if (d.fin && d.fin < d.debut) return err("La date de fin doit être après le début.");
        /* l'heure déjà connue est gardée (elle sert à « Ajouter à mon agenda ») */
        var heure = function (v, def) { return v && v.length > 10 ? v.slice(10) : def; };
        var x = { id: courant.nouveau ? idLibre(slug(d.titre) + "-" + d.debut.slice(0, 4)) : courant.e.id,
          titre: d.titre, sousTitre: d.sousTitre, type: d.type, categorie: d.categorie, accroche: d.accroche, billetterie: d.billetterie,
          debut: d.debut + heure(courant.e.debut, "T09:00"), fin: (d.fin || d.debut) + heure(courant.e.fin, d.fin ? "T18:00" : "T12:00") };
        if (x.fin < x.debut) x.fin = x.debut;
        if (d.imprecise) { x.datePrecise = false; x.dateTexte = d.dateTexte || "Date à préciser"; }
        occupe($("#ag-ok"), true);
        API.adminEvenement(x, true).then(function () {
          toast(courant.nouveau ? "Événement créé et publié" : "Événement enregistré : le site est à jour"); fermer();
          filtre = (x.fin || x.debut) < maintenant() ? "passes" : "avenir";
          $$("#ag-filtres .chip").forEach(function (c) { c.classList.toggle("is-active", c.dataset.filtre === filtre); });
          return charger();
        }, function (er) { err(er.message); }).then(function () { occupe($("#ag-ok"), false); });
      });
      $("#ag-editeur").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    charger();
  };

  /* =========================================================
     FICHE D'UNE PERSONNE (voir, modifier, supprimer) — utilisée par « Utilisatrices » et « Adhérentes »
     ========================================================= */
  var etatAdhesion = function (u) {
    if (u.role === "admin") return ["bureau", ""];
    if (u.adhesion === "active") return u.adhesionFin && u.adhesionFin >= aujourdhui() ? ["à jour", "ok"] : ["terminée", "past"];
    if (u.adhesion === "demande") return ["à valider", ""];
    return ["non adhérente", "past"];
  };
  var ouvrirFiche = function (zone, u, apres) {
    var soi = String(u.id) === String(moi.id), gerable = peutGerer(u);
    var ro = gerable ? "" : " disabled";
    var champ = function (nom, label, val, type, extra) {
      return "<label>" + label + '<input name="' + nom + '"' + (type ? ' type="' + type + '"' : "") + ' value="' + esc(val || "") + '"' + (extra || "") + ro + "></label>";
    };
    var formules = ((window.WB_CONFIG || {}).formules || []).map(function (f) { return f.nom; });
    if (u.formule && formules.indexOf(u.formule) < 0) formules.push(u.formule);
    var e = etatAdhesion(u);
    zone.innerHTML = '<section class="g-carte g-fiche" id="g-fiche" tabindex="-1"><div class="g-entete"><h2>' + esc(nomDe(u)) + (soi ? ' <span class="g-public">vous</span>' : "") + "</h2>" +
        '<button class="linkish" data-fiche-fermer>Fermer</button></div>' +
      '<dl class="g-infos">' +
        "<div><dt>Profil</dt><dd>" + PROFILS[profilDe(u)] + "</dd></div>" +
        '<div><dt>E-mail</dt><dd><a href="mailto:' + esc(u.email) + '">' + esc(u.email) + "</a>" + (u.emailConfirme === false ? ' <small class="g-attention">(pas encore confirmé)</small>' : "") + "</dd></div>" +
        (u.role !== "admin" ? '<div><dt>Adhésion</dt><dd><span class="badge ' + e[1] + '">' + e[0] + "</span>" + (u.adhesionDebut ? " du " + esc(jourFr(u.adhesionDebut)) : "") + (u.adhesionFin ? " au " + esc(jourFr(u.adhesionFin)) : "") + "</dd></div>" : "") +
        "<div><dt>Compte créé</dt><dd>" + (u.creeLe ? esc(jourFr(String(u.creeLe).slice(0, 10))) : "—") + "</dd></div>" +
        "<div><dt>Dernière connexion</dt><dd>" + (u.derniereConnexion ? esc(heureFr(u.derniereConnexion)) : "jamais") + "</dd></div>" +
        (u.role === "adherente" ? "<div><dt>Annuaire des membres</dt><dd>" + (u.annuaire ? "oui, elle y figure" : "non") + "</dd></div>" : "") +
      "</dl>" +
      (gerable ? "" : '<p class="g-aide">Ce compte du bureau est géré par la super administratrice : vous pouvez le consulter, pas le modifier.</p>') +
      '<form class="form g-form" id="fiche-form" novalidate><h3>Informations</h3><div class="g-ligne">' +
        champ("prenom", "Prénom *", u.prenom, "", ' maxlength="80"') + champ("nom", "Nom", u.nom, "", ' maxlength="80"') + champ("telephone", "Téléphone", u.telephone, "tel", ' maxlength="30"') + "</div>" +
        '<div class="g-ligne">' + champ("entreprise", "Entreprise ou projet", u.entreprise, "", ' maxlength="120"') + champ("activite", "Activité", u.activite, "", ' maxlength="120"') + champ("ville", "Ville", u.ville, "", ' maxlength="80"') + "</div>" +
        '<div class="g-ligne">' + champ("site", "Site internet", u.site, "url", ' placeholder="https://"') + champ("instagram", "Instagram", u.instagram, "url", ' placeholder="https://www.instagram.com/…"') +
          (u.role === "adherente" ? '<label>Formule<select name="formule"' + ro + '><option value="">—</option>' + formules.map(function (f) { return '<option' + (f === u.formule ? " selected" : "") + ">" + esc(f) + "</option>"; }).join("") + "</select></label>" : "") + "</div>" +
        '<label>Présentation<textarea name="presentation" rows="3" maxlength="1500"' + ro + ">" + esc(u.presentation || "") + "</textarea></label>" +
        (gerable ? '<div class="g-actions"><button class="btn" type="submit" id="fiche-ok">Enregistrer</button></div><p class="form-status" role="status"></p>' : "") + "</form>" +
      (gerable && u.role === "adherente" ? '<form class="form g-form" id="fiche-adh" novalidate><h3>Adhésion</h3><div class="g-ligne">' +
          '<label>Statut<select name="adhesion"><option value="non">Non adhérente</option><option value="demande">Demande à valider</option><option value="active">Adhésion validée</option></select></label>' +
          '<label>Début<input type="date" name="adhesionDebut" value="' + esc(u.adhesionDebut || "") + '"></label><label>Fin<input type="date" name="adhesionFin" value="' + esc(u.adhesionFin || "") + '"></label></div>' +
          '<p class="small-muted">Une adhésion validée dure un an à partir du début (la fin se calcule toute seule si vous la laissez vide).</p>' +
          '<div class="g-actions"><button class="btn btn-ghost" type="submit">Enregistrer l\'adhésion</button></div><p class="form-status" role="status"></p></form>' : "") +
      (gerable && !soi ? '<div class="g-actions g-fiche-bas"><button class="btn btn-ghost btn-small" data-fiche-mdp>Nouveau mot de passe</button><button class="btn btn-ghost btn-small g-danger" data-fiche-suppr>Supprimer le compte</button></div>' : "") +
      "</section>";
    var sec = $("#g-fiche", zone);
    var adh = $("#fiche-adh", zone); if (adh) adh.adhesion.value = u.adhesion || "non";
    var fermer = function () { zone.innerHTML = ""; };
    var statut = function (f, ok, m) { var st = $(".form-status", f); st.className = "form-status " + (ok ? "ok" : "err"); st.textContent = m; };
    sec.addEventListener("click", function (ev) {
      if (ev.target.closest("[data-fiche-fermer]")) fermer();
      if (ev.target.closest("[data-fiche-mdp]")) {
        var mdp = prompt("Nouveau mot de passe pour " + nomDe(u) + " (8 caractères minimum).\nCommuniquez-le-lui : elle pourra le changer dans Mon espace.");
        if (mdp == null) return;
        if (mdp.length < 8) { toast("8 caractères minimum.", true); return; }
        API.mdpCompte(idCompte(u.id), mdp).then(function () { toast("Mot de passe changé pour " + nomDe(u)); }, echec);
      }
      if (ev.target.closest("[data-fiche-suppr]")) {
        if (!confirm("Supprimer définitivement le compte de " + nomDe(u) + " (" + u.email + ") ?\n\nSa fiche, son adhésion" + (u.role === "partenaire" ? ", sa fiche partenaire et ses offres" : "") + " et ses avis sont effacés. Ses achats restent dans l'historique de l'association.\nCette action ne peut pas être annulée.")) return;
        API.supprimerCompte(idCompte(u.id)).then(function (r) {
          toast(r && r.identifiantSupprime ? "Compte supprimé" : "Compte supprimé du site (son identifiant de connexion sert encore à un autre site du projet)");
          fermer(); if (apres) apres();
        }, echec);
      }
    });
    if (gerable) $("#fiche-form", zone).addEventListener("submit", function (ev) {
      ev.preventDefault();
      var d = champs(this), f = this;
      if (!d.prenom) return statut(f, false, "Indiquez le prénom.");
      if (u.role !== "adherente") d.formule = u.formule || "";
      occupe($("#fiche-ok"), true);
      API.adminMajMembre(idCompte(u.id), d).then(function () { statut(f, true, "Fiche enregistrée."); toast("Fiche de " + d.prenom + " enregistrée"); if (apres) apres(true); },
        function (er) { statut(f, false, er.message); }).then(function () { occupe($("#fiche-ok"), false); });
    });
    if (adh) adh.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var d = champs(this), f = this, x = { adhesion: d.adhesion };
      if (d.adhesionDebut) x.adhesionDebut = d.adhesionDebut;
      if (d.adhesionFin) x.adhesionFin = d.adhesionFin;
      API.adminUtilisateur(idCompte(u.id), x).then(function () { statut(f, true, "Adhésion enregistrée."); toast("Adhésion enregistrée"); if (apres) apres(true); },
        function (er) { statut(f, false, er.message); });
    });
    sec.scrollIntoView({ behavior: "smooth", block: "start" }); sec.focus({ preventScroll: true });
  };

  /* =========================================================
     ADHÉRENTES
     ========================================================= */
  VUES.adherentes = function () {
    var filtre = "jour", recherche = "", liste = [];
    main.innerHTML = '<div class="g-titre"><h1>Adhérentes</h1><p>La liste des adhérentes et de leur adhésion. Cliquez sur un nom pour voir sa fiche, la modifier, valider son adhésion ou supprimer son compte.</p></div>' +
      '<div id="adh-fiche"></div>' +
      '<section class="g-carte"><div class="g-entete"><h2 id="adh-total">Adhérentes</h2><div class="g-actions"><input type="search" id="adh-recherche" placeholder="Rechercher un nom, un e-mail, une entreprise…" aria-label="Rechercher"><button class="btn btn-ghost btn-small" id="adh-export">⤓ Exporter (Excel)</button></div></div>' +
        '<div class="g-filtres" id="adh-filtres">' + [["jour", "À jour"], ["valider", "À valider"], ["terminee", "Terminées"], ["non", "Sans adhésion"], ["toutes", "Toutes"]].map(function (x) { return '<button class="chip' + (x[0] === filtre ? " is-active" : "") + '" data-filtre="' + x[0] + '">' + x[1] + ' <span data-nb="' + x[0] + '"></span></button>'; }).join("") + "</div>" +
        '<div id="adh-liste"><p class="small-muted">Chargement…</p></div></section>';
    var cle = function (u) { var e = etatAdhesion(u)[0]; return e === "à jour" ? "jour" : e === "à valider" ? "valider" : e === "terminée" ? "terminee" : "non"; };
    var visibles = function () {
      var q = recherche.toLowerCase();
      return liste.filter(function (u) { return (filtre === "toutes" || cle(u) === filtre) && (!q || (nomDe(u) + " " + u.email + " " + (u.entreprise || "") + " " + (u.ville || "")).toLowerCase().indexOf(q) > -1); });
    };
    var dessiner = function () {
      ["jour", "valider", "terminee", "non", "toutes"].forEach(function (k) { var n = k === "toutes" ? liste.length : liste.filter(function (u) { return cle(u) === k; }).length; var el = $('[data-nb="' + k + '"]'); if (el) el.textContent = "(" + n + ")"; });
      var l = visibles();
      $("#adh-total").textContent = l.length + " adhérente" + (l.length > 1 ? "s" : "");
      $("#adh-liste").innerHTML = l.length ? '<div class="g-table-defile"><table class="g-table"><thead><tr><th>Nom</th><th>Contact</th><th>Entreprise</th><th>Adhésion</th><th><span class="sr-only">Fiche</span></th></tr></thead><tbody>' + l.map(function (u) {
        var e = etatAdhesion(u);
        return '<tr data-id="' + esc(u.id) + '"><td><button class="linkish g-nom" data-fiche><b>' + esc(nomDe(u)) + "</b></button>" + (u.ville ? "<br><small>" + esc(u.ville) + "</small>" : "") + "</td>" +
          '<td><a href="mailto:' + esc(u.email) + '">' + esc(u.email) + "</a>" + (u.telephone ? '<br><a href="tel:' + esc(u.telephone.replace(/\s/g, "")) + '">' + esc(u.telephone) + "</a>" : "") + "</td>" +
          "<td>" + esc(u.entreprise || "—") + (u.activite ? "<br><small>" + esc(u.activite) + "</small>" : "") + "</td>" +
          '<td><span class="badge ' + e[1] + '">' + e[0] + "</span>" + (u.adhesionFin && u.adhesion === "active" ? "<br><small>jusqu'au " + esc(jourFr(u.adhesionFin)) + "</small>" : "") + (u.formule ? "<br><small>" + esc(u.formule) + "</small>" : "") + "</td>" +
          '<td><button class="btn btn-ghost btn-small" data-fiche>Voir la fiche</button></td></tr>';
      }).join("") + "</tbody></table></div>" : vide("Aucune adhérente ici.");
    };
    var charger = function (forcer) {
      return donneesAdmin(forcer).then(function (d) {
        liste = (d.utilisateurs || []).filter(function (u) { return u.role === "adherente"; }).sort(function (a, b) { return nomDe(a).localeCompare(nomDe(b), "fr"); });
        dessiner(); return liste;
      }).catch(echec);
    };
    $("#adh-filtres").addEventListener("click", function (e) {
      var b = e.target.closest("[data-filtre]"); if (!b) return; filtre = b.dataset.filtre;
      $$("#adh-filtres .chip").forEach(function (c) { c.classList.toggle("is-active", c === b); }); dessiner();
    });
    $("#adh-recherche").addEventListener("input", function () { recherche = this.value.trim(); dessiner(); });
    $("#adh-liste").addEventListener("click", function (e) {
      var b = e.target.closest("[data-fiche]"); if (!b) return;
      var id = b.closest("tr").dataset.id, u = liste.filter(function (x) { return String(x.id) === id; })[0];
      var rouvrir = function (garder) { charger(true).then(function (l) { var n = garder && (l || []).filter(function (x) { return String(x.id) === id; })[0]; if (n) ouvrirFiche($("#adh-fiche"), n, rouvrir); }); };
      ouvrirFiche($("#adh-fiche"), u, rouvrir);
    });
    $("#adh-export").addEventListener("click", function () {
      var l = visibles(), cel = function (v) { v = String(v == null ? "" : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var lignes = [["Prénom", "Nom", "E-mail", "Téléphone", "Entreprise", "Activité", "Ville", "Formule", "Adhésion", "Début", "Fin"]].concat(l.map(function (u) {
        return [u.prenom, u.nom, u.email, u.telephone, u.entreprise, u.activite, u.ville, u.formule, etatAdhesion(u)[0], u.adhesionDebut, u.adhesionFin];
      }));
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["﻿" + lignes.map(function (r) { return r.map(cel).join(";"); }).join("\r\n")], { type: "text/csv;charset=utf-8" }));
      a.download = "adherentes-women-business-" + aujourdhui() + ".csv";
      document.body.appendChild(a); a.click(); a.remove();
    });
    charger(true);
  };

  /* =========================================================
     ANNUAIRE DES PARTENAIRES (structures à solliciter, suivi des démarches)
     Réservé au bureau : rien n'est affiché sur le site.
     ========================================================= */
  var ANN_CATS = ["Institution publique", "Réseau économique / consulaire", "Financement / accompagnement", "Banque / mécénat", "Entreprise / mécénat",
    "Bureautique / fournitures", "Fleuriste / décoration", "Restauration / traiteur", "Boissons", "Mode / maroquinerie", "Bazar / maison",
    "Beauté / bien-être", "Lieu / hôtellerie", "Média", "Handicap / santé"];
  var ANN_STATUTS = [["Nouveau – à solliciter", "#cfe0f6"], ["Déjà sollicité", "#f8e7a8"], ["Relancé", "#e2d6f3"], ["Réponse positive", "#cdebd4"], ["Réponse négative", "#f6cfcf"], ["Sans réponse", "#e4e0e2"]];
  var annCouleur = function (s) { var c = ANN_STATUTS.filter(function (x) { return x[0] === s; })[0]; return c ? c[1] : "#e4e0e2"; };
  var ANN_CHAMPS = ["nom", "categorie", "contact", "fonction", "telephone", "email", "adresse", "soutien", "statut", "dateContact", "suite", "observations"];
  VUES.annuaire = function () {
    var fiches = [], filtreSt = "", filtreCat = "", recherche = "";
    main.innerHTML = '<div class="g-titre"><h1>Annuaire des partenaires</h1><p>Les structures, enseignes et institutions à solliciter pour les événements, avec le suivi des démarches. Réservé au bureau : rien n\'est affiché sur le site.</p></div>' +
      '<div id="ann-fiche"></div>' +
      '<section class="g-carte"><div class="g-entete"><h2 id="ann-total">Annuaire</h2><div class="g-actions">' +
        '<input type="search" id="ann-recherche" placeholder="Rechercher un nom, un contact, une ville…" aria-label="Rechercher dans l\'annuaire">' +
        '<select id="ann-cat" aria-label="Catégorie"><option value="">Toutes les catégories</option>' + ANN_CATS.map(function (c) { return "<option>" + esc(c) + "</option>"; }).join("") + "</select>" +
        '<button class="btn btn-small" id="ann-ajouter">+ Ajouter une fiche</button><button class="btn btn-ghost btn-small" id="ann-export">⤓ Exporter (Excel)</button></div></div>' +
        '<div class="g-ann-barre" id="ann-barre" aria-hidden="true"></div>' +
        '<div class="g-filtres" id="ann-filtres"></div>' +
        '<div id="ann-liste"><p class="small-muted">Chargement…</p></div>' +
        '<p class="g-aide">Changez le statut, la date du dernier contact ou la suite donnée directement sur la fiche : c\'est enregistré aussitôt, pour tout le bureau. Quand un partenaire s\'engage, créez-lui un compte dans « Utilisatrices et profils » (profil Partenaire) pour qu\'il apparaisse sur la page Partenaires du site.</p></section>';
    var visibles = function () {
      var q = recherche.toLowerCase();
      return fiches.filter(function (f) {
        return (!filtreSt || f.statut === filtreSt) && (!filtreCat || f.categorie === filtreCat) &&
          (!q || ANN_CHAMPS.some(function (k) { return String(f[k] || "").toLowerCase().indexOf(q) > -1; }));
      });
    };
    var lignes = function (label, v, type) {
      if (!v) return "";
      return '<div class="g-ann-ln"><span>' + label + "</span><span>" + String(v).split(/\n+/).filter(Boolean).map(function (p) {
        if (type === "mail" && /^[^\s@]+@[^\s@]+$/.test(p)) return '<a href="mailto:' + esc(p) + '">' + esc(p) + "</a>";
        if (type === "tel" && /^[\d\s+.()]+/.test(p)) { var n = (p.match(/^[\d\s+.]+/) || [""])[0].replace(/[\s.]/g, ""); return n.length >= 9 ? '<a href="tel:' + esc(n) + '">' + esc(p) + "</a>" : esc(p); }
        return esc(p);
      }).join("<br>") + "</span></div>";
    };
    var carte = function (f) {
      return '<article class="g-ann" data-id="' + esc(f.id) + '" style="--ann:' + annCouleur(f.statut) + '">' +
        '<h3><button class="linkish g-nom" data-ann-modifier><b>' + esc(f.nom) + "</b></button></h3>" +
        (f.contact || f.fonction ? '<p class="g-ann-qui">' + esc([f.contact, f.fonction].filter(Boolean).join(" · ")) + "</p>" : "") +
        lignes("Tél.", f.telephone, "tel") + lignes("E-mail", f.email, "mail") + lignes("Adresse", f.adresse) +
        (f.soutien ? '<p class="g-ann-soutien"><b>À demander :</b> ' + esc(f.soutien) + "</p>" : "") +
        (f.observations ? "<details><summary>Observations</summary><p>" + esc(f.observations) + "</p></details>" : "") +
        '<div class="g-ann-suivi"><select data-ann="statut" aria-label="Statut de ' + esc(f.nom) + '">' + ANN_STATUTS.map(function (s) { return "<option" + (s[0] === f.statut ? " selected" : "") + ">" + esc(s[0]) + "</option>"; }).join("") +
          (ANN_STATUTS.some(function (s) { return s[0] === f.statut; }) ? "" : "<option selected>" + esc(f.statut) + "</option>") + "</select>" +
          '<input type="date" data-ann="dateContact" value="' + esc(f.dateContact || "") + '" aria-label="Date du dernier contact" title="Date du dernier contact">' +
          '<input class="g-large" data-ann="suite" value="' + esc(f.suite || "") + '" placeholder="Suite donnée (réponse, rendez-vous, relance…)" aria-label="Suite donnée" maxlength="1000"></div>' +
        "</article>";
    };
    var dessiner = function () {
      var n = fiches.length || 1;
      $("#ann-barre").innerHTML = ANN_STATUTS.map(function (s) { var k = fiches.filter(function (f) { return f.statut === s[0]; }).length; return k ? '<i style="width:' + (k / n * 100) + "%;background:" + s[1] + '"></i>' : ""; }).join("");
      $("#ann-filtres").innerHTML = '<button class="chip' + (!filtreSt ? " is-active" : "") + '" data-st="">Toutes (' + fiches.length + ")</button>" + ANN_STATUTS.map(function (s) {
        var k = fiches.filter(function (f) { return f.statut === s[0]; }).length;
        return '<button class="chip' + (filtreSt === s[0] ? " is-active" : "") + '" data-st="' + esc(s[0]) + '"><span class="g-ann-pastille" style="background:' + s[1] + '"></span>' + esc(s[0]) + " (" + k + ")</button>";
      }).join("");
      var l = visibles();
      $("#ann-total").textContent = l.length + " fiche" + (l.length > 1 ? "s" : "") + (l.length !== fiches.length ? " sur " + fiches.length : "");
      if (!fiches.length) { $("#ann-liste").innerHTML = vide("L'annuaire est vide. Ajoutez une première fiche, ou importez les partenaires existants (voir LISEZMOI)."); return; }
      if (!l.length) { $("#ann-liste").innerHTML = vide("Aucune fiche ne correspond. Essayez un autre mot ou retirez un filtre."); return; }
      var cats = ANN_CATS.concat(l.map(function (f) { return f.categorie; }).filter(function (c, i, t) { return ANN_CATS.indexOf(c) < 0 && t.indexOf(c) === i; }));
      $("#ann-liste").innerHTML = cats.map(function (c) {
        var g = l.filter(function (f) { return f.categorie === c; }).sort(function (a, b) { return a.nom.localeCompare(b.nom, "fr"); });
        return g.length ? '<h3 class="g-ann-cat">' + esc(c || "Sans catégorie") + " <small>" + g.length + '</small></h3><div class="g-anns">' + g.map(carte).join("") + "</div>" : "";
      }).join("");
    };
    var charger = function () { return API.annuairePartenaires().then(function (l) { fiches = l || []; dessiner(); }).catch(function (e) { $("#ann-liste").innerHTML = vide(esc(e.message || "Annuaire indisponible.")); }); };
    var ficheDe = function (el) { var a = el.closest("[data-id]"); return a && fiches.filter(function (f) { return f.id === a.dataset.id; })[0]; };
    var enregistrer = function (f) {
      return API.enregistrerFicheAnnuaire(f).then(function (n) {
        var i = -1; fiches.forEach(function (x, j) { if (x.id === n.id) i = j; });
        if (i > -1) fiches[i] = n; else fiches.push(n);
        return n;
      });
    };
    var ouvrir = function (f) {
      var nouveau = !f; f = f || { statut: ANN_STATUTS[0][0], categorie: filtreCat || ANN_CATS[0] };
      var cats = ANN_CATS.indexOf(f.categorie) < 0 && f.categorie ? ANN_CATS.concat([f.categorie]) : ANN_CATS;
      var ch = function (nom, label, extra) { return "<label>" + label + '<input name="' + nom + '" value="' + esc(f[nom] || "") + '"' + (extra || "") + "></label>"; };
      var zt = function (nom, label, rows, aide) { return "<label>" + label + (aide ? " <small>" + aide + "</small>" : "") + '<textarea name="' + nom + '" rows="' + rows + '">' + esc(f[nom] || "") + "</textarea></label>"; };
      $("#ann-fiche").innerHTML = '<section class="g-carte g-fiche" id="ann-form-carte" tabindex="-1"><div class="g-entete"><h2>' + (nouveau ? "Nouvelle fiche" : esc(f.nom)) + '</h2><button class="linkish" data-ann-fermer>Fermer</button></div>' +
        '<form class="form g-form" id="ann-form" novalidate><div class="g-ligne">' + ch("nom", "Structure ou enseigne *", ' maxlength="200" required') +
          '<label>Catégorie<select name="categorie">' + cats.map(function (c) { return "<option" + (c === f.categorie ? " selected" : "") + ">" + esc(c) + "</option>"; }).join("") + "</select></label>" +
          '<label>Statut<select name="statut">' + ANN_STATUTS.map(function (s) { return "<option" + (s[0] === f.statut ? " selected" : "") + ">" + esc(s[0]) + "</option>"; }).join("") + "</select></label></div>" +
        '<div class="g-ligne">' + ch("contact", "Contact", ' maxlength="160"') + ch("fonction", "Fonction", ' maxlength="200"') + "</div>" +
        '<div class="g-ligne">' + zt("telephone", "Téléphone", 2, "un par ligne") + zt("email", "E-mail", 2, "un par ligne") + "</div>" +
        ch("adresse", "Adresse ou site", ' maxlength="400"') + zt("soutien", "Soutien à demander", 2) +
        '<div class="g-ligne"><label>Date du dernier contact<input type="date" name="dateContact" value="' + esc(f.dateContact || "") + '"></label>' + ch("suite", "Suite donnée", ' maxlength="1000"') + "</div>" +
        zt("observations", "Observations", 3) +
        '<div class="g-actions"><button class="btn" type="submit" id="ann-ok">Enregistrer</button>' + (nouveau ? "" : '<button type="button" class="btn btn-ghost btn-small g-danger" data-ann-suppr>Supprimer la fiche</button>') + '</div><p class="form-status" role="status"></p></form></section>';
      var sec = $("#ann-form-carte"), form = $("#ann-form");
      sec.addEventListener("click", function (e) {
        if (e.target.closest("[data-ann-fermer]")) $("#ann-fiche").innerHTML = "";
        if (e.target.closest("[data-ann-suppr]")) {
          if (!confirm("Supprimer définitivement la fiche « " + f.nom + (f.contact ? " · " + f.contact : "") + " » ?")) return;
          API.supprimerFicheAnnuaire(f.id).then(function () { fiches = fiches.filter(function (x) { return x.id !== f.id; }); $("#ann-fiche").innerHTML = ""; dessiner(); toast("Fiche supprimée"); }, echec);
        }
      });
      form.addEventListener("submit", function (e) {
        e.preventDefault();
        var d = champs(form), st = $(".form-status", form);
        if (!d.nom) { st.className = "form-status err"; st.textContent = "Indiquez le nom de la structure ou de l'enseigne."; return; }
        if (!nouveau) d.id = f.id;
        occupe($("#ann-ok"), true);
        enregistrer(d).then(function (n) { $("#ann-fiche").innerHTML = ""; dessiner(); toast("Fiche « " + n.nom + " » enregistrée"); var c = $('.g-ann[data-id="' + n.id + '"]'); if (c) c.scrollIntoView({ block: "center" }); },
          function (er) { st.className = "form-status err"; st.textContent = er.message; occupe($("#ann-ok"), false); });
      });
      sec.scrollIntoView({ behavior: "smooth", block: "start" }); sec.focus({ preventScroll: true });
    };
    $("#ann-recherche").addEventListener("input", function () { recherche = this.value.trim(); dessiner(); });
    $("#ann-cat").addEventListener("change", function () { filtreCat = this.value; dessiner(); });
    $("#ann-filtres").addEventListener("click", function (e) { var b = e.target.closest("[data-st]"); if (!b) return; filtreSt = b.dataset.st === filtreSt ? "" : b.dataset.st; dessiner(); });
    $("#ann-ajouter").addEventListener("click", function () { ouvrir(null); });
    $("#ann-liste").addEventListener("click", function (e) { var b = e.target.closest("[data-ann-modifier]"); if (b) ouvrir(ficheDe(b)); });
    $("#ann-liste").addEventListener("change", function (e) {
      var el = e.target.closest("[data-ann]"); if (!el) return;
      var f = ficheDe(el), k = el.dataset.ann; if (!f || (f[k] || "") === el.value) return;
      var d = {}; ANN_CHAMPS.forEach(function (c) { d[c] = f[c] || ""; }); d.id = f.id; d[k] = el.value;
      if (k === "statut" && !d.dateContact && el.value !== ANN_STATUTS[0][0]) d.dateContact = aujourdhui();
      enregistrer(d).then(function () { toast("Enregistré : " + f.nom); if (k === "statut") dessiner(); else { var a = el.closest(".g-ann"), n = fiches.filter(function (x) { return x.id === f.id; })[0]; if (a && n) a.outerHTML = carte(n); } },
        function (er) { el.value = f[k] || ""; echec(er); });
    });
    $("#ann-export").addEventListener("click", function () {
      var l = visibles(), cel = function (v) { v = String(v == null ? "" : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var t = [["Structure", "Catégorie", "Contact", "Fonction", "Téléphone", "E-mail", "Statut", "Dernier contact", "Suite donnée", "Soutien à demander", "Adresse", "Observations"]].concat(l.map(function (f) {
        return [f.nom, f.categorie, f.contact, f.fonction, f.telephone, f.email, f.statut, f.dateContact ? jourFr(f.dateContact, { day: "2-digit", month: "2-digit", year: "numeric" }) : "", f.suite, f.soutien, f.adresse, f.observations];
      }));
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["﻿" + t.map(function (r) { return r.map(cel).join(";"); }).join("\r\n")], { type: "text/csv;charset=utf-8" }));
      a.download = "annuaire-partenaires-women-business-" + aujourdhui() + ".csv";
      document.body.appendChild(a); a.click(); a.remove();
    });
    charger();
  };

  /* =========================================================
     UTILISATRICES ET PROFILS
     ========================================================= */
  VUES.comptes = function () {
    var filtre = "toutes", recherche = "";
    var options = function (u) {
      var liste = moi.superAdmin ? ["adherente", "partenaire", "admin", "super"] : ["adherente", "partenaire"];
      var actuel = profilDe(u);
      if (liste.indexOf(actuel) < 0) liste = [actuel];
      return liste.map(function (r) { return '<option value="' + r + '"' + (r === actuel ? " selected" : "") + ">" + PROFILS[r] + "</option>"; }).join("");
    };
    main.innerHTML = '<div class="g-titre"><h1>Utilisatrices et profils</h1><p>' + (moi.superAdmin ?
        "Vous êtes <b>super administratrice</b> : vous gérez tous les comptes, y compris ceux du bureau." :
        "Vous êtes <b>administratrice</b> : vous gérez les adhérentes et les partenaires. Les comptes du bureau sont gérés par la super administratrice.") + "</p></div>" +
      '<section class="g-carte"><h2>Créer un compte</h2><p class="small-muted">Pour une personne qui n\'a pas encore de compte. Elle se connecte ensuite sur le site avec son e-mail et le mot de passe provisoire, puis le change dans Mon espace › Mon compte.</p>' +
        '<form class="form g-form" id="cpt-form" novalidate><div class="g-ligne">' +
          '<label>Prénom *<input name="prenom" required maxlength="80"></label><label>Nom<input name="nom" maxlength="80"></label>' +
          '<label>E-mail *<input name="email" type="email" required maxlength="160" autocomplete="off"></label></div><div class="g-ligne">' +
          '<label>Téléphone<input name="telephone" maxlength="30"></label><label>Entreprise<input name="entreprise" maxlength="120"></label>' +
          '<label>Profil<select name="role">' + options({ role: "adherente" }) + "</select></label></div>" +
          '<div class="g-ligne g-mdp"><label>Mot de passe provisoire * (8 caractères minimum)<input name="mdp" minlength="8" maxlength="72" autocomplete="new-password"></label><button type="button" class="btn btn-ghost btn-small" id="cpt-generer">Générer</button></div>' +
          '<div class="g-actions"><button class="btn" type="submit" id="cpt-ok">Créer le compte</button></div><p class="form-status" role="status"></p></form></section>' +
      '<div id="cpt-fiche"></div>' +
      '<section class="g-carte"><div class="g-entete"><h2>Tous les comptes</h2><input type="search" id="cpt-recherche" placeholder="Rechercher un nom, un e-mail…" aria-label="Rechercher"></div>' +
        '<div class="g-filtres" id="cpt-filtres">' + [["toutes", "Toutes"], ["adherente", "Adhérentes"], ["partenaire", "Partenaires"], ["admin", "Bureau"]].map(function (x) { return '<button class="chip' + (x[0] === filtre ? " is-active" : "") + '" data-filtre="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" +
        '<div id="cpt-liste"><p class="small-muted">Chargement…</p></div>' +
        '<p class="g-aide">Cliquez sur un nom pour voir toute sa fiche, la modifier, gérer son adhésion ou supprimer le compte. Si l\'identifiant de connexion sert aussi à un autre site du projet (par exemple l\'outil du restaurant), il est gardé pour cet autre site.</p></section>';
    var f = $("#cpt-form"), st = $(".form-status", f);
    $("#cpt-generer").addEventListener("click", function () {
      var a = "abcdefghjkmnpqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789", t = new Uint8Array(10), s = "";
      crypto.getRandomValues(t); t.forEach(function (x) { s += a.charAt(x % a.length); });
      f.mdp.value = s + "!"; f.mdp.type = "text";
    });
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var d = champs(f);
      if (!d.prenom || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) { st.className = "form-status err"; st.textContent = "Indiquez au moins le prénom et une adresse e-mail valide."; return; }
      if (d.mdp.length < 8) { st.className = "form-status err"; st.textContent = "Mot de passe provisoire : 8 caractères minimum."; return; }
      occupe($("#cpt-ok"), true); st.className = "form-status"; st.textContent = "Création en cours…";
      API.creerCompte({ prenom: d.prenom, nom: d.nom, email: d.email.toLowerCase(), telephone: d.telephone, entreprise: d.entreprise,
        role: d.role === "super" ? "admin" : d.role, superAdmin: d.role === "super", mdp: d.mdp }).then(function (r) {
        st.className = "form-status ok";
        st.textContent = r && r.existant ? "Compte ajouté : cette adresse avait déjà un identifiant (sur un autre site du projet), son mot de passe ne change pas." :
          "Compte créé. Communiquez à " + d.prenom + " son e-mail et son mot de passe provisoire.";
        f.reset(); f.mdp.type = "text"; charger(true);
      }, function (er) { st.className = "form-status err"; st.textContent = er.message; }).then(function () { occupe($("#cpt-ok"), false); });
    });
    var comptes = [];
    var dessiner = function () {
      var q = recherche.toLowerCase();
      var l = comptes.filter(function (u) { return (filtre === "toutes" || u.role === filtre) && (!q || (nomDe(u) + " " + u.email + " " + (u.entreprise || "")).toLowerCase().indexOf(q) > -1); });
      $("#cpt-liste").innerHTML = l.length ? '<div class="g-table-defile"><table class="g-table"><thead><tr><th>Personne</th><th>Profil</th><th>Adhésion</th><th>Dernière connexion</th><th><span class="sr-only">Actions</span></th></tr></thead><tbody>' + l.map(function (u) {
        var soi = String(u.id) === String(moi.id), gerable = peutGerer(u) && !soi;
        var adh = u.role === "admin" ? "—" : u.adhesion === "active" ? (u.adhesionFin && u.adhesionFin >= aujourdhui() ? '<span class="badge ok">jusqu\'au ' + esc(jourFr(u.adhesionFin, { day: "numeric", month: "short", year: "numeric" })) + "</span>" : '<span class="badge past">terminée</span>') : u.adhesion === "demande" ? '<span class="badge">à valider</span>' : '<span class="small-muted">non</span>';
        return '<tr data-id="' + esc(u.id) + '"><td><button class="linkish g-nom" data-fiche><b>' + esc(nomDe(u)) + "</b></button>" + (soi ? ' <span class="g-public">vous</span>' : "") + '<br><a href="mailto:' + esc(u.email) + '">' + esc(u.email) + "</a>" + (u.entreprise ? "<br><small>" + esc(u.entreprise) + "</small>" : "") + (u.emailConfirme === false ? '<br><small class="g-attention">e-mail pas encore confirmé</small>' : "") + "</td>" +
          '<td><select data-profil aria-label="Profil de ' + esc(nomDe(u)) + '"' + (gerable ? "" : " disabled") + ">" + options(u) + "</select></td>" +
          "<td>" + adh + "</td><td>" + (u.derniereConnexion ? esc(heureFr(u.derniereConnexion)) : '<span class="small-muted">' + "jamais" + "</span>") + "</td>" +
          '<td class="g-actions-cellule">' + '<button class="btn btn-ghost btn-small" data-fiche>Fiche</button>' + (gerable ? '<button class="btn btn-ghost btn-small" data-mdp>Mot de passe</button><button class="btn btn-ghost btn-small g-danger" data-retirer>Supprimer</button>' : soi ? '<button class="btn btn-ghost btn-small" data-aller="compte">Mon mot de passe</button>' : "") + "</td></tr>";
      }).join("") + "</tbody></table></div>" : vide("Aucun compte ne correspond.");
    };
    var charger = function (forcer) { return donneesAdmin(forcer).then(function (d) { comptes = (d.utilisateurs || []).slice().sort(function (a, b) { return nomDe(a).localeCompare(nomDe(b), "fr"); }); dessiner(); return comptes; }).catch(echec); };
    $("#cpt-filtres").addEventListener("click", function (e) {
      var b = e.target.closest("[data-filtre]"); if (!b) return; filtre = b.dataset.filtre;
      $$("#cpt-filtres .chip").forEach(function (c) { c.classList.toggle("is-active", c === b); }); dessiner();
    });
    $("#cpt-recherche").addEventListener("input", function () { recherche = this.value.trim(); dessiner(); });
    var compteDe = function (el) { var tr = el.closest("tr[data-id]"); return comptes.filter(function (u) { return String(u.id) === tr.dataset.id; })[0]; };
    $("#cpt-liste").addEventListener("change", function (e) {
      var s = e.target.closest("[data-profil]"); if (!s) return;
      var u = compteDe(s), r = s.value;
      var msg = "Passer " + nomDe(u) + " en « " + PROFILS[r] + " » ?" + (r === "partenaire" ? "\nUne fiche partenaire sera créée, à valider dans Mon espace › Partenaires." : "") +
        (u.role === "partenaire" && r !== "partenaire" ? "\nSa fiche partenaire ne sera plus affichée sur le site." : "") + (r === "admin" || r === "super" ? "\nElle aura accès à l'outil de gestion." : "");
      if (!confirm(msg)) { s.value = profilDe(u); return; }
      API.adminRole(idCompte(u.id), { role: r === "super" ? "admin" : r, superAdmin: r === "super" }).then(function () { toast("Profil modifié : " + PROFILS[r]); charger(true); }, function (er) { s.value = profilDe(u); echec(er); });
    });
    $("#cpt-liste").addEventListener("click", function (e) {
      var m = e.target.closest("[data-mdp]"), x = e.target.closest("[data-retirer]"), fi = e.target.closest("[data-fiche]");
      if (fi) {
        var id = compteDe(fi).id;
        var rouvrir = function (garder) { charger(true).then(function (l) { var n = garder && (l || []).filter(function (y) { return String(y.id) === String(id); })[0]; if (n) ouvrirFiche($("#cpt-fiche"), n, rouvrir); }); };
        ouvrirFiche($("#cpt-fiche"), compteDe(fi), rouvrir);
      }
      if (m) {
        var u = compteDe(m), mdp = prompt("Nouveau mot de passe pour " + nomDe(u) + " (8 caractères minimum).\nCommuniquez-le-lui : elle pourra le changer dans Mon espace.");
        if (mdp == null) return;
        if (mdp.length < 8) { toast("8 caractères minimum.", true); return; }
        API.mdpCompte(idCompte(u.id), mdp).then(function () { toast("Mot de passe changé pour " + nomDe(u)); }, echec);
      }
      if (x) {
        var v = compteDe(x);
        if (!confirm("Supprimer définitivement le compte de " + nomDe(v) + " (" + v.email + ") ?\n\nSa fiche, son adhésion et ses avis sont effacés. Ses achats restent dans l'historique de l'association.\nCette action ne peut pas être annulée.")) return;
        API.supprimerCompte(idCompte(v.id)).then(function (r) { toast(r && r.identifiantSupprime ? "Compte supprimé" : "Compte supprimé du site (son identifiant sert encore à un autre site du projet)"); $("#cpt-fiche").innerHTML = ""; charger(true); }, echec);
      }
    });
    charger(true);
  };

  /* =========================================================
     MISE À DISPOSITION (documents et liens pour les espaces)
     ========================================================= */
  var CAT_DOCS = { support: "Support d'atelier", replay: "Replay", kit: "Kit de communication", bilan: "Bilan", convention: "Convention", autre: "Autre" };
  var POUR = { adherentes: "Toutes les adhérentes", partenaires: "Tous les partenaires", partenaire: "Un partenaire" };
  VUES.docs = function () {
    var edition = null, docs = [], parts = [];
    main.innerHTML = '<div class="g-titre"><h1>Mise à disposition</h1><p>Les documents (pièce jointe ou lien Google Drive, YouTube, Dropbox…) que les adhérentes ou les partenaires retrouvent dans leur espace. Pour un message ou une annonce, utilisez plutôt <button class="linkish" data-aller="publications">Publications</button>.</p></div>' +
      '<section class="g-carte"><h2 id="doc-titre">Ajouter un document</h2><form class="form g-form" id="doc-form" novalidate><div class="g-ligne">' +
        '<label>Pour qui ?<select name="destinataires">' + Object.keys(POUR).map(function (k) { return '<option value="' + k + '">' + POUR[k] + "</option>"; }).join("") + "</select></label>" +
        '<label id="doc-part" hidden>Partenaire<select name="partenaire_id"></select></label>' +
        '<label>Type<select name="categorie">' + Object.keys(CAT_DOCS).map(function (k) { return '<option value="' + k + '">' + CAT_DOCS[k] + "</option>"; }).join("") + "</select></label></div>" +
        '<label>Titre *<input name="titre" required maxlength="150"></label>' +
        '<div class="g-ligne"><label>Pièce jointe (PDF, Word, Excel, image… 4 Mo maximum)<input type="file" id="doc-fichier" accept=".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.zip,image/*"></label>' +
        '<label>ou un lien (commence par https://)<input name="lien" type="url" placeholder="https://drive.google.com/…"></label></div>' +
        '<p class="small-muted" id="doc-pj" hidden></p>' +
        '<div class="g-ligne"><label>Description<input name="description" maxlength="600"></label>' +
        '<label>Événement lié<select name="evenement"><option value="">Aucun</option>' + EV.map(function (e) { return '<option value="' + esc(e.id) + '">' + esc(e.titre) + "</option>"; }).join("") + "</select></label></div>" +
        '<div class="g-actions"><button class="btn" type="submit" id="doc-ok">Mettre à disposition</button><button class="btn btn-ghost" type="button" id="doc-annuler" hidden>Annuler la modification</button></div><p class="form-status" role="status"></p></form></section>' +
      '<section class="g-carte"><h2>Documents en ligne</h2><div id="doc-liste"><p class="small-muted">Chargement…</p></div></section>';
    var f = $("#doc-form"), st = $(".form-status", f);
    var majPart = function () { $("#doc-part").hidden = f.destinataires.value !== "partenaire"; };
    f.destinataires.addEventListener("change", majPart);
    var pjActuelle = null, retirerPj = false;
    var majPj = function () {
      var el = $("#doc-pj");
      el.hidden = !pjActuelle;
      el.innerHTML = pjActuelle ? (retirerPj ? "La pièce jointe « " + esc(pjActuelle.nom) + " » sera retirée. <button type=\"button\" class=\"linkish\" data-pj-garder>Annuler</button>" :
        "Pièce jointe actuelle : <b>" + esc(pjActuelle.nom) + "</b> (" + Math.max(1, Math.round(pjActuelle.taille / 1024)) + " Ko). Choisissez un autre fichier pour la remplacer, ou <button type=\"button\" class=\"linkish\" data-pj-retirer>retirez-la</button>.") : "";
    };
    $("#doc-pj").addEventListener("click", function (e) {
      if (e.target.closest("[data-pj-retirer]")) retirerPj = true;
      if (e.target.closest("[data-pj-garder]")) retirerPj = false;
      majPj();
    });
    var lireFichier = function (fichier) {
      return new Promise(function (ok, ko) {
        if (!fichier) return ok(null);
        if (fichier.size > 4 * 1024 * 1024) return ko(new Error("Fichier trop lourd (4 Mo maximum) : partagez plutôt un lien Google Drive."));
        var r = new FileReader();
        r.onerror = function () { ko(new Error("Fichier illisible.")); };
        r.onload = function () { ok({ nom: fichier.name, type: fichier.type || "application/octet-stream", data: String(r.result).split(",")[1] || "" }); };
        r.readAsDataURL(fichier);
      });
    };
    var vider = function () { edition = null; pjActuelle = null; retirerPj = false; majPj(); f.reset(); majPart(); $("#doc-titre").textContent = "Ajouter un document"; $("#doc-ok").textContent = "Mettre à disposition"; $("#doc-annuler").hidden = true; st.textContent = ""; };
    $("#doc-annuler").addEventListener("click", vider);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      var d = champs(f), fichier = $("#doc-fichier").files[0];
      if (!d.titre) { st.className = "form-status err"; st.textContent = "Donnez un titre au document."; return; }
      if (!fichier && !d.lien && !(pjActuelle && !retirerPj)) { st.className = "form-status err"; st.textContent = "Joignez un fichier ou indiquez un lien."; return; }
      occupe($("#doc-ok"), true); st.className = "form-status"; st.textContent = fichier ? "Envoi du fichier…" : "";
      lireFichier(fichier).then(function (pj) {
        if (pj) d.fichier = pj; else if (edition && retirerPj) d.retirerFichier = true;
        return edition ? API.majDocument(edition, d) : API.creerDocument(d);
      }).then(function () { toast(edition ? "Document modifié" : "Document mis à disposition"); vider(); liste(); },
        function (er) { st.className = "form-status err"; st.textContent = er.message; }).then(function () { occupe($("#doc-ok"), false); });
    });
    var liste = function () {
      Promise.all([API.documents(), donneesAdmin()]).then(function (r) {
        docs = r[0]; parts = r[1].partenaires || [];
        f.partenaire_id.innerHTML = parts.map(function (p) { return '<option value="' + p.id + '">' + esc(p.nom || "(sans nom)") + "</option>"; }).join("") || '<option value="">Aucun partenaire</option>';
        $("#doc-liste").innerHTML = docs.length ? '<ul class="g-docs">' + docs.map(function (d) {
          return '<li><div><p class="g-meta"><span class="g-public">' + esc(d.destinataires === "partenaire" ? "Partenaire : " + (d.partenaire_nom || "") : POUR[d.destinataires]) + "</span> " + esc(CAT_DOCS[d.categorie] || d.categorie) + "</p><b>" + esc(d.titre) + "</b>" + (d.description ? "<br><small>" + esc(d.description) + "</small>" : "") + "</div>" +
            '<div class="g-actions">' + (d.fichier ? '<button class="btn btn-ghost btn-small" data-telecharger="' + d.id + '">⤓ ' + esc(d.fichier.nom) + "</button>" : "") +
              (d.lien ? '<a class="btn btn-ghost btn-small" href="' + esc(d.lien) + '" target="_blank" rel="noopener">Ouvrir le lien</a>' : "") + '<button class="btn btn-ghost btn-small" data-modifier="' + d.id + '">Modifier</button><button class="btn btn-ghost btn-small g-danger" data-supprimer="' + d.id + '">Supprimer</button></div></li>';
        }).join("") + "</ul>" : vide("Aucun document pour le moment.");
      }).catch(echec);
    };
    $("#doc-liste").addEventListener("click", function (e) {
      var m = e.target.closest("[data-modifier]"), s = e.target.closest("[data-supprimer]"), t = e.target.closest("[data-telecharger]");
      if (t) API.telechargerDocument(Number(t.dataset.telecharger)).catch(echec);
      if (m) {
        var d = docs.filter(function (x) { return String(x.id) === m.dataset.modifier; })[0]; if (!d) return;
        edition = d.id; ["destinataires", "categorie", "titre", "lien", "description", "evenement"].forEach(function (k) { f[k].value = d[k] || ""; });
        f.partenaire_id.value = d.partenaire_id || ""; majPart();
        $("#doc-fichier").value = ""; pjActuelle = d.fichier || null; retirerPj = false; majPj();
        $("#doc-titre").textContent = "Modifier le document"; $("#doc-ok").textContent = "Enregistrer"; $("#doc-annuler").hidden = false;
        f.scrollIntoView({ behavior: "smooth" });
      }
      if (s) {
        if (!confirm("Retirer ce document des espaces ?")) return;
        API.supprimerDocument(Number(s.dataset.supprimer)).then(function () { toast("Document retiré"); liste(); }, echec);
      }
    });
    liste();
  };

  /* =========================================================
     COURRIERS ET DOCUMENTS TYPES
     ========================================================= */
  var evDate = function (e) { return e ? (e.datePrecise === false ? (e.dateTexte || "date à préciser") : jourFr(e.debut.slice(0, 10))) : ""; };
  var MODELES = {
    libre: { nom: "Courrier libre", icone: "✉", texte: "Une lettre avec l'en-tête de l'association.", champs: [],
      genere: function () { return { objet: "", corps: "Madame, Monsieur,\n\n\n\nNous vous prions d'agréer, Madame, Monsieur, l'expression de nos salutations distinguées." }; } },
    subvention: { nom: "Demande de subvention", icone: "€", texte: "Région, Département, commune, CAF, fondation…",
      champs: [["projet", "Projet ou action financé(e) *", "ex : la 5e Conférence Women Business"], ["montant", "Montant demandé (€) *", "ex : 3 000"], ["date", "Date ou période", "ex : le 26 juin 2027"],
        ["lieu", "Lieu", "ex : à l'Espace régional"], ["public", "Public touché", "ex : 150 entrepreneuses et porteuses de projet"], ["budget", "Budget total du projet (€)", "ex : 12 000"],
        ["description", "Le projet en quelques phrases", "Objectifs, déroulé, intervenantes…", true]],
      genere: function (v, a) {
        return { objet: "Demande de subvention" + (v.projet ? " – " + v.projet : ""),
          corps: "Madame, Monsieur,\n\n" + a.nom + " est une " + (a.forme || "association").toLowerCase() + (C.fondation ? " créée le " + C.fondation : "") + ", basée en Guadeloupe, qui a pour mission d'inspirer et de former les femmes dans leur parcours entrepreneurial. Elle réunit un réseau d'entrepreneuses, de porteuses de projet et de partenaires autour d'ateliers, de conférences et d'un gala annuel.\n\n" +
            "Nous sollicitons votre soutien financier, à hauteur de " + (v.montant || "…") + " €, pour " + (v.projet || "…") + (v.date ? ", " + v.date : "") + (v.lieu ? " " + v.lieu : "") + ".\n\n" +
            (v.description ? v.description + "\n\n" : "") +
            (v.public ? "Ce projet s'adresse à " + v.public + ". " : "") + (v.budget ? "Son budget prévisionnel total s'élève à " + v.budget + " €. " : "") + "Vous trouverez en pièces jointes le budget détaillé, nos statuts et notre dernier rapport d'activité.\n\n" +
            "Nous restons à votre disposition pour vous présenter ce projet plus en détail et vous remercions par avance de l'attention que vous porterez à notre demande.\n\n" +
            "Nous vous prions d'agréer, Madame, Monsieur, l'expression de nos salutations distinguées." };
      } },
    adhesion: { nom: "Attestation d'adhésion", icone: "✓", texte: "Pour une adhérente (banque, Pôle emploi, CCI…).", attestation: true,
      champs: [["membre", "Adhérente", "", "membre"], ["personne", "Nom de l'adhérente *", ""], ["debut", "Adhérente depuis le", "", "date"], ["fin", "Jusqu'au", "", "date"]],
      genere: function (v, a, d) {
        return { titreDoc: "Attestation d'adhésion",
          corps: "Je soussignée, " + d.signataire + ", " + (d.fonction || "").toLowerCase() + " de l'association " + a.nom + ", atteste que " + (v.personne || "…") + " est adhérente de l'association" + (v.debut && v.fin ? " pour la période du " + jourFr(v.debut) + " au " + jourFr(v.fin) : v.fin ? " jusqu'au " + jourFr(v.fin) : "") + ".\n\nCette attestation est délivrée à l'intéressée pour servir et valoir ce que de droit." };
      } },
    participation: { nom: "Attestation de participation", icone: "★", texte: "Après un atelier ou une conférence.", attestation: true,
      champs: [["personne", "Nom de la participante *", ""], ["evenement", "Événement", "", "evenement"], ["duree", "Durée (facultatif)", "ex : 4 heures"]],
      genere: function (v, a, d) {
        var e = EV.filter(function (x) { return x.id === v.evenement; })[0];
        return { titreDoc: "Attestation de participation",
          corps: "Je soussignée, " + d.signataire + ", " + (d.fonction || "").toLowerCase() + " de l'association " + a.nom + ", atteste que " + (v.personne || "…") + " a participé " + (e ? "à « " + e.titre + " », organisé par l'association le " + evDate(e) + (e.lieu ? " (" + e.lieu + ")" : "") : "à un événement organisé par l'association") + (v.duree ? ", d'une durée de " + v.duree : "") + ".\n\nCette attestation est délivrée à l'intéressée pour servir et valoir ce que de droit." };
      } },
    don: { nom: "Attestation de don", icone: "♥", texte: "Pour remercier une donatrice ou un donateur.", attestation: true,
      champs: [["personne", "Donatrice ou donateur *", ""], ["montant", "Montant (€) *", ""], ["date", "Date du don", "", "date"], ["mode", "Moyen de paiement", "ex : virement, HelloAsso, chèque"]],
      genere: function (v, a, d) {
        return { titreDoc: "Attestation de don",
          corps: "Je soussignée, " + d.signataire + ", " + (d.fonction || "").toLowerCase() + " de l'association " + a.nom + ", atteste avoir reçu de " + (v.personne || "…") + " un don de " + (v.montant || "…") + " €" + (v.date ? " le " + jourFr(v.date) : "") + (v.mode ? ", par " + v.mode : "") + ".\n\nNous la remercions chaleureusement pour son soutien à nos actions en faveur de l'entrepreneuriat féminin." +
            (C.recuFiscal ? "" : "\n\nCette attestation n'est pas un reçu fiscal ouvrant droit à une réduction d'impôt.") };
      } },
    partenariat: { nom: "Convention de partenariat", icone: "❖", texte: "Engagements de chacun, durée, signatures.", attestation: true, deuxSignatures: true,
      champs: [["partenaire", "Partenaire (nom de l'entreprise) *", ""], ["adressePartenaire", "Adresse du partenaire", ""], ["representant", "Représenté(e) par", "ex : Mme Carole Exemple, gérante"],
        ["objet", "Objet du partenariat", "ex : le soutien à la 5e Conférence Women Business", true], ["engagements", "Ce que le partenaire apporte", "ex : une dotation de 1 500 €, des lots pour la tombola…", true],
        ["contreparties", "Ce que l'association apporte", "ex : logo sur les supports, stand le jour J, publication Instagram…", true], ["debut", "À partir du", "", "date"], ["duree", "Durée", "ex : un an"]],
      genere: function (v, a, d) {
        return { titreDoc: "Convention de partenariat",
          corps: "Entre les soussignés :\n\nL'association " + a.nom + (a.adresse ? ", " + a.adresse.replace(/\n/g, ", ") : "") + ", représentée par " + d.signataire + ", en sa qualité de " + (d.fonction || "").toLowerCase() + ", ci-après « l'association »,\n\n" +
            "et " + (v.partenaire || "…") + (v.adressePartenaire ? ", " + v.adressePartenaire : "") + (v.representant ? ", représenté(e) par " + v.representant : "") + ", ci-après « le partenaire »,\n\nil a été convenu ce qui suit.\n\n" +
            "## Article 1 – Objet\n" + (v.objet || "La présente convention définit les conditions du partenariat entre l'association et le partenaire.") + "\n\n" +
            "## Article 2 – Engagements du partenaire\n" + (v.engagements || "…") + "\n\n" +
            "## Article 3 – Engagements de l'association\n" + (v.contreparties || "…") + "\n\n" +
            "## Article 4 – Durée\nLa présente convention prend effet " + (v.debut ? "le " + jourFr(v.debut) : "à sa signature") + (v.duree ? " pour une durée de " + v.duree : "") + ".\n\n" +
            "## Article 5 – Résiliation\nChaque partie peut mettre fin à la convention par écrit, avec un préavis d'un mois.\n\nFait en deux exemplaires originaux." };
      } },
    convocation: { nom: "Convocation à l'assemblée générale", icone: "⚑", texte: "Date, lieu et ordre du jour.",
      champs: [["type", "Assemblée", "ordinaire"], ["date", "Date *", "", "date"], ["heure", "Heure", "ex : 18 h 30"], ["lieu", "Lieu", "ex : salle de la mairie de Baie-Mahault"],
        ["ordre", "Ordre du jour (une ligne par point)", "Rapport moral\nRapport financier\nÉlection du conseil d'administration\nQuestions diverses", true]],
      genere: function (v, a) {
        return { objet: "Convocation à l'assemblée générale " + (v.type || "ordinaire"),
          corps: "Chère adhérente,\n\nNous avons le plaisir de vous convier à l'assemblée générale " + (v.type || "ordinaire") + " de l'association " + a.nom + ", qui se tiendra le " + (v.date ? jourFr(v.date) : "…") + (v.heure ? " à " + v.heure : "") + (v.lieu ? ", " + v.lieu : "") + ".\n\nOrdre du jour :\n" +
            String(v.ordre || "Rapport moral\nRapport financier\nQuestions diverses").split(/\n+/).filter(Boolean).map(function (l) { return "- " + l.replace(/^-\s*/, ""); }).join("\n") +
            "\n\nSi vous ne pouvez pas être présente, vous pouvez vous faire représenter par une autre adhérente à jour de sa cotisation, en lui remettant un pouvoir signé.\n\nComptant sur votre présence, nous vous adressons nos salutations les meilleures." };
      } },
    remerciement: { nom: "Lettre de remerciement", icone: "✿", texte: "Pour une intervenante, un partenaire, un lieu…",
      champs: [["motif", "Merci pour… *", "ex : votre intervention inspirante"], ["evenement", "Événement", "", "evenement"], ["message", "Un mot personnel", "", true]],
      genere: function (v, a) {
        var e = EV.filter(function (x) { return x.id === v.evenement; })[0];
        return { objet: "Remerciements",
          corps: "Madame, Monsieur,\n\nAu nom de l'association " + a.nom + " et de toutes ses adhérentes, je tiens à vous remercier chaleureusement pour " + (v.motif || "…") + (e ? " lors de « " + e.titre + " »" : "") + ".\n\n" +
            (v.message ? v.message + "\n\n" : "") + "Votre engagement contribue directement à notre mission : inspirer et former les femmes dans leur parcours entrepreneurial. Nous espérons avoir le plaisir de poursuivre cette belle collaboration.\n\nAvec toute notre gratitude," };
      } }
  };
  /* texte du courrier → HTML : paragraphes, intertitres (## ), listes (- ) */
  var paragraphes = function (t) {
    return String(t || "").split(/\n{2,}/).map(function (bloc) {
      var lignes = bloc.split("\n"), h = "", liste = false;
      lignes.forEach(function (l) {
        if (/^- /.test(l)) { if (!liste) { h += "<ul>"; liste = true; } h += "<li>" + esc(l.slice(2)) + "</li>"; return; }
        if (liste) { h += "</ul>"; liste = false; }
        if (/^## /.test(l)) { h += "<h3>" + esc(l.slice(3)) + "</h3>"; return; }
        h += "<p>" + esc(l) + "</p>";
      });
      if (liste) h += "</ul>";
      return '<div class="l-bloc">' + h.replace(/<\/p><p>/g, "<br>") + "</div>";
    }).join("");
  };
  var lettreHTML = function (d, a) {
    var M = MODELES[d.modele] || MODELES.libre;
    var logo = a.logo || "img/logo.png";
    var tete = d.entete === "aucun" ? "" : '<header class="l-tete' + (d.entete === "texte" ? " sans-logo" : "") + '">' + (d.entete === "texte" ? "" : '<img src="' + esc(logo) + '" alt="">') +
      "<div><b>" + esc(a.nom) + "</b>" + (a.forme ? "<span>" + esc(a.forme) + "</span>" : "") + (a.adresse ? "<span>" + esc(a.adresse).replace(/\n/g, "<br>") + "</span>" : "") +
      "<span>" + [a.telephone, a.email].filter(Boolean).map(esc).join(" · ") + "</span>" + (a.site ? "<span>" + esc(a.site) + "</span>" : "") + "</div></header>";
    var sign = function (nom, fonction, image) {
      return '<div class="l-signature">' + (fonction ? "<span>" + esc(fonction) + "</span>" : "") + (image ? '<img src="' + esc(image) + '" alt="Signature">' : '<div class="l-place"></div>') + "<b>" + esc(nom) + "</b></div>";
    };
    var pied = [a.nom, a.forme, a.siret ? "SIRET " + a.siret : "", a.rna ? "RNA " + a.rna : "", a.piedDePage].filter(Boolean).map(esc).join(" · ");
    return '<article class="lettre">' + tete +
      (d.destinataire && !M.attestation ? '<div class="l-dest">' + esc(d.destinataire).replace(/\n/g, "<br>") + "</div>" : "") +
      '<p class="l-lieu">' + esc(d.lieu ? "Fait à " + d.lieu + ", le " : "Le ") + esc(jourFr(d.date) || "…") + "</p>" +
      (d.titreDoc ? '<h1 class="l-titre">' + esc(d.titreDoc) + "</h1>" : "") +
      (d.objet ? '<p class="l-objet"><b>Objet :</b> ' + esc(d.objet) + "</p>" : "") +
      (d.pj ? '<p class="l-objet"><b>Pièces jointes :</b> ' + esc(d.pj) + "</p>" : "") +
      '<div class="l-corps">' + paragraphes(d.corps) + "</div>" +
      (M.deuxSignatures ? '<div class="l-signatures">' + sign(d.signataire, "Pour l'association, " + (d.fonction || "").toLowerCase(), d.avecSignature ? a.signature : "") + sign((d.champs && d.champs.representant) || (d.champs && d.champs.partenaire) || "", "Pour le partenaire", "") + "</div>" :
        sign(d.signataire, d.fonction, d.avecSignature ? a.signature : "")) +
      (pied ? '<footer class="l-pied">' + pied + "</footer>" : "") + "</article>";
  };
  VUES.courriers = function () {
    var courant = null, a = null, membres = [];
    main.innerHTML = '<div class="g-titre"><h1>Courriers et documents types</h1><p>Choisissez un modèle, complétez, vérifiez l\'aperçu, puis imprimez ou enregistrez en PDF. L\'en-tête et la signature se règlent dans <b>Structure du site</b>' + (moi.superAdmin ? "" : " (super administratrice)") + ".</p></div>" +
      '<div class="g-modeles" id="crr-modeles">' + Object.keys(MODELES).map(function (k) { var M = MODELES[k]; return '<button data-modele="' + k + '"><span aria-hidden="true">' + M.icone + "</span><b>" + esc(M.nom) + "</b><small>" + esc(M.texte) + "</small></button>"; }).join("") + "</div>" +
      '<div id="crr-editeur"></div>' +
      '<section class="g-carte"><h2>Courriers enregistrés</h2><div id="crr-liste"><p class="small-muted">Chargement…</p></div></section>';
    var liste = function () {
      API.courriers().then(function (l) {
        $("#crr-liste").innerHTML = l.length ? '<ul class="g-docs">' + l.map(function (c) {
          return '<li><div><p class="g-meta"><span class="g-public">' + esc((MODELES[c.modele] || MODELES.libre).nom) + "</span> " + esc(jourFr(c.majLe)) + (c.auteur ? " · " + esc(c.auteur) : "") + "</p><b>" + esc(c.titre || "(sans titre)") + "</b></div>" +
            '<div class="g-actions"><button class="btn btn-ghost btn-small" data-ouvrir="' + c.id + '">Ouvrir</button><button class="btn btn-ghost btn-small" data-dupliquer="' + c.id + '">Dupliquer</button><button class="btn btn-ghost btn-small g-danger" data-supprimer="' + c.id + '">Supprimer</button></div></li>';
        }).join("") + "</ul>" : vide("Aucun courrier enregistré.");
        liste.courriers = l;
      }).catch(echec);
    };
    var ouvrir = function (modele, enregistre, copie) {
      var M = MODELES[modele] || MODELES.libre;
      var d = enregistre ? JSON.parse(JSON.stringify(enregistre.donnees || {})) : {};
      d.modele = modele; d.champs = d.champs || {};
      if (!enregistre) {
        d.entete = "logo"; d.lieu = a.ville || ""; d.date = aujourdhui(); d.signataire = a.signataire || ""; d.fonction = a.fonction || ""; d.avecSignature = !!a.signature;
        Object.assign(d, M.genere(d.champs, a, d));
      }
      courant = { id: enregistre && !copie ? enregistre.id : null, modele: modele, titre: enregistre ? (copie ? "Copie de " : "") + (enregistre.titre || "") : "", d: d };
      $$("#crr-modeles button").forEach(function (b) { b.classList.toggle("is-active", b.dataset.modele === modele); });
      var champ = function (c) {
        var v = d.champs[c[0]] || "", type = c[3];
        if (type === true) return '<label class="g-large">' + esc(c[1]) + '<textarea data-champ="' + c[0] + '" rows="3" placeholder="' + esc(c[2]) + '">' + esc(v || (c[0] === "ordre" ? c[2] : "")) + "</textarea></label>";
        if (type === "date") return "<label>" + esc(c[1]) + '<input type="date" data-champ="' + c[0] + '" value="' + esc(v) + '"></label>';
        if (type === "evenement") return "<label>" + esc(c[1]) + '<select data-champ="' + c[0] + '"><option value="">—</option>' + EV.map(function (e) { return '<option value="' + esc(e.id) + '"' + (e.id === v ? " selected" : "") + ">" + esc(e.titre) + " · " + esc(evDate(e)) + "</option>"; }).join("") + "</select></label>";
        if (type === "membre") return "<label>" + esc(c[1]) + ' (pour préremplir)<select data-membre><option value="">Choisir dans la liste…</option>' + membres.map(function (u) { return '<option value="' + esc(u.id) + '">' + esc(nomDe(u)) + "</option>"; }).join("") + "</select></label>";
        return "<label>" + esc(c[1]) + '<input data-champ="' + c[0] + '" value="' + esc(v || (c[0] === "type" ? c[2] : "")) + '" placeholder="' + esc(c[0] === "type" ? "" : c[2]) + '"></label>';
      };
      $("#crr-editeur").innerHTML = '<div class="g-courrier"><section class="g-carte g-courrier-form"><div class="g-entete"><h2>' + esc(M.nom) + '</h2><button class="linkish" id="crr-fermer">Fermer</button></div>' +
        '<form class="form g-form" id="crr-form" novalidate>' +
          '<label>Nom du courrier (pour le retrouver)<input name="titre" maxlength="200" value="' + esc(courant.titre) + '" placeholder="ex : Subvention Région 2027"></label>' +
          (M.champs.length ? '<fieldset class="g-champs"><legend>Les informations du modèle</legend><div class="g-ligne">' + M.champs.map(champ).join("") + '</div><button type="button" class="btn btn-small" id="crr-generer">↻ Mettre à jour le texte avec ces informations</button></fieldset>' : "") +
          (M.attestation ? "" : '<label>Destinataire (nom et adresse)<textarea name="destinataire" rows="4" placeholder="Monsieur le Président du Conseil régional&#10;Avenue Paul Lacavé&#10;97100 Basse-Terre">' + esc(d.destinataire || "") + "</textarea></label>") +
          '<div class="g-ligne"><label>Fait à<input name="lieu" value="' + esc(d.lieu || "") + '"></label><label>Le<input type="date" name="date" value="' + esc(d.date || "") + '"></label>' +
            '<label>En-tête<select name="entete"><option value="logo">Logo et coordonnées</option><option value="texte">Coordonnées sans logo</option><option value="aucun">Sans en-tête (papier à en-tête imprimé)</option></select></label></div>' +
          (M.attestation ? '<label>Titre du document<input name="titreDoc" value="' + esc(d.titreDoc || "") + '"></label>' : '<label>Objet<input name="objet" value="' + esc(d.objet || "") + '"></label>') +
          (M.attestation ? "" : '<label>Pièces jointes (facultatif)<input name="pj" value="' + esc(d.pj || "") + '" placeholder="ex : budget prévisionnel, statuts, rapport d\'activité"></label>') +
          '<label>Texte<textarea name="corps" rows="14">' + esc(d.corps || "") + "</textarea></label>" +
          '<div class="g-ligne"><label>Signataire<input name="signataire" value="' + esc(d.signataire || "") + '"></label><label>Fonction<input name="fonction" value="' + esc(d.fonction || "") + '"></label></div>' +
          '<label class="g-coche"><input type="checkbox" name="avecSignature"' + (d.avecSignature ? " checked" : "") + (a.signature ? "" : " disabled") + "><span>Ajouter la signature scannée" + (a.signature ? "" : " (aucune signature enregistrée dans Structure du site)") + "</span></label>" +
          '<div class="g-actions"><button class="btn" type="button" id="crr-imprimer">⎙ Imprimer ou enregistrer en PDF</button><button class="btn btn-ghost" type="submit" id="crr-ok">Enregistrer dans les courriers</button></div><p class="form-status" role="status"></p></form></section>' +
        '<section class="g-apercu"><p class="g-aide">Aperçu</p><div class="g-feuille" id="crr-apercu"></div></section></div>';
      var f = $("#crr-form");
      f.entete.value = d.entete || "logo";
      var lire = function () {
        var v = champs(f);
        ["destinataire", "lieu", "date", "entete", "titreDoc", "objet", "pj", "corps", "signataire", "fonction"].forEach(function (k) { if (k in v) d[k] = v[k]; });
        d.avecSignature = !!v.avecSignature && !!a.signature;
        $$("[data-champ]", f).forEach(function (i) { d.champs[i.dataset.champ] = i.value.trim(); });
        courant.titre = v.titre;
        return d;
      };
      var apercu = function () { $("#crr-apercu").innerHTML = lettreHTML(lire(), a); };
      f.addEventListener("input", apercu); f.addEventListener("change", apercu);
      var gen = $("#crr-generer");
      if (gen) gen.addEventListener("click", function () {
        lire();
        if (d.corps && !confirm("Remplacer le texte actuel par celui du modèle, complété avec ces informations ?")) return;
        var g = M.genere(d.champs, a, d);
        ["objet", "titreDoc", "corps"].forEach(function (k) { if (g[k] != null && f[k]) f[k].value = g[k]; });
        apercu();
      });
      var choixMembre = $("[data-membre]", f);
      if (choixMembre) choixMembre.addEventListener("change", function () {
        var u = membres.filter(function (x) { return String(x.id) === this.value; }, this)[0]; if (!u) return;
        $("[data-champ=personne]", f).value = nomDe(u);
        $("[data-champ=debut]", f).value = u.adhesionDebut || ""; $("[data-champ=fin]", f).value = u.adhesionFin || "";
        if (!f.titre.value) f.titre.value = "Attestation d'adhésion – " + nomDe(u);
        apercu();
      });
      $("#crr-fermer").addEventListener("click", function () { $("#crr-editeur").innerHTML = ""; courant = null; $$("#crr-modeles button").forEach(function (b) { b.classList.remove("is-active"); }); });
      $("#crr-imprimer").addEventListener("click", function () {
        var zone = $("#g-impression"); zone.innerHTML = lettreHTML(lire(), a);
        var t = document.title; document.title = courant.titre || M.nom; // nom proposé pour le PDF
        var images = $$("img", zone).filter(function (i) { return !i.complete; });
        Promise.all(images.map(function (i) { return new Promise(function (ok) { i.onload = i.onerror = ok; }); })).then(function () {
          window.print(); setTimeout(function () { document.title = t; }, 500);
        });
      });
      f.addEventListener("submit", function (e) {
        e.preventDefault(); lire();
        var st = $(".form-status", f);
        occupe($("#crr-ok"), true);
        API.enregistrerCourrier({ id: courant.id, modele: courant.modele, titre: courant.titre || (d.objet || d.titreDoc || M.nom), donnees: d }).then(function (r) {
          courant.id = r.id; st.className = "form-status ok"; st.textContent = "Enregistré."; liste();
        }, function (er) { st.className = "form-status err"; st.textContent = er.message; }).then(function () { occupe($("#crr-ok"), false); });
      });
      apercu();
      $("#crr-editeur").scrollIntoView({ behavior: "smooth", block: "start" });
    };
    $("#crr-modeles").addEventListener("click", function (e) { var b = e.target.closest("[data-modele]"); if (b && a) ouvrir(b.dataset.modele); });
    $("#crr-liste").addEventListener("click", function (e) {
      var o = e.target.closest("[data-ouvrir]"), c = e.target.closest("[data-dupliquer]"), s = e.target.closest("[data-supprimer]");
      var trouve = function (b, k) { return (liste.courriers || []).filter(function (x) { return String(x.id) === b.dataset[k]; })[0]; };
      if (o) { var x = trouve(o, "ouvrir"); if (x) ouvrir(x.modele, x); }
      if (c) { var y = trouve(c, "dupliquer"); if (y) ouvrir(y.modele, y, true); }
      if (s) {
        if (!confirm("Supprimer ce courrier enregistré ?")) return;
        API.supprimerCourrier(Number(s.dataset.supprimer)).then(function () { toast("Courrier supprimé"); liste(); if (courant && String(courant.id) === s.dataset.supprimer) courant.id = null; }, echec);
      }
    });
    Promise.all([parametres(true), donneesAdmin()]).then(function (r) {
      a = association(r[0]);
      membres = (r[1].utilisateurs || []).filter(function (u) { return u.role === "adherente" && u.adhesion === "active"; }).sort(function (x, y) { return nomDe(x).localeCompare(nomDe(y), "fr"); });
    }).catch(echec);
    liste();
  };

  /* =========================================================
     STRUCTURE DU SITE (super administratrice)
     ========================================================= */
  /* =========================================================
     HISTORIQUE DES CONNEXIONS ET DES ACTIONS (super administratrice)
     ========================================================= */
  VUES.historique = function () {
    if (!moi.superAdmin) { main.innerHTML = vide("Réservé à la super administratrice."); return; }
    var f = { type: "", qui: "", du: "", au: "", recherche: "", limite: 500 }, lignes = [], minuterie = null;
    var ROLE = { super: "super admin", admin: "bureau", partenaire: "partenaire", adherente: "adhérente" };
    main.innerHTML = '<div class="g-titre"><h1>Historique</h1><p>Qui s\'est connecté, quand, et qui a fait quoi : comptes créés ou supprimés, adhésions validées, publications, documents, agenda, structure du site, formulaires reçus, paiements… Tout est noté automatiquement par la base. L\'historique garde 13 mois.</p></div>' +
      '<section class="g-carte"><div class="g-entete"><h2 id="hi-total">Historique</h2><div class="g-actions"><input type="search" id="hi-recherche" placeholder="Rechercher un nom, une action…" aria-label="Rechercher"><button class="btn btn-ghost btn-small" id="hi-export">⤓ Exporter (Excel)</button></div></div>' +
        '<div class="g-filtres" id="hi-type">' + [["", "Tout"], ["connexion", "Connexions"], ["action", "Actions"]].map(function (x) { return '<button class="chip' + (x[0] === f.type ? " is-active" : "") + '" data-type="' + x[0] + '">' + x[1] + "</button>"; }).join("") + "</div>" +
        '<div class="form g-form"><div class="g-ligne"><label>Personne<select id="hi-qui"><option value="">Tout le monde</option></select></label>' +
        '<label>Du<input type="date" id="hi-du"></label><label>Au<input type="date" id="hi-au"></label></div></div>' +
        '<div id="hi-liste"><p class="small-muted">Chargement…</p></div></section>';
    var dessiner = function () {
      $("#hi-total").textContent = lignes.length + " ligne" + (lignes.length > 1 ? "s" : "") + (lignes.length >= f.limite ? " (les plus récentes)" : "");
      $("#hi-liste").innerHTML = lignes.length ? '<div class="g-table-defile"><table class="g-table"><thead><tr><th>Date et heure</th><th>Qui</th><th>Action</th><th>Concerne</th><th>Détail</th></tr></thead><tbody>' + lignes.map(function (l) {
        return "<tr><td>" + esc(heureFr(l.quand)) + "</td><td><b>" + esc(l.qui) + "</b>" + (ROLE[l.role] ? "<br><small>" + ROLE[l.role] + "</small>" : "") + "</td>" +
          '<td><span class="badge' + (l.type === "connexion" ? " past" : "") + '">' + (l.type === "connexion" ? "connexion" : "action") + "</span> " + esc(l.action) + "</td>" +
          "<td>" + esc(l.cible || "—") + "</td><td><small>" + esc(l.detail || "") + "</small></td></tr>";
      }).join("") + "</tbody></table></div>" : vide("Rien dans l'historique pour ces critères. Les connexions et les actions sont notées depuis la mise à jour de la base (supabase.sql relancé).");
    };
    var charger = function () {
      API.adminJournal(f).then(function (r) {
        lignes = r.lignes || [];
        var sel = $("#hi-qui"), garde = sel.value;
        sel.innerHTML = '<option value="">Tout le monde</option>' + (r.personnes || []).map(function (p) { return '<option value="' + esc(p.id) + '"' + (p.id === garde ? " selected" : "") + ">" + esc(p.nom) + "</option>"; }).join("");
        dessiner();
      }, function (er) {
        $("#hi-liste").innerHTML = vide(/admin_journal|function|fonction/i.test(er.message || "") ? "L'historique n'est pas encore installé : relancez <b>supabase.sql</b> dans Supabase (SQL Editor › Run)." : esc(er.message));
      });
    };
    $("#hi-type").addEventListener("click", function (e) {
      var b = e.target.closest("[data-type]"); if (!b) return; f.type = b.dataset.type;
      $$("#hi-type .chip").forEach(function (c) { c.classList.toggle("is-active", c === b); }); charger();
    });
    $("#hi-qui").addEventListener("change", function () { f.qui = this.value; charger(); });
    $("#hi-du").addEventListener("change", function () { f.du = this.value; charger(); });
    $("#hi-au").addEventListener("change", function () { f.au = this.value; charger(); });
    $("#hi-recherche").addEventListener("input", function () { f.recherche = this.value.trim(); clearTimeout(minuterie); minuterie = setTimeout(charger, 350); });
    $("#hi-export").addEventListener("click", function () {
      var cel = function (v) { v = String(v == null ? "" : v); return /[";\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
      var t = [["Date et heure", "Qui", "Profil", "Type", "Action", "Concerne", "Détail"]].concat(lignes.map(function (l) { return [heureFr(l.quand), l.qui, ROLE[l.role] || "", l.type, l.action, l.cible, l.detail]; }));
      var a = document.createElement("a");
      a.href = URL.createObjectURL(new Blob(["﻿" + t.map(function (r) { return r.map(cel).join(";"); }).join("\r\n")], { type: "text/csv;charset=utf-8" }));
      a.download = "historique-women-business-" + aujourdhui() + ".csv";
      document.body.appendChild(a); a.click(); a.remove();
    });
    charger();
  };

  VUES.structure = function () {
    if (!moi.superAdmin) { main.innerHTML = vide("Réservé à la super administratrice."); return; }
    parametres(true).then(function (p) {
      var a = association(p);
      var conseil = JSON.parse(JSON.stringify(p.conseil && p.conseil.length ? p.conseil : C.conseil || []));
      var commissions = JSON.parse(JSON.stringify(p.commissions || C.commissions || []));
      var fichier = function (id, texte) { return '<label class="btn btn-ghost btn-small g-fichier">' + texte + '<input type="file" accept="image/*" id="' + id + '"></label>'; };
      main.innerHTML = '<div class="g-titre"><h1>Structure du site</h1><p>Réservé à la super administratrice. Ces réglages s\'appliquent aux courriers et à la page L\'association.</p></div>' +
        '<section class="g-carte"><h2>En-tête et signature des courriers</h2><form class="form g-form" id="st-asso" novalidate><div class="g-ligne">' +
          '<label>Nom<input name="nom" value="' + esc(a.nom) + '"></label><label>Forme<input name="forme" value="' + esc(a.forme) + '"></label><label>Ville (« Fait à »)<input name="ville" value="' + esc(a.ville) + '"></label></div>' +
          '<label>Adresse du siège<textarea name="adresse" rows="2">' + esc(a.adresse) + '</textarea></label><div class="g-ligne">' +
          '<label>Téléphone<input name="telephone" value="' + esc(a.telephone) + '"></label><label>E-mail<input name="email" value="' + esc(a.email) + '"></label><label>Site<input name="site" value="' + esc(a.site) + '"></label></div><div class="g-ligne">' +
          '<label>N° SIRET<input name="siret" value="' + esc(a.siret) + '" inputmode="numeric"></label><label>N° RNA (W971…)<input name="rna" value="' + esc(a.rna) + '"></label><label>Mention en bas de page<input name="piedDePage" value="' + esc(a.piedDePage) + '"></label></div><div class="g-ligne">' +
          '<label>Signataire par défaut<input name="signataire" value="' + esc(a.signataire) + '"></label><label>Fonction<input name="fonction" value="' + esc(a.fonction) + '"></label></div>' +
          '<div class="g-images"><div><p class="g-aide">Logo de l\'en-tête</p><div class="g-vignette" id="st-logo"></div>' + fichier("st-logo-f", "Changer le logo") + ' <button type="button" class="linkish" id="st-logo-x">Logo du site</button></div>' +
          '<div><p class="g-aide">Signature scannée (sur fond blanc, idéalement en PNG)</p><div class="g-vignette" id="st-sign"></div>' + fichier("st-sign-f", "Ajouter la signature") + ' <button type="button" class="linkish" id="st-sign-x">Retirer</button></div></div>' +
          '<p class="g-aide">La signature n\'est jamais affichée sur le site public : seules les personnes du bureau la voient, dans les courriers.</p>' +
          '<div class="g-actions"><button class="btn" type="submit">Enregistrer l\'en-tête</button></div><p class="form-status" role="status"></p></form></section>' +
        '<section class="g-carte"><div class="g-entete"><h2>Conseil d\'administration</h2><button class="btn btn-ghost btn-small" id="st-c-ajout">+ Ajouter une personne</button></div><p class="small-muted">Affiché sur la page L\'association, dans cet ordre.</p><div id="st-conseil"></div>' +
          '<div class="g-actions"><button class="btn" id="st-c-ok">Enregistrer le conseil</button></div></section>' +
        '<section class="g-carte"><div class="g-entete"><h2>Bureau et commissions</h2><button class="btn btn-ghost btn-small" id="st-m-ajout">+ Ajouter une commission</button></div><p class="small-muted">La rubrique apparaît sur la page L\'association dès qu\'une commission est enregistrée.</p><div id="st-commissions"></div>' +
          '<div class="g-actions"><button class="btn" id="st-m-ok">Enregistrer les commissions</button></div></section>' +
        '<section class="g-carte"><h2>Les comptes du bureau</h2><p>Nommer ou retirer une administratrice ou une super administratrice se fait dans <button class="linkish" data-aller="comptes">Utilisatrices et profils</button> : seule une super administratrice peut le faire.</p></section>';
      var vignettes = function () {
        $("#st-logo").innerHTML = '<img src="' + esc(a.logo || "img/logo.png") + '" alt="Logo">';
        $("#st-sign").innerHTML = a.signature ? '<img src="' + esc(a.signature) + '" alt="Signature">' : '<span class="small-muted">Aucune</span>';
      };
      vignettes();
      $("#st-logo-f").addEventListener("change", function () { var fi = this.files[0]; this.value = ""; reduire(fi, 500, "image/png").then(function (u) { a.logo = u; vignettes(); }, echec); });
      $("#st-sign-f").addEventListener("change", function () { var fi = this.files[0]; this.value = ""; reduire(fi, 700, "image/png").then(function (u) { a.signature = u; vignettes(); }, echec); });
      $("#st-logo-x").addEventListener("click", function () { a.logo = ""; vignettes(); });
      $("#st-sign-x").addEventListener("click", function () { a.signature = ""; vignettes(); });
      $("#st-asso").addEventListener("submit", function (e) {
        e.preventDefault(); var st = $(".form-status", this);
        Object.assign(a, champs(this));
        API.majParametre("association", a).then(function () { cache.params = null; st.className = "form-status ok"; st.textContent = "En-tête enregistré."; }, function (er) { st.className = "form-status err"; st.textContent = er.message; });
      });
      /* conseil d'administration */
      var dessinerConseil = function () {
        $("#st-conseil").innerHTML = conseil.length ? conseil.map(function (m, i) {
          var ini = String(m.nom || "?").split(" ").map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase();
          return '<div class="g-personne" data-i="' + i + '"><div class="g-avatar">' + (m.photo ? '<img src="' + esc(m.photo) + '" alt="">' : "<span>" + esc(ini) + "</span>") + "</div>" +
            '<div class="form g-form"><div class="g-ligne"><label>Nom<input data-k="nom" value="' + esc(m.nom || "") + '"></label><label>Fonction<input data-k="role" value="' + esc(m.role || "") + '"></label></div>' +
            '<label>Mantra<input data-k="mantra" value="' + esc(m.mantra || "") + '" placeholder="Sa phrase, affichée entre guillemets"></label>' +
            '<label>Présentation<textarea data-k="bio" rows="2">' + esc(m.bio || "") + "</textarea></label>" +
            '<div class="g-actions">' + fichier("", "Photo") + (m.photo ? '<button type="button" class="linkish" data-sans-photo>Retirer la photo</button>' : "") +
            '<button type="button" class="btn btn-ghost btn-small" data-monter' + (i ? "" : " disabled") + ' aria-label="Monter">↑</button><button type="button" class="btn btn-ghost btn-small" data-descendre' + (i < conseil.length - 1 ? "" : " disabled") + ' aria-label="Descendre">↓</button>' +
            '<button type="button" class="btn btn-ghost btn-small g-danger" data-enlever>Enlever</button></div></div></div>';
        }).join("") : vide("Personne pour l'instant.");
      };
      dessinerConseil();
      var zc = $("#st-conseil");
      zc.addEventListener("input", function (e) { var k = e.target.dataset.k; if (!k) return; conseil[+e.target.closest("[data-i]").dataset.i][k] = e.target.value; });
      zc.addEventListener("change", function (e) {
        if (e.target.type !== "file") return;
        var i = +e.target.closest("[data-i]").dataset.i, fi = e.target.files[0];
        reduire(fi, 500, "image/jpeg", 0.85).then(function (u) { conseil[i].photo = u; dessinerConseil(); }, echec);
      });
      zc.addEventListener("click", function (e) {
        var p = e.target.closest("[data-i]"); if (!p) return; var i = +p.dataset.i;
        if (e.target.closest("[data-sans-photo]")) { conseil[i].photo = ""; dessinerConseil(); }
        if (e.target.closest("[data-monter]") && i) { conseil.splice(i - 1, 0, conseil.splice(i, 1)[0]); dessinerConseil(); }
        if (e.target.closest("[data-descendre]") && i < conseil.length - 1) { conseil.splice(i + 1, 0, conseil.splice(i, 1)[0]); dessinerConseil(); }
        if (e.target.closest("[data-enlever]") && confirm("Enlever " + (conseil[i].nom || "cette personne") + " du conseil ?")) { conseil.splice(i, 1); dessinerConseil(); }
      });
      $("#st-c-ajout").addEventListener("click", function () { conseil.push({ nom: "", role: "", photo: "", mantra: "", bio: "" }); dessinerConseil(); var l = $$("#st-conseil [data-k=nom]"); if (l.length) l[l.length - 1].focus(); });
      $("#st-c-ok").addEventListener("click", function () {
        var l = conseil.filter(function (m) { return String(m.nom || "").trim(); });
        API.majParametre("conseil", l).then(function () { conseil = l; dessinerConseil(); toast("Conseil d'administration enregistré : la page L'association est à jour."); }, echec);
      });
      /* commissions */
      var dessinerCommissions = function () {
        $("#st-commissions").innerHTML = commissions.length ? commissions.map(function (c, i) {
          return '<div class="g-personne g-commission form g-form" data-i="' + i + '"><div class="g-ligne"><label>Commission<input data-k="nom" value="' + esc(c.nom || "") + '" placeholder="ex : Événementiel"></label><label>Responsable<input data-k="responsable" value="' + esc(c.responsable || "") + '"></label></div>' +
            '<label>Mission<input data-k="mission" value="' + esc(c.mission || "") + '"></label>' +
            '<label>Membres (séparés par des virgules)<input data-k="membres" value="' + esc((c.membres || []).join(", ")) + '"></label>' +
            '<div class="g-actions"><button type="button" class="btn btn-ghost btn-small g-danger" data-enlever>Enlever</button></div></div>';
        }).join("") : vide("Aucune commission : la rubrique reste cachée sur le site.");
      };
      dessinerCommissions();
      var zm = $("#st-commissions");
      zm.addEventListener("input", function (e) {
        var k = e.target.dataset.k; if (!k) return; var c = commissions[+e.target.closest("[data-i]").dataset.i];
        c[k] = k === "membres" ? e.target.value.split(",").map(function (s) { return s.trim(); }).filter(Boolean) : e.target.value;
      });
      zm.addEventListener("click", function (e) { var p = e.target.closest("[data-i]"); if (p && e.target.closest("[data-enlever]")) { commissions.splice(+p.dataset.i, 1); dessinerCommissions(); } });
      $("#st-m-ajout").addEventListener("click", function () { commissions.push({ nom: "", mission: "", responsable: "", membres: [] }); dessinerCommissions(); });
      $("#st-m-ok").addEventListener("click", function () {
        var l = commissions.filter(function (c) { return String(c.nom || "").trim(); });
        API.majParametre("commissions", l).then(function () { commissions = l; dessinerCommissions(); toast("Commissions enregistrées."); }, echec);
      });
    }).catch(echec);
  };

  /* =========================================================
     MON COMPTE
     ========================================================= */
  /* ---- Installer l'outil sur le téléphone (application d'écran d'accueil) ---- */
  var invite = null;
  window.addEventListener("beforeinstallprompt", function (e) { e.preventDefault(); invite = e; $$(".g-installer-btn").forEach(function (b) { b.hidden = false; }); });
  window.addEventListener("appinstalled", function () { invite = null; toast("Application installée sur l'écran d'accueil"); $$(".g-installer").forEach(function (x) { x.remove(); }); });
  var installee = function () { return (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true; };
  var carteInstaller = function () {
    if (installee()) return "";
    var ios = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
    return '<section class="g-carte g-installer"><img src="img/icone-192.png" alt=""><div><h2>L\'outil sur votre téléphone</h2>' +
      (ios ? "<p>Sur iPhone ou iPad, dans Safari : touchez <b>Partager</b> (le carré avec une flèche) puis <b>Sur l'écran d'accueil</b>. L'outil s'ouvre ensuite comme une application.</p>"
           : "<p>Ajoutez l'outil sur l'écran d'accueil de votre téléphone : il s'ouvre comme une application, sans passer par le navigateur.</p>" +
             '<p class="small-muted g-installer-aide">Si le bouton n\'apparaît pas : menu du navigateur (⋮) › <b>Installer l\'application</b> ou <b>Ajouter à l\'écran d\'accueil</b>.</p>') +
      '</div><button class="btn g-installer-btn" type="button"' + (invite ? "" : " hidden") + ">Installer l'application</button></section>";
  };
  document.addEventListener("click", function (e) {
    if (!e.target.closest(".g-installer-btn") || !invite) return;
    invite.prompt(); invite.userChoice.then(function () { invite = null; $$(".g-installer-btn").forEach(function (b) { b.hidden = true; }); });
  });

  VUES.compte = function () {
    main.innerHTML = '<div class="g-titre"><h1>Mon compte</h1></div><section class="g-carte"><p><b>' + esc(nomDe(moi)) + "</b> · " + esc(moi.email) + "<br>Profil : " + PROFILS[profilDe(moi)] + "</p>" +
      '<form class="form g-form" id="mdp-form" novalidate><h2>Changer mon mot de passe</h2><div class="g-ligne"><label>Nouveau mot de passe<input type="password" name="a" minlength="8" autocomplete="new-password"></label><label>Le retaper<input type="password" name="b" autocomplete="new-password"></label></div>' +
      '<div class="g-actions"><button class="btn" type="submit">Changer mon mot de passe</button></div><p class="form-status" role="status"></p></form>' +
      '<p class="g-aide">Votre fiche (téléphone, e-mail…) se modifie dans <a href="espace.html#infos">Mon espace</a>.</p></section>' + carteInstaller();
    $("#mdp-form").addEventListener("submit", function (e) {
      e.preventDefault(); var d = champs(this), st = $(".form-status", this);
      if (d.a.length < 8) { st.className = "form-status err"; st.textContent = "8 caractères minimum."; return; }
      if (d.a !== d.b) { st.className = "form-status err"; st.textContent = "Les deux mots de passe sont différents."; return; }
      API.changerMdp(d.a).then(function () { st.className = "form-status ok"; st.textContent = "Mot de passe changé."; e.target.reset(); }, function (er) { st.className = "form-status err"; st.textContent = er.message; });
    });
  };

  /* =========================================================
     CONNEXION ET DÉMARRAGE
     ========================================================= */
  var enTete = function () {
    $("#g-moi").innerHTML = moi ? '<span class="g-qui"><b>' + esc(moi.prenom || moi.email) + "</b><small>" + PROFILS[profilDe(moi)] + "</small></span>" +
      '<button class="btn btn-ghost btn-small" data-deconnexion>Se déconnecter</button>' : "";
    $("#g-menu").hidden = !moi;
  };
  $("#g-moi").addEventListener("click", function (e) {
    if (e.target.closest("[data-deconnexion]")) API.deconnexion().then(function () { moi = null; demarrer(); });
  });
  var connexion = function (message) {
    nav.innerHTML = ""; document.body.classList.add("g-dehors");
    main.innerHTML = '<section class="g-carte g-connexion"><h1>Outil de gestion</h1><p>' + (message || "Réservé au bureau de Women Business. Connectez-vous avec votre compte du site.") + "</p>" +
      '<form class="form" id="g-login" novalidate><label>E-mail<input type="email" name="email" autocomplete="username" required></label><label>Mot de passe<input type="password" name="mdp" autocomplete="current-password"></label>' +
      '<button class="btn" type="submit">Se connecter</button><p class="form-status" role="status"></p></form>' +
      '<p class="small-muted"><a href="espace.html">Mot de passe oublié ?</a> · <a href="index.html">Retour au site</a></p></section>';
    var f = $("#g-login");
    var entrer = function (email, mdp) {
      var st = $(".form-status", f); st.className = "form-status"; st.textContent = "Connexion…";
      API.connexion(email, mdp).then(function (u) { API.definirUtilisateur(u); moi = u; demarrer(); }, function (er) { st.className = "form-status err"; st.textContent = er.message; });
    };
    f.addEventListener("submit", function (e) { e.preventDefault(); entrer(f.email.value, f.mdp.value); });
  };
  var demarrer = function () {
    enTete();
    if (!moi) return connexion();
    if (moi.role !== "admin") {
      return API.deconnexion().then(function () { moi = null; enTete(); connexion("Ce compte n'a pas accès à l'outil de gestion : il est réservé au bureau. <a href=\"espace.html\">Aller à Mon espace</a>"); });
    }
    document.body.classList.remove("g-dehors");
    cache = {};
    aller((location.hash || "").slice(1) || "accueil");
  };
  window.addEventListener("hashchange", function () { var h = (location.hash || "").slice(1); if (moi && moi.role === "admin" && h && h !== rubrique) aller(h); });
  Promise.all([API.charge, API.agendaPret]).then(function (r) { moi = r[0]; if (moi && moi.role === "admin" && API.journal) API.journal("gestion"); demarrer(); });
})();
