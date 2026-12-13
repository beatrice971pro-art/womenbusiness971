(function () {
  "use strict";
  var C = window.WB_CONFIG, EVENTS = window.WB_EVENTS || [], AWARDS = window.WB_AWARDS || [], NEWS = window.WB_NEWS || [];
  var PAGE = document.body.dataset.page;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fill = function (sel, html) { var el = $(sel); if (el) el.innerHTML = html; return el; };

  /* ---------- Dates (heure de Guadeloupe, UTC-4) ---------- */
  var TZ = "America/Guadeloupe";
  var toDate = function (s) { return new Date(s.length === 10 ? s + "T12:00:00-04:00" : s + ":00-04:00"); };
  var MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
  var fmtLong = function (d) { return d.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: TZ }); };
  var fmtDate = function (d) { return d.toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: TZ }); };
  var fmtHeure = function (d) { return d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit", timeZone: TZ }).replace(":", " h ").replace(" h 00", " h").replace(/^0/, ""); };
  var dayNum = function (d) { return d.toLocaleDateString("fr-FR", { day: "numeric", timeZone: TZ }); };
  var monthIdx = function (d) { return Number(d.toLocaleDateString("en-US", { month: "numeric", timeZone: TZ })) - 1; };
  var now = function () { return new Date(); };
  /* Date d'un événement, ou « Octobre 2027 · Date à préciser » si elle n'est pas encore fixée */
  var quand = function (e) {
    if (e.datePrecise !== false) return fmtLong(e.start);
    var m = e.start.toLocaleDateString("fr-FR", { month: "long", year: "numeric", timeZone: TZ });
    return m.charAt(0).toUpperCase() + m.slice(1) + " · " + (e.dateTexte || "Date à préciser");
  };
  /* Horaire : « 9 h à 13 h », un texte libre (horaires: "19 h à 23 h") ou rien (horaires: false) */
  var horaire = function (e) { return typeof e.horaires === "string" ? e.horaires : e.horaires === false ? "" : fmtHeure(e.start) + " à " + fmtHeure(e.end); };
  var heureDebut = function (e) { var h = horaire(e); return h ? h.split(" à ")[0] : ""; };

  var datesEvenements = function () { EVENTS.forEach(function (e) { e.start = toDate(e.debut); e.end = toDate(e.fin || e.debut); }); };
  datesEvenements();
  NEWS.forEach(function (n) { n.d = toDate(n.date); });
  NEWS.sort(function (a, b) { return b.d - a.d; });
  /* Publications de l'outil de gestion (gestion.html) : ajoutées aux actualités du site */
  var enActu = function (p) {
    return { id: p.id, date: p.date, d: toDate(p.date), categorie: p.categorie || "Actualité", titre: p.titre, resume: p.resume || "", image: p.image || "",
      aLaUne: !!p.aLaUne, prive: !p.publicSite, contenu: String(p.contenu || "").split(/\n+/).map(function (l) { return l.trim(); }).filter(Boolean) };
  };
  var publications = null;
  var quandPublications = function (fn) {
    var API = window.WB_API;
    if (!API || !API.publicationsPubliques) return;
    if (!publications) publications = API.publicationsPubliques().then(function (l) {
      var ajout = (l || []).map(enActu).filter(function (x) { return !NEWS.some(function (y) { return y.id === x.id; }); });
      if (!ajout.length) return false;
      if (ajout.some(function (x) { return x.aLaUne; })) NEWS.forEach(function (n) { n.aLaUne = false; }); // la dernière « à la une » l'emporte
      ajout.forEach(function (x) { NEWS.push(x); });
      NEWS.sort(function (a, b) { return b.d - a.d; });
      return true;
    }, function () { return false; });
    publications.then(function (change) { if (change) fn(); });
  };
  var isPast = function (e) { return e.end < now(); };
  var upcoming = function () { return EVENTS.filter(function (e) { return !isPast(e); }).sort(function (a, b) { return a.start - b.start; }); };
  var findEvent = function (id) { return EVENTS.filter(function (x) { return x.id === id; })[0]; };
  var tarifTexte = function (e) { return e.tarifs.surInvitation ? "Sur invitation" : e.tarifs.gratuit ? "Gratuit" : e.tarifs.adherente + " € adhérentes · " + e.tarifs.nonAdherente + " € non-adhérentes"; };
  var tarifCourt = function (e) { return e.tarifs.surInvitation ? "Sur invitation" : e.tarifs.gratuit ? "Gratuit" : "dès " + e.tarifs.adherente + " €"; };

  /* ---------- En-tête et pied de page communs ---------- */
  var NAV = [["index.html", "Accueil", "accueil"], ["association.html", "L'association", "association"], ["actualites.html", "Actualités", "actualites"], ["agenda.html", "Agenda", "agenda"], ["partenaires.html", "Partenaires", "partenaires"], ["contact.html", "Contact", "contact"]];
  var current = PAGE === "article" ? "actualites" : PAGE;
  var logo = function (light) { return '<a href="index.html" class="logo' + (light ? " logo-light" : "") + '" aria-label="Women Business, accueil"><img class="logo-img" src="img/logo.png" alt="" width="48" height="48"><span class="logo-text">Women <em>Business</em></span></a>'; };
  var TELS = C.telephones || [];
  var telLink = function (t) { return '<a href="tel:+590' + esc(t.replace(/\s/g, "").replace(/^0/, "")) + '">' + esc(t) + "</a>"; };
  fill("#site-header",
    '<header class="site-header"><div class="wrap header-inner">' + logo() +
    '<nav id="nav" class="nav">' + NAV.map(function (n) { return '<a href="' + n[0] + '"' + (n[2] === current ? ' class="active" aria-current="page"' : "") + ">" + n[1] + "</a>"; }).join("") +
    '<a href="adherer.html" class="btn btn-small">Adhérer</a></nav>' +
    '<div class="tools">' +
      '<button class="tool" id="a11y-btn" aria-label="Accessibilité" aria-expanded="false" aria-controls="a11y-panel" title="Accessibilité">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="10.5"/><circle cx="12" cy="6.6" r="1.6" fill="currentColor" stroke="none"/><path d="M7 9.5l5 1 5-1M12 10.5v3.5M12 14l-2.6 4.6M12 14l2.6 4.6"/></svg></button>' +
      '<button class="tool" id="account-btn" aria-label="Mon compte" title="Mon compte">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c1.5-4 4.5-6 8-6s6.5 2 8 6"/></svg><span class="tool-label">Mon compte</span></button>' +
      '<button class="burger" aria-label="Ouvrir le menu" aria-expanded="false" aria-controls="nav"><span></span><span></span><span></span></button>' +
    "</div></div></header>");

  /* Bouton de don : formulaire HelloAsso, ou « bientôt » tant que le lien n'est pas renseigné */
  var boutonDon = function (cls) {
    return C.don ? '<a class="btn btn-gold ' + cls + '" href="' + esc(C.don) + '" target="_blank" rel="noopener">♥ Faire un don</a>' :
      '<span class="btn btn-gold ' + cls + ' is-disabled" aria-disabled="true" title="Le formulaire de don ouvre bientôt">♥ Dons bientôt possibles</span>';
  };
  var socials = [["instagram", "IG", "Instagram"], ["tiktok", "TT", "TikTok"], ["facebook", "FB", "Facebook"], ["linkedin", "in", "LinkedIn"]].filter(function (s) { return C[s[0]]; })
    .map(function (s) { return '<a href="' + esc(C[s[0]]) + '" target="_blank" rel="noopener" aria-label="' + s[2] + '">' + s[1] + "</a>"; }).join("");
  fill("#site-footer",
    '<footer class="site-footer"><div class="wrap footer-grid">' +
      "<div>" + logo(true) + "<p>" + esc(C.slogan) + '.</p><div class="socials">' + socials + '</div><a class="footer-don" href="' + (C.don ? esc(C.don) + '" target="_blank" rel="noopener' : "association.html#don") + '">♥ Soutenir l\'association par un don</a></div>' +
      '<div><h4>Le site</h4><ul class="footer-links">' + NAV.concat([["adherer.html", "Adhérer"]]).map(function (n) { return '<li><a href="' + n[0] + '">' + n[1] + "</a></li>"; }).join("") + "</ul></div>" +
      '<div><h4>Contact</h4><ul class="footer-links"><li><a href="mailto:' + esc(C.email) + '">' + esc(C.email) + "</a></li>" + TELS.map(function (t) { return "<li>" + telLink(t) + "</li>"; }).join("") + (C.instagram ? '<li><a href="' + esc(C.instagram) + '" target="_blank" rel="noopener">' + esc(C.instagramNom || "Instagram") + "</a></li>" : "") + "<li>" + esc(C.adresse) + "</li></ul></div>" +
      '<div><h4>La lettre Women Business</h4><p>Nos actualités et les ouvertures d\'inscription, une fois par mois.</p>' +
        '<form class="newsletter" data-form="newsletter" novalidate><label class="sr-only" for="nl-email">Votre e-mail</label><input id="nl-email" type="email" name="email" placeholder="Votre e-mail" required autocomplete="email"><button class="btn btn-gold btn-small" type="submit">OK</button><p class="form-status" role="status"></p></form></div>' +
      '<p class="legal">© ' + new Date().getFullYear() + ' Women Business · Association loi 1901 · <a href="#" data-open-form="mentions">Mentions légales et données personnelles</a></p>' +
    "</div></footer>");

  document.body.insertAdjacentHTML("beforeend",
    '<div class="modal" id="modal" hidden><div class="modal-backdrop" data-close></div><div class="modal-box" role="dialog" aria-modal="true" aria-labelledby="modal-title"><button class="modal-close" data-close aria-label="Fermer">×</button><div id="modal-content"></div></div></div>');

  /* ---------- Composants réutilisables ---------- */
  var CAT_ICON = { "Association": "✦", "Événements": "◆", "Awards": "★", "Partenaires": "❖", "Portrait": "✿", "Conseils": "✎" };
  var newsVisual = function (n, big) {
    if (n.image) return '<div class="news-img' + (big ? " big" : "") + '"><img src="' + esc(n.image) + '" alt="" loading="lazy"></div>';
    return '<div class="news-img placeholder' + (big ? " big" : "") + '" data-cat="' + esc(n.categorie) + '" aria-hidden="true"><span>' + (CAT_ICON[n.categorie] || "✦") + "</span></div>";
  };
  var newsCard = function (n) {
    return '<a class="news-card reveal" href="article.html?id=' + encodeURIComponent(n.id) + '">' + newsVisual(n) +
      '<div class="news-body"><p class="news-meta"><span class="pill">' + esc(n.categorie) + "</span>" + fmtDate(n.d) + "</p><h3>" + esc(n.titre) + "</h3><p>" + esc(n.resume) + '</p><span class="more">Lire l\'article →</span></div></a>';
  };
  var eventCard = function (e) {
    var badge = isPast(e) ? '<span class="badge past">Passé</span>' : e.complet ? '<span class="badge full">Complet</span>' : (e.places ? '<span class="badge">' + e.places + " places</span>" : e.type === "En ligne" ? '<span class="badge">En ligne</span>' : "");
    return '<button class="event reveal' + (isPast(e) ? " past" : "") + '" data-event="' + e.id + '" data-cat="' + e.categorie + '">' +
      '<div class="event-top"><div class="event-date' + (e.datePrecise === false ? " imprecise" : "") + '"><b>' + (e.datePrecise === false ? MOIS[monthIdx(e.start)] : dayNum(e.start)) + "</b><span>" + (e.datePrecise === false ? "à venir" : MOIS[monthIdx(e.start)]) + '</span></div><span class="event-type">' + esc(e.type) + "</span></div>" +
      '<div class="event-body"><h3>' + esc(e.titre) + '</h3><p class="event-sub">' + esc(e.sousTitre) + "</p>" +
      '<div class="event-foot"><span>' + (e.datePrecise === false ? esc(e.dateTexte || "Date à préciser") : heureDebut(e) || MOIS[monthIdx(e.start)] + " " + e.start.getFullYear()) + " · <strong>" + tarifCourt(e) + "</strong></span>" + badge + "</div></div></button>";
  };
  var rgpd = function (txt) { return '<label class="check"><input type="checkbox" name="rgpd" required> ' + txt + "</label>"; };

  /* ---------- Compte à rebours ---------- */
  var renderNext = function (el) {
    var next = upcoming().filter(function (e) { return e.datePrecise !== false; })[0];
    if (!next) { el.innerHTML = '<span class="tag">Saison 2028</span><h3>Le nouveau programme arrive bientôt</h3><p class="meta">Inscrivez-vous à la lettre pour être prévenue.</p>'; return; }
    el.innerHTML = '<span class="tag">Prochain rendez-vous</span><h3>' + esc(next.titre) + '</h3><p class="meta">' + esc(quand(next)) + (heureDebut(next) ? " · " + heureDebut(next) : "") + "<br>" + esc(next.lieu) + (next.confirme ? "" : " (à confirmer)") + "</p>" +
      '<div class="countdown"><div><b data-u="j">0</b><span>jours</span></div><div><b data-u="h">0</b><span>heures</span></div><div><b data-u="m">0</b><span>min</span></div><div><b data-u="s">0</b><span>sec</span></div></div>' +
      '<div class="next-actions">' + (next.billetterie ?
        '<a class="btn btn-gold" href="' + esc(next.billetterie) + '" target="_blank" rel="noopener">Prendre mon billet · ' + (next.tarifs.gratuit ? "Gratuit" : next.tarifs.nonAdherente + " €") + '</a><button class="btn btn-ghost light btn-small" data-event="' + next.id + '">Le programme</button>' :
        '<button class="btn btn-gold" data-event="' + next.id + '">Découvrir et s\'inscrire</button>') + "</div>" +
      (next.tarifs.gratuit ? "" : '<p class="next-member" data-next-member></p>');
    var member = $("[data-next-member]", el);
    if (member && window.WB_API) {
      var majMember = function (u) {
        member.innerHTML = !u ? 'Adhérente ? <button class="linkish" data-member-login="' + next.id + '">Connectez-vous</button> pour le tarif préférentiel à ' + next.tarifs.adherente + "&nbsp;€." :
          u.adhesionActive ? 'Votre tarif adhérente : <button class="linkish" data-event="' + next.id + '">' + next.tarifs.adherente + " € →</button>" :
          'Tarif adhérente : ' + next.tarifs.adherente + ' €. <a href="adherer.html">Adhérer</a>';
      };
      majMember(null);
      window.WB_API.surChangement(majMember);
      window.WB_API.charge.then(majMember);
    }
    var timer, tick = function () {
      var ms = Math.max(0, next.start - now());
      var v = { j: Math.floor(ms / 864e5), h: Math.floor(ms / 36e5) % 24, m: Math.floor(ms / 6e4) % 60, s: Math.floor(ms / 1e3) % 60 };
      $$("[data-u]", el).forEach(function (b) { b.textContent = v[b.dataset.u]; });
      if (ms === 0) { clearInterval(timer); var cd = $(".countdown", el); if (cd) cd.outerHTML = '<p class="meta"><strong>C\'est en ce moment !</strong></p>'; }
    };
    timer = setInterval(tick, 1000); tick();
  };

  /* ================= PAGES ================= */
  var pages = {};

  pages.accueil = function () {
    renderNext($("#next-event"));
    fill("#stats", C.chiffres.map(function (c) {
      return '<div class="stat"><b data-count="' + c.valeur + '" data-prefix="' + esc(c.prefixe || "") + '" data-suffix="' + esc(c.suffixe) + '">' + esc(c.prefixe || "") + "0" + esc(c.suffixe) + "</b><span>" + esc(c.label) + "</span></div>";
    }).join(""));
    fill("#gallery", (C.galerie || []).map(function (g, i) {
      return '<button class="reveal ' + esc(g.forme) + '" data-photo="' + i + '" aria-label="Agrandir : ' + esc(g.legende) + '"><img src="' + esc(g.src) + '" alt="' + esc(g.legende) + '" loading="lazy"></button>';
    }).join(""));
    var gal = $("#gallery");
    if (gal) gal.addEventListener("click", function (ev) {
      var b = ev.target.closest("[data-photo]"); if (!b) return;
      var g = C.galerie[+b.dataset.photo];
      openModal('<div class="lightbox"><h2 id="modal-title" class="sr-only">' + esc(g.legende) + '</h2><img src="' + esc(g.src) + '" alt="' + esc(g.legende) + '"><p>' + esc(g.legende) + "</p></div>");
    });
    var actusAccueil = function () {
      var une = NEWS.filter(function (n) { return n.aLaUne; })[0] || NEWS[0];
      if (!une) return;
      fill("#home-featured", '<a class="featured reveal" href="article.html?id=' + encodeURIComponent(une.id) + '">' + newsVisual(une, true) +
        '<div class="featured-body"><p class="news-meta"><span class="pill">À la une</span>' + fmtDate(une.d) + "</p><h3>" + esc(une.titre) + "</h3><p>" + esc(une.resume) + '</p><span class="more">Lire l\'article →</span></div></a>');
      fill("#home-news", NEWS.filter(function (n) { return n !== une; }).slice(0, 3).map(newsCard).join(""));
      observeReveal();
    };
    actusAccueil();
    quandPublications(actusAccueil);
    fill("#home-events", upcoming().slice(0, 3).map(eventCard).join("") || "<p>Le programme de la prochaine saison arrive bientôt.</p>");
  };

  pages.association = function () {
    /* sous-onglets : la partie lue est mise en évidence */
    var liens = $$(".sous-nav a");
    if (liens.length && "IntersectionObserver" in window) {
      var obs = new IntersectionObserver(function (entrees) {
        entrees.forEach(function (en) {
          if (!en.isIntersecting) return;
          liens.forEach(function (l) { l.classList.toggle("actif", l.getAttribute("href") === "#" + en.target.id); });
          var actif = $(".sous-nav a.actif"); if (actif && actif.scrollIntoView) actif.parentNode.scrollLeft = actif.offsetLeft - 16;
        });
      }, { rootMargin: "-140px 0px -55% 0px" });
      liens.forEach(function (l) { var cible = $(l.getAttribute("href")); if (cible) obs.observe(cible); });
    }
    fill("#don-bouton", boutonDon(""));
    fill("#don-fiscal", C.recuFiscal ? "Votre don ouvre droit à un reçu fiscal : 66 % de son montant est déductible de vos impôts, dans la limite de 20 % de vos revenus imposables." : "");
    var equipe = function () {
    /* Conseil d'administration : photo (ou initiales), rôle, mantra si renseigné */
    fill("#conseil", (C.conseil || []).map(function (m) {
      var initials = m.nom.split(" ").map(function (w) { return w.charAt(0); }).join("").slice(0, 2).toUpperCase();
      return '<article class="member reveal"><div class="avatar">' + (m.photo ? '<img src="' + esc(m.photo) + '" alt="' + esc(m.nom) + '">' : "<span>" + esc(initials) + "</span>") + "</div>" +
        "<h3>" + esc(m.nom) + '</h3><p class="role">' + esc(m.role) + "</p>" +
        (m.mantra ? '<blockquote class="mantra">« ' + esc(m.mantra) + " »</blockquote>" : "") +
        (m.bio ? "<p>" + esc(m.bio) + "</p>" : "") + "</article>";
    }).join(""));
    /* Bureau et commissions : la rubrique n'apparaît que lorsqu'elle est remplie dans config.js */
    $("#commissions-section").hidden = !(C.commissions || []).length;
    if ((C.commissions || []).length) {
      fill("#commissions", C.commissions.map(function (c) {
        return '<article class="commission reveal"><h3>' + esc(c.nom) + "</h3>" + (c.mission ? "<p>" + esc(c.mission) + "</p>" : "") +
          (c.responsable ? '<p class="commission-resp"><span>Responsable</span>' + esc(c.responsable) + "</p>" : "") +
          (c.membres && c.membres.length ? '<p class="commission-membres"><span>Membres</span>' + c.membres.map(esc).join(" · ") + "</p>" : "") + "</article>";
      }).join(""));
    }
    observeReveal();
    };
    equipe();
    /* le conseil et les commissions se mettent à jour depuis l'outil de gestion (sinon : config.js) */
    if (window.WB_API && window.WB_API.parametresPublics) window.WB_API.parametresPublics().then(function (p) {
      if (p && p.conseil && p.conseil.length) C.conseil = p.conseil;
      if (p && p.commissions) C.commissions = p.commissions;
      if (p && (p.conseil || p.commissions)) equipe();
    }, function () {});
    fill("#editions", (C.editions || []).map(function (e) {
      return '<article class="edition reveal' + (e.a_venir ? " upcoming" : "") + '"><div class="edition-num">' + esc(e.num) + "<small>" + (e.a_venir ? "À venir · " : "") + esc(e.date) + "</small></div>" +
        "<div><h3>" + esc(e.lieu) + "</h3><p>" + esc(e.texte) + "</p>" + (e.panel ? "<p>" + esc(e.panel) + "</p>" : "") +
        (e.a_venir ? '<a class="btn btn-gold btn-small" href="agenda.html#evenement-conference">Voir le programme</a>' : "") + "</div>" +
        (e.photo ? '<img src="' + esc(e.photo) + '" alt="Conférence Women Business, ' + esc(e.lieu + ", " + e.date) + '" loading="lazy">' : "<div></div>") + "</article>";
    }).join(""));
  };

  pages.partenaires = function () {
    fill("#tiers", (C.sponsoring || []).map(function (t) {
      return '<article class="tier reveal ' + esc(t.cls) + '"><h3>' + esc(t.niveau) + '</h3><p class="tier-price">' + esc(t.prix) + '</p><ul class="perks">' +
        t.avantages.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + '</ul><button class="btn' + (t.cls === "gold" ? "" : " btn-ghost") + ' btn-small" data-tier="' + esc(t.niveau) + '">Choisir</button></article>';
    }).join(""));
    var sel = $("select[name=soutien]");
    sel.innerHTML = (C.sponsoring || []).map(function (t) { return "<option>Formule " + esc(t.niveau + " (" + t.prix + ")") + "</option>"; }).join("") + "<option>Autre / je ne sais pas encore</option>";
    $$("[data-tier]").forEach(function (b) {
      b.addEventListener("click", function () {
        sel.selectedIndex = (C.sponsoring || []).map(function (t) { return t.niveau; }).indexOf(b.dataset.tier);
        $("#demande").scrollIntoView({ behavior: "smooth" });
      });
    });
    /* Logos des partenaires publiés par le bureau */
    if (window.WB_API) window.WB_API.pret.then(function () { return window.WB_API.partenairesPublics(); }).then(function (list) {
      if (!list || !list.length) return;
      fill(".logos", list.map(function (p) {
        var inner = p.logo ? '<img src="' + esc(p.logo) + '" alt="' + esc(p.nom) + '">' : "<b>" + esc(p.nom) + "</b>" + (p.categorie ? "<small>" + esc(p.categorie) + "</small>" : "");
        return p.site ? '<a class="logo-tile" href="' + esc(p.site) + '" target="_blank" rel="noopener">' + inner + "</a>" : '<span class="logo-tile">' + inner + "</span>";
      }).join(""));
    }, function () {});
  };

  pages.adherer = function () {
    fill("#formules", C.formules.map(function (f) {
      return '<article class="plan reveal' + (f.vedette ? " featured-plan" : "") + '">' + (f.vedette ? '<span class="plan-flag">La plus choisie</span>' : "") +
        "<h3>" + esc(f.nom) + '</h3><p class="plan-price"><b>' + esc(f.prix) + "</b> " + esc(f.periode) + '</p><p class="plan-for">' + esc(f.pour) + "</p>" +
        '<ul class="perks">' + f.avantages.map(function (a) { return "<li>" + esc(a) + "</li>"; }).join("") + "</ul>" +
        '<button class="btn' + (f.vedette ? "" : " btn-ghost") + '" data-formule="' + esc(f.nom) + '">Choisir cette formule</button></article>';
    }).join(""));
    var sel = $("#formule-select");
    sel.innerHTML = C.formules.map(function (f) { return "<option>" + esc(f.nom + " · " + f.prix + " " + f.periode) + "</option>"; }).join("");
    $$("[data-formule]").forEach(function (b) {
      b.addEventListener("click", function () {
        var i = C.formules.map(function (f) { return f.nom; }).indexOf(b.dataset.formule);
        sel.selectedIndex = i;
        $("#formulaire").scrollIntoView({ behavior: "smooth" });
        setTimeout(function () { $("#formulaire input").focus({ preventScroll: true }); }, 500);
      });
    });
    if (C.paiementAdhesion) fill("#paiement", '<a class="btn btn-gold" href="' + esc(C.paiementAdhesion) + '" target="_blank" rel="noopener">Payer ma cotisation en ligne</a>');
    fill("#faq", C.faq.map(function (q) { return '<details class="faq-item"><summary>' + esc(q[0]) + "</summary><p>" + esc(q[1]) + "</p></details>"; }).join(""));
  };

  pages.actualites = function () {
    var state = { cat: "Toutes", q: "" };
    var params = new URLSearchParams(location.search);
    var filtres = function () {
      var cats = ["Toutes"].concat(NEWS.map(function (n) { return n.categorie; }).filter(function (c, i, a) { return a.indexOf(c) === i; }));
      if (params.get("categorie") && cats.indexOf(params.get("categorie")) > -1 && state.cat === "Toutes") state.cat = params.get("categorie");
      fill("#news-filters", cats.map(function (c) { return '<button class="chip' + (c === state.cat ? " is-active" : "") + '" data-cat="' + esc(c) + '">' + esc(c) + "</button>"; }).join(""));
    };
    filtres();
    var norm = function (s) { return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, ""); };
    var render = function () {
      var list = NEWS.filter(function (n) {
        return (state.cat === "Toutes" || n.categorie === state.cat) &&
          (!state.q || norm(n.titre + " " + n.resume + " " + n.contenu.join(" ")).indexOf(norm(state.q)) > -1);
      });
      fill("#news-list", list.map(newsCard).join("") || '<p class="empty">Aucun article ne correspond à votre recherche.</p>');
      fill("#news-count", list.length + " article" + (list.length > 1 ? "s" : ""));
      observeReveal();
    };
    $("#news-filters").addEventListener("click", function (ev) {
      var b = ev.target.closest(".chip"); if (!b) return;
      $$("#news-filters .chip").forEach(function (c) { c.classList.toggle("is-active", c === b); });
      state.cat = b.dataset.cat; render();
    });
    $("#news-search").addEventListener("input", function (ev) { state.q = ev.target.value.trim(); render(); });
    render();
    quandPublications(function () { filtres(); render(); });
  };

  pages.article = function () {
    var id = new URLSearchParams(location.search).get("id") || "";
    var n = NEWS.filter(function (x) { return x.id === id; })[0];
    /* publication de l'outil de gestion (id « p12 ») : lue en ligne, éventuellement réservée aux membres */
    if (!n && /^p\d+$/.test(id) && window.WB_API && window.WB_API.publication && !pages.article.charge) {
      pages.article.charge = true;
      fill("#article", '<div class="wrap narrow"><p class="small-muted">Chargement…</p></div>');
      window.WB_API.charge.then(function () { return window.WB_API.publication(id); }).then(function (p) {
        var x = enActu(p); if (!NEWS.some(function (y) { return y.id === x.id; })) NEWS.push(x);
        pages.article(); observeReveal();
      }, function (e) {
        fill("#article", '<div class="wrap narrow"><h1>Publication réservée</h1><p>' + esc(e.message) + '</p><a class="btn" href="espace.html">Me connecter</a> <a class="btn btn-ghost" href="actualites.html">Toutes les actualités</a></div>');
      });
      return;
    }
    if (!n) { fill("#article", '<div class="wrap narrow"><h1>Article introuvable</h1><p>Cet article n\'existe pas ou a été retiré.</p><a class="btn" href="actualites.html">Toutes les actualités</a></div>'); return; }
    document.title = n.titre + " · Women Business";
    var body = "", inList = false;
    n.contenu.forEach(function (l) {
      if (l.indexOf("- ") === 0) { if (!inList) { body += "<ul>"; inList = true; } body += "<li>" + esc(l.slice(2)) + "</li>"; return; }
      if (inList) { body += "</ul>"; inList = false; }
      body += l.indexOf("## ") === 0 ? "<h2>" + esc(l.slice(3)) + "</h2>" : "<p>" + esc(l) + "</p>";
    });
    if (inList) body += "</ul>";
    var ev = n.evenement && findEvent(n.evenement);
    var evBox = ev && !isPast(ev) ? '<aside class="article-event"><p class="eyebrow">Événement lié</p><h3>' + esc(ev.titre) + "</h3><p>" + esc(quand(ev)) + (heureDebut(ev) ? " · " + heureDebut(ev) : "") + '</p><button class="btn" data-event="' + ev.id + '">Voir et s\'inscrire</button></aside>' : "";
    var others = NEWS.filter(function (x) { return x !== n && !x.prive; }).slice(0, 3);
    fill("#article",
      '<div class="wrap narrow"><a class="back" href="actualites.html">← Toutes les actualités</a>' +
      '<p class="news-meta"><a class="pill" href="actualites.html?categorie=' + encodeURIComponent(n.categorie) + '">' + esc(n.categorie) + "</a>" + fmtDate(n.d) + "</p>" +
      "<h1>" + esc(n.titre) + '</h1><p class="lead">' + esc(n.resume) + "</p></div>" +
      '<div class="wrap narrow">' + newsVisual(n, true) + '<div class="prose">' + body + "</div>" + evBox +
      '<div class="share-row"><span>Partager cet article :</span><button class="btn btn-ghost btn-small" data-share-url>Copier le lien</button></div></div>' +
      (others.length ? '<section class="section section-tint"><div class="wrap"><h2>À lire aussi</h2><div class="news-grid">' + others.map(newsCard).join("") + "</div></div></section>" : ""));
  };

  pages.agenda = function () {
    var render = function (filter) {
      fill("#events", EVENTS.filter(function (e) { return filter === "tous" || e.categorie === filter; }).map(eventCard).join(""));
      observeReveal();
    };
    $$(".filters .chip").forEach(function (chip) {
      chip.addEventListener("click", function () {
        $$(".filters .chip").forEach(function (c) { c.classList.remove("is-active"); c.setAttribute("aria-pressed", "false"); });
        chip.classList.add("is-active"); chip.setAttribute("aria-pressed", "true");
        render(chip.dataset.filter);
      });
    });
    render("tous");
    /* Événements organisés par nos partenaires (validés par le bureau) */
    if (API) API.pret.then(function () { return API.evenementsPartenaires(); }).then(function (liste) {
      var zone = $("#partner-events"); if (!zone || !liste.length) return;
      zone.hidden = false;
      fill("#partner-events-list", liste.map(function (ev) {
        var d = new Date(ev.debut + ":00-04:00");
        return '<article class="event partner-event reveal"><div class="event-top"><div class="event-date"><b>' + dayNum(d) + "</b><span>" + MOIS[monthIdx(d)] + '</span></div><span class="event-type">' + esc(ev.partenaire) + "</span></div>" +
          '<div class="event-body"><h3>' + esc(ev.titre) + '</h3><p class="event-sub">' + esc(fmtLong(d)) + " · " + fmtHeure(d) + (ev.lieu ? "<br>" + esc(ev.lieu) : "") + "</p>" +
          (ev.description ? "<p>" + esc(ev.description) + "</p>" : "") +
          '<div class="event-foot"><span>' + (ev.tarif ? "<strong>" + esc(ev.tarif) + "</strong>" : "") + "</span>" + (ev.lien ? '<a href="' + esc(ev.lien) + '" target="_blank" rel="noopener">En savoir plus →</a>' : "") + "</div></div></article>";
      }).join(""));
      observeReveal();
    }, function () {});
    fill("#awards-list", AWARDS.map(function (a) { return '<article class="award reveal"><div class="trophy" aria-hidden="true">★</div><h3>' + esc(a.titre) + "</h3><p>" + esc(a.texte) + "</p></article>"; }).join(""));
    if (location.hash.indexOf("#evenement-") === 0) openEvent(location.hash.replace("#evenement-", ""));
  };

  var renderContactList = function () {
    var items = [];
    if (C.email) items.push('<li><span>E-mail</span><a href="mailto:' + esc(C.email) + '">' + esc(C.email) + "</a></li>");
    if (TELS.length) items.push("<li><span>Téléphone</span>" + TELS.map(telLink).join(" · ") + "</li>");
    if (C.instagram) items.push('<li><span>Instagram</span><a href="' + esc(C.instagram) + '" target="_blank" rel="noopener">' + esc(C.instagramNom || "Suivez-nous") + "</a></li>");
    if (C.adresse) items.push("<li><span>Où nous trouver</span>" + esc(C.adresse) + "</li>");
    fill("#contact-list", items.join(""));
  };
  renderContactList();

  pages.contact = function () {
    var sujet = new URLSearchParams(location.search).get("objet");
    if (sujet) { var s = $("select[name=objet]"); $$("option", s).forEach(function (o, i) { if (o.textContent === sujet) s.selectedIndex = i; }); }
  };

  /* ================= MODALE ================= */
  var modal = $("#modal"), modalContent = $("#modal-content"), lastFocus = null;
  var openModal = function (html) {
    lastFocus = document.activeElement;
    modalContent.innerHTML = html;
    modal.hidden = false;
    document.body.style.overflow = "hidden";
    $(".modal-close", modal).focus();
  };
  var closeModal = function () {
    modal.hidden = true;
    document.body.style.overflow = "";
    if (location.hash.indexOf("#evenement-") === 0) history.replaceState(null, "", location.pathname + location.search);
    if (lastFocus) lastFocus.focus();
  };
  modal.addEventListener("click", function (ev) { if (ev.target.closest("[data-close]")) closeModal(); });
  document.addEventListener("keydown", function (ev) { if (ev.key === "Escape" && !modal.hidden) closeModal(); });

  var eventHtml = function (e) {
    var past = isPast(e), closed = past || e.complet;
    var tarifOptions = e.tarifs.gratuit ? '<option value="gratuit">Gratuit</option>' :
      '<option value="adherente">Adhérente · ' + e.tarifs.adherente + ' €</option><option value="non-adherente">Non-adhérente · ' + e.tarifs.nonAdherente + " €</option>";
    var extra = "";
    if (e.preparer) extra += '<div class="callout"><strong>À préparer :</strong> ' + esc(e.preparer) + "</div>";
    if (e.dressCode) extra += '<div class="callout"><strong>Dress code :</strong> ' + esc(e.dressCode) + "</div>";
    if (e.accessibilite) extra += '<div class="callout"><strong>Accessibilité :</strong> ' + esc(e.accessibilite) + "</div>";
    var inclus = e.tarifs.inclus.charAt(0).toUpperCase() + e.tarifs.inclus.slice(1);
    return '<div class="m-head"><p class="eyebrow">' + esc(e.type) + " · " + esc(quand(e)) + '</p><h2 id="modal-title">' + esc(e.titre) + '</h2><p class="lead">' + esc(e.sousTitre) + ". " + esc(e.accroche) + "</p></div>" +
      '<div class="m-meta">' + (horaire(e) ? "<div><span>Horaire</span>" + esc(horaire(e)) + "</div>" : "") + "<div><span>Lieu" + (e.confirme ? "" : " pressenti") + "</span>" + esc(e.lieu) +
      "</div>" + (e.places ? "<div><span>Places</span>" + e.places + " maximum</div>" : "") + "<div><span>Tarif</span>" + tarifTexte(e) + "</div></div>" +
      '<p class="small-muted">' + esc(inclus) + "." + (e.intervenantes ? " " + esc(e.intervenantes) + "." : past ? "" : " Intervenantes annoncées prochainement.") + "</p>" + extra +
      (e.deroule && e.deroule.length ? '<h3>Au programme</h3><ol class="timeline">' + e.deroule.map(function (d) { return "<li><b>" + esc(d[0]) + "</b>" + esc(d[1]) + "</li>"; }).join("") + "</ol>" : "") +
      (e.offert ? '<div class="callout"><strong>Vous repartez avec :</strong> ' + esc(e.offert) + "</div>" : "") +
      (past ? "" : '<div class="m-actions">' + (e.datePrecise === false ? "" : '<button class="btn btn-ghost btn-small" data-ics="' + e.id + '">＋ Ajouter à mon agenda</button>') + '<button class="btn btn-ghost btn-small" data-share="' + e.id + '">Partager</button></div>') +
      (closed ? '<p class="callout" style="margin-top:20px">' + (past ? "Cet événement est terminé. Merci à toutes les participantes !" : "Complet ! Écrivez-nous pour être sur liste d'attente.") + "</p>" +
        (past ? '<section class="avis-zone"><h3>Avis des participantes</h3><div data-avis="' + e.id + '"><p class="small-muted">Chargement…</p></div></section>' : "") :
      '<section class="ticket"><h3>Billetterie</h3><div class="ticket-row">' +
        '<div class="ticket-opt"><span>' + (e.tarifs.gratuit ? "Entrée" : "Tarif normal") + "</span><b>" + (e.tarifs.gratuit ? "Gratuit" : e.tarifs.nonAdherente + " €") + "</b>" +
          (e.billetterie ? '<a class="btn" href="' + esc(e.billetterie) + '" target="_blank" rel="noopener">' + (e.tarifs.gratuit ? "Réserver ma place" : "Acheter mon billet") + "</a>" : '<p class="small-muted">Billetterie en ligne bientôt ouverte : pré-inscrivez-vous ci-dessous.</p>') + "</div>" +
        (e.tarifs.gratuit ? "" : '<div class="ticket-opt member"><span>Tarif adhérente</span><b>' + e.tarifs.adherente + ' €</b><div data-member-ticket="' + e.id + '"></div></div>') +
      "</div></section>" +
      (e.billetterie ? "" : '<form class="card form m-form" data-form="inscription" novalidate><input type="hidden" name="evenement" value="' + esc(e.titre + " · " + quand(e)) + '"><h3>Je m\'inscris</h3>' +
        '<div class="row2"><label>Prénom<input name="prenom" required autocomplete="given-name"></label><label>Nom<input name="nom" required autocomplete="family-name"></label></div>' +
        '<div class="row2"><label>E-mail<input type="email" name="email" required autocomplete="email"></label><label>Téléphone<input type="tel" name="telephone" autocomplete="tel"></label></div>' +
        '<div class="row2"><label>Tarif<select name="tarif">' + tarifOptions + '</select></label><label>Entreprise<input name="entreprise"></label></div>' +
        '<label>Un besoin particulier (accessibilité, alimentation…) ?<input name="besoins"></label>' +
        rgpd("J'accepte que mes données soient utilisées uniquement pour traiter cette inscription. Des photos sont prises pendant l'événement : je peux le refuser sur place.") +
        '<button class="btn" type="submit">Valider mon inscription</button><p class="form-status" role="status"></p>' +
        '<p class="small-muted" style="margin:0">Votre place est confirmée par e-mail avec les modalités de paiement. Pas encore adhérente ? <a href="adherer.html">Adhérez</a> pour profiter du tarif réduit.</p></form>'));
  };

  /* Tarif adhérente : visible seulement une fois connectée avec une adhésion active */
  var API = window.WB_API;
  var memberTicket = function (e, box) {
    if (!box || !API) return;
    var u = API.utilisateur();
    var loginBtn = function (txt) { return '<button class="btn btn-gold" data-member-login="' + e.id + '">' + txt + "</button>"; };
    if (!u) { box.innerHTML = loginBtn("Me connecter") + '<p class="small-muted">Vous êtes adhérente ? Connectez-vous pour profiter du tarif préférentiel.</p>'; return; }
    if (!u.adhesionActive) {
      box.innerHTML = u.role === "partenaire" ? '<p class="small-muted">Réservé aux adhérentes de l\'association.</p>' :
        u.adhesion === "demande" ? '<p class="small-muted">Votre demande d\'adhésion est en cours de validation : le tarif adhérente s\'affichera ici dès qu\'elle sera active.</p>' :
        '<a class="btn btn-gold" href="adherer.html">Adhérer</a><p class="small-muted">Adhérez pour profiter de ce tarif sur tous nos événements.</p>';
      return;
    }
    box.innerHTML = '<p class="small-muted">Chargement…</p>';
    API.billetterie().then(function (liens) {
      var l = liens[e.id];
      box.innerHTML = l ? '<a class="btn btn-gold" href="' + esc(l.lien) + '" target="_blank" rel="noopener">Acheter au tarif adhérente</a>' + (l.code ? '<p class="small-muted">Code à saisir sur la billetterie : <code class="code">' + esc(l.code) + "</code></p>" : "") :
        '<p class="small-muted">Bonjour ' + esc(u.prenom) + ' ! Le lien au tarif adhérente sera disponible ici dès l\'ouverture de la billetterie.</p>';
    }, function () { box.innerHTML = '<p class="small-muted">Impossible de charger votre tarif. Réessayez dans un instant.</p>'; });
  };
  document.addEventListener("click", function (ev) {
    var b = ev.target.closest("[data-member-login]"); if (!b || !window.WB.openAccount) return;
    var id = b.dataset.memberLogin;
    window.WB.openAccount("connexion", { intro: "Connectez-vous pour voir votre tarif adhérente.", apres: function () { openEvent(id); } });
  });

  var openEvent = function (id) {
    var e = findEvent(id); if (!e) return;
    openModal(eventHtml(e));
    var box = $("[data-member-ticket]", modalContent);
    if (box && API) API.charge.then(function () { memberTicket(e, box); });
    var zoneAvis = $("[data-avis]", modalContent);
    if (zoneAvis && API) API.pret.then(function () { return API.avisEvenement(e.id); }).then(function (r) {
      var etoiles = function (n) { return '<span class="stars" aria-label="' + n + ' sur 5">' + "★★★★★".slice(0, n) + '<span class="off">' + "★★★★★".slice(n) + "</span></span>"; };
      zoneAvis.innerHTML = (r.avis.length ? '<p class="avis-moyenne">' + etoiles(Math.round(r.moyenne)) + " <b>" + String(r.moyenne).replace(".", ",") + "/5</b> · " + r.avis.length + " avis</p>" +
        r.avis.map(function (a) { return '<blockquote class="avis">' + etoiles(a.note) + (a.commentaire ? "<p>" + esc(a.commentaire) + "</p>" : "") + "<cite>" + esc(a.auteur) + "</cite></blockquote>"; }).join("") :
        '<p class="small-muted">Pas encore d\'avis sur cet événement.</p>') +
        '<p class="small-muted">Vous y étiez ? <a href="espace.html#achats">Donnez votre avis depuis votre espace</a>.</p>';
    }, function () { zoneAvis.innerHTML = '<p class="small-muted">Avis indisponibles pour le moment.</p>'; });
    if (PAGE === "agenda") history.replaceState(null, "", "#evenement-" + id);
  };

  var formsHtml = {
    candidature: '<h2 id="modal-title">Proposer une candidate aux <em>Awards</em></h2><p>Parlez-nous d\'une entrepreneure guadeloupéenne qui mérite un trophée. Vous pouvez aussi proposer votre propre candidature.</p>' +
      '<form class="form" data-form="candidature" novalidate><label>Nom de la candidate<input name="candidate" required></label><label>Entreprise et activité<input name="entreprise" required></label>' +
      '<label>Trophée visé<select name="trophee">' + AWARDS.map(function (a) { return "<option>" + esc(a.titre) + "</option>"; }).join("") + "</select></label>" +
      '<label>Pourquoi elle ?<textarea name="message" rows="4" required></textarea></label><div class="row2"><label>Votre nom<input name="nom" required></label><label>Votre e-mail<input type="email" name="email" required></label></div>' +
      rgpd("J'accepte que ces informations soient utilisées pour la sélection des Women Business Awards.") + '<button class="btn" type="submit">Envoyer la proposition</button><p class="form-status" role="status"></p></form>',
    mentions: '<h2 id="modal-title">Mentions légales</h2><p><strong>Éditeur :</strong> association Women Business, association loi 1901' + (C.siret ? " (" + esc(C.siret) + ")" : "") + ", " + esc(C.adresse) + ". Contact : " + esc(C.email) + ".</p>" +
      "<p><strong>Données personnelles :</strong> les informations envoyées par les formulaires servent uniquement à traiter votre demande (inscription, adhésion, contact, partenariat, lettre d'information). Elles ne sont ni vendues ni cédées, et sont conservées le temps nécessaire. Vous pouvez demander leur consultation, leur correction ou leur suppression en écrivant à " + esc(C.email) + ".</p>" +
      "<p><strong>Espace membres et annuaire :</strong> votre compte est hébergé par l'association. Votre fiche n'apparaît dans l'annuaire des membres qu'avec votre accord explicite, n'est visible que des adhérentes, et peut être retirée à tout moment depuis Mon espace. Vous pouvez supprimer votre compte vous-même à tout moment.</p>" +
      "<p><strong>Droit à l'image :</strong> des photos et vidéos sont prises pendant les événements pour nos réseaux. Vous pouvez le refuser à l'accueil de chaque événement.</p><p><strong>Cookies :</strong> ce site n'utilise aucun cookie de suivi.</p>"
  };

  /* ---------- Agenda (.ics) et partage ---------- */
  var icsDate = function (d) { return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, ""); };
  var downloadIcs = function (id) {
    var e = findEvent(id), clean = function (s) { return String(s).replace(/([,;\\])/g, "\\$1"); };
    var ics = ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//Women Business//Agenda//FR", "BEGIN:VEVENT", "UID:" + e.id + "@womenbusiness", "DTSTAMP:" + icsDate(new Date()),
      "DTSTART:" + icsDate(e.start), "DTEND:" + icsDate(e.end), "SUMMARY:" + clean("Women Business · " + e.titre), "LOCATION:" + clean(e.lieu + ", Guadeloupe"),
      "DESCRIPTION:" + clean(e.sousTitre + ". " + e.accroche), "END:VEVENT", "END:VCALENDAR"].join("\r\n");
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics], { type: "text/calendar" }));
    a.download = "women-business-" + e.id + ".ics";
    document.body.appendChild(a); a.click(); a.remove();
  };
  var share = function (url, title, text, btn) {
    if (navigator.share) { navigator.share({ title: title, text: text, url: url }).catch(function () {}); return; }
    var label = btn.textContent, done = function () { btn.textContent = "Lien copié ✓"; setTimeout(function () { btn.textContent = label; }, 2000); };
    if (navigator.clipboard) navigator.clipboard.writeText(url).then(done, function () { prompt("Copiez ce lien :", url); });
    else prompt("Copiez ce lien :", url);
  };

  document.addEventListener("click", function (ev) {
    var t;
    if ((t = ev.target.closest("[data-event]"))) { ev.preventDefault(); openEvent(t.dataset.event); }
    else if ((t = ev.target.closest("[data-open-form]"))) { ev.preventDefault(); openModal(formsHtml[t.dataset.openForm]); }
    else if ((t = ev.target.closest("[data-ics]"))) downloadIcs(t.dataset.ics);
    else if ((t = ev.target.closest("[data-share]"))) { var e = findEvent(t.dataset.share); share(location.origin + location.pathname.replace(/[^/]*$/, "") + "agenda.html#evenement-" + e.id, "Women Business · " + e.titre, e.accroche, t); }
    else if ((t = ev.target.closest("[data-share-url]"))) share(location.href, document.title, "", t);
  });

  /* ================= FORMULAIRES ================= */
  var SUJETS = { adhesion: "Demande d'adhésion", contact: "Message depuis le site", inscription: "Inscription", candidature: "Candidature Awards", partenariat: "Demande de partenariat", newsletter: "Inscription à la lettre d'information" };
  var MERCI = { inscription: "Merci ! Votre demande d'inscription est envoyée. Vous recevrez une confirmation par e-mail.", adhesion: "Bienvenue ! Votre demande d'adhésion est envoyée, nous vous écrivons très vite avec les modalités de paiement.", newsletter: "C'est noté, à très vite dans votre boîte mail !" };
  document.addEventListener("submit", function (ev) {
    var form = ev.target.closest("form[data-form]");
    if (!form) return;
    ev.preventDefault();
    var status = $(".form-status", form), ok = true;
    $$("input, textarea, select", form).forEach(function (f) { var bad = !f.checkValidity(); f.classList.toggle("invalid", bad); if (bad) ok = false; });
    if (!ok) { status.className = "form-status err"; status.textContent = form.dataset.form === "newsletter" ? "Indiquez une adresse e-mail valide." : "Merci de compléter les champs obligatoires (et la case de consentement)."; return; }

    var fd = new FormData(form), type = form.dataset.form;
    var plain = {}; fd.forEach(function (v, k) { plain[k] = v; });
    document.dispatchEvent(new CustomEvent("wb:form", { detail: { type: type, data: plain } }));
    var sujet = SUJETS[type] + (fd.get("evenement") ? " · " + fd.get("evenement") : "");
    fd.append("_subject", "[Site Women Business] " + sujet);
    var btn = $("button[type=submit]", form);
    var success = function () { status.className = "form-status ok"; status.textContent = MERCI[type] || "Merci ! Votre message est envoyé, nous revenons vers vous très vite."; form.reset(); btn.disabled = false; };

    /* site en ligne : la demande est enregistrée et le bureau la retrouve dans Mon espace › Messages reçus */
    if (window.WB_API && window.WB_API.mode === "supabase") {
      btn.disabled = true; status.className = "form-status"; status.textContent = "Envoi en cours…";
      var donnees = {}; fd.forEach(function (v, k) { if (k !== "rgpd" && k !== "_subject" && typeof v === "string") donnees[k] = v; });
      window.WB_API.envoyerDemande(type, donnees).then(function () {
        success();
        if (C.formspree) fetch(C.formspree, { method: "POST", body: fd, headers: { Accept: "application/json" } }).catch(function () {}); // copie par e-mail, si configurée
      }, function (e) { btn.disabled = false; status.className = "form-status err"; status.textContent = e.message + " Vous pouvez aussi écrire à " + C.email + "."; });
    } else if (C.formspree) {
      btn.disabled = true; status.className = "form-status"; status.textContent = "Envoi en cours…";
      fetch(C.formspree, { method: "POST", body: fd, headers: { Accept: "application/json" } })
        .then(function (r) { if (!r.ok) throw new Error(); success(); })
        .catch(function () { btn.disabled = false; status.className = "form-status err"; status.textContent = "L'envoi a échoué. Écrivez-nous directement à " + C.email + "."; });
    } else {
      var lines = [];
      fd.forEach(function (v, k) { if (k !== "rgpd" && k !== "_subject" && v) lines.push(k.charAt(0).toUpperCase() + k.slice(1) + " : " + v); });
      location.href = "mailto:" + C.email + "?subject=" + encodeURIComponent(sujet) + "&body=" + encodeURIComponent(lines.join("\n"));
      status.className = "form-status ok";
      status.textContent = "Votre messagerie s'ouvre avec votre demande pré-remplie : il ne reste qu'à l'envoyer.";
    }
  });

  /* ================= NAVIGATION ET ANIMATIONS ================= */
  var burger = $(".burger"), nav = $("#nav"), header = $(".site-header");
  burger.addEventListener("click", function () { var open = nav.classList.toggle("open"); burger.setAttribute("aria-expanded", open); });

  /* Passe en menu burger dès que le menu complet ne tient pas sur une ligne
     (quel que soit le navigateur, la police ou la taille du texte choisie). */
  var root = document.documentElement, inner = $(".header-inner");
  var fitNav = function () {
    var was = root.classList.contains("compact");
    nav.style.transition = "none"; /* pas de glissement visible pendant la mesure */
    root.classList.remove("compact");
    var tooWide = inner.scrollWidth > inner.clientWidth + 1;
    if (tooWide) root.classList.add("compact");
    else if (was) { nav.classList.remove("open"); burger.setAttribute("aria-expanded", "false"); }
    void nav.offsetWidth;
    nav.style.transition = "";
  };
  var fitTimer, refit = function () { clearTimeout(fitTimer); fitTimer = setTimeout(fitNav, 60); };
  window.addEventListener("resize", refit);
  window.addEventListener("load", fitNav);
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitNav);
  /* Taille du texte (html) et police lisible (body) changent la largeur du menu */
  var styleKey = function () { return root.className.replace(/\bcompact\b/g, "").trim() + "|" + document.body.className; };
  var lastKey = styleKey();
  if (window.MutationObserver) {
    var mo = new MutationObserver(function () { var k = styleKey(); if (k !== lastKey) { lastKey = k; refit(); } });
    mo.observe(root, { attributes: true, attributeFilter: ["class"] });
    mo.observe(document.body, { attributes: true, attributeFilter: ["class"] });
  }
  fitNav();
  window.addEventListener("scroll", function () { header.classList.toggle("scrolled", window.scrollY > 10); }, { passive: true });

  var countUp = function (el) {
    var target = +el.dataset.count, suf = el.dataset.suffix, pre = el.dataset.prefix || "", t0 = null;
    var step = function (t) { if (!t0) t0 = t; var p = Math.min((t - t0) / 1200, 1); el.textContent = pre + Math.round(target * (1 - Math.pow(1 - p, 3))).toLocaleString("fr-FR") + suf; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  var revealObs = "IntersectionObserver" in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (en) {
      if (!en.isIntersecting) return;
      en.target.classList.add("visible");
      $$("[data-count]", en.target).forEach(countUp);
      revealObs.unobserve(en.target);
    });
  }, { threshold: 0.12 }) : null;
  function observeReveal() { $$(".reveal:not(.visible)").forEach(function (el) { if (revealObs) revealObs.observe(el); else el.classList.add("visible"); }); }

  /* les pages s'affichent une fois l'agenda à jour (js/events.js + modifications de l'outil de gestion) */
  var agendaPret = (window.WB_API && window.WB_API.agendaPret ? window.WB_API.agendaPret : Promise.resolve()).then(datesEvenements, function () {});
  agendaPret.then(function () {
    try { if (pages[PAGE]) pages[PAGE](); } catch (e) { console.error(e); }
    observeReveal();
  });

  /* API utilisée par extras.js (accessibilité, compte, Women'IA) */
  window.WB = { openModal: openModal, closeModal: closeModal, openEvent: openEvent, findEvent: findEvent, upcoming: upcoming,
    fmtLong: fmtLong, fmtHeure: fmtHeure, quand: quand, horaire: horaire, fmtDate: fmtDate, tarifTexte: tarifTexte, esc: esc, isPast: isPast, agendaPret: agendaPret };
})();
