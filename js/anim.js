/* Women Business · animations du site (bulles, mots qui défilent, bandeau,
   barre de lecture, apparitions en cascade, effet 3D sur les cartes).
   Tout s'arrête si la visiteuse active « Sans animation » (accessibilité)
   ou si son appareil demande de réduire les mouvements. */
(function () {
  "use strict";
  var C = window.WB_CONFIG || {};
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia ? window.matchMedia("(prefers-reduced-motion: reduce)") : { matches: false };
  var calme = function () { return reduced.matches || document.body.classList.contains("sans-anim"); };
  var esc = function (s) { return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };

  /* 1. Barre de progression de lecture en haut de page */
  var bar = document.createElement("div");
  bar.className = "read-bar";
  bar.setAttribute("aria-hidden", "true");
  document.body.appendChild(bar);
  var ticking = false;
  var onScroll = function () {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(function () {
      var h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.transform = "scaleX(" + (h > 0 ? Math.min(window.scrollY / h, 1) : 0) + ")";
      ticking = false;
    });
  };
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* 2. Bulles flottantes dans les bandeaux de haut de page */
  $$(".hero, .page-hero").forEach(function (h) {
    var d = document.createElement("div");
    d.className = "blobs";
    d.setAttribute("aria-hidden", "true");
    d.innerHTML = "<i></i><i></i><i></i><i></i>";
    h.insertBefore(d, h.firstChild);
  });

  /* 3. Accueil : mots qui défilent dans le titre */
  var rot = $(".rot");
  if (rot) {
    var words = $$("span", rot), cur = 0;
    /* la largeur suit le mot affiché : pas de grand blanc avant « ensemble » */
    var fitRot = function () { rot.style.width = calme() ? "" : words[cur].getBoundingClientRect().width + "px"; };
    if (words.length > 1) {
      words[0].classList.add("on");
      fitRot();
      window.addEventListener("resize", fitRot);
      if (document.fonts && document.fonts.ready) document.fonts.ready.then(fitRot);
      setInterval(function () {
        if (calme() || document.hidden) return;
        var prev = words[cur];
        cur = (cur + 1) % words.length;
        prev.classList.remove("on");
        prev.classList.add("off");
        words[cur].classList.remove("off");
        words[cur].classList.add("on");
        fitRot();
        setTimeout(function () { prev.classList.remove("off"); }, 600);
      }, 2600);
    }
  }

  /* 4. Accueil : pastilles flottantes sur la photo */
  var photo = $(".hero-photo");
  if (photo) {
    var b1 = document.createElement("div");
    b1.className = "float-badge fb-1";
    b1.setAttribute("aria-hidden", "true");
    b1.innerHTML = '<span class="pulse-dot"></span><span><small>Depuis le</small><b>' + esc(C.fondation || "27 mai 2024") + "</b></span>";
    photo.appendChild(b1);
    if (C.instagram) {
      var b2 = document.createElement("a");
      b2.className = "float-badge fb-2";
      b2.href = C.instagram;
      b2.target = "_blank";
      b2.rel = "noopener";
      b2.setAttribute("aria-label", "Suivre Women Business sur Instagram");
      b2.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none"/></svg><span><small>Suivez-nous</small><b>' + esc(C.instagramNom || "Instagram") + "</b></span>";
      photo.appendChild(b2);
    }
  }

  /* 5. Apparitions en cascade dans les grilles */
  var stagger = function () {
    $$(".reveal:not([data-stag])").forEach(function (el) {
      el.setAttribute("data-stag", "");
      var p = el.parentElement, sibs = p ? $$(":scope > .reveal", p) : [el];
      var i = sibs.indexOf(el);
      if (sibs.length > 1 && i > 0) el.style.transitionDelay = Math.min(i, 6) * 90 + "ms";
    });
  };
  stagger();
  if (window.MutationObserver) {
    var mainEl = $("main");
    if (mainEl) new MutationObserver(function () { stagger(); }).observe(mainEl, { childList: true, subtree: true });
  }
  /* une fois apparu, on retire le délai pour que le survol reste vif */
  document.addEventListener("transitionend", function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains("reveal") && t.classList.contains("visible")) t.style.transitionDelay = "";
  });

  /* 6. Effet 3D léger au survol des cartes (souris uniquement) */
  var fine = window.matchMedia && window.matchMedia("(hover: hover) and (pointer: fine)").matches;
  if (fine) {
    var sel = ".pillar, .news-card, .event, .tier, .plan, .award, .next-card";
    document.addEventListener("mousemove", function (e) {
      if (calme()) return;
      var card = e.target.closest && e.target.closest(sel);
      if (!card || card.closest(".modal")) return;
      var r = card.getBoundingClientRect();
      var x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      card.style.setProperty("--rx", (-y * 5).toFixed(2) + "deg");
      card.style.setProperty("--ry", (x * 6).toFixed(2) + "deg");
      card.style.setProperty("--mx", ((x + 0.5) * 100).toFixed(1) + "%");
      card.style.setProperty("--my", ((y + 0.5) * 100).toFixed(1) + "%");
      card.classList.add("tilt");
    });
    document.addEventListener("mouseout", function (e) {
      var card = e.target.closest && e.target.closest(sel);
      if (card && !card.contains(e.relatedTarget)) {
        card.classList.remove("tilt");
        card.style.removeProperty("--rx");
        card.style.removeProperty("--ry");
      }
    });
  }

  /* 7. Bouton « retour en haut » */
  var up = document.createElement("button");
  up.className = "to-top";
  up.type = "button";
  up.setAttribute("aria-label", "Revenir en haut de la page");
  up.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 14l6-6 6 6"/></svg>';
  up.addEventListener("click", function () { window.scrollTo({ top: 0, behavior: calme() ? "auto" : "smooth" }); });
  document.body.appendChild(up);
  window.addEventListener("scroll", function () { up.classList.toggle("show", window.scrollY > 700); }, { passive: true });
})();
