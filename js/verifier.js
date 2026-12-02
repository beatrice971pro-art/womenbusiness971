/* =========================================================
   VÉRIFICATION D'UNE CARTE D'ADHÉRENTE OU D'UN BILLET (QR code scanné)
   Le jeton est après le # de l'adresse : il n'apparaît pas dans les
   journaux des serveurs ni dans les liens partagés par erreur.
   ========================================================= */
(function () {
  "use strict";
  var API = window.WB_API, WB = window.WB, zone = document.getElementById("verif");
  if (!API || !zone) return;
  var esc = WB.esc;
  var dateFr = function (iso) { return new Date(iso + "T12:00:00").toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" }); };
  var carte = function (etat, titre, lignes) {
    zone.className = "verif " + etat;
    zone.innerHTML = '<div class="verif-icone" aria-hidden="true">' + (etat === "ok" ? "✓" : etat === "attention" ? "!" : "✕") + "</div><h1>" + titre + "</h1>" + lignes.map(function (l) { return "<p>" + l + "</p>"; }).join("");
  };
  var verifier = function () {
  var m = location.hash.match(/([bc])=([a-f0-9]{32})/i);
  if (!m) { carte("non", "QR code non reconnu", ["Ce lien ne correspond à aucune carte ni aucun billet Women Business."]); return; }
  var type = m[1].toLowerCase() === "b" ? "billet" : "carte";
  zone.className = "verif"; zone.innerHTML = '<p class="small-muted">Vérification en cours…</p>';
  API.pret.then(function () { return API.verifier(type, m[2].toLowerCase()); }).then(function (r) {
    document.title = (type === "carte" ? "Carte d'adhérente" : "Billet") + " · Women Business";
    if (!r.trouve) return carte("non", type === "carte" ? "Carte inconnue" : "Billet inconnu", [type === "carte" ? "Cette carte n'existe pas ou a été remplacée par une nouvelle." : "Ce billet n'existe pas ou a été annulé."]);
    if (type === "carte") {
      return r.valide ?
        carte("ok", "Adhérente Women Business", ["<b>" + esc(r.nom) + "</b>", r.fin ? "Adhésion valable jusqu'au " + esc(dateFr(r.fin)) : "Adhésion valable", '<span class="small-muted">Partenaires : appliquez l\'avantage prévu pour les adhérentes.</span>']) :
        carte("non", "Adhésion terminée", ["<b>" + esc(r.nom) + "</b>", r.fin ? "Adhésion terminée le " + esc(dateFr(r.fin)) : "Pas d'adhésion en cours", '<span class="small-muted">L\'avantage adhérente ne s\'applique pas.</span>']);
    }
    var quand = r.debut ? WB.fmtLong(new Date(r.debut + ":00-04:00")) : "";
    if (r.presence === "presente") return carte("attention", "Billet déjà utilisé", ["<b>" + esc(r.titre) + "</b>", esc(quand), r.nom ? esc(r.nom) + " a déjà été accueillie." : "Ce billet a déjà été scanné à l'entrée."]);
    if (r.passe) return carte("attention", "Événement terminé", ["<b>" + esc(r.titre) + "</b>", esc(quand)]);
    carte("ok", "Billet valable", ["<b>" + esc(r.titre) + "</b>", esc(quand), r.nom ? esc(r.nom) : "", '<span class="small-muted">À l\'entrée, le bureau scanne ce billet depuis Mon espace pour enregistrer la présence.</span>']);
  }, function (e) { carte("non", "Vérification impossible", [esc(e.message)]); });
  };
  verifier();
  /* un second QR code scanné dans le même onglet ne change que la fin de l'adresse : on revérifie */
  window.addEventListener("hashchange", verifier);
})();
