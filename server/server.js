/* =========================================================
   WOMEN BUSINESS · SERVEUR DU SITE
   - sert les pages du site (dossier parent)
   - gère les comptes : adhérente, partenaire, administratrice
   - partenaires : fiche + offres ; association : offres + liens
     de billetterie au tarif adhérente
   Aucune dépendance : Node.js 22.5 ou plus (module node:sqlite).
   Lancement : node server/server.js   (voir DEPLOIEMENT.md)
   ========================================================= */
"use strict";
const http = require("node:http");
const fs = require("node:fs");
const path = require("node:path");
const crypto = require("node:crypto");
const { DatabaseSync } = require("node:sqlite");

const PORT = Number(process.env.PORT || 3000);
const HOST = process.env.HOST || "127.0.0.1";
const ROOT = path.resolve(__dirname, "..");
const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, "data"));
const SECURE_COOKIE = process.env.COOKIE_SECURE === "1"; // à activer derrière HTTPS
const SESSION_DAYS = 30;

fs.mkdirSync(DATA_DIR, { recursive: true });
const db = new DatabaseSync(path.join(DATA_DIR, "womenbusiness.db"));
db.exec(`
  PRAGMA journal_mode = WAL;
  PRAGMA foreign_keys = ON;
  CREATE TABLE IF NOT EXISTS utilisateurs (
    id INTEGER PRIMARY KEY,
    email TEXT NOT NULL UNIQUE COLLATE NOCASE,
    mdp TEXT NOT NULL,
    role TEXT NOT NULL DEFAULT 'adherente' CHECK (role IN ('adherente','partenaire','admin')),
    prenom TEXT NOT NULL DEFAULT '', nom TEXT NOT NULL DEFAULT '',
    telephone TEXT NOT NULL DEFAULT '', entreprise TEXT NOT NULL DEFAULT '',
    adhesion TEXT NOT NULL DEFAULT 'non' CHECK (adhesion IN ('non','demande','active')),
    formule TEXT NOT NULL DEFAULT '', adhesion_annee INTEGER,
    cree_le TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS sessions (
    jeton TEXT PRIMARY KEY,
    utilisateur_id INTEGER NOT NULL REFERENCES utilisateurs(id) ON DELETE CASCADE,
    expire INTEGER NOT NULL
  );
  CREATE TABLE IF NOT EXISTS partenaires (
    id INTEGER PRIMARY KEY,
    utilisateur_id INTEGER UNIQUE REFERENCES utilisateurs(id) ON DELETE CASCADE,
    nom TEXT NOT NULL DEFAULT '', categorie TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '', logo TEXT NOT NULL DEFAULT '',
    site TEXT NOT NULL DEFAULT '', instagram TEXT NOT NULL DEFAULT '',
    telephone TEXT NOT NULL DEFAULT '', adresse TEXT NOT NULL DEFAULT '',
    statut TEXT NOT NULL DEFAULT 'en_attente' CHECK (statut IN ('en_attente','publie','masque'))
  );
  CREATE TABLE IF NOT EXISTS offres (
    id INTEGER PRIMARY KEY,
    partenaire_id INTEGER REFERENCES partenaires(id) ON DELETE CASCADE, -- NULL = offre de l'association
    titre TEXT NOT NULL, avantage TEXT NOT NULL DEFAULT '',
    description TEXT NOT NULL DEFAULT '', code TEXT NOT NULL DEFAULT '',
    lien TEXT NOT NULL DEFAULT '', fin TEXT NOT NULL DEFAULT '',
    active INTEGER NOT NULL DEFAULT 1,
    cree_le TEXT NOT NULL DEFAULT (datetime('now'))
  );
  CREATE TABLE IF NOT EXISTS billetterie (
    evenement TEXT PRIMARY KEY,
    lien TEXT NOT NULL DEFAULT '', code TEXT NOT NULL DEFAULT ''
  );
  -- Documents partagés par le bureau : supports et replays (adhérentes),
  -- kit de communication (partenaires), bilan et convention (un partenaire)
  CREATE TABLE IF NOT EXISTS documents (
    id INTEGER PRIMARY KEY,
    destinataires TEXT NOT NULL CHECK (destinataires IN ('adherentes','partenaires','partenaire')),
    partenaire_id INTEGER REFERENCES partenaires(id) ON DELETE CASCADE,
    categorie TEXT NOT NULL DEFAULT 'autre',
    titre TEXT NOT NULL, description TEXT NOT NULL DEFAULT '',
    lien TEXT NOT NULL, evenement TEXT NOT NULL DEFAULT '',
    cree_le TEXT NOT NULL DEFAULT (datetime('now'))
  );
`);
/* Fiche annuaire des adhérentes (ajoutée après coup : on complète les bases existantes) */
const colonnes = db.prepare("PRAGMA table_info(utilisateurs)").all().map((c) => c.name);
[["annuaire", "INTEGER NOT NULL DEFAULT 0"], ["activite", "TEXT NOT NULL DEFAULT ''"], ["presentation", "TEXT NOT NULL DEFAULT ''"],
 ["ville", "TEXT NOT NULL DEFAULT ''"], ["site", "TEXT NOT NULL DEFAULT ''"], ["instagram", "TEXT NOT NULL DEFAULT ''"], ["annuaire_le", "TEXT"]]
  .forEach(([nom, type]) => { if (colonnes.indexOf(nom) < 0) db.exec("ALTER TABLE utilisateurs ADD COLUMN " + nom + " " + type); });
const CATEGORIES = ["support", "replay", "kit", "bilan", "convention", "autre"];

/* ---------- Mots de passe (scrypt) ---------- */
const hashMdp = (mdp) => {
  const sel = crypto.randomBytes(16);
  return "scrypt$" + sel.toString("hex") + "$" + crypto.scryptSync(mdp, sel, 64).toString("hex");
};
const verifMdp = (mdp, stocke) => {
  const [algo, sel, hash] = String(stocke).split("$");
  if (algo !== "scrypt" || !sel || !hash) return false;
  const calc = crypto.scryptSync(mdp, Buffer.from(sel, "hex"), 64);
  const attendu = Buffer.from(hash, "hex");
  return calc.length === attendu.length && crypto.timingSafeEqual(calc, attendu);
};

/* Première administratrice, créée au démarrage si elle n'existe pas encore */
if (process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD) {
  const existe = db.prepare("SELECT id FROM utilisateurs WHERE email = ?").get(process.env.ADMIN_EMAIL);
  if (!existe) {
    db.prepare("INSERT INTO utilisateurs (email, mdp, role, prenom, adhesion) VALUES (?, ?, 'admin', 'Administratrice', 'active')")
      .run(process.env.ADMIN_EMAIL, hashMdp(process.env.ADMIN_PASSWORD));
    console.log("Compte administratrice créé pour", process.env.ADMIN_EMAIL);
  }
}

/* ---------- Outils HTTP ---------- */
class Erreur extends Error { constructor(code, msg) { super(msg); this.code = code; } }
const envoyer = (res, code, data, entetes) => {
  const corps = JSON.stringify(data);
  res.writeHead(code, Object.assign({ "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" }, entetes || {}));
  res.end(corps);
};
const lireCorps = (req) => new Promise((ok, ko) => {
  let taille = 0; const morceaux = [];
  req.on("data", (c) => { taille += c.length; if (taille > 1.5e6) { ko(new Erreur(413, "Envoi trop volumineux.")); req.destroy(); } else morceaux.push(c); });
  req.on("end", () => {
    if (!morceaux.length) return ok({});
    try { ok(JSON.parse(Buffer.concat(morceaux).toString("utf8"))); } catch (e) { ko(new Erreur(400, "Données illisibles.")); }
  });
  req.on("error", ko);
});
const cookies = (req) => Object.fromEntries(String(req.headers.cookie || "").split(";").map((c) => c.trim().split("=")).filter((c) => c[0]).map(([k, ...v]) => [k, decodeURIComponent(v.join("="))]));
const cookieSession = (jeton, maxAge) => "wb_session=" + jeton + "; Path=/; HttpOnly; SameSite=Lax; Max-Age=" + maxAge + (SECURE_COOKIE ? "; Secure" : "");

/* Nettoyage des champs texte reçus */
const txt = (v, max) => String(v == null ? "" : v).trim().slice(0, max || 300);
const url = (v) => { const s = txt(v, 500); if (!s) return ""; if (!/^https?:\/\//i.test(s)) throw new Erreur(400, "Les liens doivent commencer par https://"); return s; };
const emailOk = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
const logoOk = (v) => {
  const s = String(v || "");
  if (!s) return "";
  if (/^https:\/\//i.test(s)) return s.slice(0, 500);
  if (/^data:image\/(png|jpeg|webp);base64,[a-z0-9+/=]+$/i.test(s) && s.length < 400000) return s;
  throw new Erreur(400, "Logo : image PNG, JPEG ou WebP de moins de 300 Ko.");
};

/* ---------- Sessions ---------- */
const ouvrirSession = (res, uid) => {
  const jeton = crypto.randomBytes(32).toString("hex");
  db.prepare("INSERT INTO sessions (jeton, utilisateur_id, expire) VALUES (?, ?, ?)").run(jeton, uid, Date.now() + SESSION_DAYS * 864e5);
  return cookieSession(jeton, SESSION_DAYS * 86400);
};
const utilisateurCourant = (req) => {
  const jeton = cookies(req).wb_session;
  if (!jeton || !/^[a-f0-9]{64}$/.test(jeton)) return null;
  const s = db.prepare("SELECT utilisateur_id, expire FROM sessions WHERE jeton = ?").get(jeton);
  if (!s || s.expire < Date.now()) { if (s) db.prepare("DELETE FROM sessions WHERE jeton = ?").run(jeton); return null; }
  return db.prepare("SELECT * FROM utilisateurs WHERE id = ?").get(s.utilisateur_id) || null;
};
const exiger = (u, ...roles) => {
  if (!u) throw new Erreur(401, "Connectez-vous pour continuer.");
  if (roles.length && roles.indexOf(u.role) < 0) throw new Erreur(403, "Accès réservé.");
  return u;
};
const adhesionActive = (u) => u && (u.role === "admin" || (u.adhesion === "active" && (!u.adhesion_annee || u.adhesion_annee >= new Date().getFullYear())));

/* Anti-force brute : 10 échecs de connexion (ou créations de compte) par adresse IP et par quart d'heure.
   Derrière nginx (TRUST_PROXY=1), l'adresse réelle est la dernière de X-Forwarded-For. */
const essais = new Map();
const ipDe = (req) => {
  if (process.env.TRUST_PROXY === "1" && req.headers["x-forwarded-for"]) return String(req.headers["x-forwarded-for"]).split(",").pop().trim();
  return req.socket.remoteAddress;
};
const compteur = (req, type) => {
  const cle = type + "|" + ipDe(req), now = Date.now();
  let e = essais.get(cle);
  if (!e || now - e.t > 15 * 6e4) { e = { n: 0, t: now }; essais.set(cle, e); }
  return e;
};
/* connexion : 10 échecs ; inscription : 40 comptes (une soirée sur le même wifi) */
const MAX = { connexion: 10, inscription: 40 };
const limiter = (req, type) => { if (compteur(req, type).n >= MAX[type]) throw new Erreur(429, "Trop de tentatives. Réessayez dans quelques minutes."); };
const echec = (req, type) => { compteur(req, type).n++; };
setInterval(() => { const lim = Date.now() - 15 * 6e4; essais.forEach((e, ip) => { if (e.t < lim) essais.delete(ip); }); }, 6e5).unref();

/* ---------- Mise en forme des réponses ---------- */
const profil = (u) => {
  if (!u) return null;
  const p = { id: u.id, email: u.email, role: u.role, prenom: u.prenom, nom: u.nom, telephone: u.telephone, entreprise: u.entreprise,
    adhesion: u.adhesion, formule: u.formule, adhesionAnnee: u.adhesion_annee, adhesionActive: adhesionActive(u),
    annuaire: !!u.annuaire, activite: u.activite, presentation: u.presentation, ville: u.ville, site: u.site, instagram: u.instagram };
  if (u.role === "partenaire") p.partenaire = db.prepare("SELECT * FROM partenaires WHERE utilisateur_id = ?").get(u.id) || null;
  return p;
};
const offresDe = (pid, toutes) => db.prepare("SELECT * FROM offres WHERE " + (pid == null ? "partenaire_id IS NULL" : "partenaire_id = ?") + (toutes ? "" : " AND active = 1 AND (fin = '' OR fin >= date('now'))") + " ORDER BY cree_le DESC")
  .all(...(pid == null ? [] : [pid]));
const champsOffre = (b) => {
  const o = { titre: txt(b.titre, 120), avantage: txt(b.avantage, 60), description: txt(b.description, 1000), code: txt(b.code, 60), lien: url(b.lien), fin: txt(b.fin, 10), active: b.active === false ? 0 : 1 };
  if (!o.titre) throw new Erreur(400, "Donnez un titre à l'offre.");
  if (o.fin && !/^\d{4}-\d{2}-\d{2}$/.test(o.fin)) throw new Erreur(400, "Date de fin invalide.");
  return o;
};
const offrePourModif = (u, id) => {
  const o = db.prepare("SELECT * FROM offres WHERE id = ?").get(id);
  if (!o) throw new Erreur(404, "Offre introuvable.");
  if (u.role === "admin") return o;
  const p = db.prepare("SELECT id FROM partenaires WHERE utilisateur_id = ?").get(u.id);
  if (!p || o.partenaire_id !== p.id) throw new Erreur(403, "Cette offre ne vous appartient pas.");
  return o;
};

/* ---------- Routes de l'API ---------- */
const routes = [];
const route = (methode, motif, fn) => routes.push({ methode, re: new RegExp("^" + motif.replace(/:(\w+)/g, "(?<$1>\\d+)") + "$"), fn });

route("GET", "/api/sante", () => ({ ok: true, mode: "serveur" }));

route("POST", "/api/inscription", (req, b, u, res) => {
  limiter(req, "inscription"); echec(req, "inscription");
  const type = b.type === "partenaire" ? "partenaire" : "adherente";
  const email = txt(b.email, 200).toLowerCase(), mdp = String(b.mdp || "");
  if (!emailOk(email)) throw new Erreur(400, "Adresse e-mail invalide.");
  if (mdp.length < 8) throw new Erreur(400, "Le mot de passe doit faire au moins 8 caractères.");
  if (!txt(b.prenom) || !txt(b.nom)) throw new Erreur(400, "Indiquez votre prénom et votre nom.");
  if (type === "partenaire" && !txt(b.entreprise)) throw new Erreur(400, "Indiquez le nom de votre entreprise.");
  if (db.prepare("SELECT id FROM utilisateurs WHERE email = ?").get(email)) throw new Erreur(409, "Un compte existe déjà avec cette adresse. Connectez-vous.");
  const r = db.prepare("INSERT INTO utilisateurs (email, mdp, role, prenom, nom, telephone, entreprise) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(email, hashMdp(mdp), type, txt(b.prenom, 80), txt(b.nom, 80), txt(b.telephone, 30), txt(b.entreprise, 120));
  if (type === "partenaire") db.prepare("INSERT INTO partenaires (utilisateur_id, nom, telephone) VALUES (?, ?, ?)").run(r.lastInsertRowid, txt(b.entreprise, 120), txt(b.telephone, 30));
  res.setHeader("Set-Cookie", ouvrirSession(res, r.lastInsertRowid));
  return { utilisateur: profil(db.prepare("SELECT * FROM utilisateurs WHERE id = ?").get(r.lastInsertRowid)) };
});

route("POST", "/api/connexion", (req, b, u, res) => {
  limiter(req, "connexion");
  const v = db.prepare("SELECT * FROM utilisateurs WHERE email = ?").get(txt(b.email, 200).toLowerCase());
  if (!v || !verifMdp(String(b.mdp || ""), v.mdp)) { echec(req, "connexion"); throw new Erreur(401, "E-mail ou mot de passe incorrect."); }
  res.setHeader("Set-Cookie", ouvrirSession(res, v.id));
  return { utilisateur: profil(v) };
});

route("POST", "/api/deconnexion", (req, b, u, res) => {
  const jeton = cookies(req).wb_session;
  if (jeton) db.prepare("DELETE FROM sessions WHERE jeton = ?").run(jeton);
  res.setHeader("Set-Cookie", cookieSession("", 0));
  return { ok: true };
});

route("GET", "/api/moi", (req, b, u) => ({ utilisateur: profil(u) }));

route("PUT", "/api/moi", (req, b, u) => {
  exiger(u);
  const email = txt(b.email, 200).toLowerCase();
  if (!emailOk(email)) throw new Erreur(400, "Adresse e-mail invalide.");
  const autre = db.prepare("SELECT id FROM utilisateurs WHERE email = ? AND id <> ?").get(email, u.id);
  if (autre) throw new Erreur(409, "Cette adresse est déjà utilisée.");
  const liensFiche = u.role === "adherente" && b.annuaire !== undefined ? [url(b.site), url(b.instagram)] : null; // vérifiés avant d'écrire quoi que ce soit
  if (b.mdp && String(b.mdp).length < 8) throw new Erreur(400, "Le mot de passe doit faire au moins 8 caractères.");
  db.prepare("UPDATE utilisateurs SET prenom = ?, nom = ?, email = ?, telephone = ?, entreprise = ? WHERE id = ?")
    .run(txt(b.prenom, 80), txt(b.nom, 80), email, txt(b.telephone, 30), txt(b.entreprise, 120), u.id);
  /* Fiche annuaire : publiée seulement avec le consentement explicite de l'adhérente */
  if (liensFiche) {
    const consent = b.annuaire === true ? 1 : 0;
    db.prepare("UPDATE utilisateurs SET activite = ?, presentation = ?, ville = ?, site = ?, instagram = ?, annuaire_le = CASE WHEN ? = 1 AND annuaire = 0 THEN datetime('now') WHEN ? = 0 THEN NULL ELSE annuaire_le END, annuaire = ? WHERE id = ?")
      .run(txt(b.activite, 80), txt(b.presentation, 600), txt(b.ville, 80), liensFiche[0], liensFiche[1], consent, consent, consent, u.id);
  }
  if (b.mdp) {
    if (String(b.mdp).length < 8) throw new Erreur(400, "Le mot de passe doit faire au moins 8 caractères.");
    db.prepare("UPDATE utilisateurs SET mdp = ? WHERE id = ?").run(hashMdp(String(b.mdp)), u.id);
  }
  return { utilisateur: profil(db.prepare("SELECT * FROM utilisateurs WHERE id = ?").get(u.id)) };
});

route("POST", "/api/moi/adhesion", (req, b, u) => {
  exiger(u, "adherente");
  if (u.adhesion !== "active") db.prepare("UPDATE utilisateurs SET adhesion = 'demande', formule = ? WHERE id = ?").run(txt(b.formule, 80), u.id);
  return { utilisateur: profil(db.prepare("SELECT * FROM utilisateurs WHERE id = ?").get(u.id)) };
});

route("DELETE", "/api/moi", (req, b, u, res) => {
  exiger(u);
  if (u.role === "admin" && db.prepare("SELECT COUNT(*) n FROM utilisateurs WHERE role = 'admin'").get().n < 2) throw new Erreur(400, "Vous êtes la seule administratrice : nommez-en une autre avant de supprimer votre compte.");
  db.prepare("DELETE FROM utilisateurs WHERE id = ?").run(u.id);
  res.setHeader("Set-Cookie", cookieSession("", 0));
  return { ok: true };
});

/* Partenaires publiés (logos visibles par tout le monde) */
route("GET", "/api/partenaires", () => ({
  partenaires: db.prepare("SELECT id, nom, categorie, logo, site FROM partenaires WHERE statut = 'publie' ORDER BY nom").all()
}));

/* Espace membres : partenaires, offres et billetterie adhérente */
route("GET", "/api/espace", (req, b, u) => {
  exiger(u);
  const acces = adhesionActive(u) || (u.role === "partenaire" && (db.prepare("SELECT statut FROM partenaires WHERE utilisateur_id = ?").get(u.id) || {}).statut === "publie");
  if (!acces) return { acces: false };
  const partenaires = db.prepare("SELECT id, nom, categorie, description, logo, site, instagram, telephone, adresse FROM partenaires WHERE statut = 'publie' ORDER BY nom").all()
    .map((p) => Object.assign(p, { offres: offresDe(p.id) }));
  return { acces: true, partenaires, association: offresDe(null) };
});
route("GET", "/api/billetterie", (req, b, u) => {
  if (!adhesionActive(u)) return { acces: false, liens: {} };
  const liens = {};
  db.prepare("SELECT * FROM billetterie WHERE lien <> ''").all().forEach((l) => { liens[l.evenement] = { lien: l.lien, code: l.code }; });
  return { acces: true, liens };
});

/* Espace partenaire : sa fiche et ses offres */
route("PUT", "/api/partenaire", (req, b, u) => {
  exiger(u, "partenaire");
  const nom = txt(b.nom, 120);
  if (!nom) throw new Erreur(400, "Indiquez le nom de votre entreprise.");
  db.prepare("UPDATE partenaires SET nom = ?, categorie = ?, description = ?, logo = ?, site = ?, instagram = ?, telephone = ?, adresse = ? WHERE utilisateur_id = ?")
    .run(nom, txt(b.categorie, 60), txt(b.description, 1500), logoOk(b.logo), url(b.site), url(b.instagram), txt(b.telephone, 30), txt(b.adresse, 200), u.id);
  return { utilisateur: profil(u) };
});
route("GET", "/api/mes-offres", (req, b, u) => {
  exiger(u, "partenaire", "admin");
  if (u.role === "admin") return { offres: offresDe(null, true) };
  const p = db.prepare("SELECT id FROM partenaires WHERE utilisateur_id = ?").get(u.id);
  return { offres: p ? offresDe(p.id, true) : [] };
});
route("POST", "/api/offres", (req, b, u) => {
  exiger(u, "partenaire", "admin");
  const o = champsOffre(b);
  let pid = null;
  if (u.role === "partenaire") pid = db.prepare("SELECT id FROM partenaires WHERE utilisateur_id = ?").get(u.id).id;
  const r = db.prepare("INSERT INTO offres (partenaire_id, titre, avantage, description, code, lien, fin, active) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
    .run(pid, o.titre, o.avantage, o.description, o.code, o.lien, o.fin, o.active);
  return { offre: db.prepare("SELECT * FROM offres WHERE id = ?").get(r.lastInsertRowid) };
});
route("PUT", "/api/offres/:id", (req, b, u, res, p) => {
  exiger(u, "partenaire", "admin");
  offrePourModif(u, Number(p.id));
  const o = champsOffre(b);
  db.prepare("UPDATE offres SET titre = ?, avantage = ?, description = ?, code = ?, lien = ?, fin = ?, active = ? WHERE id = ?")
    .run(o.titre, o.avantage, o.description, o.code, o.lien, o.fin, o.active, Number(p.id));
  return { offre: db.prepare("SELECT * FROM offres WHERE id = ?").get(Number(p.id)) };
});
route("DELETE", "/api/offres/:id", (req, b, u, res, p) => {
  exiger(u, "partenaire", "admin");
  offrePourModif(u, Number(p.id));
  db.prepare("DELETE FROM offres WHERE id = ?").run(Number(p.id));
  return { ok: true };
});

/* Administration (bureau de l'association) */
route("GET", "/api/admin", (req, b, u) => {
  exiger(u, "admin");
  return {
    utilisateurs: db.prepare("SELECT id, email, role, prenom, nom, telephone, entreprise, adhesion, formule, adhesion_annee AS adhesionAnnee, annuaire, cree_le AS creeLe FROM utilisateurs ORDER BY cree_le DESC").all(),
    partenaires: db.prepare("SELECT p.*, u.email FROM partenaires p LEFT JOIN utilisateurs u ON u.id = p.utilisateur_id ORDER BY p.nom").all()
      .map((p) => Object.assign(p, { offres: offresDe(p.id, true) })),
    billetterie: db.prepare("SELECT * FROM billetterie").all()
  };
});
route("PUT", "/api/admin/utilisateurs/:id", (req, b, u, res, p) => {
  exiger(u, "admin");
  const cible = db.prepare("SELECT * FROM utilisateurs WHERE id = ?").get(Number(p.id));
  if (!cible) throw new Erreur(404, "Compte introuvable.");
  const adhesion = ["non", "demande", "active"].indexOf(b.adhesion) > -1 ? b.adhesion : cible.adhesion;
  const annee = adhesion === "active" ? (Number(b.adhesionAnnee) || new Date().getFullYear()) : cible.adhesion_annee;
  db.prepare("UPDATE utilisateurs SET adhesion = ?, adhesion_annee = ? WHERE id = ?").run(adhesion, annee, cible.id);
  return { ok: true };
});
route("PUT", "/api/admin/partenaires/:id", (req, b, u, res, p) => {
  exiger(u, "admin");
  if (["en_attente", "publie", "masque"].indexOf(b.statut) < 0) throw new Erreur(400, "Statut inconnu.");
  db.prepare("UPDATE partenaires SET statut = ? WHERE id = ?").run(b.statut, Number(p.id));
  return { ok: true };
});
route("PUT", "/api/admin/billetterie", (req, b, u) => {
  exiger(u, "admin");
  const ev = txt(b.evenement, 60);
  if (!/^[a-z0-9-]+$/.test(ev)) throw new Erreur(400, "Événement inconnu.");
  db.prepare("INSERT INTO billetterie (evenement, lien, code) VALUES (?, ?, ?) ON CONFLICT(evenement) DO UPDATE SET lien = excluded.lien, code = excluded.code")
    .run(ev, url(b.lien), txt(b.code, 60));
  return { ok: true };
});

/* Annuaire des adhérentes : seulement celles qui y ont consenti, visible des adhérentes à jour */
route("GET", "/api/annuaire", (req, b, u) => {
  exiger(u);
  if (!adhesionActive(u)) return { acces: false, membres: [] };
  return { acces: true, membres: db.prepare("SELECT id, prenom, nom, email, entreprise, activite, presentation, ville, site, instagram FROM utilisateurs WHERE role = 'adherente' AND annuaire = 1 AND adhesion = 'active' AND (adhesion_annee IS NULL OR adhesion_annee >= ?) ORDER BY prenom, nom").all(new Date().getFullYear()) };
});

/* Documents : chaque profil ne reçoit que les siens */
route("GET", "/api/documents", (req, b, u) => {
  exiger(u);
  if (u.role === "admin") return { documents: db.prepare("SELECT d.*, p.nom AS partenaire_nom FROM documents d LEFT JOIN partenaires p ON p.id = d.partenaire_id ORDER BY d.cree_le DESC").all() };
  if (u.role === "partenaire") {
    const p = db.prepare("SELECT id FROM partenaires WHERE utilisateur_id = ?").get(u.id);
    return { documents: db.prepare("SELECT * FROM documents WHERE destinataires = 'partenaires' OR (destinataires = 'partenaire' AND partenaire_id = ?) ORDER BY cree_le DESC").all(p ? p.id : -1) };
  }
  if (!adhesionActive(u)) return { documents: [] };
  return { documents: db.prepare("SELECT * FROM documents WHERE destinataires = 'adherentes' ORDER BY cree_le DESC").all() };
});
const champsDocument = (b) => {
  const d = { destinataires: b.destinataires, partenaire_id: null, categorie: CATEGORIES.indexOf(b.categorie) > -1 ? b.categorie : "autre",
    titre: txt(b.titre, 150), description: txt(b.description, 600), lien: url(b.lien), evenement: txt(b.evenement, 60) };
  if (["adherentes", "partenaires", "partenaire"].indexOf(d.destinataires) < 0) throw new Erreur(400, "Choisissez à qui s'adresse le document.");
  if (d.destinataires === "partenaire") {
    d.partenaire_id = Number(b.partenaire_id) || null;
    if (!d.partenaire_id || !db.prepare("SELECT id FROM partenaires WHERE id = ?").get(d.partenaire_id)) throw new Erreur(400, "Choisissez le partenaire concerné.");
  }
  if (!d.titre) throw new Erreur(400, "Donnez un titre au document.");
  if (!d.lien) throw new Erreur(400, "Indiquez le lien du document (Google Drive, YouTube, Dropbox…).");
  return d;
};
route("POST", "/api/admin/documents", (req, b, u) => {
  exiger(u, "admin");
  const d = champsDocument(b);
  const r = db.prepare("INSERT INTO documents (destinataires, partenaire_id, categorie, titre, description, lien, evenement) VALUES (?, ?, ?, ?, ?, ?, ?)")
    .run(d.destinataires, d.partenaire_id, d.categorie, d.titre, d.description, d.lien, d.evenement);
  return { document: db.prepare("SELECT * FROM documents WHERE id = ?").get(r.lastInsertRowid) };
});
route("PUT", "/api/admin/documents/:id", (req, b, u, res, p) => {
  exiger(u, "admin");
  const d = champsDocument(b);
  const r = db.prepare("UPDATE documents SET destinataires = ?, partenaire_id = ?, categorie = ?, titre = ?, description = ?, lien = ?, evenement = ? WHERE id = ?")
    .run(d.destinataires, d.partenaire_id, d.categorie, d.titre, d.description, d.lien, d.evenement, Number(p.id));
  if (!r.changes) throw new Erreur(404, "Document introuvable.");
  return { ok: true };
});
route("DELETE", "/api/admin/documents/:id", (req, b, u, res, p) => {
  exiger(u, "admin");
  db.prepare("DELETE FROM documents WHERE id = ?").run(Number(p.id));
  return { ok: true };
});

/* ---------- Fichiers du site ---------- */
const TYPES = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".png": "image/png",
  ".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".webp": "image/webp", ".svg": "image/svg+xml", ".ico": "image/x-icon", ".pdf": "application/pdf", ".txt": "text/plain; charset=utf-8" };
const servirFichier = (req, res, chemin) => {
  let rel = decodeURIComponent(chemin);
  if (rel.endsWith("/")) rel += "index.html";
  const fichier = path.resolve(ROOT, "." + rel);
  const premier = path.relative(ROOT, fichier).split(path.sep)[0];
  if (!fichier.startsWith(ROOT + path.sep) || premier === "server" || premier === "node_modules" || premier.startsWith(".") || !TYPES[path.extname(fichier).toLowerCase()]) {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Page introuvable");
  }
  fs.stat(fichier, (err, st) => {
    if (err || !st.isFile()) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); return res.end("Page introuvable"); }
    const ext = path.extname(fichier).toLowerCase();
    res.writeHead(200, { "Content-Type": TYPES[ext], "Content-Length": st.size, "Cache-Control": ext === ".html" ? "no-cache" : "public, max-age=3600", "X-Content-Type-Options": "nosniff" });
    if (req.method === "HEAD") return res.end();
    fs.createReadStream(fichier).pipe(res);
  });
};

http.createServer(async (req, res) => {
  const { pathname } = new URL(req.url, "http://localhost");
  if (!pathname.startsWith("/api/")) {
    if (req.method !== "GET" && req.method !== "HEAD") { res.writeHead(405); return res.end(); }
    return servirFichier(req, res, pathname);
  }
  try {
    /* Les requêtes qui modifient des données doivent être en JSON : un autre site ne peut pas les forger. */
    if (req.method !== "GET" && !String(req.headers["content-type"] || "").startsWith("application/json")) throw new Erreur(415, "Format non accepté.");
    let params = null;
    const r = routes.find((x) => x.methode === req.method && (params = pathname.match(x.re)));
    if (!r) throw new Erreur(404, "Adresse inconnue.");
    const corps = req.method === "GET" ? {} : await lireCorps(req);
    const u = utilisateurCourant(req);
    envoyer(res, 200, await r.fn(req, corps, u, res, params.groups || {}));
  } catch (e) {
    if (!(e instanceof Erreur)) console.error(e);
    envoyer(res, e instanceof Erreur ? e.code : 500, { erreur: e instanceof Erreur ? e.message : "Erreur du serveur." });
  }
}).listen(PORT, HOST, () => console.log("Women Business : http://" + HOST + ":" + PORT));

setInterval(() => db.prepare("DELETE FROM sessions WHERE expire < ?").run(Date.now()), 36e5).unref();
