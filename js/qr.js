/* =========================================================
   QR CODES — carte d'adhérente et billets
   Dessin : js/vendor/qrcode.js (qrcode-generator, licence MIT)
   Lecture caméra : js/vendor/jsQR.js (licence Apache 2.0), chargé à la demande
   ========================================================= */
(function () {
  "use strict";
  /* Adresse de la page de vérification, dans le même dossier que la page actuelle */
  var base = function () { return location.href.replace(/[#?].*$/, "").replace(/[^/]*$/, ""); };
  var lien = function (type, jeton) { return base() + "verifier.html#" + (type === "billet" ? "b=" : "c=") + jeton; };

  /* QR code en SVG : net à toutes les tailles, imprimable, et lisible même avec la luminosité basse */
  var svg = function (texte, titre) {
    var qr = window.qrcode(0, "M");
    qr.addData(texte); qr.make();
    var n = qr.getModuleCount(), m = 4, t = n + 2 * m, d = "";
    for (var y = 0; y < n; y++) for (var x = 0; x < n; x++) if (qr.isDark(y, x)) d += "M" + (x + m) + " " + (y + m) + "h1v1h-1z";
    return '<svg xmlns="http://www.w3.org/2000/svg" class="qr" viewBox="0 0 ' + t + " " + t + '" role="img" aria-label="' + String(titre || "QR code").replace(/"/g, "&quot;") + '" shape-rendering="crispEdges">' +
      '<rect width="' + t + '" height="' + t + '" fill="#fff"/><path d="' + d + '" fill="#2a171c"/></svg>';
  };

  /* Retrouve le jeton d'un QR code scanné : lien complet du site, ou jeton seul tapé à la main */
  var lire = function (texte) {
    texte = String(texte || "").trim();
    var m = texte.match(/[#?&]([bc])=([a-f0-9]{32})/i);
    if (m) return { type: m[1].toLowerCase() === "b" ? "billet" : "carte", jeton: m[2].toLowerCase() };
    if (/^[a-f0-9]{32}$/i.test(texte)) return { type: "billet", jeton: texte.toLowerCase() };
    return null;
  };

  /* Chargement de la bibliothèque de lecture seulement quand le bureau ouvre le scanner */
  var lecteur = null;
  var chargerLecteur = function () {
    if (window.jsQR) return Promise.resolve(window.jsQR);
    if (lecteur) return lecteur;
    lecteur = new Promise(function (ok, ko) {
      var s = document.createElement("script");
      s.src = "js/vendor/jsQR.js";
      s.onload = function () { ok(window.jsQR); };
      s.onerror = function () { lecteur = null; ko(new Error("Lecteur de QR code indisponible.")); };
      document.head.appendChild(s);
    });
    return lecteur;
  };

  /* Scanner : vidéo de la caméra arrière + lecture d'une image sur deux.
     Renvoie une fonction arreter(). surCode(texte) est appelé à chaque QR code lu. */
  var scanner = function (video, surCode, surErreur) {
    var flux = null, actif = true, canvas = document.createElement("canvas"), ctx = canvas.getContext("2d", { willReadFrequently: true }), tour = 0;
    var boucle = function () {
      if (!actif) return;
      if (video.readyState >= 2 && (tour++ % 2 === 0)) {
        var w = video.videoWidth, h = video.videoHeight, k = Math.min(1, 640 / Math.max(w, h));
        canvas.width = Math.round(w * k); canvas.height = Math.round(h * k);
        ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
        var code = window.jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: "dontInvert" });
        if (code && code.data) surCode(code.data);
      }
      requestAnimationFrame(boucle);
    };
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { surErreur(new Error("Ce navigateur ne permet pas d'utiliser la caméra. Saisissez le code à la main.")); return function () {}; }
    chargerLecteur().then(function () {
      return navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
    }).then(function (f) {
      if (!actif) { f.getTracks().forEach(function (t) { t.stop(); }); return; }
      flux = f; video.srcObject = f; video.setAttribute("playsinline", ""); video.muted = true;
      return video.play().then(boucle);
    }).catch(function (e) {
      surErreur(e && e.name === "NotAllowedError" ? new Error("Accès à la caméra refusé. Autorisez-le dans les réglages du navigateur, ou saisissez le code à la main.") : e);
    });
    return function () { actif = false; if (flux) flux.getTracks().forEach(function (t) { t.stop(); }); video.srcObject = null; };
  };

  window.WB_QR = { lien: lien, svg: svg, lire: lire, scanner: scanner };
})();
