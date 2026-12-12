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
    $$(".toast").forEach(function (x) { x.remove(); }); // un seul message à la fois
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
     2. MON COMPTE (adhérentes, partenaires, bureau) — voir js/api.js
     ========================================================= */
  var API = window.WB_API, user = null, apresConnexion = null;
  var updateAccountBtn = function () {
    var lab = $("#account-btn .tool-label");
    if (lab) lab.textContent = user ? (user.prenom || "Mon espace") : "Mon compte";
    $("#account-btn").classList.toggle("is-on", !!user);
    $("#account-btn").setAttribute("aria-label", user ? "Mon espace" : "Se connecter");
  };
  var demoBox = function () {
    if (API.mode !== "demo") return "";
    return '<div class="demo-box"><p><b>Mode démonstration.</b> Les comptes et les données restent dans ce navigateur. Essayez chaque profil d\'un clic :</p><div class="demo-accounts">' +
      API.comptesDemo.map(function (c) { return '<button class="chip" type="button" data-demo-login="' + esc(c[0]) + '">' + esc(c[1]) + "</button>"; }).join("") + "</div></div>";
  };
  var loginHtml = function (tab, intro) {
    tab = tab || "connexion";
    return '<h2 id="modal-title">' + (tab === "connexion" ? "Se connecter" : "Créer mon compte") + "</h2>" +
      "<p>" + (intro ? esc(intro) : "Adhérentes : vos tarifs préférentiels et les offres de nos partenaires. Partenaires : votre fiche et vos offres.") + "</p>" +
      '<div class="tabs" role="tablist"><button role="tab" data-tab="connexion" aria-selected="' + (tab === "connexion") + '">Se connecter</button><button role="tab" data-tab="creer" aria-selected="' + (tab === "creer") + '">Créer mon compte</button></div>' +
      (tab === "connexion" ?
        '<form class="form" data-account="login" novalidate><label>E-mail<input type="email" name="email" required autocomplete="email"></label><label>Mot de passe<input type="password" name="mdp" ' + (API.mode === "demo" ? "" : "required ") + 'autocomplete="current-password"></label><button class="btn" type="submit">Se connecter</button><p class="form-status" role="status"></p>' +
          (API.mode === "supabase" ? '<button type="button" class="linkish mdp-oublie" data-mdp-oublie>Mot de passe oublié ?</button>' : "") + "</form>" :
        '<form class="form" data-account="signup" novalidate>' +
          '<fieldset class="choice"><legend>Je crée un compte</legend>' +
            '<label><input type="radio" name="type" value="adherente" checked><span><b>Adhérente</b><small>ou future adhérente</small></span></label>' +
            '<label><input type="radio" name="type" value="partenaire"><span><b>Partenaire</b><small>entreprise, commerce, institution</small></span></label></fieldset>' +
          '<div class="row2"><label>Prénom<input name="prenom" required autocomplete="given-name"></label><label>Nom<input name="nom" required autocomplete="family-name"></label></div>' +
          '<label>E-mail<input type="email" name="email" required autocomplete="email"></label><label>Téléphone<input type="tel" name="telephone" autocomplete="tel"></label>' +
          '<label><span data-entreprise-label>Entreprise ou projet</span><input name="entreprise" autocomplete="organization"></label><label>Mot de passe (8 caractères minimum)<input type="password" name="mdp" required minlength="8" autocomplete="new-password"></label>' +
          '<label class="check"><input type="checkbox" name="rgpd" required> J\'accepte que mes données soient utilisées pour gérer mon compte. Je peux le supprimer à tout moment.</label><button class="btn" type="submit">Créer mon compte</button><p class="form-status" role="status"></p></form>') +
      demoBox();
  };
  /* options.apres : fonction appelée après la connexion (sinon : direction l'espace) */
  var openAccount = function (tab, options) {
    options = options || {};
    if (user && !options.forcer) { location.href = "espace.html"; return; }
    apresConnexion = options.apres || null;
    WB.openModal('<div class="account">' + loginHtml(tab, options.intro) + "</div>");
  };
  var connecte = function (u, message) {
    API.definirUtilisateur(u);
    toast(message);
    var suite = apresConnexion; apresConnexion = null;
    WB.closeModal();
    if (suite) suite(u); else location.href = "espace.html";
  };
  window.WB.openAccount = openAccount;
  $("#account-btn").addEventListener("click", function () { openAccount(); });

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-tab]");
    if (t && t.closest(".account")) { $(".account").innerHTML = loginHtml(t.dataset.tab); return; }
    var d = e.target.closest("[data-demo-login]");
    if (d) API.connexion(d.dataset.demoLogin, "").then(function (u) { connecte(u, "Connectée en démonstration : " + u.prenom); });
    var c = e.target.closest("[data-open-account]");
    if (c) { e.preventDefault(); openAccount(c.dataset.openAccount || "connexion"); }
  });
  document.addEventListener("change", function (e) {
    if (e.target.name === "type" && e.target.closest("[data-account=signup]")) {
      var part = e.target.value === "partenaire", f = e.target.form;
      $("[data-entreprise-label]", f).textContent = part ? "Nom de l'entreprise ou de la structure" : "Entreprise ou projet";
      f.entreprise.required = part;
    }
  });
  document.addEventListener("submit", function (e) {
    var f = e.target.closest("form[data-account]"); if (!f) return;
    e.preventDefault();
    var st = $(".form-status", f), ok = true, btn = $("button[type=submit]", f);
    $$("input", f).forEach(function (i) { var bad = !i.checkValidity(); i.classList.toggle("invalid", bad); if (bad) ok = false; });
    if (!ok) { st.className = "form-status err"; st.textContent = f.dataset.account === "signup" ? "Complétez les champs obligatoires (mot de passe : 8 caractères minimum)." : "Complétez les champs obligatoires."; return; }
    var d = {}; new FormData(f).forEach(function (v, k) { if (k !== "rgpd") d[k] = String(v).trim(); });
    btn.disabled = true; st.className = "form-status"; st.textContent = "Un instant…";
    if (f.dataset.account === "nouveau-mdp") {
      API.changerMdp(d.mdp).then(function () { WB.closeModal(); toast("Mot de passe changé. Vous êtes connectée."); return API.moi().then(API.definirUtilisateur); },
        function (err) { btn.disabled = false; st.className = "form-status err"; st.textContent = err.message; });
      return;
    }
    var p = f.dataset.account === "signup" ? API.inscription(d) : API.connexion(d.email, d.mdp);
    p.then(function (u) {
      /* en ligne : la connexion attend que la personne clique sur le lien reçu par e-mail */
      if (u && u.confirmationEnvoyee) {
        $(".account").innerHTML = '<h2 id="modal-title">Vérifiez votre boîte mail</h2>' +
          "<p>Un e-mail vient de partir à <b>" + esc(u.email) + "</b>. Cliquez sur le lien qu'il contient pour confirmer votre adresse : votre espace s'ouvrira directement.</p>" +
          '<p class="small-muted">Rien reçu après quelques minutes ? Regardez dans les courriers indésirables. Si un compte existait déjà avec cette adresse (sur un autre site de l\'association, par exemple), connectez-vous directement avec son mot de passe.</p>' +
          '<div class="form-actions"><button class="btn btn-ghost btn-small" data-renvoyer-confirmation="' + esc(u.email) + '">Renvoyer l\'e-mail</button><button class="btn btn-small" data-tab="connexion">Se connecter</button></div><p class="form-status" role="status"></p>';
        return;
      }
      connecte(u, f.dataset.account === "signup" ? "Bienvenue " + u.prenom + " !" : "Vous êtes connectée.");
    }, function (err) {
      btn.disabled = false; st.className = "form-status err"; st.textContent = err.message;
      if (err.code === "non_confirme") st.insertAdjacentHTML("beforeend", ' <button type="button" class="linkish" data-renvoyer-confirmation="' + esc(d.email) + '">Renvoyer le lien</button>');
    });
  });

  /* Mot de passe oublié, renvoi du lien de confirmation */
  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-mdp-oublie]");
    if (t) {
      var f = t.closest("form"), st = $(".form-status", f), email = f.email.value.trim();
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { st.className = "form-status err"; st.textContent = "Indiquez d'abord votre adresse e-mail ci-dessus."; f.email.focus(); return; }
      st.className = "form-status"; st.textContent = "Un instant…";
      API.reinitialiserMdp(email).then(function () { st.className = "form-status ok"; st.textContent = "Si un compte existe avec cette adresse, un e-mail vient de partir : cliquez sur son lien pour choisir un nouveau mot de passe."; },
        function (err) { st.className = "form-status err"; st.textContent = err.message; });
    }
    var r = e.target.closest("[data-renvoyer-confirmation]");
    if (r) {
      var zone = $(".form-status", r.closest(".account")) || r.parentNode;
      API.renvoyerConfirmation(r.dataset.renvoyerConfirmation).then(function () { zone.className = "form-status ok"; zone.textContent = "C'est renvoyé : regardez votre boîte mail."; },
        function (err) { zone.className = "form-status err"; zone.textContent = err.message; });
    }
  });
  /* Retour depuis l'e-mail « mot de passe oublié » : choisir le nouveau mot de passe */
  if (API.surRecuperation) API.surRecuperation(function () {
    WB.openModal('<div class="account"><h2 id="modal-title">Nouveau mot de passe</h2><p>Choisissez votre nouveau mot de passe (8 caractères minimum).</p>' +
      '<form class="form" data-account="nouveau-mdp" novalidate><label>Nouveau mot de passe<input type="password" name="mdp" required minlength="8" autocomplete="new-password"></label>' +
      '<button class="btn" type="submit">Enregistrer</button><p class="form-status" role="status"></p></form></div>');
  });

  /* Demande d'adhésion envoyée depuis la page Adhérer : liée au compte si on est connectée */
  document.addEventListener("wb:form", function (e) {
    if (e.detail.type === "adhesion" && user && user.role === "adherente") API.demanderAdhesion(e.detail.data.formule).then(API.definirUtilisateur, function () {});
  });
  /* Formulaires pré-remplis quand on est connectée */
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
  API.surChangement(function (u) { user = u; updateAccountBtn(); prefill(document); });
  updateAccountBtn();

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
