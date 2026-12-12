/* =========================================================
   BASE DE DONNÉES (Supabase, projet partagé « sites-clients », espace « wb »)

   Tant que supabaseUrl / supabaseKey sont vides dans js/config.js, le site
   fonctionne comme avant : comptes gardés dans le navigateur, formulaires
   envoyés par Formspree ou par e-mail.
   Une fois les clés collées : comptes, adhésions et formulaires sont
   enregistrés en ligne, et le bureau les retrouve dans espace-bureau.html.
   ========================================================= */
(function () {
  "use strict";
  var C = window.WB_CONFIG || {};
  var enligne = !!(C.supabaseUrl && C.supabaseKey);
  var dossier = (document.currentScript && document.currentScript.src || "").replace(/[^/]*$/, "");

  var store = {
    get: function (k, d) { try { var v = localStorage.getItem("wb_" + k); return v ? JSON.parse(v) : d; } catch (e) { return d; } },
    set: function (k, v) { try { localStorage.setItem("wb_" + k, JSON.stringify(v)); } catch (e) {} },
    del: function (k) { try { localStorage.removeItem("wb_" + k); } catch (e) {} }
  };
  var aujourdhui = function (d) { return (d ? new Date(d) : new Date()).toLocaleDateString("fr-FR"); };
  var CHAMPS = ["prenom", "nom", "email", "telephone", "entreprise"];
  var propre = function (d) { var o = {}; CHAMPS.forEach(function (k) { if (d[k] != null) o[k] = String(d[k]).trim().slice(0, 120); }); return o; };

  /* ---------- Mode navigateur (sans base de données) ---------- */
  var local = {
    enligne: false,
    pret: Promise.resolve(),
    session: function () { return Promise.resolve(store.get("compte", null)); },
    creer: function (d) {
      var u = Object.assign({ inscriptions: [], adhesion: "non" }, propre(d));
      store.set("compte", u); store.set("compte_archive", u);
      return Promise.resolve(u);
    },
    connecter: function (email) {
      var saved = store.get("compte_archive", null);
      var u = saved && saved.email === email ? saved : { prenom: email.split("@")[0], nom: "", email: email, inscriptions: [], adhesion: "non" };
      store.set("compte", u); store.set("compte_archive", u);
      return Promise.resolve(u);
    },
    enregistrer: function (u, d) { Object.assign(u, propre(d)); store.set("compte", u); store.set("compte_archive", u); return Promise.resolve(u); },
    deconnecter: function () { store.del("compte"); return Promise.resolve(); },
    supprimer: function () { store.del("compte"); store.del("compte_archive"); return Promise.resolve(); },
    oubli: function () { return Promise.reject(new Error("indisponible")); },
    nouveauMdp: function () { return Promise.reject(new Error("indisponible")); },
    /* les formulaires alimentent le compte gardé dans le navigateur */
    noter: function (type, data) {
      var u = store.get("compte", null); if (!u) return;
      if (type === "inscription") (u.inscriptions = u.inscriptions || []).push({ evenement: data.evenement, le: aujourdhui() });
      if (type === "adhesion" && u.adhesion !== "active") u.adhesion = "demande";
      store.set("compte", u); store.set("compte_archive", u);
    },
    envoyer: function () { return Promise.resolve(false); },  // false = pas enregistré en ligne
    surRecuperation: function () {}
  };

  if (!enligne) { window.WBDB = local; return; }

  /* ---------- Mode en ligne ---------- */
  var sb = null, recup = [], dejaRecup = false;
  var pret = new Promise(function (ok, ko) {
    var go = function () {
      sb = window.supabase.createClient(C.supabaseUrl, C.supabaseKey, { db: { schema: C.schema || "wb" }, auth: { storageKey: "wb-auth" } });
      sb.auth.onAuthStateChange(function (ev) { if (ev === "PASSWORD_RECOVERY") { dejaRecup = true; recup.forEach(function (f) { f(); }); } });
      ok();
    };
    if (window.supabase && window.supabase.createClient) return go();
    var s = document.createElement("script");
    s.src = dossier + "supabase.js";
    s.onload = go; s.onerror = function () { ko(new Error("Service en ligne injoignable")); };
    document.head.appendChild(s);
  });
  var verif = function (r) { if (r.error) throw r.error; return r.data; };
  var uid = function () { return sb.auth.getSession().then(function (r) { var s = r.data && r.data.session; return s ? s.user : null; }); };

  /* Lit la fiche membre et les inscriptions ; crée la fiche si le compte vient d'un autre site du projet */
  var charger = function (u) {
    if (!u) return Promise.resolve(null);
    return sb.from("membres").select("prenom,nom,email,telephone,entreprise,adhesion,formule").eq("user_id", u.id).maybeSingle().then(verif)
      .then(function (m) {
        if (m) return m;
        var meta = u.user_metadata || {};
        var fiche = { user_id: u.id, prenom: meta.prenom || "", nom: meta.nom || "", email: u.email || "", telephone: meta.telephone || "", entreprise: meta.entreprise || "" };
        return sb.from("membres").insert(fiche).then(verif).then(function () { return Object.assign({ adhesion: "non", formule: "" }, fiche); });
      })
      .then(function (m) {
        return sb.from("demandes").select("evenement,cree_le").eq("type", "inscription").eq("user_id", u.id).order("cree_le").then(verif).then(function (rows) {
          var o = { id: u.id, prenom: m.prenom, nom: m.nom, email: m.email || u.email, telephone: m.telephone, entreprise: m.entreprise, adhesion: m.adhesion, formule: m.formule };
          o.inscriptions = (rows || []).map(function (r) { return { evenement: r.evenement, le: aujourdhui(r.cree_le) }; });
          return o;
        });
      });
  };
  var francais = function (e) {
    var m = String(e && (e.message || e.error_description) || e || "");
    if (/invalid login|invalid credentials/i.test(m)) return "E-mail ou mot de passe incorrect.";
    if (/not confirmed/i.test(m)) return "Votre adresse n'est pas encore confirmée : cliquez sur le lien reçu par e-mail.";
    if (/already registered|already been registered|user already exists/i.test(m)) return "Un compte existe déjà avec cet e-mail : connectez-vous (ou « Mot de passe oublié »).";
    if (/password.*(6|8|characters|short|weak)/i.test(m)) return "Mot de passe trop court ou trop simple (8 caractères minimum).";
    if (/signups? not allowed|signup is disabled/i.test(m)) return "La création de compte n'est pas encore ouverte. Écrivez-nous à " + C.email + ".";
    if (/rate limit|too many/i.test(m)) return "Trop de tentatives : réessayez dans quelques minutes.";
    if (/fetch|network|injoignable/i.test(m)) return "Pas de connexion au service en ligne. Vérifiez Internet et réessayez.";
    return "Une erreur est survenue (" + m + "). Réessayez ou écrivez-nous à " + C.email + ".";
  };
  var retour = function () { return location.origin + location.pathname; };

  window.WBDB = {
    enligne: true,
    pret: pret,
    client: function () { return pret.then(function () { return sb; }); },
    francais: francais,
    session: function () { return pret.then(uid).then(charger); },
    creer: function (d, mdp) {
      var p = propre(d);
      return pret.then(function () {
        return sb.auth.signUp({ email: p.email, password: mdp, options: { emailRedirectTo: retour(), data: Object.assign({ site: "wb" }, p) } });
      }).then(verif).then(function (r) {
        if (!r.session) return { aConfirmer: true };   // confirmation par e-mail activée dans Supabase
        return charger(r.user);
      });
    },
    connecter: function (email, mdp) {
      return pret.then(function () { return sb.auth.signInWithPassword({ email: email, password: mdp }); })
        .then(verif).then(function (r) { return charger(r.user); });
    },
    enregistrer: function (u, d) {
      var p = propre(d); delete p.email;   // l'e-mail de connexion ne se change pas ici
      return pret.then(function () { return sb.from("membres").update(p).eq("user_id", u.id); }).then(verif)
        .then(function () { return Object.assign(u, p); });
    },
    deconnecter: function () { return pret.then(function () { return sb.auth.signOut(); }); },
    supprimer: function () {
      return pret.then(function () { return sb.rpc("supprimer_mon_compte"); }).then(verif)
        .then(function () { return sb.auth.signOut(); });
    },
    oubli: function (email) { return pret.then(function () { return sb.auth.resetPasswordForEmail(email, { redirectTo: retour() }); }).then(verif); },
    nouveauMdp: function (mdp) { return pret.then(function () { return sb.auth.updateUser({ password: mdp }); }).then(verif); },
    noter: function () {},
    /* enregistre un formulaire du site ; renvoie true si c'est fait */
    envoyer: function (type, data) {
      var donnees = {};
      Object.keys(data).forEach(function (k) { if (k !== "rgpd" && k.charAt(0) !== "_") donnees[k] = String(data[k]).slice(0, 4000); });
      return pret.then(uid).then(function (u) {
        var ligne = {
          type: type, email: String(data.email || "").slice(0, 200),
          nom: String(((data.prenom || "") + " " + (data.nom || "")).trim() || data.candidate || "").slice(0, 200),
          evenement: String(data.evenement || "").slice(0, 300), donnees: donnees
        };
        if (u) ligne.user_id = u.id;
        return sb.from("demandes").insert(ligne);   // sans relecture : un visiteur ne peut pas relire les demandes
      }).then(verif).then(function () { return true; });
    },
    surRecuperation: function (f) { recup.push(f); if (dejaRecup) f(); }
  };
})();
