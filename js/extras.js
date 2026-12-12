/* =========================================================
   ACCESSIBILITÉ · MON COMPTE · CHATBOT WOMEN'IA
   ========================================================= */
(function () {
  "use strict";
  var C = window.WB_CONFIG, EVENTS = window.WB_EVENTS || [], NEWS = window.WB_NEWS || [], WB = window.WB;
  if (!WB) return;
  var esc = WB.esc;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("wb_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("wb_" + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem("wb_" + k); } catch (e) {} }
  };
  var toast = function (msg) {
    var t = document.createElement("div");
    t.className = "toast"; t.setAttribute("role", "status"); t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(function () { t.remove(); }, 3400);
  };

  /* =========================================================
     1. ACCESSIBILITÉ
     ========================================================= */
  var A11Y_DEFAULT = { taille: 0, contraste: false, sombre: false, lisible: false, animations: false, liens: false, interligne: false };
  var a11y = Object.assign({}, A11Y_DEFAULT, store.get("a11y", {}));
  var applyA11y = function () {
    var h = document.documentElement, b = document.body;
    h.classList.remove("t1", "t2", "t3");
    if (a11y.taille > 0) h.classList.add("t" + a11y.taille);
    b.classList.toggle("contraste", a11y.contraste);
    b.classList.toggle("sombre", a11y.sombre);
    b.classList.toggle("lisible", a11y.lisible);
    b.classList.toggle("sans-anim", a11y.animations);
    b.classList.toggle("liens", a11y.liens);
    b.classList.toggle("interligne", a11y.interligne);
    if (a11y.lisible && !$("#font-lisible")) {
      var l = document.createElement("link");
      l.id = "font-lisible"; l.rel = "stylesheet";
      l.href = "https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:wght@400;700&display=swap";
      document.head.appendChild(l);
    }
    var on = Object.keys(A11Y_DEFAULT).some(function (k) { return a11y[k] !== A11Y_DEFAULT[k]; });
    var btn = $("#a11y-btn"); if (btn) btn.classList.toggle("is-on", on);
    store.set("a11y", a11y);
  };
  var TOGGLES = [
    ["contraste", "Contraste renforcé", "Textes plus foncés et contours visibles"],
    ["sombre", "Mode sombre", "Fond foncé, plus doux pour les yeux le soir"],
    ["lisible", "Police très lisible", "Police adaptée à la dyslexie et à la malvoyance"],
    ["interligne", "Texte espacé", "Plus d'espace entre les lignes et les lettres"],
    ["liens", "Souligner les liens", "Repérer facilement tout ce qui est cliquable"],
    ["animations", "Arrêter les animations", "Aucun mouvement ni effet sur la page"]
  ];
  document.body.insertAdjacentHTML("beforeend",
    '<div class="a11y-panel" id="a11y-panel" role="dialog" aria-label="Réglages d\'accessibilité" hidden>' +
      '<div class="a11y-head"><h2>Accessibilité</h2><button class="a11y-x" aria-label="Fermer">×</button></div>' +
      '<p class="a11y-sub">Adaptez le site à vos besoins. Vos choix sont gardés pour votre prochaine visite.</p>' +
      '<div class="a11y-size" role="group" aria-label="Taille du texte"><span>Taille du texte</span>' +
        '<div><button data-size="-1" aria-label="Réduire le texte">A−</button><output id="a11y-size-val">100 %</output><button data-size="1" aria-label="Agrandir le texte">A+</button></div></div>' +
      TOGGLES.map(function (t) {
        return '<div class="a11y-row"><div><b>' + t[1] + "</b><small>" + t[2] + '</small></div><button class="switch" role="switch" aria-checked="false" data-a11y="' + t[0] + '" aria-label="' + t[1] + '"></button></div>';
      }).join("") +
      '<button class="btn btn-ghost btn-small a11y-reset">Tout réinitialiser</button>' +
    "</div>");
  var panel = $("#a11y-panel"), a11yBtn = $("#a11y-btn");
  var syncPanel = function () {
    $$("[data-a11y]", panel).forEach(function (s) { s.setAttribute("aria-checked", a11y[s.dataset.a11y] ? "true" : "false"); });
    $("#a11y-size-val").textContent = [100, 112, 125, 137][a11y.taille] + " %";
  };
  var openPanel = function (open) {
    panel.hidden = !open;
    a11yBtn.setAttribute("aria-expanded", open ? "true" : "false");
    if (open) { syncPanel(); $("button", panel).focus(); }
  };
  a11yBtn.addEventListener("click", function (e) { e.stopPropagation(); openPanel(panel.hidden); });
  panel.addEventListener("click", function (e) {
    e.stopPropagation();
    var t = e.target.closest("button"); if (!t) return;
    if (t.classList.contains("a11y-x")) { openPanel(false); a11yBtn.focus(); return; }
    if (t.dataset.size) a11y.taille = Math.max(0, Math.min(3, a11y.taille + Number(t.dataset.size)));
    if (t.dataset.a11y) a11y[t.dataset.a11y] = !a11y[t.dataset.a11y];
    if (t.classList.contains("a11y-reset")) a11y = Object.assign({}, A11Y_DEFAULT);
    applyA11y(); syncPanel();
  });
  document.addEventListener("click", function () { if (!panel.hidden) openPanel(false); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !panel.hidden) { openPanel(false); a11yBtn.focus(); } });
  applyA11y();

  /* Lien d'évitement pour la navigation au clavier */
  document.body.insertAdjacentHTML("afterbegin", '<a class="skip" href="#contenu">Aller au contenu</a>');
  var main = $("main"); if (main && !main.id) main.id = "contenu";

  /* =========================================================
     2. MON COMPTE
     En ligne (clés Supabase dans js/config.js) : vrai compte membre.
     Sinon : démonstration, les informations restent dans ce navigateur.
     ========================================================= */
  var DB = window.WBDB;
  var user = null;
  var updateAccountBtn = function () {
    var lab = $("#account-btn .tool-label");
    if (lab) lab.textContent = user ? (user.prenom || "Mon compte") : "Mon compte";
    $("#account-btn").classList.toggle("is-on", !!user);
  };
  var demoNote = DB.enligne ?
    '<p class="demo-note">Vos informations sont enregistrées de façon sécurisée et ne servent qu\'à gérer votre compte et votre adhésion à Women Business. Vous pouvez supprimer votre compte à tout moment.</p>' :
    '<p class="demo-note">Démonstration : aucun mot de passe n\'est enregistré et vos informations restent dans ce navigateur. L\'espace membre sera relié à un vrai service d\'adhésion au moment de la mise en ligne.</p>';
  var busy = function (f, on) { var b = $("button[type=submit]", f); if (b) b.disabled = on; };
  var dire = function (st, ok, txt) { st.className = "form-status " + (ok ? "ok" : "err"); st.textContent = txt; };
  var erreur = function (e) { return DB.francais ? DB.francais(e) : "Une erreur est survenue."; };

  var loginHtml = function (tab) {
    tab = tab || "connexion";
    var oubli = DB.enligne ? '<p class="form-note"><button type="button" class="link-btn" data-tab="oubli">Mot de passe oublié ?</button></p>' : "";
    var corps;
    if (tab === "oubli") corps =
      '<form class="form" data-account="oubli" novalidate><p>Indiquez votre e-mail : vous recevrez un lien pour choisir un nouveau mot de passe.</p><label>E-mail<input type="email" name="email" required autocomplete="email"></label><button class="btn" type="submit">Recevoir le lien</button><p class="form-status" role="status"></p></form>' +
      '<p class="form-note"><button type="button" class="link-btn" data-tab="connexion">← Retour à la connexion</button></p>';
    else if (tab === "connexion") corps =
      '<form class="form" data-account="login" novalidate><label>E-mail<input type="email" name="email" required autocomplete="email"></label><label>Mot de passe<input type="password" name="mdp" required autocomplete="current-password"></label><button class="btn" type="submit">Se connecter</button><p class="form-status" role="status"></p></form>' + oubli;
    else corps =
      '<form class="form" data-account="signup" novalidate><div class="row2"><label>Prénom<input name="prenom" required autocomplete="given-name"></label><label>Nom<input name="nom" required autocomplete="family-name"></label></div>' +
      '<label>E-mail<input type="email" name="email" required autocomplete="email"></label><label>Téléphone<input type="tel" name="telephone" autocomplete="tel"></label>' +
      '<label>Entreprise ou projet<input name="entreprise" autocomplete="organization"></label><label>Mot de passe<input type="password" name="mdp" required minlength="8" autocomplete="new-password"></label>' +
      '<label class="check"><input type="checkbox" name="rgpd" required> J\'accepte que mes données soient utilisées pour gérer mon compte.</label><button class="btn" type="submit">Créer mon compte</button><p class="form-status" role="status"></p></form>';
    return '<h2 id="modal-title">Mon compte</h2><p>Retrouvez vos inscriptions, votre adhésion et vos informations.</p>' +
      (tab === "oubli" ? "" : '<div class="tabs" role="tablist"><button role="tab" data-tab="connexion" aria-selected="' + (tab === "connexion") + '">Se connecter</button><button role="tab" data-tab="creer" aria-selected="' + (tab === "creer") + '">Créer mon compte</button></div>') +
      corps + demoNote;
  };
  var mdpHtml = function () {
    return '<h2 id="modal-title">Nouveau mot de passe</h2><p>Choisissez votre nouveau mot de passe (8 caractères minimum).</p>' +
      '<form class="form" data-account="mdp" novalidate><label>Nouveau mot de passe<input type="password" name="mdp" required minlength="8" autocomplete="new-password"></label><button class="btn" type="submit">Enregistrer</button><p class="form-status" role="status"></p></form>';
  };
  var dashHtml = function () {
    var ins = (user.inscriptions || []).slice().reverse();
    var statut = user.adhesion === "active" ? '<span class="badge ok">Adhérente ' + new Date().getFullYear() + (user.formule ? " · " + esc(user.formule) : "") + "</span>" :
      user.adhesion === "demande" ? '<span class="badge">Demande en cours</span>' : '<span class="badge past">Non adhérente</span>';
    var next = WB.upcoming()[0];
    return '<div class="dash-head"><div class="dash-avatar">' + esc((user.prenom || "?").charAt(0) + (user.nom || "").charAt(0)) + '</div><div><h2 id="modal-title">Bonjour ' + esc(user.prenom) + " !</h2><p>" + esc(user.email) + "</p></div></div>" +
      '<div class="dash-grid">' +
        '<section class="dash-card"><h3>Mon adhésion</h3>' + statut +
          (user.adhesion === "active" ? "<p>Vous profitez du tarif adhérente sur tous nos événements.</p>" :
           user.adhesion === "demande" ? "<p>Nous avons bien reçu votre demande. Vous recevrez les modalités de paiement par e-mail.</p>" :
           '<p>Adhérez pour profiter du tarif réduit et du réseau d\'entraide.</p><a class="btn btn-small" href="adherer.html#formulaire">Adhérer</a>') + "</section>" +
        '<section class="dash-card"><h3>Prochain rendez-vous</h3>' + (next ? "<p><b>" + esc(next.titre) + "</b><br>" + esc(WB.fmtLong(next.start)) + '</p><button class="btn btn-ghost btn-small" data-event="' + next.id + '">Voir</button>' : "<p>Le programme arrive bientôt.</p>") + "</section>" +
      "</div>" +
      '<section class="dash-card wide"><h3>Mes inscriptions</h3>' +
        (ins.length ? '<ul class="dash-list">' + ins.map(function (i) { return "<li><b>" + esc(i.evenement) + "</b><span>Demande envoyée le " + esc(i.le) + "</span></li>"; }).join("") + "</ul>" :
          '<p>Aucune inscription pour le moment. <a href="agenda.html">Découvrir l\'agenda</a></p>') + "</section>" +
      '<details class="dash-card wide"><summary><h3>Mes informations</h3></summary>' +
        '<form class="form" data-account="profil" novalidate><div class="row2"><label>Prénom<input name="prenom" required value="' + esc(user.prenom) + '"></label><label>Nom<input name="nom" required value="' + esc(user.nom) + '"></label></div>' +
        '<div class="row2"><label>E-mail<input type="email" name="email" required value="' + esc(user.email) + '"' + (DB.enligne ? ' readonly title="C\'est votre identifiant de connexion"' : "") + '></label><label>Téléphone<input type="tel" name="telephone" value="' + esc(user.telephone || "") + '"></label></div>' +
        '<label>Entreprise ou projet<input name="entreprise" value="' + esc(user.entreprise || "") + '"></label><button class="btn btn-small" type="submit">Enregistrer</button><p class="form-status" role="status"></p></form></details>' +
      '<div class="dash-foot"><button class="btn btn-ghost btn-small" data-account-action="logout">Se déconnecter</button><button class="link-danger" data-account-action="delete">Supprimer mon compte</button></div>' + demoNote;
  };
  var openAccount = function (tab) { WB.openModal('<div class="account">' + (user ? dashHtml() : loginHtml(tab)) + "</div>"); };
  window.WB.openAccount = openAccount;
  $("#account-btn").addEventListener("click", function () { openAccount(); });

  var charger = function () {
    return DB.session().then(function (u) { user = u; updateAccountBtn(); prefill(document); return u; }, function () { updateAccountBtn(); });
  };

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-tab]");
    if (t && t.closest(".account")) { $(".account").innerHTML = loginHtml(t.dataset.tab); var i = $(".account input"); if (i) i.focus(); return; }
    var a = e.target.closest("[data-account-action]");
    if (!a) return;
    if (a.dataset.accountAction === "logout") {
      DB.deconnecter().then(function () { user = null; updateAccountBtn(); WB.closeModal(); toast("Vous êtes déconnectée. À bientôt !"); });
    }
    if (a.dataset.accountAction === "delete" && confirm(DB.enligne ? "Supprimer définitivement votre compte, votre fiche membre et vos demandes ?" : "Supprimer votre compte et toutes ses informations de ce navigateur ?")) {
      DB.supprimer().then(function () { user = null; updateAccountBtn(); WB.closeModal(); toast("Votre compte a été supprimé."); },
        function (err) { toast(erreur(err)); });
    }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest("form[data-account]"); if (!f) return;
    e.preventDefault();
    var st = $(".form-status", f), ok = true, kind = f.dataset.account;
    $$("input", f).forEach(function (i) { var bad = !i.checkValidity(); i.classList.toggle("invalid", bad); if (bad) ok = false; });
    if (!ok) { dire(st, false, kind === "signup" || kind === "mdp" ? "Complétez les champs obligatoires (mot de passe : 8 caractères minimum)." : "Complétez les champs obligatoires."); return; }
    var d = {}, mdp = ""; new FormData(f).forEach(function (v, k) { if (k === "mdp") mdp = String(v); else if (k !== "rgpd") d[k] = String(v).trim(); });
    var echec = function (err) { busy(f, false); dire(st, false, erreur(err)); };
    busy(f, true); st.className = "form-status"; st.textContent = "Un instant…";
    if (kind === "signup") DB.creer(d, mdp).then(function (u) {
      busy(f, false);
      if (u && u.aConfirmer) { dire(st, true, "Presque fini ! Ouvrez l'e-mail que nous venons de vous envoyer et cliquez sur le lien pour activer votre compte."); return; }
      user = u; updateAccountBtn(); prefill(document); toast("Bienvenue " + user.prenom + " !"); openAccount();
    }, echec);
    else if (kind === "login") DB.connecter(d.email, mdp).then(function (u) { user = u; updateAccountBtn(); prefill(document); toast("Vous êtes connectée."); openAccount(); }, echec);
    else if (kind === "oubli") DB.oubli(d.email).then(function () { busy(f, false); dire(st, true, "Si un compte existe avec cette adresse, un e-mail vient de partir. Pensez à regarder dans les indésirables."); }, echec);
    else if (kind === "mdp") DB.nouveauMdp(mdp).then(function () { WB.closeModal(); toast("Mot de passe modifié."); return charger(); }, echec);
    else DB.enregistrer(user, d).then(function () { busy(f, false); dire(st, true, "Informations enregistrées."); updateAccountBtn(); }, echec);
  });

  /* Les formulaires du site alimentent le compte */
  document.addEventListener("wb:form", function (e) {
    if (!user) return;
    if (DB.enligne) { charger(); return; }       // la base a déjà enregistré la demande
    DB.noter(e.detail.type, e.detail.data);
    DB.session().then(function (u) { user = u; });
  });
  /* … et sont pré-remplis quand on est connectée */
  var prefill = function (root) {
    if (!user || !root) return;
    $$("form[data-form]", root).forEach(function (f) {
      ["prenom", "nom", "email", "telephone", "entreprise"].forEach(function (k) {
        var i = f.querySelector('[name="' + k + '"]');
        if (i && !i.value && user[k]) i.value = k === "nom" && f.dataset.form === "contact" ? (user.prenom + " " + user.nom).trim() : user[k];
      });
    });
  };
  new MutationObserver(function () { prefill($("#modal-content")); }).observe($("#modal-content"), { childList: true });
  /* Lien « mot de passe oublié » reçu par e-mail : on demande le nouveau mot de passe */
  DB.surRecuperation(function () { WB.openModal('<div class="account">' + mdpHtml() + "</div>"); });
  updateAccountBtn();
  charger();

  /* =========================================================
     3. CHATBOT WOMEN'IA
     ========================================================= */
  var norm = function (s) { return String(s).toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9' ]/g, " "); };
  var has = function (q, words) { return words.some(function (w) { return new RegExp("(^|\\s)" + w).test(q); }); };
  var link = function (href, txt) { return '<a href="' + href + '">' + txt + "</a>"; };
  var evLine = function (e) { return "• <b>" + esc(e.titre) + "</b> : " + esc(WB.fmtLong(e.start)) + " à " + WB.fmtHeure(e.start); };
  var evDetail = function (e) {
    return "<b>" + esc(e.titre) + "</b> (" + esc(e.sousTitre) + ")\n📅 " + esc(WB.fmtLong(e.start)) + ", de " + WB.fmtHeure(e.start) + " à " + WB.fmtHeure(e.end) +
      "\n📍 " + esc(e.lieu) + (e.confirme ? "" : " (à confirmer)") + "\n💶 " + esc(WB.tarifTexte(e)) + "\n👥 " + e.places + " places\n" + link("agenda.html#evenement-" + e.id, "Voir le programme et s'inscrire →");
  };
  var EV_KEYS = { "vision-board": ["vision", "objectif", "board"], "brain-apero": ["brain", "apero", "afterwork", "leadership", "ti koze"], "mompreneur": ["mom", "maman", "mere", "famille", "enfant"],
    "conference": ["conference", "conf"], "ia": ["ia", "intelligence", "chatgpt", "numerique", "digital"], "octobre-rose": ["rose", "octobre", "bien etre", "cancer", "massage"],
    "handicap": ["handicap", "agefiph", "cap emploi", "inclusion"], "gala": ["gala", "award", "trophee", "soiree"] };
  var QUICK = ["Prochain événement", "Adhérer", "Devenir partenaire", "Qui êtes-vous ?", "Contact"];
  var answer = function (raw) {
    var q = " " + norm(raw) + " ";
    if (has(q, ["accessib", "malvoyant", "taille du texte", "contraste"])) { openPanel(true); return "J'ai ouvert les réglages d'accessibilité en haut de la page : taille du texte, contraste, mode sombre, police lisible… ♿"; }
    if (has(q, ["compte", "connexion", "connecter", "mot de passe", "espace"])) { setTimeout(function () { openAccount(); }, 400); return "J'ouvre votre espace <b>Mon compte</b> : vous y retrouverez vos inscriptions et votre adhésion."; }
    for (var id in EV_KEYS) { if (has(q, EV_KEYS[id])) { var ev = WB.findEvent(id); if (ev) return evDetail(ev); } }
    if (has(q, ["prochain", "evenement", "agenda", "quand", "date", "atelier", "programme", "calendrier"])) {
      var up = WB.upcoming().slice(0, 3);
      return up.length ? "Voici nos prochains rendez-vous :\n" + up.map(evLine).join("\n") + "\n" + link("agenda.html", "Tout l'agenda 2027 →") : "Le programme de la prochaine saison arrive bientôt !";
    }
    if (has(q, ["adher", "membre", "cotisation", "rejoindre", "inscri"])) {
      return "Adhérer, c'est profiter du tarif réduit sur tous nos événements et du réseau d'entraide 💜\n" + C.formules.map(function (f) { return "• <b>" + esc(f.nom) + "</b> : " + esc(f.prix + " " + f.periode); }).join("\n") + "\n" + link("adherer.html", "Je deviens membre →");
    }
    if (has(q, ["partenai", "sponsor", "soutenir", "mecen", "don "])) {
      return "Merci de vouloir nous soutenir ! Nos formules partenaire :\n" + C.sponsoring.map(function (t) { return "• <b>" + esc(t.niveau) + "</b> : " + esc(t.prix); }).join("\n") + "\n" + link("partenaires.html#demande", "Recevoir le dossier de sponsoring →");
    }
    if (has(q, ["tarif", "prix", "combien", "cout", "payer", "gratuit", "cher"])) {
      return "Chaque événement a un tarif réduit pour les adhérentes (de 15 à 75 €). L'atelier handicap est gratuit, et des places solidaires sont réservées à chaque atelier.\nDites-moi quel événement vous intéresse, ou " + link("agenda.html", "consultez l'agenda") + ".";
    }
    if (has(q, ["solidaire", "moyens", "aide", "difficult"])) return "Chaque atelier réserve des <b>places solidaires gratuites</b> pour des femmes orientées par nos partenaires. " + link("contact.html", "Écrivez-nous") + " en toute discrétion.";
    if (has(q, ["qui ", "association", "presiden", "fondat", "johana", "histoire", "mission", "vous etes"])) {
      return "Women Business est une association loi 1901 fondée le " + esc(C.fondation) + " à Baie-Mahault par <b>Johana Alvarade-Mozar</b>, entrepreneuse et fondatrice de HAIRLY.\nNotre mission : inspirer et former les femmes dans leur parcours entrepreneurial. Plus de 300 femmes impactées depuis 2024 !\n" + link("association.html", "Découvrir l'association →");
    }
    if (has(q, ["contact", "telephone", "appeler", "mail", "joindre", "ecrire", "adresse", "numero"])) {
      return "Vous pouvez nous joindre :\n📧 " + link("mailto:" + C.email, esc(C.email)) + "\n📞 " + C.telephones.map(esc).join(" / ") + "\n📍 " + esc(C.adresse) + "\n" + link("contact.html", "Formulaire de contact →");
    }
    if (has(q, ["instagram", "insta", "reseau", "tiktok", "facebook", "suivre"])) return "Suivez-nous sur Instagram : " + '<a href="' + esc(C.instagram) + '" target="_blank" rel="noopener">' + esc(C.instagramNom) + "</a> (plus de 3 000 abonné·es) 📸";
    if (has(q, ["benevol", "aider", "organis"])) return "Super ! Nous cherchons toujours des bénévoles pour nos événements. " + link("contact.html?objet=Devenir%20b%C3%A9n%C3%A9vole", "Proposez votre aide →");
    if (has(q, ["actu", "news", "nouvelle", "article"])) return "Nos dernières actualités :\n" + NEWS.slice(0, 3).map(function (n) { return "• " + link("article.html?id=" + encodeURIComponent(n.id), esc(n.titre)); }).join("\n");
    if (has(q, ["bonjour", "salut", "hello", "coucou", "bonsoir"])) return "Bonjour ! 😊 Je suis Women'IA. Je peux vous parler de nos événements, de l'adhésion, des partenariats ou de l'association.";
    if (has(q, ["merci", "super", "top", "parfait", "genial"])) return "Avec plaisir ! N'hésitez pas si vous avez une autre question 💜";
    return "Je n'ai pas encore la réponse à cette question 🙈 Notre équipe peut vous aider : " + link("mailto:" + C.email, esc(C.email)) + "\nVous pouvez aussi choisir un sujet ci-dessous.";
  };

  document.body.insertAdjacentHTML("beforeend",
    '<div class="bot-bubble" id="bot-bubble" role="status"><button aria-label="Fermer l\'invitation">×</button>Bonjour ! Je suis <b>Women\'IA</b>. Une question sur nos événements ou l\'adhésion ?</div>' +
    '<button class="bot-btn" id="bot-btn" aria-label="Discuter avec Women\'IA" aria-expanded="false" aria-controls="chat"><span class="bot-av"><img src="img/logo.png" alt=""></span><span class="bot-name">Women\'IA</span></button>' +
    '<section class="chat" id="chat" role="dialog" aria-label="Women\'IA, l\'assistante de Women Business" hidden>' +
      '<header class="chat-h"><span class="bot-av"><img src="img/logo.png" alt=""></span><div><b>Women\'IA</b><small><i class="dot"></i>Assistante de Women Business</small></div><button class="chat-x" aria-label="Fermer la discussion">×</button></header>' +
      '<div class="msgs" id="msgs" aria-live="polite"></div>' +
      '<div class="qr" id="qr"></div>' +
      '<form class="chat-in" id="chat-form"><label class="sr-only" for="chat-input">Votre question</label><input id="chat-input" autocomplete="off" placeholder="Posez votre question…"><button aria-label="Envoyer"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12l16-8-6 16-2.5-6.5z"/></svg></button></form>' +
      '<p class="chat-foot">Women\'IA répond à partir des informations du site. Pour une demande personnelle, écrivez-nous.</p>' +
    "</section>");
  var chat = $("#chat"), botBtn = $("#bot-btn"), bubble = $("#bot-bubble"), msgs = $("#msgs"), started = false;
  var addMsg = function (html, who) {
    var m = document.createElement("div");
    m.className = "msg " + who;
    if (who === "u") m.textContent = html; else m.innerHTML = html;
    msgs.appendChild(m); msgs.scrollTop = msgs.scrollHeight;
  };
  var renderQR = function () { $("#qr").innerHTML = QUICK.map(function (q) { return "<button>" + esc(q) + "</button>"; }).join(""); };
  var reply = function (q) {
    addMsg(q, "u");
    var typing = document.createElement("div");
    typing.className = "msg b typing"; typing.innerHTML = "<i></i><i></i><i></i>"; typing.setAttribute("aria-label", "Women'IA écrit");
    msgs.appendChild(typing); msgs.scrollTop = msgs.scrollHeight;
    setTimeout(function () { typing.remove(); addMsg(answer(q), "b"); }, a11y.animations ? 50 : 650);
  };
  var openChat = function (open) {
    chat.hidden = !open;
    botBtn.setAttribute("aria-expanded", open ? "true" : "false");
    botBtn.classList.toggle("hide", open);
    bubble.classList.remove("show");
    store.set("bulle_vue", true);
    if (open && !started) {
      started = true;
      var h = new Date().getHours();
      addMsg((h >= 18 || h < 5 ? "Bonsoir" : "Bonjour") + (user ? " " + esc(user.prenom) : "") + " ! 👋 Je suis <b>Women'IA</b>, l'assistante de Women Business.\nComment puis-je vous aider ?", "b");
      renderQR();
    }
    if (open) $("#chat-input").focus(); else botBtn.focus();
  };
  botBtn.addEventListener("click", function () { openChat(true); });
  bubble.addEventListener("click", function (e) { if (e.target.closest("button")) { bubble.classList.remove("show"); store.set("bulle_vue", true); } else openChat(true); });
  $(".chat-x").addEventListener("click", function () { openChat(false); });
  $("#qr").addEventListener("click", function (e) { var b = e.target.closest("button"); if (b) reply(b.textContent); });
  $("#chat-form").addEventListener("submit", function (e) {
    e.preventDefault();
    var i = $("#chat-input"), v = i.value.trim(); if (!v) return;
    i.value = ""; reply(v);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !chat.hidden && document.getElementById("modal").hidden) openChat(false); });
  msgs.addEventListener("click", function (e) {
    var a = e.target.closest("a[href^='agenda.html#evenement-']");
    if (a && document.body.dataset.page === "agenda") { e.preventDefault(); WB.openEvent(a.getAttribute("href").split("#evenement-")[1]); }
  });
  if (!store.get("bulle_vue", false)) setTimeout(function () { if (chat.hidden) bubble.classList.add("show"); }, 4000);
})();
